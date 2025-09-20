import { singleton } from 'tsyringe';
import { logError } from '../utils/logger.js';

interface TrainingData {
  userId: string;
  action: string;
  data: any;
  timestamp: Date;
  context?: Record<string, any>;
}

interface ErrorLog {
  userId?: string;
  error: Error;
  context: Record<string, any>;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high';
}

@singleton()
export class OpenPipeService {
  private apiKey: string;
  private apiUrl: string;

  constructor() {
    console.log('OpenPipeService constructor called');
    this.apiKey = process.env.OPENPIPE_API_KEY || '';
    this.apiUrl = process.env.OPENPIPE_API_URL || 'https://api.openpipe.ai/v1';
    
    if (!this.apiKey) {
      logError('OpenPipe API key not found in environment variables.', new Error('OpenPipe API key missing'), {});
    }
  }

  /**
   * Captures training data for analysis and model improvement
   * @param data The training data to capture
   */
  async captureTrainingData(data: TrainingData): Promise<void> {
    try {
      // Map your data to OpenPipe's expected structure
      const payload = {
        input: data.data?.input || data.action,
        output: data.data?.output || '',
        metadata: {
          userId: data.userId,
          action: data.action,
          context: data.context,
          timestamp: data.timestamp.toISOString(),
          ...data.data
        }
      };
      const response = await fetch(`${this.apiUrl}/logs`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`OpenPipe API error: ${response.status} ${response.statusText}`);
      }

      // Log successful capture
      console.log('Successfully captured training data:', {
        userId: data.userId,
        action: data.action,
        timestamp: data.timestamp,
      });
    } catch (error) {
      logError('Failed to capture training data', error as Error, {
        userId: data.userId,
        action: data.action,
        context: data.context,
      });
    }
  }

  /**
   * Logs errors with context for debugging and analysis
   * @param error The error to log
   * @param context Additional context about the error
   */
  async logError(error: Error, context: Record<string, any>): Promise<void> {
    try {
      const errorLog: ErrorLog = {
        userId: context.userId,
        error,
        context,
        timestamp: new Date(),
        severity: this.determineErrorSeverity(error, context),
      };

      const response = await fetch(`${this.apiUrl}/errors`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...errorLog,
          error: {
            message: error.message,
            stack: error.stack,
            name: error.name,
          },
          timestamp: errorLog.timestamp.toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenPipe API error: ${response.status} ${response.statusText}`);
      }

      // Log successful error logging
      console.log('Successfully logged error:', {
        userId: context.userId,
        severity: errorLog.severity,
        timestamp: errorLog.timestamp,
      });
    } catch (err) {
      logError('Failed to log error to OpenPipe', err as Error, context);
    }
  }

  /**
   * Determines the severity of an error based on its type and context
   * @param error The error to analyze
   * @param context Additional context about the error
   * @returns The determined severity level
   */
  private determineErrorSeverity(error: Error, context: Record<string, any>): 'low' | 'medium' | 'high' {
    // Check for critical errors
    if (
      error.message.includes('API key') ||
      error.message.includes('authentication') ||
      error.message.includes('permission denied')
    ) {
      return 'high';
    }

    // Check for OAuth-related errors
    if (
      error.message.includes('OAuth') ||
      error.message.includes('token') ||
      error.message.includes('authorization')
    ) {
      return 'medium';
    }

    // Check context for severity indicators
    if (context.isCritical || context.affectsUserData) {
      return 'high';
    }

    // Default to low severity
    return 'low';
  }
} 