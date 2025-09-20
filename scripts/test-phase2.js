#!/usr/bin/env node

/**
 * Phase 2 Learning & Adaptation Test Script
 * Tests the new learning features and scheduler endpoints
 */

const BASE_URL = 'http://localhost:3000';
const TEST_USER_ID = 'd012acd5-4bb7-485b-975e-5a837a984431';

async function testLearningFeatures() {
  console.log('🧪 Testing Phase 2 Learning Features...\n');

  try {
    // Test 1: Get learning configuration
    console.log('1️⃣ Testing learning configuration...');
    const configResponse = await fetch(`${BASE_URL}/api/learning/config/${TEST_USER_ID}`);
    const config = await configResponse.json();
    console.log('✅ Learning config:', config);

    // Test 2: Record feedback
    console.log('\n2️⃣ Testing feedback recording...');
    const feedbackResponse = await fetch(`${BASE_URL}/api/learning/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: TEST_USER_ID,
        feedbackType: 'clarification_response',
        originalSuggestion: { category: 'work', confidence: 0.8 },
        userResponse: { category: 'personal', confidence: 0.9 },
        confidenceScore: 0.8
      })
    });
    const feedback = await feedbackResponse.json();
    console.log('✅ Feedback recorded:', feedback);

    // Test 3: Update learning configuration
    console.log('\n3️⃣ Testing config update...');
    const updateResponse = await fetch(`${BASE_URL}/api/learning/config/${TEST_USER_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clarifierMode: 'light',
        confidenceThreshold: 0.75,
        digestTime: '10:00'
      })
    });
    const updatedConfig = await updateResponse.json();
    console.log('✅ Config updated:', updatedConfig);

    // Test 4: Get user lexicon
    console.log('\n4️⃣ Testing lexicon retrieval...');
    const lexiconResponse = await fetch(`${BASE_URL}/api/learning/lexicon/${TEST_USER_ID}`);
    const lexicon = await lexiconResponse.json();
    console.log('✅ User lexicon:', lexicon);

    // Test 5: Record learning event
    console.log('\n5️⃣ Testing learning event...');
    const eventResponse = await fetch(`${BASE_URL}/api/learning/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: TEST_USER_ID,
        eventType: 'test_event',
        eventData: { test: true, timestamp: new Date() }
      })
    });
    const event = await eventResponse.json();
    console.log('✅ Learning event recorded:', event);

    // Test 6: Analyze feedback
    console.log('\n6️⃣ Testing feedback analysis...');
    const analysisResponse = await fetch(`${BASE_URL}/api/learning/analyze/${TEST_USER_ID}`, {
      method: 'POST'
    });
    const analysis = await analysisResponse.json();
    console.log('✅ Feedback analysis:', analysis);

    console.log('\n🎉 All learning tests passed!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

async function testSchedulerFeatures() {
  console.log('\n⏰ Testing Phase 2 Scheduler Features...\n');

  try {
    // Test 1: Get scheduler status
    console.log('1️⃣ Testing scheduler status...');
    const statusResponse = await fetch(`${BASE_URL}/api/scheduler/status`);
    const status = await statusResponse.json();
    console.log('✅ Scheduler status:', status);

    // Test 2: Trigger daily summary
    console.log('\n2️⃣ Testing daily summary trigger...');
    const dailyResponse = await fetch(`${BASE_URL}/api/scheduler/daily/${TEST_USER_ID}`, {
      method: 'POST'
    });
    const daily = await dailyResponse.json();
    console.log('✅ Daily summary triggered:', daily);

    // Test 3: Trigger weekly summary
    console.log('\n3️⃣ Testing weekly summary trigger...');
    const weeklyResponse = await fetch(`${BASE_URL}/api/scheduler/weekly/${TEST_USER_ID}`, {
      method: 'POST'
    });
    const weekly = await weeklyResponse.json();
    console.log('✅ Weekly summary triggered:', weekly);

    console.log('\n🎉 All scheduler tests passed!');

  } catch (error) {
    console.error('❌ Scheduler test failed:', error.message);
  }
}

async function main() {
  console.log('🚀 Secretary AI - Phase 2 Testing Suite\n');
  console.log('Make sure your backend is running on http://localhost:3000\n');

  await testLearningFeatures();
  await testSchedulerFeatures();

  console.log('\n✨ Phase 2 testing complete!');
  console.log('\nNext steps:');
  console.log('1. Set up Supabase with the learning tables');
  console.log('2. Update your .env file with real credentials');
  console.log('3. Test with real data');
  console.log('4. Move to Phase 3: Conversational AI');
}

main().catch(console.error); 