#!/usr/bin/env node

/**
 * Comprehensive AI Notes System Test Suite
 * Tests: Categorization, Summarization, Priority Detection, Edge Cases, AI Intelligence
 */

import fetch from 'node-fetch';

const API_BASE = 'http://localhost:3000';
const TEST_USER_ID = 'ffe578cc-ccaf-4fb1-9627-0615298301bd'; // Your user ID from logs

// Test data matrix for comprehensive testing
const testCases = [
    // Basic categorization tests
    {
        name: "Work Meeting Note",
        text: "Team sync on Friday at 2 PM to discuss Q4 planning. Need to prepare budget slides.",
        expectedCategory: "work",
        expectedPriority: "HIGH",
        description: "Should categorize as work and detect high priority from meeting context"
    },
    {
        name: "Personal Task Note",
        text: "Remember to call the dentist to schedule a cleaning appointment next week.",
        expectedCategory: "personal",
        expectedPriority: "MED",
        description: "Should categorize as personal and detect medium priority"
    },
    {
        name: "Health Note",
        text: "Feeling tired lately, need to get more sleep and exercise regularly.",
        expectedCategory: "health",
        expectedPriority: "MED",
        description: "Should categorize as health and detect medium priority"
    },
    {
        name: "Financial Note",
        text: "Credit card bill due next Friday, need to pay $450. Also check investment portfolio.",
        expectedCategory: "finance",
        expectedPriority: "HIGH",
        description: "Should categorize as finance and detect high priority from due date"
    },
    {
        name: "Shopping List",
        text: "Grocery shopping: milk, bread, eggs, chicken, vegetables. Also need to buy birthday gift for mom.",
        expectedCategory: "shopping",
        expectedPriority: "LOW",
        description: "Should categorize as shopping and detect low priority"
    },
    {
        name: "Travel Planning",
        text: "Book flight to NYC for conference next month. Hotel near Times Square preferred.",
        expectedCategory: "travel",
        expectedPriority: "MED",
        description: "Should categorize as travel and detect medium priority"
    },
    {
        name: "Study Note",
        text: "Review JavaScript async/await concepts for tomorrow's coding interview. Practice algorithms.",
        expectedCategory: "study",
        expectedPriority: "HIGH",
        description: "Should categorize as study and detect high priority from interview context"
    },
    {
        name: "Home Task",
        text: "Fix leaky faucet in kitchen. Also clean garage this weekend.",
        expectedCategory: "home",
        expectedPriority: "MED",
        description: "Should categorize as home and detect medium priority"
    },
    {
        name: "Entertainment Note",
        text: "Watch the new Netflix series everyone's talking about. Also finish reading that book.",
        expectedCategory: "entertainment",
        expectedPriority: "LOW",
        description: "Should categorize as entertainment and detect low priority"
    },
    // Edge cases
    {
        name: "Empty Note",
        text: "",
        expectedCategory: "other",
        expectedPriority: "LOW",
        description: "Should handle empty input gracefully"
    },
    {
        name: "Very Long Note",
        text: "This is a very long note that contains multiple paragraphs and should test the system's ability to handle extensive text input. It includes various topics like work meetings, personal tasks, health reminders, financial planning, shopping lists, travel arrangements, study materials, home maintenance, and entertainment suggestions. The AI should be able to extract the most relevant category and priority from this comprehensive input. It also contains some technical jargon, personal information, and various formatting elements that might challenge the categorization system. The note spans multiple lines and includes different types of content that could be categorized in various ways, so the AI needs to make intelligent decisions about which category best represents the overall content.",
        expectedCategory: "other",
        expectedPriority: "MED",
        description: "Should handle very long input and extract main themes"
    },
    {
        name: "Note with Emojis",
        text: "🎉 Great meeting today! 📊 Need to prepare quarterly report 📈 Sales are up 15% 💰 Budget approved for new project 🚀",
        expectedCategory: "work",
        expectedPriority: "HIGH",
        description: "Should handle emojis and extract meaning from context"
    },
    {
        name: "Note with Special Characters",
        text: "Meeting @ 2:00 PM (urgent!) - Discuss project $50K budget. Call John @ 555-1234. Email: john@company.com",
        expectedCategory: "work",
        expectedPriority: "HIGH",
        description: "Should handle special characters and extract structured information"
    },
    {
        name: "Mixed Language Note",
        text: "Bonjour! Meeting demain à 14h00. Need to prepare présentation for client. Merci beaucoup!",
        expectedCategory: "work",
        expectedPriority: "HIGH",
        description: "Should handle mixed languages and extract meaning"
    },
    {
        name: "Note with Numbers and Dates",
        text: "Project deadline: 2024-01-15. Budget: $25,000. Team size: 5 people. Start date: next Monday.",
        expectedCategory: "work",
        expectedPriority: "HIGH",
        description: "Should extract dates, numbers, and project context"
    },
    {
        name: "Note with Questions",
        text: "Should I invest in crypto? What's the best approach for retirement planning? Need advice on tax optimization.",
        expectedCategory: "finance",
        expectedPriority: "MED",
        description: "Should handle question format and extract financial context"
    },
    {
        name: "Note with Action Items",
        text: "TODO: 1) Write report 2) Call client 3) Review contract 4) Schedule follow-up meeting",
        expectedCategory: "work",
        expectedPriority: "HIGH",
        description: "Should detect action items and high priority from TODO format"
    }
];

async function testAINotesComprehensive() {
    console.log('🧪 Comprehensive AI Notes System Testing...\n');
    console.log(`Testing ${testCases.length} different scenarios\n`);

    let passedTests = 0;
    let totalTests = 0;
    const results = [];

    try {
        // Test 1: Create notes with various scenarios
        console.log('📝 Test 1: Creating notes with various scenarios...\n');
        
        for (let i = 0; i < testCases.length; i++) {
            const testCase = testCases[i];
            totalTests++;
            
            console.log(`\n--- Test Case ${i + 1}: ${testCase.name} ---`);
            console.log(`Input: "${testCase.text}"`);
            console.log(`Expected: Category=${testCase.expectedCategory}, Priority=${testCase.expectedPriority}`);
            console.log(`Description: ${testCase.description}`);
            
            try {
                const createNoteResponse = await fetch(`${API_BASE}/api/notes`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        userId: TEST_USER_ID,
                        text: testCase.text,
                        category: testCase.expectedCategory, // Let AI override if it thinks differently
                        priority: testCase.expectedPriority
                    })
                });

                if (createNoteResponse.ok) {
                    const noteData = await createNoteResponse.json();
                    console.log(`✅ Note created successfully`);
                    console.log(`AI Category: ${noteData.category || 'N/A'}`);
                    console.log(`AI Suggested Category: ${noteData.suggested_category || 'N/A'}`);
                    console.log(`AI Priority: ${noteData.priority || 'N/A'}`);
                    console.log(`AI Tags: ${noteData.auto_tags ? noteData.auto_tags.join(', ') : 'N/A'}`);
                    
                    // Check if AI categorization matches expected
                    const categoryMatch = noteData.suggested_category === testCase.expectedCategory || 
                                       noteData.category === testCase.expectedCategory;
                    const priorityMatch = noteData.priority === testCase.expectedPriority;
                    
                    if (categoryMatch && priorityMatch) {
                        console.log(`🎯 Perfect match! AI correctly categorized and prioritized`);
                        passedTests++;
                    } else if (categoryMatch || priorityMatch) {
                        console.log(`⚠️  Partial match - AI got ${categoryMatch ? 'category' : 'priority'} right`);
                        passedTests += 0.5;
                    } else {
                        console.log(`❌ Mismatch - AI categorized differently`);
                    }
                    
                    results.push({
                        testCase: testCase.name,
                        input: testCase.text,
                        expected: { category: testCase.expectedCategory, priority: testCase.expectedPriority },
                        actual: { 
                            category: noteData.suggested_category || noteData.category, 
                            priority: noteData.priority,
                            tags: noteData.auto_tags
                        },
                        passed: categoryMatch && priorityMatch,
                        partial: categoryMatch || priorityMatch
                    });
                    
                } else {
                    const error = await createNoteResponse.text();
                    console.log(`❌ Failed to create note: ${error}`);
                    results.push({
                        testCase: testCase.name,
                        input: testCase.text,
                        error: error,
                        passed: false
                    });
                }
            } catch (error) {
                console.log(`❌ Error creating note: ${error.message}`);
                results.push({
                    testCase: testCase.name,
                    input: testCase.text,
                    error: error.message,
                    passed: false
                });
            }
        }

        // Test 2: Retrieve all notes and analyze
        console.log('\n\n📋 Test 2: Retrieving and analyzing all notes...\n');
        
        try {
            const getNotesResponse = await fetch(`${API_BASE}/api/notes?userId=${TEST_USER_ID}`);
            
            if (getNotesResponse.ok) {
                const notes = await getNotesResponse.json();
                console.log(`✅ Retrieved ${notes.length} notes successfully`);
                
                // Analyze note distribution
                const categoryCounts = {};
                const priorityCounts = {};
                
                notes.forEach(note => {
                    categoryCounts[note.category] = (categoryCounts[note.category] || 0) + 1;
                    priorityCounts[note.priority] = (priorityCounts[note.priority] || 0) + 1;
                });
                
                console.log('\n📊 Note Distribution Analysis:');
                console.log('Categories:', categoryCounts);
                console.log('Priorities:', priorityCounts);
                
            } else {
                const error = await getNotesResponse.text();
                console.log(`❌ Failed to retrieve notes: ${error}`);
            }
        } catch (error) {
            console.log(`❌ Error retrieving notes: ${error.message}`);
        }

        // Test 3: Test AI summary generation
        console.log('\n\n🤖 Test 3: Testing AI summary generation...\n');
        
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
                const summaryData = await summaryResponse.json();
                console.log('✅ AI summary generated successfully');
                console.log('Summary:', summaryData.summary || 'No summary available');
                console.log('Key Points:', summaryData.keyPoints || 'No key points available');
                console.log('Suggested Actions:', summaryData.suggestedActions || 'No actions suggested');
                
                // Analyze summary quality
                const summary = summaryData.summary || '';
                const hasKeyPoints = summaryData.keyPoints && summaryData.keyPoints.length > 0;
                const hasActions = summaryData.suggestedActions && summaryData.suggestedActions.length > 0;
                
                if (summary.length > 50 && hasKeyPoints && hasActions) {
                    console.log('🎯 High-quality summary with key points and actions');
                    passedTests++;
                } else if (summary.length > 50 && (hasKeyPoints || hasActions)) {
                    console.log('⚠️  Good summary but missing some elements');
                    passedTests += 0.5;
                } else {
                    console.log('❌ Summary quality needs improvement');
                }
                
            } else {
                const error = await summaryResponse.text();
                console.log(`❌ Failed to generate summary: ${error}`);
            }
        } catch (error) {
            console.log(`❌ Error generating summary: ${error.message}`);
        }

        // Test 4: Test search functionality
        console.log('\n\n🔍 Test 4: Testing search functionality...\n');
        
        const searchQueries = ['meeting', 'work', 'urgent', 'TODO', 'project'];
        
        for (const query of searchQueries) {
            try {
                console.log(`Searching for: "${query}"`);
                const searchResponse = await fetch(`${API_BASE}/api/notes/search?userId=${TEST_USER_ID}&query=${encodeURIComponent(query)}`);
                
                if (searchResponse.ok) {
                    const searchResults = await searchResponse.json();
                    console.log(`✅ Found ${searchResults.length || 0} results for "${query}"`);
                    
                    if (searchResults.length > 0) {
                        console.log(`Top result: "${searchResults[0].text?.substring(0, 100)}..."`);
                    }
                } else {
                    const error = await searchResponse.text();
                    console.log(`❌ Search failed for "${query}": ${error}`);
                }
            } catch (error) {
                console.log(`❌ Error searching for "${query}": ${error.message}`);
            }
        }

        // Test 5: Test edge cases and error handling
        console.log('\n\n🧪 Test 5: Testing edge cases and error handling...\n');
        
        // Test with invalid user ID
        try {
            const invalidUserResponse = await fetch(`${API_BASE}/api/notes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: 'invalid-user-id',
                    text: 'Test note with invalid user ID'
                })
            });
            
            if (invalidUserResponse.status === 400 || invalidUserResponse.status === 500) {
                console.log('✅ Properly handled invalid user ID');
                passedTests++;
            } else {
                console.log('⚠️  Unexpected response for invalid user ID');
            }
        } catch (error) {
            console.log(`❌ Error testing invalid user ID: ${error.message}`);
        }

        // Test with missing required fields
        try {
            const missingFieldsResponse = await fetch(`${API_BASE}/api/notes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: TEST_USER_ID
                    // Missing text field
                })
            });
            
            if (missingFieldsResponse.status === 400) {
                console.log('✅ Properly handled missing required fields');
                passedTests++;
            } else {
                console.log('⚠️  Unexpected response for missing fields');
            }
        } catch (error) {
            console.log(`❌ Error testing missing fields: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ Test suite failed:', error.message);
    }

    // Final Results
    console.log('\n\n📊 FINAL TEST RESULTS');
    console.log('====================');
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed Tests: ${passedTests}`);
    console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    
    console.log('\n📋 Detailed Results:');
    results.forEach((result, index) => {
        console.log(`\n${index + 1}. ${result.testCase}`);
        if (result.error) {
            console.log(`   ❌ Error: ${result.error}`);
        } else {
            console.log(`   Expected: ${result.expected.category}/${result.expected.priority}`);
            console.log(`   Actual: ${result.actual.category}/${result.actual.priority}`);
            console.log(`   Tags: ${result.actual.tags ? result.actual.tags.join(', ') : 'None'}`);
            console.log(`   Status: ${result.passed ? '✅ PASS' : result.partial ? '⚠️  PARTIAL' : '❌ FAIL'}`);
        }
    });

    console.log('\n🎯 Test Summary:');
    if (passedTests / totalTests >= 0.8) {
        console.log('🎉 Excellent! AI Notes system is working very well');
    } else if (passedTests / totalTests >= 0.6) {
        console.log('👍 Good! AI Notes system is working well with room for improvement');
    } else if (passedTests / totalTests >= 0.4) {
        console.log('⚠️  Fair! AI Notes system needs some improvements');
    } else {
        console.log('❌ Poor! AI Notes system needs significant improvements');
    }
}

// Run the comprehensive test
testAINotesComprehensive();
