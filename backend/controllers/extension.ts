import { Request, Response } from 'express';
import { container } from 'tsyringe';
import { LinkingService } from '../services/linking.js';
import { SchedulerService } from '../services/scheduler.js';
import { logBusiness, logError, logHttp } from '../utils/logger.js';

export class ExtensionController {
  // LAZY GETTERS: Resolve services only when they are first accessed.
  private get linkingService(): LinkingService {
    return container.resolve(LinkingService);
  }
  private get schedulerService(): SchedulerService {
    return container.resolve(SchedulerService);
  }

  async generateLinkCode(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
      const { code, tempUserId } = await this.linkingService.generateLinkCode();

      res.json({
        linkCode: code,
        tempUserId,
        expiresIn: 600, // 10 minutes in seconds
      });

      logBusiness('link_code_generated_via_extension', undefined, {
        tempUserId,
        code,
      });

      logHttp('POST', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to generate link code', error as Error);
      res.status(500).json({ error: 'Failed to generate link code' });
      logHttp('POST', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async validateLinkCode(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { linkCode } = req.params;

    try {
      const validation = await this.linkingService.validateLinkCode(linkCode);

      res.json({
        valid: validation.valid,
        tempUserId: validation.tempUserId,
      });

      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to validate link code', error as Error, { linkCode });
      res.status(500).json({ error: 'Failed to validate link code' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async getUserStatus(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { waId } = req.params;

    try {
      const user = await this.linkingService.getUserByWhatsAppId(waId);

      if (!user) {
        res.json({
          linked: false,
          user: null,
        });
        return;
      }

      const stats = await this.linkingService.getUserStats(user.id);

      res.json({
        linked: true,
        user: {
          id: user.id,
          waId: user.wa_id,
          timezone: user.timezone,
          linkedSince: user.created_at,
          stats,
        },
      });

      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to get user status', error as Error, { waId });
      res.status(500).json({ error: 'Failed to get user status' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async updateUserSettings(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;
    const { timezone } = req.body;

    try {
      if (!timezone) {
        res.status(400).json({ error: 'Timezone is required' });
        return;
      }

      const updatedUser = await this.linkingService.updateUserSettings(userId, {
        timezone,
      });

      if (!updatedUser) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({
        success: true,
        user: {
          id: updatedUser.id,
          waId: updatedUser.wa_id,
          timezone: updatedUser.timezone,
        },
      });

      logBusiness('user_settings_updated_via_extension', userId, {
        timezone,
      });

      logHttp('PUT', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to update user settings', error as Error, {
        userId,
        timezone,
      });
      res.status(500).json({ error: 'Failed to update user settings' });
      logHttp('PUT', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async sendManualSummary(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      const success = await this.schedulerService.sendManualSummary(userId);

      if (!success) {
        res.status(404).json({ error: 'User not found or failed to send summary' });
        return;
      }

      res.json({
        success: true,
        message: 'Daily summary sent successfully',
      });

      logBusiness('manual_summary_sent_via_extension', userId);
      logHttp('POST', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to send manual summary', error as Error, { userId });
      res.status(500).json({ error: 'Failed to send summary' });
      logHttp('POST', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async unlinkUser(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const { userId } = req.params;

    try {
      const success = await this.linkingService.unlinkUser(userId);

      if (!success) {
        res.status(404).json({ error: 'User not found or failed to unlink' });
        return;
      }

      res.json({
        success: true,
        message: 'User account unlinked successfully',
      });

      logBusiness('user_unlinked_via_extension', userId);
      logHttp('DELETE', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to unlink user', error as Error, { userId });
      res.status(500).json({ error: 'Failed to unlink user' });
      logHttp('DELETE', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async getSystemStats(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
      const [totalUsers, recentUsers, schedulerStatus] = await Promise.all([
        this.linkingService.getTotalUserCount(),
        this.linkingService.getRecentUsers(5),
        this.schedulerService.getSchedulerStatus(),
      ]);

      res.json({
        system: {
          totalUsers,
          recentUsers: recentUsers.length,
          scheduler: schedulerStatus,
        },
        recentUsers: recentUsers.map(user => ({
          id: user.id,
          waId: user.waId.substring(0, 8) + '***', // Partial masking for privacy
          createdAt: user.createdAt,
          timezone: user.timezone,
        })),
      });

      logHttp('GET', req.originalUrl, 200, Date.now() - startTime);
    } catch (error) {
      logError('Failed to get system stats', error as Error);
      res.status(500).json({ error: 'Failed to get system statistics' });
      logHttp('GET', req.originalUrl, 500, Date.now() - startTime);
    }
  }

  async healthCheck(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
      // Perform basic health checks
      const userCount = await this.linkingService.getTotalUserCount();
      const schedulerStatus = await this.schedulerService.getSchedulerStatus();

      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        services: {
          database: userCount >= 0 ? 'healthy' : 'unhealthy',
          scheduler: schedulerStatus.isStarted ? 'healthy' : 'unhealthy',
        },
        metrics: {
          totalUsers: userCount,
          scheduledTasks: schedulerStatus.taskCount,
        },
      };

      const overallHealthy = Object.values(health.services).every(
        status => status === 'healthy'
      );

      res.status(overallHealthy ? 200 : 503).json(health);

      logHttp('GET', req.originalUrl, overallHealthy ? 200 : 503, Date.now() - startTime);
    } catch (error) {
      logError('Health check failed', error as Error);
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed',
      });
      logHttp('GET', req.originalUrl, 503, Date.now() - startTime);
    }
  }
}