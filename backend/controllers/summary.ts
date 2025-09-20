import { Router } from 'express';
import { SummaryService } from '../services/summary.js';
import { logger } from '../utils/logger.js';

const router = Router();
const summaryService = new SummaryService();

/**
 * @route POST /api/summary
 * @desc Generate a summary for a user
 */
router.post('/', async (req, res) => {
  const { userId, type, date } = req.body;
  
  try {
    const summary = await summaryService.generateSummary({
      userId,
      type: type || 'daily',
      date: date ? new Date(date) : new Date()
    });
    
    res.json(summary);
  } catch (err: any) {
    logger.error('[SummaryController] Failed to generate summary', { error: err, body: req.body });
    res.status(500).json({ error: 'Failed to generate summary', details: err.message });
  }
});

/**
 * @route POST /api/summary/batch
 * @desc Generate summaries for all users (admin endpoint)
 */
router.post('/batch', async (req, res) => {
  const { type } = req.body;
  
  try {
    await summaryService.generateAllSummaries(type || 'daily');
    res.json({ success: true, message: 'Batch summary generation completed' });
  } catch (err: any) {
    logger.error('[SummaryController] Failed to generate batch summaries', { error: err, body: req.body });
    res.status(500).json({ error: 'Failed to generate batch summaries', details: err.message });
  }
});

export default router; 