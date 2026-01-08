import React from 'react';
import type { Settings, ChatSession } from '../types';

interface ChatHeaderProps {
  activeTab: 'chat' | 'automate';
  setActiveTab: (tab: 'chat' | 'automate') => void;
  settings: Settings | null;
  browserToolsEnabled: boolean;
  toggleBrowserTools: () => void;
  sessions: ChatSession[];
  currentSessionId: string;
  switchSession: (sessionId: string) => void;
  newChat: () => void;
  deleteSession: (sessionId: string) => void;
  isRunningTests: boolean;
  cancelTests: () => void;
  handleRunTests: () => void;
  showTestPanel: boolean;
  setShowTestPanel: (show: boolean) => void;
  fetchViewportInfo: () => void;
  viewportInfo: {
    viewport: { width: number; height: number };
    screenshot: { width: number; height: number };
    monitor: { width: number; height: number };
    sidebar: number;
  } | null;
  isLoading: boolean;
  openSettings: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  activeTab,
  setActiveTab,
  settings,
  browserToolsEnabled,
  toggleBrowserTools,
  sessions,
  currentSessionId,
  switchSession,
  newChat,
  deleteSession,
  isRunningTests,
  cancelTests,
  handleRunTests,
  showTestPanel,
  setShowTestPanel,
  fetchViewportInfo,
  viewportInfo,
  isLoading,
  openSettings
}) => {
  return (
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
            : 'Unknown')} · {browserToolsEnabled && settings?.provider === 'google' ? 'gemini-2.5-computer-use-preview-10-2025' : (settings?.model === 'auto' ? 'auto-detect' : settings?.model || 'No model')}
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
  );
};
