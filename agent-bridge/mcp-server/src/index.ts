#!/usr/bin/env node
// MCP Server 入口：以 stdio 传输启动，注册 Vector CLI 工具。
// Agent（如 Claude Code / Claude Desktop）通过 stdio 与本进程通信。
// 支持环境变量配置 adb 路径与设备序列号（多设备场景）。

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerVectorTools, initRunner } from "./tools.js";
import { AdbCliRunner } from "./vector-cli.js";
import { loadConfig } from "./config.js";

async function main(): Promise<void> {
  // 先用环境变量配置初始化全局 runner，再注册工具。
  const config = loadConfig();
  initRunner(new AdbCliRunner(config.adbPath, config.serial, config.cliPath));

  const server = new Server(
    { name: "vector-mcp-server", version: "0.2.0" },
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
