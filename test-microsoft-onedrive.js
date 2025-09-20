#!/usr/bin/env node

/**
 * Test Microsoft OneDrive Integration
 * Tests: Create folder, Upload file, List files, Download file
 */

import fetch from 'node-fetch';
import fs from 'fs';

const API_BASE = 'http://localhost:3000';
const TEST_USER_ID = 'ffe578cc-ccaf-4fb1-9627-0615298301bd'; // Your user ID from logs

async function testMicrosoftOneDrive() {
    console.log('🧪 Testing Microsoft OneDrive Integration...\n');

    try {
        // Test 1: Create a folder
        console.log('📁 Test 1: Creating a folder...');
        const createFolderResponse = await fetch(`${API_BASE}/api/onedrive/folders/${TEST_USER_ID}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                folderName: 'AI Secretary Test Folder',
                parentPath: '/AISecretary'
            })
        });

        if (createFolderResponse.ok) {
            const folderData = await createFolderResponse.json();
            console.log('✅ Folder created successfully:', folderData);
        } else {
            const error = await createFolderResponse.text();
            console.log('❌ Failed to create folder:', error);
        }

        // Test 2: Upload a test file
        console.log('\n📄 Test 2: Uploading a test file...');
        const testContent = 'This is a test file created by AI Secretary for OneDrive integration testing.';
        const testFile = {
            fileName: 'test-ai-secretary.txt',
            fileData: Buffer.from(testContent).toString('base64'),
            oneDrivePath: '/AISecretary'
        };

        const uploadResponse = await fetch(`${API_BASE}/api/onedrive/upload/${TEST_USER_ID}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testFile)
        });

        if (uploadResponse.ok) {
            const uploadData = await uploadResponse.json();
            console.log('✅ File uploaded successfully:', uploadData);
        } else {
            const error = await uploadResponse.text();
            console.log('❌ Failed to upload file:', error);
        }

        // Test 3: List files
        console.log('\n📋 Test 3: Listing files...');
        const listResponse = await fetch(`${API_BASE}/api/onedrive/files/${TEST_USER_ID}?oneDrivePath=/AISecretary`);
        
        if (listResponse.ok) {
            const files = await listResponse.json();
            console.log('✅ Files retrieved successfully:', files);
        } else {
            const error = await listResponse.text();
            console.log('❌ Failed to list files:', error);
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
testMicrosoftOneDrive();
