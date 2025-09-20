console.log('START index.ts - Loading begins');
import "reflect-metadata";
console.log('reflect-metadata imported');
import express from 'express';
console.log('express imported');
import { logger } from './utils/logger.js';
console.log('logger imported');
import 'dotenv/config';
console.log('dotenv imported');
import notesController from './controllers/notes.js';
console.log('notesController imported');
import summaryController from './controllers/summary.js';
import learningRoutes from './routes/learning.js';
import schedulerRoutes from './routes/scheduler.js';
import whatsappRoutes from './routes/whatsapp.js';
import oauthRoutes from './routes/oauth.js';
import calendarRoutes from './routes/calendar.js';
import onedriveRoutes from './routes/onedrive.js';
import { container } from 'tsyringe';
import { supabase } from './utils/supabase.js';

// --- 2. Import all services that will be injected ---
import { NotesService } from './services/notes.js';
import { MemoryService } from './services/memory.js';
import { AIService } from './services/ai.js';
import { FeatherAgentService } from './services/agent.js';
import { GoogleCalendarService } from './services/google.js';
import { MicrosoftGraphService } from './services/microsoft.js';
import { WhatsAppService } from './services/whatsapp.js';
import { OpenPipeService } from './services/openpipe.js';
import { LinkingService } from './services/linking.js';
import { SchedulerService } from './services/scheduler.js';

async function main() {
    logger.info('Backend starting up...');

    // --- 3. Explicitly Register All Services with the DI Container ---
    container.register(NotesService, { useClass: NotesService });
    container.register(MemoryService, { useClass: MemoryService });
    container.register(AIService, { useClass: AIService });
    container.register(FeatherAgentService, { useClass: FeatherAgentService });
    container.register(GoogleCalendarService, { useClass: GoogleCalendarService });
    container.register(MicrosoftGraphService, { useClass: MicrosoftGraphService });
    container.register(WhatsAppService, { useClass: WhatsAppService });
    container.register(OpenPipeService, { useClass: OpenPipeService });
    container.register(LinkingService, { useClass: LinkingService });
    container.register(SchedulerService, { useClass: SchedulerService });
    container.registerInstance('openRouterApiKey', process.env.OPENROUTER_API_KEY || '');
    container.registerInstance('googleClientId', process.env.GOOGLE_CLIENT_ID || '');
    container.registerInstance('googleClientSecret', process.env.GOOGLE_CLIENT_SECRET || '');
    container.registerInstance('googleRedirectUrl', process.env.GOOGLE_REDIRECT_URL || 'http://localhost:3000/auth/google/callback');
    container.registerInstance('microsoftClientId', process.env.MICROSOFT_CLIENT_ID || '');
    container.registerInstance('microsoftClientSecret', process.env.MICROSOFT_CLIENT_SECRET || '');
    container.registerInstance('microsoftRedirectUrl', process.env.MICROSOFT_REDIRECT_URI || 'http://localhost:3000/auth/microsoft/callback');
    logger.info('All services explicitly registered with DI container.');
    console.log('All services explicitly registered with DI container.');

    // Test Supabase connection - temporarily disabled for testing
    try {
        console.log('Testing Supabase connection...');
        const { data, error } = await supabase.from('notes').select('id').limit(1);
        if (error) throw error;
        logger.info('✅ Supabase connection successful');
        console.log('Supabase connection successful');
    } catch (error) {
        logger.warn('Supabase connection failed, continuing without database:', { error });
        console.log('⚠️ Supabase connection failed, continuing without database');
    }

    // Global error handlers
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', { promise, reason });
    });
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', { error });
    });

    // Setup Express App
    const app = express();
    const PORT = process.env.APP_PORT || 3000;
    app.use(express.json());

    // Health check endpoint
    app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

    // --- 4. Register API routes ---
    app.use('/api/notes', notesController);
    app.use('/api/summary', summaryController);
    app.use('/api/learning', learningRoutes);
    app.use('/api/scheduler', schedulerRoutes);
    app.use('/api/whatsapp', whatsappRoutes);
    app.use('/api/oauth', oauthRoutes);
    app.use('/api/calendar', calendarRoutes);
    app.use('/api/onedrive', onedriveRoutes);
    
    // Add OAuth callback routes for direct access (without /api prefix)
    app.use('/auth', oauthRoutes);
    
    logger.info('All API routes registered.');

    // Start Server
    app.listen(PORT, () => {
        logger.info(`✅ Server running on http://localhost:${PORT}`);
        console.log(`✅ Server running on http://localhost:${PORT}`);
    });
}

main().catch(error => {
    logger.error("Failed to start backend:", { error });
    process.exit(1);
});