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
  const [testResults, setTestResults] = useState<any>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [showDetailedResults, setShowDetailedResults] = useState(false);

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

  const runBrowserToolsTest = async () => {
    if (settings.provider !== 'local' || !settings.localLLMEndpoint) {
      alert('⚠️ Browser Tools testing is only available for Local LLM provider.\n\nPlease:\n1. Select "Local LLM" as provider\n2. Configure the endpoint URL\n3. Try again');
      return;
    }

    setIsTesting(true);
    setTestResults(null);

    const results = {
      test1: { name: 'Endpoint Reachability', status: 'running', details: null },
      test2: { name: 'Function Calling Support', status: 'pending', details: null },
      test3: { name: 'Vision Support', status: 'pending', details: null },
      test4: { name: 'Vision + Function Calling', status: 'pending', details: null },
    };

    setTestResults({ ...results });

    try {
      // Test 1: Endpoint Reachability
      const test1Result = await testEndpointReachability();
      results.test1 = test1Result;
      setTestResults({ ...results });

      if (!test1Result.success) {
        setIsTesting(false);
        return;
      }

      // Test 2: Function Calling
      await new Promise(r => setTimeout(r, 500));
      results.test2.status = 'running';
      setTestResults({ ...results });
      const test2Result = await testFunctionCalling();
      results.test2 = test2Result;
      setTestResults({ ...results });

      // Test 3: Vision
      await new Promise(r => setTimeout(r, 500));
      results.test3.status = 'running';
      setTestResults({ ...results });
      const test3Result = await testVision();
      results.test3 = test3Result;
      setTestResults({ ...results });

      // Test 4: Combined
      await new Promise(r => setTimeout(r, 500));
      results.test4.status = 'running';
      setTestResults({ ...results });
      const test4Result = await testVisionWithFunctionCalling();
      results.test4 = test4Result;
      setTestResults({ ...results });

      // Show summary popup
      const passedCount = Object.values(results).filter((r: any) => r.success).length;
      const totalCount = Object.keys(results).length;

      if (passedCount === totalCount) {
        alert(`✓ All Tests Passed! (${passedCount}/${totalCount})\n\nYour local LLM is ready for Browser Tools!`);
      } else {
        alert(`⚠️ ${passedCount}/${totalCount} Tests Passed\n\nSome tests failed. Click "View Details" to see more information.`);
      }

    } catch (error) {
      console.error('Test suite error:', error);
      alert(`❌ Test Suite Error\n\n${error}`);
    } finally {
      setIsTesting(false);
    }
  };

  const testEndpointReachability = async () => {
    const startTime = Date.now();
    try {
      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [{ role: 'user', content: 'Hello! Please respond with just "OK"' }],
          max_tokens: 10
        })
      });

      const duration = Date.now() - startTime;

      if (response.ok) {
        const data = await response.json();
        return {
          name: 'Endpoint Reachability',
          status: 'pass',
          success: true,
          duration,
          details: `✓ Endpoint is reachable!\n\nResponse Time: ${duration}ms\nStatus: ${response.status} ${response.statusText}`,
          data
        };
      } else {
        const error = await response.text();
        throw new Error(`HTTP ${response.status}: ${error}`);
      }
    } catch (error: any) {
      return {
        name: 'Endpoint Reachability',
        status: 'fail',
        success: false,
        details: `✗ Failed to connect to endpoint\n\nError: ${error.message}\n\nTroubleshooting:\n- Is LM Studio running?\n- Is the local server started?\n- Check the endpoint URL\n- Check CORS settings`,
        error: error.message
      };
    }
  };

  const testFunctionCalling = async () => {
    const startTime = Date.now();
    const tools = [{
      type: "function",
      function: {
        name: "click",
        description: "Click at specific coordinates on the page",
        parameters: {
          type: "object",
          properties: {
            x: { type: "number", description: "X coordinate" },
            y: { type: "number", description: "Y coordinate" }
          },
          required: ["x", "y"]
        }
      }
    }];

    try {
      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [{ role: 'user', content: 'Please click at coordinates x=500, y=300' }],
          tools: tools,
          tool_choice: 'auto'
        })
      });

      const duration = Date.now() - startTime;
      const data = await response.json();
      const hasToolCalls = data.choices?.[0]?.message?.tool_calls?.length > 0;

      if (hasToolCalls) {
        const toolCall = data.choices[0].message.tool_calls[0];
        return {
          name: 'Function Calling Support',
          status: 'pass',
          success: true,
          duration,
          details: `✓ Function calling is supported!\n\nResponse Time: ${duration}ms\nTool Call: ${toolCall.function?.name}(${toolCall.function?.arguments})`,
          data
        };
      } else {
        return {
          name: 'Function Calling Support',
          status: 'fail',
          success: false,
          details: `✗ Function calling not detected\n\nThe model did not return tool_calls in the expected format.`,
          data
        };
      }
    } catch (error: any) {
      return {
        name: 'Function Calling Support',
        status: 'fail',
        success: false,
        details: `✗ Test failed\n\nError: ${error.message}`,
        error: error.message
      };
    }
  };

  const testVision = async () => {
    const startTime = Date.now();

    // Create a simple test image
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'red';
    ctx.fillRect(0, 0, 100, 100);
    ctx.fillStyle = 'white';
    ctx.font = '30px Arial';
    ctx.fillText('TEST', 20, 60);
    const testImage = canvas.toDataURL('image/png');

    try {
      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: 'What color is this image? What text do you see?' },
                { type: 'image_url', image_url: { url: testImage } }
              ]
            }
          ]
        })
      });

      const duration = Date.now() - startTime;
      const data = await response.json();
      const responseText = data.choices?.[0]?.message?.content || '';
      const mentionsRed = responseText.toLowerCase().includes('red');
      const mentionsText = responseText.toLowerCase().includes('test');

      if (mentionsRed || mentionsText) {
        return {
          name: 'Vision Support',
          status: 'pass',
          success: true,
          duration,
          details: `✓ Vision is supported!\n\nResponse Time: ${duration}ms\nModel Response: ${responseText}\n\nDetected Red: ${mentionsRed ? '✓' : '✗'}\nDetected Text: ${mentionsText ? '✓' : '✗'}`,
          data
        };
      } else {
        return {
          name: 'Vision Support',
          status: 'fail',
          success: false,
          details: `✗ Vision not working correctly\n\nThe model did not correctly describe the image.\nExpected: Mention of "red" color and "TEST" text\nGot: ${responseText}`,
          data
        };
      }
    } catch (error: any) {
      return {
        name: 'Vision Support',
        status: 'fail',
        success: false,
        details: `✗ Test failed\n\nError: ${error.message}`,
        error: error.message
      };
    }
  };

  const testVisionWithFunctionCalling = async () => {
    const startTime = Date.now();

    // Create a test image with a button
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 300;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, 400, 300);
    ctx.fillStyle = '#4a9eff';
    ctx.fillRect(150, 120, 100, 40);
    ctx.fillStyle = 'white';
    ctx.font = '16px Arial';
    ctx.fillText('Click Me', 165, 145);
    const testImage = canvas.toDataURL('image/png');

    const tools = [{
      type: "function",
      function: {
        name: "click",
        description: "Click at specific coordinates on the page",
        parameters: {
          type: "object",
          properties: {
            x: { type: "number", description: "X coordinate" },
            y: { type: "number", description: "Y coordinate" }
          },
          required: ["x", "y"]
        }
      }
    }];

    try {
      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: 'This is a screenshot of a webpage. Please click on the blue button that says "Click Me". The image is 400x300 pixels.' },
                { type: 'image_url', image_url: { url: testImage } }
              ]
            }
          ],
          tools: tools,
          tool_choice: 'auto'
        })
      });

      const duration = Date.now() - startTime;
      const data = await response.json();
      const hasToolCalls = data.choices?.[0]?.message?.tool_calls?.length > 0;

      if (hasToolCalls) {
        const toolCall = data.choices[0].message.tool_calls[0];
        const args = JSON.parse(toolCall.function?.arguments || '{}');
        const xReasonable = args.x >= 100 && args.x <= 300;
        const yReasonable = args.y >= 80 && args.y <= 200;
        const coordinatesGood = xReasonable && yReasonable;

        return {
          name: 'Vision + Function Calling',
          status: coordinatesGood ? 'pass' : 'partial',
          success: coordinatesGood,
          duration,
          details: `${coordinatesGood ? '✓' : '⚠'} Vision + Function Calling ${coordinatesGood ? 'Working!' : 'Partially Working'}\n\nResponse Time: ${duration}ms\nTool Call: ${toolCall.function?.name}\nX: ${args.x} ${xReasonable ? '✓' : '✗ (Expected: 150-250)'}\nY: ${args.y} ${yReasonable ? '✓' : '✗ (Expected: 120-160)'}\n\nButton Location: Center ~(200, 140)`,
          data
        };
      } else {
        return {
          name: 'Vision + Function Calling',
          status: 'fail',
          success: false,
          details: `✗ Combined test failed\n\nThe model did not call the click function.`,
          data
        };
      }
    } catch (error: any) {
      return {
        name: 'Vision + Function Calling',
        status: 'fail',
        success: false,
        details: `✗ Test failed\n\nError: ${error.message}`,
        error: error.message
      };
    }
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

        {settings.provider === 'local' && settings.localLLMEndpoint && (
          <div className="test-section" style={{
            background: '#2a2a2a',
            border: '1px solid #444',
            borderRadius: '8px',
            padding: '20px',
            margin: '20px 0'
          }}>
            <h3 style={{ marginTop: 0, color: '#6db3ff' }}>🧪 Test Browser Tools</h3>
            <p style={{ color: '#b0b0b0', marginBottom: '15px' }}>
              Validate your local LLM's compatibility with Browser Tools (function calling + vision)
            </p>

            <button
              onClick={runBrowserToolsTest}
              disabled={isTesting}
              style={{
                background: isTesting ? '#555' : '#8b5cf6',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '5px',
                cursor: isTesting ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                marginRight: '10px'
              }}
            >
              {isTesting ? '⏳ Running Tests...' : '🚀 Run Browser Tools Test'}
            </button>

            {testResults && (
              <button
                onClick={() => setShowDetailedResults(!showDetailedResults)}
                style={{
                  background: '#10b981',
                  color: 'white',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500'
                }}
              >
                {showDetailedResults ? '📋 Hide Details' : '📋 View Details'}
              </button>
            )}

            {testResults && (
              <div style={{ marginTop: '20px' }}>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                  gap: '15px',
                  marginBottom: '15px'
                }}>
                  {Object.entries(testResults).map(([key, result]: [string, any]) => (
                    <div key={key} style={{
                      background: '#1a1a1a',
                      padding: '15px',
                      borderRadius: '8px',
                      borderLeft: `4px solid ${
                        result.status === 'pass' ? '#4caf50' :
                        result.status === 'fail' ? '#f44336' :
                        result.status === 'running' ? '#ff9800' : '#777'
                      }`
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong style={{ fontSize: '14px' }}>{result.name}</strong>
                        <span style={{
                          padding: '4px 12px',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          background: result.status === 'pass' ? '#4caf50' :
                                    result.status === 'fail' ? '#f44336' :
                                    result.status === 'running' ? '#ff9800' : '#777',
                          color: 'white'
                        }}>
                          {result.status === 'pass' ? '✓ PASS' :
                           result.status === 'fail' ? '✗ FAIL' :
                           result.status === 'running' ? '⏳ Running' :
                           result.status === 'partial' ? '⚠ Partial' : '○ Pending'}
                        </span>
                      </div>
                      {result.duration && (
                        <div style={{ fontSize: '12px', color: '#888' }}>
                          {result.duration}ms
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {showDetailedResults && (
                  <div style={{
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    padding: '15px',
                    maxHeight: '400px',
                    overflowY: 'auto'
                  }}>
                    <h4 style={{ marginTop: 0, color: '#6db3ff' }}>Detailed Results</h4>
                    {Object.entries(testResults).map(([key, result]: [string, any]) => (
                      <div key={key} style={{
                        marginBottom: '20px',
                        paddingBottom: '20px',
                        borderBottom: '1px solid #333'
                      }}>
                        <h5 style={{ color: '#fff', marginBottom: '10px' }}>
                          {result.status === 'pass' && '✓'}
                          {result.status === 'fail' && '✗'}
                          {result.status === 'partial' && '⚠'}
                          {result.status === 'running' && '⏳'}
                          {' '}{result.name}
                        </h5>
                        <pre style={{
                          background: '#1a1a1a',
                          padding: '10px',
                          borderRadius: '4px',
                          overflow: 'auto',
                          fontSize: '12px',
                          color: '#e0e0e0',
                          whiteSpace: 'pre-wrap'
                        }}>
                          {result.details || 'No details available'}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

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
