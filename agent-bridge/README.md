# Vector Agent Bridge

把 Vector 框架的设备端 `vector-cli` 包装成 MCP（Model Context Protocol）工具，供 AI Agent 调用。

## 目录结构

```
agent-bridge/
└── mcp-server/          # MCP Server（Node.js / TypeScript）
    ├── src/
    │   ├── index.ts     # stdio 传输入口
    │   ├── vector-cli.ts# adb shell 调用 + JSON 解析封装
    │   └── tools.ts     # MCP 工具定义（与 CLI 子命令一一对应）
    └── test/            # vitest 单元测试
```

## 设计约束

1. **不直连 daemon socket**：`CLI_TOKEN` 是编译期随机 UUID，不在任何可外部读取的配置中。PC 侧唯一可行路径是 `adb shell vector-cli`，CLI 二进制自带 token。
2. **工具 = CLI 子命令**：每条 CLI 子命令包装成一个 MCP tool，参数用 zod 校验。
3. **可测试**：`CommandRunner` 接口可注入 mock，测试不依赖真机或 adb。

## 开发

```bash
cd mcp-server
npm install
npm run build
npm test
```

## 扩展点

- 多设备支持：给 `AdbCliRunner` 传 `serial`，工具 schema 增加 `device` 参数。
- 新增工具：在 `tools.ts` 加一个 `ToolDef` 并放入 `ALL_TOOLS`。
- 暴露更多 CLI 能力：当前仅暴露只读 + 常见管理操作，未暴露 `db backup/restore/reset` 与 `log cat/tail`（破坏性或流式，需 Agent 显式确认场景）。

## 相关文档

- [AI Agent 对接指南](../website/docs/guide/ai-agent-integration.md) — 面向 Agent 用户的接入说明
- [vector-cli 命令参考](../website/docs/reference/cli/) — 工具背后的 CLI
