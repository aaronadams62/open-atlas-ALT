# Improvements

- [x] **Block `file://` screenshots** - Added `file://` to `restrictedProtocols` in `background.ts:287` to prevent security issues from capturing local files.
- [x] **Seed chat with tab context** - Added `getActiveTabContext()` in `sidepanel.tsx:1698-1732` and `GET_SELECTION` handler in `content.ts:1187-1193` to automatically append active tab URL, title, and selected text to user messages when Browser Tools is enabled.
- [x] **Structured action timeline** - Added `onAction` callback parameter to `localBrowserTools.ts:308` and rich action timeline UI in `sidepanel.tsx:2404-2465` with color-coded status indicators (green=success, red=failed, orange=executing), retry tracking, and duration display.
- [x] **Auto-pilot controls** - Added `autoPilotEnabled`, `autoPilotMaxSteps`, `autoPilotAutoRetry` settings to `types.ts:14-17`, created UI controls in `settings.tsx:830-876`, and implemented auto-pilot logic in `localBrowserTools.ts:313-325` to allow background execution with configurable step limits (1-50) and automatic retry behavior.
- [x] **Dedicated sensitive-action modal** - Created `ConfirmationModal` component in `ConfirmationModal.tsx` with screenshot display, action logging, and audit trail. Modified `localBrowserTools.ts:309,479-523` to use async confirmation callback instead of native `confirm()`. All confirmations are logged to `confirmationLogRef` in `sidepanel.tsx:181-188` for auditability.
- [x] **Refactored ChatSidebar into focused components** - Created modular architecture:
  - `useSessionManager.ts` - Session CRUD operations and persistence
  - `useStreamingProvider.ts` - Unified streaming interface for multiple providers
  - `ConfirmationModal.tsx` - Extracted modal component (180 lines → reusable component)
  - `ContextUsageBar.tsx` - Extracted usage display component
  - Reduced sidepanel.tsx coupling and improved maintainability for future iterations.
- [x] **LLM health metrics and per-session model selection** - Created comprehensive monitoring:
  - `useLLMMetrics.ts` - Hook tracking latency (avg), tokens/sec, success rate, error history
  - `LLMMetricsPanel.tsx` - Real-time health dashboard with status indicators (healthy/degraded/error)
  - `ModelSelector.tsx` - Per-session model override with 10+ common models + custom input
  - Integrated in `sidepanel.tsx:2554-2567` - displays when local provider + browser tools enabled
  - Endpoint health check function in `sidepanel.tsx:1796-1807`
- [x] **MCP knowledge tools with auto-formatted citations** - Built citation infrastructure:
  - `knowledgeTools.ts` - Bundled web search and Wikipedia tools (placeholder APIs ready for integration)
  - `CitationFormatter.tsx` - Perplexity-style citation display with [1], [2] markers, titles, URLs, snippets
  - `CitationManager` class for collecting citations across multiple tool calls
  - `extractCitationsFromText()` utility for parsing citation markers from responses
  - Ready for integration with search APIs (Brave, DuckDuckGo, Bing) or MCP search servers
- [x] **Quick Actions panel** - Created `QuickActions.tsx` with 8 action tiles (Screenshot, Summarize, Extract, Explain, Context, Translate, Rewrite, Research) displayed in empty chat state. Actions auto-submit prompts and adapt based on Browser Tools status. Integrated in `sidepanel.tsx:2469-2473`.
- [x] **Keyboard shortcuts and command palette** - Added global keyboard shortcuts (Alt+A sidebar, Alt+K palette, Alt+V screenshot, Alt+B toggle tools) in `manifest.json:43-68`. Created `CommandPalette.tsx` with fuzzy search, keyboard navigation, and 8 built-in commands. Implemented command listener in `background.ts:27-61` and message handler in `sidepanel.tsx:396-439`.
- [x] **Command templates with variable injection** - Built template system in `commandTemplates.ts` supporting built-in variables (`{{page}}`, `{{url}}`, `{{title}}`, `{{selection}}`, `{{date}}`, `{{time}}`) and custom variables (`{{var:default}}`). Created `TemplateManager.tsx` for browsing, creating, and using templates. 5 default templates included (Extract Emails, Summarize Selection, Translate, Fill Form, Price Compare). Persistent storage via chrome.storage.local.
- [x] **Contextual hotkey reminders** - Added keyboard shortcuts display to `QuickActions.tsx:221-278` showing all 4 shortcuts (Alt+A, Alt+K, Alt+V, Alt+B) in monospace code style with 2x2 grid layout. Displayed in welcome screen for discoverability.
- [x] **Automate tab for recurring jobs** - Created `AutomateTab.tsx` with dedicated UI for automation job management. Features include:
  - Job creation form with name, description, prompt, and schedule options (manual, interval-based)
  - Job list view with enable/disable toggles and status indicators
  - Job details panel showing prompt, run history, and action buttons (Run Now, Enable/Disable, Delete)
  - Run history tracking with status (running/success/failed), timestamps, and error logging
  - Persistent storage via chrome.storage.local for jobs and run history
  - Tab switcher in header (💬 Chat / 🤖 Automate) integrated in `sidepanel.tsx:2444-2483`
  - `handleRunAutomationJob` callback automatically switches to chat tab and submits job prompt
- [x] **Drag-and-drop file attachments (inline design)** - Created `FileAttachmentsInline.tsx` component integrated into message input bar:
  - **Inline UX**: Compact design integrated directly into the message input area (modern chat app style)
  - **Paperclip button**: 📎 button next to send button for easy file selection
  - **Compact file chips**: Attached files display as small rounded chips above input with thumbnails and remove buttons
  - **Drag-and-drop overlay**: Blue dashed border highlights entire input area when dragging files
  - **File support**: Images (PNG, JPG, etc.), PDFs, and text files (TXT, MD, JSON)
  - **Validation**: 10MB per file limit with user-friendly error messages
  - **Smart previews**: Thumbnail for images (20x20px), icons for PDFs/text files
  - **Integration**: Images as base64 markdown, text files as code blocks, PDFs as references
  - **Auto-submit**: Send button enabled when attachments present even without text
  - **Auto-clear**: Attachments cleared after message submission
  - Integrated in `sidepanel.tsx:2883-2944` with inline form layout
- [x] **Context usage bar drift fix** - Fixed token count display to show actual tokens from LM Studio when available:
  - Updated `ContextUsageBar.tsx:81,86` to use `(contextUsage.actualTokens?.totalTokens || contextUsage.estimatedTokens)`
  - Ensures accurate token counts are displayed instead of estimates when real data is available
- [x] **Enter key file picker fix** - Prevented Enter key from triggering file attachment button:
  - Added `onKeyDown` handler in `sidepanel.tsx:2944-2949` to prevent default when input is empty
  - Enter key now only submits messages when valid input exists
- [x] **Clear chat persistence fix** - Made "Clear Chat" command persist to storage:
  - Updated action in `sidepanel.tsx:2473-2492` to be async and save to chrome.storage.local
  - Cleared messages now persist across extension reloads
- [x] **AI cursor persistence controls** - Added user toggle for cursor visibility:
  - Added `persistAICursor` setting to `types.ts:19`
  - Created UI toggle in `settings.tsx:878-892`
  - Modified `content.ts:215-227` to conditionally auto-hide cursor based on setting
  - Added settings broadcast to all tabs in `settings.tsx:55-70`
  - Added message listener in `content.ts:1201-1209` to update cursor behavior dynamically
- [x] **Accurate token counting with hybrid approach** - Implemented client-side tokenization with server fallback:
  - **Created `tokenCounter.ts`** - Comprehensive token counting utility with model detection
  - **GPT tokenization** - Uses `gpt-tokenizer` library for accurate token counts on GPT models
  - **Model-specific heuristics** - Enhanced estimation for Llama (1.35 tokens/word), Mistral (1.33), Qwen (1.3), Gemini (1.3)
  - **Image token counting** - Accurate estimates per model (Gemini: 258, GPT-4V: 255, default: 300)
  - **Triple-layer system** - Prefers server counts (most accurate) → tokenizer (accurate for GPT) → heuristics (good estimates)
  - **UI transparency** - Context usage bar shows counting method: "(Server)", "(GPT Tokenizer)", "(LLAMA Heuristic)", etc.
  - **Model detection** - Auto-detects model type from name (GPT, Llama, Mistral, Qwen, Gemini)
  - Updated `browserToolsCommon.ts:143-168` to use new tokenCounter
  - Updated `types.ts:273-274` to include `countingMethod` and `modelType` fields
  - Updated `ContextUsageBar.tsx:71-75` to display counting method
  - Bundle size: +1.9MB (~1.05MB gzipped) for tokenizer data - acceptable for accuracy

## Known Issues

None currently. All previously known issues have been resolved.

---

## Post-MVP Features (Future Roadmap)

### Code Quality & Maintainability
- [ ] **Comprehensive sidepanel.tsx refactoring** - Break down monolithic component (2,967 lines) into modular architecture
  - **Phase 1: UI Components** - Extract ChatHeader.tsx (~150 lines), ChatMessages.tsx (~200 lines), ChatInput.tsx (~100 lines)
  - **Phase 2: Custom Hooks** - Extract useChatState.ts, useToolExecution.ts, useSessionManagement.ts, useMessageHandling.ts (~750 lines total)
  - **Phase 3: Business Logic** - Extract browserToolsExecutor.ts, streamingService.ts (~500 lines total)
  - **Target**: Reduce main component from 2,967 lines to ~800 lines
  - **Benefits**: Improved maintainability, testability, reusability, readability, and easier debugging
  - **Strategy**: Incremental extraction with build/test after each step to ensure no regressions
  - **Detailed plan**: See `REFACTORING_PLAN.md` for complete migration strategy and testing checklist

### Automation Library
- [ ] **Curated automation blueprint system** - Shareable automation templates leveraging deterministic browser actions
  - Recipe format with metadata (title, description, install count, likes, creator attribution)
  - Import/export functionality with permission disclosures ("RUNS JS CODE", "SENDS HTTP REQUESTS")
  - Quality filters and community moderation (avoid duplicate/low-quality entries)
  - Tag-based discovery system for finding relevant automations
  - Example categories: social scraping, content repurposing, workflow automation
  - Built on top of existing browser tools API (click/type/scroll/navigate)

### Monetization Layer
- [ ] **Usage tracking and token commerce** - Premium tier structure for sustainable growth
  - Token pack system (megatokens with bulk discounts)
  - Usage meters showing consumed vs available tokens
  - Tier structure (Free, S1, S2, S3, Lifetime) with clear feature gates
  - Cloud LLM endpoints with managed rate limits
  - Subscription management UI in settings
  - Analytics dashboard showing token usage over time
  - 40% discount on token packs for lifetime license holders

### Integrations
- [ ] **External service connectors** - Connect Atlas automations to productivity ecosystem
  - Webhook support for triggering external services
  - Google Sheets integration for exporting automation results
  - Make.com / Zapier bridge for workflow orchestration
  - API endpoints for triggering Atlas automations from external systems
  - Result export formats (JSON, CSV, webhooks)
  - Authentication/authorization flow for connected services
  - Integration marketplace (similar to Composio tool router)
