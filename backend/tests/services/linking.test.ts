import { describe, it, expect, beforeEach } from 'vitest';
import { container } from 'tsyringe';
import { LinkingService } from '../../services/linking.js';
import { MemoryService } from '../../services/memory.js';

describe('LinkingService', () => {
  let linkingService: LinkingService;
  let memoryService: MemoryService;

  beforeEach(() => {
    memoryService = {
      addMemory: vi.fn().mockResolvedValue('memory-id'),
      generateRunId: vi.fn().mockReturnValue('run-id'),
    } as any;

    container.registerInstance(MemoryService, memoryService);
    linkingService = container.resolve(LinkingService);
  });

  describe('generateLinkCode', () => {
    it('should generate a 6-digit link code', async () => {
      const result = await linkingService.generateLinkCode();

      expect(result.code).toMatch(/^\d{6}$/);
      expect(result.tempUserId).toBeDefined();
    });

    it('should generate unique codes on multiple calls', async () => {
      const result1 = await linkingService.generateLinkCode();
      const result2 = await linkingService.generateLinkCode();

      expect(result1.code).not.toBe(result2.code);
    });
  });

  describe('bindUserToWhatsApp', () => {
    it('should create new user when linking valid code', async () => {
      const { code } = await linkingService.generateLinkCode();
      const waId = '1234567890';

      const user = await linkingService.bindUserToWhatsApp(code, waId);

      expect(user.wa_id).toBe(waId);
      expect(user.link_code).toBe(code);
      expect(memoryService.addMemory).toHaveBeenCalled();
    });

    it('should throw error for invalid link code', async () => {
      const waId = '1234567890';

      await expect(
        linkingService.bindUserToWhatsApp('invalid', waId)
      ).rejects.toThrow('Invalid or expired link code');
    });

    it('should update existing user when re-linking', async () => {
      const waId = '1234567890';
      
      // First linking
      const { code: code1 } = await linkingService.generateLinkCode();
      const user1 = await linkingService.bindUserToWhatsApp(code1, waId);

      // Second linking with same WhatsApp ID
      const { code: code2 } = await linkingService.generateLinkCode();
      const user2 = await linkingService.bindUserToWhatsApp(code2, waId);

      expect(user1.id).toBe(user2.id);
      expect(user2.link_code).toBe(code2);
    });
  });

  describe('getUserByWhatsAppId', () => {
    it('should return user for valid WhatsApp ID', async () => {
      const { code } = await linkingService.generateLinkCode();
      const waId = '1234567890';
      
      await linkingService.bindUserToWhatsApp(code, waId);
      const user = await linkingService.getUserByWhatsAppId(waId);

      expect(user).toBeDefined();
      expect(user?.wa_id).toBe(waId);
    });

    it('should return null for non-existent WhatsApp ID', async () => {
      const user = await linkingService.getUserByWhatsAppId('nonexistent');
      expect(user).toBeNull();
    });
  });

  describe('validateLinkCode', () => {
    it('should validate active link code', async () => {
      const { code } = await linkingService.generateLinkCode();
      
      const validation = await linkingService.validateLinkCode(code);
      
      expect(validation.valid).toBe(true);
      expect(validation.tempUserId).toBeDefined();
    });

    it('should invalidate non-existent link code', async () => {
      const validation = await linkingService.validateLinkCode('999999');
      
      expect(validation.valid).toBe(false);
      expect(validation.tempUserId).toBeUndefined();
    });
  });

  describe('cleanupExpiredCodes', () => {
    it('should remove expired codes', async () => {
      // This test would need to manipulate time or create expired codes
      // For now, just test that it doesn't throw
      const deletedCount = await linkingService.cleanupExpiredCodes();
      expect(typeof deletedCount).toBe('number');
    });
  });

  describe('updateUserSettings', () => {
    it('should update user timezone', async () => {
      const { code } = await linkingService.generateLinkCode();
      const waId = '1234567890';
      const user = await linkingService.bindUserToWhatsApp(code, waId);

      const updatedUser = await linkingService.updateUserSettings(user.id, {
        timezone: 'Europe/London',
      });

      expect(updatedUser?.timezone).toBe('Europe/London');
    });

    it('should return null for non-existent user', async () => {
      const result = await linkingService.updateUserSettings('nonexistent', {
        timezone: 'Europe/London',
      });

      expect(result).toBeNull();
    });
  });

  describe('unlinkUser', () => {
    it('should delete user and related data', async () => {
      const { code } = await linkingService.generateLinkCode();
      const waId = '1234567890';
      const user = await linkingService.bindUserToWhatsApp(code, waId);

      const success = await linkingService.unlinkUser(user.id);
      expect(success).toBe(true);

      const deletedUser = await linkingService.getUserById(user.id);
      expect(deletedUser).toBeNull();
    });
  });
});