/**
 * Centralized AI provider configuration.
 *
 * Controlled entirely via environment variables:
 *   AI_TYPE          = CLAUDE | GEMINI | GPT | DEEPSEEK | MINIMAX   (which provider to use)
 *   ANTHROPIC_API_KEY                          (required when AI_TYPE=CLAUDE)
 *   GEMINI_API_KEY                             (required when AI_TYPE=GEMINI)
 *   OPENAI_API_KEY                             (required when AI_TYPE=GPT)
 *   DEEP_SEEK_API_KEY                          (required when AI_TYPE=DEEPSEEK)
 *   MINIMAX_API_KEY                            (required when AI_TYPE=MINIMAX)
 *   MINIMAX_MODEL_NAME                         (required when AI_TYPE=MINIMAX)
 *
 * Consumers import { aiProvider } and access .modelName / .apiKey / .type.
 * Stagehand-format model names (provider/model) are used throughout.
 */

export type AIProviderType = 'CLAUDE' | 'GEMINI' | 'GPT' | 'DEEPSEEK' | 'MINIMAX';

export interface AIProviderConfig {
  type: AIProviderType;
  modelName: string;
  apiKey: string;
}

interface ProviderDescriptor {
  modelName: string;
  envKey: string;
}

const PROVIDER_REGISTRY: Record<AIProviderType, ProviderDescriptor> = {
  CLAUDE: {
    modelName: 'anthropic/claude-sonnet-4-6',
    envKey: 'ANTHROPIC_API_KEY',
  },
  GEMINI: {
    modelName: 'google/gemini-3-flash-preview',
    envKey: 'GEMINI_API_KEY',
  },
  GPT: {
    modelName: 'openai/gpt-5',
    envKey: 'OPENAI_API_KEY',
  },
  DEEPSEEK: {
    modelName: 'deepseek/deepseek-reasoner',
    envKey: 'DEEP_SEEK_API_KEY',
  },
  MINIMAX: {
    modelName: 'minimax/MiniMax-M2.7',
    envKey: 'MINIMAX_API_KEY',
  },
};

function resolveProvider(): AIProviderConfig {
  const raw = (process.env.AI_TYPE ?? 'CLAUDE').toUpperCase();
  const type = raw as AIProviderType;

  const descriptor = PROVIDER_REGISTRY[type];
  if (!descriptor) {
    const valid = Object.keys(PROVIDER_REGISTRY).join(' | ');
    throw new Error(
      `[AIProvider] Unknown AI_TYPE "${raw}". Valid values: ${valid}`,
    );
  }

  const apiKey = process.env[descriptor.envKey];
  if (!apiKey) {
    throw new Error(
      `[AIProvider] ${descriptor.envKey} is required when AI_TYPE="${type}" but is not set.`,
    );
  }

  return { type, modelName: descriptor.modelName, apiKey };
}

/**
 * Resolved at startup — fails fast if AI_TYPE or its corresponding API key is missing.
 */
export const aiProvider: AIProviderConfig = resolveProvider();
