// useBrowserTools Hook
// Manages browser tools state and provides tool execution with retry logic

import { useState, useCallback } from 'react';
import type { Settings } from '../types';
import { FUNCTION_ALIASES } from '../browserTools/shared/browserToolDefinitions';

export interface UseBrowserToolsReturn {
  browserToolsEnabled: boolean;
  setBrowserToolsEnabled: (enabled: boolean) => void;
  toggleBrowserTools: (settings: Settings | null, openSettings: () => void) => Promise<void>;
  executeTool: (toolName: string, parameters: any, retryCount?: number, tabId?: number) => Promise<any>;
}

export function useBrowserTools(): UseBrowserToolsReturn {
  const [browserToolsEnabled, setBrowserToolsEnabled] = useState(false);

  /**
   * Execute a browser tool with automatic retry logic for connection errors
   * @param toolName - Name of the tool to execute
   * @param parameters - Tool parameters
   * @param retryCount - Current retry attempt (internal use)
   * @returns Tool execution result
   */
  const executeTool = useCallback(async (
    toolName: string,
    parameters: any,
    retryCount = 0,
    tabId?: number // Added optional tabId
  ): Promise<any> => {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1500; // 1.5 seconds to allow page to load

    return new Promise((resolve, reject) => {
      const handleResponse = (response: any) => {
        const errorMsg = response?.error || chrome.runtime.lastError?.message || '';
        const isConnectionError = errorMsg.includes('Receiving end does not exist') ||
          errorMsg.includes('Could not establish connection');

        if (isConnectionError && retryCount < MAX_RETRIES) {
          setTimeout(async () => {
            try {
              const result = await executeTool(toolName, parameters, retryCount + 1, tabId);
              resolve(result);
            } catch (error) {
              reject(error);
            }
          }, RETRY_DELAY);
        } else {
          // If there was a runtime error (and we didn't retry), reject it
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message || 'Unknown runtime error'));
            return;
          }
          // Return response as-is (could be success or error object)
          resolve(response);
        }
      };

      // Map tool name aliases to canonical names (e.g., 'visit' -> 'navigate')
      const canonicalToolName = FUNCTION_ALIASES[toolName] || toolName;

      // Prepare message payload with tabId
      const message: any = { tabId };

      // Route tool execution to appropriate Chrome API (using canonical tool names)
      if (canonicalToolName === 'take_screenshot') {
        chrome.runtime.sendMessage({ ...message, type: 'TAKE_SCREENSHOT' }, handleResponse);
      } else if (canonicalToolName === 'click' || canonicalToolName === 'click_element') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'click',
          selector: parameters.selector || parameters.element_id,
          coordinates: parameters.x !== undefined ? { x: parameters.x, y: parameters.y } : undefined
        }, handleResponse);
      } else if (canonicalToolName === 'type_text' || canonicalToolName === 'type_in_element') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'fill',
          target: parameters.selector || parameters.element_id,
          value: parameters.text
        }, handleResponse);
      } else if (canonicalToolName === 'scroll' || canonicalToolName === 'scroll_to') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: canonicalToolName === 'scroll_to' ? 'scroll_to' : 'scroll',
          direction: parameters.direction,
          target: parameters.selector,
          amount: parameters.amount,
          x: parameters.x,
          y: parameters.y
        }, handleResponse);
      } else if (canonicalToolName === 'get_page_context') {
        chrome.runtime.sendMessage({ ...message, type: 'GET_PAGE_CONTEXT' }, handleResponse);
      } else if (canonicalToolName === 'navigate') {
        chrome.runtime.sendMessage({ ...message, type: 'NAVIGATE', url: parameters.url }, handleResponse);
      } else if (canonicalToolName === 'go_back') {
        chrome.runtime.sendMessage({ ...message, type: 'GO_BACK' }, handleResponse);
      } else if (canonicalToolName === 'go_forward') {
        chrome.runtime.sendMessage({ ...message, type: 'GO_FORWARD' }, handleResponse);
      } else if (canonicalToolName === 'getBrowserHistory') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'GET_HISTORY',
          query: parameters.query,
          maxResults: parameters.maxResults
        }, handleResponse);
      } else if (canonicalToolName === 'press_key') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'press_key',
          key: parameters.key
        }, handleResponse);
      } else if (canonicalToolName === 'clearInput') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'clear_input'
        }, handleResponse);
      } else if (canonicalToolName === 'key_combination') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'key_combination',
          keys: parameters.keys
        }, handleResponse);
      } else if (canonicalToolName === 'hover') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'hover',
          coordinates: { x: parameters.x, y: parameters.y }
        }, handleResponse);
      } else if (canonicalToolName === 'drag_drop') {
        chrome.runtime.sendMessage({
          ...message,
          type: 'EXECUTE_ACTION',
          action: 'drag_drop',
          coordinates: { x: parameters.x, y: parameters.y },
          destination: { x: parameters.destination_x, y: parameters.destination_y }
        }, handleResponse);
      } else if (canonicalToolName === 'wait') {
        // Simple wait implementation
        setTimeout(() => {
          resolve({ success: true });
        }, (parameters.seconds || 1) * 1000);
        return; // Don't call handleResponse
      } else if (canonicalToolName === 'terminate') {
        // Handled in agentic loop, just return success
        resolve({ success: true, terminated: true });
        return; // Don't call handleResponse
      } else if (canonicalToolName === 'showAutomationBorder') {
        chrome.runtime.sendMessage({ ...message, type: 'SHOW_AUTOMATION_BORDER' }, handleResponse);
      } else if (canonicalToolName === 'hideAutomationBorder') {
        chrome.runtime.sendMessage({ ...message, type: 'HIDE_AUTOMATION_BORDER' }, handleResponse);
      } else {
        reject(new Error(`Unknown tool: ${canonicalToolName} (original: ${toolName})`));
      }
    });
  }, []);

  /**
   * Toggle browser tools on/off with configuration validation
   * @param settings - Current settings
   * @param openSettings - Function to open settings page
   */
  const toggleBrowserTools = useCallback(async (
    settings: Settings | null,
    openSettings: () => void
  ) => {
    const newValue = !browserToolsEnabled;

    // Check if user has proper configuration before enabling Browser Tools
    if (newValue) {
      if (!settings) {
        alert('⚠️ Please configure your settings first.');
        openSettings();
        return;
      }

      // Check provider-specific requirements
      if (settings.provider === 'local') {
        // Local LLM needs endpoint configured
        if (!settings.localLLMEndpoint) {
          const confirmed = window.confirm(
            '🤖 Browser Tools with Local LLM\n\n' +
            'Browser Tools with local LLM requires:\n' +
            '- A local LLM endpoint (LM Studio, Ollama, etc.)\n' +
            '- Model with vision + function calling support\n\n' +
            'Would you like to open Settings to configure your local LLM?'
          );
          if (confirmed) {
            openSettings();
          }
          return;
        }
        // Local LLM is configured, enable Browser Tools
        setBrowserToolsEnabled(true);
        return;
      }

      if (settings.provider === 'google') {
        // Google needs API key
        if (!settings.apiKey) {
          const confirmed = window.confirm(
            '🌐 Browser Tools requires a Google API key\n\n' +
            'Browser Tools uses Gemini 2.5 Computer Use for browser automation.\n\n' +
            'Would you like to open Settings to add your Google API key?'
          );
          if (confirmed) {
            openSettings();
          }
          return;
        }
        // Google is configured, enable Browser Tools
        setBrowserToolsEnabled(true);
        return;
      }
    }

    // Disable Browser Tools (newValue is false)
    setBrowserToolsEnabled(newValue);
  }, [browserToolsEnabled]);

  return {
    browserToolsEnabled,
    setBrowserToolsEnabled,
    toggleBrowserTools,
    executeTool
  };
}
