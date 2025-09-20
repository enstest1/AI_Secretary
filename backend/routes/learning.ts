import { Router } from 'express';
import { LearningController } from '../controllers/learning.js';

const router = Router();
const learningController = new LearningController();

/**
 * @route POST /api/learning/feedback
 * @desc Record user feedback for learning
 */
router.post('/feedback', learningController.recordFeedback.bind(learningController));

/**
 * @route GET /api/learning/config/:userId
 * @desc Get user's learning configuration
 */
router.get('/config/:userId', learningController.getLearningConfig.bind(learningController));

/**
 * @route PUT /api/learning/config/:userId
 * @desc Update user's learning configuration
 */
router.put('/config/:userId', learningController.updateLearningConfig.bind(learningController));

/**
 * @route GET /api/learning/lexicon/:userId
 * @desc Get user's personal lexicon
 */
router.get('/lexicon/:userId', learningController.getUserLexicon.bind(learningController));

/**
 * @route POST /api/learning/analyze/:userId
 * @desc Analyze feedback and adjust thresholds
 */
router.post('/analyze/:userId', learningController.analyzeFeedback.bind(learningController));

/**
 * @route POST /api/learning/event
 * @desc Record learning event
 */
router.post('/event', learningController.recordLearningEvent.bind(learningController));

export default router; 