// useChatInput Hook
// Manages chat input state, file attachments, and context enhancement

import { useState, useCallback } from 'react';
import type { AttachedFile } from '../types';

export interface UseChatInputReturn {
  input: string;
  setInput: (value: string) => void;
  attachments: AttachedFile[];
  setAttachments: (files: AttachedFile[]) => void;
  addAttachment: (file: AttachedFile) => void;
  removeAttachment: (id: string) => void;
  clearInput: () => void;
  enhanceInputWithContext: (browserToolsEnabled: boolean) => Promise<string>;
}

export function useChatInput(): UseChatInputReturn {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);

  /**
   * Add a file attachment
   */
  const addAttachment = useCallback((file: AttachedFile) => {
    setAttachments(prev => [...prev, file]);
  }, []);

  /**
   * Remove a file attachment by ID
   */
  const removeAttachment = useCallback((id: string) => {
    setAttachments(prev => prev.filter(f => f.id !== id));
  }, []);

  /**
   * Clear input and attachments
   */
  const clearInput = useCallback(() => {
    setInput('');
    setAttachments([]);
  }, []);

  /**
   * Get active tab context (URL, title, selected text)
   * Used when Browser Tools is enabled to provide page context
   */
  const getActiveTabContext = useCallback(async (): Promise<string> => {
    try {
      const tabInfo = await new Promise<{ url: string, title: string }>((resolve) => {
        chrome.runtime.sendMessage({ type: 'GET_TAB_INFO' }, (response) => {
          resolve(response || { url: '', title: '' });
        });
      });

      if (!tabInfo.url || tabInfo.url.startsWith('chrome://') || tabInfo.url.startsWith('chrome-extension://')) {
        return ''; // Skip for internal pages
      }

      // Try to get selected text from page
      let selectedText = '';
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]?.id) {
          const result = await chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_SELECTION' });
          selectedText = result?.selection || '';
        }
      } catch (e) {
        // Selection not available, that's okay
      }

      // Format context string
      let context = `\n\n[Page Context: ${tabInfo.title} - ${tabInfo.url}]`;
      if (selectedText) {
        context += `\n[Selected Text: "${selectedText.slice(0, 200)}${selectedText.length > 200 ? '...' : ''}"]`;
      }
      return context;
    } catch (e) {
      return ''; // Fail gracefully
    }
  }, []);

  /**
   * Enhance input with tab context and file attachments
   * @param browserToolsEnabled - Whether browser tools mode is active
   * @returns Enhanced input string
   */
  const enhanceInputWithContext = useCallback(async (browserToolsEnabled: boolean): Promise<string> => {
    let enhancedInput = input;

    // Add tab context if browser tools enabled
    if (browserToolsEnabled) {
      const tabContext = await getActiveTabContext();
      if (tabContext) {
        enhancedInput = input + tabContext;
      }
    }

    // Include file attachments in the message content
    if (attachments.length > 0) {
      enhancedInput += '\n\n[Attached Files]\n';
      for (const file of attachments) {
        if (file.type.startsWith('image/')) {
          // For images, include as base64 data URL
          enhancedInput += `\n![${file.name}](${file.dataUrl})\n`;
        } else if (file.type.startsWith('text/') || file.name.endsWith('.md') || file.name.endsWith('.txt') || file.name.endsWith('.json')) {
          // For text files, extract text content from data URL
          const base64Data = file.dataUrl.split(',')[1];
          const textContent = atob(base64Data);
          enhancedInput += `\n**File: ${file.name}**\n\`\`\`\n${textContent}\n\`\`\`\n`;
        } else if (file.type === 'application/pdf') {
          // For PDFs, just mention the file
          enhancedInput += `\n**PDF: ${file.name}** (${(file.size / 1024).toFixed(1)} KB)\n`;
        }
      }
    }

    return enhancedInput;
  }, [input, attachments, getActiveTabContext]);

  return {
    input,
    setInput,
    attachments,
    setAttachments,
    addAttachment,
    removeAttachment,
    clearInput,
    enhanceInputWithContext
  };
}
