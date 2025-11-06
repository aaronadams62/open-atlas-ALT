# Sidepanel.tsx Refactoring Plan

## Current State Analysis

**File Size**: 2,967 lines (way too large!)

**Current Structure**:
- 18 useState declarations
- 8 useRef declarations
- 1 custom hook (useLLMMetrics)
- Multiple handler functions (executeTool, handleSubmit, streaming functions, etc.)
- All rendering logic in one massive return statement
- Session management mixed with UI logic
- Tool execution mixed with message handling

**Problems**:
1. Hard to test individual pieces
2. Difficult to navigate and understand
3. Easy to introduce bugs
4. Poor separation of concerns
5. Violates single responsibility principle

---

## Refactoring Strategy

### Phase 1: Extract UI Components (Low Risk)
These are visual components that will reduce the main file size without changing business logic.

#### 1.1 ChatHeader Component
**File**: `ChatHeader.tsx`
**Responsibility**: Header with tabs, session selector, and control buttons
**Props**:
- activeTab, setActiveTab
- sessions, currentSessionId, switchSession
- browserToolsEnabled, toggleBrowserTools
- settings
- viewportInfo, fetchViewportInfo
- isLoading
- showTestPanel, handleRunTests, isRunningTests, cancelTests
- newChat, openSettings

**Benefits**: ~150 lines removed from sidepanel.tsx

#### 1.2 ChatMessages Component
**File**: `ChatMessages.tsx`
**Responsibility**: Display message list with streaming, actions, and citations
**Props**:
- messages
- isLoading
- browserToolsEnabled
- messagesContainerRef, messagesEndRef
- isUserScrolled, setIsUserScrolled

**Benefits**: ~200 lines removed from sidepanel.tsx

#### 1.3 ChatInput Component
**File**: `ChatInput.tsx`
**Responsibility**: Input form with file attachments
**Props**:
- input, setInput
- attachments, setAttachments
- isLoading
- onSubmit
- onStop

**Benefits**: ~100 lines removed from sidepanel.tsx

---

### Phase 2: Extract Custom Hooks (Medium Risk)
These hooks will consolidate related state and logic.

#### 2.1 useChatState Hook
**File**: `useChatState.ts`
**Responsibility**: Manage all chat-related state
**Returns**:
```typescript
{
  messages, setMessages,
  input, setInput,
  isLoading, setIsLoading,
  attachments, setAttachments,
  currentSessionId, setCurrentSessionId,
  sessions, setSessions,
  activeTab, setActiveTab
}
```

**Benefits**: Consolidates 8 related state variables

#### 2.2 useToolExecution Hook
**File**: `useToolExecution.ts`
**Responsibility**: Handle browser tool execution and retries
**Returns**:
```typescript
{
  executeTool: (toolName: string, params: any) => Promise<any>,
  isExecuting: boolean
}
```

**Benefits**: Moves executeTool logic out of main component (~100 lines)

#### 2.3 useSessionManagement Hook
**File**: `useSessionManagement.ts`
**Responsibility**: Session CRUD operations
**Returns**:
```typescript
{
  sessions,
  currentSessionId,
  loadSessions,
  saveCurrentSession,
  createNewSession,
  switchSession,
  deleteSession
}
```

**Benefits**: Extracts all session logic (~150 lines)

#### 2.4 useMessageHandling Hook
**File**: `useMessageHandling.ts`
**Responsibility**: Message submission and streaming
**Returns**:
```typescript
{
  handleSubmit: (e: FormEvent) => Promise<void>,
  stop: () => void,
  isLoading
}
```

**Benefits**: Consolidates handleSubmit and all streaming functions (~400 lines)

---

### Phase 3: Extract Business Logic (Higher Risk)
Move complex business logic into separate modules.

#### 3.1 BrowserToolsExecutor Module
**File**: `browserToolsExecutor.ts`
**Responsibility**: Execute browser actions (click, type, scroll, etc.)
**Exports**:
```typescript
export async function executeBrowserAction(
  action: string,
  params: any,
  onConfirm?: (action: string, params: any) => Promise<boolean>
): Promise<any>
```

**Benefits**: Isolated tool execution logic, easier to test

#### 3.2 StreamingService Module
**File**: `streamingService.ts`
**Responsibility**: Handle streaming from different providers (Google, Local, MCP)
**Exports**:
```typescript
export async function streamGoogleResponse(...)
export async function streamLocalLLMResponse(...)
export async function streamWithMCP(...)
```

**Benefits**: Clear separation of streaming logic by provider

---

## Proposed File Structure

```
sidepanel.tsx (main component, ~800 lines)
├── components/
│   ├── ChatHeader.tsx (~150 lines)
│   ├── ChatMessages.tsx (~200 lines)
│   ├── ChatInput.tsx (~100 lines)
│   ├── QuickActions.tsx (already exists)
│   ├── CommandPalette.tsx (already exists)
│   ├── TemplateManager.tsx (already exists)
│   └── AutomateTab.tsx (already exists)
├── hooks/
│   ├── useChatState.ts (~100 lines)
│   ├── useToolExecution.ts (~100 lines)
│   ├── useSessionManagement.ts (~150 lines)
│   ├── useMessageHandling.ts (~400 lines)
│   └── useLLMMetrics.ts (already exists)
└── services/
    ├── browserToolsExecutor.ts (~200 lines)
    └── streamingService.ts (~300 lines)
```

**Result**: sidepanel.tsx reduced from 2,967 lines to ~800 lines

---

## Migration Steps (To Ensure Nothing Breaks)

### Step 1: Extract ChatHeader
1. Create ChatHeader.tsx
2. Move header JSX and related state
3. Test that header buttons still work

### Step 2: Extract ChatMessages
1. Create ChatMessages.tsx
2. Move message rendering logic
3. Test that messages display correctly

### Step 3: Extract ChatInput
1. Create ChatInput.tsx
2. Move input form and attachments
3. Test message submission

### Step 4: Extract useSessionManagement
1. Create useSessionManagement.ts
2. Move session CRUD functions
3. Test session switching

### Step 5: Extract useToolExecution
1. Create useToolExecution.ts
2. Move executeTool logic
3. Test browser tools

### Step 6: Extract useMessageHandling
1. Create useMessageHandling.ts
2. Move handleSubmit and streaming
3. Test message sending and streaming

### Step 7: Final Testing
1. Build extension
2. Test all features end-to-end
3. Verify no regressions

---

## Testing Checklist

After each extraction:
- [ ] Extension builds successfully
- [ ] No TypeScript errors
- [ ] UI renders correctly
- [ ] Buttons and controls work
- [ ] Message sending works
- [ ] Browser Tools work
- [ ] Session management works
- [ ] File attachments work
- [ ] Automate tab works
- [ ] Command palette works
- [ ] Templates work

---

## Benefits of This Refactoring

1. **Maintainability**: Each component/hook has a single responsibility
2. **Testability**: Smaller units are easier to test
3. **Reusability**: Components can be reused in other contexts
4. **Readability**: Easier to understand what each piece does
5. **Debugging**: Easier to locate and fix bugs
6. **Performance**: Easier to optimize individual pieces
7. **Collaboration**: Multiple developers can work on different parts

---

## Risk Mitigation

- Build and test after each extraction
- Keep git commits small and focused
- Don't change business logic, only move it
- Preserve all existing functionality
- Use TypeScript to catch breaking changes early
