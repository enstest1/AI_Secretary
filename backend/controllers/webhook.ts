import { Request, Response } from 'express';
import { container } from 'tsyringe';
import { WhatsAppService } from '../services/whatsapp.js';
import { FeatherAgentService } from '../services/agent.js';
import { LinkingService } from '../services/linking.js';
import { logBusiness, logError, logHttp } from '../utils/logger.js';

export class WebhookController {
  // Lazy resolution to avoid circular dependency during module loading
  private getWhatsAppService = () => container.resolve(WhatsAppService);
  private getAgentService = () => container.resolve(FeatherAgentService);
  private getLinkingService = () => container.resolve(LinkingService);

  async handleWhatsAppWebhook(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
      // Parse the webhook data to extract message
      const whatsAppService = this.getWhatsAppService();
      const inbound = whatsAppService.parseInboundMessage(req.body);
      
      if (inbound) {
        // Process the message asynchronously (don't wait for response)
        this.processMessageAsync(inbound);
      }

      logHttp('POST', req.originalUrl, 200, Date.now() - startTime);
      
      // Twilio expects a TwiML response
      res.type('text/xml');
      res.send('<Response></Response>');
    } catch (error) {
      logError('Webhook error', error as Error, {
        method: req.method,
        body: req.body,
      });
      
      logHttp(req.method, req.originalUrl, 500, Date.now() - startTime);
      res.sendStatus(500);
    }
  }

  private async processMessageAsync(inbound: any): Promise<void> {
    try {
      const linkingService = this.getLinkingService();
      const whatsAppService = this.getWhatsAppService();
      
      // Check if user is linked
      const user = await linkingService.getUserByWhatsAppId(inbound.waId);
      
      if (!user) {
        // Check if it's a link code
        if (whatsAppService.isLinkCode(inbound.text)) {
          try {
            const linkedUser = await linkingService.bindUserToWhatsApp(
              inbound.text,
              inbound.waId
            );

            await whatsAppService.sendText(
              inbound.waId,
              `🎉 Welcome to Secretary AI! Your account has been linked successfully.\n\n` +
              `I'm your personal assistant for:\n` +
              `📝 Notes & Tasks\n` +
              `📅 Calendar Events\n` +
              `📁 File Management\n` +
              `🧠 Smart Memory\n\n` +
              `Try sending me a note like "remind me to check the car oil tomorrow"`
            );

            logBusiness('user_linked_via_whatsapp', linkedUser.id, {
              waId: inbound.waId,
              linkCode: inbound.text,
            });
          } catch (error) {
            await whatsAppService.sendText(
              inbound.waId,
              '❌ Invalid or expired link code. Please get a new code from the browser extension and try again.'
            );
            
            logError('Failed to link user via WhatsApp', error as Error, {
              waId: inbound.waId,
              linkCode: inbound.text,
            });
          }
        } else {
          // User not linked and didn't send link code
          await whatsAppService.sendText(
            inbound.waId,
            '👋 Welcome! To use Secretary AI, please first link your account using the browser extension.\n\n' +
            'Install the extension, get your 6-digit link code, and send it here.'
          );
        }
        return;
      }

      // User is linked, process the message
      const agentService = this.getAgentService();
      const response = await agentService.processMessage(inbound, user.id);
      
      // Send the response
      if (response.text) {
        await whatsAppService.sendText(inbound.waId, response.text);
      }

      logBusiness('message_processed_and_responded', user.id, {
        waId: inbound.waId,
        messageType: inbound.text ? 'text' : 'media',
        responseLength: response.text?.length || 0,
        hadActions: !!(response.actions && response.actions.length > 0),
      });
    } catch (error) {
      logError('Failed to process message async', error as Error, {
        waId: inbound.waId,
        messageId: inbound.messageId,
      });

      // Send error message to user
      try {
        const whatsAppService = this.getWhatsAppService();
        await whatsAppService.sendText(
          inbound.waId,
          '⚠️ I encountered an error processing your message. Please try again in a moment.'
        );
      } catch (sendError) {
        logError('Failed to send error message', sendError as Error, {
          waId: inbound.waId,
        });
      }
    }
  }
}