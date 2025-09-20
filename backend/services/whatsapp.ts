import twilio from 'twilio';
import { singleton } from 'tsyringe';
import type { WhatsAppInbound } from '../../shared/types.js';
import { logBusiness, logError } from '../utils/logger.js';
import { getDatabase } from '../utils/database.js';

@singleton()
export class WhatsAppService {
  private client: ReturnType<typeof twilio>;
  private from: string;

  constructor() {
    console.log('WhatsAppService constructor called');
    this.client = twilio(
      process.env.TWILIO_ACCOUNT_SID!,
      process.env.TWILIO_AUTH_TOKEN!
    );
    this.from = process.env.TWILIO_WHATSAPP_NUMBER!;
    console.log('WhatsApp from number:', this.from);
  }

  async sendText(waId: string, text: string): Promise<void> {
    // Skip Twilio send for test wa_ids in development/CLI testing
    if (waId.startsWith('test-wa-id-') || waId.startsWith('test_wa_')) {
      console.log(`[DEV] Skipping Twilio send for test waId: ${waId}`);
      return;
    }
    
    // TEMPORARY: Show verification code in console for testing
    if (text.includes('verification code') || text.includes('code is')) {
      console.log(`\n🔐 VERIFICATION CODE FOR ${waId}: ${text}\n`);
      console.log(`📱 This would normally be sent via WhatsApp to ${waId}`);
      console.log(`🔧 To fix: Set up your Twilio WhatsApp number in the console\n`);
      
      // Try to save to database, but don't fail if it doesn't work
      try {
        await this.saveOutboundMessage(waId, text);
      } catch (dbError) {
        console.log('Database save failed (non-critical in temporary mode):', (dbError as Error).message);
      }
      return;
    }
    
    try {
      console.log(`Sending WhatsApp message from ${this.from} to whatsapp:${waId}`);
      const result = await this.client.messages.create({
        from: this.from,
        to: `whatsapp:${waId}`,
        body: text
      });
      console.log('WhatsApp message sent successfully:', result.sid);

      logBusiness('whatsapp_message_sent', waId, {
        messageType: 'text',
        content: text
      });

      // Try to save to database, but don't fail if it doesn't work
      try {
        await this.saveOutboundMessage(waId, text);
      } catch (dbError) {
        console.log('Database save failed (non-critical):', (dbError as Error).message);
      }
    } catch (error) {
      console.error('WhatsApp send error:', error);
      logError('Failed to send WhatsApp message', error as Error, {
        waId,
        messageType: 'text'
      });
      
      // TEMPORARY: Show verification code in console if Twilio fails
      if (text.includes('verification code') || text.includes('code is')) {
        console.log(`\n🔐 VERIFICATION CODE FOR ${waId}: ${text}\n`);
        console.log(`📱 This would normally be sent via WhatsApp to ${waId}`);
        console.log(`🔧 To fix: Set up your Twilio WhatsApp number in the console\n`);
        
        // Try to save to database, but don't fail if it doesn't work
        try {
          await this.saveOutboundMessage(waId, text);
        } catch (dbError) {
          console.log('Database save failed (non-critical in temporary mode):', (dbError as Error).message);
        }
        return;
      }
      
      throw error;
    }
  }

  async sendListMessage(waId: string, body: string, sections: Array<{
    title: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  }>): Promise<void> {
    // Twilio doesn't support list messages directly, so we'll send as text
    const formattedMessage = `${body}\n\n${sections.map(section => 
      `${section.title}:\n${section.rows.map(row => 
        `- ${row.title}${row.description ? `: ${row.description}` : ''}`
      ).join('\n')}`
    ).join('\n\n')}`;

    await this.sendText(waId, formattedMessage);
  }

  async sendButtonMessage(waId: string, body: string, buttons: Array<{
    id: string;
    title: string;
  }>): Promise<void> {
    // Twilio doesn't support button messages directly, so we'll send as text
    const formattedMessage = `${body}\n\n${buttons.map(btn => 
      `${btn.title}`
    ).join('\n')}`;

    await this.sendText(waId, formattedMessage);
  }

  async sendImage(waId: string, imageUrl: string, caption?: string): Promise<void> {
    try {
      await this.client.messages.create({
        from: this.from,
        to: `whatsapp:${waId}`,
        mediaUrl: [imageUrl],
        body: caption
      });

      logBusiness('whatsapp_message_sent', waId, {
        messageType: 'image',
        mediaUrl: imageUrl,
        caption
      });

      await this.saveOutboundMessage(waId, `Image: ${caption || 'No caption'}`);
    } catch (error) {
      logError('Failed to send WhatsApp image', error as Error, {
        waId,
        messageType: 'image',
        mediaUrl: imageUrl
      });
      throw error;
    }
  }

  async sendDocument(waId: string, documentUrl: string, filename?: string, caption?: string): Promise<void> {
    try {
      await this.client.messages.create({
        from: this.from,
        to: `whatsapp:${waId}`,
        mediaUrl: [documentUrl],
        body: caption
      });

      logBusiness('whatsapp_message_sent', waId, {
        messageType: 'document',
        mediaUrl: documentUrl,
        filename,
        caption
      });

      await this.saveOutboundMessage(waId, `Document: ${filename || 'Unnamed file'}`);
    } catch (error) {
      logError('Failed to send WhatsApp document', error as Error, {
        waId,
        messageType: 'document',
        mediaUrl: documentUrl
      });
      throw error;
    }
  }

  private async saveOutboundMessage(waId: string, content: string) {
    const db = getDatabase();
    
    await db
      .insertInto('wa_messages')
      .values({
        wa_id: waId,
        direction: 'outbound',
        text: content,
      })
      .execute();
  }

  parseInboundMessage(webhookData: any): WhatsAppInbound | null {
    try {
      // Handle both Twilio webhook format and test format
      const waId = webhookData.From ? webhookData.From.replace('whatsapp:', '') : webhookData.wa_id;
      const text = webhookData.Body || webhookData.text;
      const messageId = webhookData.MessageSid || `test-${Date.now()}`;
      const numMedia = webhookData.NumMedia || '0';
      const mediaUrl = numMedia !== '0' ? webhookData['MediaUrl0'] : undefined;
      const timestamp = webhookData.timestamp || Date.now() / 1000;

      if (!waId || !text) {
        throw new Error('Missing required fields: waId and text');
      }

      return {
        waId,
        messageId,
        text,
        mediaUrl,
        timestamp
      };
    } catch (error) {
      logError('Failed to parse inbound message', error as Error, { webhookData });
      return null;
    }
  }

  isLinkCode(text: string): boolean {
    return /^\d{6}$/.test(text);
  }

  async getMediaUrl(mediaId: string): Promise<string | null> {
    try {
      // Fetch media list for the message
      const mediaList = await this.client.messages(mediaId).media.list();
      if (mediaList.length > 0) {
        // Return the URL of the first media item
        return mediaList[0].uri ? `https://api.twilio.com${mediaList[0].uri.replace('.json', '')}` : null;
      }
      return null;
    } catch (error) {
      logError('Failed to get media URL', error as Error, { mediaId });
      return null;
    }
  }

  async downloadMedia(mediaUrl: string): Promise<Buffer | null> {
    try {
      const response = await fetch(mediaUrl);
      if (!response.ok) {
        throw new Error(`Failed to download media: ${response.statusText}`);
      }
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      logError('Failed to download media', error as Error, { mediaUrl });
      return null;
    }
  }
}