import { Kysely, PostgresDialect } from 'kysely';
import pkg from 'pg';
const { Pool } = pkg;
import type { Database } from '../types/database.js';
import { logger } from './logger.js';

let db: Kysely<Database> | null = null;

/**
 * Create and initialize the database connection.
 * @param {string} connectionString - The Postgres connection string
 */
export function createDatabase(connectionString: string): Kysely<Database> {
  if (db) {
    return db;
  }

  // Redact password for logging
  const safeConn = connectionString.replace(/:(.*)@/, ':***@');
  logger.info(`[DB] Attempting to connect to database`, { connectionString: safeConn });

  try {
  logger.info('Initializing database connection...', { service: 'secretary-ai' });

  const dialect = new PostgresDialect({
    pool: new Pool({
      connectionString,
      max: 20,
      min: 2,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 10000,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    }),
  });

  db = new Kysely<Database>({
    dialect,
  });

    logger.info(`[DB] Database connection initialized successfully`, { connectionString: safeConn });
  logger.info('Database connection pool created successfully', { service: 'secretary-ai' });

  return db;
  } catch (error: any) {
    logger.error(`[DB] Database connection failed`, { error: error.message, connectionString: safeConn });
    throw error;
  }
}

export function getDatabase(): Kysely<Database> {
  if (!db) {
    throw new Error('Database not initialized. Call createDatabase first.');
  }
  return db;
}

export async function closeDatabase(): Promise<void> {
  if (db) {
    logger.info('Closing database connection...', { service: 'secretary-ai' });
    await db.destroy();
    db = null;
    logger.info('Database connection closed', { service: 'secretary-ai' });
  }
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const database = getDatabase();
    await database.selectFrom('notes').select('id').limit(1).execute();
    return true;
  } catch (error) {
    logger.error('Database health check failed', { 
      service: 'secretary-ai', 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    return false;
  }
}