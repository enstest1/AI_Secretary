import { describe, it, expect, beforeEach } from 'vitest';
import { container } from 'tsyringe';
import { NotesService } from '../../services/notes.js';
import { MemoryService } from '../../services/memory.js';
import { LinkingService } from '../../services/linking.js';

describe('NotesService', () => {
  let notesService: NotesService;
  let memoryService: MemoryService;
  let linkingService: LinkingService;
  let testUserId: string;

  beforeEach(async () => {
    memoryService = {
      addNoteMemory: vi.fn().mockResolvedValue('memory-id'),
      addTaskMemory: vi.fn().mockResolvedValue('memory-id'),
      generateRunId: vi.fn().mockReturnValue('run-id'),
    } as any;

    container.registerInstance(MemoryService, memoryService);
    
    notesService = container.resolve(NotesService);
    linkingService = container.resolve(LinkingService);

    // Create test user
    const { code } = await linkingService.generateLinkCode();
    const user = await linkingService.bindUserToWhatsApp(code, '1234567890');
    testUserId = user.id;
  });

  describe('addNote', () => {
    it('should create a note with default priority', async () => {
      const note = await notesService.addNote(
        testUserId,
        'Test note content'
      );

      expect(note.text).toBe('Test note content');
      expect(note.priority).toBe('MED');
      expect(note.status).toBe('active');
      expect(note.user_id).toBe(testUserId);
      expect(memoryService.addNoteMemory).toHaveBeenCalled();
    });

    it('should detect high priority keywords', async () => {
      const note = await notesService.addNote(
        testUserId,
        'Urgent task that needs immediate attention'
      );

      expect(note.priority).toBe('HIGH');
    });

    it('should detect low priority keywords', async () => {
      const note = await notesService.addNote(
        testUserId,
        'Do this when possible, low priority'
      );

      expect(note.priority).toBe('LOW');
    });

    it('should suggest category based on content', async () => {
      const note = await notesService.addNote(
        testUserId,
        'Schedule meeting with the client tomorrow'
      );

      expect(note.suggested_category).toBe('meeting');
    });

    it('should extract date tags from text', async () => {
      const note = await notesService.addNote(
        testUserId,
        'Meeting tomorrow and also check 2024-12-25 calendar'
      );

      expect(note.auto_tags).toContain('@tomorrow');
      expect(note.auto_tags).toContain('@2024-12-25');
    });

    it('should accept due date parameter', async () => {
      const dueDate = new Date('2024-12-25');
      const note = await notesService.addNote(
        testUserId,
        'Test note with due date',
        'work',
        'HIGH',
        dueDate
      );

      expect(note.due_date).toEqual(dueDate);
      expect(note.category).toBe('work');
      expect(note.priority).toBe('HIGH');
    });
  });

  describe('listNotes', () => {
    beforeEach(async () => {
      // Create test notes
      await notesService.addNote(testUserId, 'Active note 1');
      await notesService.addNote(testUserId, 'Active note 2');
      
      const note3 = await notesService.addNote(testUserId, 'Note to complete');
      await notesService.completeNote(testUserId, note3.id);
    });

    it('should return active notes by default', async () => {
      const notes = await notesService.listNotes(testUserId);

      expect(notes).toHaveLength(2);
      expect(notes.every(note => note.status === 'active')).toBe(true);
    });

    it('should return completed notes when requested', async () => {
      const notes = await notesService.listNotes(testUserId, 'completed');

      expect(notes).toHaveLength(1);
      expect(notes[0].status).toBe('completed');
    });

    it('should respect limit parameter', async () => {
      const notes = await notesService.listNotes(testUserId, 'active', 1);

      expect(notes).toHaveLength(1);
    });
  });

  describe('completeNote', () => {
    it('should mark note as completed', async () => {
      const note = await notesService.addNote(testUserId, 'Note to complete');
      
      const completedNote = await notesService.completeNote(testUserId, note.id);

      expect(completedNote?.status).toBe('completed');
      expect(completedNote?.completed_at).toBeDefined();
      expect(memoryService.addTaskMemory).toHaveBeenCalled();
    });

    it('should return null for non-existent note', async () => {
      const result = await notesService.completeNote(testUserId, 'nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('updateNote', () => {
    it('should update note text and auto-tags', async () => {
      const note = await notesService.addNote(testUserId, 'Original text');
      
      const updatedNote = await notesService.updateNote(testUserId, note.id, {
        text: 'Updated text for tomorrow',
        priority: 'HIGH',
      });

      expect(updatedNote?.text).toBe('Updated text for tomorrow');
      expect(updatedNote?.priority).toBe('HIGH');
      expect(updatedNote?.auto_tags).toContain('@tomorrow');
    });

    it('should return null for non-existent note', async () => {
      const result = await notesService.updateNote(testUserId, 'nonexistent', {
        text: 'New text',
      });

      expect(result).toBeNull();
    });
  });

  describe('searchNotes', () => {
    beforeEach(async () => {
      await notesService.addNote(testUserId, 'Meeting with client about project');
      await notesService.addNote(testUserId, 'Buy groceries and cook dinner');
      await notesService.addNote(testUserId, 'Client follow-up call');
    });

    it('should find notes containing search term', async () => {
      const results = await notesService.searchNotes(testUserId, 'client');

      expect(results).toHaveLength(2);
      expect(results.every(note => note.text.toLowerCase().includes('client'))).toBe(true);
    });

    it('should return empty array for no matches', async () => {
      const results = await notesService.searchNotes(testUserId, 'nonexistent');

      expect(results).toHaveLength(0);
    });
  });

  describe('getOverdueTasks', () => {
    it('should return tasks past due date', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      await notesService.addNote(testUserId, 'Overdue task', undefined, 'MED', pastDate);
      await notesService.addNote(testUserId, 'Current task');

      const overdueTasks = await notesService.getOverdueTasks(testUserId);

      expect(overdueTasks).toHaveLength(1);
      expect(overdueTasks[0].text).toBe('Overdue task');
    });
  });

  describe('getTodayTasks', () => {
    it('should return tasks due today', async () => {
      const today = new Date();
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      await notesService.addNote(testUserId, 'Today task', undefined, 'MED', today);
      await notesService.addNote(testUserId, 'Tomorrow task', undefined, 'MED', tomorrow);

      const todayTasks = await notesService.getTodayTasks(testUserId);

      expect(todayTasks).toHaveLength(1);
      expect(todayTasks[0].text).toBe('Today task');
    });
  });

  describe('getTaskStats', () => {
    beforeEach(async () => {
      await notesService.addNote(testUserId, 'Active note 1');
      await notesService.addNote(testUserId, 'Active note 2');
      
      const note3 = await notesService.addNote(testUserId, 'Note to complete');
      await notesService.completeNote(testUserId, note3.id);

      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      await notesService.addNote(testUserId, 'Overdue task', undefined, 'MED', pastDate);
    });

    it('should return correct task statistics', async () => {
      const stats = await notesService.getTaskStats(testUserId);

      expect(stats.total).toBe(4);
      expect(stats.active).toBe(3);
      expect(stats.completed).toBe(1);
      expect(stats.overdue).toBe(1);
    });
  });
});