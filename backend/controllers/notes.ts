console.log('notesController file loaded');
import { Router } from 'express';
import { container } from 'tsyringe';
import { NotesService } from '../services/notes.js';
import { logger } from '../utils/logger.js';

const router = Router();

// Lazy resolution to avoid circular dependency during module loading
const getNotesService = () => container.resolve(NotesService);

/**
 * @route POST /api/notes
 * @desc Create a new note
 */
router.post('/', async (req, res) => {
  logger.info('POST /api/notes hit', { body: req.body });
  const { userId, text, category, priority, dueDate } = req.body;
  try {
    const notesService = getNotesService();
    const note = await notesService.addNote(userId, text, category, priority, dueDate);
    res.status(201).json(note);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to add note', details: err.message });
  }
});

/**
 * @route GET /api/notes
 * @desc List notes for a user
 */
router.get('/', async (req, res) => {
  const { userId, status, limit } = req.query;
  try {
    const notesService = getNotesService();
    const notes = await notesService.listNotes(
      String(userId),
      (status as any) || 'active',
      limit ? Number(limit) : 50
    );
    res.json(notes);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to list notes', details: err.message });
  }
});

/**
 * @route PUT /api/notes/:noteId/complete
 * @desc Mark a note as completed
 */
router.put('/:noteId/complete', async (req, res) => {
  const { userId } = req.body;
  const { noteId } = req.params;
  try {
    const notesService = getNotesService();
    const note = await notesService.completeNote(userId, noteId);
    if (!note) return res.status(404).json({ error: 'Note not found' });
    return res.json(note);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to complete note', details: err.message });
  }
});

/**
 * @route PUT /api/notes/:noteId
 * @desc Update a note
 */
router.put('/:noteId', async (req, res) => {
  const { userId, ...updates } = req.body;
  const { noteId } = req.params;
  try {
    const notesService = getNotesService();
    const note = await notesService.updateNote(userId, noteId, updates);
    if (!note) return res.status(404).json({ error: 'Note not found' });
    return res.json(note);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to update note', details: err.message });
  }
});

/**
 * @route DELETE /api/notes/:noteId
 * @desc Delete a note
 */
router.delete('/:noteId', async (req, res) => {
  const { userId } = req.query;
  const { noteId } = req.params;
  try {
    const notesService = getNotesService();
    const deleted = await notesService.deleteNote(String(userId), noteId);
    if (!deleted) return res.status(404).json({ error: 'Note not found' });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete note', details: err.message });
  }
});

/**
 * @route POST /api/notes/:noteId/clarify
 * @desc Handle clarification response from user
 */
router.post('/:noteId/clarify', async (req, res) => {
  const { userId, category, tags, priority } = req.body;
  const { noteId } = req.params;
  
  try {
    const notesService = getNotesService();
    const note = await notesService.handleClarification(userId, noteId, {
      category,
      tags,
      priority
    });
    
    if (!note) return res.status(404).json({ error: 'Note not found' });
    return res.json(note);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to handle clarification', details: err.message });
  }
});

export default router; 