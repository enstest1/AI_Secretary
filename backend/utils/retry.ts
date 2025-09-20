import { logExternal, logError } from './logger.js';

export interface RetryOptions {
  maxAttempts?: number;
  baseDelay?: number;
  maxDelay?: number;
  exponentialBackoff?: boolean;
  jitter?: boolean;
}

export class RetryableError extends Error {
  constructor(message: string, public isTransient = true) {
    super(message);
    this.name = 'RetryableError';
  }
}

export class NonRetryableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonRetryableError';
  }
}

function isTransientError(error: Error): boolean {
  if (error instanceof RetryableError) {
    return error.isTransient;
  }
  
  if (error instanceof NonRetryableError) {
    return false;
  }

  // Common transient HTTP status codes
  if ('status' in error) {
    const status = (error as any).status;
    return status >= 500 || status === 429 || status === 408;
  }

  // Network errors
  if (error.message.includes('ENOTFOUND') ||
      error.message.includes('ECONNRESET') ||
      error.message.includes('ECONNREFUSED') ||
      error.message.includes('ETIMEDOUT')) {
    return true;
  }

  return false;
}

function calculateDelay(attempt: number, options: RetryOptions): number {
  const {
    baseDelay = 500,
    maxDelay = 10000,
    exponentialBackoff = true,
    jitter = true
  } = options;

  let delay = exponentialBackoff 
    ? baseDelay * Math.pow(2, attempt - 1)
    : baseDelay;

  delay = Math.min(delay, maxDelay);

  if (jitter) {
    delay *= 0.5 + Math.random() * 0.5;
  }

  return Math.floor(delay);
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
  context?: { provider?: string; operation?: string }
): Promise<T> {
  const { maxAttempts = 3 } = options;
  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const startTime = Date.now();
    
    try {
      const result = await fn();
      
      if (context) {
        logExternal(
          context.provider || 'unknown',
          context.operation || 'unknown',
          Date.now() - startTime,
          200
        );
      }
      
      return result;
    } catch (error) {
      lastError = error as Error;
      const duration = Date.now() - startTime;

      if (context) {
        const status = (typeof error === 'object' && error !== null && 'status' in error) ? (error as any).status : undefined;
        logExternal(
          context.provider || 'unknown',
          context.operation || 'unknown',
          duration,
          status
        );
      }

      if (attempt === maxAttempts || !isTransientError(lastError)) {
        logError(
          `Failed after ${attempt} attempts`,
          lastError,
          { ...context, attempt, maxAttempts }
        );
        throw lastError;
      }

      const delay = calculateDelay(attempt, options);
      
      logError(
        `Attempt ${attempt} failed, retrying in ${delay}ms`,
        lastError,
        { ...context, attempt, delay }
      );

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

// Specialized retry functions for different external services
export const retryWhatsApp = async <T>(fn: () => Promise<T>): Promise<T> => {
  return withRetry(fn, {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 5000,
  }, { provider: 'whatsapp' });
};

export const retryGoogle = async <T>(fn: () => Promise<T>): Promise<T> => {
  return withRetry(fn, {
    maxAttempts: 3,
    baseDelay: 500,
    maxDelay: 3000,
  }, { provider: 'google' });
};

export const retryMicrosoft = async <T>(fn: () => Promise<T>): Promise<T> => {
  return withRetry(fn, {
    maxAttempts: 3,
    baseDelay: 500,
    maxDelay: 3000,
  }, { provider: 'microsoft' });
};

export const retryOpenRouter = async <T>(fn: () => Promise<T>): Promise<T> => {
  return withRetry(fn, {
    maxAttempts: 2,
    baseDelay: 1000,
    maxDelay: 5000,
  }, { provider: 'openrouter' });
};

export const retryMemory = async <T>(fn: () => Promise<T>): Promise<T> => {
  return withRetry(fn, {
    maxAttempts: 3,
    baseDelay: 500,
    maxDelay: 2000,
  }, { provider: 'memory' });
};