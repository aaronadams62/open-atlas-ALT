# Browser Tools with Local LLM - Implementation Plan

## Overview
Enable Browser Tools (◉ button) to work with local LLMs that support function calling and vision capabilities, while maintaining support for Google's Gemini Computer Use API.

## Current State

### Browser Tools (Current Implementation)
- **Provider**: Google Gemini 2.5 Computer Use API only
- **Requirements**: Google API key + Computer Use model access
- **How it works**: 
  - Uses Gemini's built-in Computer Use tools
  - Automatic screenshot capture and analysis
  - Direct API calls to Gemini with browser automation context
- **Limitation**: Only works with Google API, not local LLMs

### Local LLM Support (Current)
- **Status**: ✅ Implemented for chat only
- **Capabilities**: Text generation with OpenAI-compatible API
- **Limitation**: No browser automation capabilities

## Desired State

### Dual Browser Tools Support
1. **Google Browser Tools** (Existing)
   - Keep existing Gemini Computer Use implementation
   - Requires Google API key
   - Works as before

2. **Local LLM Browser Tools** (New)
   - Use local LLM with function calling (e.g., magistral-smal-2509)
   - Implement OpenAI-style function calling
   - Send screenshots as base64 images
   - Execute browser actions based on LLM function calls

## Technical Requirements

### 1. Local LLM Browser Tools Architecture

#### Function Calling System
- Define browser automation functions that local LLM can call:
  ```typescript
  {
    take_screenshot: { description: "Capture current page screenshot" }
    click: { description: "Click at coordinates", parameters: { x, y } }
    type_text: { description: "Type text", parameters: { text, selector? } }
    scroll: { description: "Scroll page", parameters: { direction, amount } }
    navigate: { description: "Navigate to URL", parameters: { url } }
    get_page_context: { description: "Get page information", parameters: {} }
    // ... more browser actions
  }
  ```

#### Screenshot Handling
- Capture screenshot as base64 image
- Send to local LLM with vision capabilities
- Model analyzes screenshot and decides on actions
- Returns function calls to execute

#### Execution Flow
1. User enables Browser Tools (◉) with local LLM provider
2. Capture initial screenshot
3. Send to local LLM with:
   - Screenshot (base64)
   - User message
   - Available function definitions
4. LLM responds with function calls
5. Execute function calls in browser
6. Capture new screenshot
7. Repeat until task complete

### 2. Model-Specific Considerations

#### magistral-smal-2509 Capabilities (from user)
- ✅ Image/vision support
- ✅ Tool/function calling
- ✅ Thinking/reasoning capabilities

#### API Format (OpenAI-compatible)
- Uses `/v1/chat/completions` endpoint
- Supports `tools` parameter for function definitions
- Returns `tool_calls` in response
- Supports image inputs (base64 or URL)

### 3. Implementation Details

#### A. Settings & Provider Detection
- Detect when Browser Tools enabled with local LLM provider
- Show appropriate UI indicators
- Handle provider switching seamlessly

#### B. Function Calling Implementation
- Create function schema definitions
- Convert Gemini Computer Use format → OpenAI function calling format
- Map function calls to browser actions
- Handle function execution results

#### C. Screenshot Processing
- Capture screenshots (already implemented)
- Convert to base64 or appropriate format for local LLM
- Include in message content as image part
- Handle different vision formats (depends on model)

#### D. Streaming & Response Handling
- Parse OpenAI-style streaming responses
- Extract tool_calls from response
- Execute tools and send results back
- Continue conversation loop

### 4. Code Structure Changes

#### New Files/Ccomponents
- `localBrowserTools.ts` - Local LLM browser automation logic
- Update `sidepanel.tsx` - Route to local or Google browser tools
- Update `settings.tsx` - UI indicators for browser tools availability

#### Modified Files
- `sidepanel.tsx`:
  - `streamWithLocalLLMBrowserTools()` - New function
  - Update `toggleBrowserTools()` - Support local LLM
  - Update `handleSubmit()` - Route based on provider
  
- `types.ts`:
  - Add local browser tools function schemas
  - Update types for dual provider support

### 5. Browser Action Functions (OpenAI Format)

```typescript
const browserTools = {
  take_screenshot: {
    type: "function",
    function: {
      name: "take_screenshot",
      description: "Capture a screenshot of the current browser page",
      parameters: {
        type: "object",
        properties: {}
      }
    }
  },
  click: {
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
  },
  type_text: {
    type: "function",
    function: {
      name: "type_text",
      description: "Type text into the focused element or at coordinates",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "Text to type" },
          x: { type: "number", description: "Optional X coordinate" },
          y: { type: "number", description: "Optional Y coordinate" }
        },
        required: ["text"]
      }
    }
  },
  scroll: {
    type: "function",
    function: {
      name: "scroll",
      description: "Scroll the page",
      parameters: {
        type: "object",
        properties: {
          direction: { 
            type: "string", 
            enum: ["up", "down", "left", "right"],
            description: "Scroll direction"
          },
          amount: { 
            type: "number", 
            description: "Pixels to scroll (default: 500)"
          }
        },
        required: ["direction"]
      }
    }
  },
  navigate: {
    type: "function",
    function: {
      name: "navigate",
      description: "Navigate to a URL",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "URL to navigate to" }
        },
        required: ["url"]
      }
    }
  },
  get_page_context: {
    type: "function",
    function: {
      name: "get_page_context",
      description: "Get information about the current page (URL, title, text content)",
      parameters: {
        type: "object",
        properties: {}
      }
    }
  }
};
```

### 6. Implementation Steps

#### Phase 1: Foundation
1. ✅ Verify local LLM endpoint connectivity
2. ✅ Test function calling with simple requests
3. ✅ Test vision/image support with screenshots
4. Create function schema definitions
5. Create function execution mapping

#### Phase 2: Core Implementation
1. Create `streamWithLocalLLMBrowserTools()` function
2. Implement screenshot capture and encoding
3. Implement function call parsing
4. Implement function execution
5. Implement conversation loop with tool results

#### Phase 3: Integration
1. Update `toggleBrowserTools()` to support local LLM
2. Update `handleSubmit()` routing logic
3. Update UI indicators
4. Handle errors and edge cases

#### Phase 4: Testing & Refinement
1. Test with magistral-smal-2509
2. Test various browser actions
3. Test error handling
4. Performance optimization
5. User experience improvements

### 7. Challenges & Solutions

#### Challenge 1: Function Call Format
- **Issue**: OpenAI function calling vs Gemini Computer Use have different formats
- **Solution**: Create mapping layer to convert between formats

#### Challenge 2: Screenshot Size
- **Issue**: Large base64 images may hit token/context limits
- **Solution**: 
  - Compress screenshots
  - Resize if needed
  - Consider only sending when necessary

#### Challenge 3: Coordinate System
- **Issue**: Need consistent coordinate handling
- **Solution**: Use viewport-relative coordinates, scale as needed

#### Challenge 4: Streaming with Tool Calls
- **Issue**: OpenAI streaming format with tool calls is different
- **Solution**: Parse streaming response, detect tool calls, handle accordingly

#### Challenge 5: Provider Switching
- **Issue**: User might switch between Google and Local
- **Solution**: Clear state, reset tools, provide clear UI feedback

### 8. Testing Checklist

- [ ] Local LLM browser tools enabled correctly
- [ ] Screenshots captured and sent properly
- [ ] Function calls parsed correctly
- [ ] Browser actions execute correctly
- [ ] Conversation loop works (action → result → next action)
- [ ] Error handling works
- [ ] Switching between Google and Local works
- [ ] Performance is acceptable
- [ ] Works with different local LLM models

### 9. UI/UX Considerations

- Show clear indicator when Browser Tools enabled with local LLM
- Show when function is being executed
- Show progress/status messages
- Handle errors gracefully
- Provide feedback when switching providers

### 10. Future Enhancements (Post-MVP)

- Support for multiple local LLM models
- Custom function definitions
- Better error recovery
- Action history/undo
- Performance optimizations
- Better screenshot handling (region-based, etc.)
- Window.innerWidth dynamic testing for sidebar width detection

## Finalized Decisions & Specifications

### A. Viewport & Screen Size Detection
**Decision**: Automatic viewport detection before any actions
- **Method**: Call `get_page_context()` automatically at the start to get viewport dimensions
- **Coordinate System**: Use exact pixel coordinates (not normalized)
- **Sidebar Handling**: Dynamically measure and subtract sidebar width from viewport
- **Implementation**: Viewport info provided to LLM in system prompt/first message
- **Format**: "Viewport is 1920x1080 (content area: 1520x1080 after sidebar)"

### B. Screenshot Display & Management
**Decision**: Show ALL screenshots in chat for both Google and Local LLM
- **Display**: Screenshots appear inline in chat messages
- **Expandable**: Click to toggle between thumbnail (200px) and full size (800px)
- **Flow**: Show screenshot before and after each major action
- **History**: Keep all screenshots in conversation history
- **Purpose**: Full transparency and easier debugging

### C. Context Window Management
**Decision**: Visual context usage tracking with LM Studio integration
- **Source**: LM Studio calculates tokens, extension tracks usage
- **Display**: Progress bar below messages: `[████████░░░░] 45% (45k/100k tokens)`
- **Color Coding**:
  - Green: 0-50%
  - Yellow: 50-75%
  - Orange: 75-95%
  - Red: 95-100%
- **Max Context**: 100k tokens (adjustable per model)
- **Warning**: Alert at 95% usage

### D. Function Calling Approach
**Decision**: Canonical functions only (Option B)
- **Core Functions**: Define ~10 canonical functions
- **Aliases**: Map aliases in execution layer (e.g., `click_at` → `click`)
- **Benefit**: Smaller token usage, clearer for model
- **Format**: OpenAI function calling format for compatibility
- **All 30 Actions**: Full parity with Gemini Computer Use

### E. Coordinate Handling & Accuracy
**Decision**: Exact pixel coordinates with auto-adjustment on failure
- **Primary**: Use exact viewport pixel coordinates
- **Fallback**: If action fails, LLM analyzes screenshot and suggests new coordinates
- **Secondary Fallback**: Use `get_page_context()` to get DOM structure
- **No Normalization**: Unlike Gemini's 1000x1000, use actual pixels

### F. Error Recovery & Retry Logic
**Decision**: 3-attempt retry with LLM reasoning + human-in-loop
- **Attempt 1**: Execute action as specified
- **Attempt 2**: Take fresh screenshot, let LLM analyze and adjust coordinates
- **Attempt 3**: Call `get_page_context()`, LLM reasons about DOM structure, retry
- **After 3 Failures**: Trigger human-in-loop with watch mode

### G. Human-in-Loop Implementation
**Decision**: User demonstrates correct action (Option A)
- **Trigger**: After 3 failed attempts
- **Dialog**: Shows reasoning, screenshot, "Let Me Click" button
- **Watch Mode**: Extension tracks user's actual click on page
- **Capture**: Records exact coordinates and element type
- **Resume**: User clicks "Resume" and LLM continues with corrected info
- **Format**: "Human clicked at (523, 315) on BUTTON element"

### H. Visual Feedback & Cursor
**Decision**: Blue circle pulse + ghost cursor animation
- **Current**: Blue circle (20px) pulses at click location (existing)
- **Enhancement**: Ghost cursor arrow animates moving to target before clicking
- **Typing**: Show blinking cursor in input field + text populating character-by-character
- **Duration**: 600ms animation with fade-out
- **User Control**: User can work in other tabs/windows without affecting LLM automation

### I. Progress Tracking & Status
**Decision**: Real-time action tracking visible in chat
- **Show in Chat**:
  - Each action being executed: `[Executing: click(500, 300)]`
  - Success/failure with color coding: `✓ Clicked successfully` or `✗ Failed: No element`
  - Timing info: `(Completed in 1.2s)`
  - Screenshots before/after each action
- **Progress Bar**: LM Studio streaming progress below context tracker
- **No Function Parameters**: Don't show full JSON, just action names

### J. Pre-flight Validation
**Decision**: Combination of auto-check + manual test button
- **On Settings Save**: Quick validation of endpoint reachability
- **On Browser Tools Toggle**: Lightweight endpoint check (2min timeout)
- **Manual Test Button**: Comprehensive validation in settings
  - Test 1: Endpoint reachability (POST to /v1/chat/completions)
  - Test 2: Function calling support (send test tool call)
  - Test 3: Vision support (send small test image)
  - Test 4: Viewport detection (call get_page_context)
- **Results Display**:
  - Simple popup: "✓ All tests passed!" or "✗ 2 tests failed"
  - "More Details" button → Opens settings page with full diagnostic report
- **Timeout**: 2 minutes per test

### K. Safety & Confirmations
**Decision**: Reuse existing safety logic for sensitive actions
- **Auto-confirm Required**:
  - URLs containing: checkout, payment, login, signin, admin, delete
  - Page text containing: checkout, payment, purchase, confirm order
  - Input patterns: passwords, credit card numbers
  - Form submissions with Enter key
- **Dialog Format**:
  ```
  🔒 Confirm Action

  Action: click(500, 300)
  Page: https://example.com/checkout
  ⚠️ Sensitive page

  Proceed? [Yes] [No]
  ```

### L. Console Logging & Debugging
**Decision**: Moderate logging with debug mode toggle
- **Default Logging** (always on):
  ```
  [Browser Tools] Started with viewport 1920x1080
  [Browser Tools] Turn 1: Executing click(500, 300) -> Success
  [Browser Tools] Turn 2: Executing scroll(down, 500) -> Success
  [Browser Tools] Task completed in 3 turns
  ```
- **Debug Mode** (toggle in settings):
  ```
  [Browser Tools Debug] Screenshot captured: 1.2MB, 1920x1080
  [Browser Tools Debug] Sending to LLM with 30 tools available
  [Browser Tools Debug] LLM response received in 1234ms
  [Browser Tools Debug] Parsing tool calls: {"name":"click","args":{...}}
  ```
- **Error Logs**: Always verbose, exportable for bug reports

### M. Error Pop-ups & User Notification
**Decision**: confirm() dialogs with retry options
- **Critical Errors** (block Browser Tools):
  ```
  ❌ Browser Tools Error

  Failed to connect to local LLM endpoint.
  Endpoint: http://localhost:1234
  Error: Connection refused

  [Check Settings] [Cancel]
  ```
- **Recoverable Errors** (after retries):
  ```
  ❌ Action Failed

  Tried 3 times to click at (500, 300)
  Last error: No clickable element found

  [Let Me Click] [Stop Browser Tools]
  ```
- **Also Show in Chat**: Errors appear as assistant messages with details

### N. Multi-Model Support
**Decision**: Provider-agnostic design for future compatibility
- **Primary**: magistral-smal-2509 (via LM Studio)
- **Planned**: Qwen2-VL, Qwen3-VL (same OpenAI-compatible format)
- **Format**: Use OpenAI standard for function calling + vision
- **Future**: Add model type detection or dropdown selector if needed

### O. File Organization
**Decision**: Modular structure with shared utilities
```
open-chatgpt-atlas/
├── sidepanel.tsx              # Main UI, routes to Google/Local
├── types.ts                   # Add Message with images[], browser tool types
├── localBrowserTools.ts       # NEW - Local LLM automation logic
├── browserToolsCommon.ts      # NEW - Shared utilities (both providers)
├── browserToolDefinitions.ts  # NEW - All 30 function schemas
└── (other files unchanged)
```

### P. Implementation Timeline
**Phase 0**: Test scripts for model validation (FIRST)
**Phase 1+2**: Basic function calling + vision + screenshots (together)
**Phase 3**: Error recovery, retry logic, human-in-loop
**Phase 4**: Polish, validation, safety, progress bars

## Implementation Task List

### Phase 0: Model Validation & Testing
- [ ] **Task 1**: Create test scripts for magistral-smal-2509 validation
  - Test function calling format (OpenAI compatible?)
  - Test vision/image support (base64 in message content)
  - Test combined: screenshot + function calling
  - Verify response format matches expectations

### Phase 1+2: Core Browser Tools Implementation
- [ ] **Task 2**: Update `types.ts` with new interfaces
  - Add `images?: string[]` to Message type
  - Add `actions?: BrowserAction[]` for detailed tracking
  - Add browser tool function schemas
  - Add error logging types

- [ ] **Task 3**: Create `browserToolDefinitions.ts`
  - Define all 30 browser functions in OpenAI format
  - Include: click, type_text, scroll, navigate, screenshot, etc.
  - Map aliases (click_at → click, type_text_at → type_text, etc.)
  - Document parameters and descriptions

- [ ] **Task 4**: Create `browserToolsCommon.ts`
  - Shared utility: `captureScreenshot()`
  - Shared utility: `executeToolAction(toolName, params)`
  - Shared utility: `formatScreenshotForDisplay(base64)`
  - Shared utility: `estimateTokenUsage(messages)`
  - Coordinate scaling utilities

- [ ] **Task 5**: Create `localBrowserTools.ts`
  - Main function: `streamWithLocalLLMBrowserTools(messages)`
  - Automatic viewport detection via `get_page_context()`
  - Screenshot capture and base64 encoding
  - OpenAI message format with images
  - Function call parsing from response
  - Multi-turn agentic loop (max 30 turns)
  - Screenshot management in conversation

- [ ] **Task 6**: Update `sidepanel.tsx` - UI for screenshots
  - Modify Message rendering to show images
  - Add expand/collapse for screenshots (click to toggle)
  - Show action status: `[Executing: action_name]`
  - Show success/failure with icons
  - Update for BOTH Google and Local implementations

- [ ] **Task 7**: Implement screenshot expand/collapse
  - Default: Thumbnail (200px width)
  - Click: Toggle to full size (800px max)
  - Click again: Back to thumbnail
  - Smooth transition animation

- [ ] **Task 8**: Implement `streamWithLocalLLMBrowserTools()`
  - Call `get_page_context()` first for viewport
  - Build system prompt with viewport dimensions
  - Capture initial screenshot
  - Format message with text + image (OpenAI format)
  - Send with all 30 browser tool definitions
  - Parse streaming response for tool_calls
  - Execute tools via existing `executeTool()`
  - Capture post-action screenshot
  - Continue loop until task complete or 30 turns

- [ ] **Task 9**: Add automatic viewport dimension detection
  - Call `get_page_context()` at start
  - Extract: `{ width, height, scrollX, scrollY, devicePixelRatio }`
  - Dynamically measure sidebar width (if possible)
  - Include in system prompt: "Viewport: {width}x{height}"

- [ ] **Task 10**: Implement multi-turn agentic loop
  - Max 30 turns (same as Gemini)
  - Each turn: screenshot → LLM → tool calls → execute → screenshot
  - Keep all screenshots in conversation history
  - Stop conditions: LLM returns text only, user clicks stop, error limit reached

### Phase 3: Error Recovery & Human-in-Loop
- [ ] **Task 11**: Implement retry logic with 3 attempts
  - Attempt 1: Execute as specified
  - Attempt 2: Fresh screenshot + LLM analyzes + adjusts coordinates
  - Attempt 3: Call `get_page_context()` + LLM reasons + retry
  - Track retry count per action

- [ ] **Task 12**: Add `get_page_context()` fallback
  - Automatic call on 3rd retry
  - Provides DOM structure, links, forms, inputs
  - LLM uses to reason about page structure
  - May identify element selector instead of coordinates

- [ ] **Task 13**: Implement human-in-loop watch mode
  - Trigger after 3 failed attempts
  - Show dialog with: screenshot, reasoning, "Let Me Click" button
  - Enter watch mode: listen for user click on page
  - Capture: `document.addEventListener('click', captureUserClick)`
  - Record coordinates and element type
  - Store in conversation: "Human clicked at (x, y) on ELEMENT"

- [ ] **Task 14**: Add resume functionality after human takeover
  - "Resume" button after user demonstrates
  - Send user action to LLM as new message
  - LLM continues with corrected understanding
  - Maintain conversation continuity

### Phase 4: UI/UX Polish & Features
- [ ] **Task 15**: Implement context tracking UI
  - Calculate token usage: text (~4 chars/token) + images (~765 tokens/img)
  - Show progress bar: `[████████░░░░] 45% (45k/100k)`
  - Color coding: Green (0-50%), Yellow (50-75%), Orange (75-95%), Red (95-100%)
  - Position: Below messages, above input box
  - Warn at 95%

- [ ] **Task 16**: Add error pop-ups with detailed logging
  - Use `confirm()` for errors needing user decision
  - Critical errors: Block with "Check Settings" option
  - Recoverable errors: Offer "Retry" or "Stop"
  - Also show errors in chat as assistant messages
  - Console logs: moderate level by default, debug mode optional

- [ ] **Task 17**: Create "Test Browser Tools" button
  - Add to settings page
  - Run 4 tests: endpoint, function calling, vision, viewport
  - Show simple popup: "✓ All passed!" or "✗ 2 failed"
  - "More Details" button → settings page with full report
  - Timeout: 2 minutes per test

- [ ] **Task 18**: Implement test results popup
  - Simple alert-style popup with summary
  - ✓/✗ icons for each test
  - "More Details" button
  - Detailed results page shows:
    - Test name, status, timing, error messages
    - Suggestions for fixing failures

- [ ] **Task 19**: Add safety confirmations
  - Reuse existing `requiresUserConfirmation()` logic
  - Check URL patterns, page text, input patterns
  - Show confirm dialog for sensitive actions
  - Format: "🔒 Confirm Action" with context

### Phase 5: MVP Additional Features
- [ ] **Task 20**: Implement progress bar from LM Studio
  - Parse streaming response for progress indicators
  - Show: `[████░░░░] Generating 45%`
  - Position: Below context tracker, above messages
  - Update in real-time during generation

- [ ] **Task 21**: Add ghost cursor animation
  - Create cursor element (arrow icon)
  - Animate movement from current position to target
  - Blue circle pulse remains at click location
  - Duration: 600ms smooth animation
  - Remove after animation completes

- [ ] **Task 22**: Implement export error logs
  - "Export Logs" button in settings
  - Collect all console logs tagged `[Browser Tools]`
  - Include: timestamps, actions, errors, screenshots (optional)
  - Download as JSON file
  - Useful for debugging and bug reports

### Phase 6: Google Parity Update
- [ ] **Task 23**: Update Google Computer Use to display screenshots
  - Apply same screenshot display UI to Gemini implementation
  - Show screenshots inline in chat
  - Add expand/collapse functionality
  - Maintain feature parity between providers

### Phase 7: Final Testing
- [ ] **Task 24**: Test entire flow with magistral-smal-2509
  - Full end-to-end test scenarios
  - Test all 30 browser actions
  - Test error recovery and retry logic
  - Test human-in-loop flow
  - Test with complex multi-step tasks
  - Performance testing and optimization
  - Edge case handling

## Testing Checklist (Expanded)

### Basic Functionality
- [ ] Local LLM endpoint connects successfully
- [ ] Browser Tools toggle works for local provider
- [ ] Viewport dimensions detected correctly
- [ ] Screenshots captured and displayed in chat
- [ ] Screenshots expand/collapse on click
- [ ] Function calls parsed correctly from LLM response
- [ ] All 30 browser actions execute correctly

### Agentic Loop
- [ ] Multi-turn conversation works (up to 30 turns)
- [ ] Screenshots included in each turn
- [ ] LLM receives previous context
- [ ] Loop stops when task complete
- [ ] Stop button works during execution

### Error Handling
- [ ] Failed actions trigger retry (up to 3 attempts)
- [ ] LLM analyzes failures and adjusts approach
- [ ] `get_page_context()` called on 3rd retry
- [ ] Human-in-loop triggered after 3 failures
- [ ] User can demonstrate correct action
- [ ] Resume works after human takeover
- [ ] Error pop-ups show for critical failures
- [ ] Errors visible in chat and console

### UI/UX
- [ ] Context usage tracked and displayed
- [ ] Progress bar shows during generation
- [ ] Color coding works (green→yellow→orange→red)
- [ ] Warning at 95% context usage
- [ ] Action status shown in chat
- [ ] Ghost cursor animation works
- [ ] Blue circle pulse on clicks
- [ ] Typing animation character-by-character

### Safety
- [ ] Sensitive actions require confirmation
- [ ] Checkout/payment pages trigger confirmation
- [ ] Password/credit card inputs trigger confirmation
- [ ] User can approve or deny actions

### Validation & Testing
- [ ] "Test Browser Tools" button works
- [ ] All 4 pre-flight tests run successfully
- [ ] Test results popup shows correctly
- [ ] "More Details" opens settings with report
- [ ] Failed tests show helpful error messages

### Cross-Provider
- [ ] Switching between Google and Local works
- [ ] Screenshots shown for both providers
- [ ] Feature parity maintained
- [ ] Settings saved correctly per provider

### Performance
- [ ] Response time acceptable (<5s per turn)
- [ ] Screenshot size reasonable (<2MB)
- [ ] Token usage stays within limits
- [ ] No memory leaks during long sessions

### Multi-Model Compatibility
- [ ] Works with magistral-smal-2509
- [ ] Ready for Qwen2-VL / Qwen3-VL
- [ ] OpenAI-compatible format flexible

## Notes

- Keep Google Computer Use implementation intact
- Make Browser Tools provider-agnostic where possible
- Test thoroughly with magistral-smal-2509
- Consider other local LLMs for compatibility (Qwen2-VL, Qwen3-VL)
- Document any model-specific requirements
- Maintain feature parity between Google and Local providers
- All screenshots visible for transparency and debugging
- Context window management critical for long sessions
- Human-in-loop essential for handling edge cases
- Safety confirmations non-negotiable for sensitive actions

## Future Enhancements (Post-MVP)

- Window.innerWidth dynamic sidebar detection script
- Custom function definitions per user preference
- Action history with undo capability
- Performance optimizations (screenshot compression, caching)
- Region-based screenshots (crop to relevant area)
- Multi-model profiles with auto-detection
- Advanced debugging panel with live inspection
- Screenshot comparison (before/after overlays)
- Recording and replay of automation sessions
- Integration with other local LLM runners (Ollama, etc.)

