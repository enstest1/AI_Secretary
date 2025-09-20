#!/usr/bin/env node

/**
 * Test WhatsApp integration with real Twilio number
 * Usage: node test-whatsapp-real.js YOUR_PHONE_NUMBER
 */

const API_BASE_URL = 'http://localhost:3001';

async function testWhatsAppReal(phoneNumber) {
  console.log(`🧪 Testing WhatsApp with real number: ${phoneNumber}`);
  
  try {
    // Step 1: Generate a link code
    console.log('\n1️⃣ Generating link code...');
    const codeResponse = await fetch(`${API_BASE_URL}/api/whatsapp/generate-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    
    const codeData = await codeResponse.json();
    console.log('✅ Code generated:', codeData);
    
    if (!codeData.success) {
      throw new Error('Failed to generate code');
    }
    
    // Step 2: Send verification code via WhatsApp
    console.log('\n2️⃣ Sending verification code via WhatsApp...');
    const verifyResponse = await fetch(`${API_BASE_URL}/api/whatsapp/send-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        waId: phoneNumber,
        code: codeData.code
      })
    });
    
    const verifyData = await verifyResponse.json();
    console.log('✅ Verification sent:', verifyData);
    
    if (!verifyData.success) {
      throw new Error('Failed to send verification');
    }
    
    console.log('\n🎉 SUCCESS! Check your WhatsApp for the verification code.');
    console.log(`📱 You should receive a message from +17788008227 with code: ${codeData.code}`);
    console.log('\n📝 Next steps:');
    console.log('1. Check your WhatsApp for the verification message');
    console.log('2. Use the Chrome extension to verify with the code');
    console.log('3. Test the full flow with your real number');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Get phone number from command line
const phoneNumber = process.argv[2];
if (!phoneNumber) {
  console.error('❌ Please provide your phone number as an argument');
  console.error('Usage: node test-whatsapp-real.js +1234567890');
  process.exit(1);
}

// Validate phone number format
if (!phoneNumber.startsWith('+')) {
  console.error('❌ Phone number must include country code (e.g., +1234567890)');
  process.exit(1);
}

testWhatsAppReal(phoneNumber);
