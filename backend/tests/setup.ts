import { beforeAll, afterAll, beforeEach } from 'vitest';
import { createDatabase, closeDatabase } from '../utils/database.js';
import { container } from 'tsyringe';

// Test environment configuration
process.env.NODE_ENV = 'test';
process.env.POSTGRES_URL = process.env.POSTGRES_URL || 'postgres://test:test@localhost:5432/secretary_test';
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
process.env.WHATSAPP_TOKEN = 'test_token';
process.env.GOOGLE_CLIENT_ID = 'test_client_id';
process.env.GOOGLE_CLIENT_SECRET = 'test_client_secret';
process.env.MS_CLIENT_ID = 'test_ms_client_id';
process.env.MS_CLIENT_SECRET = 'test_ms_client_secret';
process.env.OPENROUTER_API_KEY = 'test_openrouter_key';
process.env.MEMORY_API_URL = 'https://test.mem0.ai';
process.env.MEMORY_PASSWORD = 'test_password';

let db: any;

beforeAll(async () => {
  // Initialize test database
  db = createDatabase(process.env.POSTGRES_URL!);
  
  // Wait for database connection
  await db.selectFrom('users').select('id').limit(1).execute();
});

afterAll(async () => {
  // Cleanup
  if (db) {
    await closeDatabase();
  }
  
  // Clear container
  container.clearInstances();
});

beforeEach(async () => {
  // Clean up test data before each test
  if (db) {
    await db.deleteFrom('oauth_tokens').execute();
    await db.deleteFrom('wa_messages').execute();
    await db.deleteFrom('notes').execute();
    await db.deleteFrom('temp_users').execute();
    await db.deleteFrom('users').execute();
  }
});