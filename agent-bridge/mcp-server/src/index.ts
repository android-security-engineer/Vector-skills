#!/usr/bin/env node
// MCP Server 入口：以 stdio 传输启动，注册 Vector CLI 工具。
// Agent（如 Claude Code / Claude Desktop）通过 stdio 与本进程通信。

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerVectorTools } from "./tools.js";

async function main(): Promise<void> {
  const server = new Server(
    { name: "vector-mcp-server", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );

  registerVectorTools(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  // 进程随 stdio 关闭而退出，无需显式 hold。
}

main().catch((err: unknown) => {
  console.error("Vector MCP Server failed to start:", err);
  process.exit(1);
});
