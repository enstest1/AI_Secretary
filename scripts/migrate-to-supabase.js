import { createClient } from '@supabase/supabase-js';
import { getDatabase } from '../backend/utils/database.js';
import { logger } from '../backend/utils/logger.js';

// Configuration
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing Supabase environment variables');
  console.log('Please set:');
  console.log('SUPABASE_URL=your_supabase_url');
  console.log('SUPABASE_SERVICE_ROLE_KEY=your_service_role_key');
  process.exit(1);
}

// Initialize Supabase client with service role key for admin access
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function migrateToSupabase() {
  try {
    console.log('🚀 Starting migration to Supabase...');
    
    // Get local database
    const localDb = getDatabase();
    
    // 1. Migrate Users
    console.log('📦 Migrating users...');
    const users = await localDb
      .selectFrom('users')
      .selectAll()
      .execute();
    
    if (users.length > 0) {
      const { error: userError } = await supabase
        .from('users')
        .upsert(users, { onConflict: 'id' });
      
      if (userError) {
        console.error('Error migrating users:', userError);
      } else {
        console.log(`✅ Migrated ${users.length} users`);
      }
    }
    
    // 2. Migrate Notes
    console.log('📝 Migrating notes...');
    const notes = await localDb
      .selectFrom('notes')
      .selectAll()
      .execute();
    
    if (notes.length > 0) {
      const { error: noteError } = await supabase
        .from('notes')
        .upsert(notes, { onConflict: 'id' });
      
      if (noteError) {
        console.error('Error migrating notes:', noteError);
      } else {
        console.log(`✅ Migrated ${notes.length} notes`);
      }
    }
    
    // 3. Create learning configs for all users
    console.log('⚙️ Creating learning configurations...');
    const { error: configError } = await supabase
      .from('learning_config')
      .upsert(
        users.map(user => ({
          user_id: user.id,
          clarifier_mode: 'light',
          confidence_threshold: 0.80,
          learning_enabled: true,
          digest_time: '07:00:00',
          digest_frequency: 'daily'
        })),
        { onConflict: 'user_id' }
      );
    
    if (configError) {
      console.error('Error creating learning configs:', configError);
    } else {
      console.log(`✅ Created learning configs for ${users.length} users`);
    }
    
    console.log('🎉 Migration completed successfully!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Update your .env file with Supabase connection string');
    console.log('2. Test your application with the new database');
    console.log('3. Deploy your backend to production');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrateToSupabase(); 