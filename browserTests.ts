// Browser Tools Test Suite
// Validates local LLM capabilities for browser automation

import type { Settings } from './types';
import {
  getInteractiveElements,
  annotateScreenshot,
  generateElementList,
  type InteractiveElement
} from './domMarking';

export interface TestResult {
  name: string;
  status: 'pass' | 'fail' | 'partial';
  success: boolean;
  duration?: number;
  details: string;
  screenshot?: string;
  data?: any;
  error?: string;
}

/**
 * Test 0: Viewport & Screenshot Validation
 * Ensures viewport dimensions match screenshot dimensions
 */
export async function testViewportValidation(): Promise<TestResult> {
  const startTime = Date.now();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error('No active tab found');
    }

    // Get viewport info
    const [viewport] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        width: window.innerWidth,
        height: window.innerHeight,
        scrollX: window.scrollX,
        scrollY: window.scrollY,
        devicePixelRatio: window.devicePixelRatio
      })
    });

    // Capture screenshot
    const screenshot = await chrome.tabs.captureVisibleTab({ format: 'png' });
    
    // Get screenshot dimensions
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = screenshot;
    });

    const screenshotDimensions = { width: img.width, height: img.height };
    const viewportData = viewport.result;

    // Calculate monitor and sidebar
    const monitorWidth = window.screen.width;
    const monitorHeight = window.screen.height;
    const sidebarWidth = monitorWidth - viewportData.width;

    const widthMatch = Math.abs(screenshotDimensions.width - viewportData.width) <= 1;
    const heightMatch = Math.abs(screenshotDimensions.height - viewportData.height) <= 1;
    const duration = Date.now() - startTime;

    if (widthMatch && heightMatch) {
      return {
        name: 'Viewport & Screenshot Validation',
        status: 'pass',
        success: true,
        duration,
        details: `✓ Viewport and screenshot dimensions match!\n\n` +
          `Monitor: ${monitorWidth}x${monitorHeight}\n` +
          `Sidebar Width: ~${sidebarWidth}px\n` +
          `Viewport (reported): ${viewportData.width}x${viewportData.height}\n` +
          `Screenshot (actual): ${screenshotDimensions.width}x${screenshotDimensions.height}\n` +
          `Device Pixel Ratio: ${viewportData.devicePixelRatio}\n` +
          `Scroll Position: ${viewportData.scrollX}, ${viewportData.scrollY}\n\n` +
          `✓ Dimensions validated in ${duration}ms`
      };
    } else {
      return {
        name: 'Viewport & Screenshot Validation',
        status: 'fail',
        success: false,
        duration,
        details: `✗ Dimension mismatch detected!\n\n` +
          `Viewport (reported): ${viewportData.width}x${viewportData.height}\n` +
          `Screenshot (actual): ${screenshotDimensions.width}x${screenshotDimensions.height}\n` +
          `Width Match: ${widthMatch ? '✓' : '✗'}\n` +
          `Height Match: ${heightMatch ? '✓' : '✗'}`
      };
    }
  } catch (error: any) {
    return {
      name: 'Viewport & Screenshot Validation',
      status: 'fail',
      success: false,
      details: `✗ Failed to validate viewport\n\nError: ${error.message}`,
      error: error.message
    };
  }
}

/**
 * Test 1: Endpoint Reachability
 */
export async function testEndpointReachability(settings: Settings): Promise<TestResult> {
  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 420000);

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
      details: `✗ Failed to connect to endpoint\n\nError: ${error.message}\n\nTroubleshooting:\n- Is LM Studio running?\n- Is the local server started?\n- Check the endpoint URL`,
      error: error.message
    };
  }
}

/**
 * Test 2: Function Calling Support
 */
export async function testFunctionCalling(settings: Settings): Promise<TestResult> {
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
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 420000);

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
}

/**
 * Test 3: Vision Support
 */
export async function testVision(settings: Settings): Promise<TestResult> {
  const startTime = Date.now();

  // Create test image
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
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 420000);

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
        details: `✗ Vision not working correctly\n\nExpected: Mention of "red" color and "TEST" text\nGot: ${responseText}`,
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
}

/**
 * Helper: Draw visual markers on screenshot
 * Shows where AI clicked vs actual element bounds
 */
async function drawMarkersOnScreenshot(
  screenshotDataUrl: string,
  aiClick: { x: number; y: number },
  actualBounds: { left: number; top: number; right: number; bottom: number; centerX: number; centerY: number }
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;

      // Draw original screenshot
      ctx.drawImage(img, 0, 0);

      // Draw actual search bar bounds (green box)
      ctx.strokeStyle = '#00FF00';
      ctx.lineWidth = 3;
      ctx.strokeRect(
        actualBounds.left,
        actualBounds.top,
        actualBounds.right - actualBounds.left,
        actualBounds.bottom - actualBounds.top
      );

      // Draw search bar center (green dot)
      ctx.fillStyle = '#00FF00';
      ctx.beginPath();
      ctx.arc(actualBounds.centerX, actualBounds.centerY, 5, 0, 2 * Math.PI);
      ctx.fill();

      // Draw AI click position (red crosshair)
      ctx.strokeStyle = '#FF0000';
      ctx.lineWidth = 3;
      const crosshairSize = 20;
      
      // Vertical line
      ctx.beginPath();
      ctx.moveTo(aiClick.x, aiClick.y - crosshairSize);
      ctx.lineTo(aiClick.x, aiClick.y + crosshairSize);
      ctx.stroke();
      
      // Horizontal line
      ctx.beginPath();
      ctx.moveTo(aiClick.x - crosshairSize, aiClick.y);
      ctx.lineTo(aiClick.x + crosshairSize, aiClick.y);
      ctx.stroke();

      // Red circle around click
      ctx.strokeStyle = '#FF0000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(aiClick.x, aiClick.y, 10, 0, 2 * Math.PI);
      ctx.stroke();

      // Add labels
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'left';

      // Label for actual search bar (green)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(actualBounds.left, actualBounds.top - 25, 200, 22);
      ctx.fillStyle = '#00FF00';
      ctx.fillText(
        `✓ Actual Search Bar`,
        actualBounds.left + 5,
        actualBounds.top - 8
      );

      // Label for AI click (red)
      const labelX = aiClick.x + 25;
      const labelY = aiClick.y - 10;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(labelX, labelY - 18, 150, 22);
      ctx.fillStyle = '#FF0000';
      ctx.fillText(
        `✗ AI Clicked Here`,
        labelX + 5,
        labelY
      );

      // Coordinates label
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(labelX, labelY + 10, 180, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(
        `(${Math.round(aiClick.x)}, ${Math.round(aiClick.y)})`,
        labelX + 5,
        labelY + 25
      );

      resolve(canvas.toDataURL('image/png'));
    };
    img.src = screenshotDataUrl;
  });
}

/**
 * Test 4: Vision + Function Calling - Google Search Test (Set-of-Marks)
 * TRUE VISION TEST: Navigate to google.com, find search bar using element IDs, type "HI google"
 */
export async function testVisionWithFunctionCalling(settings: Settings): Promise<TestResult> {
  const startTime = Date.now();
  let newTab: chrome.tabs.Tab | undefined;

  try {
    // Navigate to google.com in new tab
    newTab = await chrome.tabs.create({ url: 'https://www.google.com', active: true });
    
    if (!newTab.id) {
      throw new Error('Could not create new tab');
    }

    // Wait for page load (5 seconds)
    await new Promise(resolve => setTimeout(resolve, 5000));

    // === SET-OF-MARKS APPROACH ===
    // Step 1: Capture base screenshot
    const baseScreenshot = await chrome.tabs.captureVisibleTab({ format: 'png' });
    
    // Step 2: Get interactive elements from DOM (SAME MOMENT)
    let elements: InteractiveElement[] = [];
    let devicePixelRatio = 1;
    try {
      const result = await getInteractiveElements(newTab.id);
      elements = result.elements;
      devicePixelRatio = result.devicePixelRatio;
      console.log(`🔍 [Test 4 SoM] Found ${elements.length} interactive elements (DPR: ${devicePixelRatio})`);
    } catch (error: any) {
      console.error('🔍 [Test 4 SoM] Failed to get elements:', error);
    }

    // Step 3: Annotate screenshot with numbered markers (with DPI scaling)
    let annotatedScreenshot = baseScreenshot;
    if (elements.length > 0) {
      try {
        annotatedScreenshot = await annotateScreenshot(baseScreenshot, elements, devicePixelRatio);
        console.log('🔍 [Test 4 SoM] Screenshot annotated successfully with DPI scaling');
      } catch (error: any) {
        console.error('🔍 [Test 4 SoM] Failed to annotate screenshot:', error);
      }
    }

    // Step 4: Find the search bar element ID and validate
    const searchBarElement = elements.find(el => 
      el.tag === 'TEXTAREA' || el.tag === 'INPUT'
    );

    if (!searchBarElement) {
      // Close tab before returning error
      await chrome.tabs.remove(newTab.id);
      
      return {
        name: 'Vision + Function Calling',
        status: 'fail',
        success: false,
        screenshot: annotatedScreenshot,
        details: `✗ Could not find Google search bar element\n\nNo input/textarea elements were found in the DOM. This might be due to:\n- Page not fully loaded\n- Google changed their layout\n- Network issues\n\nFound ${elements.length} total interactive elements.`,
      };
    }

    console.log('🔍 [Test 4 SoM] Search bar is element #', searchBarElement.id);

    // Step 5: Generate element list for LLM
    const elementList = generateElementList(elements);

    // Step 6: Define Set-of-Marks tools
    const tools = [
      {
        type: "function",
        function: {
          name: "type_in_element",
          description: "Type text into a numbered input element from the screenshot",
          parameters: {
            type: "object",
            properties: {
              element_id: {
                type: "number",
                description: "The element number shown in green box on screenshot (e.g., 5 for element #5)"
              },
              text: {
                type: "string",
                description: "The text to type into the field"
              },
              press_enter: {
                type: "boolean",
                description: "Whether to press Enter after typing (default: false)"
              }
            },
            required: ["element_id", "text"]
          }
        }
      }
    ];

    // 7-minute timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 420000);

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
                text: `You are a browser automation assistant. This is a screenshot of Google's homepage.

🎯 TASK: Type "HI google" into the search bar.

📋 AVAILABLE ELEMENTS (numbered in GREEN boxes on screenshot):
${elementList}

✅ INSTRUCTIONS:
- Each interactive element has a GREEN numbered box (#1, #2, #3, etc.)
- Find the Google search input field in the screenshot
- Note its element number
- Call type_in_element with:
  - element_id: The number shown in the green box
  - text: "HI google"
  - press_enter: false

⚠️ USE ELEMENT IDs, NOT COORDINATES! This ensures 100% accuracy.`
              },
              { type: 'image_url', image_url: { url: annotatedScreenshot } }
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

    console.log('🔍 [Test 4 SoM Debug] Full LLM Response:', JSON.stringify(data, null, 2));

    const hasToolCalls = data.choices?.[0]?.message?.tool_calls?.length > 0;

    if (hasToolCalls) {
      const toolCall = data.choices[0].message.tool_calls[0];
      console.log('🔍 [Test 4 SoM Debug] Tool Call:', JSON.stringify(toolCall, null, 2));

      let args = JSON.parse(toolCall.function?.arguments || '{}');

      // === VALIDATE SET-OF-MARKS USAGE ===
      const toolName = toolCall.function?.name;
      const isSetOfMarks = toolName === 'type_in_element';
      const chosenElementId = args.element_id;
      const text = args.text;

      console.log('🔍 [Test 4 SoM] AI chose tool:', toolName);
      console.log('🔍 [Test 4 SoM] AI chose element ID:', chosenElementId);
      console.log('🔍 [Test 4 SoM] Correct element ID:', searchBarElement.id);

      // Check if AI correctly used Set-of-Marks
      const usedCorrectTool = isSetOfMarks;
      const choseCorrectElement = chosenElementId === searchBarElement.id;
      const passedTest = usedCorrectTool && choseCorrectElement;

      // Find what element the AI actually chose
      const chosenElement = elements.find(el => el.id === chosenElementId);

      // === EXECUTE THE ACTION AND CAPTURE RESULT ===
      let resultScreenshot = annotatedScreenshot;
      let actionExecuted = false;

      if (passedTest) {
        try {
          console.log('🔍 [Test 4 SoM] Executing typing action...');
          
          // Click on the search bar
          await chrome.scripting.executeScript({
            target: { tabId: newTab.id },
            func: (centerX: number, centerY: number, textToType: string) => {
              const element = document.elementFromPoint(centerX, centerY) as HTMLElement;
              if (element) {
                element.click();
                element.focus();
                
                // Type the text
                if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
                  element.value = textToType;
                  // Trigger input event so Google knows we typed
                  element.dispatchEvent(new Event('input', { bubbles: true }));
                }
              }
            },
            args: [searchBarElement.rect.centerX, searchBarElement.rect.centerY, text]
          });

          // Wait for text to appear (500ms)
          await new Promise(resolve => setTimeout(resolve, 500));

          // Capture result screenshot
          resultScreenshot = await chrome.tabs.captureVisibleTab({ format: 'png' });
          actionExecuted = true;
          
          console.log('🔍 [Test 4 SoM] Action executed and result captured!');
        } catch (error: any) {
          console.error('🔍 [Test 4 SoM] Failed to execute action:', error);
        }
      }

      // Close test tab
      await chrome.tabs.remove(newTab.id);

      return {
        name: 'Vision + Function Calling',
        status: passedTest ? 'pass' : 'fail',
        success: passedTest,
        duration,
        screenshot: resultScreenshot, // Show result screenshot (or annotated if action failed)
        details: `${passedTest ? '✓' : '✗'} Vision + Function Calling ${passedTest ? 'Working!' : 'Failed'}\n\n` +
          `🎯 Test Type: Set-of-Marks vision test - Google.com search\n` +
          `📋 Target: Find search bar using element IDs and type "HI google"\n` +
          `⏱️ Response Time: ${duration}ms\n\n` +
          `🤖 AI Response:\n` +
          `  Tool Called: ${toolName} ${usedCorrectTool ? '✅' : '❌ (expected: type_in_element)'}\n` +
          `  Element ID: #${chosenElementId} ${choseCorrectElement ? '✅' : '❌'}\n` +
          `  Text: "${text}"\n\n` +
          `🎯 Ground Truth:\n` +
          `  Search Bar Element: #${searchBarElement.id}\n` +
          `  Element Type: ${searchBarElement.tag}\n` +
          `  Element Text: "${searchBarElement.text || '(empty)'}"\n` +
          `  Position: (${Math.round(searchBarElement.rect.centerX)}, ${Math.round(searchBarElement.rect.centerY)})\n` +
          `  Size: ${Math.round(searchBarElement.rect.width)}x${Math.round(searchBarElement.rect.height)}px\n\n` +
          (chosenElement && !choseCorrectElement ? 
            `⚠️ AI chose wrong element:\n` +
            `  Element #${chosenElement.id}: ${chosenElement.tag}\n` +
            `  Text: "${chosenElement.text || '(empty)'}"\n` +
            `  Position: (${Math.round(chosenElement.rect.centerX)}, ${Math.round(chosenElement.rect.centerY)})\n\n`
            : '') +
          (actionExecuted ? 
            `✅ AI successfully used Set-of-Marks to find the search bar!\n` +
            `✅ Text "${text}" was typed into the search bar!\n\n` +
            `📸 Screenshot below shows the RESULT with typed text\n` +
            `🟢 Compare this to the initial screenshot with numbered boxes`
            : 
            `${passedTest ? '✅ AI successfully used Set-of-Marks to find the search bar!' : '❌ AI failed to identify the correct element'}\n\n` +
            `📸 Screenshot with numbered elements available below\n` +
            `🟢 Green boxes show all interactive elements with their IDs`
          ),
        data
      };
    } else {
      // Close tab if no tool calls
      if (newTab?.id) {
        await chrome.tabs.remove(newTab.id);
      }

      return {
        name: 'Vision + Function Calling',
        status: 'fail',
        success: false,
        duration,
        screenshot: annotatedScreenshot,
        details: `✗ Vision + Function Calling Failed\n\n` +
          `🎯 Test Type: Set-of-Marks vision test - Google.com search\n` +
          `📋 Target: Find search bar using element IDs and type "HI google"\n` +
          `⏱️ Response Time: ${duration}ms\n\n` +
          `❌ The model did not call the type_in_element function.\n\n` +
          `Found ${elements.length} interactive elements on the page.\n` +
          `📸 Screenshot with numbered elements available below`,
        data
      };
    }
  } catch (error: any) {
    // Close tab on error
    if (newTab?.id) {
      try {
        await chrome.tabs.remove(newTab.id);
      } catch {}
    }

    return {
      name: 'Vision + Function Calling',
      status: 'fail',
      success: false,
      details: `✗ Test failed\n\nError: ${error.message}`,
      error: error.message
    };
  }
}

/**
 * Run all tests sequentially
 */
export async function runAllTests(
  settings: Settings,
  onProgress?: (result: TestResult) => void,
  signal?: AbortSignal
): Promise<TestResult[]> {
  const results: TestResult[] = [];

  // Check for cancellation before each test
  if (signal?.aborted) {
    return results;
  }

  // Test 0
  const test0 = await testViewportValidation();
  results.push(test0);
  if (onProgress) onProgress(test0);

  if (signal?.aborted) {
    return results;
  }

  // Test 1
  const test1 = await testEndpointReachability(settings);
  results.push(test1);
  if (onProgress) onProgress(test1);

  if (signal?.aborted) {
    return results;
  }

  // Test 2
  const test2 = await testFunctionCalling(settings);
  results.push(test2);
  if (onProgress) onProgress(test2);

  if (signal?.aborted) {
    return results;
  }

  // Test 3
  const test3 = await testVision(settings);
  results.push(test3);
  if (onProgress) onProgress(test3);

  if (signal?.aborted) {
    return results;
  }

  // Test 4
  const test4 = await testVisionWithFunctionCalling(settings);
  results.push(test4);
  if (onProgress) onProgress(test4);

  return results;
}

