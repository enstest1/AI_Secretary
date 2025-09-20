import * as cron from 'node-cron';
import { singleton, container } from 'tsyringe';
import { LinkingService } from './linking.js';
import type { FeatherAgentService } from './agent.js';
import { WhatsAppService } from './whatsapp.js';
import { logBusiness, logError } from '../utils/logger.js';
import { CronJob } from 'cron';
import { SummaryService } from './summary.js';
import { LearningService } from './learning.js';
import { getDatabase } from '../utils/database.js';
import { logger } from '../utils/logger.js';

@singleton()
export class SchedulerService {
  private isStarted = false;
  private scheduledTasks: Map<string, cron.ScheduledTask> = new Map();
  private summaryService: SummaryService;
  private learningService: LearningService;
  private jobs: Map<string, CronJob> = new Map();

  constructor(
    private linkingService: LinkingService,
    private whatsAppService: WhatsAppService
  ) {
    console.log('SchedulerService constructor called');
    this.summaryService = new SummaryService();
    this.learningService = new LearningService();
  }

  // Use a private getter to lazily resolve the agent service
  private get agentService(): FeatherAgentService {
    return container.resolve('FeatherAgentService');
  }

  start(): void {
    if (this.isStarted) {
      return;
    }

    this.scheduleGlobalTasks();
    this.isStarted = true;

    logBusiness('scheduler_started');
  }

  stop(): void {
    if (!this.isStarted) {
      return;
    }

    // Stop all scheduled tasks
    for (const [taskName, task] of this.scheduledTasks) {
      task.stop();
      logBusiness('scheduled_task_stopped', undefined, { taskName });
    }

    this.scheduledTasks.clear();
    this.isStarted = false;

    logBusiness('scheduler_stopped');
  }

  private scheduleGlobalTasks(): void {
    // Daily summary at 7:30 AM in each user's timezone
    const dailySummaryTask = cron.schedule(
      '30 7 * * *', // 7:30 AM
      async () => {
        await this.sendDailySummaries();
      },
      {
        scheduled: false,
        timezone: 'UTC', // We'll handle timezone conversion manually
      }
    );

    // Cleanup expired link codes every hour
    const cleanupTask = cron.schedule(
      '0 * * * *', // Every hour
      async () => {
        await this.cleanupExpiredCodes();
      },
      {
        scheduled: false,
      }
    );

    // Health check every 5 minutes (for monitoring)
    const healthCheckTask = cron.schedule(
      '*/5 * * * *', // Every 5 minutes
      async () => {
        await this.performHealthCheck();
      },
      {
        scheduled: false,
      }
    );

    // User cleanup (inactive users) daily at midnight
    const userCleanupTask = cron.schedule(
      '0 0 * * *', // Midnight
      async () => {
        await this.cleanupInactiveUsers();
      },
      {
        scheduled: false,
      }
    );

    // Start all tasks
    dailySummaryTask.start();
    cleanupTask.start();
    healthCheckTask.start();
    userCleanupTask.start();

    // Store references for management
    this.scheduledTasks.set('dailySummary', dailySummaryTask);
    this.scheduledTasks.set('cleanup', cleanupTask);
    this.scheduledTasks.set('healthCheck', healthCheckTask);
    this.scheduledTasks.set('userCleanup', userCleanupTask);

    logBusiness('global_tasks_scheduled', undefined, {
      taskCount: this.scheduledTasks.size,
    });
  }

  private async sendDailySummaries(): Promise<void> {
    try {
      const users = await this.linkingService.getRecentUsers(1000); // Get up to 1000 recent users
      let sentCount = 0;
      let errorCount = 0;

      for (const user of users) {
        try {
          // Check if it's 7:30 AM in the user's timezone
          if (!this.isTimeForSummary(user.timezone)) {
            continue;
          }

          // Generate daily summary
          const summary = await this.agentService.generateDailySummary(user.id);

          // Send via WhatsApp
          await this.whatsAppService.sendText(user.waId, summary);

          sentCount++;

          logBusiness('daily_summary_sent', user.id, {
            waId: user.waId,
            timezone: user.timezone,
          });

          // Add delay to avoid rate limiting
          await this.delay(1000); // 1 second delay between messages
        } catch (error) {
          errorCount++;
          logError('Failed to send daily summary', error as Error, {
            userId: user.id,
            waId: user.waId,
          });
        }
      }

      logBusiness('daily_summaries_completed', undefined, {
        totalUsers: users.length,
        sentCount,
        errorCount,
      });
    } catch (error) {
      logError('Failed to send daily summaries', error as Error);
    }
  }

  private isTimeForSummary(timezone: string): boolean {
    try {
      const now = new Date();
      const userTime = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
      
      // Check if it's between 7:30 and 7:35 AM in user's timezone
      const hour = userTime.getHours();
      const minute = userTime.getMinutes();
      
      return hour === 7 && minute >= 30 && minute < 35;
    } catch (error) {
      logError('Failed to check time for summary', error as Error, { timezone });
      return false;
    }
  }

  private async cleanupExpiredCodes(): Promise<void> {
    try {
      const deletedCount = await this.linkingService.cleanupExpiredCodes();

      if (deletedCount > 0) {
        logBusiness('expired_codes_cleanup_completed', undefined, {
          deletedCount,
        });
      }
    } catch (error) {
      logError('Failed to cleanup expired codes', error as Error);
    }
  }

  private async performHealthCheck(): Promise<void> {
    try {
      // Check database connectivity
      const userCount = await this.linkingService.getTotalUserCount();
      
      // Check if scheduler is still running
      const isRunning = this.isStarted && this.scheduledTasks.size > 0;

      logBusiness('health_check_completed', undefined, {
        userCount,
        isRunning,
        taskCount: this.scheduledTasks.size,
      });
    } catch (error) {
      logError('Health check failed', error as Error);
    }
  }

  private async cleanupInactiveUsers(): Promise<void> {
    try {
      // This is a placeholder for user cleanup logic
      // In a real implementation, you might want to:
      // 1. Find users who haven't sent messages in X days
      // 2. Send a warning message
      // 3. After Y more days, archive or delete their data (with consent)
      
      logBusiness('inactive_user_cleanup_completed', undefined, {
        // Add relevant metrics here
      });
    } catch (error) {
      logError('Failed to cleanup inactive users', error as Error);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Public methods for manual task management

  async sendManualSummary(userId: string): Promise<boolean> {
    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const summary = await this.agentService.generateDailySummary(userId);
      await this.whatsAppService.sendText(user.wa_id, summary);

      logBusiness('manual_summary_sent', userId, {
        waId: user.wa_id,
      });

      return true;
    } catch (error) {
      logError('Failed to send manual summary', error as Error, { userId });
      return false;
    }
  }

  async scheduleCustomReminder(
    userId: string,
    message: string,
    scheduleTime: Date
  ): Promise<string> {
    try {
      const user = await this.linkingService.getUserById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const taskId = `reminder_${userId}_${Date.now()}`;
      const cronExpression = this.dateToCron(scheduleTime);

      const reminderTask = cron.schedule(
        cronExpression,
        async () => {
          try {
            await this.whatsAppService.sendText(user.wa_id, `🔔 Reminder: ${message}`);
            
            logBusiness('custom_reminder_sent', userId, {
              waId: user.wa_id,
              message: message.substring(0, 50),
            });

            // Remove the task after execution (one-time reminder)
            this.scheduledTasks.get(taskId)?.stop();
            this.scheduledTasks.delete(taskId);
          } catch (error) {
            logError('Failed to send custom reminder', error as Error, {
              userId,
              taskId,
            });
          }
        },
        {
          scheduled: false,
        }
      );

      reminderTask.start();
      this.scheduledTasks.set(taskId, reminderTask);

      logBusiness('custom_reminder_scheduled', userId, {
        taskId,
        scheduleTime,
        message: message.substring(0, 50),
      });

      return taskId;
    } catch (error) {
      logError('Failed to schedule custom reminder', error as Error, {
        userId,
        scheduleTime,
      });
      throw error;
    }
  }

  async cancelCustomReminder(taskId: string): Promise<boolean> {
    try {
      const task = this.scheduledTasks.get(taskId);
      if (!task) {
        return false;
      }

      task.stop();
      this.scheduledTasks.delete(taskId);

      logBusiness('custom_reminder_cancelled', undefined, { taskId });

      return true;
    } catch (error) {
      logError('Failed to cancel custom reminder', error as Error, { taskId });
      return false;
    }
  }

  private dateToCron(date: Date): string {
    // Convert a Date to cron expression
    // Format: minute hour day month dayOfWeek
    const minute = date.getMinutes();
    const hour = date.getHours();
    const day = date.getDate();
    const month = date.getMonth() + 1; // JavaScript months are 0-indexed

    return `${minute} ${hour} ${day} ${month} *`;
  }

  getScheduledTaskCount(): number {
    return this.scheduledTasks.size;
  }

  getScheduledTaskNames(): string[] {
    return Array.from(this.scheduledTasks.keys());
  }

  isTaskRunning(taskName: string): boolean {
    return this.scheduledTasks.has(taskName);
  }

  async getSchedulerStatus(): Promise<{
    isStarted: boolean;
    taskCount: number;
    tasks: Array<{ name: string; running: boolean }>;
  }> {
    const tasks = Array.from(this.scheduledTasks.entries()).map(([name]) => ({
      name,
      running: true, // If the task exists, consider it running
    }));

    return {
      isStarted: this.isStarted,
      taskCount: this.scheduledTasks.size,
      tasks,
    };
  }

  /**
   * Initialize all scheduled jobs
   */
  async initializeJobs(): Promise<void> {
    try {
      logBusiness('scheduler_initialized', 'system', { jobCount: this.jobs.size });

      // Daily summary job - runs at 9 AM every day
      const dailySummaryJob = new CronJob(
        '0 9 * * *', // 9:00 AM daily
        () => this.runDailySummaries(),
        null,
        false,
        'America/Vancouver'
      );

      // Weekly summary job - runs at 9 AM every Sunday
      const weeklySummaryJob = new CronJob(
        '0 9 * * 0', // 9:00 AM every Sunday
        () => this.runWeeklySummaries(),
        null,
        false,
        'America/Vancouver'
      );

      // Learning analysis job - runs at 2 AM every day
      const learningAnalysisJob = new CronJob(
        '0 2 * * *', // 2:00 AM daily
        () => this.runLearningAnalysis(),
        null,
        false,
        'America/Vancouver'
      );

      // Store jobs for management
      this.jobs.set('dailySummary', dailySummaryJob);
      this.jobs.set('weeklySummary', weeklySummaryJob);
      this.jobs.set('learningAnalysis', learningAnalysisJob);

      // Start all jobs
      dailySummaryJob.start();
      weeklySummaryJob.start();
      learningAnalysisJob.start();

      logBusiness('scheduler_initialized', 'system', { jobCount: this.jobs.size });
    } catch (error) {
      logError('Failed to initialize jobs', error as Error);
    }
  }

  /**
   * Run daily summaries for all users
   */
  private async runDailySummaries(): Promise<void> {
    try {
      logger.info('[SchedulerService] Starting daily summaries...');
      
      const db = getDatabase();
      const users = await db
        .selectFrom('learning_config')
        .select('user_id')
        .where('digest_frequency', '=', 'daily')
        .execute();

      let successCount = 0;
      let errorCount = 0;

      for (const user of users) {
        try {
          await this.summaryService.generateSummary({
            userId: user.user_id,
            type: 'daily',
            date: new Date()
          });
          successCount++;
        } catch (error) {
          logger.error('[SchedulerService] Failed to generate daily summary for user', { 
            userId: user.user_id, 
            error 
          });
          errorCount++;
        }
      }

      logger.info('[SchedulerService] Daily summaries completed', { 
        totalUsers: users.length, 
        successCount, 
        errorCount 
      });

      logBusiness('daily_summaries_completed', 'system', { 
        totalUsers: users.length, 
        successCount, 
        errorCount 
      });
    } catch (error) {
      logger.error('[SchedulerService] Failed to run daily summaries', { error });
    }
  }

  /**
   * Run weekly summaries for all users
   */
  private async runWeeklySummaries(): Promise<void> {
    try {
      logger.info('[SchedulerService] Starting weekly summaries...');
      
      const db = getDatabase();
      const users = await db
        .selectFrom('learning_config')
        .select('user_id')
        .where('digest_frequency', '=', 'weekly')
        .execute();

      let successCount = 0;
      let errorCount = 0;

      for (const user of users) {
        try {
          await this.summaryService.generateSummary({
            userId: user.user_id,
            type: 'weekly',
            date: new Date()
          });
          successCount++;
        } catch (error) {
          logger.error('[SchedulerService] Failed to generate weekly summary for user', { 
            userId: user.user_id, 
            error 
          });
          errorCount++;
        }
      }

      logger.info('[SchedulerService] Weekly summaries completed', { 
        totalUsers: users.length, 
        successCount, 
        errorCount 
      });

      logBusiness('weekly_summaries_completed', 'system', { 
        totalUsers: users.length, 
        successCount, 
        errorCount 
      });
    } catch (error) {
      logger.error('[SchedulerService] Failed to run weekly summaries', { error });
    }
  }

  /**
   * Run learning analysis for all users
   */
  private async runLearningAnalysis(): Promise<void> {
    try {
      logger.info('[SchedulerService] Starting learning analysis...');
      
      const db = getDatabase();
      const users = await db
        .selectFrom('learning_config')
        .select('user_id')
        .where('learning_enabled', '=', true)
        .execute();

      let successCount = 0;
      let errorCount = 0;

      for (const user of users) {
        try {
          await this.learningService.analyzeFeedbackAndAdjustThresholds(user.user_id);
          successCount++;
        } catch (error) {
          logger.error('[SchedulerService] Failed to analyze feedback for user', { 
            userId: user.user_id, 
            error 
          });
          errorCount++;
        }
      }

      logger.info('[SchedulerService] Learning analysis completed', { 
        totalUsers: users.length, 
        successCount, 
        errorCount 
      });

      logBusiness('learning_analysis_completed', 'system', { 
        totalUsers: users.length, 
        successCount, 
        errorCount 
      });
    } catch (error) {
      logger.error('[SchedulerService] Failed to run learning analysis', { error });
    }
  }

  /**
   * Manually trigger a job
   */
  async triggerJob(jobName: string): Promise<void> {
    const job = this.jobs.get(jobName);
    if (job) {
      job.fireOnTick();
    } else {
      logError('Job not found', new Error(`Job not found: ${jobName}`));
    }
  }

  /**
   * Stop all jobs
   */
  stopAllJobs(): void {
    for (const [name, job] of this.jobs) {
      job.stop();
    }
  }

  /**
   * Get job status
   */
  getJobStatus(): Record<string, boolean> {
    const status: Record<string, boolean> = {};
    for (const [name, job] of this.jobs) {
      status[name] = (job as any).running;
    }
    return status;
  }
}