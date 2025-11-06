// Force rebuild - Test button added
import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Settings, MCPClient, Message, ContextUsage, ChatSession } from './types';
import { GeminiResponseSchema } from './types';
import { stepCountIs } from 'ai';
import { streamWithLocalLLMBrowserTools } from './localBrowserTools';
import { runAllTests, type TestResult } from './browserTests';
import { estimateTokenUsage } from './browserToolsCommon';
import { detectModelType } from './tokenCounter';
import { ConfirmationModal } from './ConfirmationModal';
import { ContextUsageBar } from './ContextUsageBar';
import { LLMMetricsPanel } from './LLMMetricsPanel';
import { ModelSelector } from './ModelSelector';
import { useLLMMetrics } from './useLLMMetrics';
import { CitationFormatter, type Citation } from './CitationFormatter';
import { QuickActions, type QuickAction } from './QuickActions';
import { CommandPalette, type Command } from './CommandPalette';
import { TemplateManager } from './TemplateManager';
import { AutomateTab, type AutomationJob } from './AutomateTab';
import { FileAttachmentsInline, type AttachedFile } from './FileAttachmentsInline';

// Custom component to handle link clicks - opens in new tab
const LinkComponent = ({ href, children }: { href?: string; children?: React.ReactNode }) => {
  const handleLinkClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
      chrome.tabs.create({ url: href });
    }
  };

  return (
    <a
      href={href}
      onClick={handleLinkClick}
      style={{ color: '#2563eb', textDecoration: 'underline', cursor: 'pointer' }}
      title={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
};

// Component to parse and display assistant messages with better formatting
const MessageParser = ({ content }: { content: string }) => {
  // First, split by inline screenshots
  const parts = content.split(/(\[INLINE_SCREENSHOT:.*?\])/);
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {parts.map((part, idx) => {
        // Check if this part is an inline screenshot
        const screenshotMatch = part.match(/\[INLINE_SCREENSHOT:(.*?)\]/);
        if (screenshotMatch) {
          const screenshotUrl = screenshotMatch[1];
          return (
            <div key={idx} style={{ marginTop: '8px', marginBottom: '8px' }}>
              <img
                src={screenshotUrl}
                alt="Screenshot"
                onClick={() => {
                  // Open in new tab
                  const newTab = window.open();
                  if (newTab) {
                    newTab.document.write(`
                      <html>
                        <head>
                          <title>Screenshot</title>
                          <style>
                            body { margin: 0; background: #000; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
                            img { max-width: 100%; max-height: 100vh; object-fit: contain; }
                          </style>
                        </head>
                        <body><img src="${screenshotUrl}" alt="Screenshot" /></body>
                      </html>
                    `);
                  }
                }}
                style={{
                  maxWidth: '100%',
                  border: '1px solid #444',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s',
                  display: 'block'
                }}
                onMouseEnter={(e) => {
                  (e.target as HTMLImageElement).style.borderColor = '#888';
                }}
                onMouseLeave={(e) => {
                  (e.target as HTMLImageElement).style.borderColor = '#444';
                }}
              />
              <div style={{
                fontSize: '11px',
                color: '#6b7280',
                marginTop: '4px',
                fontStyle: 'italic',
                textAlign: 'center'
              }}>
                🔍 Click to view full size
              </div>
            </div>
          );
        }
        
        // Regular text content - split into sections
        if (!part.trim()) return null;
        
        const sections = part
          .split(/\n\n+/)
          .map((section) => section.trim())
          .filter((section) => section.length > 0);

        // If only one section or very short content, just return as-is
        if (sections.length <= 1 || part.length < 150) {
          return (
            <div key={idx}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: LinkComponent as any }}>
                {part}
              </ReactMarkdown>
            </div>
          );
        }

        // Display each section separately
        return (
          <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {sections.map((section, secIdx) => (
              <div
                key={secIdx}
                style={{
                  padding: '10px 12px',
                  backgroundColor: '#2d2d2d',
                  borderLeft: '3px solid #4d4d4d',
                  borderRadius: '4px',
                }}
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: LinkComponent as any }}>
                  {section}
                </ReactMarkdown>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// START OF HARPA-INSPIRED FEATURES
// ============================================================================
// This section includes features inspired by HARPA AI:
// - Quick Actions panel (command launcher with one-click tasks)
// - Keyboard shortcuts and command palette (Alt+A, Alt+V, / commands)
// - Command templates with variable injection ({{page}}, {{text}}, etc.)
// - Drag-and-drop attachments (images/PDFs)
// - Automate tab for recurring jobs and scheduled tasks
// - Multi-provider model switcher UI
// See harpa-comparison.md for detailed feature comparison and roadmap
// ============================================================================

function ChatSidebar() {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [browserToolsEnabled, setBrowserToolsEnabled] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showBrowserToolsWarning, setShowBrowserToolsWarning] = useState(false);
  const [isUserScrolled, setIsUserScrolled] = useState(false);
  const [viewportInfo, setViewportInfo] = useState<{
    viewport: { width: number; height: number };
    screenshot: { width: number; height: number };
    monitor: { width: number; height: number };
    sidebar: number;
  } | null>(null);
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [contextUsage, setContextUsage] = useState<ContextUsage | null>(null);
  const [actualTokenUsage, setActualTokenUsage] = useState<{
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null>(null);
  const [confirmationRequest, setConfirmationRequest] = useState<{
    action: string;
    params: any;
    pageUrl: string;
    screenshot?: string;
    resolve: (confirmed: boolean) => void;
  } | null>(null);
  const [sessionModel, setSessionModel] = useState<string>('auto'); // Per-session model override (Improvement #7)
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false); // Command palette state
  const [showTemplateManager, setShowTemplateManager] = useState(false); // Template manager state
  const [activeTab, setActiveTab] = useState<'chat' | 'automate'>('chat'); // Tab state (chat vs automate)
  const [attachments, setAttachments] = useState<AttachedFile[]>([]); // File attachments state
  const { metrics, recordRequest, resetMetrics, checkEndpointHealth} = useLLMMetrics(); // Improvement #7
  const abortControllerRef = useRef<AbortController | null>(null);
  const testAbortControllerRef = useRef<AbortController | null>(null);
  const mcpClientRef = useRef<MCPClient | null>(null);
  const mcpToolsRef = useRef<Record<string, unknown> | null>(null);
  const listenerAttachedRef = useRef(false);
  const settingsHashRef = useRef('');
  const mcpInitPromiseRef = useRef<Promise<void> | null>(null);
  const composioSessionRef = useRef<{ expiresAt: number } | null>(null);
  const confirmationLogRef = useRef<Array<{
    action: string;
    params: any;
    pageUrl: string;
    timestamp: number;
    approved: boolean;
    screenshot?: string;
  }>>([]);

  const executeTool = async (toolName: string, parameters: any, retryCount = 0): Promise<any> => {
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
              const result = await executeTool(toolName, parameters, retryCount + 1);
              resolve(result);
            } catch (error) {
              reject(error);
            }
          }, RETRY_DELAY);
        } else {
          // Return response as-is (could be success or error)
          resolve(response);
        }
      };
      
      if (toolName === 'screenshot') {
        chrome.runtime.sendMessage({ type: 'TAKE_SCREENSHOT' }, handleResponse);
      } else if (toolName === 'click') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'click',
          selector: parameters.selector,
          coordinates: parameters.x !== undefined ? { x: parameters.x, y: parameters.y } : undefined
        }, handleResponse);
      } else if (toolName === 'type') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'fill',
          target: parameters.selector,
          value: parameters.text
        }, handleResponse);
      } else if (toolName === 'scroll') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'scroll',
          direction: parameters.direction,
          target: parameters.selector,
          amount: parameters.amount
        }, handleResponse);
      } else if (toolName === 'getPageContext') {
        chrome.runtime.sendMessage({ type: 'GET_PAGE_CONTEXT' }, handleResponse);
      } else if (toolName === 'navigate') {
        chrome.runtime.sendMessage({ type: 'NAVIGATE', url: parameters.url }, handleResponse);
      } else if (toolName === 'getBrowserHistory') {
        chrome.runtime.sendMessage({ 
          type: 'GET_HISTORY',
          query: parameters.query,
          maxResults: parameters.maxResults
        }, handleResponse);
      } else if (toolName === 'pressKey') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'press_key',
          key: parameters.key
        }, handleResponse);
      } else if (toolName === 'clearInput') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'clear_input'
        }, handleResponse);
      } else if (toolName === 'keyCombo') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'key_combination',
          keys: parameters.keys
        }, handleResponse);
      } else if (toolName === 'hover') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'hover',
          coordinates: { x: parameters.x, y: parameters.y }
        }, handleResponse);
      } else if (toolName === 'dragDrop') {
        chrome.runtime.sendMessage({ 
          type: 'EXECUTE_ACTION', 
          action: 'drag_drop',
          coordinates: { x: parameters.x, y: parameters.y },
          destination: { x: parameters.destination_x, y: parameters.destination_y }
        }, handleResponse);
      } else {
        reject(new Error(`Unknown tool: ${toolName}`));
      }
    });
  };

  const loadSettings = async (forceRefresh = false) => {
    console.log('⚙️ [Settings] Loading settings...', { forceRefresh });
    chrome.storage.local.get(['atlasSettings'], async (result) => {
      console.log('⚙️ [Settings] Retrieved from storage:', result);
      if (result.atlasSettings) {
        console.log('⚙️ [Settings] Settings found:', {
          provider: result.atlasSettings.provider,
          localLLMEndpoint: result.atlasSettings.localLLMEndpoint,
          model: result.atlasSettings.model,
          hasApiKey: !!result.atlasSettings.apiKey,
        });
        setSettings(result.atlasSettings);

        const settingsHash = JSON.stringify(result.atlasSettings);
        const hasSettingsChanged = forceRefresh || settingsHash !== settingsHashRef.current;

        if (hasSettingsChanged && result.atlasSettings.composioApiKey) {
          settingsHashRef.current = settingsHash;

          try {
            const { initializeComposioToolRouter } = await import('./tools');
            const toolRouterSession = await initializeComposioToolRouter(
              result.atlasSettings.composioApiKey
            );

            composioSessionRef.current = { expiresAt: toolRouterSession.expiresAt };

            chrome.storage.local.set({
              composioSessionId: toolRouterSession.sessionId,
              composioChatMcpUrl: toolRouterSession.chatSessionMcpUrl,
              composioToolRouterMcpUrl: toolRouterSession.toolRouterMcpUrl,
            });
          } catch (error) {
            console.error('Failed to initialize Composio:', error);
          }
        }
      } else {
        setShowSettings(true);
      }
    });
  };

  useEffect(() => {
    // Load settings on mount
    loadSettings();

    // Attach settings update listener only once to prevent duplicates
    if (!listenerAttachedRef.current) {
      const handleMessage = (request: any) => {
        if (request.type === 'SETTINGS_UPDATED') {
          console.log('Settings updated, refreshing...');
          loadSettings();
        }
      };

      chrome.runtime.onMessage.addListener(handleMessage);
      listenerAttachedRef.current = true;

      // Cleanup listener on unmount
      return () => {
        chrome.runtime.onMessage.removeListener(handleMessage);
        listenerAttachedRef.current = false;
      };
    }
  }, []);

  // Load sessions on mount (after settings are loaded)
  useEffect(() => {
    if (settings) {
      loadSessions();
    }
  }, [settings]);

  // Auto-save current session whenever messages or browserToolsEnabled changes
  useEffect(() => {
    if (currentSessionId && messages.length > 0) {
      saveCurrentSession();
    }
  }, [messages, browserToolsEnabled]);

  // Listen for keyboard commands from background
  useEffect(() => {
    const handleKeyboardCommand = (message: any) => {
      if (message.type === 'KEYBOARD_COMMAND') {
        console.log('[Sidepanel] Keyboard command received:', message.command);

        switch (message.command) {
          case 'command-palette':
            setShowCommandPalette(true);
            break;
          case 'quick-screenshot':
            handleQuickAction({
              id: 'screenshot',
              title: 'Capture View',
              description: 'Take a screenshot',
              icon: '📸',
              prompt: 'Take a screenshot of the current page',
              requiresBrowserTools: true
            });
            break;
          case 'toggle-browser-tools':
            setBrowserToolsEnabled(prev => !prev);
            break;
        }
      }
    };

    chrome.runtime.onMessage.addListener(handleKeyboardCommand);

    // Also listen for Alt+K directly in the sidepanel
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'k') {
        e.preventDefault();
        setShowCommandPalette(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      chrome.runtime.onMessage.removeListener(handleKeyboardCommand);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [browserToolsEnabled]);

  const openSettings = () => {
    chrome.runtime.openOptionsPage();
  };

  const isComposioSessionExpired = (): boolean => {
    if (!composioSessionRef.current) return true;
    return Date.now() > composioSessionRef.current.expiresAt;
  };

  const ensureApiKey = (): string => {
    if (!settings?.apiKey && settings?.provider === 'google') {
      throw new Error('Google API key not configured. Please add it in Settings.');
    }
    // For local LLM, API key is optional
    return settings?.apiKey || '';
  };

  const ensureLocalEndpoint = (): string => {
    console.log('🔍 [Local LLM] Checking endpoint configuration...');
    console.log('🔍 [Local LLM] Settings object:', settings);
    console.log('🔍 [Local LLM] localLLMEndpoint value:', settings?.localLLMEndpoint);
    
    if (!settings?.localLLMEndpoint) {
      console.error('❌ [Local LLM] Endpoint not configured!');
      throw new Error('Local LLM endpoint not configured. Please add it in Settings.');
    }
    
    let endpoint = settings.localLLMEndpoint.trim();
    
    // Auto-append /v1/chat/completions if the endpoint doesn't include it
    // This helps users who just enter the base URL (e.g., http://localhost:1234)
    if (!endpoint.includes('/v1/chat/completions') && !endpoint.includes('/chat/completions')) {
      console.log('🔧 [Local LLM] Endpoint missing /v1/chat/completions, appending automatically');
      // Remove trailing slash if present, then append the path
      endpoint = endpoint.replace(/\/$/, '') + '/v1/chat/completions';
      console.log('🔧 [Local LLM] Updated endpoint:', endpoint);
    }
    
    console.log('✅ [Local LLM] Final endpoint:', endpoint);
    return endpoint;
  };

  const ensureModel = (): string => {
    if (!settings?.model && settings?.provider !== 'local') {
      throw new Error('AI model not configured. Please select a model in Settings.');
    }
    // For local LLM, model is optional (can be auto-detected)
    return settings?.model || 'auto';
  };

  const toggleBrowserTools = async () => {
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

    if (newValue) {
      // Clear MCP cache when enabling browser tools
      if (mcpClientRef.current) {
        try {
          await mcpClientRef.current.close();
        } catch (error) {
          console.error('Error closing MCP client:', error);
        }
      }
      mcpClientRef.current = null;
      mcpToolsRef.current = null;
      setShowBrowserToolsWarning(false);
    }
  };

  const fetchViewportInfo = async () => {
    try {
      // Get current tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        alert('⚠️ No active tab found');
        return;
      }

      // Get viewport dimensions from page context
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_CONTEXT' }, async (pageContext) => {
        if (chrome.runtime.lastError || !pageContext || !pageContext.viewport) {
          alert('⚠️ Could not get viewport info\n\nMake sure you\'re on a regular webpage (not chrome:// or extension pages)');
          return;
        }

        const viewport = pageContext.viewport;

        // Capture screenshot to validate dimensions
        const screenshotDataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });

        // Extract screenshot dimensions
        const img = new Image();
        img.onload = () => {
          const screenshotDims = { width: img.width, height: img.height };
          const monitorDims = { width: window.screen.width, height: window.screen.height };
          const sidebarWidth = monitorDims.width - viewport.width;

          setViewportInfo({
            viewport: { width: viewport.width, height: viewport.height },
            screenshot: screenshotDims,
            monitor: monitorDims,
            sidebar: sidebarWidth
          });

          // Show detailed popup
          const match = Math.abs(screenshotDims.width - viewport.width) <= 1 &&
                       Math.abs(screenshotDims.height - viewport.height) <= 1;

          alert(
            `📐 Viewport Information\n\n` +
            `Monitor: ${monitorDims.width}x${monitorDims.height}\n` +
            `Sidebar Width: ~${sidebarWidth}px\n` +
            `Viewport (reported): ${viewport.width}x${viewport.height}\n` +
            `Screenshot (actual): ${screenshotDims.width}x${screenshotDims.height}\n` +
            `Device Pixel Ratio: ${viewport.devicePixelRatio}\n` +
            `Scroll Position: (${viewport.scrollX}, ${viewport.scrollY})\n\n` +
            `${match ? '✓ Dimensions match!' : '⚠️ Dimension mismatch detected!'}`
          );
        };
        img.src = screenshotDataUrl;
      });
    } catch (error) {
      console.error('Error fetching viewport info:', error);
      alert(`❌ Error: ${error}`);
    }
  };

  const stop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsLoading(false);
    }
  };

  // ===== SESSION MANAGEMENT =====
  
  // Load all sessions from storage
  const loadSessions = async () => {
    try {
      const result = await chrome.storage.local.get(['chatSessions', 'currentSessionId']);
      const loadedSessions = result.chatSessions || [];
      let sessionId = result.currentSessionId;

      // If no sessions exist, create a new one
      if (loadedSessions.length === 0) {
        const newSession: ChatSession = {
          id: Date.now().toString(),
          title: 'New Chat',
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          browserToolsEnabled: false,
          settings: settings ? {
            provider: settings.provider,
            model: settings.model
          } : undefined
        };
        sessionId = newSession.id;
        loadedSessions.push(newSession);
        await chrome.storage.local.set({ 
          chatSessions: loadedSessions,
          currentSessionId: sessionId
        });
      }

      setSessions(loadedSessions);
      
      // Load current session
      if (sessionId) {
        const currentSession = loadedSessions.find((s: ChatSession) => s.id === sessionId);
        if (currentSession) {
          setCurrentSessionId(sessionId);
          setMessages(currentSession.messages);
          setBrowserToolsEnabled(currentSession.browserToolsEnabled);
        }
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  };

  // Save current session
  const saveCurrentSession = async () => {
    if (!currentSessionId) return;

    try {
      const updatedSessions = sessions.map(s => {
        if (s.id === currentSessionId) {
          // Generate title from first user message if still "New Chat"
          let title = s.title;
          if (title === 'New Chat' && messages.length > 0) {
            const firstUserMsg = messages.find(m => m.role === 'user');
            if (firstUserMsg) {
              title = firstUserMsg.content.slice(0, 50) + (firstUserMsg.content.length > 50 ? '...' : '');
            }
          }

          return {
            ...s,
            title,
            messages,
            updatedAt: Date.now(),
            browserToolsEnabled,
            settings: settings ? {
              provider: settings.provider,
              model: settings.model
            } : undefined
          };
        }
        return s;
      });

      setSessions(updatedSessions);
      await chrome.storage.local.set({ chatSessions: updatedSessions });
    } catch (error) {
      console.error('Failed to save session:', error);
    }
  };

  // Create new session
  const createNewSession = async () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      browserToolsEnabled: false,
      settings: settings ? {
        provider: settings.provider,
        model: settings.model
      } : undefined
    };

    const updatedSessions = [...sessions, newSession];
    setSessions(updatedSessions);
    setCurrentSessionId(newSession.id);
    setMessages([]);
    setBrowserToolsEnabled(false);
    setInput('');
    setShowBrowserToolsWarning(false);
    setActualTokenUsage(null); // Reset token usage for new session

    await chrome.storage.local.set({
      chatSessions: updatedSessions,
      currentSessionId: newSession.id
    });

    // Close MCP client if open
    if (mcpClientRef.current) {
      try {
        await mcpClientRef.current.close();
      } catch (e) {
        // Silent fail
      }
      mcpClientRef.current = null;
      mcpToolsRef.current = null;
    }
  };

  // Switch to a different session
  const switchSession = async (sessionId: string) => {
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;

    setCurrentSessionId(sessionId);
    setMessages(session.messages);
    setBrowserToolsEnabled(session.browserToolsEnabled);
    setInput('');
    setShowBrowserToolsWarning(false);
    setActualTokenUsage(null); // Reset token usage when switching sessions

    await chrome.storage.local.set({ currentSessionId: sessionId });

    // Close MCP client when switching
    if (mcpClientRef.current) {
      try {
        await mcpClientRef.current.close();
      } catch (e) {
        // Silent fail
      }
      mcpClientRef.current = null;
      mcpToolsRef.current = null;
    }
  };

  // Delete a session
  const deleteSession = async (sessionId: string) => {
    // Don't allow deleting the last session
    if (sessions.length <= 1) {
      return;
    }

    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;

    // Confirm deletion
    const confirmed = confirm(`Delete chat "${session.title}"?\n\nThis action cannot be undone.`);
    if (!confirmed) return;

    const updatedSessions = sessions.filter(s => s.id !== sessionId);

    // If deleting current session, switch to another or create new
    if (sessionId === currentSessionId) {
      if (updatedSessions.length > 0) {
        await switchSession(updatedSessions[0].id);
      } else {
        await createNewSession();
        return;
      }
    }

    setSessions(updatedSessions);
    await chrome.storage.local.set({ chatSessions: updatedSessions });
  };

  const newChat = async () => {
    // Use session management to create new chat
    await createNewSession();
    
    // Reset actual token usage for new chat
    setActualTokenUsage(null);
    
    // Reinitialize Composio session if API key present
    if (settings?.composioApiKey) {
      try {
        const { initializeComposioToolRouter } = await import('./tools');
        const toolRouterSession = await initializeComposioToolRouter(
          settings.composioApiKey
        );
        
        chrome.storage.local.set({ 
          composioSessionId: toolRouterSession.sessionId,
          composioChatMcpUrl: toolRouterSession.chatSessionMcpUrl,
          composioToolRouterMcpUrl: toolRouterSession.toolRouterMcpUrl,
        });
        
        console.log('New Composio session created:', toolRouterSession.sessionId);
      } catch (error) {
        console.error('Failed to create new Composio session:', error);
      }
    }
  };

  const streamWithGeminiComputerUse = async (messages: Message[]) => {
    try {
      const apiKey = ensureApiKey();

      // Add initial assistant message
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '',
      };
      setMessages(prev => [...prev, assistantMessage]);

      // Get initial screenshot with retry logic
      let screenshot = await executeTool('screenshot', {});

      if (!screenshot?.screenshot) {
        const errorMsg = screenshot?.error || 'Unknown error capturing screenshot';
        console.error('❌ Screenshot failed. Full response:', JSON.stringify(screenshot, null, 2));
        throw new Error(`Failed to capture screenshot: ${errorMsg}`);
      }
      
      // Prepare conversation history
      const contents: any[] = [];
      
      // Add message history
      for (const msg of messages) {
        if (msg.role === 'user') {
          contents.push({
            role: 'user',
            parts: [{ text: msg.content }]
          });
        } else {
          contents.push({
            role: 'model',
            parts: [{ text: msg.content }]
          });
        }
      }
      
      if (screenshot && screenshot.screenshot) {
        const lastUserContent = contents[contents.length - 1];
        if (lastUserContent && lastUserContent.role === 'user') {
          lastUserContent.parts.push({
            inline_data: {
              mime_type: 'image/png',
              data: screenshot.screenshot.split(',')[1]
            }
          });
        }
      }

      let responseText = '';
      const maxTurns = 30;

      const systemInstruction = `You are a browser automation assistant with ONLY browser control capabilities.

CRITICAL: You can ONLY use the computer_use tool functions for browser automation. DO NOT attempt to call any other functions like print, execute, or any programming functions.

AVAILABLE ACTIONS (computer_use tool only):
- click / click_at: Click at coordinates
- type_text_at: Type text (optionally with press_enter)
- scroll / scroll_down / scroll_up: Scroll the page
- navigate: Navigate to a URL
- wait / wait_5_seconds: Wait for page load

GUIDELINES:
1. NAVIGATION: Use 'navigate' function to go to websites
   Example: navigate({url: "https://www.reddit.com"})

2. INTERACTION: Use coordinates from the screenshot you see
   - Click at coordinates to interact with elements
   - Type text at coordinates to fill forms

3. NO HALLUCINATING: Only use the functions listed above. Do NOT invent or call functions like print(), execute(), or any code functions.

4. EFFICIENCY: Complete tasks in fewest steps possible.`;

      for (let turn = 0; turn < maxTurns; turn++) {
        if (abortControllerRef.current?.signal.aborted) {
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              lastMsg.content += '\n\n🛑 **Stopped by user**';
            }
            return updated;
          });
          return; // Exit the agent loop
        }

        console.log(`\n--- Turn ${turn + 1}/${maxTurns} ---`);

        const requestBody = {
          contents,
          tools: [{
            computer_use: {
              environment: 'ENVIRONMENT_BROWSER'
            }
          }],
          systemInstruction: {
            parts: [{ text: systemInstruction }]
          },
          generationConfig: {
            temperature: 1.0,
          },
          safetySettings: [
            {
              category: 'HARM_CATEGORY_HARASSMENT',
              threshold: 'BLOCK_NONE'
            },
            {
              category: 'HARM_CATEGORY_HATE_SPEECH',
              threshold: 'BLOCK_NONE'
            },
            {
              category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
              threshold: 'BLOCK_NONE'
            },
            {
              category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
              threshold: 'BLOCK_NONE'
            }
          ]
        };
        
        // Create abort controller with timeout
        const abortController = new AbortController();
        const timeoutId = setTimeout(() => abortController.abort(), 60000); // 60 second timeout
        
        // Always use computer-use model for browser tools
        const computerUseModel = 'gemini-2.5-computer-use-preview-10-2025';

        let response;
        try {
          response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${computerUseModel}:generateContent?key=${apiKey}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(requestBody),
              signal: abortController.signal,
            }
          );
        } finally {
          clearTimeout(timeoutId);
        }
        
        if (!response.ok) {
          let errorDetails;
          try {
            errorDetails = await response.json();
            console.error('❌ Gemini API Error Response:', JSON.stringify(errorDetails, null, 2));
          } catch (e) {
            console.error('❌ Failed to parse error response:', e);
            errorDetails = { statusText: response.statusText };
          }

          const errorMessage = errorDetails?.error?.message || `API request failed with status ${response.status}: ${response.statusText}`;
          console.error('❌ Full error details:', errorDetails);

          throw new Error(errorMessage);
        }
        
        const data = await response.json();

        // Validate response structure with Zod
        let validatedData;
        try {
          validatedData = GeminiResponseSchema.parse(data);
        } catch (validationError) {
          console.error('❌ Gemini API response failed validation:', validationError);
          throw new Error(`Invalid Gemini API response format: ${(validationError as any).message}`);
        }

        // Check for safety blocks and prompt feedback
        if (validatedData.promptFeedback?.blockReason) {
          const blockReason = validatedData.promptFeedback.blockReason;
          console.error('🚫 Request blocked by safety filter:', blockReason);

          // Show detailed error to user
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              lastMsg.content = `⚠️ **Safety Filter Blocked Request**\n\nReason: ${blockReason}\n\nThis request was blocked by Gemini's safety filters. Try:\n- Using a different webpage\n- Simplifying your request\n- Avoiding sensitive actions\n\nFull response:\n\`\`\`json\n${JSON.stringify(validatedData, null, 2)}\n\`\`\``;
            }
            return updated;
          });
          return; // Exit the loop
        }

        const candidate = validatedData.candidates?.[0];

        if (!candidate) {
          console.error('❌ No candidate in response. Full response:', JSON.stringify(data, null, 2));
          throw new Error(`No candidate in Gemini response. Finish reason: ${data.candidates?.[0]?.finishReason || 'unknown'}. Full response: ${JSON.stringify(data)}`);
        }

        // Check if candidate has safety response requiring confirmation
        const safetyResponse = candidate.safetyResponse;
        if (safetyResponse?.requireConfirmation) {
          // Show confirmation dialog to user
          const confirmMessage = safetyResponse.message || 'This action requires confirmation. Do you want to proceed?';
          const userConfirmed = window.confirm(`🔒 Human Confirmation Required\n\n${confirmMessage}\n\nProceed with this action?`);

          if (!userConfirmed) {
            setMessages(prev => {
              const updated = [...prev];
              const lastMsg = updated[updated.length - 1];
              if (lastMsg && lastMsg.role === 'assistant') {
                lastMsg.content += '\n\n❌ Action cancelled by user.';
              }
              return updated;
            });
            return; // Exit the loop
          }

          // Add confirmation to conversation
          contents.push({
            role: 'user',
            parts: [{ text: 'CONFIRMED: User approved this action. Please proceed.' }]
          });

          // Continue to next iteration to re-run with confirmation
          continue;
        }

        // Add model response to conversation
        contents.push(candidate.content);

        // Check if there are function calls
        const parts = candidate.content?.parts || [];
        const hasFunctionCalls = parts.some((p: any) => 'functionCall' in p && p.functionCall);

        if (!hasFunctionCalls) {
          // No more actions - task complete
          for (const part of parts) {
            if ('text' in part && typeof part.text === 'string') {
              responseText += part.text;
            }
          }
          break;
        }

        // Execute function calls
        const functionResponses: any[] = [];

        for (const part of parts) {
          if ('text' in part && typeof part.text === 'string') {
            responseText += part.text + '\n';
          } else if ('functionCall' in part && part.functionCall) {
            // Check if user clicked stop button
            if (abortControllerRef.current?.signal.aborted) {
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  lastMsg.content = responseText + '\n\n🛑 **Stopped by user**';
                }
                return updated;
              });
              return; // Exit the agent loop
            }

            const funcName = part.functionCall.name;
            const funcArgs = part.functionCall.args || {};

            responseText += `\n[Executing: ${funcName}]\n`;

            // Execute the browser action
            const result = await executeBrowserAction(funcName, funcArgs);
            
            // Wait longer after navigation actions for page to load
            const isNavigationAction = ['navigate', 'open_web_browser', 'navigate_to', 'go_to', 'click', 'click_at', 'mouse_click', 'go_back', 'back', 'go_forward', 'forward'].includes(funcName);
            if (isNavigationAction) {
              await new Promise(resolve => setTimeout(resolve, 2500)); // Wait 2.5 seconds for page to load
            } else {
              await new Promise(resolve => setTimeout(resolve, 500)); // Normal wait
            }
            
            screenshot = await executeTool('screenshot', {});
            
            if (!screenshot || !screenshot.screenshot) {
              console.warn('Failed to capture screenshot after action');
              screenshot = { screenshot: '' }; // Continue without screenshot
            }
            
            // Get current page URL and viewport dimensions (required by Gemini)
            let currentUrl = '';
            let viewportInfo = '';
            try {
              const pageInfo = await executeTool('getPageContext', {});
              currentUrl = pageInfo?.url || '';

              // Include viewport dimensions to help Gemini understand coordinate space
              if (pageInfo?.viewport) {
                viewportInfo = ` Viewport: ${pageInfo.viewport.width}x${pageInfo.viewport.height}`;
              }
            } catch (error) {
              console.warn('Failed to get page URL:', error);
            }

            // Build function response with URL and viewport info (required by Gemini)
            const functionResponse: any = {
              name: funcName,
              response: {
                ...result,
                url: currentUrl,  // Gemini requires this
                viewport_info: viewportInfo,
                success: result.success !== false
              }
            };
            
            functionResponses.push(functionResponse);
            
            // Update UI
            setMessages(prev => {
              const updated = [...prev];
              const lastMsg = updated[updated.length - 1];
              if (lastMsg && lastMsg.role === 'assistant') {
                lastMsg.content = responseText;
              }
              return updated;
            });
          }
        }
        
        // Add function responses back to conversation with new screenshot
        if (functionResponses.length > 0) {
          const userParts: any[] = functionResponses.map(fr => ({
            function_response: fr
          }));
          
          // Add new screenshot
          if (screenshot && screenshot.screenshot) {
            userParts.push({
              inline_data: {
                mime_type: 'image/png',
                data: screenshot.screenshot.split(',')[1]
              }
            });
          }
          
          contents.push({
            role: 'user',
            parts: userParts
          });
        }
      }
      
      // Final update
      setMessages(prev => {
        const updated = [...prev];
        const lastMsg = updated[updated.length - 1];
        if (lastMsg && lastMsg.role === 'assistant') {
          lastMsg.content = responseText || 'Task completed';
        }
        return updated;
      });
      
    } catch (error: any) {
      console.error('❌ Error with Gemini Computer Use:');
      console.error('Error name:', error?.name);
      console.error('Error message:', error?.message);
      console.error('Error stack:', error?.stack);
      console.error('Full error object:', error);
      throw error;
    }
  };

  // Scale coordinates from Gemini's 1000x1000 grid to actual viewport
  const scaleCoordinates = async (x: number, y: number) => {
    try {
      // Get actual viewport dimensions
      const pageInfo = await executeTool('getPageContext', {});
      const viewportWidth = pageInfo?.viewport?.width || 1440;
      const viewportHeight = pageInfo?.viewport?.height || 900;

      // Gemini uses 1000x1000 normalized coordinates
      const scaledX = Math.round((x / 1000) * viewportWidth);
      const scaledY = Math.round((y / 1000) * viewportHeight);
      return { x: scaledX, y: scaledY };
    } catch (error) {
      console.error('Failed to scale coordinates:', error);
      // Fallback to original coordinates if scaling fails
      return { x, y };
    }
  };

  const requiresUserConfirmation = async (functionName: string, args: any): Promise<boolean> => {
    let pageContext: any = {};
    try {
      pageContext = await executeTool('getPageContext', {});
    } catch (e) {
      console.warn('Could not get page context');
    }

    const url = pageContext?.url?.toLowerCase() || '';
    const pageText = pageContext?.text?.toLowerCase() || '';

    const alwaysConfirm = ['key_combination'];

    const isSensitivePage =
      url.includes('checkout') ||
      url.includes('payment') ||
      url.includes('login') ||
      url.includes('signin') ||
      url.includes('admin') ||
      url.includes('delete') ||
      url.includes('remove') ||
      pageText.includes('checkout') ||
      pageText.includes('payment') ||
      pageText.includes('purchase') ||
      pageText.includes('confirm order') ||
      pageText.includes('delete') ||
      pageText.includes('remove account');

    const isSensitiveInput = functionName.includes('type') && (
      args.text?.toLowerCase().includes('password') ||
      args.text?.match(/\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}/) ||
      pageText.includes('credit card') ||
      pageText.includes('cvv') ||
      pageText.includes('social security')
    );

    const isFormSubmission = functionName === 'type_text_at' && args.press_enter === true;

    if (alwaysConfirm.includes(functionName) || isSensitivePage || isSensitiveInput || isFormSubmission) {
      const confirmMessage = `🔒 Confirm Action\n\nAction: ${functionName}\nPage: ${url}` +
        `${isSensitivePage ? '\n⚠️ Sensitive page' : ''}` +
        `${isSensitiveInput ? '\n⚠️ Sensitive data' : ''}` +
        `${isFormSubmission ? '\n⚠️ Form submission' : ''}\n\nProceed?`;
      return window.confirm(confirmMessage);
    }

    return false;
  };

  const executeBrowserAction = async (functionName: string, args: any) => {
    const userConfirmed = await requiresUserConfirmation(functionName, args);

    if (!userConfirmed && (
      ['key_combination'].includes(functionName) ||
      functionName.includes('type') ||
      functionName === 'type_text_at'
    )) {
      return { success: false, error: 'Action cancelled by user', userCancelled: true };
    }

    switch (functionName) {
      case 'click':
      case 'click_at':
      case 'mouse_click':
        // Scale coordinates from Gemini's 1000x1000 grid to actual viewport
        const clickCoords = await scaleCoordinates(
          args.x || args.coordinate?.x || 0,
          args.y || args.coordinate?.y || 0
        );
        return await executeTool('click', clickCoords);
      
      case 'type':
      case 'type_text':
      case 'keyboard_input':
      case 'input_text':
        return await executeTool('type', { 
          selector: 'input:focus, textarea:focus, [contenteditable="true"]:focus', 
          text: args.text || args.input || args.content
        });
      
      case 'scroll':
      case 'scroll_down':
      case 'scroll_up':
      case 'mouse_scroll':
        const direction = functionName === 'scroll_up' ? 'up' : 
                         functionName === 'scroll_down' ? 'down' : 
                         args.direction || 'down';
        return await executeTool('scroll', { 
          direction,
          amount: args.amount || args.pixels || args.delta || 500
        });
      
      case 'navigate':
      case 'open_web_browser':
      case 'navigate_to':
      case 'go_to':
        return await executeTool('navigate', { 
          url: args.url || args.address || args.uri
        });
      
      case 'get_screenshot':
      case 'take_screenshot':
      case 'screenshot':
        return await executeTool('screenshot', {});
      
      case 'get_page_info':
      case 'get_url':
      case 'get_page_content':
        return await executeTool('getPageContext', {});
      
      case 'wait':
      case 'sleep':
      case 'delay':
        const waitTime = (args.seconds || args.milliseconds / 1000 || 1) * 1000;
        await new Promise(resolve => setTimeout(resolve, waitTime));
        return { success: true, message: `Waited ${waitTime}ms` };
      
      case 'press_key':
      case 'key_press':
        // Handle special keys like Enter, Tab, etc.
        return await executeTool('type', { 
          selector: 'input:focus, textarea:focus, [contenteditable="true"]:focus', 
          text: args.key || args.keyCode
        });
      
      case 'type_text_at':
        // Type text at coordinates (click first, then type)
        // This mimics Python's playwright keyboard.type() behavior
        if (args.x !== undefined && args.y !== undefined) {
          // Scale coordinates before clicking
          const typeCoords = await scaleCoordinates(args.x, args.y);
          await executeTool('click', typeCoords);
          // Wait for element to focus
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // Clear existing text if requested
        if (args.clear_before_typing !== false) {
          // Use keyboard shortcuts to select all and delete (like Python implementation)
          const isMac = navigator.userAgent.toUpperCase().indexOf('MAC') >= 0;
          if (isMac) {
            await executeTool('keyCombo', { keys: ['Meta', 'a'] });
          } else {
            await executeTool('keyCombo', { keys: ['Control', 'a'] });
          }
          await new Promise(resolve => setTimeout(resolve, 50));
          await executeTool('pressKey', { key: 'Delete' });
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Use keyboard_type action which simulates actual keyboard typing
        const typeResult = await new Promise<any>((resolve) => {
          chrome.runtime.sendMessage(
            {
              type: 'EXECUTE_ACTION',
              action: 'keyboard_type',
              value: args.text || args.content
            },
            (response) => {
              resolve(response);
            }
          );
        });

        // If press_enter is requested, send Enter key
        if (args.press_enter) {
          await new Promise(resolve => setTimeout(resolve, 100));
          await executeTool('pressKey', { key: 'Enter' });
        }

        return typeResult;
      
      case 'key_combination':
        // Press keyboard key combinations like ["Control", "A"] or ["Enter"]
        const keys = args.keys || [args.key] || ['Enter'];
        return await executeTool('keyCombo', { keys });
      
      case 'hover_at':
        // Hover mouse at coordinates
        const hoverCoords = await scaleCoordinates(args.x || 0, args.y || 0);
        return await executeTool('hover', hoverCoords);
      
      case 'scroll_document':
        // Scroll the entire page
        const scrollDir = args.direction || 'down';
        return await executeTool('scroll', { direction: scrollDir, amount: 800 });
      
      case 'scroll_at':
        // Scroll at specific coordinates
        return await executeTool('scroll', { 
          direction: args.direction || 'down', 
          amount: args.magnitude || 800 
        });
      
      case 'wait_5_seconds':
        await new Promise(resolve => setTimeout(resolve, 5000));
        return { success: true, message: 'Waited 5 seconds' };
      
      case 'go_back':
      case 'back':
        // Go back in browser history - properly async
        return new Promise<any>((resolve) => {
          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.id) {
              chrome.tabs.goBack(tabs[0].id);
              // Add small delay for navigation to register
              setTimeout(() => {
                resolve({ success: true, message: 'Navigated back' });
              }, 300);
            } else {
              resolve({ success: false, error: 'No active tab found' });
            }
          });
        });

      case 'go_forward':
      case 'forward':
        // Go forward in browser history - properly async
        return new Promise<any>((resolve) => {
          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.id) {
              chrome.tabs.goForward(tabs[0].id);
              // Add small delay for navigation to register
              setTimeout(() => {
                resolve({ success: true, message: 'Navigated forward' });
              }, 300);
            } else {
              resolve({ success: false, error: 'No active tab found' });
            }
          });
        });
      
      case 'search':
        // Navigate to Google search
        return await executeTool('navigate', { url: 'https://www.google.com' });
      
      case 'drag_and_drop':
        return await executeTool('dragDrop', { 
          x: args.x, 
          y: args.y, 
          destination_x: args.destination_x, 
          destination_y: args.destination_y 
        });
      
      default:
        console.warn('⚠️ Unknown Gemini function:', functionName, args);
        return { success: false, error: `Unknown function: ${functionName}`, args };
    }
  };

  // Stream with AI SDK using MCP tools
  const streamWithAISDKAndMCP = async (messages: Message[], tools: any) => {
    try {
      // Import streamText and provider SDKs
      const { streamText } = await import('ai');
      const { z } = await import('zod');

      // Import the appropriate provider SDK (only Google is supported)
      const { createGoogleGenerativeAI } = await import('@ai-sdk/google');
      const googleClient = createGoogleGenerativeAI({ apiKey: settings!.apiKey });
      const model = googleClient(settings!.model);

      // Convert messages to AI SDK format
      const aiMessages = messages.map(m => ({
        role: m.role,
        content: m.content
      }));

      // Define browser history tool
      const browserHistoryTool = {
        getBrowserHistory: {
          description: 'Get browser history. Useful for finding recently visited pages.',
          parameters: z.object({
            query: z.string().optional().describe('Search term to filter history (e.g., "github", "reddit")'),
            maxResults: z.number().optional().describe('Maximum number of results (default: 20)'),
            daysBack: z.number().optional().describe('How many days back to search (default: 7)'),
          }),
          execute: async ({ query = '', maxResults = 20, daysBack = 7 }: { query?: string; maxResults?: number; daysBack?: number }) => {
            const startTime = Date.now() - (daysBack * 24 * 60 * 60 * 1000);
            const result = await executeTool('getBrowserHistory', { query, maxResults, startTime });
            
            // Format the history results for better readability
            if (result && result.history && Array.isArray(result.history)) {
              const formatted = result.history.map((item: any) => {
                const lastVisit = item.lastVisitTime ? new Date(item.lastVisitTime).toLocaleString() : 'Unknown';
                return `• **${item.title || 'Untitled'}**\n  ${item.url}\n  Last visited: ${lastVisit}`;
              }).join('\n\n');
              
              return `Found ${result.history.length} recent pages:\n\n${formatted}`;
            }
            
            return result;
          },
        },
      };

      // Merge MCP tools with browser history tool
      const allTools = {
        ...tools,
        ...browserHistoryTool,
      };

        const result = streamText({
          model,
          tools: allTools,
          messages: aiMessages,
          stopWhen: stepCountIs(20),
          abortSignal: abortControllerRef.current?.signal,
        });

      // Add initial assistant message
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '',
      };
      setMessages(prev => [...prev, assistantMessage]);

      // Stream the response - collect full text without duplicates
      let fullText = '';
      for await (const chunk of result.textStream) {
        fullText += chunk;
        setMessages(prev => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          if (lastMsg && lastMsg.role === 'assistant') {
            // Only update if we've accumulated new text
            lastMsg.content = fullText;
          }
          return updated;
        });
      }

    } catch (error) {
      console.error('❌ Error streaming with AI SDK:', error);
      throw error;
    }
  };

  const streamLocalLLM = async (messages: Message[], signal: AbortSignal) => {
    console.log('🚀 [Local LLM] streamLocalLLM called');
    console.log('🚀 [Local LLM] Messages count:', messages.length);
    
    // Ensure endpoint is configured
    const endpoint = ensureLocalEndpoint();
    console.log('📡 [Local LLM] Using endpoint:', endpoint);
    
    const model = settings?.model && settings.model !== 'auto' && settings.model !== 'custom' 
      ? settings.model 
      : undefined; // Let endpoint auto-detect if model not specified
    
    console.log('🤖 [Local LLM] Model:', model || 'auto-detect (gpt-3.5-turbo fallback)');

    // Add initial assistant message
    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
    };
    setMessages(prev => [...prev, assistantMessage]);

    if (!messages || messages.length === 0) {
      throw new Error('No messages provided to stream');
    }

    // Convert messages to OpenAI format
    const openAIMessages = messages.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content || '',
    }));

    const requestBody: any = {
      model: model || 'gpt-3.5-turbo', // Fallback model name if not specified
      messages: openAIMessages,
      stream: true,
    };

    console.log('📦 [Local LLM] Request body:', JSON.stringify(requestBody, null, 2));

    // Add API key if provided (some local endpoints require it)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (settings?.apiKey) {
      headers['Authorization'] = `Bearer ${settings.apiKey}`;
      console.log('🔑 [Local LLM] API key provided (hidden in headers)');
    } else {
      console.log('🔓 [Local LLM] No API key provided');
    }

    console.log('🌐 [Local LLM] Making fetch request to:', endpoint);
    console.log('🌐 [Local LLM] Request method: POST');
    console.log('🌐 [Local LLM] Request headers:', headers);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal,
    });
    
    console.log('📥 [Local LLM] Response received');
    console.log('📥 [Local LLM] Response status:', response.status);
    console.log('📥 [Local LLM] Response ok:', response.ok);

    if (!response.ok) {
      console.error('❌ [Local LLM] Request failed with status:', response.status);
      let errorMessage = `Local LLM request failed with status ${response.status}`;
      try {
        const error = await response.json();
        console.error('❌ [Local LLM] Error response:', error);
        errorMessage = error.error?.message || error.message || errorMessage;
      } catch (e) {
        // If response isn't JSON, try to get text
        console.error('❌ [Local LLM] Failed to parse error as JSON, trying text:', e);
        const text = await response.text();
        console.error('❌ [Local LLM] Error text:', text);
        if (text) errorMessage = text;
      }
      throw new Error(errorMessage);
    }
    
    console.log('✅ [Local LLM] Request successful, starting to stream...');

    // Parse Server-Sent Events (SSE) stream
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      buffer += chunk;

      // Process complete lines
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;

        // SSE format: "data: {...json...}"
        if (line.startsWith('data: ')) {
          const jsonStr = line.slice(6); // Remove "data: " prefix
          
          // Skip "[DONE]" marker
          if (jsonStr.trim() === '[DONE]') continue;

          try {
            const data = JSON.parse(jsonStr);
            const delta = data.choices?.[0]?.delta;
            const content = delta?.content;

            if (content) {
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  lastMsg.content += content;
                }
                return updated;
              });
            }

            // Extract token usage if available (usually in final chunk)
            if (data.usage) {
              const usage = {
                promptTokens: data.usage.prompt_tokens || 0,
                completionTokens: data.usage.completion_tokens || 0,
                totalTokens: data.usage.total_tokens || (data.usage.prompt_tokens + data.usage.completion_tokens) || 0
              };
              setActualTokenUsage(usage);
              console.log('[Local LLM] Token usage:', usage);
            }
          } catch (e) {
            // Skip invalid JSON
            console.warn('⚠️ [Local LLM] Failed to parse SSE data:', jsonStr, e);
          }
        }
      }
    }
  };

  const streamGoogle = async (messages: Message[], signal: AbortSignal) => {
    // Ensure API credentials are available
    const apiKey = ensureApiKey();
    const model = ensureModel();

    // Add initial assistant message
    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
    };
    setMessages(prev => [...prev, assistantMessage]);

    if (!messages || messages.length === 0) {
      throw new Error('No messages provided to stream');
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: messages.map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.content || '' }],
          })),
        }),
        signal,
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Google API request failed');
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let jsonBuffer = ''; // Accumulate all data for fallback parsing
    let parsedAnyChunk = false; // Track if we successfully parsed any chunk

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        // Fallback: If no chunks were parsed (formatted JSON response), try parsing the entire buffer
        if (!parsedAnyChunk && jsonBuffer.trim()) {
          try {
            let data = JSON.parse(jsonBuffer.trim());
            // Handle array response format
            if (Array.isArray(data) && data.length > 0) {
              data = data[0];
            }
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  lastMsg.content = text;
                }
                return updated;
              });
            }
          } catch (e) {
            console.warn('Failed to parse accumulated JSON buffer:', e);
          }
        }
        break;
      }

      const chunk = decoder.decode(value, { stream: true });
      buffer += chunk;
      jsonBuffer += chunk; // Accumulate for fallback

      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;

        try {
          const json = JSON.parse(line);
          const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            parsedAnyChunk = true;
            setMessages(prev => {
              const updated = [...prev];
              const lastMsg = updated[updated.length - 1];
              if (lastMsg && lastMsg.role === 'assistant') {
                lastMsg.content += text;
              }
              return updated;
            });
          }

          // Extract token usage from Google's usageMetadata
          if (json.usageMetadata) {
            const usage = {
              promptTokens: json.usageMetadata.promptTokenCount || 0,
              completionTokens: json.usageMetadata.candidatesTokenCount || 0,
              totalTokens: json.usageMetadata.totalTokenCount || 0
            };
            setActualTokenUsage(usage);
            console.log('[Google] Token usage:', usage);
          }
        } catch (e) {
          // Skip invalid JSON (expected for formatted responses)
        }
      }
    }
  };

  // Get active tab context for Browser Tools (Improvement #2)
  const getActiveTabContext = async (): Promise<string> => {
    try {
      const tabInfo = await new Promise<{url: string, title: string}>((resolve) => {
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
  };

  // Confirmation callback for sensitive actions (Improvement #5)
  const requestActionConfirmation = async (
    action: string,
    params: any,
    pageUrl: string,
    screenshot?: string
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmationRequest({
        action,
        params,
        pageUrl,
        screenshot,
        resolve
      });
    });
  };

  const handleConfirmAction = (approved: boolean) => {
    if (confirmationRequest) {
      // Log the decision
      confirmationLogRef.current.push({
        action: confirmationRequest.action,
        params: confirmationRequest.params,
        pageUrl: confirmationRequest.pageUrl,
        timestamp: Date.now(),
        approved,
        screenshot: confirmationRequest.screenshot
      });

      // Resolve the promise
      confirmationRequest.resolve(approved);

      // Clear the request
      setConfirmationRequest(null);
    }
  };

  // Check endpoint health (Improvement #7)
  const handleCheckHealth = async () => {
    if (!settings?.localLLMEndpoint) return;

    setIsCheckingHealth(true);
    try {
      await checkEndpointHealth(settings.localLLMEndpoint);
    } catch (error) {
      console.error('[Health Check] Failed:', error);
    } finally {
      setIsCheckingHealth(false);
    }
  };

  // Handle quick action click
  const handleQuickAction = (action: QuickAction) => {
    if (isLoading || !settings) return;

    // Set the input to the action's prompt
    setInput(action.prompt);

    // Auto-submit after a brief delay to show the prompt
    setTimeout(() => {
      const form = document.querySelector('.input-form') as HTMLFormElement;
      if (form) {
        form.requestSubmit();
      }
    }, 100);
  };

  // Handle running automation job
  const handleRunAutomationJob = (job: AutomationJob) => {
    if (isLoading || !settings) return;

    // Switch to chat tab
    setActiveTab('chat');

    // Enable browser tools if required by the job
    if (job.requiresBrowserTools && !browserToolsEnabled) {
      setBrowserToolsEnabled(true);
    }

    // Set the input to the job's prompt
    setInput(job.prompt);

    // Auto-submit after a brief delay
    setTimeout(() => {
      const form = document.querySelector('.input-form') as HTMLFormElement;
      if (form) {
        form.requestSubmit();
      }
    }, 100);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Allow submission if there's input or attachments
    if ((!input.trim() && attachments.length === 0) || isLoading || !settings) return;

    // Automatically seed with tab context when Browser Tools enabled (Improvement #2)
    let enhancedInput = input;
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

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: enhancedInput,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setAttachments([]); // Clear attachments after submission
    setIsLoading(true);
    setIsUserScrolled(false); // Reset scroll state when user sends message

    abortControllerRef.current = new AbortController();

    try {
      // BROWSER TOOLS MODE - Route based on provider
      if (browserToolsEnabled) {

        // Close any existing MCP clients (not needed for browser tools)
        if (mcpClientRef.current) {
          try {
            await mcpClientRef.current.close();
          } catch (e) {
            // Silent fail
          }
          mcpClientRef.current = null;
          mcpToolsRef.current = null;
        }

        // Route to appropriate browser tools implementation
        if (settings.provider === 'local') {
          // LOCAL LLM BROWSER TOOLS
          if (!settings.localLLMEndpoint) {
            setBrowserToolsEnabled(false);
            setMessages(prev => {
              const updated = [...prev];
              const lastMsg = updated[updated.length - 1];
              if (lastMsg && lastMsg.role === 'assistant') {
                lastMsg.content = '⚠️ **Browser Tools requires a local LLM endpoint**\n\nPlease:\n1. Open Settings (⚙️)\n2. Configure your local LLM endpoint\n3. Try again';
              }
              return updated;
            });
            setIsLoading(false);
            return;
          }

          // Use local LLM browser tools
          await streamWithLocalLLMBrowserTools(
            settings,
            newMessages,
            (chunk) => {
              // Append streamed text to assistant's message
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  lastMsg.content += chunk;
                } else {
                  updated.push({
                    id: Date.now().toString(),
                    role: 'assistant',
                    content: chunk
                  });
                }
                return updated;
              });
            },
            (screenshot) => {
              // Insert screenshot inline at current position
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  // Add a special marker that we'll parse later
                  lastMsg.content += `\n\n[INLINE_SCREENSHOT:${screenshot}]\n\n`;
                }
                return updated;
              });
            },
            (action) => {
              // Track structured action (Improvement #3)
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  if (!lastMsg.actions) {
                    lastMsg.actions = [];
                  }
                  // Update existing action or add new one
                  const existingIndex = lastMsg.actions.findIndex((a: any) => a.id === action.id);
                  if (existingIndex >= 0) {
                    lastMsg.actions[existingIndex] = action;
                  } else {
                    lastMsg.actions.push(action);
                  }
                }
                return updated;
              });
            },
            requestActionConfirmation, // Improvement #5: Dedicated sensitive-action modal
            () => {
              // On complete
              setIsLoading(false);
            },
            (error) => {
              // On error
              console.error('[Browser Tools] Error:', error);
              setMessages(prev => {
                const updated = [...prev];
                const lastMsg = updated[updated.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                  lastMsg.content += `\n\n❌ Error: ${error}`;
                }
                return updated;
              });
              setIsLoading(false);
            },
            abortControllerRef.current?.signal,
            (usage) => {
              // Track actual token usage from LM Studio
              setActualTokenUsage(usage);
              console.log('[Browser Tools] Token usage updated:', usage);
            }
          );

        } else if (settings.provider === 'google') {
          // GOOGLE BROWSER TOOLS (Gemini Computer Use)
          if (!settings.apiKey) {
            setBrowserToolsEnabled(false);
            setMessages(prev => {
              const updated = [...prev];
              const lastMsg = updated[updated.length - 1];
              if (lastMsg && lastMsg.role === 'assistant') {
                lastMsg.content = '⚠️ **Browser Tools requires a Google API key**\n\nBrowser Tools uses Gemini 2.5 Computer Use.\n\nPlease:\n1. Open Settings (⚙️)\n2. Add your Google API key\n3. Try again';
              }
              return updated;
            });
            setIsLoading(false);
            return;
          }

          await streamWithGeminiComputerUse(newMessages);

        } else {
          // Unknown provider
          setBrowserToolsEnabled(false);
          setMessages(prev => {
            const updated = [...prev];
            const lastMsg = updated[updated.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') {
              lastMsg.content = '⚠️ **Unsupported provider for Browser Tools**\n\nBrowser Tools supports:\n- Google (Gemini Computer Use)\n- Local LLM (with vision + function calling)';
            }
            return updated;
          });
          setIsLoading(false);
          return;
        }

      } else if (settings.composioApiKey && settings.provider === 'google') {
        if (isComposioSessionExpired()) {
          console.warn('Composio session expired, reinitializing...');
          await loadSettings(true);
        }

        const isComputerUseModel = settings.model === 'gemini-2.5-computer-use-preview-10-2025';
        if (isComputerUseModel && settings.provider === 'google') {
          setSettings({ ...settings, model: 'gemini-2.5-pro' });
          console.warn('Switching to gemini-2.5-pro (incompatible with MCP)');
        }

        if (mcpClientRef.current && mcpToolsRef.current) {
          await streamWithAISDKAndMCP(newMessages, mcpToolsRef.current);
        } else if (mcpInitPromiseRef.current) {
          await mcpInitPromiseRef.current;
          if (mcpClientRef.current && mcpToolsRef.current) {
            await streamWithAISDKAndMCP(newMessages, mcpToolsRef.current);
          } else {
            await streamGoogle(newMessages, abortControllerRef.current.signal);
          }
        } else {
          mcpInitPromiseRef.current = (async () => {
            try {
              const storage = await chrome.storage.local.get(['composioToolRouterMcpUrl', 'composioSessionId', 'atlasSettings']);
              if (!storage.composioToolRouterMcpUrl || !storage.composioSessionId) return;

              const { experimental_createMCPClient } = await import('ai');
              const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
              const composioApiKey = storage.atlasSettings?.composioApiKey;

              const transportOptions: any = { sessionId: storage.composioSessionId };
              if (composioApiKey) {
                transportOptions.headers = { 'x-api-key': composioApiKey };
              }

              const mcpClient = await experimental_createMCPClient({
                transport: new StreamableHTTPClientTransport(
                  new URL(storage.composioToolRouterMcpUrl),
                  transportOptions
                ),
              });

              const mcpTools = await mcpClient.tools();
              if (Object.keys(mcpTools).length > 0) {
                mcpClientRef.current = mcpClient;
                mcpToolsRef.current = mcpTools;
              } else {
                await mcpClient.close();
              }
            } catch (error) {
              console.error('MCP init failed:', error);
            } finally {
              mcpInitPromiseRef.current = null;
            }
          })();

          await mcpInitPromiseRef.current;

          if (mcpClientRef.current && mcpToolsRef.current) {
            await streamWithAISDKAndMCP(newMessages, mcpToolsRef.current);
          } else {
            await streamGoogle(newMessages, abortControllerRef.current.signal);
          }
        }
      } else if (settings.provider === 'local') {
        // Use local LLM
        console.log('🎯 [Chat] Routing to local LLM');
        console.log('🎯 [Chat] Current settings:', {
          provider: settings.provider,
          localLLMEndpoint: settings.localLLMEndpoint,
          model: settings.model,
        });
        await streamLocalLLM(newMessages, abortControllerRef.current.signal);
      } else {
        // Default to Google
        await streamGoogle(newMessages, abortControllerRef.current.signal);
      }
      
      setIsLoading(false);
    } catch (error: any) {
      console.error('❌ Chat error occurred:');
      console.error('Error type:', typeof error);
      console.error('Error name:', error?.name);
      console.error('Error message:', error?.message);
      console.error('Error stack:', error?.stack);
      console.error('Full error object:', error);

      if (error.name !== 'AbortError') {
        // Show detailed error message to user
        const errorDetails = error?.stack || JSON.stringify(error, null, 2);
        setMessages(prev => {
          const updated = prev.filter(m => m.content !== '');
          return [
            ...updated,
            {
              id: Date.now().toString(),
              role: 'assistant',
              content: `Error: ${error.message}\n\nDetails:\n\`\`\`\n${errorDetails}\n\`\`\``,
            },
          ];
        });
      }
      setIsLoading(false);
    }
  };

  // Check if user is scrolled to bottom
  const isAtBottom = () => {
    if (!messagesContainerRef.current) return true;
    const container = messagesContainerRef.current;
    const threshold = 100; // pixels from bottom
    return container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
  };

  // Handle scroll detection
  const handleScroll = () => {
    setIsUserScrolled(!isAtBottom());
  };

  // Auto-scroll to bottom when messages change (unless user scrolled up)
  useEffect(() => {
    if (!isUserScrolled) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isUserScrolled]);

  // Attach scroll listener
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll);
      return () => container.removeEventListener('scroll', handleScroll);
    }
  }, []);

  // Calculate context usage whenever messages change
  useEffect(() => {
    if (messages.length > 0 && settings) {
      const maxTokens = settings.maxContextTokens || 100000;
      
      // Use actual token counts from LM Studio if available, otherwise estimate
      let usage: ContextUsage;
      if (actualTokenUsage) {
        // Use actual token counts from LM Studio
        // totalTokens = promptTokens + latest completion tokens (current context window size)
        // promptTokens = size of conversation history before latest completion
        // completionTokens = cumulative tokens generated across all turns
        usage = {
          estimatedTokens: actualTokenUsage.totalTokens, // Context window usage = prompt + completion
          maxTokens,
          percentage: Math.min((actualTokenUsage.totalTokens / maxTokens) * 100, 100),
          textTokens: actualTokenUsage.promptTokens, // Prompt tokens (context before latest completion)
          imageTokens: 0, // LM Studio doesn't separate image tokens in usage
          actualTokens: actualTokenUsage,
          countingMethod: 'server',
          modelType: sessionModel ? detectModelType(sessionModel) : 'unknown'
        };
        console.log('[Browser Tools] Using actual token counts:', actualTokenUsage.totalTokens, '/', maxTokens, `(prompt: ${actualTokenUsage.promptTokens}, completions: ${actualTokenUsage.completionTokens})`);
      } else {
        // Fallback to client-side estimation with tokenizer
        usage = estimateTokenUsage(messages, maxTokens, sessionModel || settings.model);
        console.log('[Browser Tools] Using', usage.countingMethod, 'token counts for', usage.modelType, 'model:', usage.estimatedTokens, '/', maxTokens);
      }
      
      setContextUsage(usage);

      // Warn at 95% usage
      if (usage.percentage >= 95 && usage.percentage < 100) {
        console.warn('[Context] Context window at 95% capacity!');
      }
    } else {
      setContextUsage(null);
      // Reset actual token usage when no messages
      if (messages.length === 0) {
        setActualTokenUsage(null);
      }
    }
  }, [messages, settings, actualTokenUsage]);

  if (showSettings && !settings) {
    return (
      <div className="chat-container">
        <div className="welcome-message" style={{ padding: '40px 20px' }}>
          <h2>Welcome to Atlas</h2>
          <p style={{ marginBottom: '20px' }}>Please configure your AI provider to get started.</p>
          <button
            onClick={openSettings}
            className="settings-icon-btn"
            style={{ width: 'auto', padding: '12px 24px' }}
          >
            Open Settings
          </button>
        </div>
      </div>
    );
  }

  // Run browser tools tests
  const handleRunTests = async () => {
    if (!settings || isRunningTests) return;

    setIsRunningTests(true);
    setTestResults([]);
    setShowTestPanel(true);

    // Create abort controller for test cancellation
    testAbortControllerRef.current = new AbortController();

    try {
      await runAllTests(
        settings,
        (result: TestResult) => {
          setTestResults(prev => [...prev, result]);
        },
        testAbortControllerRef.current.signal
      );
    } catch (error: any) {
      console.error('Test error:', error);
    } finally {
      setIsRunningTests(false);
      testAbortControllerRef.current = null;
    }
  };

  // Cancel running tests
  const cancelTests = () => {
    if (testAbortControllerRef.current) {
      testAbortControllerRef.current.abort();
      setIsRunningTests(false);
      testAbortControllerRef.current = null;

      // Add cancellation message to test results
      setTestResults(prev => [
        ...prev,
        {
          name: 'Tests Cancelled',
          status: 'fail',
          success: false,
          details: '🛑 Tests were cancelled by user',
        }
      ]);
    }
  };

  // Define commands for command palette
  const commands: Command[] = [
    {
      id: 'new-session',
      title: 'New Chat Session',
      description: 'Start a fresh conversation',
      icon: '➕',
      keywords: ['new', 'chat', 'session', 'start', 'fresh'],
      action: () => createNewSession()
    },
    {
      id: 'toggle-browser-tools',
      title: 'Toggle Browser Tools',
      description: browserToolsEnabled ? 'Disable browser automation' : 'Enable browser automation',
      icon: '🤖',
      keywords: ['browser', 'tools', 'automation', 'toggle'],
      action: () => setBrowserToolsEnabled(prev => !prev),
      shortcut: 'Alt+B'
    },
    {
      id: 'screenshot',
      title: 'Take Screenshot',
      description: 'Capture current page view',
      icon: '📸',
      keywords: ['screenshot', 'capture', 'snap', 'image'],
      action: () => handleQuickAction({
        id: 'screenshot',
        title: 'Capture View',
        description: 'Take a screenshot',
        icon: '📸',
        prompt: 'Take a screenshot of the current page',
        requiresBrowserTools: true
      }),
      shortcut: 'Alt+V'
    },
    {
      id: 'summarize',
      title: 'Summarize Page',
      description: 'Get a summary of current page',
      icon: '📝',
      keywords: ['summarize', 'summary', 'tldr'],
      action: () => handleQuickAction({
        id: 'summarize',
        title: 'Summarize',
        description: 'Summarize page',
        icon: '📝',
        prompt: 'Please summarize the key points from this page'
      })
    },
    {
      id: 'extract',
      title: 'Extract Data',
      description: 'Extract structured information',
      icon: '🔍',
      keywords: ['extract', 'data', 'scrape', 'parse'],
      action: () => handleQuickAction({
        id: 'extract',
        title: 'Extract Data',
        description: 'Extract information',
        icon: '🔍',
        prompt: 'Extract the main data points from this page in a structured format'
      })
    },
    {
      id: 'settings',
      title: 'Open Settings',
      description: 'Configure API keys and preferences',
      icon: '⚙️',
      keywords: ['settings', 'preferences', 'config', 'api'],
      action: () => openSettings()
    },
    {
      id: 'clear-chat',
      title: 'Clear Chat',
      description: 'Remove all messages from current session',
      icon: '🗑️',
      keywords: ['clear', 'delete', 'remove', 'messages'],
      action: async () => {
        if (confirm('Clear all messages in this chat?')) {
          setMessages([]);
          setActualTokenUsage(null); // Reset token usage when clearing messages

          // Update storage to persist the cleared state
          const updatedSessions = sessions.map(s => {
            if (s.id === currentSessionId) {
              return {
                ...s,
                messages: [],
                updatedAt: Date.now()
              };
            }
            return s;
          });
          setSessions(updatedSessions);
          await chrome.storage.local.set({ chatSessions: updatedSessions });
        }
      }
    },
    {
      id: 'templates',
      title: 'Command Templates',
      description: 'Browse and create reusable prompts',
      icon: '📋',
      keywords: ['templates', 'prompts', 'custom', 'saved'],
      action: () => setShowTemplateManager(true)
    },
    {
      id: 'run-tests',
      title: 'Run Browser Tests',
      description: 'Test browser automation setup',
      icon: '🧪',
      keywords: ['test', 'debug', 'check', 'validate'],
      action: () => setShowTestPanel(true)
    }
  ];

  return (
    <div className="chat-container dark-mode">
      <div className="chat-header">
        <div style={{ flex: 1 }}>
          <h1>Atlas</h1>

          {/* Tab Switcher */}
          <div style={{
            display: 'flex',
            gap: '4px',
            marginTop: '8px',
            marginBottom: '8px'
          }}>
            <button
              onClick={() => setActiveTab('chat')}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '500',
                background: activeTab === 'chat' ? '#4a9eff' : '#2a2a2a',
                color: activeTab === 'chat' ? '#fff' : '#888',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              💬 Chat
            </button>
            <button
              onClick={() => setActiveTab('automate')}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '500',
                background: activeTab === 'automate' ? '#4a9eff' : '#2a2a2a',
                color: activeTab === 'automate' ? '#fff' : '#888',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              🤖 Automate
            </button>
          </div>

          <p>
            {(settings?.provider
              ? settings.provider === 'local' ? 'Local LLM' : settings.provider.charAt(0).toUpperCase() + settings.provider.slice(1)
              : 'Unknown')} · {browserToolsEnabled ? 'gemini-2.5-computer-use-preview-10-2025' : (settings?.model === 'auto' ? 'auto-detect' : settings?.model || 'No model')}
          </p>
          
          {/* Session dropdown */}
          {sessions.length > 1 && (
            <select
              value={currentSessionId}
              onChange={(e) => switchSession(e.target.value)}
              style={{
                marginTop: '8px',
                padding: '4px 8px',
                fontSize: '12px',
                background: '#f7f7f8',
                border: '1px solid #d9d9e3',
                borderRadius: '6px',
                cursor: 'pointer',
                maxWidth: '200px',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
              disabled={isLoading}
            >
              {sessions.map(session => (
                <option key={session.id} value={session.id}>
                  {session.title} ({new Date(session.updatedAt).toLocaleDateString()})
                </option>
              ))}
            </select>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            onClick={isRunningTests ? cancelTests : handleRunTests}
            className={`settings-icon-btn ${showTestPanel ? 'active' : ''}`}
            title={isRunningTests ? 'Cancel Tests' : 'Test Browser Tools'}
            disabled={isLoading && !isRunningTests}
            style={{
              fontSize: '16px',
              cursor: isRunningTests ? 'pointer' : undefined,
              opacity: isRunningTests ? 1 : undefined
            }}
          >
            {isRunningTests ? '⏹' : '🧪'}
          </button>
          <button
            onClick={fetchViewportInfo}
            className="settings-icon-btn"
            title={viewportInfo
              ? `Viewport: ${viewportInfo.viewport.width}x${viewportInfo.viewport.height}`
              : 'Check Viewport Dimensions'}
            disabled={isLoading}
            style={{
              fontSize: '16px',
              position: 'relative'
            }}
          >
            📐
            {viewportInfo && (
              <span style={{
                fontSize: '9px',
                position: 'absolute',
                bottom: '2px',
                right: '2px',
                background: '#4CAF50',
                borderRadius: '50%',
                width: '6px',
                height: '6px'
              }}></span>
            )}
          </button>
          <button
            onClick={toggleBrowserTools}
            className={`settings-icon-btn ${browserToolsEnabled ? 'active' : ''}`}
            title={browserToolsEnabled ? 'Disable Browser Tools' : 'Enable Browser Tools'}
            disabled={isLoading}
          >
            {browserToolsEnabled ? '◉' : '○'}
          </button>
          <button
            onClick={newChat}
            className="settings-icon-btn"
            title="New Chat"
            disabled={isLoading}
          >
            +
          </button>
          <button
            onClick={() => deleteSession(currentSessionId)}
            className="settings-icon-btn"
            title="Delete Current Chat"
            disabled={isLoading || sessions.length <= 1}
            style={{
              opacity: sessions.length <= 1 ? 0.5 : 1,
              cursor: sessions.length <= 1 ? 'not-allowed' : 'pointer'
            }}
          >
            🗑️
          </button>
          <button
            onClick={openSettings}
            className="settings-icon-btn"
            title="Settings"
          >
            ⋯
          </button>
        </div>
      </div>

      {showBrowserToolsWarning && (
        <div style={{
          padding: '12px 16px',
          background: '#fef3c7',
          borderBottom: '1px solid #fbbf24',
          fontSize: '13px',
          color: '#92400e',
        }}>
          <strong>Browser Tools Enabled!</strong> Now using Gemini 2.5 Computer Use Preview (overrides your selected model).
          {!settings?.apiKey && (
            <span> Please <a href="#" onClick={(e) => { e.preventDefault(); openSettings(); }} style={{ color: '#2563eb', textDecoration: 'underline' }}>set your Google API key</a> in settings.</span>
          )}
        </div>
      )}

      {showTestPanel && (
        <div style={{
          padding: '16px',
          background: '#1e1e1e',
          borderBottom: '1px solid #333',
          maxHeight: '400px',
          overflowY: 'auto'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#fff' }}>🧪 Browser Tools Tests</h3>
            <button
              onClick={() => setShowTestPanel(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#888',
                cursor: 'pointer',
                fontSize: '18px'
              }}
            >
              ✕
            </button>
          </div>

          {isRunningTests && testResults.length === 0 && (
            <div style={{ textAlign: 'center', padding: '20px', color: '#888' }}>
              <div style={{ fontSize: '24px', marginBottom: '8px' }}>⏳</div>
              <div>Running tests...</div>
            </div>
          )}

          {testResults.map((result, idx) => (
            <div
              key={idx}
              style={{
                padding: '12px',
                marginBottom: '8px',
                background: '#2d2d2d',
                borderRadius: '6px',
                borderLeft: `4px solid ${
                  result.status === 'pass' ? '#4CAF50' :
                  result.status === 'partial' ? '#FFA726' :
                  '#F44336'
                }`
              }}
            >
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px'
              }}>
                <span style={{ fontWeight: 'bold', color: '#fff' }}>
                  {result.status === 'pass' ? '✓' : result.status === 'partial' ? '⚠' : '✗'} {result.name}
                </span>
                {result.duration && (
                  <span style={{ fontSize: '12px', color: '#888' }}>
                    {result.duration}ms
                  </span>
                )}
              </div>
              <div style={{
                whiteSpace: 'pre-wrap',
                fontSize: '13px',
                color: '#ccc',
                fontFamily: 'monospace'
              }}>
                {result.details}
              </div>
              {result.screenshot && (
                <div style={{ marginTop: '8px', position: 'relative' }}>
                  <img 
                    src={result.screenshot} 
                    alt="Test screenshot"
                    onClick={() => {
                      // Open screenshot in new tab
                      const newTab = window.open();
                      if (newTab) {
                        newTab.document.write(`
                          <html>
                            <head>
                              <title>Test Screenshot - ${result.name}</title>
                              <style>
                                body { margin: 0; background: #000; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
                                img { max-width: 100%; max-height: 100vh; object-fit: contain; }
                              </style>
                            </head>
                            <body><img src="${result.screenshot}" alt="Test screenshot" /></body>
                          </html>
                        `);
                      }
                    }}
                    style={{
                      maxWidth: '100%',
                      borderRadius: '4px',
                      border: '1px solid #444',
                      cursor: 'pointer',
                      transition: 'border-color 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      (e.target as HTMLImageElement).style.borderColor = '#888';
                    }}
                    onMouseLeave={(e) => {
                      (e.target as HTMLImageElement).style.borderColor = '#444';
                    }}
                  />
                  <div style={{
                    position: 'absolute',
                    bottom: '8px',
                    right: '8px',
                    background: 'rgba(0,0,0,0.7)',
                    color: '#fff',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    pointerEvents: 'none'
                  }}>
                    🔍 Click to view full size
                  </div>
                </div>
              )}
            </div>
          ))}

          {!isRunningTests && testResults.length > 0 && (
            <div style={{
              marginTop: '12px',
              padding: '8px',
              textAlign: 'center',
              color: '#888',
              fontSize: '13px'
            }}>
              {testResults.filter(r => r.success).length} / {testResults.length} tests passed
            </div>
          )}
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'chat' ? (
        <>
      <div className="messages-container" ref={messagesContainerRef}>
        {messages.length === 0 ? (
          <QuickActions
            onActionClick={handleQuickAction}
            browserToolsEnabled={browserToolsEnabled}
          />
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`message ${message.role}`}
            >
              <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '80%' }}>
                <div className="message-content">
                  {message.content ? (
                    message.role === 'assistant' ? (
                      <MessageParser content={message.content} />
                    ) : (
                      message.content
                    )
                  ) : (
                    isLoading && message.role === 'assistant' && (
                      <div className="typing-indicator">
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                    )
                  )}
                </div>

                {/* Action Timeline (Improvement #3) */}
                {message.role === 'assistant' && message.actions && message.actions.length > 0 && (
                  <div style={{
                    marginTop: '12px',
                    padding: '12px',
                    background: '#1a1a1a',
                    borderRadius: '6px',
                    border: '1px solid #333'
                  }}>
                    <div style={{
                      fontSize: '11px',
                      fontWeight: 'bold',
                      color: '#888',
                      marginBottom: '8px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      🤖 Actions ({message.actions.length})
                    </div>
                    {message.actions.map((action: any, idx: number) => (
                      <div key={action.id || idx} style={{
                        marginBottom: idx < message.actions.length - 1 ? '8px' : 0,
                        padding: '8px',
                        background: '#252525',
                        borderRadius: '4px',
                        borderLeft: `3px solid ${
                          action.status === 'success' ? '#4CAF50' :
                          action.status === 'failed' ? '#F44336' :
                          '#FFA726'
                        }`
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '14px' }}>
                              {action.status === 'success' ? '✓' :
                               action.status === 'failed' ? '✗' :
                               '⏳'}
                            </span>
                            <span style={{ fontSize: '12px', fontWeight: '500', fontFamily: 'monospace' }}>
                              {action.display}
                            </span>
                          </div>
                          {action.duration && (
                            <span style={{ fontSize: '10px', color: '#666' }}>
                              {(action.duration / 1000).toFixed(2)}s
                            </span>
                          )}
                        </div>
                        {action.retries && action.retries.length > 0 && (
                          <div style={{ fontSize: '10px', color: '#888', marginTop: '4px' }}>
                            {action.retries.length} {action.retries.length === 1 ? 'retry' : 'retries'}
                          </div>
                        )}
                        {action.error && (
                          <div style={{ fontSize: '11px', color: '#F44336', marginTop: '4px', fontFamily: 'monospace' }}>
                            {action.error}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Context Usage Progress Bar */}
      {contextUsage && (
        <ContextUsageBar contextUsage={contextUsage} />
      )}

      {/* LLM Health Metrics & Model Selector (Improvement #7) */}
      {settings?.provider === 'local' && (
        <>
          <LLMMetricsPanel
            metrics={metrics}
            onCheckHealth={handleCheckHealth}
            isChecking={isCheckingHealth}
          />
          <ModelSelector
            currentModel={sessionModel}
            onModelChange={setSessionModel}
            disabled={isLoading}
          />
        </>
      )}

      {/* Message Input Bar with Inline File Attachments */}
      <form className="input-form" onSubmit={handleSubmit} style={{ position: 'relative' }}>
        <FileAttachmentsInline
          attachments={attachments}
          onAttachmentsChange={setAttachments}
          disabled={isLoading}
        />

        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Prevent Enter from triggering unintended actions when submit is disabled
              if (e.key === 'Enter' && !input.trim() && attachments.length === 0) {
                e.preventDefault();
              }
            }}
            placeholder="Message Atlas..."
            disabled={isLoading}
            className="chat-input"
            style={{ flex: 1 }}
          />

          {/* Attach Files Button */}
          <button
            type="button"
            onClick={() => {
              const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
              if (fileInput) fileInput.click();
            }}
            disabled={isLoading}
            className="settings-icon-btn"
            title="Attach files"
            style={{
              fontSize: '18px',
              padding: '8px 12px',
              background: '#2a2a2a',
              border: '1px solid #444',
              borderRadius: '6px',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              opacity: isLoading ? 0.5 : 1
            }}
          >
            📎
          </button>

          {/* Send/Stop Button */}
          {isLoading ? (
            <button
              type="button"
              onClick={stop}
              className="send-button stop-button"
            >
              ⬛
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() && attachments.length === 0}
              className="send-button"
            >
              ⏎
            </button>
          )}
        </div>
      </form>
      <div ref={messagesEndRef} />
        </>
      ) : (
        <AutomateTab onRunJob={handleRunAutomationJob} />
      )}

      {/* Sensitive Action Confirmation Modal (Improvement #5) */}
      {confirmationRequest && (
        <ConfirmationModal
          action={confirmationRequest.action}
          params={confirmationRequest.params}
          pageUrl={confirmationRequest.pageUrl}
          screenshot={confirmationRequest.screenshot}
          onApprove={() => handleConfirmAction(true)}
          onCancel={() => handleConfirmAction(false)}
        />
      )}

      {/* Command Palette (Alt+K) */}
      <CommandPalette
        commands={commands}
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
      />

      {/* Template Manager */}
      <TemplateManager
        isOpen={showTemplateManager}
        onClose={() => setShowTemplateManager(false)}
        onUseTemplate={(prompt) => {
          setInput(prompt);
          setTimeout(() => {
            const form = document.querySelector('.input-form') as HTMLFormElement;
            if (form) {
              form.requestSubmit();
            }
          }, 100);
        }}
      />
    </div>
  );
}

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<ChatSidebar />);
