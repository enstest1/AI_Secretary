import { Request, Response } from 'express';
import { container } from 'tsyringe';
import { GoogleCalendarService } from '../services/google.js';
import { LinkingService } from '../services/linking.js';
import { logBusiness, logError, logHttp } from '../utils/logger.js';
import type { CalendarEvent } from '../../shared/types.js';

export class CalendarController {
  // LAZY GETTERS: Resolve services only when they are first accessed.
  private get googleService(): GoogleCalendarService {
    return container.resolve(GoogleCalendarService);
  }
  private get linkingService(): LinkingService {
    return container.resolve(LinkingService);
  }

  /**
   * Get calendar events for a user within a time range
   */
  async getEvents(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;
    const { timeMin, timeMax } = req.query;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const events = await this.googleService.getEvents(
        userId,
        timeMin ? new Date(timeMin as string) : undefined,
        timeMax ? new Date(timeMax as string) : undefined
      );

      res.json({ events });

      logBusiness('calendar_events_retrieved', userId, {
        count: events.length,
        timeMin: timeMin as string,
        timeMax: timeMax as string,
      });
      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to get calendar events', error as Error, { userId });
      res.status(500).json({ error: 'Failed to get calendar events' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  /**
   * Create a new calendar event
   */
  async createEvent(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;
    const event = req.body as CalendarEvent;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const eventId = await this.googleService.createEvent(userId, event);

      res.json({ eventId });

      logBusiness('calendar_event_created', userId, {
        eventId,
        summary: event.summary,
        start: event.start.dateTime,
      });
      logHttp('POST', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to create calendar event', error as Error, {
        userId,
        eventSummary: event.summary,
      });
      res.status(500).json({ error: 'Failed to create calendar event' });
      logHttp('POST', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  /**
   * Update an existing calendar event
   */
  async updateEvent(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId, eventId } = req.params;
    const event = req.body as Partial<CalendarEvent>;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      await this.googleService.updateEvent(userId, eventId, event);

      res.json({ success: true });

      logBusiness('calendar_event_updated', userId, {
        eventId,
        changes: Object.keys(event),
      });
      logHttp('PUT', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to update calendar event', error as Error, {
        userId,
        eventId,
      });
      res.status(500).json({ error: 'Failed to update calendar event' });
      logHttp('PUT', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  /**
   * Delete a calendar event
   */
  async deleteEvent(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId, eventId } = req.params;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      await this.googleService.deleteEvent(userId, eventId);

      res.json({ success: true });

      logBusiness('calendar_event_deleted', userId, { eventId });
      logHttp('DELETE', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to delete calendar event', error as Error, {
        userId,
        eventId,
      });
      res.status(500).json({ error: 'Failed to delete calendar event' });
      logHttp('DELETE', req.originalUrl, 500, Date.now() - startTime);
    }
  }
} 