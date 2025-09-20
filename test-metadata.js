import 'reflect-metadata';
import { container } from 'tsyringe';
import { NotesService } from './backend/services/notes.js';

console.log('Testing metadata for NotesService...');

// Check if we can get metadata about the constructor
try {
  const metadata = Reflect.getMetadata('design:paramtypes', NotesService);
  console.log('Constructor metadata:', metadata);
  
  if (metadata && metadata.length > 0) {
    console.log('✅ Metadata found for NotesService constructor');
    metadata.forEach((param, index) => {
      console.log(`  Parameter ${index}:`, param.name);
    });
  } else {
    console.log('❌ No metadata found for NotesService constructor');
  }
} catch (error) {
  console.error('❌ Error getting metadata:', error.message);
}

// Try to register and resolve
try {
  console.log('\nAttempting to register NotesService...');
  container.register(NotesService, { useClass: NotesService });
  console.log('✅ NotesService registered');
  
  console.log('Attempting to resolve NotesService...');
  const instance = container.resolve(NotesService);
  console.log('✅ NotesService resolved successfully');
} catch (error) {
  console.error('❌ Error with DI:', error.message);
  console.error('Stack:', error.stack);
} 