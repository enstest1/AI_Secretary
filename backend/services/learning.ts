import { supabase } from '../utils/supabase.js';
import { logger } from '../utils/logger.js';
import { logBusiness, logError } from '../utils/logger.js';
import { singleton } from 'tsyringe';

export interface FeedbackData {
  userId: string;
  noteId?: string;
  feedbackType: 'clarification_response' | 'thumbs_up' | 'thumbs_down' | 'category_override';
  originalSuggestion: any;
  userResponse: any;
  confidenceScore?: number;
  context?: any;
}

export interface LexiconEntry {
  userId: string;
  word: string;
  count: number;
  category?: string;
}

export interface LearningConfig {
  userId: string;
  clarifierMode: 'silent' | 'light' | 'always';
  confidenceThreshold: number;
  learningEnabled: boolean;
  digestTime: string;
  digestFrequency: 'daily' | 'weekly' | 'never';
}

@singleton()
export class LearningService {
  /**
   * Record user feedback for learning
   */
  async recordFeedback(feedback: FeedbackData): Promise<void> {
    try {
      const { error } = await supabase
        .from('feedback')
        .insert({
          user_id: feedback.userId,
          note_id: feedback.noteId,
          feedback_type: feedback.feedbackType,
          original_suggestion: feedback.originalSuggestion,
          user_response: feedback.userResponse,
          confidence_score: feedback.confidenceScore,
          context: feedback.context
        });

      if (error) throw error;

      logBusiness('feedback_recorded', feedback.userId as any, {
        feedbackType: feedback.feedbackType as any,
        noteId: feedback.noteId as any,
        confidenceScore: feedback.confidenceScore as any
      });

      logger.info('[LearningService] Feedback recorded', { feedback });
    } catch (error) {
      logger.error('[LearningService] Failed to record feedback', { error, feedback });
      logError('Failed to record feedback', error as Error, { feedback });
    }
  }

  /**
   * Update user lexicon with new words
   */
  async updateLexicon(entries: LexiconEntry[]): Promise<void> {
    try {
      for (const entry of entries) {
        const { error } = await supabase
          .from('lexicon_user')
          .upsert({
            user_id: entry.userId,
            word: entry.word,
            count: entry.count,
            category: entry.category,
            updated_at: new Date().toISOString()
          }, {
            onConflict: 'user_id,word'
          });

        if (error) throw error;
      }

      logger.info('[LearningService] Lexicon updated', { entryCount: entries.length });
    } catch (error) {
      logger.error('[LearningService] Failed to update lexicon', { error, entries });
      logError('Failed to update lexicon', error as Error, { entries });
    }
  }

  /**
   * Get user's learning configuration
   */
  async getLearningConfig(userId: string): Promise<LearningConfig | null> {
    try {
      const { data: config, error } = await supabase
        .from('learning_config')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"

      return config ? {
        userId: config.user_id,
        clarifierMode: config.clarifier_mode,
        confidenceThreshold: Number(config.confidence_threshold),
        learningEnabled: config.learning_enabled,
        digestTime: config.digest_time,
        digestFrequency: config.digest_frequency
      } : null;
    } catch (error) {
      logger.error('[LearningService] Failed to get learning config', { error, userId });
      return null;
    }
  }

  /**
   * Update user's learning configuration
   */
  async updateLearningConfig(userId: string, updates: Partial<LearningConfig>): Promise<LearningConfig | null> {
    try {
      const updateData: any = {};
      if (updates.clarifierMode) updateData.clarifier_mode = updates.clarifierMode;
      if (updates.confidenceThreshold) updateData.confidence_threshold = updates.confidenceThreshold;
      if (updates.learningEnabled !== undefined) updateData.learning_enabled = updates.learningEnabled;
      if (updates.digestTime) updateData.digest_time = updates.digestTime;
      if (updates.digestFrequency) updateData.digest_frequency = updates.digestFrequency;

      const { data: config, error } = await supabase
        .from('learning_config')
        .update(updateData)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;

      if (config) {
        logBusiness('learning_config_updated', userId, { updates });
        return {
          userId: config.user_id,
          clarifierMode: config.clarifier_mode,
          confidenceThreshold: Number(config.confidence_threshold),
          learningEnabled: config.learning_enabled,
          digestTime: config.digest_time,
          digestFrequency: config.digest_frequency
        };
      }

      return null;
    } catch (error) {
      logger.error('[LearningService] Failed to update learning config', { error, userId, updates });
      return null;
    }
  }

  /**
   * Get user's personal lexicon for categorization
   */
  async getUserLexicon(userId: string): Promise<LexiconEntry[]> {
    try {
      const { data: entries, error } = await supabase
        .from('lexicon_user')
        .select('*')
        .eq('user_id', userId)
        .order('count', { ascending: false });

      if (error) throw error;

      return entries.map((entry: any) => ({
        userId: entry.user_id,
        word: entry.word,
        count: entry.count,
        category: entry.category || undefined
      }));
    } catch (error) {
      logger.error('[LearningService] Failed to get user lexicon', { error, userId });
      return [];
    }
  }

  /**
   * Record learning event for analytics
   */
  async recordLearningEvent(userId: string, eventType: string, eventData: any): Promise<void> {
    try {
      const { error } = await supabase
        .from('learning_events')
        .insert({
          user_id: userId,
          event_type: eventType,
          event_data: eventData
        });

      if (error) throw error;

      logger.info('[LearningService] Learning event recorded', { userId, eventType, eventData });
    } catch (error) {
      logger.error('[LearningService] Failed to record learning event', { error, userId, eventType, eventData });
    }
  }

  /**
   * Analyze user feedback to adjust confidence thresholds
   */
  async analyzeFeedbackAndAdjustThresholds(userId: string): Promise<void> {
    try {
      // Get recent feedback
      const { data: recentFeedback, error } = await supabase
        .from('feedback')
        .select('*')
        .eq('user_id', userId)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()); // Last 7 days

      if (error) throw error;

      if (recentFeedback.length === 0) return;

      // Count ignored clarifications
      const ignoredClarifications = recentFeedback.filter(
        (f: any) => f.feedback_type === 'clarification_response' && 
             f.original_suggestion?.category !== f.user_response?.category
      ).length;

      // If user ignores many clarifications, raise the threshold
      if (ignoredClarifications > 3) {
        const currentConfig = await this.getLearningConfig(userId);
        if (currentConfig && currentConfig.confidenceThreshold < 0.9) {
          const newThreshold = Math.min(0.9, currentConfig.confidenceThreshold + 0.05);
          await this.updateLearningConfig(userId, { confidenceThreshold: newThreshold });
          
          await this.recordLearningEvent(userId, 'threshold_adjusted', {
            reason: 'high_ignored_clarifications',
            oldThreshold: currentConfig.confidenceThreshold,
            newThreshold: newThreshold,
            ignoredCount: ignoredClarifications
          });
        }
      }

      logger.info('[LearningService] Feedback analysis completed', { 
        userId, 
        totalFeedback: recentFeedback.length,
        ignoredClarifications 
      });
    } catch (error) {
      logger.error('[LearningService] Failed to analyze feedback', { error, userId });
    }
  }
} 