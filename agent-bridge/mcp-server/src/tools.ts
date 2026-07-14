// 把 vector-cli 子命令包装成 MCP tools 注册到 server。
// 每个 tool = 输入 schema（zod）+ handler（调用 runCli）。

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { runCli, AdbCliRunner, type CommandRunner } from "./vector-cli.js";

/** 全局执行器，可被测试替换。 */
let globalRunner: CommandRunner = new AdbCliRunner();

/** 供测试注入 mock 执行器。生产代码不调用。 */
export function setRunner(runner: CommandRunner): void {
  globalRunner = runner;
}

/** 供测试读取当前执行器。 */
export function getRunner(): CommandRunner {
  return globalRunner;
}

/**
 * 用给定执行器初始化全局 runner。生产入口（index.ts）调用一次；
 * 必须在 registerVectorTools 之前调用，确保工具拿到的 runner 已配置好。
 */
export function initRunner(runner: CommandRunner): void {
  globalRunner = runner;
}

/** 工具定义：name + 描述 + 输入 schema + 执行函数。 */
interface ToolDef {
  name: string;
  description: string;
  schema: z.ZodType<Record<string, unknown>>;
  // 接收已解析的参数，返回要塞进 tool result 的数据。
  run: (args: Record<string, unknown>) => Promise<unknown>;
}

const StatusTool: ToolDef = {
  name: "vector_status",
  description: "查询 Vector 框架状态：版本、已启用模块数、状态通知开关。无参数，只读。",
  schema: z.object({}).strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async () => (await runCli(globalRunner, ["status"])).data,
};

const ModulesListTool: ToolDef = {
  name: "vector_modules_list",
  description: "列出设备上已安装的 Xposed 模块。可选 only_enabled / only_disabled 过滤。",
  schema: z
    .object({
      only_enabled: z.boolean().optional().describe("只显示已启用模块"),
      only_disabled: z.boolean().optional().describe("只显示已禁用模块"),
    })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) => {
    const cliArgs = ["modules", "ls"];
    if (args.only_enabled) cliArgs.push("--enabled");
    if (args.only_disabled) cliArgs.push("--disabled");
    return (await runCli(globalRunner, cliArgs)).data;
  },
};

const ModulesToggleTool: ToolDef = {
  name: "vector_modules_toggle",
  description: "批量启用或禁用 Xposed 模块。action=enable|disable，packages 为模块包名列表。",
  schema: z
    .object({
      action: z.enum(["enable", "disable"]),
      packages: z.array(z.string()).min(1),
    })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) => {
    const cliArgs = ["modules", args.action as string, ...(args.packages as string[])];
    return (await runCli(globalRunner, cliArgs)).data;
  },
};

const ScopeListTool: ToolDef = {
  name: "vector_scope_list",
  description: "列出某模块的注入作用域（目标应用清单）。module_pkg 为模块包名。",
  schema: z
    .object({ module_pkg: z.string() })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) =>
    (await runCli(globalRunner, ["scope", "ls", args.module_pkg as string])).data,
};

const ScopeModifyTool: ToolDef = {
  name: "vector_scope_modify",
  description:
    "修改模块作用域。action=add(追加)|set(覆盖)|rm(移除)，module_pkg 为模块包名，apps 形如 com.target.app 或 com.target.app/0（带用户ID）。",
  schema: z
    .object({
      action: z.enum(["add", "set", "rm"]),
      module_pkg: z.string(),
      apps: z.array(z.string()).min(1),
    })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) => {
    const cliArgs = [
      "scope",
      args.action as string,
      args.module_pkg as string,
      ...(args.apps as string[]),
    ];
    return (await runCli(globalRunner, cliArgs)).data;
  },
};

const ConfigTool: ToolDef = {
  name: "vector_config",
  description:
    "读写 daemon 配置。action=get|set，key=status-notification|verbose-log，set 时 value 必填 true/false。",
  schema: z
    .object({
      action: z.enum(["get", "set"]),
      key: z.enum(["status-notification", "verbose-log"]),
      value: z.boolean().optional(),
    })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) => {
    const cliArgs = ["config", args.action as string, args.key as string];
    if (args.action === "set") {
      if (args.value === undefined) throw new Error("set 操作必须提供 value");
      cliArgs.push((args.value as boolean) ? "true" : "false");
    }
    return (await runCli(globalRunner, cliArgs)).data;
  },
};

const LogClearTool: ToolDef = {
  name: "vector_log_clear",
  description: "清空 Vector 框架日志缓冲。verbose=true 时清空 verbose 日志而非模块日志。",
  schema: z
    .object({ verbose: z.boolean().optional() })
    .strict() as unknown as z.ZodType<Record<string, unknown>>,
  run: async (args) => {
    const cliArgs = ["log", "clear"];
    if (args.verbose) cliArgs.push("--verbose");
    return (await runCli(globalRunner, cliArgs)).data;
  },
};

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
    // 返回结构化对象，便于 Agent 判断是否为空并按行分析。
    return {
      lines: stdout.trim().split("\n").filter((l) => l.length > 0),
      raw: stdout,
    };
  },
};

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

/** 注册工具到 MCP server：响应 ListTools 与 CallTool。 */
export function registerVectorTools(server: Server): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: ALL_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: zodToJsonSchema(t.schema, { target: "openApi3" }) as Record<
        string,
        unknown
      >,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const tool = ALL_TOOLS.find((t) => t.name === toolName);
    if (!tool) {
      throw new Error(`未知工具: ${toolName}`);
    }
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    try {
      const parsed = tool.schema.parse(args) as Record<string, unknown>;
      const result = await tool.run(parsed);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return {
        content: [{ type: "text", text: `错误: ${msg}` }],
        isError: true,
      };
    }
  });
}
