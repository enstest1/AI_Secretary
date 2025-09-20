#!/usr/bin/env node

/**
 * Comprehensive Test Suite
 * Tests all major functionality to identify what's working and what needs fixing
 */

import fetch from 'node-fetch';

const API_BASE = 'http://localhost:3000';
const TEST_USER_ID = 'ffe578cc-ccaf-4fb1-9627-0615298301bd';

async function testComprehensive() {
    console.log('🧪 Comprehensive AI Secretary Test Suite\n');
    console.log('=' .repeat(60));

    // Test 1: OAuth Status
    console.log('\n🔑 Test 1: OAuth Status Check');
    try {
        const statusResponse = await fetch(`${API_BASE}/api/oauth/status/${TEST_USER_ID}`);
        if (statusResponse.ok) {
            const status = await statusResponse.json();
            console.log('✅ OAuth Status:', status);
        } else {
            console.log('❌ OAuth Status failed');
        }
    } catch (error) {
        console.log('❌ OAuth Status error:', error.message);
    }

    // Test 2: AI Notes (we know this works)
    console.log('\n📝 Test 2: AI Notes System');
    try {
        const notesResponse = await fetch(`${API_BASE}/api/notes?userId=${TEST_USER_ID}`);
        if (notesResponse.ok) {
            const notes = await notesResponse.json();
            console.log(`✅ Notes retrieved: ${notes.length} notes found`);
        } else {
            console.log('❌ Notes retrieval failed');
        }
    } catch (error) {
        console.log('❌ Notes error:', error.message);
    }

    // Test 3: Google Calendar Events List
    console.log('\n📅 Test 3: Google Calendar - List Events');
    try {
        const eventsResponse = await fetch(`${API_BASE}/api/calendar/events/${TEST_USER_ID}?timeMin=${new Date().toISOString()}&timeMax=${new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()}`);
        if (eventsResponse.ok) {
            const events = await eventsResponse.json();
            console.log(`✅ Calendar events retrieved: ${events.events?.length || 0} events found`);
        } else {
            const error = await eventsResponse.text();
            console.log('❌ Calendar events failed:', error);
        }
    } catch (error) {
        console.log('❌ Calendar error:', error.message);
    }

    // Test 4: Google Calendar Create Event
    console.log('\n📅 Test 4: Google Calendar - Create Event');
    try {
        const createResponse = await fetch(`${API_BASE}/api/calendar/events/${TEST_USER_ID}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                summary: 'Test Event from AI Secretary',
                description: 'This is a test event created by the AI Secretary system',
                start: {
                    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                    timeZone: 'America/Vancouver'
                },
                end: {
                    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(),
                    timeZone: 'America/Vancouver'
                }
            })
        });
        
        if (createResponse.ok) {
            const eventData = await createResponse.json();
            console.log('✅ Event created successfully:', eventData);
        } else {
            const error = await createResponse.text();
            console.log('❌ Event creation failed:', error);
        }
    } catch (error) {
        console.log('❌ Event creation error:', error.message);
    }

    // Test 5: AI Summary
    console.log('\n🤖 Test 5: AI Summary Generation');
    try {
        const summaryResponse = await fetch(`${API_BASE}/api/summary`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: TEST_USER_ID,
                type: 'daily_summary'
            })
        });
        
        if (summaryResponse.ok) {
            const summary = await summaryResponse.json();
            console.log('✅ AI Summary generated successfully');
            console.log('📊 Summary preview:', summary.summary?.summary?.substring(0, 100) + '...');
        } else {
            const error = await summaryResponse.text();
            console.log('❌ AI Summary failed:', error);
        }
    } catch (error) {
        console.log('❌ AI Summary error:', error.message);
    }

    console.log('\n' + '=' .repeat(60));
    console.log('🏁 Comprehensive Test Complete');
}

// Run the test
testComprehensive();
