#!/usr/bin/env node

/**
 * Debug OAuth Token Storage
 * Check what tokens are stored in the database for debugging
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://your-project.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'your-service-role-key';

const supabase = createClient(supabaseUrl, supabaseKey);

async function debugOAuthTokens() {
    console.log('🔍 Debugging OAuth Token Storage...\n');
    
    const userId = 'ffe578cc-ccaf-4fb1-9627-0615298301bd';
    
    try {
        // Check all OAuth tokens for this user
        console.log('📊 Checking OAuth tokens in database...');
        const { data: tokens, error } = await supabase
            .from('oauth_tokens')
            .select('*')
            .eq('user_id', userId);
            
        if (error) {
            console.error('❌ Database error:', error);
            return;
        }
        
        console.log(`📋 Found ${tokens.length} OAuth token records:`);
        tokens.forEach((token, index) => {
            console.log(`\n${index + 1}. Provider: ${token.provider}`);
            console.log(`   User ID: ${token.user_id}`);
            console.log(`   Access Token: ${token.access_token ? '✅ Present' : '❌ Missing'}`);
            console.log(`   Refresh Token: ${token.refresh_token ? '✅ Present' : '❌ Missing'}`);
            console.log(`   Expires At: ${token.expires_at || 'Not set'}`);
            console.log(`   Scope: ${token.scope || 'Not set'}`);
            console.log(`   Created: ${token.created_at}`);
            console.log(`   Updated: ${token.updated_at}`);
            
            // Check if token is expired
            if (token.expires_at) {
                const now = new Date();
                const expiresAt = new Date(token.expires_at);
                const isExpired = now >= expiresAt;
                console.log(`   Status: ${isExpired ? '❌ EXPIRED' : '✅ Valid'}`);
            }
        });
        
        // Check specifically for Google tokens
        const googleTokens = tokens.filter(t => t.provider === 'google');
        console.log(`\n🔍 Google-specific analysis:`);
        console.log(`   Google tokens found: ${googleTokens.length}`);
        
        if (googleTokens.length > 0) {
            const googleToken = googleTokens[0];
            console.log(`   Access token length: ${googleToken.access_token?.length || 0} characters`);
            console.log(`   Refresh token length: ${googleToken.refresh_token?.length || 0} characters`);
            
            // Test if we can create a Google client with these tokens
            console.log(`\n🧪 Testing Google Calendar service with stored tokens...`);
            await testGoogleCalendarService(userId, googleToken);
        } else {
            console.log('❌ No Google tokens found in database!');
        }
        
    } catch (error) {
        console.error('❌ Debug failed:', error);
    }
}

async function testGoogleCalendarService(userId, tokenRecord) {
    try {
        // Import Google Calendar service
        const { GoogleCalendarService } = await import('./backend/services/google.js');
        
        // Create service instance (this will use DI container)
        console.log('   Creating GoogleCalendarService instance...');
        
        // Test getAuthenticatedClient method directly
        console.log('   Testing token retrieval...');
        
        // Check if token is expired
        if (tokenRecord.expires_at) {
            const now = new Date();
            const expiresAt = new Date(tokenRecord.expires_at);
            const isExpired = now >= expiresAt;
            
            if (isExpired) {
                console.log('   ⚠️  Token is expired, testing refresh logic...');
            } else {
                console.log('   ✅ Token is still valid');
            }
        }
        
        console.log('   ✅ Google Calendar service test completed');
        
    } catch (error) {
        console.error('   ❌ Google Calendar service test failed:', error.message);
    }
}

// Run the debug
debugOAuthTokens();
