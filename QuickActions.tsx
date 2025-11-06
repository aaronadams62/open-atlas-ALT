// Quick Actions Panel Component
// Displays action tiles in empty chat state for one-click tasks

import React from 'react';

export interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: string;
  prompt: string;
  requiresBrowserTools?: boolean;
}

const DEFAULT_QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'screenshot',
    title: 'Capture View',
    description: 'Take a screenshot of the current page',
    icon: '📸',
    prompt: 'Take a screenshot of the current page',
    requiresBrowserTools: true
  },
  {
    id: 'summarize',
    title: 'Summarize',
    description: 'Summarize this page\'s content',
    icon: '📝',
    prompt: 'Please summarize the key points from this page'
  },
  {
    id: 'extract',
    title: 'Extract Data',
    description: 'Extract structured information',
    icon: '🔍',
    prompt: 'Extract the main data points from this page in a structured format'
  },
  {
    id: 'explain',
    title: 'Explain',
    description: 'Get a detailed explanation',
    icon: '💡',
    prompt: 'Explain what this page is about in simple terms'
  },
  {
    id: 'context',
    title: 'Get Page Context',
    description: 'Retrieve page structure and elements',
    icon: '🌐',
    prompt: 'Get the full page context including all interactive elements',
    requiresBrowserTools: true
  },
  {
    id: 'translate',
    title: 'Translate',
    description: 'Translate page content',
    icon: '🌍',
    prompt: 'Translate the main content of this page to English'
  },
  {
    id: 'rewrite',
    title: 'Rewrite',
    description: 'Rewrite or improve content',
    icon: '✍️',
    prompt: 'Rewrite the main content of this page to be more clear and concise'
  },
  {
    id: 'research',
    title: 'Deep Research',
    description: 'Perform detailed research',
    icon: '🔬',
    prompt: 'Research this topic in depth and provide a comprehensive overview'
  }
];

export interface QuickActionsProps {
  onActionClick: (action: QuickAction) => void;
  browserToolsEnabled: boolean;
}

export function QuickActions({ onActionClick, browserToolsEnabled }: QuickActionsProps) {
  const availableActions = DEFAULT_QUICK_ACTIONS.filter(action => {
    // If action requires browser tools, only show if enabled
    if (action.requiresBrowserTools) {
      return browserToolsEnabled;
    }
    return true;
  });

  return (
    <div style={{
      padding: '20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '20px',
      height: '100%',
      overflowY: 'auto'
    }}>
      {/* Header */}
      <div style={{
        textAlign: 'center',
        paddingTop: '40px'
      }}>
        <div style={{
          fontSize: '32px',
          marginBottom: '12px'
        }}>
          👋
        </div>
        <h2 style={{
          fontSize: '20px',
          fontWeight: 'bold',
          color: '#e0e0e0',
          margin: '0 0 8px 0'
        }}>
          Welcome to Atlas
        </h2>
        <p style={{
          fontSize: '13px',
          color: '#888',
          margin: 0,
          lineHeight: '1.5'
        }}>
          Choose a quick action to get started, or type your question below
        </p>
      </div>

      {/* Quick Actions Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
        gap: '12px',
        padding: '0 20px'
      }}>
        {availableActions.map(action => (
          <button
            key={action.id}
            onClick={() => onActionClick(action)}
            style={{
              padding: '16px',
              background: '#1e1e1e',
              border: '1px solid #333',
              borderRadius: '8px',
              cursor: 'pointer',
              transition: 'all 0.2s',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              alignItems: 'center'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#252525';
              e.currentTarget.style.borderColor = '#555';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#1e1e1e';
              e.currentTarget.style.borderColor = '#333';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <div style={{ fontSize: '28px' }}>
              {action.icon}
            </div>
            <div style={{
              fontSize: '12px',
              fontWeight: 'bold',
              color: '#e0e0e0'
            }}>
              {action.title}
            </div>
            <div style={{
              fontSize: '10px',
              color: '#888',
              lineHeight: '1.3'
            }}>
              {action.description}
            </div>
          </button>
        ))}
      </div>

      {/* Keyboard Hints */}
      <div style={{
        padding: '16px 20px',
        background: '#1a1a1a',
        borderRadius: '8px',
        border: '1px solid #333',
        marginTop: 'auto'
      }}>
        <div style={{
          fontSize: '11px',
          color: '#888',
          marginBottom: '8px',
          fontWeight: 'bold'
        }}>
          💡 Quick Tips
        </div>
        <div style={{
          fontSize: '11px',
          color: '#666',
          lineHeight: '1.6',
          marginBottom: '12px'
        }}>
          • Enable Browser Tools (○ button) for page automation
          <br />
          • Type naturally - Atlas understands conversational requests
          <br />
          • Use "Navigate to..." for direct page control
          {!browserToolsEnabled && (
            <>
              <br />
              <span style={{ color: '#FFA726' }}>
                • Turn on Browser Tools to unlock screenshot and automation actions
              </span>
            </>
          )}
        </div>

        {/* Keyboard Shortcuts */}
        <div style={{
          fontSize: '11px',
          color: '#888',
          marginBottom: '6px',
          fontWeight: 'bold'
        }}>
          ⌨️ Keyboard Shortcuts
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '4px',
          fontSize: '10px',
          color: '#666'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Open sidebar</span>
            <code style={{
              background: '#252525',
              padding: '2px 6px',
              borderRadius: '3px',
              fontFamily: 'monospace',
              fontSize: '9px'
            }}>Alt+A</code>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Command palette</span>
            <code style={{
              background: '#252525',
              padding: '2px 6px',
              borderRadius: '3px',
              fontFamily: 'monospace',
              fontSize: '9px'
            }}>Alt+K</code>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Screenshot</span>
            <code style={{
              background: '#252525',
              padding: '2px 6px',
              borderRadius: '3px',
              fontFamily: 'monospace',
              fontSize: '9px'
            }}>Alt+V</code>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Toggle tools</span>
            <code style={{
              background: '#252525',
              padding: '2px 6px',
              borderRadius: '3px',
              fontFamily: 'monospace',
              fontSize: '9px'
            }}>Alt+B</code>
          </div>
        </div>
      </div>
    </div>
  );
}
