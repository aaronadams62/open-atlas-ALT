// Local LLM Browser Tools Implementation
// Provides browser automation capabilities using local LLMs with vision and function calling
// Supports OpenAI-compatible APIs (LM Studio, Ollama, vLLM, etc.)

import type { Message, Settings, OpenAIToolCall, ViewportInfo, PageContext } from './types';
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
Screenshots show numbered green boxes around VISIBLE interactive elements.
- ALWAYS prefer click_element({ element_id: N }) over coordinate-based click
- ALWAYS prefer type_in_element({ element_id: N, text: "..." }) for inputs
- Example: To click the search button marked as #5, use click_element({ element_id: 5 })
- The element list below shows all VISIBLE elements with their numbers

📋 DYNAMIC PAGE DISCOVERY WORKFLOW:

When you need to interact with an element:

1. CHECK VISIBLE ELEMENTS (screenshot with green numbered boxes):
   - Is what I need visible in the current screenshot?
   - If YES → Use click_element or type_in_element with the element_id
   - If NO → Continue to step 2

2. DISCOVER FULL PAGE STRUCTURE:
   - Call get_page_context() to see ALL elements on the page (visible + hidden)
   - This returns:
     * All interactive elements with their positions: "visible", "above", "below", "left", "right"
     * Distance in pixels from viewport edge for off-screen elements
     * Summary showing how many elements are above/below and if scrolling is possible
   
3. ANALYZE POSITIONS & PLAN:
   - Review the allElements array from get_page_context()
   - Find your target element in the list
   - Check its position field:
     * "visible" → Already on screen (shouldn't happen if you didn't see it)
     * "above" → Scroll UP by distance pixels
     * "below" → Scroll DOWN by distance pixels
     * "left" → Scroll LEFT by distance pixels
     * "right" → Scroll RIGHT by distance pixels

4. TAKE ACTION:
   - Use scroll({ direction: "up/down/left/right", amount: <distance> })
   - After scrolling, you'll get a NEW screenshot with NEW numbered elements
   - Now the previously hidden element should be visible with a green numbered box
   - Use click_element or type_in_element with its new element_id

5. VERIFY & ITERATE:
   - Did the action work?
   - If not, call get_page_context() again to re-analyze
   - Element positions may have changed (dynamic pages, lazy loading)
   - Try a different approach if needed

IMPORTANT PRINCIPLES:
- DON'T make assumptions about where elements "usually" are (e.g., "search bars are at the top")
- DO use actual page structure data from get_page_context() to make decisions
- Every page is different: e-commerce sites, social media, documentation, single-page apps all have unique layouts
- Be adaptive and data-driven, not rule-based

EXAMPLE REASONING:
"I need to find the search bar. I can see navigation elements #1, #2, #3 in the current screenshot, but no search input. Let me call get_page_context() to discover all elements... 

Looking at the results, I see element #47 is an INPUT with role='searchbox' at position='above' with distance=250. This means the search bar is 250 pixels above the current viewport. I'll scroll up by 300 pixels to bring it into view."

FALLBACK COORDINATE RULES (only if element marking fails):
- All coordinates MUST be within viewport bounds (0 to ${viewport.width} for X, 0 to ${viewport.height} for Y)
- Top-left corner is (0, 0)
- Bottom-right corner is (${viewport.width}, ${viewport.height})

AVAILABLE ACTIONS:
- click_element(element_id) - PREFERRED: Click numbered visible elements (100% accurate)
- type_in_element(element_id, text) - PREFERRED: Type in numbered visible input fields
- get_page_context() - KEY TOOL: Discover ALL elements (visible + off-screen) with positions
- scroll({ direction, amount }) - Move viewport to reveal hidden elements
- navigate({ url }) - Navigate to a URL
- click({ x, y }) - Fallback coordinate-based click
- take_screenshot() - Capture current page state

GUIDELINES FOR RELIABLE AUTOMATION:
1. Analyze screenshots for visible numbered elements FIRST
2. If target not visible → Call get_page_context() to discover
3. Use actual position data to make scrolling decisions
4. After scrolling → Wait for new screenshot with updated elements
5. Explain your reasoning so the user understands your decisions
6. If stuck after 2-3 attempts → Request human assistance

TASK COMPLETION:
- When the user's request is fully completed, explain what you did
- If you cannot complete a task, explain why clearly and suggest alternatives
- Always provide helpful context about the current page state`;

  return { prompt: systemPrompt, viewport };
}

/**
 * Format enhanced page context for LLM consumption
 * Highlights off-screen elements and scrolling opportunities
 */
function formatPageContextForLLM(context: PageContext): string {
  if (!context.allElements || !context.elementsSummary) {
    // Fallback for old format without enhanced discovery
    return `Page context retrieved: ${context.url}\nTitle: ${context.title}`;
  }

  const summary = context.elementsSummary;
  const elements = context.allElements;

  let message = `📋 FULL PAGE STRUCTURE DISCOVERED\n\n`;
  message += `URL: ${context.url}\n`;
  message += `Title: ${context.title}\n\n`;
  
  message += `📊 ELEMENT SUMMARY:\n`;
  message += `- Total Interactive Elements: ${summary.total}\n`;
  message += `- Currently Visible: ${summary.visible}\n`;
  message += `- Above Viewport: ${summary.above}\n`;
  message += `- Below Viewport: ${summary.below}\n`;
  if (summary.left > 0) message += `- Left of Viewport: ${summary.left}\n`;
  if (summary.right > 0) message += `- Right of Viewport: ${summary.right}\n`;
  message += `\n`;

  message += `🎯 SCROLLING OPTIONS:\n`;
  message += `- Can Scroll Up: ${summary.canScrollUp ? 'YES' : 'NO'}\n`;
  message += `- Can Scroll Down: ${summary.canScrollDown ? 'YES' : 'NO'}\n`;
  if (summary.canScrollLeft || summary.canScrollRight) {
    message += `- Can Scroll Left: ${summary.canScrollLeft ? 'YES' : 'NO'}\n`;
    message += `- Can Scroll Right: ${summary.canScrollRight ? 'YES' : 'NO'}\n`;
  }
  message += `- Total Page Height: ${summary.scrollableHeight}px\n`;
  message += `- Total Page Width: ${summary.scrollableWidth}px\n`;
  message += `\n`;

  // Group elements by position
  const visibleElements = elements.filter(el => el.position === 'visible');
  const aboveElements = elements.filter(el => el.position === 'above');
  const belowElements = elements.filter(el => el.position === 'below');
  const leftElements = elements.filter(el => el.position === 'left');
  const rightElements = elements.filter(el => el.position === 'right');

  // Show off-screen elements first (these are most important for discovery)
  if (aboveElements.length > 0) {
    message += `⬆️  ELEMENTS ABOVE VIEWPORT (scroll up to reach):\n`;
    aboveElements.slice(0, 10).forEach(el => {
      message += `  [#${el.id}] ${el.tagName}${el.type ? `[${el.type}]` : ''}: "${el.text.slice(0, 40)}" - ${el.distance}px above\n`;
    });
    if (aboveElements.length > 10) {
      message += `  ... and ${aboveElements.length - 10} more above\n`;
    }
    message += `\n`;
  }

  if (belowElements.length > 0) {
    message += `⬇️  ELEMENTS BELOW VIEWPORT (scroll down to reach):\n`;
    belowElements.slice(0, 10).forEach(el => {
      message += `  [#${el.id}] ${el.tagName}${el.type ? `[${el.type}]` : ''}: "${el.text.slice(0, 40)}" - ${el.distance}px below\n`;
    });
    if (belowElements.length > 10) {
      message += `  ... and ${belowElements.length - 10} more below\n`;
    }
    message += `\n`;
  }

  if (leftElements.length > 0) {
    message += `⬅️  ELEMENTS LEFT OF VIEWPORT:\n`;
    leftElements.slice(0, 5).forEach(el => {
      message += `  [#${el.id}] ${el.tagName}: "${el.text.slice(0, 40)}" - ${el.distance}px left\n`;
    });
    message += `\n`;
  }

  if (rightElements.length > 0) {
    message += `➡️  ELEMENTS RIGHT OF VIEWPORT:\n`;
    rightElements.slice(0, 5).forEach(el => {
      message += `  [#${el.id}] ${el.tagName}: "${el.text.slice(0, 40)}" - ${el.distance}px right\n`;
    });
    message += `\n`;
  }

  // Show visible elements summary (detailed list already in screenshot element list)
  message += `✅ VISIBLE ELEMENTS: ${visibleElements.length} elements (see numbered green boxes in screenshot)\n`;

  return message;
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
  let devicePixelRatio = 1;
  try {
    const result = await getInteractiveElements(tab.id);
    elements = result.elements;
    devicePixelRatio = result.devicePixelRatio;
    logBrowserTools('info', `Found ${elements.length} interactive elements (DPR: ${devicePixelRatio})`);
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

  // Step 3: Annotate screenshot with numbered markers (with DPI scaling)
  let annotatedScreenshot = baseScreenshot;
  if (elements.length > 0) {
    try {
      annotatedScreenshot = await annotateScreenshot(baseScreenshot, elements, devicePixelRatio);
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
  onScreenshot: (screenshot: string) => void,
  onAction: (action: any) => void,  // Improvement #3: Structured action callback
  onConfirm: (action: string, params: any, pageUrl: string, screenshot?: string) => Promise<boolean>,  // Improvement #5: Sensitive action confirmation
  onComplete: () => void,
  onError: (error: string) => void,
  abortSignal?: AbortSignal,
  onTokenUsage?: (usage: { promptTokens: number; completionTokens: number; totalTokens: number }) => void  // Track actual token usage from LM Studio
) {
  // Auto-pilot mode settings (Improvement #4)
  const autoPilotEnabled = settings.autoPilotEnabled || false;
  const MAX_TURNS = autoPilotEnabled ? (settings.autoPilotMaxSteps || 10) : 30;
  const autoPilotAutoRetry = settings.autoPilotAutoRetry !== false;

  let currentTurn = 0;
  const conversationHistory: any[] = [];

  // Track element maps for each screenshot (for element-based interactions)
  let currentElementMap = new Map<number, InteractiveElement>();

  // Track token usage from LM Studio (actual counts, not estimates)
  // Note: LM Studio's usage.prompt_tokens includes all previous messages + system prompt + tool definitions
  // We track the latest usage values, which represent the current context window size
  let latestPromptTokens = 0;
  let latestCompletionTokens = 0;
  let latestTotalTokens = 0;

  try {
    logBrowserTools('info', `Starting Local LLM Browser Tools session (Auto-pilot: ${autoPilotEnabled ? 'ON' : 'OFF'}, Max steps: ${MAX_TURNS})`);

    // Show automation border
    chrome.runtime.sendMessage({ type: 'SHOW_AUTOMATION_BORDER' }).catch(() => {
      console.warn('[Browser Tools] Could not show automation border');
    });

    // Step 1: Generate system prompt with fresh viewport dimensions
    const { prompt: systemPrompt, viewport } = await generateSystemPrompt();
    logBrowserTools('info', `Viewport detected: ${viewport.width}x${viewport.height}`);

    // Step 2: Capture initial screenshot with DOM marking (Set-of-Marks approach)
    onChunk('\n[Capturing screenshot and marking interactive elements...]\n');
    const { screenshot: initialScreenshot, elementMap, elementList, elements } = await captureMarkedScreenshot();
    currentElementMap = elementMap;
    logBrowserTools('info', `Screenshot captured with ${elements.length} marked elements: ${(initialScreenshot.length / 1024).toFixed(1)}KB`);

    // Send screenshot to UI for display
    onScreenshot(initialScreenshot);

    // Step 3: Build conversation history from ALL previous messages (full context preservation)
    conversationHistory.push({
      role: 'system',
      content: systemPrompt
    });

    // Rebuild FULL conversation history from all messages (not just the last one)
    // This preserves context when user pauses/resumes conversation
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];

      if (msg.role === 'user') {
        // User message - include with any previously saved screenshots
        if (msg.images && msg.images.length > 0) {
          // User message had screenshots (from previous Browser Tools session)
          conversationHistory.push({
            role: 'user',
            content: [
              { type: 'text', text: msg.content },
              ...msg.images.map(img => ({ type: 'image_url', image_url: { url: img } }))
            ]
          });
        } else if (i === messages.length - 1) {
          // This is the CURRENT user message - add with fresh screenshot and element list
          const userMessageText = elements.length > 0
            ? `${msg.content}\n\n${elementList}`
            : msg.content;

          conversationHistory.push({
            role: 'user',
            content: [
              { type: 'text', text: userMessageText },
              { type: 'image_url', image_url: { url: initialScreenshot } }
            ]
          });
        } else {
          // Previous user message without screenshots - just text
          conversationHistory.push({
            role: 'user',
            content: msg.content
          });
        }
      } else if (msg.role === 'assistant') {
        // Assistant message - preserve it in history
        if (msg.images && msg.images.length > 0) {
          // Assistant had screenshots (shouldn't normally happen, but handle it)
          conversationHistory.push({
            role: 'assistant',
            content: msg.content
          });
        } else {
          conversationHistory.push({
            role: 'assistant',
            content: msg.content
          });
        }
      }
    }

    logBrowserTools('info', `Rebuilt conversation history with ${conversationHistory.length} messages`);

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

      // Track actual token usage from LM Studio
      // Each response's usage object contains:
      // - prompt_tokens: Size of the prompt sent (includes all previous messages + system prompt + tool definitions)
      // - completion_tokens: Tokens generated in this response  
      // - total_tokens: prompt_tokens + completion_tokens for THIS turn
      // 
      // For context window tracking:
      // The conversation history includes both prompts and completions. After each turn, the context size is:
      // - Next turn's prompt_tokens will include this turn's completion, so we use that as the current context size
      // - For now, we track: prompt_tokens (current context) and cumulative completion tokens
      if (response.usage) {
        latestPromptTokens = response.usage.prompt_tokens; // Size of current conversation history (before this completion)
        latestCompletionTokens += response.usage.completion_tokens; // Cumulative tokens generated
        // After this turn, context size = prompt_tokens + completion_tokens (both are in conversation history)
        // We'll use the next turn's prompt_tokens which will include this completion
        // For now, estimate: current prompt + latest completion
        latestTotalTokens = latestPromptTokens + response.usage.completion_tokens;
        
        logBrowserTools('info', `LM Studio token usage: ${response.usage.prompt_tokens} prompt + ${response.usage.completion_tokens} completion = ${response.usage.total_tokens} total (this turn)`);
        logBrowserTools('info', `Context window: ~${latestTotalTokens} tokens (prompt: ${latestPromptTokens}, cumulative completions: ${latestCompletionTokens})`);
        
        // Notify UI of updated token usage
        // Use prompt_tokens + latest completion as current context size
        if (onTokenUsage) {
          onTokenUsage({
            promptTokens: latestPromptTokens,
            completionTokens: latestCompletionTokens,
            totalTokens: latestTotalTokens
          });
        }
      } else {
        logBrowserTools('warn', 'LM Studio response missing usage information - token tracking unavailable');
      }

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

          // Track structured action data (Improvement #3)
          const actionStartTime = Date.now();
          const actionData: any = {
            id: `action_${actionStartTime}`,
            name: canonicalName,
            params: args,
            display: actionDisplay,
            status: 'executing',
            timestamp: actionStartTime,
            retries: []
          };
          onAction(actionData);

          // Check if action requires confirmation (Improvement #5)
          const pageContext = await getPageContext();
          if (requiresUserConfirmation(canonicalName, args, pageContext)) {
            onChunk(`\n[⏸️ Waiting for user confirmation...]\n`);

            // Capture screenshot for confirmation modal
            let confirmScreenshot: string | undefined;
            try {
              confirmScreenshot = await captureScreenshot();
            } catch (e) {
              // Screenshot optional, continue without it
            }

            // Show dedicated confirmation modal
            const confirmed = await onConfirm(
              actionDisplay,
              args,
              pageContext.url,
              confirmScreenshot
            );

            if (!confirmed) {
              onChunk(`\n[✗ Action cancelled by user]\n`);
              logBrowserTools('info', 'Action cancelled by user');

              // Update action as cancelled
              actionData.status = 'failed';
              actionData.error = 'Cancelled by user';
              actionData.duration = Date.now() - actionStartTime;
              onAction(actionData);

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

            onChunk(`\n[✓ Action approved, proceeding...]\n`);
            logBrowserTools('info', 'Action approved by user');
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

                // Update action status (Improvement #3)
                actionData.status = 'success';
                actionData.result = result;
                actionData.duration = Date.now() - actionStartTime;
                onAction(actionData);

                toolResults.push({
                  role: 'tool',
                  tool_call_id: toolCall.id,
                  content: JSON.stringify(result)
                });

                // Capture screenshot WITH cursor visible immediately after action (for troubleshooting)
                // The cursor is shown for 1500ms in content.ts, so capture quickly
                if (canonicalName === 'click_element' || canonicalName === 'click' || canonicalName === 'type_in_element') {
                  try {
                    // Wait a tiny bit to ensure cursor is visible, then capture
                    await wait(100);
                    const actionScreenshot = await captureScreenshot(true); // preserveOverlays = true
                    // Store screenshot with action data for debugging
                    actionData.screenshotWithCursor = actionScreenshot;
                    onAction(actionData);
                    // Also send to UI for immediate visibility
                    onScreenshot(actionScreenshot);
                    onChunk(`\n[📸 Action screenshot with cursor position captured]\n`);
                    logBrowserTools('debug', 'Captured action screenshot with cursor visible');
                  } catch (err: any) {
                    logBrowserTools('warn', `Could not capture action screenshot: ${err.message}`);
                  }
                }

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

                // Track retry attempt (Improvement #3)
                actionData.retries.push({
                  attempt: retryCount,
                  error: errorMsg,
                  timestamp: Date.now()
                });

                onChunk(`✗ ${errorMsg}\n`);
                logBrowserTools('warn', `Attempt ${retryCount} failed: ${errorMsg}`);

                if (retryCount < MAX_RETRIES) {
                  // We have retries left - gather enhanced context for better retry

                  if (retryCount === 1) {
                    // ATTEMPT 1 FAILED: Immediately recapture screenshot to see current state
                    onChunk(`[📸 Recapturing screenshot to verify current state...]\n`);
                    try {
                      const retryScreenshot = await captureScreenshot();
                      result.retryScreenshot = retryScreenshot;
                      logBrowserTools('info', 'Fresh screenshot captured after first failure');

                      // Add screenshot to next turn so LLM can see what actually happened
                      // This will be included in the tool result
                    } catch (err: any) {
                      logBrowserTools('warn', `Could not capture retry screenshot: ${err.message}`);
                    }

                  } else if (retryCount === 2) {
                    // ATTEMPT 2 FAILED: Time for LLM to think about the problem
                    onChunk(`[🤔 Analyzing failure pattern...]\n`);

                    // Get fresh screenshot AND DOM context for thorough analysis
                    try {
                      const analysisScreenshot = await captureScreenshot();
                      result.retryScreenshot = analysisScreenshot;
                      logBrowserTools('info', 'Analysis screenshot captured after second failure');
                    } catch (err: any) {
                      logBrowserTools('warn', `Could not capture analysis screenshot: ${err.message}`);
                    }

                    try {
                      const domContext = await getPageContext();
                      result.domContext = {
                        url: domContext.url,
                        title: domContext.title,
                        interactiveElements: domContext.interactiveElements?.slice(0, 20),
                        links: domContext.links?.slice(0, 10),
                        forms: domContext.forms
                      };
                      logBrowserTools('info', 'Page structure retrieved for reasoning analysis');
                    } catch (err: any) {
                      logBrowserTools('warn', `Could not get page context: ${err.message}`);
                    }

                    // Add reasoning prompt for the LLM
                    result.reasoningPrompt = `CRITICAL: This action has now failed TWICE. Please analyze:
1. What specifically went wrong? (Review the error messages: ${retryErrors.join('; ')})
2. Why might the element not be where you expected?
3. What should you do differently on the next attempt?
4. Should you try a different approach entirely?

Think step-by-step and explain your reasoning before making your next move.`;

                    onChunk(`[💭 Asking LLM to reason about the failure...]\n`);
                  }

                  // Wait before retry
                  await wait(1000);

                } else {
                  // MAX_RETRIES reached - trigger human-in-loop (Phase 3 Task 13)
                  onChunk(`\n⚠️ Action failed after ${MAX_RETRIES} attempts.\n`);
                  logBrowserTools('error', `Action failed after ${MAX_RETRIES} attempts: ${retryErrors.join('; ')}`);

                  // Update action as failed (Improvement #3)
                  actionData.status = 'failed';
                  actionData.duration = Date.now() - actionStartTime;
                  actionData.error = `Failed after ${MAX_RETRIES} attempts`;
                  onAction(actionData);

                  // Build comprehensive failure report
                  const failureReport: any = {
                    success: false,
                    error: `Failed after ${MAX_RETRIES} attempts`,
                    retryHistory: retryErrors,
                    actionAttempted: actionDisplay,
                    needsHumanHelp: true,  // Flag for future human-in-loop implementation
                    analysis: `This action failed ${MAX_RETRIES} times. The failures suggest the element may not be where expected, the page state may have changed, or the approach needs to be reconsidered.`
                  };

                  // Include any enhanced context from last attempt
                  if (result.retryScreenshot) {
                    failureReport.lastScreenshot = result.retryScreenshot;
                  }
                  if (result.domContext) {
                    failureReport.pageStructure = result.domContext;
                  }
                  if (result.reasoningPrompt) {
                    failureReport.reasoningPrompt = result.reasoningPrompt;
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

        // Send updated screenshot to UI for display
        onScreenshot(newScreenshot);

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
  } finally {
    // Hide automation border when done (success or error)
    chrome.runtime.sendMessage({ type: 'HIDE_AUTOMATION_BORDER' }).catch(() => {
      console.warn('[Browser Tools] Could not hide automation border');
    });
  }
}

/**
 * Calls the local LLM endpoint with OpenAI-compatible format
 */
async function callLocalLLM(
  settings: Settings,
  messages: any[],
  abortSignal?: AbortSignal
): Promise<{ 
  content: string | null; 
  tool_calls?: OpenAIToolCall[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}> {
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
    tool_calls: message.tool_calls,
    usage: data.usage // Extract usage from LM Studio response (OpenAI-compatible format)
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

    // Type the text - use 'fill' action with 'value' parameter (content.ts expects this)
    const typeResult = await executeToolAction('fill', { value: text });

    // Press Enter if requested
    if (pressEnter) {
      await wait(100);
      await executeToolAction('press_key', { key: 'Enter' });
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
    
    // Format the enhanced page context for the LLM
    const formattedMessage = formatPageContextForLLM(context);
    
    return {
      success: true,
      message: formattedMessage,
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

  // Handle navigation actions directly (can't go through content script)
  if (actionName === 'navigate') {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: 'NAVIGATE', url: params.url },
        (response) => {
          if (chrome.runtime.lastError) {
            resolve({
              success: false,
              error: chrome.runtime.lastError.message
            });
          } else {
            resolve(response || { success: true, message: `Navigated to ${params.url}` });
          }
        }
      );
    });
  }

  if (actionName === 'go_back') {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: 'GO_BACK' },
        (response) => {
          if (chrome.runtime.lastError) {
            resolve({
              success: false,
              error: chrome.runtime.lastError.message
            });
          } else {
            resolve(response || { success: true, message: 'Went back' });
          }
        }
      );
    });
  }

  if (actionName === 'go_forward') {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: 'GO_FORWARD' },
        (response) => {
          if (chrome.runtime.lastError) {
            resolve({
              success: false,
              error: chrome.runtime.lastError.message
            });
          } else {
            resolve(response || { success: true, message: 'Went forward' });
          }
        }
      );
    });
  }

  // Map function names to action types expected by content script
  const actionTypeMap: Record<string, string> = {
    'click': 'click',
    'hover': 'hover',
    'drag_drop': 'drag_drop',  // Changed from 'drag' to 'drag_drop' to match content.ts handler
    'type_text': 'fill',  // Changed from 'type' to 'fill' to match content.ts handler
    'press_key': 'press_key',  // Changed from 'keyPress' to 'press_key' to match content.ts handler
    'key_combination': 'key_combination',  // Changed from 'keyCombo' to match content.ts handler
    'scroll': 'scroll',
    'scroll_to': 'scroll'
  };

  const actionType = actionTypeMap[actionName] || actionName;

  // Execute via content script (for DOM interactions)
  const result = await executeToolAction(actionType, params);

  return result;
}
