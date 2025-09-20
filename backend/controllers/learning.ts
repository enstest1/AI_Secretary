import { Request, Response } from 'express';
import { LearningService, FeedbackData, LearningConfig } from '../services/learning.js';
import { logger } from '../utils/logger.js';
import { logBusiness } from '../utils/logger.js';

const learningService = new LearningService();

export class LearningController {
  /**
   * Record user feedback for learning
   */
  async recordFeedback(req: Request, res: Response): Promise<void> {
    try {
      const { userId, noteId, feedbackType, originalSuggestion, userResponse, confidenceScore, context } = req.body;

      if (!userId || !feedbackType) {
        res.status(400).json({ error: 'userId and feedbackType are required' });
        return;
      }

      const feedback: FeedbackData = {
        userId,
        noteId,
        feedbackType,
        originalSuggestion,
        userResponse,
        confidenceScore,
        context
      };

      await learningService.recordFeedback(feedback);

      res.status(200).json({ 
        success: true, 
        message: 'Feedback recorded successfully' 
      });

      logBusiness('feedback_api_called', userId, { feedbackType, noteId });
    } catch (error) {
      logger.error('[LearningController] Failed to record feedback', { error, body: req.body });
      res.status(500).json({ error: 'Failed to record feedback' });
    }
  }

  /**
   * Get user's learning configuration
   */
  async getLearningConfig(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const config = await learningService.getLearningConfig(userId);

      if (!config) {
        // Create default config if none exists
        const defaultConfig: Partial<LearningConfig> = {
          clarifierMode: 'light',
          confidenceThreshold: 0.7,
          learningEnabled: true,
          digestTime: '09:00',
          digestFrequency: 'daily'
        };

        const newConfig = await learningService.updateLearningConfig(userId, defaultConfig);
        res.status(200).json(newConfig);
      } else {
        res.status(200).json(config);
      }

      logBusiness('learning_config_retrieved', userId);
    } catch (error) {
      logger.error('[LearningController] Failed to get learning config', { error, params: req.params });
      res.status(500).json({ error: 'Failed to get learning configuration' });
    }
  }

  /**
   * Update user's learning configuration
   */
  async updateLearningConfig(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const updates = req.body;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const config = await learningService.updateLearningConfig(userId, updates);

      if (config) {
        res.status(200).json(config);
        logBusiness('learning_config_updated', userId, { updates });
      } else {
        res.status(404).json({ error: 'User learning configuration not found' });
      }
    } catch (error) {
      logger.error('[LearningController] Failed to update learning config', { error, params: req.params, body: req.body });
      res.status(500).json({ error: 'Failed to update learning configuration' });
    }
  }

  /**
   * Get user's personal lexicon
   */
  async getUserLexicon(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const lexicon = await learningService.getUserLexicon(userId);
      res.status(200).json(lexicon);

      logBusiness('lexicon_retrieved', userId, { entryCount: lexicon.length });
    } catch (error) {
      logger.error('[LearningController] Failed to get user lexicon', { error, params: req.params });
      res.status(500).json({ error: 'Failed to get user lexicon' });
    }
  }

  /**
   * Analyze feedback and adjust thresholds
   */
  async analyzeFeedback(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      await learningService.analyzeFeedbackAndAdjustThresholds(userId);

      res.status(200).json({ 
        success: true, 
        message: 'Feedback analysis completed' 
      });

      logBusiness('feedback_analysis_completed', userId);
    } catch (error) {
      logger.error('[LearningController] Failed to analyze feedback', { error, params: req.params });
      res.status(500).json({ error: 'Failed to analyze feedback' });
    }
  }

  /**
   * Record learning event
   */
  async recordLearningEvent(req: Request, res: Response): Promise<void> {
    try {
      const { userId, eventType, eventData } = req.body;

      if (!userId || !eventType) {
        res.status(400).json({ error: 'userId and eventType are required' });
        return;
      }

      await learningService.recordLearningEvent(userId, eventType, eventData);

      res.status(200).json({ 
        success: true, 
        message: 'Learning event recorded successfully' 
      });

      logBusiness('learning_event_recorded', userId, { eventType });
    } catch (error) {
      logger.error('[LearningController] Failed to record learning event', { error, body: req.body });
      res.status(500).json({ error: 'Failed to record learning event' });
    }
  }
} 