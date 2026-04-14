import { logger } from '../utils/logger';

export interface MinimaxRequest {
  model: string;
  messages: { role: string; content: string }[];
  temperature?: number;
  tokens_to_generate?: number;
}

export class MinimaxService {
  private static API_KEY = process.env.MINIMAX_API_KEY;
  private static GROUP_ID = process.env.MINIMAX_GROUP_ID;
  private static BASE_URL = 'https://api.minimax.chat/v1/text/chatcompletion_v2';

  /**
   * Universal completion method for MiniMax (abab6.5-chat series)
   */
  public static async executeCompletion(payload: MinimaxRequest) {
    if (!this.API_KEY || !this.GROUP_ID) {
      throw new Error('MiniMax credentials missing from environment.');
    }

    logger.info(`Invoking MiniMax Model: ${payload.model}`, { groupId: this.GROUP_ID });

    try {
      const response = await fetch(`${this.BASE_URL}?GroupId=${this.GROUP_ID}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.API_KEY}`,
        },
        body: JSON.stringify({
          model: payload.model,
          messages: payload.messages,
          temperature: payload.temperature || 0.1,
          tokens_to_generate: payload.tokens_to_generate || 1024,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`MiniMax API Error (${response.status}): ${errorBody}`);
      }

      const data = await response.json();

      // Extract the content from the typical MiniMax response structure
      const choice = data.choices?.[0];
      if (!choice || !choice.message) {
        throw new Error('MiniMax returned an empty choice set.');
      }

      logger.info('MiniMax execution successful.');
      return choice.message.content;

    } catch (error: any) {
      logger.error('MiniMax Completion Failed', { error: error.message });
      throw error;
    }
  }
}
