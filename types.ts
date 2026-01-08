// Shared types for the extension
import { z } from 'zod';

export type ToolMode = 'tool-router';

export interface Settings {
  provider: 'google' | 'local';
  apiKey: string;
  model: string;
  toolMode?: ToolMode;
  composioApiKey?: string;
  localLLMEndpoint?: string; // URL for local LLM endpoint (e.g., http://localhost:1234/v1/chat/completions)
  maxContextTokens?: number; // Maximum context window size (default: 100000, adjust based on your model)
  // Auto-pilot mode settings (Improvement #4)
  autoPilotEnabled?: boolean; // Enable auto-pilot mode for background execution
  autoPilotMaxSteps?: number; // Max steps to run automatically (default: 10)
  autoPilotAutoRetry?: boolean; // Automatically retry failed actions (default: true)
  // Cursor visibility settings
  persistAICursor?: boolean; // Keep AI cursor visible continuously (default: false, auto-hide after 1.5s)
  availableModels?: string[]; // List of available models from local provider
  preferredLanguage?: string; // Preferred language for AI responses (default: 'English')
}

export interface ComposioSession {
  sessionId: string;
  chatSessionMcpUrl: string;
  toolRouterMcpUrl: string;
  expiresAt: number;
  createdAt: number;
}

export interface ChatState {
  phase: 'loading' | 'ready' | 'streaming' | 'error';
  settings: Settings | null;
  messages: Message[];
  error: string | null;
  isLoading: boolean;
  browserToolsEnabled: boolean;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: GeminiFunctionCall[];
  images?: string[]; // Array of base64 data URLs for screenshots
  actions?: BrowserAction[]; // Detailed action tracking for browser tools
  expanded?: boolean; // UI state for screenshot expand/collapse
}

/**
 * Chat session for persistence across reloads
 */
export interface ChatSession {
  id: string;
  title: string; // Auto-generated from first message or user-set
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  browserToolsEnabled: boolean;
  settings?: {
    provider: string;
    model: string;
  };
}

/**
 * Browser action tracking for transparency and debugging
 */
export interface BrowserAction {
  id?: string;
  name: string;
  display?: string;
  status?: 'running' | 'success' | 'failed' | 'pending';
  params: Record<string, unknown>;
  result?: {
    success: boolean;
    message?: string;
    error?: string;
    data?: any;
  };
  timestamp: number;
  duration?: number;
  screenshotBefore?: string;
  screenshotAfter?: string;
  retryCount?: number;
  error?: string;
}

// Enhanced element info with position awareness for dynamic page discovery
export interface PageElement {
  id: number;
  tagName: string;
  type?: string; // input type, button type, etc.
  text: string;
  selector: string;
  position: 'visible' | 'above' | 'below' | 'left' | 'right';
  distance: number; // pixels from viewport edge (0 if visible)
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
    centerX: number;
    centerY: number;
  };
  attributes: {
    id?: string;
    class?: string;
    role?: string;
    ariaLabel?: string;
    placeholder?: string;
    href?: string;
  };
}

export interface PageContext {
  url: string;
  title: string;
  textContent: string;
  links: Array<{ text: string; href: string }>;
  images: Array<{ alt: string; src: string }>;
  forms: Array<{
    id: string;
    action: string;
    inputs: Array<{ name: string; type: string }>
  }>;
  metadata: {
    description?: string;
    keywords?: string;
    author?: string;
  };
  viewport?: {
    width: number;
    height: number;
    scrollX: number;
    scrollY: number;
    devicePixelRatio: number;
  };
  // Enhanced: ALL interactive elements with position awareness
  allElements?: PageElement[];
  elementsSummary?: {
    total: number;
    visible: number;
    above: number;
    below: number;
    left: number;
    right: number;
    canScrollUp: boolean;
    canScrollDown: boolean;
    canScrollLeft: boolean;
    canScrollRight: boolean;
    scrollableHeight: number;
    scrollableWidth: number;
  };
}

export interface BrowserMemory {
  recentPages: Array<{
    url: string;
    title: string;
    timestamp: number;
    context?: any
  }>;
  userPreferences: Record<string, any>;
  sessionData: Record<string, any>;
}

export interface MessageRequest {
  type: string;
  [key: string]: any;
}

export interface MessageResponse {
  success?: boolean;
  error?: string;
  [key: string]: any;
}

export interface ToolCall {
  id: string;
  name: string;
  parameters: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  result: unknown;
}

/**
 * MCP Client type for managing Model Context Protocol connections
 * Matches the AI SDK experimental_createMCPClient return type
 */
export interface MCPClient {
  tools(): Promise<Record<string, any>>;
  close(): Promise<void>;
}

/**
 * Browser action function parameters
 */
export interface BrowserActionParams {
  x?: number;
  y?: number;
  text?: string;
  selector?: string;
  target?: string;
  value?: string;
  direction?: string;
  amount?: number;
  key?: string;
  keys?: string[];
  destination_x?: number;
  destination_y?: number;
  coordinate?: { x: number; y: number };
  address?: string;
  uri?: string;
  content?: string;
  seconds?: number;
  milliseconds?: number;
  press_enter?: boolean;
  clear_before_typing?: boolean;
  magnitude?: number;
}

/**
 * Gemini API function call
 */
export interface GeminiFunctionCall {
  name: string;
  args?: Record<string, unknown>;
}

/**
 * OpenAI-style tool call (for local LLM browser tools)
 */
export interface OpenAIToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
}

/**
 * OpenAI function definition for browser tools
 */
export interface OpenAIFunctionDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, any>;
      required?: string[];
    };
  };
}

/**
 * Context usage tracking for token management
 */
export interface ContextUsage {
  estimatedTokens: number;
  maxTokens: number;
  percentage: number;
  textTokens: number;
  imageTokens: number;
  // Actual token counts from LM Studio (when available)
  actualTokens?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  // Token counting method and model info
  countingMethod?: 'tokenizer' | 'heuristic' | 'server';
  modelType?: 'gpt' | 'llama' | 'mistral' | 'qwen' | 'gemini' | 'unknown';
}

/**
 * Extended viewport info
 */
export interface ViewportInfo {
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  devicePixelRatio: number;
}

// ============================================
// Zod Validation Schemas (for runtime validation)
// ============================================

/**
 * Validates Gemini API response structure
 * Ensures response has expected format before processing
 */
export const GeminiPartSchema = z.union([
  z.object({
    text: z.string(),
  }),
  z.object({
    functionCall: z.object({
      name: z.string(),
      args: z.record(z.any()).optional(),
    }),
  }),
  z.object({
    function_response: z.any(),
  }),
  z.object({
    inline_data: z.object({
      mime_type: z.string(),
      data: z.string(),
    }),
  }),
]);

export const GeminiCandidateSchema = z.object({
  content: z.object({
    parts: z.array(GeminiPartSchema),
  }).optional(),
  finishReason: z.string().optional(),
  safetyResponse: z.object({
    requireConfirmation: z.boolean(),
    message: z.string().optional(),
  }).optional(),
});

export const GeminiResponseSchema = z.object({
  candidates: z.array(GeminiCandidateSchema).optional(),
  promptFeedback: z.object({
    blockReason: z.string().optional(),
  }).optional(),
});

/**
 * Validates Composio session response
 */
export const ComposioSessionSchema = z.object({
  session_id: z.string().min(1),
  chat_session_mcp_url: z.string().url(),
  tool_router_instance_mcp_url: z.string().url(),
});

/**
 * Validates page context from content script
 */
export const PageContextSchema = z.object({
  url: z.string().url().or(z.string().startsWith('data:')),
  title: z.string(),
  textContent: z.string(),
  links: z.array(z.object({
    text: z.string(),
    href: z.string(),
  })).default([]),
  images: z.array(z.object({
    alt: z.string(),
    src: z.string(),
  })).default([]),
  forms: z.array(z.object({
    id: z.string(),
    action: z.string(),
    inputs: z.array(z.object({
      name: z.string(),
      type: z.string(),
    })),
  })).default([]),
  metadata: z.object({
    description: z.string().optional(),
    keywords: z.string().optional(),
    author: z.string().optional(),
  }).optional(),
  viewport: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
    scrollX: z.number(),
    scrollY: z.number(),
    devicePixelRatio: z.number().positive(),
  }).optional(),
});

/**
 * Validates action response from content script
 */
export const ActionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  error: z.string().optional(),
  data: z.any().optional(),
  element: z.string().optional(),
  elementBounds: z.object({
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  }).optional(),
  text: z.string().optional(),
  screenshot: z.string().optional(),
});

/**
 * Validates screenshot response
 */
export const ScreenshotResponseSchema = z.object({
  success: z.boolean(),
  error: z.string().optional(),
  screenshot: z.string().optional(), // data URL
});

export interface AttachedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  content?: string;
  preview?: string;
}
