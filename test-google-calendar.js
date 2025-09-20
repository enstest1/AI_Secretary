#!/usr/bin/env node

/**
 * Test Google Calendar Integration
 * Tests: Create event, List events, Update event
 */

import fetch from 'node-fetch';

const API_BASE = 'http://localhost:3000';
const TEST_USER_ID = 'ffe578cc-ccaf-4fb1-9627-0615298301bd'; // Your user ID from logs

async function testGoogleCalendar() {
    console.log('🧪 Testing Google Calendar Integration...\n');

    try {
        // Test 1: Create a calendar event
        console.log('📅 Test 1: Creating a calendar event...');
        const createEventResponse = await fetch(`${API_BASE}/api/calendar/events/${TEST_USER_ID}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                summary: 'AI Secretary Test Meeting',
                description: 'Testing the AI Secretary calendar integration',
                start: {
                    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
                    timeZone: 'America/Vancouver'
                },
                end: {
                    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(), // Tomorrow + 1 hour
                    timeZone: 'America/Vancouver'
                },
                location: 'Virtual Meeting'
            })
        });

        if (createEventResponse.ok) {
            const eventData = await createEventResponse.json();
            console.log('✅ Event created successfully:', eventData);
        } else {
            const error = await createEventResponse.text();
            console.log('❌ Failed to create event:', error);
        }

        // Test 2: List upcoming events
        console.log('\n📋 Test 2: Listing upcoming events...');
        const listEventsResponse = await fetch(`${API_BASE}/api/calendar/events/${TEST_USER_ID}?timeMin=${new Date().toISOString()}&timeMax=${new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()}`);
        
        if (listEventsResponse.ok) {
            const events = await listEventsResponse.json();
            console.log('✅ Events retrieved successfully:', events);
        } else {
            const error = await listEventsResponse.text();
            console.log('❌ Failed to list events:', error);
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testGoogleCalendar();
