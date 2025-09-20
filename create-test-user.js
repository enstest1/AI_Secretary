import { v4 as uuidv4 } from 'uuid';
import { createDatabase, getDatabase } from './dist/backend/utils/database.js';
import 'dotenv/config';

async function createTestUser() {
  // Initialize DB connection using DATABASE_URL from .env
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL not set in .env');
    process.exit(1);
  }
  createDatabase(connectionString);
  const db = getDatabase();
  const id = uuidv4();
  const wa_id = 'test-wa-id-' + Math.floor(Math.random() * 1000000);
  const timezone = 'America/Vancouver';
  try {
    const user = await db
      .insertInto('users')
      .values({ id, wa_id, timezone })
      .returningAll()
      .executeTakeFirstOrThrow();
    console.log('Test user created:', user);
    // Print the UUID for use in other scripts
    console.log('USER_ID:', id);
  } catch (err) {
    console.error('Failed to create test user:', err);
  }
}

createTestUser(); 