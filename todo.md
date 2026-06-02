- [ ] The model doesn't see MCP server added. I confirm this server is working in another app. when i ask it, it says `I understand you want me to use a file system MCP (Model Context Protocol) tool to list your files. However, I currently don’t have access to any file system MCP tools in this environment to perform that action for you.`
  - [ ] i see this in terminal when activating an mcp server `[browser] [MCP] Failed to auto-connect file system: Local stdio MCP requires Node.js server. Use remote SSE endpoints for serverless deployment. (src/components/ChatCanvas.tsx:120:19)`
- [ ] There is no edit button for MCP server.
- [ ] When adding a new MCP server, there should be a test connection button to make sure the server is working.

- [ ] when we have "regenerate", it should only regenerate from there. right now, it copies the message again and then regenerate it, which means we have the same message twice in the conversation.
