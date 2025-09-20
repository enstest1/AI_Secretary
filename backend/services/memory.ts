console.log('MemoryService file loaded');
import { logger } from '../utils/logger.js';
import { MemoryClient } from 'mem0ai';
import { v4 as uuidv4 } from 'uuid';
import { retryMemory } from '../utils/retry.js';
import { singleton } from 'tsyringe';

@singleton()
export class MemoryService {
    private mem0: MemoryClient;
    constructor() {
        console.log('MemoryService constructor called (full implementation)');
        logger.info('[MemoryService] Constructor called (full implementation)');
        const apiKey = process.env.MEM0_API_KEY || '';
        this.mem0 = new MemoryClient({ apiKey });
        logger.info('[MemoryService] Mem0 SDK client initialized.');
    }

    public generateRunId(): string {
        const runId = uuidv4();
        logger.debug('[MemoryService] Generated runId', { runId });
        return runId;
    }

    public async addMemory(payload: {
        userId: string;
        text?: string;
        messages?: { role: 'user' | 'assistant'; content: string }[];
        metadata?: Record<string, any>;
    }): Promise<any> {
        logger.info('[MemoryService] addMemory called', { userId: payload.userId, metadata: payload.metadata });
        return retryMemory(async () => {
            try {
                const messages = payload.messages || [{ role: 'user' as const, content: payload.text || '' }];
                const response = await this.mem0.add(messages, {
                    user_id: payload.userId,
                    metadata: payload.metadata
                });
                logger.info('[MemoryService] addMemory success', { memoryId: response[0]?.id });
                return response;
            } catch (error: any) {
                logger.error('[MemoryService] addMemory failed', { error: error.message, userId: payload.userId });
                throw error;
            }
        });
    }

    public async getContextForPrompt(userId: string, query: string, limit: number = 5): Promise<any[]> {
        logger.info('[MemoryService] getContextForPrompt called', { userId, query, limit });
        return retryMemory(async () => {
            try {
                const results = await this.mem0.search(query, { user_id: userId, limit });
                logger.info('[MemoryService] getContextForPrompt success', { resultsCount: results.length });
                return results;
            } catch (error: any) {
                logger.error('[MemoryService] getContextForPrompt failed', { error: error.message, userId, query });
                throw error;
            }
        });
    }

    public async getMemoryStats(userId: string): Promise<{ total: number }> {
        logger.info('[MemoryService] getMemoryStats called', { userId });
        return retryMemory(async () => {
            try {
                const allMemories = await this.mem0.getAll({ user_id: userId });
                const stats = { total: allMemories.length };
                logger.info('[MemoryService] getMemoryStats success', { stats });
                return stats;
            } catch (error: any) {
                logger.error('[MemoryService] getMemoryStats failed', { error: error.message, userId });
                return { total: 0 };
            }
        });
    }

    public async addNoteMemory(userId: string, runId: string, note: string, category?: string, priority?: string, dueDate?: Date): Promise<any> {
        logger.info('[MemoryService] addNoteMemory called', { userId, runId, note, category, priority, dueDate });
        return this.addMemory({
            userId,
            text: `Note: ${note}`,
            metadata: { type: 'note', category, priority, dueDate: dueDate?.toISOString(), runId, created: new Date().toISOString() }
        });
    }

    public async addConversationMemory(userId: string, runId: string, messages: { role: 'user' | 'assistant'; content: string; timestamp: Date }[]): Promise<any> {
        logger.info('[MemoryService] addConversationMemory called', { userId, runId });
        return this.addMemory({
            userId,
            messages: messages.map(m => ({ role: m.role, content: m.content })),
            metadata: { type: 'conversation', runId, timestamp: new Date().toISOString() }
        });
    }

    public async addFileMemory(userId: string, runId: string, fileName: string, fileUrl: string, action: 'uploaded' | 'downloaded' | 'shared'): Promise<any> {
        logger.info('[MemoryService] addFileMemory called', { userId, runId, fileName, fileUrl, action });
        return this.addMemory({
            userId,
            text: `File ${action}: ${fileName}`,
            metadata: { type: 'file', fileName, fileUrl, action, runId, timestamp: new Date().toISOString() }
        });
    }

    public async addTaskMemory(userId: string, runId: string, task: string, status: 'active' | 'completed' | 'archived', category?: string, priority?: string, dueDate?: Date): Promise<any> {
        logger.info('[MemoryService] addTaskMemory called', { userId, runId, task, status, category, priority, dueDate });
        return this.addMemory({
            userId,
            text: `Task: ${task}`,
            metadata: { type: 'task', task, status, category, priority, dueDate: dueDate?.toISOString(), runId, timestamp: new Date().toISOString() }
        });
    }
} 