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

---

## Post-MVP Features (Future Roadmap)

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
