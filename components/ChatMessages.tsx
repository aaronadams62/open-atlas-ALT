import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Message } from '../types';
import { QuickActions, type QuickAction } from '../QuickActions';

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

interface ChatMessagesProps {
    messages: Message[];
    isLoading: boolean;
    browserToolsEnabled: boolean;
    messagesContainerRef: React.RefObject<HTMLDivElement>;
    messagesEndRef: React.RefObject<HTMLDivElement>;
    onActionClick: (action: QuickAction) => void;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
    messages,
    isLoading,
    browserToolsEnabled,
    messagesContainerRef,
    messagesEndRef,
    onActionClick
}) => {
    return (
        <div className="messages-container" ref={messagesContainerRef}>
            {messages.length === 0 ? (
                <QuickActions
                    onActionClick={onActionClick}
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

                            {/* Action Timeline */}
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
                                            marginBottom: idx < message.actions!.length - 1 ? '8px' : 0,
                                            padding: '8px',
                                            background: '#252525',
                                            borderRadius: '4px',
                                            borderLeft: `3px solid ${action.status === 'success' ? '#4CAF50' :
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
            <div ref={messagesEndRef} />
        </div>
    );
};
