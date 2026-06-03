# Aperture

A dark-mode-first, multimodal chat client for [OpenRouter](https://openrouter.ai), [OpenAI](https://platform.openai.com), and [Anthropic](https://console.anthropic.com) APIs with Model Context Protocol (MCP) support. A single-user, self-hosted web application that gives you a polished interface to hundreds of AI models for text or image generation.

## Features

### Core Chat
- **Streaming responses** — real-time token-by-token SSE streaming with typing indicator
- **Message editing & forking** — edit any message; subsequent messages are truncated and the conversation rewinds from that point
- **Regenerate & resend** — retry the last assistant response or resend from any message
- **Stop generation** — abort in-progress streaming without losing partial content
- **Delete individual messages** — remove any message from the history
- **Copy to clipboard** — one-click copy for any message content
- **Auto-naming** — after the first exchange, a configurable naming model generates a concise session title

### Model Selection
- **Multi-provider** — supports OpenRouter, OpenAI, and Anthropic models with per-provider API keys
- **Dynamic model catalog** — fetches all available models from configured providers on launch
- **Provider badges** — color-coded labels (OR / OpenAI / Claude) in model dropdowns
- **Searchable combobox** — filter by model name or ID
- **Per-session model** — each chat can use a different model independently
- **Manual refresh** — refresh the model list without reloading the page

### Multimodal Input
- **Image upload** — attach images (JPEG, PNG, WebP, etc.) sent as base64
- **File upload** — attach text/code files; contents are appended to the prompt with delimiters
- **PDF parsing** — server-side text extraction via pdf.js, page-by-page

### Multimodal Output
- **Image generation** — auto-detects image-capable models (Stable Diffusion, Flux, DALL-E, Midjourney, Ideogram, etc.)
- **Inline image display** — generated images render inline, clickable to view full-size
- **Streaming fallback** — automatically retries with non-streaming when streaming produces no content

### System Prompts
- **Create, edit, delete** — named system prompts with custom content
- **Per-chat assignment** — assign a system prompt to any chat session
- **Global default** — set a default system prompt for new chats

### MCP (Model Context Protocol) Integration
- **Local servers** — spawn stdio-based MCP processes (e.g., `npx -y @modelcontextprotocol/server-memory`)
- **Remote servers** — connect to HTTP/SSE MCP endpoints
- **Enable/disable** — toggle servers independently
- **Connection testing** — one-click test with success/failure feedback
- **Tool execution loop** — intercepts `tool_calls`, executes via MCP bridge, and continues the conversation (up to 10 rounds)

### Token & Cost Tracking
- **Per-message tokens** — prompt/completion/total token counts per assistant message
- **Session-level aggregation** — total tokens and estimated cost in the chat header
- **Cost calculation** — computed from OpenRouter model pricing data
- **Human-readable formatting** — locale-formatted token counts and adaptive USD cost display

### User Experience
- **Dark-mode-first** — slate/zinc palette throughout
- **Collapsible sidebar** — toggle between full-width and icon-only collapsed states
- **Drag-to-resize sidebar** — adjustable width from 200px to 480px
- **Tab navigation** — Chats and Settings tabs in the sidebar
- **Syntax highlighting** — code blocks highlighted via highlight.js (github-dark theme)
- **GitHub Flavored Markdown** — tables, task lists, strikethrough, and raw HTML support

### Persistence
- **JSON file storage** — all data saved to a single JSON file on disk
- **Custom path support** — configure the data file location via UI or environment variables
- **Pointer file** — the bootstrap file can point to a data file elsewhere without moving it
- **State sync** — debounced saves (2s) with immediate flush on page unload

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org) 22 or later
- An API key from at least one of:
  - [OpenRouter](https://openrouter.ai/keys) (default)
  - [OpenAI](https://platform.openai.com/api-keys)
  - [Anthropic](https://console.anthropic.com)

### Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and enter your OpenRouter API key in Settings.

### Production Build

```bash
npm run build
npm start
```

### Docker

```bash
# Build and start
docker compose up -d

# Stop
docker compose down
```

The container exposes port 3000. Mount a volume for persistent data:

```yaml
services:
  aperture:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
    environment:
      - NODE_ENV=production
      - APERTURE_DATA_DIR=/app/data
```

## Portable / Offline Deployment

Aperture stores all configuration and chat history in a single JSON file, making it fully portable.

### Option 1: Environment Variables

Set the data file location before starting:

```bash
# Custom file path
APERTURE_DATA_FILE=/path/to/my-data.json npm start

# Custom directory (file will be named aperture-data.json)
APERTURE_DATA_DIR=/path/to/dir npm start
```

### Option 2: UI Configuration

In the Settings panel, use the **Data File** section to change the storage path at runtime. The bootstrap file is updated with a pointer to the new location; no data is lost.

### Option 3: Self-Contained Directory

For a fully portable setup, place the `aperture-data.json` alongside the application and set `APERTURE_DATA_DIR` to the current directory:

```bash
APERTURE_DATA_DIR=. npm start
```

### Docker Data Persistence

Mount a volume for the data file:

```bash
docker compose up -d
# Data is written inside the container by default. Mount a volume to persist:
docker run -v $(pwd)/data:/app/data -e APERTURE_DATA_DIR=/app/data -p 3000:3000 aperture
```

## Todo / Known Limitations

- [ ] **MCP tool execution for OpenAI & Anthropic** — MCP tool calls are currently only supported through OpenRouter. OpenAI and Anthropic use different tool call formats that need adapter logic.
- [ ] **Image generation for OpenAI & Anthropic** — image generation modalities are only implemented for OpenRouter. OpenAI (DALL-E) and Anthropic (no native image gen) need provider-specific handling.

## Configuration

| Environment Variable | Description | Default |
|---|---|---|
| `APERTURE_DATA_FILE` | Full path to the JSON data file | `./aperture-data.json` |
| `APERTURE_DATA_DIR` | Directory for the data file | `cwd()` |

All other settings (API key, system prompts, MCP servers, model selection) are configured through the web UI and persisted to the data file.

## Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── chat/route.ts       POST proxy to OpenRouter /chat/completions (SSE)
│   │   ├── data/route.ts       GET/PUT for data file read/write
│   │   ├── mcp/route.ts        POST MCP lifecycle (connect, listTools, execute, disconnect)
│   │   ├── models/route.ts     GET proxy to OpenRouter /models
│   │   └── parse-pdf/route.ts  POST server-side PDF text extraction
│   ├── layout.tsx              Root layout (dark mode, fonts)
│   └── page.tsx                Main page (sidebar + chat canvas or settings)
├── components/
│   ├── ChatCanvas.tsx          Chat display + SSE streaming + MCP tool loop
│   ├── ChatInput.tsx           Text input + image/file/PDF upload
│   ├── Sidebar.tsx             Collapsible sidebar with resize
│   ├── SessionList.tsx         Chat session list (create/rename/delete)
│   ├── MessageCard.tsx         Individual message (edit/copy/regenerate/delete)
│   ├── MarkdownRenderer.tsx    Markdown rendering with syntax highlighting
│   ├── ModelSelector.tsx       Global model search/select
│   ├── NamingModelSelector.tsx Auto-naming model picker
│   ├── ApiKeyConfig.tsx        API key + system prompt management
│   ├── McpConfig.tsx           MCP server CRUD + connection testing
│   └── DataFileConfig.tsx      View/change data file path
  ├── lib/
│   ├── storage.ts              JSON file persistence layer
│   ├── sync.ts                 Client-side state sync with debounce
│   ├── types.ts                TypeScript interfaces
│   ├── utils.ts                Cost calculation, image extraction, base64 helpers
│   └── providers/
│       ├── openai-compatible.ts  Shared adapter for OpenRouter + OpenAI
│       ├── anthropic.ts          Anthropic Messages API adapter
│       └── registry.ts           Provider routing + model fetching
└── stores/
    ├── chat-store.ts           Zustand store for sessions + messages
    ├── config-store.ts         Zustand store for API key + system prompts + MCP
    └── model-store.ts          Zustand store for fetched models + selection
```

### Data Flow

1. All API calls are proxied through Next.js **Route Handlers** to avoid CORS and keep API keys server-side. Requests are routed to the correct provider based on the model's origin.
2. SSE streaming is intercepted server-side to extract `usage` and `tool_calls` metadata as typed JSON events.
3. Client-side state is managed by **Zustand** with localStorage persistence as a fallback initialization layer.
4. On every state change, a **debounced PUT** to `/api/data` saves the full state to disk.
5. MCP tool calls are intercepted in the client, executed through the `/api/mcp` bridge, and results are appended to the conversation for resubmission.

### Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| UI Library | React 19 |
| Styling | Tailwind CSS v4 |
| State | Zustand v5 |
| Icons | Lucide React |
| Markdown | react-markdown + remark-gfm + rehype-highlight |
| Syntax Highlighting | highlight.js (github-dark) |
| ID Generation | uuid v4 |
| PDF Parsing | pdfjs-dist v4 |
| Runtime | Node.js 22 |

## MCP Setup

### Local MCP Server

Add a local MCP server in Settings > MCP Servers:

| Field | Value |
|---|---|
| Name | Memory |
| Type | Local |
| Command | `npx -y @modelcontextprotocol/server-memory` |

### Remote MCP Server

Add a remote MCP server:

| Field | Value |
|---|---|
| Name | My Server |
| Type | Remote |
| URL | `https://example.com/mcp` |

Enable the server and click **Test Connection** to verify connectivity. Once connected, available tools are automatically discovered and used during chat when the model emits tool calls.
