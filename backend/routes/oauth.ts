import express from 'express';
import { container } from 'tsyringe';
import { GoogleCalendarService } from '../services/google.js';
import { MicrosoftGraphService } from '../services/microsoft.js';
import { LinkingService } from '../services/linking.js';
import { logBusiness, logError } from '../utils/logger.js';

const router = express.Router();

// LAZY GETTERS: Define functions to resolve services on demand.
const getGoogleService = () => container.resolve(GoogleCalendarService);
const getMicrosoftService = () => container.resolve(MicrosoftGraphService);
const getLinkingService = () => container.resolve(LinkingService);

/**
 * Generate Google OAuth URL
 * @route GET /api/oauth/google/auth
 * @param {string} userId - User ID to associate with the OAuth flow
 */
router.get('/google/auth', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const googleService = getGoogleService();
    const { userId } = req.query;
    
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ 
        error: 'userId is required as a query parameter' 
      });
    }

    // Verify user exists
    const user = await linkingService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }

    const authUrl = googleService.generateAuthUrl(userId);
    
    logBusiness('google_oauth_url_generated', userId);
    
    res.json({ 
      authUrl,
      userId 
    });
  } catch (error) {
    logError('Failed to generate Google OAuth URL', error as Error, {
      userId: req.query.userId,
    });
    res.status(500).json({ 
      error: 'Failed to generate OAuth URL' 
    });
  }
});

/**
 * Handle Google OAuth callback
 * @route GET /api/oauth/google/callback
 * @param {string} code - Authorization code from Google
 * @param {string} state - User ID passed as state
 */
router.get('/google/callback', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const googleService = getGoogleService();
    const { code, state: userId } = req.query;
    
    if (!code || !userId || typeof code !== 'string' || typeof userId !== 'string') {
      return res.status(400).json({ 
        error: 'code and state (userId) are required' 
      });
    }

    // Verify user exists
    const user = await linkingService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }

    await googleService.exchangeCodeForTokens(code, userId);
    
    logBusiness('google_oauth_callback_success', userId);
    
    // Redirect to success page or return success response
    res.json({ 
      success: true,
      message: 'Google Calendar connected successfully',
      userId 
    });
  } catch (error) {
    logError('Failed to handle Google OAuth callback', error as Error, {
      userId: req.query.state,
      code: req.query.code ? (req.query.code as string).substring(0, 10) + '...' : undefined,
    });
    res.status(500).json({ 
      error: 'Failed to complete OAuth flow' 
    });
  }
});

/**
 * Generate Microsoft OAuth URL
 * @route GET /api/oauth/microsoft/auth
 * @param {string} userId - User ID to associate with the OAuth flow
 */
router.get('/microsoft/auth', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const microsoftService = getMicrosoftService();
    const { userId } = req.query;
    
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ 
        error: 'userId is required as a query parameter' 
      });
    }

    // Verify user exists
    const user = await linkingService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }

    const authUrl = microsoftService.generateAuthUrl(userId);
    
    logBusiness('microsoft_oauth_url_generated', userId);
    
    res.json({ 
      authUrl,
      userId 
    });
  } catch (error) {
    logError('Failed to generate Microsoft OAuth URL', error as Error, {
      userId: req.query.userId,
    });
    res.status(500).json({ 
      error: 'Failed to generate OAuth URL' 
    });
  }
});

/**
 * Handle Microsoft OAuth callback
 * @route GET /api/oauth/microsoft/callback
 * @param {string} code - Authorization code from Microsoft
 * @param {string} state - User ID passed as state
 */
router.get('/microsoft/callback', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const microsoftService = getMicrosoftService();
    const { code, state: userId } = req.query;
    
    if (!code || !userId || typeof code !== 'string' || typeof userId !== 'string') {
      return res.status(400).json({ 
        error: 'code and state (userId) are required' 
      });
    }

    // Verify user exists
    const user = await linkingService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }

    await microsoftService.exchangeCodeForTokens(code, userId);
    
    logBusiness('microsoft_oauth_callback_success', userId);
    
    // Redirect to success page or return success response
    res.json({ 
      success: true,
      message: 'Microsoft OneDrive connected successfully',
      userId 
    });
  } catch (error) {
    logError('Failed to handle Microsoft OAuth callback', error as Error, {
      userId: req.query.state,
      code: req.query.code ? (req.query.code as string).substring(0, 10) + '...' : undefined,
    });
    res.status(500).json({ 
      error: 'Failed to complete OAuth flow' 
    });
  }
});

/**
 * Check OAuth connection status for a user
 * @route GET /api/oauth/status/:userId
 */
router.get('/status/:userId', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const { userId } = req.params;
    
    // Verify user exists
    const user = await linkingService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }

    const googleService = getGoogleService();
    const microsoftService = getMicrosoftService();
    const [googleConnected, microsoftConnected] = await Promise.all([
      googleService.hasValidTokens(userId),
      microsoftService.hasValidTokens(userId)
    ]);
    
    res.json({
      userId,
      googleConnected,
      microsoftConnected
    });
  } catch (error) {
    logError('Failed to check OAuth status', error as Error, {
      userId: req.params.userId,
    });
    res.status(500).json({ 
      error: 'Failed to check OAuth status' 
    });
  }
});

/**
 * Revoke OAuth connections for a user
 * @route DELETE /api/oauth/revoke/:userId
 * @param {string} provider - OAuth provider ('google' or 'microsoft')
 */
router.delete('/revoke/:userId', async (req, res) => {
  try {
    const linkingService = getLinkingService();
    const { userId } = req.params;
    const { provider } = req.query;
    
    if (!provider || typeof provider !== 'string' || !['google', 'microsoft'].includes(provider)) {
      return res.status(400).json({ 
        error: 'provider must be "google" or "microsoft"' 
      });
    }

    // Verify user exists
    const user = await linkingService.getUserById(userId);
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }

    const googleService = getGoogleService();
    const microsoftService = getMicrosoftService();
    if (provider === 'google') {
      await googleService.revokeTokens(userId);
    } else if (provider === 'microsoft') {
      await microsoftService.revokeTokens(userId);
    }
    
    logBusiness('oauth_tokens_revoked', userId, { provider });
    
    res.json({ 
      success: true,
      message: `${provider} connection revoked successfully`,
      userId 
    });
  } catch (error) {
    logError('Failed to revoke OAuth tokens', error as Error, {
      userId: req.params.userId,
      provider: req.query.provider,
    });
    res.status(500).json({ 
      error: 'Failed to revoke OAuth connection' 
    });
  }
});

export default router; 