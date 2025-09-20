import { Router } from 'express';
import { SchedulerController } from '../controllers/scheduler.js';

const router = Router();
const schedulerController = new SchedulerController();

/**
 * @route POST /api/scheduler/daily/:userId
 * @desc Manually trigger daily summary for a user
 */
router.post('/daily/:userId', schedulerController.triggerDailySummary.bind(schedulerController));

/**
 * @route POST /api/scheduler/weekly/:userId
 * @desc Manually trigger weekly summary for a user
 */
router.post('/weekly/:userId', schedulerController.triggerWeeklySummary.bind(schedulerController));

/**
 * @route GET /api/scheduler/status
 * @desc Get scheduler status
 */
router.get('/status', schedulerController.getStatus.bind(schedulerController));

export default router; 