-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Users table for link code binding
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wa_id VARCHAR(20) UNIQUE NOT NULL,
    link_code VARCHAR(6),
    link_code_expires_at TIMESTAMP,
    google_refresh_token TEXT,
    ms_refresh_token TEXT,
    timezone VARCHAR(50) DEFAULT 'America/Vancouver',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Notes and tasks table
CREATE TABLE notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    category VARCHAR(100),
    suggested_category VARCHAR(100),
    priority VARCHAR(10) DEFAULT 'MED' CHECK (priority IN ('LOW', 'MED', 'HIGH')),
    due_date DATE,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    auto_tags TEXT[], -- for date tags like @2025-06-10
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
);

-- Temporary users for link code generation
CREATE TABLE temp_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    link_code VARCHAR(6) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- WhatsApp message history
CREATE TABLE wa_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wa_id VARCHAR(20) NOT NULL,
    message_id VARCHAR(100),
    direction VARCHAR(10) CHECK (direction IN ('inbound', 'outbound')),
    text TEXT,
    media_url TEXT,
    timestamp TIMESTAMP DEFAULT NOW()
);

-- OAuth tokens (encrypted)
CREATE TABLE oauth_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(20) NOT NULL CHECK (provider IN ('google', 'microsoft')),
    access_token TEXT,
    refresh_token TEXT,
    expires_at TIMESTAMP,
    scope TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, provider)
);

-- Indexes for performance
CREATE INDEX idx_users_wa_id ON users(wa_id);
CREATE INDEX idx_users_link_code ON users(link_code) WHERE link_code IS NOT NULL;
CREATE INDEX idx_temp_users_link_code ON temp_users(link_code);
CREATE INDEX idx_temp_users_expires ON temp_users(expires_at);
CREATE INDEX idx_notes_user_id ON notes(user_id);
CREATE INDEX idx_notes_status ON notes(status);
CREATE INDEX idx_notes_due_date ON notes(due_date) WHERE due_date IS NOT NULL;
CREATE INDEX idx_notes_created_at ON notes(created_at);
CREATE INDEX idx_wa_messages_wa_id ON wa_messages(wa_id);
CREATE INDEX idx_wa_messages_timestamp ON wa_messages(timestamp);
CREATE INDEX idx_oauth_tokens_user_provider ON oauth_tokens(user_id, provider);

-- Full-text search index on notes
CREATE INDEX notes_text_trgm ON notes USING GIN (text gin_trgm_ops);

-- Functions for updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notes_updated_at BEFORE UPDATE ON notes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_oauth_tokens_updated_at BEFORE UPDATE ON oauth_tokens
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Cleanup function for expired temp users
CREATE OR REPLACE FUNCTION cleanup_expired_temp_users()
RETURNS void AS $$
BEGIN
    DELETE FROM temp_users WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;