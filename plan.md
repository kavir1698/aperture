# Target Architecture & Technical Specification: Multimodal OpenRouter Chat Client with MCP

## 1. Executive Summary & Core Stack Blueprint
Build a lightweight, highly responsive, single-user desktop or web-based Chat UI optimized specifically for OpenRouter. The interface must fully support advanced conversational mechanics, multimodal inputs, OpenRouter-specific text-to-image parameters, and seamless local/remote Model Context Protocol (MCP) tool integration.

### Recommended Technology Stack
*   **Frontend:** Next.js (App Router), React, Tailwind CSS, Lucide React (Icons).
*   **State Management:** React Context or Zustand (Global application state, persist history to localStorage).
*   **Backend Server:** Next.js Route Handlers (Node.js runtime) to safely execute local stdio MCP processes, manage SSE relays, and handle server-side API requests to bypass CORS restrictions.

---

## 2. Comprehensive Core Feature Requirements

### A. Sidebar & Workspace Architecture
*   **API Key Management:** A global configurations panel/input field to store the OpenRouter API Key securely in local state or browser storage.
*   **System Prompt Configuration:** A dedicated textarea to set a persistent global System Prompt, automatically prepended to the message array as `{"role": "system", "content": "..."}`. Allow users to define and save multiple system prompts for quick switching.
*   **Chat History Management:**
    *   A dynamic sidebar displaying individual chat sessions sorted chronologically.
    *   Ability to create, rename, and delete chat sessions.
    *   Persistent session states preserving all historic messages, metadata, and applied settings.
*   **Dynamic Model Selector:**
    *   On application mount, fetch all available models via `GET https://openrouter.ai/api/v1/models`.
    *   Implement a searchable combobox displaying the human-readable `name` while using the model `id` string (e.g., `meta-llama/llama-3.3-70b-instruct`) for API executions.

### B. Advanced Chat Canvas (The Message Loop)
*   **Standard Layout:** Classic vertical feed with an isolated bottom chat input area.
*   **Multimodal Input Processing:**
    *   Accept text prompts alongside image/file uploads inside the chat input box.
    *   **Images:** Convert image files to Base64 data URLs on upload and package them inside the request payload using the OpenAI-compatible block structure:
```json
        { "type": "image_url", "image_url": { "url": "data:image/jpeg;base64,..." } }
        ```
    *   **Documents/Files:** Parse uploaded text/code/PDF files into readable string blocks and append them directly to the user's text prompt surrounded by clean delimiter tags (e.g., `[File: filename.txt] ... [End of File]`).
*   **Granular Message Editing & Forking:**
    *   Every single message card in the history must display an "Edit" button on hover.
    *   When an earlier message is edited and resubmitted, **truncate all subsequent messages following it in that thread** and trigger a fresh API request with the updated historic array.
*   **Multimodal Output Engine (OpenRouter-Specific Image Generation):**
    *   When the user selects a native image generation model (e.g., `扩散 (diffusion)` models, `stabilityai/stable-diffusion-xl`, `flux` variants), the UI must inject the parameter `"modalities": ["image"]` into the request root.
    *   **Critical Renderer:** Because OpenRouter returns images directly via the standard chat completion payload rather than a dedicated image endpoint, check the text response or markdown stream for Base64 image tags, Markdown image patterns, or literal image text payloads returned by the model. Render them cleanly inline as visual image elements inside the assistant's message container.

### C. Model Context Protocol (MCP) Orchestration Engine
Implement an abstraction layer on the backend server to register and handle tools provided by MCP servers.
*   **UI Settings Component:** Provide an input screen to dynamically spin up new MCP connections:
    1.  **Remote Connection:** Input fields for a Name and an HTTP/SSE endpoint URL.
    2.  **Local Connection:** Input fields for a Name and a local command execution path (e.g., `node /path/to/mcp-server/index.js` or `npx -y @modelcontextprotocol/server-memory`).
*   **Backend Client Loop:**
    *   Initialize and manage connections to these servers. Collect their available schemas via the standard protocol methods (`tools/list`).
    *   Map these tool definitions into standard OpenAI-compatible tool schemas (`type: "function"`).
*   **Runtime Execution Lifecycle:**
    *   When executing an OpenRouter chat call, attach the combined active MCP tools definitions array.
    *   If the returned OpenRouter stream issues a `tool_calls` request, intercept the stream, execute the corresponding tool function through the internal local/remote MCP server wrapper, capture the tool result, and instantly append the result message back to the conversation thread to resume the OpenRouter execution loop.

---

## 3. UI/UX Design System Specifications
*   **Aesthetic Theme:** Modern, clean, dark-mode-first interfaces (slate/zinc colors) inspired by high-end development environments.
*   **Scannability & Layout:**
    *   The message loop must handle crisp Markdown presentation, supporting bold headers, bullet lists, blockquotes, and scannable data layouts.
    *   Code blocks inside assistant replies must feature clear visual syntax highlighting, a practical "Copy Code" button, and horizontal overflow handling.
*   **Interactive Controls:** Use responsive visual states (hover, focus, disabled buttons while loading) with clean loading skeletons during text streaming and tool execution cycles.

---

## 4. Architectural Step-by-Step Implementation Roadmap

Follow these engineering steps carefully during code generation:

### Step 1: Client Shell & Shell Mockups
*   Scaffold the React/Next.js shell layout. Design the structural responsive dual-column grid (Sidebar and Canvas area). Create mock UI states showing message cards, markdown render containers, and config dashboards.

### Step 2: Global Configuration & Persistent State
*   Build the Zustand or React Context data layers to manage history arrays, state hydration, active system prompts, API keys, and selected active model slugs.

### Step 3: Network Operations (OpenRouter Integration)
*   Integrate model fetching routing and construct a server-side Next.js route handler proxying requests to `https://openrouter.ai/api/v1/chat/completions`.
*   Implement full Server-Sent Events (SSE) streaming resolution to read and chunk incoming token streams into the UI context in real time. Handle image extraction patterns for image generation models.

### Step 4: Editing Canvas Integration & Forking
*   Implement the history slicing algorithm to manipulate message arrays on message edits, rewinding thread histories correctly before triggering new completions.

### Step 5: Native MCP Bridge Layer
*   Develop the backend MCP server process manager. Ensure it safely handles running local `stdio` subprocesses securely and establishes standard SSE listeners for remote URLs. Implement tool-call parsing loops to chain responses seamlessly before finishing client streams.

---

## 5. Explicit Constraints & Guardrails
*   **No Placeholders:** Write clean, end-to-end, functional code blocks. Avoid trailing comments like `// TODO: implement later`. Create actual operational logic.
*   **CORS Abstraction:** Ensure any outgoing fetch requests going towards the OpenRouter endpoints pass safely through the internal app route handlers to insulate frontend components from strict cross-origin network policies.
*   **Token Safety:** Sanity check payload formations to ensure file attachments don't break string parsing routines before passing downstream JSON objects to the OpenRouter API.

---

## 6. Dockerization & Containerized Deployment Specification

Provide a seamless, production-ready containerization setup allowing the entire ecosystem (UI frontend, proxy backend, and local MCP nodes) to be built and run using standard Docker commands.
