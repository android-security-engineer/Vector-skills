// 端到端协议层 smoke 测试：用 SDK InMemoryTransport 起 client/server 对，
// 验证 ListTools 返回全部工具、CallTool 能正确路由并返回结果。
// 不依赖真机或 adb——server 侧 runner 注入 mock。

import { describe, test, expect, beforeAll } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { registerVectorTools, setRunner } from "../src/tools.js";
import type { CommandRunner } from "../src/vector-cli.js";

function makeMockRunner(map: Record<string, string>): CommandRunner {
  return {
    async run(args: string[]) {
      const key = args.join(" ");
      const out = map[key];
      if (out === undefined) throw new Error(`mock: 未预设命令 "${key}"`);
      return out;
    },
  };
}

describe("MCP 协议层 e2e", () => {
  let client: Client;

  beforeAll(async () => {
    // 注入 mock runner：status / modules ls 返回固定值；log cat 返回原文
    setRunner(
      makeMockRunner({
        status: JSON.stringify({
          success: true,
          data: { "Framework Version": "1.0.0", "Enabled Modules": 2 },
          error: null,
          isFdAttached: false,
        }),
        "modules ls": JSON.stringify({
          success: true,
          data: [{ PACKAGE: "com.example.mod1", UID: 10001, STATUS: "enabled" }],
          error: null,
          isFdAttached: false,
        }),
        "log cat": "line1: started\nline2: done\n",
      })
    );

    // 建 client/server 共享的 in-memory transport 对
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    const server = new Server(
      { name: "vector-mcp-server-test", version: "0.2.0" },
      { capabilities: { tools: {} } }
    );
    registerVectorTools(server);
    await server.connect(serverTransport);

    client = new Client(
      { name: "test-client", version: "0.0.0" },
      { capabilities: {} }
    );
    await client.connect(clientTransport);
  });

  test("ListTools 返回 8 个工具且含预期名称", async () => {
    const result = await client.listTools();
    const names = result.tools.map((t) => t.name);
    expect(names).toContain("vector_status");
    expect(names).toContain("vector_modules_list");
    expect(names).toContain("vector_log_cat");
    expect(names.length).toBe(8);
  });

  test("CallTool vector_status 返回框架状态", async () => {
    const result = await client.callTool({
      name: "vector_status",
      arguments: {},
    });
    expect(result.isError).toBeFalsy();
    const text = (result.content as Array<{ type: string; text: string }>)[0].text;
    const parsed = JSON.parse(text);
    expect(parsed["Framework Version"]).toBe("1.0.0");
    expect(parsed["Enabled Modules"]).toBe(2);
  });

  test("CallTool vector_log_cat 返回按行切分的日志", async () => {
    const result = await client.callTool({
      name: "vector_log_cat",
      arguments: {},
    });
    expect(result.isError).toBeFalsy();
    const text = (result.content as Array<{ type: string; text: string }>)[0].text;
    const parsed = JSON.parse(text);
    expect(parsed.lines).toEqual(["line1: started", "line2: done"]);
  });

  test("CallTool 未知工具返回错误", async () => {
    // 未知工具会让 server 抛错，SDK 转成 McpError，callTool reject。
    await expect(
      client.callTool({ name: "vector_nonexistent", arguments: {} })
    ).rejects.toThrow();
  });
});
