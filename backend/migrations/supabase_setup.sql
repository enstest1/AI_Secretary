-- Supabase Setup for Secretary AI
-- This migration creates all necessary tables for the complete system

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table (if not exists)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wa_id VARCHAR(50) UNIQUE,
    link_code VARCHAR(10),
    link_code_expires_at TIMESTAMP WITH TIME ZONE,
    google_refresh_token TEXT,
    ms_refresh_token TEXT,
    timezone VARCHAR(50) DEFAULT 'America/Vancouver',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Temp Users Table (for WhatsApp verification codes)
CREATE TABLE IF NOT EXISTS temp_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    link_code VARCHAR(10) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. OAuth Tokens Table (for Google/Microsoft integration)
CREATE TABLE IF NOT EXISTS oauth_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(20) NOT NULL, -- 'google', 'microsoft'
    access_token TEXT,
    refresh_token TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    scope TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- One token per user per provider
    UNIQUE(user_id, provider)
);

-- 4. WhatsApp Messages Table (for message history)
CREATE TABLE IF NOT EXISTS wa_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wa_id VARCHAR(50) NOT NULL,
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    text TEXT,
    message_id VARCHAR(100),
    media_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Notes Table (if not exists)
CREATE TABLE IF NOT EXISTS notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    category VARCHAR(50),
    suggested_category VARCHAR(50),
    priority VARCHAR(10) CHECK (priority IN ('LOW', 'MED', 'HIGH')),
    due_date TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    auto_tags TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

-- 3. Learning Tables

-- User Lexicon Table - Stores user-specific keywords and their frequencies
CREATE TABLE IF NOT EXISTS lexicon_user (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word VARCHAR(100) NOT NULL,
    count INTEGER NOT NULL DEFAULT 1,
    category VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique word per user
    UNIQUE(user_id, word)
);

-- Feedback Table - Stores user feedback on AI suggestions and clarifications
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note_id UUID REFERENCES notes(id) ON DELETE CASCADE,
    feedback_type VARCHAR(50) NOT NULL, -- 'clarification_response', 'thumbs_up', 'thumbs_down', 'category_override'
    original_suggestion JSONB, -- Store the original AI suggestion
    user_response JSONB, -- Store the user's response/override
    confidence_score DECIMAL(3,2), -- AI confidence when feedback was given
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Metadata for learning
    context JSONB -- Additional context (tags, category, etc.)
);

-- Model Snapshot Table - Stores per-user ML model weights and parameters
CREATE TABLE IF NOT EXISTS model_snapshot (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    model_type VARCHAR(50) NOT NULL, -- 'categorization', 'priority', 'tagging'
    model_version VARCHAR(20) NOT NULL,
    model_weights JSONB, -- Serialized model weights/parameters
    training_metrics JSONB, -- Accuracy, precision, recall, etc.
    training_data_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Create partial unique index for active models
CREATE UNIQUE INDEX IF NOT EXISTS idx_model_snapshot_active_unique 
ON model_snapshot(user_id, model_type) 
WHERE is_active = true;

-- Learning Configuration Table - User-specific learning preferences and thresholds
CREATE TABLE IF NOT EXISTS learning_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clarifier_mode VARCHAR(20) DEFAULT 'light', -- 'silent', 'light', 'always'
    confidence_threshold DECIMAL(3,2) DEFAULT 0.80, -- Threshold for asking clarifications
    learning_enabled BOOLEAN DEFAULT true,
    digest_time TIME DEFAULT '07:00:00', -- Daily digest time
    digest_frequency VARCHAR(20) DEFAULT 'daily', -- 'daily', 'weekly', 'never'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- One config per user
    UNIQUE(user_id)
);

-- Learning Events Table - Tracks learning-related events for analytics
CREATE TABLE IF NOT EXISTS learning_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- 'model_trained', 'threshold_adjusted', 'lexicon_updated'
    event_data JSONB, -- Event-specific data
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for Performance

-- Notes indexes
CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_status ON notes(status);
CREATE INDEX IF NOT EXISTS idx_notes_category ON notes(category);
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at);
CREATE INDEX IF NOT EXISTS idx_notes_due_date ON notes(due_date);

-- Users indexes
CREATE INDEX IF NOT EXISTS idx_users_wa_id ON users(wa_id);
CREATE INDEX IF NOT EXISTS idx_users_link_code ON users(link_code);

-- Learning indexes
CREATE INDEX IF NOT EXISTS idx_lexicon_user_id ON lexicon_user(user_id);
CREATE INDEX IF NOT EXISTS idx_lexicon_word ON lexicon_user(word);
CREATE INDEX IF NOT EXISTS idx_lexicon_category ON lexicon_user(category);

CREATE INDEX IF NOT EXISTS idx_feedback_user_id ON feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_type ON feedback(feedback_type);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);

CREATE INDEX IF NOT EXISTS idx_model_snapshot_user_id ON model_snapshot(user_id);
CREATE INDEX IF NOT EXISTS idx_model_snapshot_type ON model_snapshot(model_type);
CREATE INDEX IF NOT EXISTS idx_model_snapshot_active ON model_snapshot(is_active);

CREATE INDEX IF NOT EXISTS idx_learning_events_user_id ON learning_events(user_id);
CREATE INDEX IF NOT EXISTS idx_learning_events_type ON learning_events(event_type);
CREATE INDEX IF NOT EXISTS idx_learning_events_created_at ON learning_events(created_at);

-- Helper function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for automatic updated_at updates
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_notes_updated_at ON notes;
CREATE TRIGGER update_notes_updated_at 
    BEFORE UPDATE ON notes 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_lexicon_user_updated_at ON lexicon_user;
CREATE TRIGGER update_lexicon_user_updated_at 
    BEFORE UPDATE ON lexicon_user 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_learning_config_updated_at ON learning_config;
CREATE TRIGGER update_learning_config_updated_at 
    BEFORE UPDATE ON learning_config 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default learning config for existing users
INSERT INTO learning_config (user_id, clarifier_mode, confidence_threshold, learning_enabled, digest_time, digest_frequency)
SELECT id, 'light', 0.80, true, '07:00:00', 'daily'
FROM users
WHERE id NOT IN (SELECT user_id FROM learning_config);

-- Row Level Security (RLS) for Supabase
-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE lexicon_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_snapshot ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_events ENABLE ROW LEVEL SECURITY;

-- Create policies (you can customize these based on your auth setup)
-- For now, we'll allow all operations (you can add auth later)

-- Users can only access their own data
CREATE POLICY "Users can view own data" ON users FOR ALL USING (true);
CREATE POLICY "Users can view own notes" ON notes FOR ALL USING (true);
CREATE POLICY "Users can view own lexicon" ON lexicon_user FOR ALL USING (true);
CREATE POLICY "Users can view own feedback" ON feedback FOR ALL USING (true);
CREATE POLICY "Users can view own models" ON model_snapshot FOR ALL USING (true);
CREATE POLICY "Users can view own config" ON learning_config FOR ALL USING (true);
CREATE POLICY "Users can view own events" ON learning_events FOR ALL USING (true);

-- Comments for documentation
COMMENT ON TABLE users IS 'Stores user accounts and OAuth tokens';
COMMENT ON TABLE notes IS 'Stores user notes with AI categorization and tags';
COMMENT ON TABLE lexicon_user IS 'Stores user-specific keywords and their frequencies for personalized categorization';
COMMENT ON TABLE feedback IS 'Stores user feedback on AI suggestions for model training';
COMMENT ON TABLE model_snapshot IS 'Stores per-user ML model weights and parameters';
COMMENT ON TABLE learning_config IS 'User-specific learning preferences and thresholds';
COMMENT ON TABLE learning_events IS 'Tracks learning-related events for analytics and debugging'; 