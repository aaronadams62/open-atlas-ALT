// Session Manager Hook
// Handles chat session persistence, CRUD operations, and state management

import { useState, useEffect, useCallback } from 'react';
import type { Message, ChatSession, Settings } from './types';

export function useSessionManager(settings: Settings | null) {
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  // Load sessions from storage
  const loadSessions = useCallback(async () => {
    try {
      const result = await chrome.storage.local.get(['atlasSessions', 'atlasCurrentSessionId']);
      const loadedSessions: ChatSession[] = result.atlasSessions || [];
      const savedSessionId: string = result.atlasCurrentSessionId || '';

      setSessions(loadedSessions);

      if (savedSessionId && loadedSessions.find(s => s.id === savedSessionId)) {
        // Load existing session
        setCurrentSessionId(savedSessionId);
        const session = loadedSessions.find(s => s.id === savedSessionId);
        if (session) {
          setMessages(session.messages || []);
        }
      } else {
        // Create new session
        const newSessionId = `session_${Date.now()}`;
        const newSession: ChatSession = {
          id: newSessionId,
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

        setCurrentSessionId(newSessionId);
        setSessions([newSession, ...loadedSessions]);
        setMessages([]);

        await chrome.storage.local.set({
          atlasSessions: [newSession, ...loadedSessions],
          atlasCurrentSessionId: newSessionId
        });
      }
    } catch (error) {
      console.error('[SessionManager] Failed to load sessions:', error);
    }
  }, [settings]);

  // Save current session
  const saveCurrentSession = useCallback(async (
    newMessages: Message[],
    browserToolsEnabled: boolean
  ) => {
    if (!currentSessionId) return;

    const updatedSession: ChatSession = {
      id: currentSessionId,
      title: generateSessionTitle(newMessages),
      messages: newMessages,
      createdAt: sessions.find(s => s.id === currentSessionId)?.createdAt || Date.now(),
      updatedAt: Date.now(),
      browserToolsEnabled,
      settings: settings ? {
        provider: settings.provider,
        model: settings.model
      } : undefined
    };

    const updatedSessions = sessions.map(s =>
      s.id === currentSessionId ? updatedSession : s
    );

    // If session not found, add it
    if (!updatedSessions.find(s => s.id === currentSessionId)) {
      updatedSessions.unshift(updatedSession);
    }

    setSessions(updatedSessions);

    await chrome.storage.local.set({
      atlasSessions: updatedSessions,
      atlasCurrentSessionId: currentSessionId
    });
  }, [currentSessionId, sessions, settings]);

  // Create new session
  const createNewSession = useCallback(async () => {
    const newSessionId = `session_${Date.now()}`;
    const newSession: ChatSession = {
      id: newSessionId,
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

    setCurrentSessionId(newSessionId);
    setMessages([]);
    setSessions([newSession, ...sessions]);

    await chrome.storage.local.set({
      atlasSessions: [newSession, ...sessions],
      atlasCurrentSessionId: newSessionId
    });
  }, [sessions, settings]);

  // Load specific session
  const loadSession = useCallback(async (sessionId: string) => {
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;

    setCurrentSessionId(sessionId);
    setMessages(session.messages || []);

    await chrome.storage.local.set({
      atlasCurrentSessionId: sessionId
    });
  }, [sessions]);

  // Delete session
  const deleteSession = useCallback(async (sessionId: string) => {
    const updatedSessions = sessions.filter(s => s.id !== sessionId);
    setSessions(updatedSessions);

    // If deleting current session, switch to first remaining or create new
    if (sessionId === currentSessionId) {
      if (updatedSessions.length > 0) {
        const firstSession = updatedSessions[0];
        setCurrentSessionId(firstSession.id);
        setMessages(firstSession.messages || []);
        await chrome.storage.local.set({
          atlasSessions: updatedSessions,
          atlasCurrentSessionId: firstSession.id
        });
      } else {
        await createNewSession();
      }
    } else {
      await chrome.storage.local.set({
        atlasSessions: updatedSessions
      });
    }
  }, [sessions, currentSessionId, createNewSession]);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  return {
    currentSessionId,
    sessions,
    messages,
    setMessages,
    saveCurrentSession,
    createNewSession,
    loadSession,
    deleteSession
  };
}

// Generate session title from first user message
function generateSessionTitle(messages: Message[]): string {
  const firstUserMessage = messages.find(m => m.role === 'user');
  if (!firstUserMessage) return 'New Chat';

  const content = firstUserMessage.content.trim();
  if (content.length <= 50) return content;

  return content.slice(0, 47) + '...';
}
