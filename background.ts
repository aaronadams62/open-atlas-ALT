// Background service worker for the extension

import { getInteractiveElements } from './browserTools/shared/domMarking';

// Memory store for browser context
interface BrowserMemory {
  recentPages: Array<{ url: string; title: string; timestamp: number; context?: any }>;
  userPreferences: Record<string, any>;
  sessionData: Record<string, any>;
}

const memory: BrowserMemory = {
  recentPages: [],
  userPreferences: {},
  sessionData: {}
};

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error: Error) => console.error(error));

// Listen for extension icon clicks
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

// Listen for keyboard commands
chrome.commands.onCommand.addListener((command, tab) => {
  console.log(`[Background] Command received: ${command}`);

  switch (command) {
    case 'open-sidebar':
      if (tab.id) {
        chrome.sidePanel.open({ tabId: tab.id });
      }
      break;

    case 'command-palette':
    case 'quick-screenshot':
    case 'toggle-browser-tools':
      // Send message to sidepanel to handle these commands
      chrome.runtime.sendMessage({
        type: 'KEYBOARD_COMMAND',
        command: command
      }).catch(() => {
        // Sidepanel might not be open, open it first
        if (tab.id) {
          chrome.sidePanel.open({ tabId: tab.id }).then(() => {
            // Retry after opening
            setTimeout(() => {
              chrome.runtime.sendMessage({
                type: 'KEYBOARD_COMMAND',
                command: command
              }).catch(() => { });
            }, 100);
          });
        }
      });
      break;
  }
});

// Track page visits for memory
chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId === 0) { // Main frame only
    chrome.tabs.get(details.tabId, (tab) => {
      if (tab.url && tab.title) {
        addToMemory({
          url: tab.url,
          title: tab.title,
          timestamp: Date.now()
        });
      }
    });
  }
});

// Add page to memory
function addToMemory(page: { url: string; title: string; timestamp: number }) {
  memory.recentPages.unshift(page);
  if (memory.recentPages.length > 100) {
    memory.recentPages.pop();
  }

  // Save to chrome.storage for persistence
  chrome.storage.local.set({ browserMemory: memory });
}

// Load memory from storage on startup
chrome.storage.local.get('browserMemory', (result) => {
  if (result.browserMemory) {
    Object.assign(memory, result.browserMemory);
  }
});

// Listen for messages from the sidebar and content scripts
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  // Get current tab info
  if (request.type === 'GET_TAB_INFO') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        sendResponse({
          url: tabs[0].url,
          title: tabs[0].title,
          id: tabs[0].id
        });
      }
    });
    return true;
  }

  // Get browser history
  if (request.type === 'GET_HISTORY') {
    const query = request.query || '';
    const maxResults = request.maxResults || 100;
    const startTime = request.startTime || Date.now() - (7 * 24 * 60 * 60 * 1000); // Last 7 days

    chrome.history.search({
      text: query,
      maxResults,
      startTime
    }, (results) => {
      sendResponse({ history: results });
    });
    return true;
  }

  // Get browser memory
  if (request.type === 'GET_MEMORY') {
    sendResponse({ memory });
    return true;
  }

  // Get page context from content script
  // Helper function to ensure content script is injected
  async function ensureContentScript(tabId: number): Promise<void> {
    try {
      // Try to ping the content script
      await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    } catch (error) {
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ['content.js']
        });
        // Wait a bit for the script to initialize
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (injectError) {
        throw injectError;
      }
    }
  }

  if (request.type === 'GET_PAGE_CONTEXT') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await ensureContentScript(tabId);
          const response = await chrome.tabs.sendMessage(tabId, { type: 'GET_PAGE_CONTEXT' });
          sendResponse(response); // Return response directly, not wrapped
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Execute action on page
  if (request.type === 'EXECUTE_ACTION') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await ensureContentScript(tabId);

          // Fix: Handle both {coordinates: {x, y}} and direct {x, y} formats for backward compatibility
          let coordinates = request.coordinates;
          if (!coordinates && request.x !== undefined && request.y !== undefined) {
            coordinates = { x: request.x, y: request.y };
          }

          // Fix: Handle both {value} and {text} parameters for typing actions
          let value = request.value;
          if (!value && request.text !== undefined) {
            value = request.text;
          }

          const response = await chrome.tabs.sendMessage(tabId, {
            type: 'EXECUTE_ACTION',
            action: request.action,
            target: request.target,
            selector: request.selector,
            value: value,
            key: request.key,
            keys: request.keys,
            coordinates: coordinates,
            destination: request.destination,
            direction: request.direction,
            amount: request.amount
          });
          sendResponse(response);
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Show automation border
  if (request.type === 'SHOW_AUTOMATION_BORDER') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await ensureContentScript(tabId);
          await chrome.tabs.sendMessage(tabId, { type: 'SHOW_AUTOMATION_BORDER' });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Hide automation border
  if (request.type === 'HIDE_AUTOMATION_BORDER') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.sendMessage(tabId, { type: 'HIDE_AUTOMATION_BORDER' });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Show AI cursor
  if (request.type === 'SHOW_AI_CURSOR') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await ensureContentScript(tabId);
          await chrome.tabs.sendMessage(tabId, {
            type: 'SHOW_AI_CURSOR',
            x: request.x,
            y: request.y
          });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Hide AI cursor
  if (request.type === 'HIDE_AI_CURSOR') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.sendMessage(tabId, { type: 'HIDE_AI_CURSOR' });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Hide overlays for screenshot
  if (request.type === 'HIDE_OVERLAYS_FOR_SCREENSHOT') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.sendMessage(tabId, { type: 'HIDE_OVERLAYS_FOR_SCREENSHOT' });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Handle Emergency Stop from page
  if (request.type === 'STOP_AUTOMATION') {
    console.log('[Background] Relay STOP_AUTOMATION to sidepanel');
    chrome.runtime.sendMessage({ type: 'STOP_AUTOMATION' }).catch(() => {
      console.warn('[Background] Failed to relay STOP_AUTOMATION (Sidepanel might be closed)');
    });
    return false;
  }

  // Restore overlays after screenshot
  if (request.type === 'RESTORE_OVERLAYS') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.sendMessage(tabId, { type: 'RESTORE_OVERLAYS' });
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Take screenshot
  if (request.type === 'TAKE_SCREENSHOT') {
    (async () => {
      try {

        // Define restricted protocols (but allow regular web pages)
        const restrictedProtocols = ['chrome://', 'chrome-extension://', 'edge://', 'about:', 'devtools://', 'file://'];
        const isRestricted = (url: string | undefined) => {
          if (!url) return true;
          // Allow http:// and https:// pages (including google.com)
          if (url.startsWith('http://') || url.startsWith('https://')) return false;
          // Block internal browser pages and local file access
          return restrictedProtocols.some(protocol => url.startsWith(protocol));
        };

        // Get the currently focused window with windowTypes to exclude devtools
        const currentWindow = await chrome.windows.getLastFocused({
          populate: true,
          windowTypes: ['normal']
        });

        if (!currentWindow || !currentWindow.tabs) {
          console.error('❌ No focused window found');
          sendResponse({ success: false, error: 'No browser window found' });
          return;
        }

        // Get the active AND highlighted tab (the one that's actually visible to the user)
        let activeTab = currentWindow.tabs.find(tab => tab.active === true && tab.highlighted === true);

        // Fallback to just active if highlighted not found
        if (!activeTab) {
          activeTab = currentWindow.tabs.find(tab => tab.active === true);
        }

        if (!activeTab) {
          console.error('❌ No active tab found in window');
          sendResponse({ success: false, error: 'No active tab found' });
          return;
        }


        // Check if the current tab is restricted
        if (isRestricted(activeTab.url)) {
          // Cannot take screenshots of restricted pages - return error instead of navigating
          sendResponse({
            success: false,
            error: `Cannot capture screenshot of restricted page: ${activeTab.url}\n\nRestricted URLs include chrome://, chrome-extension://, about:, edge://, and file:// pages.\n\nPlease navigate to a regular webpage (e.g., https://google.com) to use Browser Tools.`
          });
          return;
        }


        // Ensure windowId is defined
        if (currentWindow.id === undefined) {
          throw new Error('Window ID is undefined');
        }

        // Check if we are locking to a specific tab
        if (request.tabId) {
          activeTab = await chrome.tabs.get(request.tabId);
          if (!activeTab) {
            throw new Error(`Locked tab ${request.tabId} not found`);
          }
        }

        // Capture the visible tab in the current window
        const dataUrl = await chrome.tabs.captureVisibleTab(activeTab.windowId, {
          format: 'png',
          quality: 80
        });

        // Get interactive elements for Set-of-Marks annotation
        let interactiveElements: any[] = [];
        let devicePixelRatio = 1;
        try {
          const elementsData = await getInteractiveElements(activeTab.id!);
          interactiveElements = elementsData.elements;
          devicePixelRatio = elementsData.devicePixelRatio;
          console.log(`[Screenshot] Found ${interactiveElements.length} interactive elements (DPR: ${devicePixelRatio})`);
        } catch (error) {
          console.warn('[Screenshot] Failed to get interactive elements:', error);
          // Continue without elements - screenshot will be unannotated
        }

        sendResponse({
          success: true,
          screenshot: dataUrl,
          interactiveElements,
          devicePixelRatio
        });
      } catch (error) {
        console.error('❌ Screenshot capture error:', error);

        // Provide more detailed error information
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error('Error details:', errorMsg);
        sendResponse({
          success: false,
          error: `Screenshot failed: ${errorMsg}`
        });
      }
    })().catch(err => {
      // Handle unhandled promise rejections from the IIFE
      console.error('[SCREENSHOT] Unhandled promise rejection:', err instanceof Error ? err.message : String(err));
    });
    return true;
  }

  // Navigate to URL
  if (request.type === 'NAVIGATE') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.update(tabId, { url: request.url, active: !!request.tabId }); // If explicit tabId, activate it
          sendResponse({ success: true, url: request.url });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Go back
  if (request.type === 'GO_BACK') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.goBack(tabId);
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  // Go forward
  if (request.type === 'GO_FORWARD') {
    (async () => {
      try {
        let tabId = request.tabId;
        if (!tabId) {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs[0]?.id;
        }

        if (tabId) {
          await chrome.tabs.goForward(tabId);
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'No active tab found' });
        }
      } catch (error) {
        sendResponse({ success: false, error: (error as Error).message });
      }
    })();
    return true;
  }

  if (request.type === 'EXECUTE_SCRIPT') {
    sendResponse({
      success: false,
      error: 'EXECUTE_SCRIPT is disabled for security reasons. Use content script messaging instead.'
    });
    return true;
  }

  // Get bookmarks
  if (request.type === 'GET_BOOKMARKS') {
    chrome.bookmarks.getTree((bookmarkTree) => {
      sendResponse({ bookmarks: bookmarkTree });
    });
    return true;
  }

  // Store in memory
  if (request.type === 'STORE_MEMORY') {
    const { key, value } = request;
    memory.sessionData[key] = value;
    chrome.storage.local.set({ browserMemory: memory });
    sendResponse({ success: true });
    return true;
  }

  // Page loaded notification from content script
  if (request.type === 'PAGE_LOADED') {
    console.log('Page loaded:', request.url);
    return false;
  }
});

console.log('Atlas background service worker loaded');
