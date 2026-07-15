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

## 安装与运行

### 方式一：下载预构建包（推荐）

从 [Releases](https://github.com/android-security-engineer/Vector-skills/releases) 下载 `vector-mcp-server-<version>.tgz`，全局安装：

```bash
npm install -g vector-mcp-server-0.1.0.tgz
vector-mcp-server   # 启动 stdio 传输，供 MCP 客户端拉起
```

npm 自动解析依赖，无需手动编译。

### 方式二：源码编译

```bash
cd mcp-server
npm install
npm run build      # 产出 dist/index.js
node dist/index.js # 以 stdio 传输启动
```

本地打包成 tgz（与 Release 同款）：`npm run pack:local`，产出 `vector-mcp-server-<version>.tgz`。

### 配置（环境变量）

| 变量 | 默认 | 说明 |
| :--- | :--- | :--- |
| `VECTOR_ADB_PATH` | `adb` | adb 二进制路径 |
| `VECTOR_DEVICE_SERIAL` | 空 | 设备序列号，多设备必填 |
| `VECTOR_CLI_PATH` | `vector-cli` | 设备端 CLI 路径 |

## 开发

```bash
cd mcp-server
npm install
npm run build
npm test            # 单元 + e2e，共 20 用例，不依赖真机
```

## 扩展点

- 新增工具：在 `tools.ts` 加一个 `ToolDef` 并放入 `ALL_TOOLS`。
- 暴露更多 CLI 能力：当前已暴露 status/modules/scope/config/log(cat+clear) 共 8 个工具；未暴露 `db backup/restore/reset`（破坏性，需 Agent 显式确认场景）。

## 相关文档

- [AI Agent 对接指南](../website/docs/guide/ai-agent-integration.md) — 面向 Agent 用户的接入说明
- [vector-cli 命令参考](../website/docs/reference/cli/) — 工具背后的 CLI
