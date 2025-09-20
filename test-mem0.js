import axios from 'axios';

const API_KEY = 'm0-Ltj8xSLK1TGTSqCAikSINlGFHrI7exg99Fvp92Un';
const API_URL = 'https://api.mem0.ai';

async function testMem0() {
  try {
    // Test 1: Add a memory
    console.log('Testing memory addition...');
    const addResponse = await axios.post(
      `${API_URL}/v1/memories`,
      {
        messages: [{ role: 'user', content: 'Test memory from AI Secretary' }],
        user_id: 'test-user',
        metadata: {
          agent_id: 'secretary',
          run_id: 'test-run',
          type: 'test'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );
    console.log('Add memory response:', addResponse.data);

    // Test 2: Search memories
    console.log('\nTesting memory search...');
    const searchResponse = await axios.post(
      `${API_URL}/v1/search`,
      {
        query: 'Test memory',
        user_id: 'test-user',
        limit: 5,
        filters: {
          user_id: 'test-user'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );
    console.log('Search response:', searchResponse.data);

    // Test 3: Get memory stats
    console.log('\nTesting memory stats...');
    const statsResponse = await axios.get(
      `${API_URL}/v1/stats`,
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        params: {
          user_id: 'test-user'
        }
      }
    );
    console.log('Stats response:', statsResponse.data);

  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

testMem0(); 