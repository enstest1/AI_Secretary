-- Learning Database Tables for Secretary AI
-- These tables enable the AI to learn from user interactions and adapt over time

-- 1. User Lexicon Table - Stores user-specific keywords and their frequencies
CREATE TABLE IF NOT EXISTS lexicon_user (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word VARCHAR(100) NOT NULL,
    count INTEGER NOT NULL DEFAULT 1,
    category VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique word per user
    UNIQUE(user_id, word)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_lexicon_user_id ON lexicon_user(user_id);
CREATE INDEX IF NOT EXISTS idx_lexicon_word ON lexicon_user(word);
CREATE INDEX IF NOT EXISTS idx_lexicon_category ON lexicon_user(category);

-- 2. Feedback Table - Stores user feedback on AI suggestions and clarifications
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- Indexes for feedback analysis
CREATE INDEX IF NOT EXISTS idx_feedback_user_id ON feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_type ON feedback(feedback_type);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);

-- 3. Model Snapshot Table - Stores per-user ML model weights and parameters
CREATE TABLE IF NOT EXISTS model_snapshot (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    model_type VARCHAR(50) NOT NULL, -- 'categorization', 'priority', 'tagging'
    model_version VARCHAR(20) NOT NULL,
    model_weights JSONB, -- Serialized model weights/parameters
    training_metrics JSONB, -- Accuracy, precision, recall, etc.
    training_data_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    
    -- Ensure one active model per user per type
    UNIQUE(user_id, model_type, is_active) WHERE is_active = true
);

-- Indexes for model management
CREATE INDEX IF NOT EXISTS idx_model_snapshot_user_id ON model_snapshot(user_id);
CREATE INDEX IF NOT EXISTS idx_model_snapshot_type ON model_snapshot(model_type);
CREATE INDEX IF NOT EXISTS idx_model_snapshot_active ON model_snapshot(is_active);

-- 4. Learning Configuration Table - User-specific learning preferences and thresholds
CREATE TABLE IF NOT EXISTS learning_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- 5. Learning Events Table - Tracks learning-related events for analytics
CREATE TABLE IF NOT EXISTS learning_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- 'model_trained', 'threshold_adjusted', 'lexicon_updated'
    event_data JSONB, -- Event-specific data
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for learning analytics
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
CREATE TRIGGER update_lexicon_user_updated_at 
    BEFORE UPDATE ON lexicon_user 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_learning_config_updated_at 
    BEFORE UPDATE ON learning_config 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default learning config for existing users
INSERT INTO learning_config (user_id, clarifier_mode, confidence_threshold, learning_enabled, digest_time, digest_frequency)
SELECT id, 'light', 0.80, true, '07:00:00', 'daily'
FROM users
WHERE id NOT IN (SELECT user_id FROM learning_config);

-- Comments for documentation
COMMENT ON TABLE lexicon_user IS 'Stores user-specific keywords and their frequencies for personalized categorization';
COMMENT ON TABLE feedback IS 'Stores user feedback on AI suggestions for model training';
COMMENT ON TABLE model_snapshot IS 'Stores per-user ML model weights and parameters';
COMMENT ON TABLE learning_config IS 'User-specific learning preferences and thresholds';
COMMENT ON TABLE learning_events IS 'Tracks learning-related events for analytics and debugging'; 