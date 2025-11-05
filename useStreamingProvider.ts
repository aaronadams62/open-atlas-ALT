// Streaming Provider Hook
// Unified interface for different streaming providers (Google, Local LLM, Tool Router)

import { useCallback, useRef } from 'react';
import type { Settings, Message, MCPClient } from './types';
import { streamWithLocalLLMBrowserTools } from './localBrowserTools';

export interface StreamingCallbacks {
  onChunk: (text: string) => void;
  onScreenshot?: (screenshot: string) => void;
  onAction?: (action: any) => void;
  onConfirm?: (action: string, params: any, pageUrl: string, screenshot?: string) => Promise<boolean>;
  onComplete: () => void;
  onError: (error: string) => void;
}

export function useStreamingProvider(
  settings: Settings | null,
  browserToolsEnabled: boolean,
  mcpClientRef: React.MutableRefObject<MCPClient | null>,
  mcpToolsRef: React.MutableRefObject<Record<string, unknown> | null>,
  composioSessionRef: React.MutableRefObject<{ expiresAt: number } | null>
) {
  const abortControllerRef = useRef<AbortController | null>(null);

  // Stream with local LLM and browser tools
  const streamLocalBrowserTools = useCallback(async (
    messages: Message[],
    callbacks: StreamingCallbacks
  ) => {
    if (!settings) {
      callbacks.onError('Settings not loaded');
      return;
    }

    const {
      onChunk,
      onScreenshot = () => {},
      onAction = () => {},
      onConfirm = async () => false,
      onComplete,
      onError
    } = callbacks;

    // Create abort controller
    abortControllerRef.current = new AbortController();

    try {
      await streamWithLocalLLMBrowserTools(
        settings,
        messages,
        onChunk,
        onScreenshot,
        onAction,
        onConfirm,
        onComplete,
        onError,
        abortControllerRef.current.signal
      );
    } catch (error: any) {
      console.error('[StreamingProvider] Local Browser Tools error:', error);
      onError(error.message || 'Unknown error');
    }
  }, [settings]);

  // Stream with Google Gemini (placeholder - implement as needed)
  const streamGoogle = useCallback(async (
    messages: Message[],
    callbacks: StreamingCallbacks
  ) => {
    // This would contain the existing Google streaming logic
    // Extracted from sidepanel.tsx
    callbacks.onError('Google streaming not yet implemented in hook');
  }, [settings]);

  // Stream with AI SDK and MCP (placeholder - implement as needed)
  const streamWithMCP = useCallback(async (
    messages: Message[],
    callbacks: StreamingCallbacks
  ) => {
    // This would contain the existing MCP streaming logic
    // Extracted from sidepanel.tsx
    callbacks.onError('MCP streaming not yet implemented in hook');
  }, [settings, mcpClientRef, mcpToolsRef]);

  // Unified stream function - routes to appropriate provider
  const stream = useCallback(async (
    messages: Message[],
    callbacks: StreamingCallbacks
  ) => {
    if (!settings) {
      callbacks.onError('Settings not configured');
      return;
    }

    // Route based on provider and browser tools state
    if (browserToolsEnabled && settings.provider === 'local') {
      await streamLocalBrowserTools(messages, callbacks);
    } else if (settings.provider === 'google') {
      await streamGoogle(messages, callbacks);
    } else if (settings.composioApiKey) {
      await streamWithMCP(messages, callbacks);
    } else {
      callbacks.onError('No valid provider configured');
    }
  }, [settings, browserToolsEnabled, streamLocalBrowserTools, streamGoogle, streamWithMCP]);

  // Abort current stream
  const abort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  return {
    stream,
    abort,
    streamLocalBrowserTools,
    streamGoogle,
    streamWithMCP
  };
}
