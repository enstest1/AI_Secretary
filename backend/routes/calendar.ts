import { Router } from 'express';
import { CalendarController } from '../controllers/calendar.js';

const router = Router();
const calendarController = new CalendarController();

/**
 * @route GET /api/calendar/events/:userId
 * @desc Get calendar events for a user
 */
router.get('/events/:userId', calendarController.getEvents.bind(calendarController));

/**
 * @route POST /api/calendar/events/:userId
 * @desc Create a new calendar event
 */
router.post('/events/:userId', calendarController.createEvent.bind(calendarController));

/**
 * @route PUT /api/calendar/events/:userId/:eventId
 * @desc Update an existing calendar event
 */
router.put('/events/:userId/:eventId', calendarController.updateEvent.bind(calendarController));

/**
 * @route DELETE /api/calendar/events/:userId/:eventId
 * @desc Delete a calendar event
 */
router.delete('/events/:userId/:eventId', calendarController.deleteEvent.bind(calendarController));

export default router;
