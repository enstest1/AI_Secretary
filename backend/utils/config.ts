import { z } from 'zod';
import type { Config } from '../../shared/types.js';

const configSchema = z.object({
  APP_PORT: z.string().transform(Number).default('4000'),
  POSTGRES_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  MICROSOFT_CLIENT_ID: z.string().min(1),
  MICROSOFT_CLIENT_SECRET: z.string().min(1),
  OPENROUTER_API_KEY: z.string().min(1),
  EMBEDDING_MODEL: z.string().default('openai/text-embedding-3-small'),
  MEMORY_API_URL: z.string().url().optional(),
  MEMORY_API_KEY: z.string().min(1),
  DEFAULT_TIMEZONE: z.string().default('America/Vancouver'),
  MCP_ENABLED: z.string().transform(val => val === 'true').default('false'),
});

export function loadConfig(): Config {
  try {
    const parsed = configSchema.parse(process.env);
    
    return {
      app: {
        port: parsed.APP_PORT,
      },
      database: {
        url: parsed.POSTGRES_URL,
      },
      redis: {
        url: parsed.REDIS_URL,
      },
      whatsapp: {
        // token: parsed.WHATSAPP_TOKEN, // Removed for Twilio
      },
      google: {
        clientId: parsed.GOOGLE_CLIENT_ID,
        clientSecret: parsed.GOOGLE_CLIENT_SECRET,
      },
      microsoft: {
        clientId: parsed.MICROSOFT_CLIENT_ID,
        clientSecret: parsed.MICROSOFT_CLIENT_SECRET,
      },
      openrouter: {
        apiKey: parsed.OPENROUTER_API_KEY,
      },
      memory: {
        apiKey: parsed.MEMORY_API_KEY,
        apiUrl: parsed.MEMORY_API_URL || '',
      },
      defaultTimezone: parsed.DEFAULT_TIMEZONE,
      mcpEnabled: parsed.MCP_ENABLED,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors.map(err => err.path.join('.')).join(', ');
      throw new Error(`Missing or invalid environment variables: ${missingVars}`);
    }
    throw error;
  }
}