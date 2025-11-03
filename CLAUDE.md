# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Open ChatGPT Atlas is a Chrome browser extension that provides an AI-powered chat sidebar with two distinct automation modes:
- **Browser Tools Mode**: Uses Google's Gemini 2.5 Computer Use API for visual browser automation (screenshots, clicks, typing)
- **Tool Router Mode**: Uses Composio's Tool Router for API-based integrations with 500+ apps (Gmail, Slack, GitHub, etc.)

The extension is built with React, TypeScript, Vite, and leverages the Vercel AI SDK for streaming responses.

## Build Commands

### Development
```bash
npm run dev      # Start Vite dev server with hot reload
```
After running dev, manually reload the extension in `chrome://extensions` to see changes.

### Production
```bash
npm run build    # Build extension to dist/ folder
```
Load the `dist/` folder as an unpacked extension in Chrome.

## Architecture Overview

### Extension Components

The extension follows Chrome Manifest V3 architecture with these core files:

1. **background.ts** - Service worker that handles:
   - Extension lifecycle and side panel management
   - Message routing between sidebar and content scripts
   - Browser API access (history, bookmarks, tabs, screenshots)
   - Browser memory tracking (recent pages)
   - Content script injection and management

2. **content.ts** - Content script injected into all pages:
   - Page context extraction (DOM, links, forms, metadata)
   - DOM manipulation (click, type, scroll, drag/drop)
   - Visual feedback for browser automation (blue click indicators)
   - Keyboard event simulation for realistic typing

3. **sidepanel.tsx** - Main React UI with chat interface:
   - Message streaming from AI models
   - Browser Tools mode with Gemini Computer Use API
   - Tool Router mode with Composio MCP integration
   - Settings management and API key configuration

4. **settings.tsx** - Settings page for configuration:
   - API key management (Google, Composio)
   - Model selection
   - Local LLM endpoint support

5. **tools.ts** - Composio Tool Router integration:
   - Session management for Tool Router
   - Persistent user ID generation per installation
   - MCP URL management

6. **types.ts** - Shared TypeScript types and Zod schemas for runtime validation

### Communication Flow

```
User Input → sidepanel.tsx → background.ts → content.ts → DOM
                           ↓
                    AI Model API (Gemini/Local)
                           ↓
                    Tool Execution → Results → UI Update
```

### Message Passing Protocol

The extension uses Chrome's message passing between components:

- `GET_TAB_INFO` - Get current tab URL and title
- `GET_PAGE_CONTEXT` - Extract page DOM structure
- `EXECUTE_ACTION` - Execute browser action (click, type, scroll)
- `TAKE_SCREENSHOT` - Capture current page screenshot
- `NAVIGATE` - Navigate to URL
- `GET_HISTORY` - Query browser history
- `GET_MEMORY` - Get browser memory state
- `SETTINGS_UPDATED` - Notify of settings changes

### Browser Automation Modes

**Browser Tools Mode** (`browserToolsEnabled: true`):
- Uses Gemini 2.5 Computer Use Preview model
- Takes screenshots and sends to AI with coordinate grid (1000x1000)
- AI responds with function calls like `click_at`, `type_text_at`, `scroll`
- Coordinates are scaled from 1000x1000 to actual viewport dimensions
- Runs in agentic loop (max 30 turns) until task completion
- Requires Google API key with Computer Use model access

**Tool Router Mode** (`browserToolsEnabled: false` + Composio API key):
- Uses AI SDK with MCP client to access Composio tools
- AI automatically routes to 500+ app integrations
- Session-based with 24-hour expiration
- Falls back to regular chat if no Composio key

### State Management

Key state in sidepanel.tsx:
- `messages` - Chat history
- `browserToolsEnabled` - Toggle between Browser Tools and Tool Router
- `mcpClientRef` - Cached MCP client for Tool Router
- `composioSessionRef` - Session expiration tracking
- `abortControllerRef` - Request cancellation

## Key Implementation Details

### Coordinate Scaling (Browser Tools)
Gemini Computer Use uses normalized 1000x1000 coordinates. The extension scales these to actual viewport:
```typescript
scaledX = (x / 1000) * viewportWidth
scaledY = (y / 1000) * viewportHeight
```

### Content Script Injection
Background script ensures content script is loaded before executing actions:
1. Try to ping existing content script
2. If no response, inject `content.js`
3. Wait 200ms for initialization
4. Execute action

### Tool Execution Retry Logic
Handles page navigation delays with automatic retries:
- Max 3 retries for connection errors
- 1.5s delay between retries
- 2.5s wait after navigation actions

### Safety Confirmations
User confirmation required for:
- Sensitive pages (checkout, payment, login, admin)
- Sensitive data input (credit cards, passwords)
- Form submissions with Enter key
- Key combinations

### Screenshot Restrictions
Cannot capture Chrome internal pages (`chrome://`, `chrome-extension://`, `about:`). Extension auto-navigates to google.com when attempting to screenshot restricted pages.

## Development Workflow

### Adding New Browser Actions

1. Add action handler in `content.ts` `executePageAction()` switch statement
2. Add message type in `sidepanel.tsx` `executeTool()` function
3. Map Gemini function name in `executeBrowserAction()` if using Browser Tools
4. Test with both modes (Browser Tools and Tool Router)

### Debugging

Browser Console Logs:
- Background script: `chrome://extensions` → Extension Details → Service Worker → Console
- Content script: F12 on any web page → Console tab
- Sidebar: Right-click extension icon → Inspect side panel

### Testing Browser Tools

Requires Computer Use model access (limited availability):
1. Get Google API key from https://aistudio.google.com/app/apikey
2. Enable Browser Tools (○ button)
3. Test with prompts like "Navigate to reddit.com and scroll down"

### Testing Tool Router

1. Get Composio API key from https://app.composio.dev/settings
2. Disable Browser Tools
3. Test with prompts like "Check my Gmail inbox"

## Common Patterns

### Adding New AI Provider
1. Add provider type to `Settings` interface in `types.ts`
2. Add streaming function in `sidepanel.tsx` (see `streamGoogle`, `streamLocalLLM`)
3. Add model selection in `settings.tsx`
4. Update provider check in `handleSubmit()`

### Modifying Page Context Extraction
Edit `extractPageContext()` in `content.ts` to add new DOM data. Keep response under 10KB to avoid message size limits.

### Adding New Tools (Tool Router)
Tools are automatically provided by Composio MCP server. To add custom tools, define in `streamWithAISDKAndMCP()` using AI SDK tool format.

## Important Constraints

- Chrome extension size limit: Keep dependencies minimal
- Message size limit: Large data (screenshots) sent as base64 data URLs
- Content script cannot access Chrome APIs directly (must go through background)
- Gemini Computer Use in preview: Limited model access, may have quota issues
- MCP sessions expire after 24 hours: Extension auto-reinitializes

## Configuration Files

- `manifest.json` - Extension metadata and permissions
- `vite.config.ts` - Build configuration with custom copy plugin
- `tsconfig.json` - TypeScript configuration
- `.env.example` - Example environment variables (not used in production)

## Dependencies

Key libraries:
- `react` / `react-dom` - UI framework
- `@ai-sdk/*` - Vercel AI SDK for model streaming
- `@modelcontextprotocol/sdk` - MCP client for Composio
- `zod` - Runtime schema validation
- `react-markdown` - Markdown rendering in chat
- `vite` - Build tool
