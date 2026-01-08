# Atlas Architecture & Internals

## Core Systems

### 1. The Agentic Loop (`agenticLoop.ts`)
The `runAgenticLoop` function is the brain of the browser automation. It orchestrates the conversation between the User, the Browser, and the LLM.

**Key Mechanics:**
*   **State Injection**: At the start of every turn, we inject `[CURRENT BROWSER STATE]` (URL + Title) into the System Prompt.
    *   *Why?* Local LLMs often hallunicate their location based on old screenshots. The injected text acts as "Ground Truth".
*   **Set-of-Marks (SoM)**: We capture a screenshot, identify interactive elements, draw numbered boxes on them, and feed this "Annotated Screenshot" to the LLM.
    *   *Result:* The LLM sees "Click #15" instead of "Click the search bar", which is far more reliable.

### 2. Model Capability Profiles (MCP) (`modelProfiles.ts`)
Atlas is "Model Agnostic". It doesn't hardcode behavior for one model. Instead, it detects capabilities:
*   **Heuristic Detection**: Scans model IDs for keywords like `vision`, `flash`, `llama`.
*   **Adaptive Profiles**:
    *   `supportsVision`: Enables/disables screenshot sending.
    *   `requiresSystemPromptInjection`: Enables manual tool definitions for models that don't support OpenAI tools natively.
    *   `toolCallFormat`: Selects the parser (Native vs. Lenient JSON).

### 3. Local LLM Provider (`LocalLLMProvider.ts`)
The bridge between Atlas and LM Studio / Ollama.
*   **Lenient Parsing**: Can extract JSON tool calls even if they are buried in `<think>` blocks or Markdown.
*   **Prompt Reinforcement**: For stubborn models, it appends `(IMPORTANT: Output ONLY JSON)` to the *User Message*, overriding the model's tendency to just chat.

# Current System Architecture

## Execution Flow (Codebase Walkthrough)

1.  **UI Layer (`sidepanel.tsx`)**:
    *   Captures user input (e.g., "Go to Facebook").
    *   Calls `streamWithBrowserTools` -> `runAgenticLoop`.

2.  **The Agentic Loop (`agenticLoop.ts`)**:
    *   **Initialization**: Draws the "Automation Border" and takes the first Screenshot.
    *   **The Turn Loop**:
        *   Step A: **State Injection** (NEW): Fetches `getPageContext()` and appends `[CURRENT BROWSER STATE]` to the System Prompt.
        *   Step B: **Annotate**: Draws numbers on the screenshot (Set-of-Marks).
        *   Step C: **Call LLM**: Sends the Prompt + Image to `LocalLLMProvider`.

3.  **The Provider (`LocalLLMProvider.ts`)**:
    *   **Model Detection**: Checks `modelProfiles.ts` (e.g., detects `glm-4v`).
    *   **Prompt Engineering**:
        *   If `requiresSystemPromptInjection`: Appends correct JSON tool definitions (OpenAI format).
        *   Appends: `(IMPORTANT: Output ONLY JSON)` to the user message.
    *   **Parsing**: Extracts JSON (even from `<think>` blocks).

## Proposed "Planner" Injection Point

To implement the "Availability-First Planner", we don't need to rewrite the loop. We only need to modify **Step 2A**.

*   **Current**: `turnSystemPrompt = systemPrompt + [CURRENT URL]`
*   **Target**: `turnSystemPrompt = systemPrompt + [CURRENT URL] + [PLANNING INSTRUCTIONS]`

**The New Instruction**:
"Before taking any action, you must output a 'To-Do List' based on your current location. Review your previous steps. If you are stuck, ask for help."

# Target Architecture: The Availability-First Planner (Proposed)

This architecture evolves Atlas from a "Reactive Loop" to a "Planning Agent" (similar to Claude for Chrome or Perplexity), specifically designed for Local LLMs like `glm-4v` and `Qwen`.

## The Workflow

1.  **Pre-Flight Verification**:
    *   Run automated specialized tests (Tests 1-6) to ensure the Local LLM, Vision, and Browser Control are fully operational before accepting user tasks.

2.  **Task Analysis & Planning**:
    *   **Input**: User Request (e.g., "Find me a cheap flight to Tokyo").
    *   **Initial Thought**: The agent analyzes the request *without* taking action.
    *   **Context Gathering**: Captures initial Screenshot + URL to understand the starting point.
    *   **Plan Generation**: The Agent constructs a **To-Do List** (Chain of Thought).
        *   *Example*: `[ ] Navigate to google.com`, `[ ] Search for flights`, `[ ] Filter by price`.

3.  **Execution Loop (The "Human" Simulator)**:
    *   The Agent iterates through its **To-Do List**.
    *   **State Injection**: At each step, it checks `[CURRENT URL]` and `[SCREENSHOT]` to confirm progress.
    *   **Action**: Executes the next logical step (e.g., `navigate`, `click`).
    *   **Update Plan**: Marks items as `[x] Done` or adjusts the plan if blocked.

4.  **Error Handling & Human-in-the-Loop**:
    *   If a step fails (e.g., "Captcha detected" or "Element not found"):
        1.  **Retry**: Agent attempts a self-correction (e.g., "Try a different selector").
        2.  **Request Help**: If stuck, it explicitly pauses and requests User Assistance (Watch Mode).
        3.  **Resume**: Once the user unblocks the agent (e.g., solves the Captcha), the agent resumes its plan.
