import { Request, Response } from 'express';
import { container } from 'tsyringe';
import { GoogleCalendarService } from '../services/google.js';
import { MicrosoftGraphService } from '../services/microsoft.js';
import { LinkingService } from '../services/linking.js';
import { logBusiness, logError, logHttp } from '../utils/logger.js';

export class OAuthController {
  // LAZY GETTERS: Resolve services only when they are first accessed.
  private get googleService(): GoogleCalendarService {
    return container.resolve(GoogleCalendarService);
  }
  private get microsoftService(): MicrosoftGraphService {
    return container.resolve(MicrosoftGraphService);
  }
  private get linkingService(): LinkingService {
    return container.resolve(LinkingService);
  }

  async handleGoogleCallback(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { code, state: userId, error } = req.query;

    try {
      if (error) {
        logError('Google OAuth error', new Error(error as string), { userId });
        res.status(400).send('OAuth authorization failed');
        return;
      }

      if (!code || !userId) {
        res.status(400).send('Missing authorization code or user ID');
        return;
      }

      // Verify user exists
      const user = await this.linkingService.getUserById(userId as string);
      if (!user) {
        res.status(404).send('User not found');
        return;
      }

      // Exchange code for tokens
      await this.googleService.exchangeCodeForTokens(
        code as string,
        userId as string
      );

      logBusiness('google_oauth_success', userId as string);

      // Redirect to success page or close window
      res.send(`
        <html>
          <head><title>Google Calendar Connected</title></head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h1>✅ Google Calendar Connected!</h1>
            <p>Your Google Calendar has been successfully connected to Secretary AI.</p>
            <p>You can now create and manage calendar events via WhatsApp.</p>
            <script>
              setTimeout(() => {
                window.close();
              }, 3000);
            </script>
          </body>
        </html>
      `);

      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Google OAuth callback error', error as Error, {
        userId,
        code: typeof code === 'string' ? code.substring(0, 10) + '...' : undefined,
      });

      res.status(500).send(`
        <html>
          <head><title>Connection Failed</title></head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h1>❌ Connection Failed</h1>
            <p>Failed to connect Google Calendar. Please try again.</p>
            <script>
              setTimeout(() => {
                window.close();
              }, 3000);
            </script>
          </body>
        </html>
      `);

      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async handleMicrosoftCallback(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { code, state: userId, error } = req.query;

    try {
      if (error) {
        logError('Microsoft OAuth error', new Error(error as string), { userId });
        res.status(400).send('OAuth authorization failed');
        return;
      }

      if (!code || !userId) {
        res.status(400).send('Missing authorization code or user ID');
        return;
      }

      // Verify user exists
      const user = await this.linkingService.getUserById(userId as string);
      if (!user) {
        res.status(404).send('User not found');
        return;
      }

      // Exchange code for tokens
      await this.microsoftService.exchangeCodeForTokens(
        code as string,
        userId as string
      );

      logBusiness('microsoft_oauth_success', userId as string);

      // Redirect to success page or close window
      res.send(`
        <html>
          <head><title>OneDrive Connected</title></head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h1>✅ OneDrive Connected!</h1>
            <p>Your Microsoft OneDrive has been successfully connected to Secretary AI.</p>
            <p>You can now upload and share files via WhatsApp.</p>
            <script>
              setTimeout(() => {
                window.close();
              }, 3000);
            </script>
          </body>
        </html>
      `);

      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Microsoft OAuth callback error', error as Error, {
        userId,
        code: typeof code === 'string' ? code.substring(0, 10) + '...' : undefined,
      });

      res.status(500).send(`
        <html>
          <head><title>Connection Failed</title></head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h1>❌ Connection Failed</h1>
            <p>Failed to connect OneDrive. Please try again.</p>
            <script>
              setTimeout(() => {
                window.close();
              }, 3000);
            </script>
          </body>
        </html>
      `);

      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async initializeGoogleAuth(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      // Verify user exists
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const authUrl = this.googleService.generateAuthUrl(userId);

      res.json({ authUrl });

      logBusiness('google_auth_initiated', userId);
      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to initialize Google auth', error as Error, { userId });
      res.status(500).json({ error: 'Failed to initialize authentication' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async initializeMicrosoftAuth(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      // Verify user exists
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const authUrl = this.microsoftService.generateAuthUrl(userId);

      res.json({ authUrl });

      logBusiness('microsoft_auth_initiated', userId);
      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to initialize Microsoft auth', error as Error, { userId });
      res.status(500).json({ error: 'Failed to initialize authentication' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async getConnectionStatus(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const [googleConnected, microsoftConnected] = await Promise.all([
        this.googleService.hasValidTokens(userId),
        this.microsoftService.hasValidTokens(userId),
      ]);

      res.json({
        userId,
        connections: {
          google: googleConnected,
          microsoft: microsoftConnected,
        },
      });

      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to get connection status', error as Error, { userId });
      res.status(500).json({ error: 'Failed to get connection status' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async disconnectGoogle(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      await this.googleService.revokeTokens(userId);

      res.json({ success: true, message: 'Google Calendar disconnected' });

      logBusiness('google_disconnected', userId);
      logHttp('POST', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to disconnect Google', error as Error, { userId });
      res.status(500).json({ error: 'Failed to disconnect Google Calendar' });
      logHttp('POST', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async disconnectMicrosoft(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      await this.microsoftService.revokeTokens(userId);

      res.json({ success: true, message: 'OneDrive disconnected' });

      logBusiness('microsoft_disconnected', userId);
      logHttp('POST', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to disconnect Microsoft', error as Error, { userId });
      res.status(500).json({ error: 'Failed to disconnect OneDrive' });
      logHttp('POST', req.originalUrl, 500, Date.now() - startTime);
    }
  }
}