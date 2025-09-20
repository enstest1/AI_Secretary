// Secretary AI WhatsApp CLI Simulator (ESM version)
// Allows you to test the full agent/AI flow with natural language input
// Usage: node dev-cli.js

import readline from 'readline';
let fetch;
try {
  fetch = (await import('node-fetch')).default;
} catch (err) {
  console.error('Missing dependency: node-fetch. Please run "npm install node-fetch@2"');
  process.exit(1);
}

// --- CONFIGURATION ---
const WA_ID = 'test_wa_19587'; // Replace with your test user's wa_id if different
const API_URL = 'http://localhost:3000/api/whatsapp/webhook';

// --- CLI SETUP ---
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: 'You: '
});

console.log('Secretary AI WhatsApp CLI Simulator (ESM)');
console.log('Type your message as you would in WhatsApp. Press Ctrl+C to exit.\n');
rl.prompt();

// --- MAIN LOOP ---
rl.on('line', async (line) => {
  const text = line.trim();
  if (!text) return rl.prompt();

  // Generate a random MessageSid for each message
  const messageSid = 'test' + Math.floor(Math.random() * 1000000);

  // Construct WhatsApp webhook payload
  const payload = {
    From: `whatsapp:${WA_ID}`,
    Body: text,
    MessageSid: messageSid,
    NumMedia: '0'
  };

  // Print the payload being sent
  console.log('\n[Payload Sent]');
  console.log(JSON.stringify(payload, null, 2));

  // Send to backend
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    console.log('\n[AI Response]');
    console.log(data);
  } catch (err) {
    console.error('Error sending message:', err);
  }

  rl.prompt();
}).on('close', () => {
  console.log('Goodbye!');
  process.exit(0);
}); 