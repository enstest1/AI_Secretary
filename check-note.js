import { createDatabase, getDatabase } from './dist/backend/utils/database.js';
import 'dotenv/config';

async function checkNote() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL not set in .env');
    process.exit(1);
  }
  createDatabase(connectionString);
  const db = getDatabase();
  const noteId = 'ed0e0780-80df-414c-86a9-1b6508abb007'; // Use the noteId from the test script
  try {
    const note = await db
      .selectFrom('notes')
      .selectAll()
      .where('id', '=', noteId)
      .executeTakeFirst();
    console.log('Note status:', note);
  } catch (err) {
    console.error('Failed to check note:', err);
  }
}

checkNote(); 