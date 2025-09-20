export interface WhatsAppInbound {
  waId: string;            // "15551234567"
  messageId: string;
  text?: string;
  mediaUrl?: string;
  timestamp: number;       // epoch seconds
}

export interface MemoryAdd {
  agentId: 'secretary';
  runId: string;
  userId: string;
  text: string;
  metadata?: Record<string, unknown>;
}

export interface MemoryQuery {
  text: string;
  k?: number;
  userId?: string;
}

export interface MemoryResult {
  id: string;
  text: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface SmartNoteManagerTool {
  name: 'smart_note_manager';
  description: 'Store or query notes and tasks with AI categorisation';
  parameters: {
    type: 'object';
    properties: {
      action: { type: 'string'; enum: ['add', 'list', 'complete'] };
      text?: { type: 'string'; description: 'User note text' };
      due?: { type: 'string'; description: 'ISO date or "today" | "tomorrow"' };
      priority?: { type: 'string'; enum: ['LOW', 'MED', 'HIGH'] };
      id?: { type: 'string'; description: 'Task ID for complete' };
    };
    required: ['action'];
  };
}

export interface Note {
  id: string;
  userId: string;
  text: string;
  category?: string;
  suggestedCategory?: string;
  priority: 'LOW' | 'MED' | 'HIGH';
  dueDate?: string;
  status: 'active' | 'completed' | 'archived';
  autoTags?: string[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface User {
  id: string;
  waId: string;
  linkCode?: string;
  linkCodeExpiresAt?: Date;
  googleRefreshToken?: string;
  msRefreshToken?: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TempUser {
  id: string;
  linkCode: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface WAMessage {
  id: string;
  waId: string;
  messageId?: string;
  direction: 'inbound' | 'outbound';
  text?: string;
  mediaUrl?: string;
  timestamp: Date;
}

export interface OAuthToken {
  id: string;
  userId: string;
  provider: 'google' | 'microsoft';
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
  scope?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Config {
  app: {
    port: number;
  };
  database: {
    url: string;
  };
  redis: {
    url: string;
  };
  whatsapp: {
    token?: string;
  };
  google: {
    clientId: string;
    clientSecret: string;
  };
  microsoft: {
    clientId: string;
    clientSecret: string;
  };
  openrouter: {
    apiKey: string;
  };
  memory: {
    apiUrl: string;
    apiKey: string;
  };
  defaultTimezone: string;
  mcpEnabled: boolean;
}

export interface CalendarEvent {
  summary: string;
  description?: string;
  start: {
    dateTime: string;
    timeZone?: string;
  };
  end: {
    dateTime: string;
    timeZone?: string;
  };
  location?: string;
}

export interface FileUpload {
  fileName: string;
  fileData: Buffer;
  mimeType: string;
  oneDrivePath?: string;
}

export interface DailySummary {
  userId: string;
  overdueTasks: Note[];
  todayTasks: Note[];
  totalActiveCount: number;
  generatedAt: Date;
}

export interface LinkCodeBinding {
  linkCode: string;
  waId: string;
}