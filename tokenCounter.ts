// Token Counter Utility
// Provides accurate token counting using tokenizers and fallback heuristics

import { encode } from 'gpt-tokenizer';

export type ModelType = 'gpt' | 'llama' | 'mistral' | 'qwen' | 'gemini' | 'unknown';

/**
 * Detect model type from model name string
 */
export function detectModelType(modelName: string | undefined): ModelType {
  if (!modelName) return 'unknown';

  const lower = modelName.toLowerCase();

  if (lower.includes('gpt') || lower.includes('chatgpt') || lower.includes('openai')) {
    return 'gpt';
  }
  if (lower.includes('llama')) {
    return 'llama';
  }
  if (lower.includes('mistral')) {
    return 'mistral';
  }
  if (lower.includes('qwen')) {
    return 'qwen';
  }
  if (lower.includes('gemini')) {
    return 'gemini';
  }

  return 'unknown';
}

/**
 * Count tokens in text using appropriate tokenizer or heuristic
 */
export function countTokens(text: string, modelType: ModelType = 'unknown'): number {
  if (!text) return 0;

  // For GPT models, use actual tokenizer
  if (modelType === 'gpt') {
    try {
      return encode(text).length;
    } catch (error) {
      console.warn('[TokenCounter] GPT tokenizer failed, falling back to heuristic:', error);
    }
  }

  // For other models, use enhanced heuristics
  return estimateTokensHeuristic(text, modelType);
}

/**
 * Enhanced heuristic token estimation for non-GPT models
 * Based on empirical data from various model tokenizers
 */
function estimateTokensHeuristic(text: string, modelType: ModelType): number {
  const words = text.trim().split(/\s+/).length;

  // Different models have different tokenization patterns
  switch (modelType) {
    case 'llama':
      // Llama tends to use slightly more tokens than GPT
      // Average: ~1.35 tokens per word
      return Math.ceil(words * 1.35);

    case 'mistral':
      // Mistral is similar to Llama
      // Average: ~1.33 tokens per word
      return Math.ceil(words * 1.33);

    case 'qwen':
      // Qwen can be more efficient with multilingual text
      // Average: ~1.3 tokens per word
      return Math.ceil(words * 1.3);

    case 'gemini':
      // Gemini tokenization is similar to GPT
      // Average: ~1.3 tokens per word
      return Math.ceil(words * 1.3);

    case 'gpt':
    case 'unknown':
    default:
      // Conservative estimate for unknown models
      // Average: ~1.3 tokens per word
      return Math.ceil(words * 1.3);
  }
}

/**
 * Estimate tokens for images
 * Most vision models use fixed token counts per image
 */
export function countImageTokens(imageCount: number = 1, modelType: ModelType = 'unknown'): number {
  switch (modelType) {
    case 'gemini':
      // Gemini uses ~258 tokens per image
      return imageCount * 258;

    case 'gpt':
      // GPT-4 Vision uses variable tokens based on detail level
      // Standard detail: ~85 tokens per image
      // High detail: ~170 tokens per 512px tile
      // We'll use a conservative estimate
      return imageCount * 255;

    default:
      // Conservative default for unknown vision models
      return imageCount * 300;
  }
}

/**
 * Count tokens for a message with text and optional images
 */
export function countMessageTokens(
  text: string,
  imageCount: number = 0,
  modelType: ModelType = 'unknown'
): number {
  const textTokens = countTokens(text, modelType);
  const imageTokens = countImageTokens(imageCount, modelType);

  return textTokens + imageTokens;
}

/**
 * Calculate context usage from message history
 */
export interface ContextCalculation {
  textTokens: number;
  imageTokens: number;
  totalTokens: number;
  method: 'tokenizer' | 'heuristic' | 'server';
  modelType: ModelType;
}

export function calculateContextUsage(
  messages: Array<{ content: string; images?: string[] }>,
  modelName: string | undefined = undefined,
  serverTokens?: { promptTokens: number; completionTokens: number; totalTokens: number }
): ContextCalculation {
  const modelType = detectModelType(modelName);

  // If server provides actual token counts, use those (most accurate)
  if (serverTokens) {
    return {
      textTokens: serverTokens.promptTokens,
      imageTokens: 0, // Server counts include image tokens in total
      totalTokens: serverTokens.totalTokens,
      method: 'server',
      modelType
    };
  }

  // Otherwise, calculate client-side
  let textTokens = 0;
  let imageTokens = 0;

  for (const message of messages) {
    textTokens += countTokens(message.content, modelType);
    if (message.images && message.images.length > 0) {
      imageTokens += countImageTokens(message.images.length, modelType);
    }
  }

  return {
    textTokens,
    imageTokens,
    totalTokens: textTokens + imageTokens,
    method: modelType === 'gpt' ? 'tokenizer' : 'heuristic',
    modelType
  };
}
