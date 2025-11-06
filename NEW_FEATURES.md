# New Features - HARPA-Inspired UX Improvements

This document outlines the new features added to Atlas to enhance the user experience with HARPA-style UX layers.

## ✅ Completed Features

### 1. Quick Actions Panel
**Files**: `QuickActions.tsx`, integrated into `sidepanel.tsx`

- **What it does**: Displays action tiles when chat is empty for one-click tasks
- **Actions included**:
  - 📸 Capture View - Take screenshot
  - 📝 Summarize - Summarize page content
  - 🔍 Extract Data - Extract structured information
  - 💡 Explain - Get detailed explanation
  - 🌐 Get Page Context - Retrieve page structure
  - 🌍 Translate - Translate page content
  - ✍️ Rewrite - Rewrite/improve content
  - 🔬 Deep Research - Perform detailed research
- **Usage**: Automatically shown when no messages in chat
- **Browser Tools**: Some actions require Browser Tools to be enabled

### 2. Keyboard Shortcuts & Command Palette
**Files**: `CommandPalette.tsx`, `manifest.json` (commands section), `background.ts`

- **Keyboard Shortcuts**:
  - `Alt+A` - Open Atlas sidebar
  - `Alt+K` - Open command palette
  - `Alt+V` - Take quick screenshot
  - `Alt+B` - Toggle Browser Tools mode

- **Command Palette Features**:
  - Fuzzy search through all commands
  - Keyboard navigation (↑↓ arrows, Enter, Escape)
  - Visual shortcuts displayed
  - 8 built-in commands (new session, toggle tools, screenshot, summarize, extract, settings, clear chat, run tests)

- **Usage**: Press `Alt+K` or type to search commands

### 3. Command Templates with Variable Injection
**Files**: `commandTemplates.ts`, `TemplateManager.tsx`

- **What it does**: Create reusable prompts with dynamic variables
- **Built-in Variables**:
  - `{{page}}` - Current page URL and title
  - `{{url}}` - Current page URL only
  - `{{title}}` - Current page title only
  - `{{selection}}` - Selected text on page
  - `{{date}}` - Current date
  - `{{time}}` - Current time
  - `{{customVar:defaultValue}}` - Custom variables with defaults

- **Default Templates**:
  - Extract Emails - Find all email addresses
  - Summarize Selection - Summarize selected text
  - Translate Page - Translate to target language
  - Fill Form - Auto-fill forms with data
  - Price Comparison - Compare prices on page

- **Features**:
  - Create custom templates
  - Variable auto-population
  - Template categories (analysis, automation, writing, custom)
  - Delete user-created templates
  - Persistent storage

- **Usage**: Open via command palette (`Alt+K`) → search "templates"

### 4. Contextual Hotkey Reminders
**Files**: `QuickActions.tsx` (updated)

- **What it does**: Shows keyboard shortcuts in the welcome screen
- **Display**: 2x2 grid showing all 4 main shortcuts
- **Styling**: Monospace code style with dark background
- **Location**: Bottom of Quick Actions panel

### 5. Automate Tab for Recurring Jobs
**Files**: `AutomateTab.tsx`, integrated into `sidepanel.tsx`

- **What it does**: Dedicated UI for managing automation jobs and scheduled tasks
- **Features**:
  - Create automation jobs with name, description, prompt, and schedule
  - Schedule types: Manual only, Run every X minutes
  - Enable/disable jobs with status indicators (green dot = enabled, gray = disabled)
  - Run jobs manually with "Run Now" button
  - View run history with timestamps and status (running/success/failed)
  - Delete jobs with confirmation
  - Persistent storage (jobs and history saved to chrome.storage.local)

- **Job Execution**:
  - Jobs can require Browser Tools (auto-enables when running)
  - "Run Now" switches to chat tab and auto-submits the job's prompt
  - Run history tracks status, timestamps, and errors

- **Usage**: Click "🤖 Automate" tab in header to access job management
- **Tab Switcher**: Header shows "💬 Chat" and "🤖 Automate" tabs for quick switching

### 6. Drag-and-Drop File Attachments (Inline Design)
**Files**: `FileAttachmentsInline.tsx`, integrated into `sidepanel.tsx`

- **What it does**: Upload files to include in chat messages with modern inline UX
- **Supported File Types**:
  - Images: PNG, JPG, GIF, WebP, etc.
  - PDFs: Any PDF document
  - Text files: TXT, MD, JSON, and other text formats

- **Inline UX Features**:
  - **Paperclip button**: 📎 button integrated into message bar next to send button
  - **Compact file chips**: Attached files display as small rounded chips above input
  - **20x20px thumbnails**: Tiny image previews for visual files
  - **Drag-and-drop overlay**: Blue dashed border highlights entire input area when dragging
  - **No separate drop zone**: Clean, integrated design that doesn't take up extra space
  - **Remove on chip**: Click ✕ on each chip to remove individual files

- **Core Features**:
  - Click paperclip or drag files to attach
  - File size validation (10MB max per file)
  - Multiple file support (add/remove individually)
  - Visual feedback during drag (blue overlay)
  - File type icons (📄 for PDF, 📝 for text, thumbnail for images)

- **File Integration**:
  - Images: Included as base64 markdown images in message
  - Text files: Content extracted and included as code blocks
  - PDFs: Referenced with filename and size
  - Submit button enabled when files attached (even without text)
  - Attachments cleared after message submission

- **Usage**: Integrated directly into message input bar on Chat tab
- **Design Philosophy**: Modern chat app style (similar to Slack, Discord, ChatGPT)

## 📁 New Files Created

1. `QuickActions.tsx` - Quick action tiles component
2. `CommandPalette.tsx` - Keyboard-driven command launcher
3. `TemplateManager.tsx` - Template browser and editor
4. `commandTemplates.ts` - Template system logic
5. `ConfirmationModal.tsx` - Sensitive action confirmation (Improvement #5)
6. `ContextUsageBar.tsx` - Token usage display (Improvement #3)
7. `LLMMetricsPanel.tsx` - LLM health dashboard (Improvement #7)
8. `ModelSelector.tsx` - Per-session model selection (Improvement #7)
9. `CitationFormatter.tsx` - Citation display component (Improvement #8)
10. `useLLMMetrics.ts` - LLM metrics tracking hook (Improvement #7)
11. `knowledgeTools.ts` - MCP knowledge tools (Improvement #8)
12. `useSessionManager.ts` - Session management hook (Improvement #6)
13. `useStreamingProvider.ts` - Unified streaming interface (Improvement #6)
14. `AutomateTab.tsx` - Automation job management UI
15. `FileAttachmentsInline.tsx` - Inline drag-and-drop file upload component (redesigned)

## 🔧 Modified Files

1. `sidepanel.tsx` - Integrated all new components
2. `manifest.json` - Added keyboard commands
3. `background.ts` - Added command listeners
4. `localBrowserTools.ts` - Added confirmation callback (Improvement #5)

## 🎯 User Experience Improvements

### Empty State
- Before: Simple text message
- After: Rich action grid with 8 quick actions + keyboard hints

### Command Access
- Before: Only through typing
- After: Command palette (`Alt+K`), keyboard shortcuts, quick actions

### Prompts
- Before: Type from scratch every time
- After: Reusable templates with variable injection

### Discoverability
- Before: No keyboard shortcut hints
- After: Shortcuts shown in welcome screen and command palette

## 🚀 How to Use

### Quick Actions
1. Open Atlas sidebar (clear any existing chat)
2. Click any action tile
3. Prompt auto-fills and submits

### Command Palette
1. Press `Alt+K` (or click "Command Templates" in palette)
2. Type to search commands
3. Use arrow keys to navigate
4. Press Enter to execute

### Templates
1. Open command palette (`Alt+K`)
2. Search "templates"
3. Browse 5 default templates
4. Create new templates with `+ New Template`
5. Use `{{variables}}` for dynamic content

### Keyboard Shortcuts
- `Alt+A` - Open sidebar from any page
- `Alt+K` - Quick access to all commands
- `Alt+V` - Instant screenshot
- `Alt+B` - Toggle automation mode

### Automate Tab
1. Click "🤖 Automate" tab in header
2. Click "+ New Job" to create automation
3. Fill in job name, prompt, and schedule
4. Enable job with toggle switch (green dot = enabled)
5. Click "Run Now" to execute manually
6. View run history in job details panel
7. Delete jobs with confirmation dialog

### File Attachments (Inline)
1. Ensure you're on the "💬 Chat" tab
2. Click the 📎 paperclip button next to the send button OR drag files over the input area
3. Select files from browser or drop them
4. Files appear as small chips above the input field
5. Click ✕ on any chip to remove that file
6. Submit message with or without text input
7. Files automatically included in message context
8. All attachments cleared after sending

## 💡 Tips

- Templates support nested variables: `Translate {{page}} to {{language:English}}`
- Auto-variables (page, url, title, selection, date, time) fill automatically
- Custom variables prompt for input when template is used
- Browser Tools required for screenshot and automation actions
- Command palette searches name, description, and keywords
- Automation jobs can auto-enable Browser Tools when required
- Running a job switches to Chat tab and auto-submits the prompt
- **New inline file UI**: Paperclip button keeps attachment UI compact and clean
- **Drag anywhere**: You can drag files over the entire input area to attach them
- **Visual chips**: Attached files show as small rounded chips with thumbnails
- Attach images to ask visual questions ("What's in this screenshot?")
- Text files are extracted and included as code blocks in messages
- File attachments work with any LLM provider (local or cloud)

## 🔮 Future Enhancements (Post-MVP)

See `improvements.md` for roadmap:
- Automation Library (shareable blueprints)
- Monetization Layer (token commerce)
- Integrations (webhooks, Sheets, Zapier)
- Background job scheduling (interval-based automation execution)
- PDF content extraction and OCR
- Video/audio file support

## 📊 Build Stats

Final build size: ~1.21 MB (233 KB gzipped)
- Added 15 new components
- 4 keyboard shortcuts
- 8 quick actions
- 5 default templates
- 8 command palette commands
- 2 main tabs (Chat + Automate)
- File upload support (images, PDFs, text)

## 🐛 Known Limitations

- Automation job scheduling not yet implemented (interval-based execution requires background worker)
- Jobs currently execute manually only via "Run Now" button
- Template variable validation is basic
- No template export/import yet
- Command palette doesn't persist search history
- PDF content extraction not implemented (only file reference included in messages)
- File attachment total size not tracked (only per-file 10MB limit)
- File chips may wrap to multiple lines with many attachments (design optimized for 1-3 files)

## 🎓 Learning Resources

- Command templates use `{{variable}}` syntax similar to Handlebars
- Keyboard shortcuts follow Chrome extension commands API
- Template storage uses chrome.storage.local
- Command palette inspired by VS Code/Spotlight design patterns
