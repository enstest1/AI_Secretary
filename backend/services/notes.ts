console.log('NotesService file loaded');
import { MemoryService } from './memory.js';
import { AIService } from './ai.js';
import { supabase } from '../utils/supabase.js';
import type { Note, NewNote, NoteUpdate } from '../types/database.js';
import { logBusiness, logError } from '../utils/logger.js';
import { logger } from '../utils/logger.js';
import { singleton, inject } from 'tsyringe';

@singleton()
export class NotesService {
  constructor(
    @inject(MemoryService) private memoryService: MemoryService,
    @inject(AIService) private aiService: AIService
  ) {
    // Diagnostic log to confirm constructor is called
    console.log('*** NotesService constructor called! ***');
    console.log('NotesService constructor called (with MemoryService + AIService)');
  }

  async addNote(userId: string, text: string, category?: string, priority: 'LOW' | 'MED' | 'HIGH' = 'MED', dueDate?: Date | string): Promise<Note> {
    if (!userId || !text) throw new Error('User ID and text are required');
    try {
      const detectedPriority = this.detectPriority(text) || priority;
      const aiResult = await this.aiService.categorizeNote(text, userId);
      const finalCategory = category || aiResult.category;
      
      // Robust dueDate handling
      let dueDateString: string | undefined = undefined;
      if (dueDate) {
        if (typeof dueDate === 'string') {
          dueDateString = dueDate;
        } else if (dueDate instanceof Date) {
          dueDateString = dueDate.toISOString();
        }
      }
      
      const newNote: NewNote = {
        user_id: userId,
        text,
        category: finalCategory,
        suggested_category: aiResult.category,
        priority: detectedPriority,
        due_date: dueDateString,
        status: 'active',
      };

      const { data, error } = await supabase.from('notes').insert(newNote).select().single();
      if (error) throw error;
      
      // For memoryService, always pass a Date or undefined
      let dueDateForMemory: Date | undefined = undefined;
      if (dueDate) {
        if (typeof dueDate === 'string') {
          const parsed = new Date(dueDate);
          dueDateForMemory = isNaN(parsed.getTime()) ? undefined : parsed;
        } else if (dueDate instanceof Date) {
          dueDateForMemory = dueDate;
        }
      }

      this.memoryService.addNoteMemory(userId, data.id, text, finalCategory, detectedPriority, dueDateForMemory).catch(err => logger.error('MemoryService call failed', err));
      return data as Note;
    } catch (error) {
      logError('Failed to add note', error as Error, { userId });
      throw error;
    }
  }

  async listNotes(userId: string, status: 'active' | 'completed' | 'archived' = 'active', limit: number = 50): Promise<Note[]> {
    try {
      const { data, error } = await supabase.from('notes').select('*').eq('user_id', userId).eq('status', status).order('created_at', { ascending: false }).limit(limit);
      if (error) throw error;
      return data || [];
    } catch (error) {
      logError('Failed to list notes', error as Error, { userId });
      return [];
    }
  }

  async completeNote(userId: string, noteId: string): Promise<Note | null> {
    try {
      const { data, error } = await supabase.from('notes').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', noteId).eq('user_id', userId).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logError('Failed to complete note', error as Error, { userId, noteId });
      return null;
    }
  }

  async updateNote(userId: string, noteId: string, updates: Partial<NoteUpdate>): Promise<Note | null> {
    try {
      updates.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from('notes').update(updates).eq('id', noteId).eq('user_id', userId).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logError('Failed to update note', error as Error, { userId, noteId });
      return null;
    }
  }

  async deleteNote(userId: string, noteId: string): Promise<boolean> {
    try {
      const { count, error } = await supabase.from('notes').delete({ count: 'exact' }).eq('id', noteId).eq('user_id', userId);
      if (error) throw error;
      return (count ?? 0) > 0;
    } catch (error) {
      logError('Failed to delete note', error as Error, { userId, noteId });
      return false;
    }
  }

  private detectPriority(text: string): 'LOW' | 'MED' | 'HIGH' | null {
    if (!text) return null;
    const lowerText = text.toLowerCase();
    if (lowerText.includes('urgent') || lowerText.includes('asap')) return 'HIGH';
    if (lowerText.includes('low priority')) return 'LOW';
    return null;
  }

  /**
   * Handle clarification response from user (stub)
   */
  async handleClarification(userId: string, noteId: string, clarification: any): Promise<Note | null> {
    // TODO: Implement real logic
    return null;
  }
}