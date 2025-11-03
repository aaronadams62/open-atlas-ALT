import { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Settings } from './types';

const PROVIDER_MODELS = {
  google: [
    { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', description: '1M token context' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', description: 'Fast and efficient' },
    { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', description: 'Optimized for speed' },
  ],
  local: [
    { id: 'auto', name: 'Auto-detect', description: 'Use model from endpoint' },
    { id: 'custom', name: 'Custom Model', description: 'Specify model name manually' },
  ],
};

function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({
    provider: 'google',
    apiKey: '',
    model: 'gemini-2.5-pro',
    toolMode: 'tool-router',
    composioApiKey: '',
    localLLMEndpoint: 'http://localhost:1234/v1/chat/completions',
  });
  const [saved, setSaved] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showComposioKey, setShowComposioKey] = useState(false);

  useEffect(() => {
    // Load settings from chrome.storage
    chrome.storage.local.get(['atlasSettings'], (result) => {
      if (result.atlasSettings) {
        setSettings(result.atlasSettings);
      }
    });
  }, []);

  const handleSave = () => {
    chrome.storage.local.set({ atlasSettings: settings }, () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);

      // Send message to sidebar to refresh
      chrome.runtime.sendMessage({ type: 'SETTINGS_UPDATED' }, () => {
        if (chrome.runtime.lastError) {
          console.log('Sidebar not active, but settings saved');
        }
      });
    });
  };

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h1>Settings</h1>
        <p>Configure your AI provider and preferences</p>
      </div>

      <div className="settings-content">
        <div className="setting-group">
          <label>AI Provider</label>
          <select
            value={settings.provider}
            onChange={(e) => {
              const newProvider = e.target.value as 'google' | 'local';
              setSettings({ 
                ...settings, 
                provider: newProvider,
                // Set default model based on provider
                model: newProvider === 'google' ? 'gemini-2.5-pro' : 'auto',
              });
            }}
            className="model-select"
          >
            <option value="google">Google Gemini</option>
            <option value="local">Local LLM (Ollama, LM Studio, etc.)</option>
          </select>
        </div>

        {settings.provider === 'local' && (
          <div className="setting-group">
            <label>Local LLM Endpoint</label>
            <input
              type="text"
              value={settings.localLLMEndpoint || ''}
              onChange={(e) => setSettings({ ...settings, localLLMEndpoint: e.target.value })}
              placeholder="http://localhost:1234/v1/chat/completions"
              className="api-key-input"
            />
            <p className="help-text">
              OpenAI-compatible API endpoint. Examples:
              <br />
              • LM Studio: <code>http://localhost:1234/v1/chat/completions</code>
              <br />
              • Ollama: <code>http://localhost:11434/v1/chat/completions</code>
              <br />
              • vLLM: <code>http://localhost:8000/v1/chat/completions</code>
            </p>
          </div>
        )}

        {settings.provider === 'local' && (
          <div className="setting-group">
            <label>Model Name (Optional)</label>
            <input
              type="text"
              value={settings.model === 'auto' || settings.model === 'custom' ? '' : settings.model}
              onChange={(e) => setSettings({ ...settings, model: e.target.value || 'auto' })}
              placeholder="Leave empty for auto-detect"
              className="api-key-input"
            />
            <p className="help-text">
              Optional: Specify model name if your endpoint requires it. Leave empty to auto-detect from endpoint.
            </p>
          </div>
        )}

        {settings.provider === 'google' && (
          <div className="setting-group">
            <label>Model</label>
            <select
              value={settings.model}
              onChange={(e) => setSettings({ ...settings, model: e.target.value })}
              className="model-select"
            >
              {PROVIDER_MODELS[settings.provider].map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} - {model.description}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="setting-group">
          <label>Composio API Key</label>
          <div className="api-key-input-wrapper">
            <input
              type={showComposioKey ? 'text' : 'password'}
              value={settings.composioApiKey || ''}
              onChange={(e) => setSettings({ ...settings, composioApiKey: e.target.value })}
              placeholder="Enter your Composio API key (optional)"
              className="api-key-input"
            />
            <button
              type="button"
              className="toggle-visibility"
              onClick={() => setShowComposioKey(!showComposioKey)}
            >
              {showComposioKey ? '👁️' : '👁️‍🗨️'}
            </button>
          </div>
          <p className="help-text">
            Enable Composio Tool Router for access to 500+ app integrations. Get your key from{' '}
            <a href="https://app.composio.dev/settings" target="_blank" rel="noopener noreferrer">
              Composio Dashboard
            </a>
          </p>
        </div>

        {settings.provider === 'google' && (
          <div className="setting-group">
            <label>Google API Key</label>
            <div className="api-key-input-wrapper">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={settings.apiKey}
                onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                placeholder="Enter your Google API key"
                className="api-key-input"
              />
              <button
                type="button"
                className="toggle-visibility"
                onClick={() => setShowApiKey(!showApiKey)}
              >
                {showApiKey ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
            <p className="help-text">
              Get your API key from:{' '}
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">
                Google AI Studio
              </a>
            </p>
          </div>
        )}

        <button
          className={`save-button ${saved ? 'saved' : ''}`}
          onClick={handleSave}
          disabled={settings.provider === 'google' ? !settings.apiKey : !settings.localLLMEndpoint}
        >
          {saved ? '✓ Saved!' : 'Save Settings'}
        </button>

        <div className="feature-cards">
          <div className="feature-card">
            <div className="feature-icon">◉</div>
            <h3>Browser Tools</h3>
            <p>Click the Browser Tools button (◉) to enable Gemini 2.5 Computer Use for direct browser automation with screenshots</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔧</div>
            <h3>Tool Router</h3>
            <p>Add Composio API key to access 500+ integrations (Gmail, Slack, GitHub, etc.) via AI SDK</p>
          </div>
        </div>

        <div className="info-box">
          <h3>🔒 Privacy & Security</h3>
          <p>Your API keys are stored locally in your browser and only sent to the respective AI providers. Never shared with third parties.</p>
        </div>
      </div>
    </div>
  );
}

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<SettingsPage />);
