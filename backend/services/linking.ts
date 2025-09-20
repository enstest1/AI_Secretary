import { singleton, inject } from 'tsyringe';
import { getDatabase } from '../utils/database.js';
import type { User, NewUser, UserUpdate, NewTempUser } from '../types/database.js';
import { logBusiness, logError } from '../utils/logger.js';
import { MemoryService } from './memory.js';

@singleton()
export class LinkingService {
  constructor(
    @inject(MemoryService) private memoryService: MemoryService
  ) {
    console.log('LinkingService constructor called');
  }

  async generateLinkCode(): Promise<{ code: string; tempUserId: string }> {
    try {
      // Use Supabase for this method to avoid database initialization issues
      const { supabase } = await import('../utils/supabase.js');
      
      // Generate a 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Check if code already exists and generate new one if needed
      const { data: existingCode } = await supabase
        .from('temp_users')
        .select('id')
        .eq('link_code', code)
        .gt('expires_at', new Date().toISOString())
        .single();
      
      if (existingCode) {
        // Recursively try again with new code
        return await this.generateLinkCode();
      }

      // Create temporary user record (expires in 10 minutes)
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 10);

      const { data: createdTempUser, error } = await supabase
        .from('temp_users')
        .insert({
          link_code: code,
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      logBusiness('link_code_generated', undefined, {
        tempUserId: createdTempUser.id,
        code,
        expiresAt,
      });

      return {
        code,
        tempUserId: createdTempUser.id,
      };
    } catch (error) {
      logError('Failed to generate link code', error as Error);
      throw error;
    }
  }

  async bindUserToWhatsApp(linkCode: string, waId: string): Promise<User> {
    try {
      // Use Supabase for this method to avoid database initialization issues
      const { supabase } = await import('../utils/supabase.js');

      // Find and validate the temporary user
      const { data: tempUser, error: tempUserError } = await supabase
        .from('temp_users')
        .select('*')
        .eq('link_code', linkCode)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (tempUserError || !tempUser) {
        throw new Error('Invalid or expired link code');
      }

      // Check if WhatsApp ID is already linked
      const { data: existingUser, error: existingUserError } = await supabase
        .from('users')
        .select('*')
        .eq('wa_id', waId)
        .single();

      if (existingUserError && existingUserError.code !== 'PGRST116') {
        throw existingUserError;
      }

      if (existingUser) {
        // Update existing user with new link code info
        const { data: updatedUser, error: updateError } = await supabase
          .from('users')
          .update({
            link_code: linkCode,
            link_code_expires_at: tempUser.expires_at,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingUser.id)
          .select()
          .single();

        if (updateError) throw updateError;

        // Clean up temp user
        await this.cleanupTempUserSupabase(tempUser.id);

        logBusiness('user_relinked', updatedUser.id, {
          waId,
          linkCode,
          wasExistingUser: true,
        });

        return updatedUser;
      }

      // Create new user
      const { data: createdUser, error: createError } = await supabase
        .from('users')
        .insert({
          wa_id: waId,
          link_code: linkCode,
          link_code_expires_at: tempUser.expires_at,
          timezone: 'America/Vancouver', // Default timezone
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (createError) throw createError;

      // Clean up temp user
      await this.cleanupTempUserSupabase(tempUser.id);

      // Initialize user in memory system
      const runId = this.memoryService.generateRunId();
      await this.memoryService.addMemory({
        userId: createdUser.id,
        text: `User linked WhatsApp account ${waId} using link code ${linkCode}`,
        metadata: {
          type: 'user_linking',
          waId,
          linkCode,
          runId,
          timestamp: new Date().toISOString(),
        },
      });

      logBusiness('user_linked', createdUser.id, {
        waId,
        linkCode,
        wasExistingUser: false,
      });

      return createdUser;
    } catch (error) {
      logError('Failed to bind user to WhatsApp', error as Error, {
        linkCode,
        waId,
      });
      throw error;
    }
  }

  async getUserByWhatsAppId(waId: string): Promise<User | null> {
    try {
      // Use Supabase for this method to avoid database initialization issues
      const { supabase } = await import('../utils/supabase.js');

      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('wa_id', waId)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"

      return user || null;
    } catch (error) {
      logError('Failed to get user by WhatsApp ID', error as Error, { waId });
      return null;
    }
  }

  async getUserById(userId: string): Promise<User | null> {
    try {
      // Use Supabase for this method to avoid database initialization issues
      const { supabase } = await import('../utils/supabase.js');

      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"

      return user || null;
    } catch (error) {
      logError('Failed to get user by ID', error as Error, { userId });
      return null;
    }
  }

  async updateUserSettings(
    userId: string,
    updates: Partial<{
      timezone: string;
      googleRefreshToken: string;
      msRefreshToken: string;
    }>
  ): Promise<User | null> {
    try {
      const db = getDatabase();

      const updateData: UserUpdate = {
        updated_at: new Date(),
      };

      if (updates.timezone !== undefined) updateData.timezone = updates.timezone;
      if (updates.googleRefreshToken !== undefined) updateData.google_refresh_token = updates.googleRefreshToken;
      if (updates.msRefreshToken !== undefined) updateData.ms_refresh_token = updates.msRefreshToken;

      const user = await db
        .updateTable('users')
        .set(updateData)
        .where('id', '=', userId)
        .returningAll()
        .executeTakeFirst();

      if (user) {
        logBusiness('user_settings_updated', userId, {
          updatedFields: Object.keys(updates),
        });
      }

      return user || null;
    } catch (error) {
      logError('Failed to update user settings', error as Error, {
        userId,
        updateFields: Object.keys(updates),
      });
      return null;
    }
  }

  async validateLinkCode(linkCode: string): Promise<{ valid: boolean; tempUserId?: string }> {
    try {
      const db = getDatabase();

      const tempUser = await db
        .selectFrom('temp_users')
        .select(['id', 'expires_at'])
        .where('link_code', '=', linkCode)
        .executeTakeFirst();

      if (!tempUser) {
        return { valid: false };
      }

      if (new Date() > tempUser.expires_at) {
        // Clean up expired code
        await this.cleanupTempUser(tempUser.id);
        return { valid: false };
      }

      return { valid: true, tempUserId: tempUser.id };
    } catch (error) {
      logError('Failed to validate link code', error as Error, { linkCode });
      return { valid: false };
    }
  }

  async cleanupExpiredCodes(): Promise<number> {
    try {
      const db = getDatabase();

      const result = await db
        .deleteFrom('temp_users')
        .where('expires_at', '<', new Date())
        .executeTakeFirst();

      const deletedCount = result.numDeletedRows;

      if (deletedCount > 0) {
        logBusiness('expired_codes_cleaned', undefined, {
          deletedCount,
        });
      }

      return Number(deletedCount);
    } catch (error) {
      logError('Failed to cleanup expired codes', error as Error);
      return 0;
    }
  }

  private async cleanupTempUser(tempUserId: string): Promise<void> {
    try {
      const db = getDatabase();

      await db
        .deleteFrom('temp_users')
        .where('id', '=', tempUserId)
        .execute();

      logBusiness('temp_user_cleaned', undefined, { tempUserId });
    } catch (error) {
      logError('Failed to cleanup temp user', error as Error, { tempUserId });
    }
  }

  private async cleanupTempUserSupabase(tempUserId: string): Promise<void> {
    try {
      const { supabase } = await import('../utils/supabase.js');

      const { error } = await supabase
        .from('temp_users')
        .delete()
        .eq('id', tempUserId);

      if (error) throw error;

      logBusiness('temp_user_cleaned', undefined, { tempUserId });
    } catch (error) {
      logError('Failed to cleanup temp user', error as Error, { tempUserId });
    }
  }

  async getUserStats(userId: string): Promise<{
    linkedSince: Date;
    googleConnected: boolean;
    microsoftConnected: boolean;
    totalNotes: number;
    totalMemories: number;
  }> {
    try {
      const db = getDatabase();

      const user = await this.getUserById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const [noteCount, memoryStats] = await Promise.all([
        db
          .selectFrom('notes')
          .select((eb) => eb.fn.count('id').as('count'))
          .where('user_id', '=', userId)
          .executeTakeFirst(),
        this.memoryService.getMemoryStats(userId),
      ]);

      const googleConnected = await db
        .selectFrom('oauth_tokens')
        .select('id')
        .where('user_id', '=', userId)
        .where('provider', '=', 'google')
        .where('refresh_token', 'is not', null)
        .executeTakeFirst()
        .then(result => !!result);

      const microsoftConnected = await db
        .selectFrom('oauth_tokens')
        .select('id')
        .where('user_id', '=', userId)
        .where('provider', '=', 'microsoft')
        .where('refresh_token', 'is not', null)
        .executeTakeFirst()
        .then(result => !!result);

      return {
        linkedSince: user.created_at,
        googleConnected,
        microsoftConnected,
        totalNotes: Number(noteCount?.count || 0),
        totalMemories: memoryStats.total,
      };
    } catch (error) {
      logError('Failed to get user stats', error as Error, { userId });
      return {
        linkedSince: new Date(),
        googleConnected: false,
        microsoftConnected: false,
        totalNotes: 0,
        totalMemories: 0,
      };
    }
  }

  async unlinkUser(userId: string): Promise<boolean> {
    try {
      const db = getDatabase();

      // Delete all user data in correct order (foreign key constraints)
      await db.transaction().execute(async (trx) => {
        await trx.deleteFrom('oauth_tokens').where('user_id', '=', userId).execute();
        await trx.deleteFrom('wa_messages').where('wa_id', '=', 
          (await trx.selectFrom('users').select('wa_id').where('id', '=', userId).executeTakeFirst())?.wa_id || ''
        ).execute();
        await trx.deleteFrom('notes').where('user_id', '=', userId).execute();
        await trx.deleteFrom('users').where('id', '=', userId).execute();
      });

      logBusiness('user_unlinked', userId);

      return true;
    } catch (error) {
      logError('Failed to unlink user', error as Error, { userId });
      return false;
    }
  }

  async isUserLinked(waId: string): Promise<boolean> {
    const user = await this.getUserByWhatsAppId(waId);
    return !!user;
  }

  async getTotalUserCount(): Promise<number> {
    try {
      const db = getDatabase();

      const result = await db
        .selectFrom('users')
        .select((eb) => eb.fn.count('id').as('count'))
        .executeTakeFirst();

      return Number(result?.count || 0);
    } catch (error) {
      logError('Failed to get total user count', error as Error);
      return 0;
    }
  }

  async getRecentUsers(limit: number = 10): Promise<Array<{ id: string; waId: string; createdAt: Date; timezone: string }>> {
    try {
      const db = getDatabase();

      const users = await db
        .selectFrom('users')
        .select(['id', 'wa_id', 'created_at', 'timezone'])
        .orderBy('created_at', 'desc')
        .limit(limit)
        .execute();

      return users.map(user => ({
        id: user.id,
        waId: user.wa_id,
        createdAt: user.created_at,
        timezone: user.timezone,
      }));
    } catch (error) {
      logError('Failed to get recent users', error as Error, { limit });
      return [];
    }
  }

  /**
   * Create a new user with WhatsApp ID (for onboarding)
   */
  async createUserWithWaId(waId: string): Promise<User> {
    try {
      // Use Supabase for this method to avoid database initialization issues
      const { supabase } = await import('../utils/supabase.js');
      
      const { data: createdUser, error } = await supabase
        .from('users')
        .insert({
          wa_id: waId,
          timezone: 'America/Vancouver', // Default timezone
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      logBusiness('user_onboarded', createdUser.id, { waId });
      return createdUser;
    } catch (error) {
      logError('Failed to create user with WhatsApp ID', error as Error, { waId });
      throw error;
    }
  }
}