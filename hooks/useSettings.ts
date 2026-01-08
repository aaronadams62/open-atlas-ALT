import { useState, useEffect, useRef } from 'react';
import type { Settings } from '../types';

export const useSettings = () => {
    const [settings, setSettings] = useState<Settings | null>(null);
    const [showSettings, setShowSettings] = useState(false);
    const settingsHashRef = useRef('');
    const composioSessionRef = useRef<{ expiresAt: number } | null>(null);
    const listenerAttachedRef = useRef(false);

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
                        // Dynamic import to avoid circular dependencies if any
                        const { initializeComposioToolRouter } = await import('../tools');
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

            // Also reload on window focus to ensure we're up to date
            const handleFocus = () => {
                console.log('Window focused, checking for settings updates...');
                loadSettings();
            };
            window.addEventListener('focus', handleFocus);

            // Cleanup listener on unmount
            return () => {
                chrome.runtime.onMessage.removeListener(handleMessage);
                window.removeEventListener('focus', handleFocus);
                listenerAttachedRef.current = false;
            };
        }
    }, []);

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

    return {
        settings,
        setSettings, // Exposed for manual updates if needed
        showSettings,
        loadSettings,
        openSettings,
        isComposioSessionExpired,
        ensureApiKey,
        ensureLocalEndpoint,
        ensureModel,
        composioSessionRef
    };
};
