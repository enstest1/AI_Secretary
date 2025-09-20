console.log('--- Entering whatsapp.ts ---');
import express from 'express';
import { container } from 'tsyringe';
import { LinkingService } from '../services/linking.js';
import { WhatsAppService } from '../services/whatsapp.js';
import { FeatherAgentService } from '../services/agent.js';
import { NotesService } from '../services/notes.js';
import { AIService } from '../services/ai.js';
import { GoogleCalendarService } from '../services/google.js';
import { MicrosoftGraphService } from '../services/microsoft.js';
import { MemoryService } from '../services/memory.js';
import { OpenPipeService } from '../services/openpipe.js';
import { logBusiness, logError } from '../utils/logger.js';
const router = express.Router();

// LAZY GETTERS: Define functions to resolve services on demand.
const getLinkingService = () => container.resolve(LinkingService);
const getWhatsappService = () => container.resolve(WhatsAppService);
const getAgentService = () => container.resolve(FeatherAgentService);

// Manual instantiation to bypass DI issues completely
const getAgentServiceManual = () => {
  try {
    return container.resolve(FeatherAgentService);
  } catch (error) {
    console.error('Failed to resolve FeatherAgentService from container:', error);
    console.log('Creating services manually...');
    
    // Create minimal services for testing - use environment variables for OAuth
    const notesService = new NotesService(
      new MemoryService(),
      new AIService()
    );
    const googleCalendarService = new GoogleCalendarService(
      process.env.GOOGLE_CLIENT_ID || '',
      process.env.GOOGLE_CLIENT_SECRET || ''
    );
    const microsoftGraphService = new MicrosoftGraphService(
      process.env.MICROSOFT_CLIENT_ID || '',
      process.env.MICROSOFT_CLIENT_SECRET || '',
      process.env.MICROSOFT_REDIRECT_URL || 'http://localhost:3000/auth/microsoft/callback'
    );
    const memoryService = new MemoryService();
    const whatsAppService = new WhatsAppService();
    const openPipeService = new OpenPipeService();
    
    return new FeatherAgentService(
      notesService,
      googleCalendarService,
      microsoftGraphService,
      memoryService,
      whatsAppService,
      openPipeService
    );
  }
};

/**
 * Generate a link code for WhatsApp verification
 * @route POST /api/whatsapp/generate-code
 */
router.post('/generate-code', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const { code, tempUserId } = await linkingService.generateLinkCode();
    
    logBusiness('whatsapp_link_code_generated', undefined, {
      tempUserId,
      code,
    });
    
    res.json({
      success: true,
      code,
      tempUserId,
      message: 'Link code generated successfully. Use this code in your WhatsApp message.'
    });
  } catch (error) {
    logError('Failed to generate WhatsApp link code', error as Error);
    res.status(500).json({
      error: 'Failed to generate link code'
    });
  }
});

/**
 * Verify a WhatsApp number with a link code
 * @route POST /api/whatsapp/verify
 * @body {string} code - The 6-digit link code
 * @body {string} waId - WhatsApp number (without whatsapp: prefix)
 */
router.post('/verify', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const { code, waId } = req.body;
    
    if (!code || !waId) {
      return res.status(400).json({
        error: 'code and waId are required'
      });
    }

    // Validate WhatsApp ID format (should be a phone number)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(waId)) {
      return res.status(400).json({
        error: 'Invalid WhatsApp number format. Please use international format (e.g., +1234567890)'
      });
    }

    // Bind user to WhatsApp
    const user = await linkingService.bindUserToWhatsApp(code, waId);
    
    logBusiness('whatsapp_verification_successful', user.id, {
      waId,
      code,
    });
    
    res.json({
      success: true,
      userId: user.id,
      waId: user.wa_id,
      message: 'WhatsApp number verified successfully!'
    });
  } catch (error) {
    logError('Failed to verify WhatsApp number', error as Error, {
      code: req.body.code,
      waId: req.body.waId,
    });
    
    if (error instanceof Error && error.message.includes('Invalid or expired')) {
      return res.status(400).json({
        error: 'Invalid or expired link code. Please generate a new code.'
      });
    }
    
    res.status(500).json({
      error: 'Failed to verify WhatsApp number'
    });
  }
});

/**
 * Send a test message to a WhatsApp number
 * @route POST /api/whatsapp/send-message
 * @body {string} waId - WhatsApp number
 * @body {string} message - Message to send
 */
router.post('/send-message', async (req, res) => {
  try {
    const whatsappService = getWhatsappService();
    const { waId, message } = req.body;
    
    if (!waId || !message) {
      return res.status(400).json({
        error: 'waId and message are required'
      });
    }

    // Check if user exists and is linked
    const linkingService = getLinkingService();
    const user = await linkingService.getUserByWhatsAppId(waId);
    if (!user) {
      return res.status(404).json({
        error: 'WhatsApp number not found or not linked to any user'
      });
    }

    await whatsappService.sendText(waId, message);
    
    logBusiness('whatsapp_test_message_sent', user.id, {
      waId,
      messageLength: message.length,
    });
    
    res.json({
      success: true,
      message: 'Message sent successfully'
    });
  } catch (error) {
    logError('Failed to send WhatsApp message', error as Error, {
      waId: req.body.waId,
    });
    res.status(500).json({
      error: 'Failed to send message'
    });
  }
});

/**
 * Send verification code to WhatsApp number
 * @route POST /api/whatsapp/send-verification
 * @body {string} waId - WhatsApp number
 */
router.post('/send-verification', async (req, res) => {
  try {
    const whatsappService = getWhatsappService();
    const linkingService = getLinkingService();
    const { waId } = req.body;
    
    if (!waId) {
      return res.status(400).json({
        error: 'waId is required'
      });
    }

    // Generate verification code
    const { code, tempUserId } = await linkingService.generateLinkCode();
    
    const message = `🔐 Your AI Secretary verification code is: ${code}\n\nEnter this code in the extension to complete your setup. This code expires in 10 minutes.`;
    
    await whatsappService.sendText(waId, message);
    
    logBusiness('whatsapp_verification_code_sent', undefined, {
      waId,
      code,
      tempUserId,
    });
    
    res.json({
      success: true,
      code,
      tempUserId,
      message: 'Verification code sent successfully'
    });
  } catch (error) {
    logError('Failed to send verification code', error as Error, {
      waId: req.body.waId,
    });
    res.status(500).json({
      error: 'Failed to send verification code'
    });
  }
});

/**
 * Webhook endpoint for receiving WhatsApp messages (Twilio)
 * @route POST /api/whatsapp/webhook
 */
router.post('/webhook', async (req, res) => {
  try {
    const whatsappService = getWhatsappService();
    // Parse incoming message
    const inboundMessage = whatsappService.parseInboundMessage(req.body);
    if (!inboundMessage) {
      logError('Failed to parse inbound WhatsApp message', new Error('Invalid message format'), {
        body: req.body,
      });
      return res.status(400).json({ error: 'Invalid message format' });
    }

    // Get user by WhatsApp ID
    const linkingService = getLinkingService();
    let user = await linkingService.getUserByWhatsAppId(inboundMessage.waId);
    if (!user) {
      // Auto-create user for onboarding
      try {
        user = await linkingService.createUserWithWaId(inboundMessage.waId);
        const welcomeMessage = "👋 Welcome to AI Secretary! I'm your personal assistant. You can ask me to:\n\n• Create notes and reminders\n• Schedule meetings\n• Organize your tasks\n• Answer questions about your schedule\n\nWhat would you like me to help you with today?";
        await whatsappService.sendText(inboundMessage.waId, welcomeMessage);
        logBusiness('whatsapp_user_auto_onboarded', user.id, {
          waId: inboundMessage.waId,
          messageType: 'welcome_onboarded',
        });
        return res.json({ success: true, userCreated: true });
      } catch (onboardError) {
        logError('Failed to auto-onboard user', onboardError as Error, {
        waId: inboundMessage.waId,
      });
        const fallbackMessage = "👋 Welcome! Please link your WhatsApp number using the AI Secretary extension first.";
        await whatsappService.sendText(inboundMessage.waId, fallbackMessage);
        return res.json({ success: true, userCreated: false });
      }
    }

    // Process message through AI Secretary agent
    logBusiness('whatsapp_message_received', user.id, {
      waId: inboundMessage.waId,
      messageLength: inboundMessage.text?.length || 0,
    });

    try {
      const agentService = getAgentService();
      const agentResponse = await agentService.processMessage(inboundMessage, user.id);
      
      // Send AI response back to user
      await whatsappService.sendText(inboundMessage.waId, agentResponse.text);
      
      logBusiness('whatsapp_agent_response_sent', user.id, {
        waId: inboundMessage.waId,
        responseLength: agentResponse.text.length,
        actions: agentResponse.actions?.length || 0,
      });
      
      res.json({ success: true, response: agentResponse });
    } catch (agentError) {
      logError('Agent processing failed', agentError as Error, {
        userId: user.id,
        waId: inboundMessage.waId,
        errorMessage: agentError instanceof Error ? agentError.message : 'Unknown error',
        errorStack: agentError instanceof Error ? agentError.stack : undefined,
      });
      
      // Send fallback response
      const fallbackMessage = "I'm having trouble processing your request right now. Please try again in a moment.";
      await whatsappService.sendText(inboundMessage.waId, fallbackMessage);
    
      res.json({ success: true, error: 'Agent processing failed' });
    }
  } catch (error) {
    logError('Failed to process WhatsApp webhook', error as Error, {
      body: req.body,
    });
    res.status(500).json({ error: 'Failed to process webhook' });
  }
});

/**
 * Get user information by WhatsApp ID
 * @route GET /api/whatsapp/user/:waId
 */
router.get('/user/:waId', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const { waId } = req.params;
    
    const user = await linkingService.getUserByWhatsAppId(waId);
    
    if (!user) {
      return res.status(404).json({
        error: 'User not found'
      });
    }
    
    res.json({
      success: true,
      user: {
        id: user.id,
        waId: user.wa_id,
        timezone: user.timezone,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
      }
    });
  } catch (error) {
    logError('Failed to get user by WhatsApp ID', error as Error, {
      waId: req.params.waId,
    });
    res.status(500).json({
      error: 'Failed to get user information'
    });
  }
});

/**
 * Check if a WhatsApp number is linked
 * @route GET /api/whatsapp/linked/:waId
 */
router.get('/linked/:waId', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const { waId } = req.params;
    
    const isLinked = await linkingService.isUserLinked(waId);
    
    res.json({
      success: true,
      waId,
      linked: isLinked
    });
  } catch (error) {
    logError('Failed to check WhatsApp link status', error as Error, {
      waId: req.params.waId,
    });
    res.status(500).json({
      error: 'Failed to check link status'
    });
  }
});

console.log('--- Exiting whatsapp.ts ---');
export default router; 