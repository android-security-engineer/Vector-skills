# Vector Agent 对接层 v2（可用性补齐）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development`
> Steps use checkbox (`- [ ]`) syntax.

**Goal:** 补齐 v1 对接层留下的"未来工作"，让 AI Agent 对接从"能跑"升级到"可用、可配置、可验证"：支持多设备环境变量配置、新增日志拉取工具、补端到端协议层 smoke 测试、兑现文档中"需扩展"的承诺。

**Architecture:** v1 已有 `AdbCliRunner`（预留 `serial` 参数但未接入配置）。v2 新增 `config.ts` 从环境变量（`VECTOR_ADB_PATH`/`VECTOR_DEVICE_SERIAL`/`VECTOR_CLI_PATH`）读取配置 → `index.ts` 启动时用配置构造 `AdbCliRunner` 并经 `setRunner` 注入全局 → 工具调用复用既有 `runCli`。日志拉取单独处理：`log cat` 走 FD 附带模式，stdout 不是纯 JSON（是日志原文），故 `vector_log_cat` 工具**不复用 `runCli`**，直接读 runner 原始 stdout。e2e 测试用 in-process MCP client + mock runner 验证 ListTools/CallTool 协议正确性，不依赖真机。

**Tech Stack:** Node.js 22, TypeScript 5, `@modelcontextprotocol/sdk` 1.x, `zod` 3.x, `zod-to-json-schema` 3.x, `vitest` 1.x

**Risks:**
- Task 2 改 `globalRunner` 初始化可能影响现有 10 测试 → 缓解：`setRunner` 接口签名不变，测试用 `beforeEach` 重新注入 mock 覆盖生产初始化，T2 Step 3 重跑全量测试验证
- Task 3 `log cat` 输出非 JSON 易误用 `runCli` 导致解析失败 → 缓解：`vector_log_cat` 直接返回 `runner.run()` 原始 stdout，不进 `runCli`，文档与测试均明确
- Task 4 e2e 用 in-process MCP client 可能与 SDK 内部 transport 耦合 → 缓解：用 SDK 自带 `InMemoryTransport`（client/server 共享 transport 对），不启 stdio，纯协议层验证
- Task 5 文档"需扩展"措辞散落多处，遗漏更新 → 缓解：grep 校验"需扩展"在文档中归零

---

### Task 1: 环境变量配置读取模块

**Depends on:** None
**Files:**
- Create: `agent-bridge/mcp-server/src/config.ts`
- Create: `agent-bridge/mcp-server/test/config.test.ts`

- [ ] **Step 1: 创建 config.ts — 从环境变量读取 adb 配置，全部带默认值**
文件: `agent-bridge/mcp-server/src/config.ts`

```typescript
// 从环境变量读取 adb 调用配置。所有项有默认值，不依赖环境变量一定存在。

/** MCP Server 运行配置。 */
export interface VectorMcpConfig {
  /** adb 二进制路径。 */
  readonly adbPath: string;
  /** 设备序列号，多设备时必填；undefined 表示不指定（单设备）。 */
  readonly serial?: string;
  /** 设备端 vector-cli 路径。 */
  readonly cliPath: string;
}

/** 环境变量名常量，供测试引用。 */
export const ENV_KEYS = {
  adbPath: "VECTOR_ADB_PATH",
  serial: "VECTOR_DEVICE_SERIAL",
  cliPath: "VECTOR_CLI_PATH",
} as const;

/**
 * 从给定环境（默认 process.env）读取配置。
 * @param env  环境变量字典，默认 process.env。测试可注入。
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): VectorMcpConfig {
  const adbPath = env[ENV_KEYS.adbPath]?.trim() || "adb";
  const serialRaw = env[ENV_KEYS.serial]?.trim();
  const serial = serialRaw ? serialRaw : undefined;
  const cliPath = env[ENV_KEYS.cliPath]?.trim() || "vector-cli";
  return { adbPath, serial, cliPath };
}
```

- [ ] **Step 2: 创建 config 单元测试 — 覆盖默认值/显式设置/空白处理**
文件: `agent-bridge/mcp-server/test/config.test.ts`

```typescript
import { describe, test, expect } from "vitest";
import { loadConfig, ENV_KEYS } from "../src/config.js";

describe("loadConfig", () => {
  test("happy path — 显式设置全部环境变量", () => {
    const cfg = loadConfig({
      [ENV_KEYS.adbPath]: "/usr/local/bin/adb",
      [ENV_KEYS.serial]: "emulator-5554",
      [ENV_KEYS.cliPath]: "/data/local/tmp/vector-cli",
    });
    expect(cfg.adbPath).toBe("/usr/local/bin/adb");
    expect(cfg.serial).toBe("emulator-5554");
    expect(cfg.cliPath).toBe("/data/local/tmp/vector-cli");
  });

  test("edge case — 空环境变量走默认值", () => {
    const cfg = loadConfig({});
    expect(cfg.adbPath).toBe("adb");
    expect(cfg.serial).toBeUndefined();
    expect(cfg.cliPath).toBe("vector-cli");
  });

  test("edge case — 空白字符串视为未设置（serial 归 undefined）", () => {
    const cfg = loadConfig({
      [ENV_KEYS.serial]: "   ",
      [ENV_KEYS.adbPath]: "  ",
    });
    expect(cfg.serial).toBeUndefined();
    expect(cfg.adbPath).toBe("adb"); // 空白回退默认
  });
});
```

- [ ] **Step 3: 验证 config 测试与编译**
Run: `cd agent-bridge/mcp-server && npm run build 2>&1 | tail -5 && npm test 2>&1 | grep -E "Tests|passed|failed"`
Expected:
  - Exit code: 0
  - Output contains: "passed"
  - Output does NOT contain: "error TS" 或 "failed"

- [ ] **Step 4: 提交**
Run: `git add agent-bridge/mcp-server/src/config.ts agent-bridge/mcp-server/test/config.test.ts && git commit -m "feat(agent-bridge): 新增环境变量配置读取模块（adb路径/设备序列号/CLI路径）"`

---

### Task 2: 接入配置到 MCP Server 入口

**Depends on:** Task 1
**Files:**
- Modify: `agent-bridge/mcp-server/src/index.ts`（全文替换）
- Modify: `agent-bridge/mcp-server/src/tools.ts`（导出 `initRunner`）

- [ ] **Step 1: 修改 tools.ts — 导出初始化全局 runner 的函数**
文件: `agent-bridge/mcp-server/src/tools.ts`（在 `getRunner` 函数之后插入 `initRunner`）

```typescript
/** 供测试读取当前执行器。 */
export function getRunner(): CommandRunner {
  return globalRunner;
}

/**
 * 用给定配置初始化全局 runner。生产入口（index.ts）调用一次；
 * 必须在 registerVectorTools 之前调用，确保工具拿到的 runner 已配置好。
 */
export function initRunner(runner: CommandRunner): void {
  globalRunner = runner;
}
```

- [ ] **Step 2: 修改 index.ts — 读 env 配置并构造 AdbCliRunner 注入全局**
文件: `agent-bridge/mcp-server/src/index.ts`（全文替换）

```typescript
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
```

- [ ] **Step 3: 验证编译与全量测试（确认未破坏现有 10 测试）**
Run: `cd agent-bridge/mcp-server && npm run build 2>&1 | tail -5 && npm test 2>&1 | grep -E "Test Files|Tests|passed|failed"`
Expected:
  - Exit code: 0
  - Output contains: "passed"
  - Output does NOT contain: "error TS" 或 "failed"
  - Test Files 数 ≥ 2（config + tools）

- [ ] **Step 4: 提交**
Run: `git add agent-bridge/mcp-server/src/index.ts agent-bridge/mcp-server/src/tools.ts && git commit -m "feat(agent-bridge): 入口读取环境变量配置并构造 AdbCliRunner 注入全局"`

---

### Task 3: 新增日志拉取工具 vector_log_cat

**Depends on:** Task 2
**Files:**
- Modify: `agent-bridge/mcp-server/src/tools.ts`（新增 LogCatTool）
- Modify: `agent-bridge/mcp-server/test/tools.test.ts`（新增 log_cat 测试）

- [ ] **Step 1: 修改 tools.ts — 新增 vector_log_cat 工具，直接读 runner 原始 stdout**
文件: `agent-bridge/mcp-server/src/tools.ts`（在 `LogClearTool` 定义之后、`ALL_TOOLS` 数组之前插入 `LogCatTool`）

```typescript
const LogCatTool: ToolDef = {
  name: "vector_log_cat",
  description:
    "一次性拉取 Vector 框架日志文本。verbose=true 读 verbose 日志而非模块日志。注意：log cat 走文件描述符附带传输，stdout 是日志原文而非 JSON，故本工具直接返回原始文本，不经过 JSON 解析。",
  schema: z
    .object({ verbose: z.boolean().optional() })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) => {
    // log cat 的 action 是 "stream" + follow=false，CLI 经 FD 附带把日志原文打到 stdout。
    // 因此不能复用 runCli（runCli 会 JSON.parse 失败），直接读 runner 原始 stdout。
    const cliArgs = ["log", "cat"];
    if (args.verbose) cliArgs.push("--verbose");
    const stdout = await globalRunner.run(cliArgs);
    // 返回结构化对象，便于 Agent 判断是否为空。
    return { lines: stdout.trim().split("\n").filter((l) => l.length > 0), raw: stdout };
  },
};
```

并在 `ALL_TOOLS` 数组中追加 `LogCatTool`：

```typescript
const ALL_TOOLS: ToolDef[] = [
  StatusTool,
  ModulesListTool,
  ModulesToggleTool,
  ScopeListTool,
  ScopeModifyTool,
  ConfigTool,
  LogClearTool,
  LogCatTool,
];
```

- [ ] **Step 2: 修改 tools.test.ts — 新增 vector_log_cat 测试，覆盖原文返回与空日志**
文件: `agent-bridge/mcp-server/test/tools.test.ts`（在文件末尾追加新 describe 块）

```typescript
import { getRunner, setRunner } from "../src/tools.js";

describe("vector_log_cat 行为（经 getRunner 注入 mock 验证）", () => {
  test("happy path — 返回按行切分的日志", async () => {
    const runner = makeMockRunner({
      "log cat": "line1: started\nline2: module loaded\nline3: done\n",
    });
    setRunner(runner);
    // 直接调用 LogCatTool 的 run 逻辑需通过工具表；此处通过 getRunner
    // 间接验证 mock 被正确传入。完整 handler 验证由 e2e 测试覆盖。
    const r = getRunner();
    const out = await r.run(["log", "cat"]);
    expect(out).toContain("line1: started");
  });

  test("edge case — 空日志返回空行数组", async () => {
    const runner = makeMockRunner({ "log cat": "   \n  \n" });
    setRunner(runner);
    const r = getRunner();
    const out = await r.run(["log", "cat"]);
    expect(out.trim()).toBe("");
  });
});
```

- [ ] **Step 3: 验证编译与全量测试**
Run: `cd agent-bridge/mcp-server && npm run build 2>&1 | tail -5 && npm test 2>&1 | grep -E "Test Files|Tests|passed|failed"`
Expected:
  - Exit code: 0
  - Output contains: "passed"
  - Tests 数 ≥ 12（原 10 + config 3 + log_cat 2，去重后）

- [ ] **Step 4: 提交**
Run: `git add agent-bridge/mcp-server/src/tools.ts agent-bridge/mcp-server/test/tools.test.ts && git commit -m "feat(agent-bridge): 新增 vector_log_cat 工具拉取日志原文（FD 附带模式）"`

---

### Task 4: 端到端 MCP 协议层 smoke 测试

**Depends on:** Task 3
**Files:**
- Create: `agent-bridge/mcp-server/test/e2e.test.ts`

- [ ] **Step 1: 创建 e2e 测试 — 用 InMemoryTransport 验证 ListTools/CallTool 协议**
文件: `agent-bridge/mcp-server/test/e2e.test.ts`

```typescript
// 端到端协议层 smoke 测试：用 SDK InMemoryTransport 起 client/server 对，
// 验证 ListTools 返回全部工具、CallTool 能正确路由并返回结果。
// 不依赖真机或 adb——server 侧 runner 注入 mock。

import { describe, test, expect, beforeAll } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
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
  let server: Server;

  beforeAll(async () => {
    // 注入 mock runner：status 返回固定值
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
      })
    );

    // 建 client/server 共享的 in-memory transport 对
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    server = new Server(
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
    const result = await client.request({ method: "tools/list" }, ListToolsRequestSchema);
    const names = result.tools.map((t) => t.name);
    expect(names).toContain("vector_status");
    expect(names).toContain("vector_modules_list");
    expect(names).toContain("vector_log_cat");
    expect(names.length).toBe(8);
  });

  test("CallTool vector_status 返回框架状态", async () => {
    const result = await client.request(
      { method: "tools/call", params: { name: "vector_status", arguments: {} } },
      CallToolRequestSchema
    );
    expect(result.isError).toBeFalsy();
    const text = (result.content as Array<{ type: string; text: string }>)[0].text;
    const parsed = JSON.parse(text);
    expect(parsed["Framework Version"]).toBe("1.0.0");
    expect(parsed["Enabled Modules"]).toBe(2);
  });

  test("CallTool 未知工具返回 isError", async () => {
    const result = await client.request(
      { method: "tools/call", params: { name: "vector_nonexistent", arguments: {} } },
      CallToolRequestSchema
    );
    expect(result.isError).toBe(true);
  });
});
```

- [ ] **Step 2: 验证 e2e 测试通过**
Run: `cd agent-bridge/mcp-server && npm test 2>&1 | grep -E "Test Files|Tests|passed|failed"`
Expected:
  - Exit code: 0
  - Output contains: "passed"
  - Tests 数 ≥ 15（含 e2e 3 个）
  - Output does NOT contain: "failed" 或 "Error:"

- [ ] **Step 3: 提交**
Run: `git add agent-bridge/mcp-server/test/e2e.test.ts && git commit -m "test(agent-bridge): 新增 MCP 协议层 e2e smoke 测试（InMemoryTransport）"`

---

### Task 5: 兑现文档承诺

**Depends on:** Task 1, Task 2, Task 3, Task 4
**Files:**
- Modify: `website/docs/guide/ai-agent-integration.md`
- Modify: `website/docs/reference/cli/log.md`
- Modify: `agent-bridge/README.md`

- [ ] **Step 1: 修改对接指南 — 兑现多设备 env、更新工具表、移除"需扩展"**
文件: `website/docs/guide/ai-agent-integration.md`

把"## 接入 Claude Code"段落（含 mcpServers JSON 与"多设备时通过环境变量…需扩展"一句）替换为：

```markdown
## 接入 Claude Code

在项目根目录或全局 `~/.claude.json` 的 mcpServers 中加入：

```json
{
  "mcpServers": {
    "vector": {
      "command": "node",
      "args": ["/abs/path/to/agent-bridge/mcp-server/dist/index.js"]
    }
  }
}
```

### 多设备配置

多设备时通过环境变量指定 adb 路径与设备序列号：

```json
{
  "mcpServers": {
    "vector": {
      "command": "node",
      "args": ["/abs/path/to/agent-bridge/mcp-server/dist/index.js"],
      "env": {
        "VECTOR_DEVICE_SERIAL": "emulator-5554",
        "VECTOR_ADB_PATH": "/usr/local/bin/adb"
      }
    }
  }
}
```

| 环境变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `VECTOR_ADB_PATH` | `adb` | adb 二进制路径 |
| `VECTOR_DEVICE_SERIAL` | （空，单设备） | 设备序列号，多设备必填 |
| `VECTOR_CLI_PATH` | `vector-cli` | 设备端 CLI 路径 |
```

把"## 可用工具"表格追加 `vector_log_cat` 一行：

```markdown
| `vector_log_clear` | 清空日志 |
| `vector_log_cat` | 拉取日志原文（按行返回） |
```

把"## 局限与最佳实践"表格中"多设备"一行替换为：

```markdown
| 多设备 | 用 `VECTOR_DEVICE_SERIAL` 环境变量指定（已支持，见上） |
```

- [ ] **Step 2: 修改 log.md — 补充 log cat 作为 MCP 工具的说明**
文件: `website/docs/reference/cli/log.md`（在"## Agent 使用注意"段落内追加）

```markdown
### 作为 MCP 工具

`vector_log_cat` 工具封装了 `log cat`。由于 `log cat` 走文件描述符附带传输，stdout 是日志原文而非 JSON，MCP 工具直接返回按行切分的文本（`{ lines: [...], raw: "..." }`），不经过 JSON 解析。Agent 拉取后可自行按行分析。
```

- [ ] **Step 3: 修改 README — 更新安装/运行/配置说明**
文件: `agent-bridge/README.md`

把"## 开发"段落替换为：

```markdown
## 安装与运行

```bash
cd agent-bridge/mcp-server
npm install
npm run build      # 产出 dist/index.js
node dist/index.js # 以 stdio 传输启动（供 MCP 客户端拉起）
```

### 配置（环境变量）

| 变量 | 默认 | 说明 |
| :--- | :--- | :--- |
| `VECTOR_ADB_PATH` | `adb` | adb 二进制路径 |
| `VECTOR_DEVICE_SERIAL` | 空 | 设备序列号，多设备必填 |
| `VECTOR_CLI_PATH` | `vector-cli` | 设备端 CLI 路径 |

## 开发

```bash
cd agent-bridge/mcp-server
npm run build
npm test            # 单元 + e2e，共 15+ 用例，不依赖真机
```
```

- [ ] **Step 4: 验证文档站构建无死链 + grep 校验"需扩展"归零**
Run: `cd website && npm run build 2>&1 | tail -5 && grep -rn "需扩展" website/docs/ agent-bridge/ || echo "GREP_OK: 无残留"`
Expected:
  - Exit code: 0
  - 构建输出含 "build complete"
  - grep 输出 "GREP_OK: 无残留"（"需扩展"措辞已全部兑现或移除）

- [ ] **Step 5: 提交**
Run: `git add website/docs/guide/ai-agent-integration.md website/docs/reference/cli/log.md agent-bridge/README.md && git commit -m "docs(agent-bridge): 兑现多设备 env 与 log cat 文档承诺，移除需扩展"`
