e dimport 'reflect-metadata';
import 'dotenv/config';
import { AIService } from './backend/services/ai.js';

console.log('=== AIService Test ===');
console.log('Environment check:');
console.log('OPENROUTER_API_KEY exists:', !!process.env.OPENROUTER_API_KEY);
console.log('OPENROUTER_API_KEY length:', process.env.OPENROUTER_API_KEY?.length || 0);
console.log('OPENROUTER_API_KEY prefix:', process.env.OPENROUTER_API_KEY?.substring(0, 10) || 'N/A');

console.log('\n=== Testing AIService ===');
const aiService = new AIService();

console.log('\n=== Testing LLM call directly ===');
try {
  // Test the LLM call directly to see the actual error
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://secretary-ai.com',
      'X-Title': 'Secretary AI'
    },
    body: JSON.stringify({
      model: 'openai/gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful AI assistant. Respond with valid JSON.'
        },
        {
          role: 'user',
          content: 'Say "Hello" in JSON format: {"message": "hello"}'
        }
      ],
      temperature: 0.3,
      max_tokens: 100
    })
  });

  console.log('Response status:', response.status);
  console.log('Response headers:', Object.fromEntries(response.headers.entries()));
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('LLM API Error:', errorText);
  } else {
    const data = await response.json();
    console.log('LLM API Success:', JSON.stringify(data, null, 2));
  }
} catch (error) {
  console.error('LLM API call failed:', error.message);
  console.error('Full error:', error);
}

console.log('\n=== Testing categorization ===');
try {
  const result = await aiService.categorizeNote('Buy groceries for dinner tomorrow');
  console.log('Categorization result:', JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Categorization failed:', error.message);
  console.error('Full error:', error);
}

console.log('\n=== Testing summary generation ===');
try {
  const notes = [
    { text: 'Buy groceries', category: 'shopping', priority: 'MED', status: 'active' },
    { text: 'Call John about project', category: 'work', priority: 'HIGH', status: 'active' }
  ];
  const summary = await aiService.generateSummary(notes);
  console.log('Summary result:', JSON.stringify(summary, null, 2));
} catch (error) {
  console.error('Summary generation failed:', error.message);
  console.error('Full error:', error);
} 