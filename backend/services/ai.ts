console.log('AIService file loaded');
console.log('--- Entering ai.ts ---');
import { logger } from '../utils/logger.js';
import { singleton } from 'tsyringe';

export interface AICategorizationResult {
  category: string;
  confidence: number;
  tags: string[];
  reasoning: string;
}

export interface AISummaryResult {
  summary: string;
  keyPoints: string[];
  suggestedActions: string[];
}

@singleton()
export class AIService {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    console.log('AIService constructor called');
    this.apiKey = process.env.OPENROUTER_API_KEY || '';
    this.baseUrl = 'https://openrouter.ai/api/v1';
    if (!this.apiKey) {
      logger.warn('[AIService] No OpenRouter API key found. AI features will be disabled.');
    }
  }

  /**
   * Categorize a note using LLM and return confidence score
   */
  async categorizeNote(text: string, userId?: string): Promise<AICategorizationResult> {
    if (!this.apiKey) {
      // Fallback to basic categorization
      return this.fallbackCategorization(text);
    }

    try {
      const prompt = `Analyze this note and categorize it. Return a JSON response with:
- category: A single category (work, personal, health, finance, shopping, travel, home, study, entertainment, other)
- confidence: A number between 0 and 1 indicating your confidence
- tags: An array of relevant tags (max 5)
- reasoning: Brief explanation of your categorization

Note: "${text}"

Respond only with valid JSON.`;

      const response = await this.callLLM(prompt, 'categorization');
      
      try {
        // Clean the response by removing code block markers
        const cleanedResponse = this.cleanLLMResponse(response);
        const result = JSON.parse(cleanedResponse);
        return {
          category: result.category || 'other',
          confidence: Math.max(0, Math.min(1, result.confidence || 0.5)),
          tags: Array.isArray(result.tags) ? result.tags.slice(0, 5) : [],
          reasoning: result.reasoning || ''
        };
      } catch (parseError) {
        logger.error('[AIService] Failed to parse LLM response', { response, error: parseError });
        return this.fallbackCategorization(text);
      }
    } catch (error) {
      logger.error('[AIService] LLM categorization failed', { error, text });
      return this.fallbackCategorization(text);
    }
  }

  /**
   * Generate a daily/weekly summary of notes
   */
  async generateSummary(notes: Array<{ text: string; category: string; priority: string; status: string }>): Promise<AISummaryResult> {
    if (!this.apiKey) {
      return this.fallbackSummary(notes);
    }

    try {
      const notesText = notes.map(n => `- ${n.text} (${n.category}, ${n.priority}, ${n.status})`).join('\n');
      
      const prompt = `Generate a summary of these notes. Return a JSON response with:
- summary: A concise summary paragraph
- keyPoints: Array of 3-5 key points
- suggestedActions: Array of 2-3 suggested next actions

Notes:
${notesText}

Respond only with valid JSON.`;

      const response = await this.callLLM(prompt, 'summary');
      
      try {
        // Clean the response by removing code block markers
        const cleanedResponse = this.cleanLLMResponse(response);
        const result = JSON.parse(cleanedResponse);
        return {
          summary: result.summary || 'No summary available',
          keyPoints: Array.isArray(result.keyPoints) ? result.keyPoints : [],
          suggestedActions: Array.isArray(result.suggestedActions) ? result.suggestedActions : []
        };
      } catch (parseError) {
        logger.error('[AIService] Failed to parse summary response', { response, error: parseError });
        return this.fallbackSummary(notes);
      }
    } catch (error) {
      logger.error('[AIService] Summary generation failed', { error });
      return this.fallbackSummary(notes);
    }
  }

  /**
   * Make a call to the LLM API
   */
  private async callLLM(prompt: string, operation: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://secretary-ai.com',
        'X-Title': 'Secretary AI'
      },
      body: JSON.stringify({
        model: 'openrouter/auto',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful AI assistant that categorizes notes and generates summaries. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 500
      })
    });

    if (!response.ok) {
      throw new Error(`LLM API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('No content in LLM response');
    }

    logger.info('[AIService] LLM call successful', { operation, model: data.model, usage: data.usage });
    return content;
  }

  /**
   * Clean LLM response by removing code block markers and extracting JSON
   */
  private cleanLLMResponse(response: string): string {
    // Remove markdown code block markers (```json, ```, etc.)
    let cleaned = response.replace(/```(?:json)?\s*\n?/g, '').replace(/```\s*$/g, '');
    
    // Trim whitespace
    cleaned = cleaned.trim();
    
    // If the response starts with { and ends with }, it's likely valid JSON
    if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
      return cleaned;
    }
    
    // Try to extract JSON from the response if it's embedded in other text
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return jsonMatch[0];
    }
    
    // If no JSON found, return the original response (will likely fail parsing)
    return cleaned;
  }

  /**
   * Fallback categorization when LLM is not available
   */
  private fallbackCategorization(text: string): AICategorizationResult {
    const lowerText = text.toLowerCase();
    
    // Simple keyword-based categorization
    let category = 'other';
    let confidence = 0.3;
    const tags: string[] = [];

    if (lowerText.includes('work') || lowerText.includes('meeting') || lowerText.includes('project')) {
      category = 'work';
      confidence = 0.6;
      tags.push('work', 'professional');
    } else if (lowerText.includes('buy') || lowerText.includes('purchase') || lowerText.includes('shopping')) {
      category = 'shopping';
      confidence = 0.7;
      tags.push('shopping', 'purchase');
    } else if (lowerText.includes('call') || lowerText.includes('phone') || lowerText.includes('contact')) {
      category = 'personal';
      confidence = 0.5;
      tags.push('communication', 'contact');
    } else if (lowerText.includes('health') || lowerText.includes('doctor') || lowerText.includes('medical')) {
      category = 'health';
      confidence = 0.8;
      tags.push('health', 'medical');
    }

    return {
      category,
      confidence,
      tags,
      reasoning: 'Fallback categorization based on keywords'
    };
  }

  /**
   * Fallback summary when LLM is not available
   */
  private fallbackSummary(notes: Array<{ text: string; category: string; priority: string; status: string }>): AISummaryResult {
    const activeNotes = notes.filter(n => n.status === 'active');
    const completedNotes = notes.filter(n => n.status === 'completed');
    
    return {
      summary: `You have ${activeNotes.length} active tasks and completed ${completedNotes.length} tasks.`,
      keyPoints: [
        `${activeNotes.length} active tasks remaining`,
        `${completedNotes.length} tasks completed`,
        'Review your priorities for the day'
      ],
      suggestedActions: [
        'Review high-priority tasks',
        'Plan your next actions',
        'Update task statuses'
      ]
    };
  }
} 