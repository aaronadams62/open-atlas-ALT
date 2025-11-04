// Local LLM Browser Tools Implementation
// Provides browser automation capabilities using local LLMs with vision and function calling
// Supports OpenAI-compatible APIs (LM Studio, Ollama, vLLM, etc.)

import type { Message, Settings, OpenAIToolCall, ViewportInfo } from './types';
import { BROWSER_TOOL_DEFINITIONS, getCanonicalFunctionName } from './browserToolDefinitions';
import {
  captureScreenshot,
  executeToolAction,
  getPageContext,
  logBrowserTools,
  wait,
  requiresUserConfirmation,
  formatActionForDisplay
} from './browserToolsCommon';
import {
  getInteractiveElements,
  annotateScreenshot,
  generateElementList,
  createElementMap,
  type InteractiveElement
} from './domMarking';

/**
 * Generates the system prompt with dynamic viewport information
 * This is called fresh each time Browser Tools starts to handle screen changes
 */
async function generateSystemPrompt(): Promise<{ prompt: string; viewport: ViewportInfo }> {
  // Default fallback viewport
  const defaultViewport: ViewportInfo = {
    width: 1920,
    height: 1080,
    scrollX: 0,
    scrollY: 0,
    devicePixelRatio: 1
  };

  let viewport: ViewportInfo = defaultViewport;

  try {
    // Try to get fresh page context with current viewport dimensions
    const pageContext = await getPageContext();
    
    // Use actual viewport if available, otherwise use default
    viewport = pageContext.viewport || defaultViewport;
    
    logBrowserTools('info', `Page context retrieved: ${pageContext.url || 'unknown'}`);
  } catch (error: any) {
    // If content script isn't loaded or there's an error, use default viewport
    logBrowserTools('warn', `Could not get page context: ${error.message}. Using default viewport.`);
  }

  const systemPrompt = `You are a browser automation assistant with computer vision and control capabilities.

CURRENT VIEWPORT DIMENSIONS:
- Width: ${viewport.width} pixels
- Height: ${viewport.height} pixels
- Scroll Position: (${viewport.scrollX}, ${viewport.scrollY})
- Device Pixel Ratio: ${viewport.devicePixelRatio}

🎯 ELEMENT-BASED INTERACTION (RECOMMENDED):
Screenshots show numbered green boxes around interactive elements.
- ALWAYS prefer click_element({ element_id: N }) over coordinate-based click
- ALWAYS prefer type_in_element({ element_id: N, text: "..." }) for inputs
- Example: To click the search button marked as #5, use click_element({ element_id: 5 })
- The element list below shows all available elements with their numbers

FALLBACK COORDINATE RULES (if element marking unavailable):
- All coordinates MUST be within the viewport bounds (0 to ${viewport.width} for X, 0 to ${viewport.height} for Y)
- Top-left corner is (0, 0)
- Bottom-right corner is (${viewport.width}, ${viewport.height})
- The center of the screen is approximately (${Math.floor(viewport.width / 2)}, ${Math.floor(viewport.height / 2)})

AVAILABLE ACTIONS:
You can call browser automation functions to control the page. Use the provided tools/functions to:
- click_element(element_id) - PREFERRED: Click numbered elements (100% accurate)
- type_in_element(element_id, text) - PREFERRED: Type in numbered input fields
- Navigate to URLs
- Click on elements by coordinates (fallback only)
- Scroll the page
- Take screenshots to see the current state
- Get detailed page information

GUIDELINES FOR ACCURATE AUTOMATION:
1. ALWAYS analyze screenshots carefully before taking actions
2. PREFER element-based actions (click_element, type_in_element) over coordinate-based
3. Look for green numbered boxes on elements in the screenshot
4. If an element is numbered, use its element_id rather than guessing coordinates
5. If an action fails, analyze why and try a different approach
6. Wait for pages to load after navigation before taking more actions
7. Describe what you're doing so the user understands your actions

TASK COMPLETION:
- When the user's request is fully completed, explain what you did
- If you cannot complete a task, explain why clearly and suggest alternatives
- Always provide helpful context about the current page state`;

  return { prompt: systemPrompt, viewport };
}

/**
 * Capture screenshot with DOM element marking (Set-of-Marks approach)
 * Returns annotated screenshot and element map for lookup
 */
async function captureMarkedScreenshot(): Promise<{
  screenshot: string;
  elements: InteractiveElement[];
  elementMap: Map<number, InteractiveElement>;
  elementList: string;
}> {
  // Get current active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  if (!tab.id) {
    throw new Error('No active tab found');
  }

  // Step 1: Capture base screenshot
  const baseScreenshot = await captureScreenshot();
  
  // Step 2: Query DOM for interactive elements
  let elements: InteractiveElement[] = [];
  try {
    elements = await getInteractiveElements(tab.id);
    logBrowserTools('info', `Found ${elements.length} interactive elements`);
  } catch (error: any) {
    logBrowserTools('warn', `Could not get interactive elements: ${error.message}`);
    // Return unmarked screenshot as fallback
    return {
      screenshot: baseScreenshot,
      elements: [],
      elementMap: new Map(),
      elementList: 'Element marking unavailable - using coordinate-based fallback.'
    };
  }

  // Step 3: Annotate screenshot with numbered markers
  let annotatedScreenshot = baseScreenshot;
  if (elements.length > 0) {
    try {
      annotatedScreenshot = await annotateScreenshot(baseScreenshot, elements);
      logBrowserTools('info', `Screenshot annotated with ${elements.length} element markers`);
    } catch (error: any) {
      logBrowserTools('warn', `Could not annotate screenshot: ${error.message}`);
      // Use base screenshot as fallback
    }
  }

  // Step 4: Create element map and list
  const elementMap = createElementMap(elements);
  const elementList = generateElementList(elements);

  return {
    screenshot: annotatedScreenshot,
    elements,
    elementMap,
    elementList
  };
}

/**
 * Main streaming function for Local LLM Browser Tools
 * Implements the agentic loop with vision and function calling
 */
export async function streamWithLocalLLMBrowserTools(
  settings: Settings,
  messages: Message[],
  onChunk: (text: string) => void,
  onComplete: () => void,
  onError: (error: string) => void,
  abortSignal?: AbortSignal
) {
  const MAX_TURNS = 30;
  let currentTurn = 0;
  const conversationHistory: any[] = [];
  
  // Track element maps for each screenshot (for element-based interactions)
  let currentElementMap = new Map<number, InteractiveElement>();

  try {
    logBrowserTools('info', 'Starting Local LLM Browser Tools session');

    // Step 1: Generate system prompt with fresh viewport dimensions
    const { prompt: systemPrompt, viewport } = await generateSystemPrompt();
    logBrowserTools('info', `Viewport detected: ${viewport.width}x${viewport.height}`);

    // Step 2: Capture initial screenshot with DOM marking (Set-of-Marks approach)
    onChunk('\n[Capturing screenshot and marking interactive elements...]\n');
    const { screenshot: initialScreenshot, elementMap, elementList, elements } = await captureMarkedScreenshot();
    currentElementMap = elementMap;
    logBrowserTools('info', `Screenshot captured with ${elements.length} marked elements: ${(initialScreenshot.length / 1024).toFixed(1)}KB`);

    // Step 3: Build initial message with screenshot and element list
    const userMessage = messages[messages.length - 1].content;

    conversationHistory.push({
      role: 'system',
      content: systemPrompt
    });

    // Add element list to user message if available
    const userMessageText = elements.length > 0 
      ? `${userMessage}\n\n${elementList}`
      : userMessage;

    conversationHistory.push({
      role: 'user',
      content: [
        { type: 'text', text: userMessageText },
        { type: 'image_url', image_url: { url: initialScreenshot } }
      ]
    });

    // Step 4: Agentic loop - continue until task complete or max turns
    while (currentTurn < MAX_TURNS) {
      if (abortSignal?.aborted) {
        logBrowserTools('info', 'Browser Tools aborted by user');
        break;
      }

      currentTurn++;
      logBrowserTools('info', `Turn ${currentTurn}/${MAX_TURNS}`);

      // Call local LLM
      const response = await callLocalLLM(
        settings,
        conversationHistory,
        abortSignal
      );

      // Check if response has tool calls
      const toolCalls = response.tool_calls;

      if (toolCalls && toolCalls.length > 0) {
        // Model wants to use tools
        logBrowserTools('info', `Model requested ${toolCalls.length} tool call(s)`);

        // Add assistant's response to history
        conversationHistory.push({
          role: 'assistant',
          content: response.content || null,
          tool_calls: toolCalls
        });

        // Show user what's happening
        if (response.content) {
          onChunk(response.content);
        }

        // Execute each tool call
        const toolResults: any[] = [];

        for (const toolCall of toolCalls) {
          const funcName = toolCall.function.name;
          const canonicalName = getCanonicalFunctionName(funcName);
          const args = JSON.parse(toolCall.function.arguments);

          // QWEN WORKAROUND: Fix coordinate formatting bug
          // Qwen models sometimes format coordinates as {"x": [494, 16]} instead of {"x": 494, "y": 16}
          // when combining vision + function calling. This detects and corrects that pattern.
          if (Array.isArray(args.x) && args.x.length === 2 && args.y === undefined) {
            logBrowserTools('warn', `Qwen workaround applied: Converting x array ${JSON.stringify(args.x)} to separate x,y`);
            const [newX, newY] = args.x;
            args.x = newX;
            args.y = newY;
          }

          // Show user what action is being executed
          const actionDisplay = formatActionForDisplay(canonicalName, args);
          onChunk(`\n[Executing: ${actionDisplay}]\n`);
          logBrowserTools('info', `Executing ${actionDisplay}`);

          // Check if action requires confirmation
          const pageContext = await getPageContext();
          if (requiresUserConfirmation(canonicalName, args, pageContext)) {
            const confirmed = confirm(
              `🔒 Confirm Action\n\nAction: ${actionDisplay}\nPage: ${pageContext.url}\n\n⚠️ This action requires confirmation.\n\nProceed?`
            );

            if (!confirmed) {
              onChunk(`\n[Action cancelled by user]\n`);
              toolResults.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: JSON.stringify({
                  success: false,
                  error: 'Action cancelled by user'
                })
              });
              continue;
            }
          }

          // Execute the tool with retry logic (Phase 3)
          const MAX_RETRIES = 3;
          let retryCount = 0;
          let finalResult: any = null;
          let retryErrors: string[] = [];

          while (retryCount < MAX_RETRIES && !finalResult?.success) {
            retryCount++;

            try {
              // Show retry attempt if not first try
              if (retryCount > 1) {
                onChunk(`\n[Retry attempt ${retryCount}/${MAX_RETRIES}...]\n`);
                logBrowserTools('info', `Retry attempt ${retryCount} for ${actionDisplay}`);
              }

              const result = await executeBrowserTool(canonicalName, args, currentElementMap);

              if (result.success) {
                // Success! Show confirmation and store result
                onChunk(`✓ ${result.message || 'Success'}\n`);
                finalResult = result;

                toolResults.push({
                  role: 'tool',
                  tool_call_id: toolCall.id,
                  content: JSON.stringify(result)
                });

                // Wait after actions to let page settle
                if (canonicalName === 'navigate' || canonicalName === 'go_back' || canonicalName === 'go_forward') {
                  await wait(2500); // Wait for navigation
                } else {
                  await wait(500); // Brief wait for other actions
                }

              } else {
                // Action failed - handle based on retry count
                const errorMsg = result.error || result.message || 'Action failed';
                retryErrors.push(`Attempt ${retryCount}: ${errorMsg}`);

                onChunk(`✗ ${errorMsg}\n`);
                logBrowserTools('warn', `Attempt ${retryCount} failed: ${errorMsg}`);

                if (retryCount < MAX_RETRIES) {
                  // We have retries left - gather enhanced context for better retry

                  if (retryCount === 1) {
                    // ATTEMPT 2 PREP: Capture fresh screenshot to see current state
                    onChunk(`[Capturing fresh screenshot for retry...]\n`);
                    try {
                      const retryScreenshot = await captureScreenshot();
                      result.retryScreenshot = retryScreenshot;
                      logBrowserTools('info', 'Fresh screenshot captured for retry analysis');
                    } catch (err: any) {
                      logBrowserTools('warn', `Could not capture retry screenshot: ${err.message}`);
                    }

                  } else if (retryCount === 2) {
                    // ATTEMPT 3 PREP: Get DOM context to help locate elements
                    onChunk(`[Getting page structure for retry...]\n`);
                    try {
                      const domContext = await getPageContext();
                      result.domContext = {
                        url: domContext.url,
                        title: domContext.title,
                        interactiveElements: domContext.interactiveElements?.slice(0, 20),
                        links: domContext.links?.slice(0, 10),
                        forms: domContext.forms
                      };
                      logBrowserTools('info', 'Page structure retrieved for retry analysis');
                    } catch (err: any) {
                      logBrowserTools('warn', `Could not get page context: ${err.message}`);
                    }
                  }

                  // Wait before retry
                  await wait(1000);

                } else {
                  // MAX_RETRIES reached - trigger human-in-loop (Phase 3 Task 13)
                  onChunk(`\n⚠️ Action failed after ${MAX_RETRIES} attempts.\n`);
                  logBrowserTools('error', `Action failed after ${MAX_RETRIES} attempts: ${retryErrors.join('; ')}`);

                  // Build comprehensive failure report
                  const failureReport: any = {
                    success: false,
                    error: `Failed after ${MAX_RETRIES} attempts`,
                    retryHistory: retryErrors,
                    actionAttempted: actionDisplay,
                    needsHumanHelp: true  // Flag for future human-in-loop implementation
                  };

                  // Include any enhanced context from last attempt
                  if (result.retryScreenshot) {
                    failureReport.lastScreenshot = result.retryScreenshot;
                  }
                  if (result.domContext) {
                    failureReport.pageStructure = result.domContext;
                  }

                  toolResults.push({
                    role: 'tool',
                    tool_call_id: toolCall.id,
                    content: JSON.stringify(failureReport)
                  });

                  // TODO: Task 13 - Trigger human-in-loop watch mode here
                  onChunk(`\n[Human-in-loop mode will be available in next update]\n`);
                }
              }

            } catch (error: any) {
              // Exception during execution
              const errorMsg = error.message || 'Unknown error';
              retryErrors.push(`Attempt ${retryCount}: ${errorMsg}`);

              logBrowserTools('error', `Tool execution exception on attempt ${retryCount}: ${errorMsg}`);
              onChunk(`✗ Error: ${errorMsg}\n`);

              if (retryCount >= MAX_RETRIES) {
                // No more retries - report failure
                toolResults.push({
                  role: 'tool',
                  tool_call_id: toolCall.id,
                  content: JSON.stringify({
                    success: false,
                    error: `Exception after ${MAX_RETRIES} attempts: ${retryErrors.join('; ')}`,
                    retryHistory: retryErrors,
                    needsHumanHelp: true
                  })
                });
              } else {
                // Wait before retry
                await wait(1000);
              }
            }
          }
        }

        // Add tool results to conversation
        conversationHistory.push(...toolResults);

        // Take new screenshot after actions with element marking
        onChunk('\n[Capturing updated screenshot...]\n');
        const { screenshot: newScreenshot, elementMap: newElementMap, elementList: newElementList, elements: newElements } = await captureMarkedScreenshot();
        currentElementMap = newElementMap; // Update element map for next turn
        logBrowserTools('info', `Updated screenshot captured with ${newElements.length} marked elements`);

        // Add follow-up message with new screenshot and element list
        const followUpText = newElements.length > 0 
          ? `Tool execution complete. Current state:\n\n${newElementList}`
          : 'Tool execution complete. Current state shown in screenshot.';

        conversationHistory.push({
          role: 'user',
          content: [
            { type: 'text', text: followUpText },
            { type: 'image_url', image_url: { url: newScreenshot } }
          ]
        });

      } else {
        // No tool calls - model is done or responding with text
        if (response.content) {
          onChunk(response.content);
        }

        // Check if model indicates completion
        const contentLower = response.content?.toLowerCase() || '';
        if (
          contentLower.includes('task complete') ||
          contentLower.includes('successfully completed') ||
          contentLower.includes('all done') ||
          contentLower.includes('finished')
        ) {
          logBrowserTools('info', 'Task completed');
          break;
        }

        // No tools and no clear completion - might be asking for clarification
        conversationHistory.push({
          role: 'assistant',
          content: response.content
        });

        // If model isn't using tools and doesn't indicate completion, we should stop
        // to avoid infinite loop of text responses
        logBrowserTools('info', 'Model stopped using tools, ending session');
        break;
      }
    }

    if (currentTurn >= MAX_TURNS) {
      onChunk(`\n\n[Reached maximum turns (${MAX_TURNS}). Task may be incomplete.]\n`);
      logBrowserTools('warn', 'Reached maximum turn limit');
    }

    onComplete();

  } catch (error: any) {
    logBrowserTools('error', 'Browser Tools session error', error);
    onError(error.message || 'Unknown error occurred');
  }
}

/**
 * Calls the local LLM endpoint with OpenAI-compatible format
 */
async function callLocalLLM(
  settings: Settings,
  messages: any[],
  abortSignal?: AbortSignal
): Promise<{ content: string | null; tool_calls?: OpenAIToolCall[] }> {
  const endpoint = settings.localLLMEndpoint!;
  const model = settings.model && settings.model !== 'auto' ? settings.model : undefined;

  const requestBody = {
    model,
    messages,
    tools: BROWSER_TOOL_DEFINITIONS,
    tool_choice: 'auto',
    max_tokens: 4096,
    temperature: 0.7
  };

  logBrowserTools('debug', 'Calling local LLM', {
    endpoint,
    model,
    messageCount: messages.length
  });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody),
    signal: abortSignal
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();

  // Extract response
  const choice = data.choices?.[0];
  if (!choice) {
    throw new Error('No response from LLM');
  }

  const message = choice.message;

  return {
    content: message.content,
    tool_calls: message.tool_calls
  };
}

/**
 * Executes a browser tool action
 */
async function executeBrowserTool(
  actionName: string,
  params: Record<string, unknown>,
  elementMap?: Map<number, InteractiveElement>
): Promise<any> {
  logBrowserTools('debug', `Executing browser tool: ${actionName}`, params);

  // Handle element-based interactions (Set-of-Marks approach)
  if (actionName === 'click_element') {
    const elementId = params.element_id as number;
    
    if (!elementMap) {
      return {
        success: false,
        error: 'Element map not available - element marking may have failed'
      };
    }

    const element = elementMap.get(elementId);
    if (!element) {
      return {
        success: false,
        error: `Element #${elementId} not found. Available elements: 1-${elementMap.size}`
      };
    }

    // Click at element's center
    logBrowserTools('info', `Clicking element #${elementId}: ${element.tag} "${element.text}"`);
    return await executeToolAction('click', {
      x: element.rect.centerX,
      y: element.rect.centerY
    });
  }

  if (actionName === 'type_in_element') {
    const elementId = params.element_id as number;
    const text = params.text as string;
    const pressEnter = params.press_enter as boolean || false;

    if (!elementMap) {
      return {
        success: false,
        error: 'Element map not available - element marking may have failed'
      };
    }

    const element = elementMap.get(elementId);
    if (!element) {
      return {
        success: false,
        error: `Element #${elementId} not found. Available elements: 1-${elementMap.size}`
      };
    }

    // Click the element first to focus it
    logBrowserTools('info', `Typing in element #${elementId}: ${element.tag} "${element.text}"`);
    await executeToolAction('click', {
      x: element.rect.centerX,
      y: element.rect.centerY
    });

    // Wait for focus
    await wait(300);

    // Type the text
    const typeResult = await executeToolAction('type', { text });

    // Press Enter if requested
    if (pressEnter) {
      await wait(100);
      await executeToolAction('pressKey', { key: 'Enter' });
    }

    return typeResult;
  }

  // Handle special cases
  if (actionName === 'take_screenshot') {
    const screenshot = await captureScreenshot();
    return {
      success: true,
      message: 'Screenshot captured',
      screenshot
    };
  }

  if (actionName === 'get_page_context') {
    const context = await getPageContext();
    return {
      success: true,
      message: 'Page context retrieved',
      data: context
    };
  }

  if (actionName === 'wait') {
    const seconds = params.seconds as number || 1;
    await wait(seconds * 1000);
    return {
      success: true,
      message: `Waited ${seconds} seconds`
    };
  }

  // Map function names to action types expected by background.ts
  const actionTypeMap: Record<string, string> = {
    'navigate': 'navigate',
    'go_back': 'back',
    'go_forward': 'forward',
    'click': 'click',
    'hover': 'hover',
    'drag_drop': 'drag',
    'type_text': 'type',
    'press_key': 'keyPress',
    'key_combination': 'keyCombo',
    'scroll': 'scroll',
    'scroll_to': 'scroll'
  };

  const actionType = actionTypeMap[actionName] || actionName;

  // Execute via background script
  const result = await executeToolAction(actionType, params);

  return result;
}
