import { useState, useEffect } from 'react';
import type { ChatSession, Message, Settings, MCPClient } from '../types';

interface UseChatSessionProps {
    settings: Settings | null;
    messages: Message[];
    browserToolsEnabled: boolean;
    setMessages: (messages: Message[]) => void;
    setBrowserToolsEnabled: (enabled: boolean) => void;
    setInput: (input: string) => void;
    setShowBrowserToolsWarning: (show: boolean) => void;
    setActualTokenUsage: (usage: any) => void;
    mcpClientRef: React.MutableRefObject<MCPClient | null>;
    mcpToolsRef: React.MutableRefObject<Record<string, unknown> | null>;
}

export const useChatSession = ({
    settings,
    messages,
    browserToolsEnabled,
    setMessages,
    setBrowserToolsEnabled,
    setInput,
    setShowBrowserToolsWarning,
    setActualTokenUsage,
    mcpClientRef,
    mcpToolsRef
}: UseChatSessionProps) => {
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string>('');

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
            const nextSession = updatedSessions[0];
            if (nextSession) {
                await switchSession(nextSession.id);
            } else {
                await createNewSession();
            }
        }

        setSessions(updatedSessions);
        await chrome.storage.local.set({ chatSessions: updatedSessions });
    };

    return {
        sessions,
        setSessions,
        currentSessionId,
        setCurrentSessionId,
        createNewSession,
        switchSession,
        deleteSession,
        loadSessions,
        saveCurrentSession
    };
};
