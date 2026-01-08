import { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Settings } from './types';
import { getModelProfile } from './browserTools/providers/modelProfiles';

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
    maxContextTokens: 100000,
    persistAICursor: false,
    preferredLanguage: 'English',
  });
  const [saved, setSaved] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showComposioKey, setShowComposioKey] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [showDetailedResults, setShowDetailedResults] = useState(false);
  const [detectedModel, setDetectedModel] = useState<{ name: string; displayName: string; format: string } | null>(null);
  const [detectingModel, setDetectingModel] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);

  useEffect(() => {
    // Load settings from chrome.storage
    chrome.storage.local.get(['atlasSettings'], (result) => {
      if (result.atlasSettings) {
        setSettings(result.atlasSettings);
        if (result.atlasSettings.availableModels) {
          setAvailableModels(result.atlasSettings.availableModels);
        }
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

      // Broadcast settings to all tabs' content scripts for cursor persistence
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, {
              type: 'SETTINGS_UPDATED',
              settings: settings
            }, () => {
              // Ignore errors if content script not loaded
              if (chrome.runtime.lastError) {
                // Silent fail - content script may not be injected in all tabs
              }
            });
          }
        });
      });
    });
  };

  const detectModel = async () => {
    if (!settings.localLLMEndpoint) {
      return;
    }

    setDetectingModel(true);
    try {
      const modelsEndpoint = settings.localLLMEndpoint.replace(/\/chat\/completions$/, '/models');
      const response = await fetch(modelsEndpoint);

      if (response.ok) {
        const data = await response.json();

        // Get all available models
        const models = data.data?.map((m: any) => m.id) || [];
        setAvailableModels(models);

        // Get currently loaded model (first one)
        const modelId = data.data?.[0]?.id;

        if (modelId) {
          const profile = getModelProfile(modelId);
          setDetectedModel({
            name: modelId,
            displayName: profile.displayName,
            format: profile.toolCallFormat
          });

          // Update settings with available models AND auto-select model if needed
          setSettings(prev => {
            const newSettings = { ...prev, availableModels: models };
            // Auto-select this model in settings if not already set or if set to auto
            if (!prev.model || prev.model === 'auto') {
              newSettings.model = modelId;
            }

            // Auto-save to chrome.storage so it shows in chat sidebar immediately
            chrome.storage.local.set({ atlasSettings: newSettings }, () => {
              // Notify sidebar to refresh settings
              chrome.runtime.sendMessage({ type: 'SETTINGS_UPDATED' }, () => {
                if (chrome.runtime.lastError) {
                  // Ignore - sidebar might not be open
                }
              });
            });

            return newSettings;
          });
        } else {
          setDetectedModel(null);
          // Just update available models
          setSettings(prev => ({ ...prev, availableModels: models }));
        }
      } else {
        setDetectedModel(null);
        setAvailableModels([]);
        setSettings(prev => ({ ...prev, availableModels: [] }));
      }
    } catch (error) {
      console.error('Failed to detect model:', error);
      setDetectedModel(null);
      setAvailableModels([]);
      setSettings(prev => ({ ...prev, availableModels: [] }));
    } finally {
      setDetectingModel(false);
    }
  };

  const runBrowserToolsTest = async () => {
    if (settings.provider !== 'local' || !settings.localLLMEndpoint) {
      alert('⚠️ Browser Tools testing is only available for Local LLM provider.\n\nPlease:\n1. Select "Local LLM" as provider\n2. Configure the endpoint URL\n3. Try again');
      return;
    }

    setIsTesting(true);
    setTestResults(null);

    const results = {
      test0: { name: 'Viewport & Screenshot Validation', status: 'running', details: null },
      test1: { name: 'Endpoint Reachability', status: 'pending', details: null },
      test2: { name: 'Function Calling Support', status: 'pending', details: null },
      test3: { name: 'Vision Support', status: 'pending', details: null },
      test4: { name: 'Vision + Function Calling', status: 'pending', details: null },
    };

    setTestResults({ ...results });

    try {
      // Test 0: Viewport & Screenshot Validation
      const test0Result = await testViewportAndScreenshot();
      results.test0 = test0Result as any;
      setTestResults({ ...results });

      if (!test0Result.success) {
        setIsTesting(false);
        return;
      }

      // Test 1: Endpoint Reachability
      await new Promise(r => setTimeout(r, 500));
      results.test1.status = 'running';
      setTestResults({ ...results });
      const test1Result = await testEndpointReachability();
      results.test1 = test1Result as any;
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
      results.test2 = test2Result as any;
      setTestResults({ ...results });

      // Test 3: Vision
      await new Promise(r => setTimeout(r, 500));
      results.test3.status = 'running';
      setTestResults({ ...results });
      const test3Result = await testVision();
      results.test3 = test3Result as any;
      setTestResults({ ...results });

      // Test 4: Combined (pass viewport info from Test 0)
      await new Promise(r => setTimeout(r, 500));
      results.test4.status = 'running';
      setTestResults({ ...results });
      const test4Result = await testVisionWithFunctionCalling(test0Result.viewportInfo);
      results.test4 = test4Result as any;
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

  const testViewportAndScreenshot = async () => {
    const startTime = Date.now();

    try {
      // Find any valid webpage tab (not chrome:// or extension pages)
      const allTabs = await chrome.tabs.query({ currentWindow: true });
      const validTab = allTabs.find(t =>
        t.url &&
        !t.url.startsWith('chrome://') &&
        !t.url.startsWith('chrome-extension://') &&
        !t.url.startsWith('about:') &&
        t.id !== undefined
      );

      if (!validTab || !validTab.id) {
        throw new Error('No valid webpage tab found. Please open a regular webpage (e.g., google.com, reddit.com) in another tab and try again.');
      }

      const tab = validTab;

      // Try to ping content script, inject if needed
      let contentScriptReady = false;
      try {
        await new Promise<void>((resolve, reject) => {
          chrome.tabs.sendMessage(tab.id!, { type: 'PING' }, (_response) => {
            if (chrome.runtime.lastError) {
              reject(new Error('Content script not ready'));
            } else {
              resolve();
            }
          });
        });
        contentScriptReady = true;
      } catch {
        // Content script not loaded, try to inject it
        try {
          if (tab.id) {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ['content.js']
            });
            // Wait for content script to initialize
            await new Promise(resolve => setTimeout(resolve, 500));
            contentScriptReady = true;
          }
        } catch (injectError: any) {
          throw new Error(`Failed to inject content script: ${injectError.message}`);
        }
      }

      if (!contentScriptReady) {
        throw new Error('Content script is not ready');
      }

      // Get viewport dimensions from page context
      const pageContext = await new Promise<any>((resolve, reject) => {
        chrome.tabs.sendMessage(tab.id!, { type: 'GET_PAGE_CONTEXT' }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else if (!response) {
            reject(new Error('No response from content script'));
          } else {
            resolve(response);
          }
        });
      });

      const viewport = pageContext.viewport;

      // Capture screenshot
      const screenshotDataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });

      // Extract screenshot dimensions
      const screenshotDimensions = await new Promise<{ width: number, height: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.width, height: img.height });
        img.onerror = () => reject(new Error('Failed to load screenshot'));
        img.src = screenshotDataUrl;
      });

      // Get monitor dimensions
      const monitorWidth = window.screen.width;
      const monitorHeight = window.screen.height;

      // Calculate sidebar width (approximate)
      const sidebarWidth = monitorWidth - viewport.width;

      // Validate dimensions match (accounting for device pixel ratio)
      // Screenshot is captured at native resolution (viewport × DPI)
      const expectedScreenshotWidth = viewport.width * viewport.devicePixelRatio;
      const expectedScreenshotHeight = viewport.height * viewport.devicePixelRatio;

      const widthMatch = Math.abs(screenshotDimensions.width - expectedScreenshotWidth) <= 2;
      const heightMatch = Math.abs(screenshotDimensions.height - expectedScreenshotHeight) <= 2;
      const dimensionsMatch = widthMatch && heightMatch;

      const duration = Date.now() - startTime;

      if (dimensionsMatch) {
        return {
          name: 'Viewport & Screenshot Validation',
          status: 'pass',
          success: true,
          duration,
          viewportInfo: viewport,
          screenshotDimensions,
          monitorDimensions: { width: monitorWidth, height: monitorHeight },
          sidebarWidth,
          details: `✓ Viewport and screenshot dimensions match!\n\n` +
            `Monitor: ${monitorWidth}x${monitorHeight}\n` +
            `Sidebar Width: ~${sidebarWidth}px\n` +
            `Viewport (CSS pixels): ${viewport.width}x${viewport.height}\n` +
            `Device Pixel Ratio: ${viewport.devicePixelRatio}x\n` +
            `Expected Screenshot: ${expectedScreenshotWidth}x${expectedScreenshotHeight}\n` +
            `Actual Screenshot: ${screenshotDimensions.width}x${screenshotDimensions.height}\n` +
            `Scroll Position: ${viewport.scrollX}, ${viewport.scrollY}\n\n` +
            `✓ DPI-aware validation passed in ${duration}ms`
        };
      } else {
        return {
          name: 'Viewport & Screenshot Validation',
          status: 'fail',
          success: false,
          duration,
          viewportInfo: viewport,
          screenshotDimensions,
          details: `✗ Dimension mismatch detected!\n\n` +
            `Viewport (reported): ${viewport.width}x${viewport.height}\n` +
            `Screenshot (actual): ${screenshotDimensions.width}x${screenshotDimensions.height}\n` +
            `Width Match: ${widthMatch ? '✓' : '✗'}\n` +
            `Height Match: ${heightMatch ? '✓' : '✗'}\n\n` +
            `This may cause coordinate issues with browser automation.`
        };
      }
    } catch (error: any) {
      return {
        name: 'Viewport & Screenshot Validation',
        status: 'fail',
        success: false,
        details: `✗ Failed to validate viewport\n\nError: ${error.message}\n\n` +
          `Troubleshooting:\n` +
          `- Ensure you're on a regular webpage (not chrome:// or extension pages)\n` +
          `- Try refreshing the page\n` +
          `- Check browser console for errors`,
        error: error.message
      };
    }
  };

  const testEndpointReachability = async () => {
    const startTime = Date.now();
    try {
      // 7-minute timeout for test
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 420000); // 7 minutes

      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [{ role: 'user', content: 'Hello! Please respond with just "OK"' }],
          max_tokens: 10
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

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
      // 7-minute timeout for test
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 420000); // 7 minutes

      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [{ role: 'user', content: 'Please click at coordinates x=500, y=300' }],
          tools: tools,
          tool_choice: 'auto'
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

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
      // 7-minute timeout for test
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 420000); // 7 minutes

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
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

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

  const testVisionWithFunctionCalling = async (viewportInfo: any) => {
    const startTime = Date.now();
    let newTab: chrome.tabs.Tab | undefined;

    try {
      // TRUE VISION TEST: Open Atlas sidebar in a tab and test viewport button
      // Get extension ID dynamically
      const extensionId = chrome.runtime.id;
      const sidebarUrl = `chrome-extension://${extensionId}/sidepanel.html`;

      // Open sidebar in a new tab
      newTab = await chrome.tabs.create({ url: sidebarUrl, active: true });

      if (!newTab.id) {
        throw new Error('Could not create new tab');
      }

      // Wait for sidebar to load (3 seconds)
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Capture screenshot of the sidebar
      const testImage = await chrome.tabs.captureVisibleTab({ format: 'png' });

      const tools = [{
        type: "function",
        function: {
          name: "click",
          description: "Click at specific coordinates on the page",
          parameters: {
            type: "object",
            properties: {
              x: { type: "number", description: "X coordinate in pixels" },
              y: { type: "number", description: "Y coordinate in pixels" }
            },
            required: ["x", "y"]
          }
        }
      }];

      // 7-minute timeout for test
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 420000); // 7 minutes

      const response = await fetch(settings.localLLMEndpoint!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model && settings.model !== 'auto' ? settings.model : undefined,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `You are a browser automation assistant. This is a screenshot of the Atlas Chat Sidebar with viewport dimensions ${viewportInfo.width}x${viewportInfo.height} pixels.

TASK: Click on the viewport information button (the 📐 ruler/measurement icon button).

INSTRUCTIONS:
- Analyze the screenshot carefully
- Find the 📐 icon button near the top of the sidebar (it's to the left of the browser tools toggle)
- The button shows viewport dimensions when clicked
- Call the click function with the exact pixel coordinates of the button's center
- Use your vision to determine the correct position - no hints about coordinates provided`
                },
                { type: 'image_url', image_url: { url: testImage } }
              ]
            }
          ],
          tools: tools,
          tool_choice: 'auto'
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const duration = Date.now() - startTime;
      const data = await response.json();

      // DEBUG: Log the full response
      console.log('🔍 [Test 4 Debug] Full LLM Response:', JSON.stringify(data, null, 2));

      const hasToolCalls = data.choices?.[0]?.message?.tool_calls?.length > 0;

      if (hasToolCalls) {
        const toolCall = data.choices[0].message.tool_calls[0];

        // DEBUG: Log the raw tool call
        console.log('🔍 [Test 4 Debug] Tool Call Object:', JSON.stringify(toolCall, null, 2));
        console.log('🔍 [Test 4 Debug] Raw Arguments String:', toolCall.function?.arguments);

        let args;
        try {
          args = JSON.parse(toolCall.function?.arguments || '{}');
          console.log('🔍 [Test 4 Debug] Parsed Arguments:', args);
        } catch (parseError) {
          console.error('🔍 [Test 4 Debug] JSON Parse Error:', parseError);
          return {
            name: 'Vision + Function Calling',
            status: 'fail',
            success: false,
            details: `✗ Failed to parse tool call arguments\n\nRaw arguments: ${toolCall.function?.arguments}\nParse error: ${parseError}`,
          } as any;
        }

        // DEBUG: Log coordinate types and values
        console.log('🔍 [Test 4 Debug] X coordinate:', args.x, 'Type:', typeof args.x, 'IsArray:', Array.isArray(args.x));
        console.log('🔍 [Test 4 Debug] Y coordinate:', args.y, 'Type:', typeof args.y, 'IsArray:', Array.isArray(args.y));


        // QWEN WORKAROUND: Fix coordinate formatting bug
        // Qwen models sometimes format coordinates as {"x": [494, 16]} instead of {"x": 494, "y": 16}
        let qwenWorkaroundApplied = false;
        if (Array.isArray(args.x) && args.x.length === 2 && args.y === undefined) {
          console.log('🔧 [Test 4] Qwen workaround applied: Converting x array to separate x,y', args.x);
          const [newX, newY] = args.x;
          args.x = newX;
          args.y = newY;
          qwenWorkaroundApplied = true;
        }

        // Ensure coordinates are numbers (handle arrays, strings, numbers)
        let clickX: number;
        let clickY: number;

        // Handle X coordinate (could be array, string, or number)
        if (Array.isArray(args.x)) {
          clickX = args.x[0]; // Take first element if array
          console.log('🔍 [Test 4 Debug] X was array, using first element:', clickX);
        } else if (typeof args.x === 'string') {
          clickX = parseFloat(args.x.replace(/,/g, ''));
        } else {
          clickX = args.x;
        }

        // Handle Y coordinate (could be array, string, or number)
        if (Array.isArray(args.y)) {
          clickY = args.y[0]; // Take first element if array
          console.log('🔍 [Test 4 Debug] Y was array, using first element:', clickY);
        } else if (typeof args.y === 'string') {
          clickY = parseFloat(args.y.replace(/,/g, ''));
        } else {
          clickY = args.y;
        }

        console.log('🔍 [Test 4 Debug] Cleaned coordinates:', { x: clickX, y: clickY });

        // TRUE VALIDATION: Find actual button bounds on sidebar
        // Inject script to find the viewport information button (📐 icon)
        const buttonBounds = await chrome.scripting.executeScript({
          target: { tabId: newTab.id },
          func: () => {
            // Find the viewport information button (should have the 📐 emoji or ruler icon)
            const buttons = Array.from(document.querySelectorAll('button'));
            const viewportButton = buttons.find(btn =>
              btn.textContent?.includes('📐') ||
              btn.getAttribute('title')?.toLowerCase().includes('viewport') ||
              btn.getAttribute('aria-label')?.toLowerCase().includes('viewport')
            ) as HTMLElement;

            if (viewportButton) {
              const rect = viewportButton.getBoundingClientRect();
              return {
                found: true,
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height,
                centerX: rect.left + rect.width / 2,
                centerY: rect.top + rect.height / 2
              };
            }
            return { found: false };
          }
        });

        // Close the test tab
        await chrome.tabs.remove(newTab.id);

        const buttonInfo = buttonBounds[0]?.result;

        if (!buttonInfo?.found) {
          return {
            name: 'Vision + Function Calling',
            status: 'fail',
            success: false,
            duration,
            screenshot: testImage,
            details: `✗ Could not find viewport information button (📐) on sidebar\n\nTest may have failed due to page load issues or button not found in DOM.`,
            data
          };
        }

        // Check if buttonInfo exists
        if (!buttonInfo) {
          return {
            name: 'Vision + Function Calling',
            status: 'fail',
            success: false,
            details: `✗ Test failed\n\nCould not find button info in viewport context.`,
            data
          };
        }

        // Check if clicked coordinates are INSIDE the button bounds
        const clickedInsideButton =
          clickX >= (buttonInfo.left || 0) &&
          clickX <= (buttonInfo.right || 0) &&
          clickY >= (buttonInfo.top || 0) &&
          clickY <= (buttonInfo.bottom || 0);

        // Calculate distance from button center
        const centerX = buttonInfo.centerX || 0;
        const centerY = buttonInfo.centerY || 0;
        const distance = Math.sqrt(
          Math.pow(clickX - centerX, 2) +
          Math.pow(clickY - centerY, 2)
        );

        return {
          name: 'Vision + Function Calling',
          status: clickedInsideButton ? 'pass' : 'fail',
          success: clickedInsideButton,
          duration,
          screenshot: testImage,
          clickedAt: { x: Math.round(clickX), y: Math.round(clickY) },
          buttonCenter: { x: Math.round(centerX), y: Math.round(centerY) },
          details: `${clickedInsideButton ? '✓' : '✗'} Vision + Function Calling ${clickedInsideButton ? 'Working!' : 'Failed'}\n\n` +
            `Test Type: True vision test - Atlas Sidebar viewport button\n` +
            `Target: 📐 Viewport Information button\n` +
            `Response Time: ${duration}ms\n` +
            `${qwenWorkaroundApplied ? '🔧 Qwen Workaround Applied: Coordinates were formatted as array [x,y] and have been corrected.\n\n' : ''}` +
            `Tool Call: ${toolCall.function?.name}\n` +
            `AI Clicked: (${Math.round(clickX)}, ${Math.round(clickY)})\n` +
            `Button Bounds: (${Math.round(buttonInfo.left || 0)}, ${Math.round(buttonInfo.top || 0)}) to (${Math.round(buttonInfo.right || 0)}, ${Math.round(buttonInfo.bottom || 0)})\n` +
            `Button Center: (${Math.round(centerX)}, ${Math.round(centerY)})\n` +
            `Distance from Center: ${Math.round(distance)}px\n` +
            `Button Size: ${Math.round(buttonInfo.width || 0)}x${Math.round(buttonInfo.height || 0)}px\n` +
            `Viewport: ${viewportInfo.width}x${viewportInfo.height}\n\n` +
            `${clickedInsideButton ? '✅ AI successfully found and clicked the viewport button!' : '❌ AI clicked outside the button bounds'}\n\n` +
            `📸 Screenshot of Atlas Sidebar available below\n` +
            `🐛 Check browser console for detailed debug logs`,
          data
        } as any;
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
      // Try to close the test tab if it was created
      try {
        if (newTab?.id) {
          await chrome.tabs.remove(newTab.id);
        }
      } catch (closeError) {
        console.error('Could not close test tab:', closeError);
      }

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
          <label>Preferred Language</label>
          <select
            value={settings.preferredLanguage || 'English'}
            onChange={(e) => setSettings({ ...settings, preferredLanguage: e.target.value })}
            className="model-select"
          >
            <option value="English">English</option>
            <option value="Spanish">Spanish (Español)</option>
            <option value="French">French (Français)</option>
            <option value="German">German (Deutsch)</option>
            <option value="Italian">Italian (Italiano)</option>
            <option value="Portuguese">Portuguese (Português)</option>
            <option value="Chinese (Simplified)">Chinese (Simplified) (简体中文)</option>
            <option value="Japanese">Japanese (日本語)</option>
            <option value="Korean">Korean (한국어)</option>
            <option value="Russian">Russian (Русский)</option>
            <option value="Hindi">Hindi (हिन्दी)</option>
            <option value="Arabic">Arabic (العربية)</option>
          </select>
          <p className="help-text">The AI will strictly respond in this language.</p>
        </div>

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

            {/* Model Detection */}
            <div style={{ marginTop: '12px' }}>
              <button
                onClick={detectModel}
                disabled={detectingModel || !settings.localLLMEndpoint}
                style={{
                  padding: '8px 16px',
                  background: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: detectingModel || !settings.localLLMEndpoint ? 'not-allowed' : 'pointer',
                  opacity: detectingModel || !settings.localLLMEndpoint ? 0.5 : 1,
                  fontSize: '13px'
                }}
              >
                {detectingModel ? 'Detecting...' : '🔍 Detect Model from LM Studio'}
              </button>

              {detectedModel && (
                <div style={{
                  marginTop: '12px',
                  padding: '12px',
                  background: '#1a3a1a',
                  border: '1px solid #2d5a2d',
                  borderRadius: '4px',
                  fontSize: '13px'
                }}>
                  <div style={{ color: '#4ade80', marginBottom: '6px', fontWeight: 500 }}>
                    ✓ Model Detected
                  </div>
                  <div style={{ color: '#a0a0a0' }}>
                    <strong style={{ color: '#fff' }}>{detectedModel.displayName}</strong>
                    <br />
                    Model ID: <code style={{ fontSize: '12px', background: '#2a2a2a', padding: '2px 6px', borderRadius: '3px' }}>{detectedModel.name}</code>
                    <br />
                    Tool Format: <code style={{ fontSize: '12px', background: '#2a2a2a', padding: '2px 6px', borderRadius: '3px' }}>{detectedModel.format}</code>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {settings.provider === 'local' && (
          <div className="setting-group">
            <label>Model Name</label>

            {availableModels.length > 0 && (
              <select
                value={availableModels.includes(settings.model) ? settings.model : 'custom'}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setSettings({ ...settings, model: 'custom' });
                  } else {
                    setSettings({ ...settings, model: e.target.value });
                  }
                }}
                className="model-select"
                style={{ marginBottom: settings.model === 'custom' ? '10px' : '0' }}
              >
                {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                <option value="custom">Custom / Manual Entry</option>
              </select>
            )}

            {(availableModels.length === 0 || settings.model === 'custom') && (
              <input
                type="text"
                value={settings.model === 'custom' || settings.model === 'auto' ? '' : settings.model}
                onChange={(e) => setSettings({ ...settings, model: e.target.value || 'custom' })}
                placeholder={availableModels.length === 0 ? "Leave empty for auto-detect" : "Enter model ID manually"}
                className="api-key-input"
              />
            )}

            <p className="help-text">
              {availableModels.length > 0
                ? "Select a model from the list or choose Custom to enter manually."
                : "Optional: Specify model name if your endpoint requires it. Leave empty to auto-detect from endpoint."}
            </p>
          </div>
        )}

        {settings.provider === 'local' && (
          <div className="setting-group">
            <label>Max Context Tokens</label>
            <input
              type="number"
              value={settings.maxContextTokens || 100000}
              onChange={(e) => setSettings({ ...settings, maxContextTokens: parseInt(e.target.value) || 100000 })}
              placeholder="100000"
              className="api-key-input"
              min="1000"
              max="1000000"
              step="1000"
            />
            <p className="help-text">
              Enter the context length shown in LM Studio for your active model.
            </p>
          </div>
        )}

        {/* Auto-Pilot Mode Settings (Improvement #4) */}
        {settings.provider === 'local' && (
          <div className="setting-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="checkbox"
                checked={settings.autoPilotEnabled || false}
                onChange={(e) => setSettings({ ...settings, autoPilotEnabled: e.target.checked })}
                style={{ width: 'auto', margin: 0 }}
              />
              Auto-Pilot Mode (Experimental)
            </label>
            <p className="help-text">
              Run Browser Tools in the background with automatic retry and continuation.
            </p>

            {settings.autoPilotEnabled && (
              <div style={{ marginTop: '12px', paddingLeft: '24px' }}>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '13px', color: '#888' }}>Max Steps</label>
                  <input
                    type="number"
                    value={settings.autoPilotMaxSteps || 10}
                    onChange={(e) => setSettings({ ...settings, autoPilotMaxSteps: parseInt(e.target.value) || 10 })}
                    placeholder="10"
                    className="api-key-input"
                    min="1"
                    max="50"
                    style={{ marginTop: '4px' }}
                  />
                  <p className="help-text">Maximum number of actions to execute automatically.</p>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                  <input
                    type="checkbox"
                    checked={settings.autoPilotAutoRetry !== false}
                    onChange={(e) => setSettings({ ...settings, autoPilotAutoRetry: e.target.checked })}
                    style={{ width: 'auto', margin: 0 }}
                  />
                  Auto-retry failed actions
                </label>
                <p className="help-text">Automatically retry failed actions without user intervention.</p>
              </div>
            )}
          </div>
        )}

        {/* Cursor Visibility Settings */}
        <div className="setting-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              type="checkbox"
              checked={settings.persistAICursor || false}
              onChange={(e) => setSettings({ ...settings, persistAICursor: e.target.checked })}
              style={{ width: 'auto', margin: 0 }}
            />
            Keep AI Cursor Visible
          </label>
          <p className="help-text">
            When enabled, the red AI cursor will remain visible during browser automation instead of auto-hiding after 1.5 seconds.
          </p>
        </div>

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
                      borderLeft: `4px solid ${result.status === 'pass' ? '#4caf50' :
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

                        {/* Show screenshot for Test 4 if available */}
                        {result.screenshot && (
                          <div style={{ marginTop: '15px' }}>
                            <h6 style={{ color: '#6db3ff', marginBottom: '10px' }}>📸 Test Screenshot</h6>
                            <div style={{
                              position: 'relative',
                              maxWidth: '100%',
                              border: '2px solid #333',
                              borderRadius: '8px',
                              overflow: 'hidden'
                            }}>
                              <img
                                src={result.screenshot}
                                alt="Test screenshot"
                                style={{
                                  width: '100%',
                                  display: 'block',
                                  cursor: 'pointer'
                                }}
                                onClick={() => {
                                  // Open in new tab when clicked
                                  const win = window.open();
                                  if (win) {
                                    win.document.write(`
                                      <html>
                                        <head>
                                          <title>Test 4 Screenshot - Full Size</title>
                                          <style>
                                            body { margin: 0; padding: 20px; background: #1a1a1a; }
                                            img { max-width: 100%; border: 2px solid #444; }
                                            .info { color: white; font-family: Arial; margin-bottom: 15px; background: #2a2a2a; padding: 15px; border-radius: 8px; }
                                          </style>
                                        </head>
                                        <body>
                                          <div class="info">
                                            <h3>Test 4: What The Model Saw</h3>
                                            <p><strong>Test Type:</strong> Real UI Button (Save Settings)</p>
                                            <p><strong>Save Button Center:</strong> (${result.buttonCenter.x}, ${result.buttonCenter.y})</p>
                                            <p><strong>Model Clicked At:</strong> (${result.clickedAt.x}, ${result.clickedAt.y})</p>
                                            <p style="color: #ff6b6b;">🔴 Look at where the model clicked: (${result.clickedAt.x}, ${result.clickedAt.y})</p>
                                            <p style="color: #4a9eff;">🔵 The "Save Settings" button should be visible in the screenshot</p>
                                          </div>
                                          <img src="${result.screenshot}" />
                                        </body>
                                      </html>
                                    `);
                                  }
                                }}
                              />
                              {/* Overlay click marker */}
                              {result.clickedAt && (
                                <div style={{
                                  position: 'absolute',
                                  left: `${result.clickedAt.x}px`,
                                  top: `${result.clickedAt.y}px`,
                                  width: '20px',
                                  height: '20px',
                                  border: '3px solid red',
                                  borderRadius: '50%',
                                  background: 'rgba(255, 0, 0, 0.3)',
                                  transform: 'translate(-50%, -50%)',
                                  pointerEvents: 'none'
                                }} />
                              )}
                            </div>
                            <p style={{ fontSize: '11px', color: '#888', marginTop: '8px', fontStyle: 'italic' }}>
                              🖱️ Click image to view full size in new tab
                            </p>
                          </div>
                        )}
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
