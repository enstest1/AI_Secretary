import { Request, Response } from 'express';
import { logger } from '../utils/logger.js';
import { logBusiness } from '../utils/logger.js';
import { SummaryService } from '../services/summary.js';

const summaryService = new SummaryService();

export class SchedulerController {
  /**
   * Manually trigger daily summary for a user
   */
  async triggerDailySummary(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const summary = await summaryService.generateSummary({
        userId,
        type: 'daily',
        date: new Date()
      });

      res.status(200).json({ 
        success: true, 
        message: 'Daily summary generated successfully',
        summary 
      });

      logBusiness('daily_summary_triggered', userId);
    } catch (error) {
      logger.error('[SchedulerController] Failed to trigger daily summary', { error, params: req.params });
      res.status(500).json({ error: 'Failed to generate daily summary' });
    }
  }

  /**
   * Manually trigger weekly summary for a user
   */
  async triggerWeeklySummary(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      const summary = await summaryService.generateSummary({
        userId,
        type: 'weekly',
        date: new Date()
      });

      res.status(200).json({ 
        success: true, 
        message: 'Weekly summary generated successfully',
        summary 
      });

      logBusiness('weekly_summary_triggered', userId);
    } catch (error) {
      logger.error('[SchedulerController] Failed to trigger weekly summary', { error, params: req.params });
      res.status(500).json({ error: 'Failed to generate weekly summary' });
    }
  }

  /**
   * Get scheduler status
   */
  async getStatus(req: Request, res: Response): Promise<void> {
    try {
      res.status(200).json({
        status: 'active',
        timestamp: new Date(),
        features: {
          dailySummaries: true,
          weeklySummaries: true,
          learningAnalysis: true
        }
      });
    } catch (error) {
      logger.error('[SchedulerController] Failed to get status', { error });
      res.status(500).json({ error: 'Failed to get scheduler status' });
    }
  }
} 