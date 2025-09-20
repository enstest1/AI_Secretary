console.log('--- Entering agent.ts ---');
console.log('FeatherAgentService file loaded');

import { singleton, inject, container } from 'tsyringe';
import { retryOpenRouter } from '../utils/retry.js';
import { logBusiness, logError } from '../utils/logger.js';
import { NotesService } from './notes.js';
import { GoogleCalendarService } from './google.js';
import { MicrosoftGraphService } from './microsoft.js';
import { MemoryService } from './memory.js';
import { WhatsAppService } from './whatsapp.js';
import { OpenPipeService } from './openpipe.js';
import type { WhatsAppInbound } from '../../shared/types.js';

interface AgentResponse {
  text: string;
  actions?: Array<{
    type: 'note_added' | 'event_created' | 'file_uploaded' | 'task_completed';
    details: any;
  }>;
}

interface SmartNoteManagerParams {
  action: 'add' | 'list' | 'complete';
  text?: string;
  due?: string;
  priority?: 'LOW' | 'MED' | 'HIGH';
  id?: string;
}

@singleton()
export class FeatherAgentService {
  private openRouterApiKey: string;

  constructor(
    @inject(NotesService) private notesService: NotesService,
    @inject(GoogleCalendarService) private googleCalendarService: GoogleCalendarService,
    @inject(MicrosoftGraphService) private microsoftGraphService: MicrosoftGraphService,
    @inject(MemoryService) private memoryService: MemoryService,
    @inject(WhatsAppService) private whatsAppService: WhatsAppService,
    @inject(OpenPipeService) private openPipeService: OpenPipeService
  ) {
    console.log('FeatherAgentService constructor called');
    this.openRouterApiKey = container.resolve<string>('openRouterApiKey');
    console.log('notesService:', !!notesService);
    console.log('googleCalendarService:', !!googleCalendarService);
    console.log('microsoftGraphService:', !!microsoftGraphService);
    console.log('memoryService:', !!memoryService);
    console.log('whatsAppService:', !!whatsAppService);
    console.log('openPipeService:', !!openPipeService);
    console.log('openRouterApiKey:', !!this.openRouterApiKey);
    console.log('FeatherAgentService constructor finished');
  }

  async processMessage(inbound: WhatsAppInbound, userId: string): Promise<AgentResponse> {
    try {
      // Generate a runId for memory tracking
      const runId = this.memoryService.generateRunId();

      // TODO: Re-enable OpenPipe logging when project is properly configured
      // Capture training data for message processing
      // await this.openPipeService.captureTrainingData({
      //   userId,
      //   action: 'process_message',
      //   data: {
      //     messageType: inbound.mediaUrl ? 'media' : 'text',
      //     text: inbound.text,
      //     mediaUrl: inbound.mediaUrl,
      //   },
      //   timestamp: new Date(),
      //   context: {
      //     runId,
      //     source: 'chrome_extension',
      //   },
      // });

      // Store the incoming message in memory
      await this.memoryService.addConversationMemory(userId, runId, [
        {
          role: 'user',
          content: inbound.text || 'Media message',
          timestamp: new Date(inbound.timestamp * 1000),
        },
      ]);

      // Get relevant context from memory
      await this.memoryService.getContextForPrompt(
        userId,
        inbound.text || '',
        5
      );

      // Handle media messages (images/documents)
      if (inbound.mediaUrl && !inbound.text) {
        return await this.handleMediaMessage(inbound, userId, runId);
      }

      // Handle link codes
      if (this.whatsAppService.isLinkCode(inbound.text || '')) {
        return { text: 'Link code detected. Processing OAuth setup...' };
      }

      // Generate AI response
      const aiResponse = await this.generateAIResponse(
        inbound.text || '',
        userId,
        runId
      );

      // Store AI response in memory
      await this.memoryService.addConversationMemory(userId, runId, [
        {
          role: 'assistant',
          content: aiResponse.text,
          timestamp: new Date(),
        },
      ]);

      // TODO: Re-enable OpenPipe logging when project is properly configured
      // Capture training data for AI response
      // await this.openPipeService.captureTrainingData({
      //   userId,
      //   action: 'ai_response',
      //   data: {
      //     response: aiResponse.text,
      //     actions: aiResponse.actions,
      //   },
      //   timestamp: new Date(),
      //   context: {
      //     runId,
      //     source: 'chrome_extension',
      //   },
      // });

      return aiResponse;
    } catch (error) {
      // TODO: Re-enable OpenPipe logging when project is properly configured
      // Log error with context
      // await this.openPipeService.logError(error as Error, {
      //   userId,
      //   action: 'process_message',
      //   source: 'chrome_extension',
      //   message: inbound.text,
      //   mediaUrl: inbound.mediaUrl,
      // });

      throw error;
    }
  }

  private async handleMediaMessage(
    inbound: WhatsAppInbound,
    userId: string,
    _runId: string
  ): Promise<AgentResponse> {
    try {
      // Check if user has OneDrive connected
      const hasOneDrive = await this.microsoftGraphService.hasValidTokens(userId);
      if (!hasOneDrive) {
        return {
          text: 'To upload files, please connect your OneDrive account first. I can help you set that up.',
        };
      }
      // Get media URL and download
      const mediaUrl = await this.whatsAppService.getMediaUrl(inbound.mediaUrl!);
      if (!mediaUrl) {
        throw new Error('Could not retrieve media URL');
      }
      const mediaData = await this.whatsAppService.downloadMedia(mediaUrl);
      if (!mediaData) {
        throw new Error('Could not download media');
      }
      // Determine file name and type
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      const fileName = `whatsapp_${timestamp}.${this.getFileExtension(inbound.mediaUrl!)}`;
      const mimeType = this.microsoftGraphService.determineMimeType(fileName);
      // Upload to OneDrive
      const shareLink = await this.microsoftGraphService.uploadFile(userId, {
        fileName,
        fileData: mediaData,
        mimeType,
        oneDrivePath: '/AISecretary/WhatsApp',
      });
      // Store in memory
      await this.memoryService.addFileMemory(
        userId,
        _runId,
        fileName,
        shareLink,
        'uploaded'
      );
      return {
        text: `File uploaded successfully to OneDrive! 📁\n\nFile: ${fileName}\nAccess: ${shareLink}`,
        actions: [
          {
            type: 'file_uploaded',
            details: { fileName, shareLink },
          },
        ],
      };
    } catch (error) {
      logError('Failed to handle media message', error as Error, {
        userId,
        mediaUrl: inbound.mediaUrl,
      });
      return {
        text: '⚠️ Sorry, I couldn\'t upload your file. Please try again or check your OneDrive connection.',
      };
    }
  }

  private async generateAIResponse(
    userMessage: string,
    userId: string,
    runId: string
  ): Promise<AgentResponse> {
    // Log the runId for debugging
    console.log('Generating AI response for run:', runId);
    
    // Check if we have an API key
    if (!this.openRouterApiKey) {
      return {
        text: '⚠️ AI features are currently disabled. Please check your OpenRouter API key configuration.',
      };
    }
    
    const tools = [
      {
        type: 'function',
        function: {
        name: 'smart_note_manager',
        description: 'Store or query notes and tasks with AI categorisation',
        parameters: {
          type: 'object',
          properties: {
            action: { type: 'string', enum: ['add', 'list', 'complete'] },
            text: { type: 'string', description: 'User note text' },
            due: { type: 'string', description: 'ISO date or "today" | "tomorrow"' },
            priority: { type: 'string', enum: ['LOW', 'MED', 'HIGH'] },
            id: { type: 'string', description: 'Task ID for complete' },
          },
          required: ['action'],
          },
        },
      },
    ];
    
    // Debug: Log the tools being sent
    console.log('Tools being sent to AI:', JSON.stringify(tools, null, 2));
    const systemPrompt = `You are Secretary AI, a helpful WhatsApp-based personal assistant for executives. You help with:

1. 📝 Notes & Tasks - Store, organize, and track to-dos with smart categorization
2. 📅 Calendar Events - Create, modify Google Calendar events  
3. 📁 File Management - Upload/download OneDrive files
4. 🧠 Memory - Remember conversations and context

IMPORTANT CAPABILITIES:
- When users mention notes, tasks, or to-dos, use the smart_note_manager tool
- For calendar events, parse dates/times and offer to create events
- For files/images, help upload to OneDrive
- Always be concise and actionable
- Use emojis sparingly but effectively
- Remember context from previous conversations

Current conversation context: The user sent a WhatsApp message.`;
    // Try with GPT-4o first (supports function calling)
    const requestBody = {
      model: 'openai/gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      tools,
      tool_choice: 'auto',
      max_tokens: 1000,
      temperature: 0.7,
    };
    
    // Debug: Log the full request body
    console.log('Full request body:', JSON.stringify(requestBody, null, 2));
    
    let response;
    try {
      response = await retryOpenRouter(async () => {
      return await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.openRouterApiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://secretary.ai',
          'X-Title': 'Secretary AI',
        },
          body: JSON.stringify(requestBody),
        });
      });
    } catch (error) {
      logError('Failed to call OpenRouter API', error as Error, { userId, runId });
      return {
        text: '⚠️ Sorry, I\'m having trouble connecting to my AI service. Please try again in a moment.',
      };
    }
    
    let data;
    try {
      data = await response.json();
      // Debug: Log the AI response structure
      console.log('AI Response data:', JSON.stringify(data, null, 2));
    } catch (error) {
      logError('Failed to parse OpenRouter response', error as Error, { userId, runId });
      return {
        text: '⚠️ Sorry, I received an invalid response from my AI service. Please try again.',
      };
    }
    if (!data.choices || data.choices.length === 0) {
      console.log('No choices in AI response:', data);
      throw new Error('No response from AI model');
    }
    const choice = data.choices[0];
    const message = choice.message;
    let responseText = message.content || '';
    const actions: AgentResponse['actions'] = [];
    // Process tool calls
    if (message.tool_calls) {
      for (const toolCall of message.tool_calls) {
        if (toolCall.function?.name === 'smart_note_manager') {
          try {
            const params: SmartNoteManagerParams = JSON.parse(toolCall.function.arguments);
            const toolResult = await this.executeSmartNoteManager(params, userId);
            if (toolResult.action) {
              actions.push(toolResult.action);
            }
            // Update response text with tool result
            if (toolResult.message) {
              responseText += `\n\n${toolResult.message}`;
            }
          } catch (error) {
            logError('Failed to execute smart_note_manager tool', error as Error, {
              userId,
              toolCall: toolCall.function.arguments,
            });
            responseText += '\n\n⚠️ Sorry, I had trouble processing your note. Please try again.';
          }
        }
      }
    }
    // Check for calendar event patterns if no tools were called
    if (!message.tool_calls) {
      const calendarEvent = this.googleCalendarService.parseEventFromText(userMessage);
      if (calendarEvent) {
        const hasGoogleAuth = await this.googleCalendarService.hasValidTokens(userId);
        if (hasGoogleAuth) {
          responseText += '\n\n📅 I detected you want to create a calendar event. Would you like me to create it?';
        } else {
          responseText += '\n\n📅 I can help create calendar events! Please connect your Google Calendar first.';
        }
      }
    }
    return {
      text: responseText.trim(),
      actions: actions.length > 0 ? actions : undefined,
    };
  }

  private async executeSmartNoteManager(
    params: SmartNoteManagerParams,
    userId: string
  ): Promise<{ message?: string; action?: any }> {
    try {
    switch (params.action) {
      case 'add':
        if (!params.text) {
            return { message: '❌ Please provide note text to add.' };
        }
          const note = await this.notesService.addNote(userId, params.text, undefined, params.priority, this.parseDueDate(params.due));
        return {
            message: `✅ Note saved: "${params.text}"`,
          action: {
              type: 'note_added',
              details: { noteId: note.id, text: params.text }
            }
        };
      case 'list':
        const notes = await this.notesService.listNotes(userId, 'active', 10);
        if (notes.length === 0) {
          return { message: '📝 No active notes found. Would you like to add one?' };
        }
          const noteList = notes.map((n, i) => `${i + 1}. ${n.text} (${n.category}, ${n.priority})`).join('\n');
          return { message: `📝 Your active notes:\n${noteList}` };
      case 'complete':
        if (!params.id) {
          return { message: '❌ Please provide the note ID to complete.' };
        }
        const completedNote = await this.notesService.completeNote(userId, params.id);
        if (!completedNote) {
          return { message: '❌ Note not found or already completed.' };
        }
        return {
            message: `✅ Completed: "${completedNote.text}"`,
          action: {
              type: 'task_completed',
              details: { noteId: params.id, text: completedNote.text }
            }
        };
      default:
        return { message: '❌ Invalid action. Use: add, list, or complete.' };
      }
    } catch (error) {
      logError('SmartNoteManager execution failed', error as Error, { userId, params });
      return { message: '❌ Sorry, I encountered an error processing your request.' };
    }
  }

  private parseDueDate(due?: string): Date | undefined {
    if (!due) return undefined;

    const lowerDue = due.toLowerCase();
    const now = new Date();

    if (lowerDue === 'today') {
      return now;
    }

    if (lowerDue === 'tomorrow') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow;
    }

    // Try to parse as ISO date
    const parsed = new Date(due);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }

    return undefined;
  }

  private getFileExtension(mediaUrl: string): string {
    // Simple extension detection - could be enhanced
    if (mediaUrl.includes('image')) return 'jpg';
    if (mediaUrl.includes('video')) return 'mp4';
    if (mediaUrl.includes('audio')) return 'mp3';
    if (mediaUrl.includes('document')) return 'pdf';
    return 'bin';
  }

  async generateDailySummary(userId: string): Promise<string> {
    try {
      const allNotes = await this.notesService.listNotes(userId, 'active', 100);
      const completedNotes = await this.notesService.listNotes(userId, 'completed', 100);
      return 'Summary not available.';
    } catch (error) {
      logError('Failed to generate daily summary', error as Error, { userId });
      return 'Summary error.';
    }
  }
}

console.log('--- Exiting agent.ts ---');