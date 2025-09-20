import type { ColumnType, Selectable, Insertable, Updateable } from 'kysely';

export interface Database {
  users: UsersTable;
  notes: NotesTable;
  temp_users: TempUsersTable;
  wa_messages: WAMessagesTable;
  oauth_tokens: OAuthTokensTable;
  learning_config: LearningConfigTable;
}

export interface UsersTable {
  id: ColumnType<string, string | undefined, never>;
  wa_id: string;
  link_code: string | null;
  link_code_expires_at: ColumnType<Date, Date | string | undefined, Date | string | undefined>;
  google_refresh_token: string | null;
  ms_refresh_token: string | null;
  timezone: ColumnType<string, string | undefined, string>;
  created_at: ColumnType<Date, never, never>;
  updated_at: ColumnType<Date, never, Date | string>;
}

export interface NotesTable {
  id: ColumnType<string, string | undefined, never>;
  user_id: string;
  text: string;
  category: string | null;
  suggested_category: string | null;
  priority: ColumnType<'LOW' | 'MED' | 'HIGH', 'LOW' | 'MED' | 'HIGH' | undefined, 'LOW' | 'MED' | 'HIGH'>;
  due_date: ColumnType<Date, Date | string | undefined, Date | string | undefined>;
  status: ColumnType<'active' | 'completed' | 'archived', 'active' | 'completed' | 'archived' | undefined, 'active' | 'completed' | 'archived'>;
  auto_tags: ColumnType<string[], string[] | undefined, string[]>;
  created_at: ColumnType<Date, never, never>;
  updated_at: ColumnType<Date, never, Date | string>;
  completed_at: ColumnType<Date, Date | string | undefined, Date | string | undefined>;
}

export interface TempUsersTable {
  id: ColumnType<string, string | undefined, never>;
  link_code: string;
  expires_at: ColumnType<Date, Date | string, Date | string>;
  created_at: ColumnType<Date, never, never>;
}

export interface WAMessagesTable {
  id: ColumnType<string, string | undefined, never>;
  wa_id: string;
  message_id: string | null;
  direction: 'inbound' | 'outbound';
  text: string | null;
  media_url: string | null;
  timestamp: ColumnType<Date, never, Date | string>;
}

export interface OAuthTokensTable {
  id: ColumnType<string, string | undefined, never>;
  user_id: string;
  provider: 'google' | 'microsoft';
  access_token: string | null;
  refresh_token: string | null;
  expires_at: ColumnType<Date, Date | string | undefined, Date | string | undefined>;
  scope: string | null;
  created_at: ColumnType<Date, never, never>;
  updated_at: ColumnType<Date, never, Date | string>;
}

export interface LearningConfigTable {
  id: ColumnType<string, string | undefined, never>;
  user_id: string;
  clarifier_mode: ColumnType<'silent' | 'light' | 'always', 'silent' | 'light' | 'always' | undefined, 'silent' | 'light' | 'always'>;
  confidence_threshold: ColumnType<number, number | undefined, number>;
  learning_enabled: ColumnType<boolean, boolean | undefined, boolean>;
  digest_time: ColumnType<string, string | undefined, string>; // Store as string (HH:MM:SS)
  digest_frequency: ColumnType<'daily' | 'weekly' | 'never', 'daily' | 'weekly' | 'never' | undefined, 'daily' | 'weekly' | 'never'>;
  created_at: ColumnType<Date, never, never>;
  updated_at: ColumnType<Date, never, Date | string>;
}

// Helper types for queries
export type User = Selectable<UsersTable>;
export type NewUser = Insertable<UsersTable>;
export type UserUpdate = Updateable<UsersTable>;

export type Note = Selectable<NotesTable>;
export type NewNote = Insertable<NotesTable>;
export type NoteUpdate = Updateable<NotesTable>;

export type TempUser = Selectable<TempUsersTable>;
export type NewTempUser = Insertable<TempUsersTable>;

export type WAMessage = Selectable<WAMessagesTable>;
export type NewWAMessage = Insertable<WAMessagesTable>;

export type OAuthToken = Selectable<OAuthTokensTable>;
export type NewOAuthToken = Insertable<OAuthTokensTable>;
export type OAuthTokenUpdate = Updateable<OAuthTokensTable>;