#!/usr/bin/env node

/**
 * Test Google Service Directly
 * Tests: Check if Google tokens exist and are valid
 */

import fetch from 'node-fetch';

const API_BASE = 'http://localhost:3000';
const TEST_USER_ID = 'ffe578cc-ccaf-4fb1-9627-0615298301bd';

async function testGoogleService() {
    console.log('🧪 Testing Google Service Directly...\n');

    try {
        // Test 1: Check if user has Google tokens
        console.log('🔑 Test 1: Checking Google OAuth status...');
        const statusResponse = await fetch(`${API_BASE}/api/oauth/google/status?userId=${TEST_USER_ID}`);
        
        if (statusResponse.ok) {
            const status = await statusResponse.json();
            console.log('✅ Google OAuth status:', status);
        } else {
            const error = await statusResponse.text();
            console.log('❌ Failed to get Google status:', error);
        }

        // Test 2: Try to get calendar events (this should work if tokens are valid)
        console.log('\n📅 Test 2: Testing calendar access...');
        const eventsResponse = await fetch(`${API_BASE}/api/calendar/events/${TEST_USER_ID}?timeMin=${new Date().toISOString()}&timeMax=${new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()}`);
        
        if (eventsResponse.ok) {
            const events = await eventsResponse.json();
            console.log('✅ Calendar access successful:', events);
        } else {
            const error = await eventsResponse.text();
            console.log('❌ Failed to access calendar:', error);
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testGoogleService();
