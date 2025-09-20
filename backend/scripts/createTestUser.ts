import { supabase } from '../utils/supabase.js';
import 'dotenv/config';

async function createTestUser() {
  console.log('Connecting to Supabase using the JS client...');

  try {
    const randomWaId = `test_wa_${Math.floor(Math.random() * 100000)}`;
    console.log(`Creating a new test user with wa_id: ${randomWaId}...`);

    const { data: newUser, error } = await supabase
      .from('users')
      .insert({
        wa_id: randomWaId,
        timezone: 'America/Vancouver',
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    if (newUser) {
      console.log('\n✅ Test user created successfully!');
      console.log('------------------------------------');
      console.log('User ID:', newUser.id);
      console.log('WhatsApp ID:', newUser.wa_id);
      console.log('------------------------------------');
      console.log('\nYou can now use this User ID for API testing.');
    } else {
      throw new Error('User creation returned no data.');
    }

  } catch (error) {
    console.error('\n❌ Failed to create test user.');
    if (error instanceof Error) {
        console.error('Error:', error.message);
        if ('details' in error) {
            console.error('Details:', (error as any).details);
        }
    } else {
        console.error('An unknown error occurred:', error);
    }
  }
}

createTestUser(); 