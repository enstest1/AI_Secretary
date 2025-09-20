#!/usr/bin/env node

/**
 * Test AI Notes System
 * Tests: Create note, Retrieve notes, AI processing, Search notes
 */

import fetch from 'node-fetch';

const API_BASE = 'http://localhost:3000';
const TEST_USER_ID = 'ffe578cc-ccaf-4fb1-9627-0615298301bd'; // Your user ID from logs

async function testAINotes() {
    console.log('🧪 Testing AI Notes System...\n');

    try {
        // Test 1: Create a note
        console.log('📝 Test 1: Creating a note...');
        const createNoteResponse = await fetch(`${API_BASE}/api/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: TEST_USER_ID,
                text: 'Meeting with client tomorrow at 2 PM to discuss the new project requirements. Need to prepare the presentation slides and review the budget proposal.',
                category: 'work',
                priority: 'HIGH'
            })
        });

        if (createNoteResponse.ok) {
            const noteData = await createNoteResponse.json();
            console.log('✅ Note created successfully:', noteData);
        } else {
            const error = await createNoteResponse.text();
            console.log('❌ Failed to create note:', error);
        }

        // Test 2: Create another note
        console.log('\n📝 Test 2: Creating another note...');
        const createNote2Response = await fetch(`${API_BASE}/api/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: TEST_USER_ID,
                text: 'Remember to call the dentist to schedule a cleaning appointment. Also need to pick up groceries: milk, bread, and eggs.',
                category: 'personal',
                priority: 'MED'
            })
        });

        if (createNote2Response.ok) {
            const note2Data = await createNote2Response.json();
            console.log('✅ Second note created successfully:', note2Data);
        } else {
            const error = await createNote2Response.text();
            console.log('❌ Failed to create second note:', error);
        }

        // Test 3: Retrieve all notes
        console.log('\n📋 Test 3: Retrieving all notes...');
        const getNotesResponse = await fetch(`${API_BASE}/api/notes?userId=${TEST_USER_ID}`);
        
        if (getNotesResponse.ok) {
            const notes = await getNotesResponse.json();
            console.log('✅ Notes retrieved successfully:', notes);
        } else {
            const error = await getNotesResponse.text();
            console.log('❌ Failed to retrieve notes:', error);
        }

        // Test 4: Test AI summary
        console.log('\n🤖 Test 4: Testing AI summary...');
        const summaryResponse = await fetch(`${API_BASE}/api/summary`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: TEST_USER_ID,
                type: 'daily_summary'
            })
        });

        if (summaryResponse.ok) {
            const summaryData = await summaryResponse.json();
            console.log('✅ AI summary generated successfully:', summaryData);
        } else {
            const error = await summaryResponse.text();
            console.log('❌ Failed to generate summary:', error);
        }

        // Test 5: Search notes
        console.log('\n🔍 Test 5: Searching notes...');
        const searchResponse = await fetch(`${API_BASE}/api/notes/search?userId=${TEST_USER_ID}&query=meeting`);
        
        if (searchResponse.ok) {
            const searchResults = await searchResponse.json();
            console.log('✅ Search completed successfully:', searchResults);
        } else {
            const error = await searchResponse.text();
            console.log('❌ Failed to search notes:', error);
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testAINotes();
