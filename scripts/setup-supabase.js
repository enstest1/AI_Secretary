#!/usr/bin/env node

/**
 * Supabase Setup Helper Script
 * Helps you configure Supabase for Secretary AI
 */

const fs = require('fs');
const path = require('path');

console.log('🚀 Secretary AI - Supabase Setup Helper\n');

console.log('📋 Current Status:');
console.log('✅ Project URL: https://cyguetvgcikrfosbatma.supabase.co');
console.log('✅ Anon Key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5Z3VldHZnY2lrcmZvc2JhdG1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA1NTc4NDMsImV4cCI6MjA2NjEzMzg0M30.rQ0A5UzcNxm0P-UBVi-Q30KnforS32CcQA29D1kxkT8');
console.log('❌ Database Password: [MISSING]');
console.log('❌ Service Role Key: [MISSING]\n');

console.log('🔑 To get the missing credentials:');
console.log('1. Go to: https://cyguetvgcikrfosbatma.supabase.co');
console.log('2. Click Settings (gear icon) → Database → Copy Database Password');
console.log('3. Click Settings (gear icon) → API → Copy service_role key\n');

console.log('📝 Once you have the credentials, update your .env file:');
console.log('POSTGRES_URL=postgresql://postgres:[YOUR_DB_PASSWORD]@db.cyguetvgcikrfosbatma.supabase.co:5432/postgres');
console.log('SUPABASE_SERVICE_ROLE_KEY=[YOUR_SERVICE_ROLE_KEY]\n');

console.log('🗄️ Then run the migration in Supabase SQL Editor:');
console.log('1. Go to SQL Editor in your Supabase dashboard');
console.log('2. Copy the contents of backend/migrations/supabase_setup.sql');
console.log('3. Paste and run the migration\n');

console.log('🧪 After setup, test with:');
console.log('node scripts/test-phase2.js\n');

// Check if .env file exists
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  
  if (envContent.includes('[YOUR_DB_PASSWORD]') || envContent.includes('[YOUR_SERVICE_ROLE_KEY]')) {
    console.log('⚠️  Your .env file still has placeholder values!');
    console.log('   Please update with real credentials.\n');
  } else {
    console.log('✅ .env file appears to be configured');
  }
} else {
  console.log('❌ .env file not found!');
  console.log('   Please create one with the required credentials.\n');
}

console.log('🎯 Ready to proceed when you have the credentials!'); 