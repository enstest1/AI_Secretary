import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { singleton, inject } from 'tsyringe';
import type { CalendarEvent } from '../../shared/types.js';
import { retryGoogle } from '../utils/retry.js';
import { logBusiness, logError } from '../utils/logger.js';
import { supabase } from '../utils/supabase.js';

@singleton()
export class GoogleCalendarService {
  private oauth2Client: OAuth2Client;

  constructor(
    @inject('googleClientId') private clientId: string,
    @inject('googleClientSecret') private clientSecret: string,
    @inject('googleRedirectUrl') private redirectUrl: string = 'http://localhost:3000/auth/google/callback'
  ) {
    console.log('GoogleCalendarService constructor called');
    this.oauth2Client = new google.auth.OAuth2(
      this.clientId,
      this.clientSecret,
      this.redirectUrl
    );

    this.oauth2Client.on('tokens', async (tokens) => {
      if (tokens.refresh_token) {
        logBusiness('google_refresh_token_received');
      }
    });
  }

  generateAuthUrl(userId: string): string {
    const scopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events',
    ];

    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      state: userId, // Pass userId as state to identify user in callback
      prompt: 'consent', // Force consent to get refresh token
    });
  }

  async exchangeCodeForTokens(code: string, userId: string): Promise<void> {
    try {
      const { tokens } = await retryGoogle(async () => {
        return await this.oauth2Client.getToken(code);
      });

      if (!tokens.refresh_token) {
        throw new Error('No refresh token received from Google');
      }

      await this.storeTokens(userId, tokens);

      logBusiness('google_oauth_completed', userId, {
        hasRefreshToken: !!tokens.refresh_token,
        expiresIn: tokens.expiry_date,
      });
    } catch (error) {
      logError('Failed to exchange Google OAuth code', error as Error, {
        userId,
        code: code.substring(0, 10) + '...',
      });
      throw error;
    }
  }

  private async storeTokens(userId: string, tokens: any): Promise<void> {
    const { error } = await supabase
      .from('oauth_tokens')
      .upsert({
        user_id: userId,
        provider: 'google',
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : undefined,
        scope: tokens.scope,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,provider'
      });

    if (error) throw error;
  }

  async getAuthenticatedClient(userId: string): Promise<OAuth2Client> {
    console.log(`🔍 [DEBUG] Getting authenticated client for user: ${userId}`);
    
    const { data: tokenRecord, error } = await supabase
      .from('oauth_tokens')
      .select('*')
      .eq('user_id', userId)
      .eq('provider', 'google')
      .single();

    console.log(`🔍 [DEBUG] Database query result:`, { 
      hasData: !!tokenRecord, 
      error: error?.message || 'none',
      errorCode: error?.code || 'none'
    });

    if (error && error.code !== 'PGRST116') {
      console.log(`❌ [DEBUG] Database error:`, error);
      throw error; // PGRST116 is "not found"
    }

    if (!tokenRecord) {
      console.log(`❌ [DEBUG] No Google tokens found for user ${userId}`);
      throw new Error(`No Google tokens found for user ${userId}`);
    }

    console.log(`✅ [DEBUG] Found Google token record:`, {
      hasAccessToken: !!tokenRecord.access_token,
      hasRefreshToken: !!tokenRecord.refresh_token,
      expiresAt: tokenRecord.expires_at,
      scope: tokenRecord.scope
    });

    const client = new google.auth.OAuth2(
      this.clientId,
      this.clientSecret,
      this.redirectUrl
    );

    console.log(`🔍 [DEBUG] Setting client credentials:`, {
      hasClientId: !!this.clientId,
      hasClientSecret: !!this.clientSecret,
      hasRedirectUrl: !!this.redirectUrl,
      accessTokenLength: tokenRecord.access_token?.length || 0,
      refreshTokenLength: tokenRecord.refresh_token?.length || 0,
      expiryDate: tokenRecord.expires_at ? new Date(tokenRecord.expires_at).getTime() : undefined
    });

    client.setCredentials({
      access_token: tokenRecord.access_token || undefined,
      refresh_token: tokenRecord.refresh_token || undefined,
      expiry_date: tokenRecord.expires_at ? new Date(tokenRecord.expires_at).getTime() : undefined,
    });

    console.log(`✅ [DEBUG] Google OAuth2 client configured successfully`);

    // Set up automatic token refresh
    client.on('tokens', async (tokens) => {
      if (tokens.refresh_token || tokens.access_token) {
        await this.storeTokens(userId, tokens);
      }
    });

    return client;
  }

  async createEvent(userId: string, event: CalendarEvent): Promise<string> {
    try {
      const auth = await this.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      const response = await retryGoogle(async () => {
        return await calendar.events.insert({
          calendarId: 'primary',
          requestBody: {
            summary: event.summary,
            description: event.description,
            start: {
              dateTime: event.start.dateTime,
              timeZone: event.start.timeZone,
            },
            end: {
              dateTime: event.end.dateTime,
              timeZone: event.end.timeZone,
            },
            location: event.location,
          },
        });
      });

      const eventId = response.data.id!;

      logBusiness('google_calendar_event_created', userId, {
        eventId,
        summary: event.summary,
        start: event.start.dateTime,
      });

      return eventId;
    } catch (error) {
      logError('Failed to create Google Calendar event', error as Error, {
        userId,
        eventSummary: event.summary,
      });
      throw error;
    }
  }

  async updateEvent(userId: string, eventId: string, event: Partial<CalendarEvent>): Promise<void> {
    try {
      const auth = await this.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      await retryGoogle(async () => {
        return await calendar.events.patch({
          calendarId: 'primary',
          eventId,
          requestBody: {
            summary: event.summary,
            description: event.description,
            start: event.start ? {
              dateTime: event.start.dateTime,
              timeZone: event.start.timeZone,
            } : undefined,
            end: event.end ? {
              dateTime: event.end.dateTime,
              timeZone: event.end.timeZone,
            } : undefined,
            location: event.location,
          },
        });
      });

      logBusiness('google_calendar_event_updated', userId, {
        eventId,
        changes: Object.keys(event),
      });
    } catch (error) {
      logError('Failed to update Google Calendar event', error as Error, {
        userId,
        eventId,
      });
      throw error;
    }
  }

  async deleteEvent(userId: string, eventId: string): Promise<void> {
    try {
      const auth = await this.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      await retryGoogle(async () => {
        return await calendar.events.delete({
          calendarId: 'primary',
          eventId,
        });
      });

      logBusiness('google_calendar_event_deleted', userId, { eventId });
    } catch (error) {
      logError('Failed to delete Google Calendar event', error as Error, {
        userId,
        eventId,
      });
      throw error;
    }
  }

  async getEvents(userId: string, timeMin?: Date, timeMax?: Date): Promise<any[]> {
    try {
      const auth = await this.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      const response = await retryGoogle(async () => {
        return await calendar.events.list({
          calendarId: 'primary',
          timeMin: timeMin?.toISOString(),
          timeMax: timeMax?.toISOString(),
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 50,
        });
      });

      return response.data.items || [];
    } catch (error) {
      logError('Failed to get Google Calendar events', error as Error, {
        userId,
        timeMin: timeMin?.toISOString(),
        timeMax: timeMax?.toISOString(),
      });
      throw error;
    }
  }

  parseEventFromText(text: string, timezone: string = 'America/Vancouver'): CalendarEvent | null {
    try {
      // Enhanced regex patterns for event parsing
      const eventPatterns = [
        // "create event tomorrow 09:00 budget sync"
        /create\s+event\s+(tomorrow|today)\s+(\d{1,2}):?(\d{2})?\s+(.+)/i,
        // "schedule meeting friday 2pm team review"
        /schedule\s+(meeting|event|call)\s+(\w+)\s+(\d{1,2}):?(\d{2})?\s*(am|pm)?\s+(.+)/i,
        // "book appointment January 15 3:30pm doctor visit"
        /(book|schedule)\s+(appointment|meeting)\s+(\w+)\s+(\d{1,2})\s+(\d{1,2}):?(\d{2})?\s*(am|pm)?\s+(.+)/i,
      ];

      for (const pattern of eventPatterns) {
        const match = text.match(pattern);
        if (match) {
          return this.parseMatchedEvent(match, timezone);
        }
      }

      return null;
    } catch (error) {
      logError('Failed to parse event from text', error as Error, { text });
      return null;
    }
  }

  private parseMatchedEvent(match: RegExpMatchArray, timezone: string): CalendarEvent {
    const now = new Date();
    let startDate = new Date();
    let hour = 9; // Default to 9 AM
    let minute = 0;
    let summary = '';

    if (match[0].toLowerCase().includes('tomorrow')) {
      startDate.setDate(now.getDate() + 1);
      hour = parseInt(match[2]);
      minute = match[3] ? parseInt(match[3]) : 0;
      summary = match[4];
    } else if (match[0].toLowerCase().includes('today')) {
      hour = parseInt(match[2]);
      minute = match[3] ? parseInt(match[3]) : 0;
      summary = match[4];
    } else {
      // More complex parsing for other patterns
      summary = match[match.length - 1]; // Last capture group is usually the summary
      hour = parseInt(match[3] || match[5] || '9');
      minute = parseInt(match[4] || match[6] || '0');
      
      // Handle AM/PM
      const ampm = match.find(group => group && /am|pm/i.test(group));
      if (ampm && ampm.toLowerCase() === 'pm' && hour < 12) {
        hour += 12;
      } else if (ampm && ampm.toLowerCase() === 'am' && hour === 12) {
        hour = 0;
      }
    }

    // Set the time
    startDate.setHours(hour, minute, 0, 0);

    // End time is 1 hour later by default
    const endDate = new Date(startDate);
    endDate.setHours(startDate.getHours() + 1);

    // Format timezone offset
    const tzOffset = this.getTimezoneOffset(timezone);

    return {
      summary: summary.trim(),
      start: {
        dateTime: startDate.toISOString().replace('Z', tzOffset),
        timeZone: timezone,
      },
      end: {
        dateTime: endDate.toISOString().replace('Z', tzOffset),
        timeZone: timezone,
      },
    };
  }

  private getTimezoneOffset(timezone: string): string {
    // Simplified timezone handling - in production you'd use a proper library
    const offsets: Record<string, string> = {
      'America/Vancouver': '-08:00',
      'America/Toronto': '-05:00',
      'America/New_York': '-05:00',
      'America/Los_Angeles': '-08:00',
      'Europe/London': '+00:00',
      'UTC': '+00:00',
    };

    return offsets[timezone] || '+00:00';
  }

  async hasValidTokens(userId: string): Promise<boolean> {
    try {
      const { data: tokenRecord, error } = await supabase
        .from('oauth_tokens')
        .select('refresh_token, expires_at')
        .eq('user_id', userId)
        .eq('provider', 'google')
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"

      return !!tokenRecord?.refresh_token;
    } catch (error) {
      logError('Failed to check Google tokens', error as Error, { userId });
      return false;
    }
  }

  async revokeTokens(userId: string): Promise<void> {
    try {
      const auth = await this.getAuthenticatedClient(userId);
      
      await retryGoogle(async () => {
        await auth.revokeCredentials();
      });

      const { error } = await supabase
        .from('oauth_tokens')
        .delete()
        .eq('user_id', userId)
        .eq('provider', 'google');

      if (error) throw error;

      logBusiness('google_tokens_revoked', userId);
    } catch (error) {
      logError('Failed to revoke Google tokens', error as Error, { userId });
      throw error;
    }
  }
}