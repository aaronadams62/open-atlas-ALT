// Shared utilities for Browser Tools (both Google and Local LLM)
// Common functions for screenshot capture, tool execution, token estimation, etc.

import type { Message, ContextUsage, BrowserAction, PageContext, ViewportInfo } from './types';

/**
 * Captures a screenshot of the current active tab
 * @param preserveOverlays - If true, keeps automation overlays (cursor, border) visible in screenshot. Default: false
 * @returns Base64 data URL of the screenshot
 */
export async function captureScreenshot(preserveOverlays: boolean = false): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab?.id) {
        reject(new Error('No active tab found'));
        return;
      }

      try {
        // Only hide automation overlays if preserveOverlays is false (for clean AI vision)
        if (!preserveOverlays) {
          await chrome.runtime.sendMessage({ type: 'HIDE_OVERLAYS_FOR_SCREENSHOT' }).catch(() => {
            console.warn('[Browser Tools] Could not hide overlays for screenshot');
          });
          
          // Brief delay to ensure overlays are hidden
          await new Promise(r => setTimeout(r, 10));
        }
        
        const windowId = activeTab.windowId;
        const screenshot = await chrome.tabs.captureVisibleTab(windowId, {
          format: 'png',
          quality: 80
        });
        
        // Restore automation overlays if they were hidden
        if (!preserveOverlays) {
          await chrome.runtime.sendMessage({ type: 'RESTORE_OVERLAYS' }).catch(() => {
            console.warn('[Browser Tools] Could not restore overlays after screenshot');
          });
        }
        
        resolve(screenshot);
      } catch (error: any) {
        console.error('[Browser Tools] Screenshot capture failed:', error);
        // Try to restore overlays even on error
        if (!preserveOverlays) {
          await chrome.runtime.sendMessage({ type: 'RESTORE_OVERLAYS' }).catch(() => {});
        }
        reject(error);
      }
    });
  });
}

/**
 * Executes a browser action via the background script
 * @param actionName - The name of the action to execute
 * @param params - Parameters for the action
 * @returns Result of the action execution
 */
export async function executeToolAction(
  actionName: string,
  params: Record<string, unknown>
): Promise<any> {
  return new Promise((resolve, reject) => {
    // Convert parameter formats to match what background.ts expects
    const convertedParams: Record<string, unknown> = { ...params };
    
    // Fix 1: Convert {x, y} to {coordinates: {x, y}} for click actions
    if (actionName === 'click' && params.x !== undefined && params.y !== undefined && !params.coordinates) {
      convertedParams.coordinates = { x: params.x, y: params.y };
      // Remove x and y from top level to avoid confusion
      delete convertedParams.x;
      delete convertedParams.y;
    }
    
    // Fix 2: Convert {text} to {value} for type/fill actions
    if ((actionName === 'type' || actionName === 'fill') && params.text !== undefined && params.value === undefined) {
      convertedParams.value = params.text;
      delete convertedParams.text;
    }
    
    const message = {
      type: 'EXECUTE_ACTION',
      action: actionName,
      ...convertedParams  // Spread converted params to top level for background.ts compatibility
    };

    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (response?.success) {
        resolve(response);
      } else {
        reject(new Error(response?.error || 'Action execution failed'));
      }
    });
  });
}

/**
 * Gets the current page context including viewport dimensions
 * @returns Page context with URL, title, content, and viewport info
 */
export async function getPageContext(): Promise<PageContext> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'GET_PAGE_CONTEXT' }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      // Check if response is an error object
      if (response && 'success' in response && response.success === false) {
        reject(new Error(response.error || 'Failed to get page context'));
        return;
      }

      // Validate that response has the required PageContext structure
      if (response && typeof response === 'object' && 'url' in response) {
        resolve(response as PageContext);
      } else {
        reject(new Error('Failed to get page context - invalid response'));
      }
    });
  });
}

/**
 * Estimates token usage for messages including text and images
 * Uses accurate tokenization for GPT models and enhanced heuristics for others
 *
 * @param messages - Array of messages to estimate tokens for
 * @param maxTokens - Maximum token limit (default: 100000)
 * @param modelName - Optional model name for accurate tokenization
 * @returns Context usage information
 */
export function estimateTokenUsage(
  messages: Message[],
  maxTokens: number = 100000,
  modelName?: string
): ContextUsage {
  // Import tokenCounter dynamically to avoid circular dependencies
  const { calculateContextUsage } = require('./tokenCounter');

  // Convert messages to format expected by tokenCounter
  const messageData = messages.map(msg => ({
    content: msg.content,
    images: msg.images
  }));

  const calculation = calculateContextUsage(messageData, modelName);

  return {
    estimatedTokens: calculation.totalTokens,
    maxTokens,
    percentage: Math.min((calculation.totalTokens / maxTokens) * 100, 100),
    textTokens: calculation.textTokens,
    imageTokens: calculation.imageTokens,
    countingMethod: calculation.method,
    modelType: calculation.modelType
  };
}

/**
 * Validates that coordinates are within viewport bounds
 * @param x - X coordinate
 * @param y - Y coordinate
 * @param viewport - Viewport dimensions
 * @returns True if coordinates are valid
 */
export function validateCoordinates(
  x: number,
  y: number,
  viewport: ViewportInfo
): boolean {
  return (
    x >= 0 &&
    x <= viewport.width &&
    y >= 0 &&
    y <= viewport.height
  );
}

/**
 * Clamps coordinates to be within viewport bounds
 * @param x - X coordinate
 * @param y - Y coordinate
 * @param viewport - Viewport dimensions
 * @returns Clamped coordinates
 */
export function clampCoordinates(
  x: number,
  y: number,
  viewport: ViewportInfo
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(x, viewport.width)),
    y: Math.max(0, Math.min(y, viewport.height))
  };
}

/**
 * Formats a screenshot data URL for display in the UI
 * @param base64DataUrl - Base64 data URL of the screenshot
 * @returns Formatted data URL
 */
export function formatScreenshotForDisplay(base64DataUrl: string): string {
  // Screenshots are already in data URL format from Chrome API
  return base64DataUrl;
}

/**
 * Logs browser tools activity with consistent formatting
 * @param level - Log level (info, warn, error, debug)
 * @param message - Log message
 * @param data - Optional data to log
 */
export function logBrowserTools(
  level: 'info' | 'warn' | 'error' | 'debug',
  message: string,
  data?: any
) {
  const prefix = '[Browser Tools]';
  const timestamp = new Date().toISOString();

  const logMessage = `${prefix} ${message}`;

  switch (level) {
    case 'info':
      console.log(logMessage, data || '');
      break;
    case 'warn':
      console.warn(logMessage, data || '');
      break;
    case 'error':
      console.error(logMessage, data || '');
      break;
    case 'debug':
      // Only log debug in debug mode (check for flag)
      const DEBUG = (window as any).__BROWSER_TOOLS_DEBUG__ || false;
      if (DEBUG) {
        console.log(`${prefix} [Debug]`, message, data || '');
      }
      break;
  }
}

/**
 * Creates a browser action record for tracking
 * @param name - Action name
 * @param params - Action parameters
 * @param result - Action result
 * @param screenshotBefore - Optional screenshot before action
 * @param screenshotAfter - Optional screenshot after action
 * @param duration - Optional duration in ms
 * @returns Browser action record
 */
export function createBrowserActionRecord(
  name: string,
  params: Record<string, unknown>,
  result: {
    success: boolean;
    message?: string;
    error?: string;
    data?: any;
  },
  screenshotBefore?: string,
  screenshotAfter?: string,
  duration?: number,
  retryCount?: number
): BrowserAction {
  return {
    name,
    params,
    result,
    timestamp: Date.now(),
    duration,
    screenshotBefore,
    screenshotAfter,
    retryCount
  };
}

/**
 * Waits for a specified duration
 * @param ms - Milliseconds to wait
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generates a unique ID for messages or actions
 * @returns Unique ID string
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Checks if a URL is restricted for screenshots
 * @param url - URL to check
 * @returns True if URL is restricted
 */
export function isRestrictedUrl(url: string): boolean {
  const restrictedPrefixes = [
    'chrome://',
    'chrome-extension://',
    'about:',
    'edge://',
    'brave://'
  ];

  return restrictedPrefixes.some(prefix => url.startsWith(prefix));
}

/**
 * Checks if an action requires user confirmation (sensitive action)
 * @param actionName - Name of the action
 * @param params - Action parameters
 * @param pageContext - Current page context
 * @returns True if confirmation is required
 */
export function requiresUserConfirmation(
  actionName: string,
  params: Record<string, unknown>,
  pageContext?: PageContext
): boolean {
  // Check URL patterns
  if (pageContext?.url) {
    const sensitiveUrlPatterns = [
      'checkout',
      'payment',
      'login',
      'signin',
      'admin',
      'delete',
      'confirm',
      'purchase'
    ];

    const url = pageContext.url.toLowerCase();
    if (sensitiveUrlPatterns.some(pattern => url.includes(pattern))) {
      return true;
    }
  }

  // Check if typing sensitive data
  if (actionName === 'type_text' && params.text) {
    const text = String(params.text).toLowerCase();
    const sensitivePatterns = [
      /\d{13,19}/, // Credit card numbers
      /\d{3}-\d{2}-\d{4}/, // SSN
      /password/i,
      /credit.*card/i
    ];

    if (sensitivePatterns.some(pattern => pattern.test(text))) {
      return true;
    }
  }

  // Check if submitting forms
  if (actionName === 'press_key' && params.key === 'Enter') {
    return true;
  }

  // Check if using key combinations that might be destructive
  if (actionName === 'key_combination') {
    const keys = params.keys as string[];
    const destructiveCombinations = [
      ['Control', 'w'], // Close tab
      ['Control', 'q'], // Quit browser
      ['Alt', 'F4'] // Close window
    ];

    if (destructiveCombinations.some(combo =>
      JSON.stringify(keys) === JSON.stringify(combo)
    )) {
      return true;
    }
  }

  return false;
}

/**
 * Formats action parameters for display
 * @param actionName - Action name
 * @param params - Parameters
 * @returns Formatted string
 */
export function formatActionForDisplay(
  actionName: string,
  params: Record<string, unknown>
): string {
  switch (actionName) {
    case 'click':
      return `click(${params.x}, ${params.y})`;
    case 'type_text':
      const text = String(params.text).substring(0, 30);
      const truncated = String(params.text).length > 30 ? '...' : '';
      return `type_text("${text}${truncated}")`;
    case 'scroll':
      return `scroll(${params.direction}, ${params.amount || 500}px)`;
    case 'navigate':
      return `navigate("${params.url}")`;
    case 'wait':
      return `wait(${params.seconds}s)`;
    default:
      return actionName;
  }
}

/**
 * Exports error logs as JSON file
 * @param logs - Array of log entries
 */
export function exportErrorLogs(logs: any[]) {
  const blob = new Blob([JSON.stringify(logs, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `browser-tools-logs-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
