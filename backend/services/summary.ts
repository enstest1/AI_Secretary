import { supabase } from '../utils/supabase.js';
import { AIService, AISummaryResult } from './ai.js';
import { logger } from '../utils/logger.js';
import { logBusiness, logError } from '../utils/logger.js';

export interface SummaryRequest {
  userId: string;
  type: 'daily' | 'weekly';
  date?: Date;
}

export interface SummaryResponse {
  summary: AISummaryResult;
  noteCount: number;
  activeCount: number;
  completedCount: number;
  overdueCount: number;
  needsClarificationCount: number;
}

export class SummaryService {
  private aiService: AIService;

  constructor() {
    this.aiService = new AIService();
  }

  /**
   * Generate a summary for a user
   */
  async generateSummary(request: SummaryRequest): Promise<SummaryResponse> {
    logger.info('[SummaryService] generateSummary called', { request });
    
    try {
      const { userId, type, date = new Date() } = request;

      // Calculate date range
      const startDate = this.getStartDate(type, date);
      const endDate = this.getEndDate(type, date);

      logger.info('[SummaryService] Date range calculated', { startDate, endDate });

      // Fetch notes for the period
      const { data: notes, error } = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', userId)
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString())
        .order('created_at', { ascending: false });

      if (error) throw error;

      logger.info('[SummaryService] Notes fetched', { count: notes.length });

      // Calculate statistics
      const activeNotes = notes.filter(n => n.status === 'active');
      const completedNotes = notes.filter(n => n.status === 'completed');
      const overdueNotes = notes.filter(n => {
        if (n.status !== 'active' || !n.due_date) return false;
        return new Date(n.due_date) < new Date();
      });
      const needsClarificationNotes = notes.filter(n => 
        n.category === 'unsorted' || n.suggested_category !== n.category
      );

      // Generate AI summary
      const notesForAI = notes.map(note => ({
        text: note.text,
        category: note.category || 'other',
        priority: note.priority,
        status: note.status
      }));
      
      const summary = await this.aiService.generateSummary(notesForAI);

      const response: SummaryResponse = {
        summary,
        noteCount: notes.length,
        activeCount: activeNotes.length,
        completedCount: completedNotes.length,
        overdueCount: overdueNotes.length,
        needsClarificationCount: needsClarificationNotes.length,
      };

      logBusiness('summary_generated', userId, {
        type,
        date: date.toISOString(),
        noteCount: notes.length,
        activeCount: activeNotes.length,
        completedCount: completedNotes.length,
        overdueCount: overdueNotes.length,
      });

      return response;
    } catch (error) {
      logger.error('[SummaryService] Failed to generate summary', { error, request });
      logError('Failed to generate summary', error as Error, { request });
      throw error;
    }
  }

  /**
   * Get all users for batch summary generation
   */
  async getAllUsers(): Promise<string[]> {
    try {
      const { data: users, error } = await supabase
        .from('users')
        .select('id');
      
      if (error) throw error;

      return users.map((u: any) => u.id);
    } catch (error) {
      logger.error('[SummaryService] Failed to get all users', { error });
      return [];
    }
  }

  /**
   * Generate summaries for all users (for scheduled jobs)
   */
  async generateAllSummaries(type: 'daily' | 'weekly'): Promise<void> {
    logger.info('[SummaryService] generateAllSummaries called', { type });
    
    try {
      const users = await this.getAllUsers();
      const date = new Date();

      for (const userId of users) {
        try {
          await this.generateSummary({ userId, type, date });
          logger.info('[SummaryService] Summary generated for user', { userId, type });
        } catch (error) {
          logger.error('[SummaryService] Failed to generate summary for user', { userId, error });
        }
      }
    } catch (error) {
      logger.error('[SummaryService] Failed to generate all summaries', { error, type });
      throw error;
    }
  }

  /**
   * Calculate start date for summary period
   */
  private getStartDate(type: 'daily' | 'weekly', date: Date): Date {
    const start = new Date(date);
    
    if (type === 'daily') {
      start.setHours(0, 0, 0, 0);
    } else {
      // Weekly: start from Monday
      const day = start.getDay();
      const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
      start.setDate(diff);
      start.setHours(0, 0, 0, 0);
    }
    
    return start;
  }

  /**
   * Calculate end date for summary period
   */
  private getEndDate(type: 'daily' | 'weekly', date: Date): Date {
    const end = new Date(date);
    
    if (type === 'daily') {
      end.setHours(23, 59, 59, 999);
    } else {
      // Weekly: end on Sunday
      const day = end.getDay();
      const diff = end.getDate() - day + 7; // Go to next Sunday
      end.setDate(diff);
      end.setHours(23, 59, 59, 999);
    }
    
    return end;
  }
} 