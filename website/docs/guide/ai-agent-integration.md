# 🤖 AI Agent 对接指南

> 让 Claude 等 AI Agent 通过 MCP 工具操作 Vector 框架

## 为什么需要对接

Vector 的管理操作（启用模块、配作用域、查日志）传统上要点管理器 UI。但 AI Agent 运行在 PC / 云端，无法点 UI。Vector 已内置脚本化 CLI [`vector-cli`](../reference/cli/)（支持 `--json`），本指南说明如何用一个 MCP Server 把 CLI 接入 Agent。

## 架构

```mermaid
graph LR
    AG["AI Agent<br/>Claude Code / Desktop"]:::agent
    MCP["Vector MCP Server<br/>本机 Node 进程"]:::mcp
    ADB["adb"]:::bridge
    CLI["vector-cli<br/>设备 root"]:::cli
    D["Vector daemon"]:::daemon

    AG -->|"MCP stdio"| MCP
    MCP -->|"adb shell vector-cli --json"| ADB
    ADB --> CLI
    CLI -->|"LocalSocket + token"| D
    D -->|"JSON"| CLI
    CLI --> ADB
    ADB --> MCP
    MCP --> AG

    classDef agent fill:#143a4a,stroke:#4fb3d8,color:#cfeefb
    classDef mcp fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef bridge fill:#1a2030,stroke:#6b7689,color:#cdd6e3
    classDef cli fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef daemon fill:#1a2030,stroke:#6b7689,color:#cdd6e3
```

::: warning 安全边界
MCP Server 本机运行，通过 `adb` 操作已连接的设备。它**不**直连 daemon socket（无 CLI token）。所有操作经 `adb shell vector-cli` 完成，受设备 root 授权与 adb 信任关系约束。
:::

## 前置条件

| 条件 | 说明 |
| :--- | :--- |
| 设备已 root + Zygisk | Vector 框架已安装运行 |
| adb 已连接 | `adb devices` 能看到设备 |
| Node.js 22+ | MCP Server 运行环境 |
| vector-cli 可用 | 设备上 `adb shell vector-cli status` 能返回 |

## 安装 MCP Server

两种方式，详见 [安装路径选择](./install-paths)。

### 方式一：下载预构建包（推荐 Agent 使用）

```bash
# 从 https://github.com/android-security-engineer/Vector-skills/releases 下载 tgz
npm install -g vector-mcp-server-0.1.0.tgz
# 直接得到可执行命令，无需编译
```

### 方式二：源码编译

```bash
cd agent-bridge/mcp-server
npm install
npm run build
```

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

## 可用工具

| 工具 | 说明 |
| :--- | :--- |
| `vector_status` | 查询框架状态 |
| `vector_modules_list` | 列出模块 |
| `vector_modules_toggle` | 启用/禁用模块 |
| `vector_scope_list` | 列出模块作用域 |
| `vector_scope_modify` | 增删改作用域 |
| `vector_config` | 读写配置 |
| `vector_log_clear` | 清空日志 |
| `vector_log_cat` | 拉取日志原文（按行返回） |

完整参数 schema 见 [vector-cli 命令参考](../reference/cli/)，每条工具与一条 CLI 子命令一一对应。

## 典型对话

```
用户：帮我看看设备上现在启用了哪些 Xposed 模块。
Agent：[调用 vector_modules_list]
Agent：当前启用了 com.example.mod1，未启用 com.example.mod2。需要启用 mod2 吗？

用户：启用 mod2，并把它的作用域设为 com.target.app。
Agent：[调用 vector_modules_toggle action=enable packages=[com.example.mod2]]
Agent：[调用 vector_scope_modify action=set module_pkg=com.example.mod2 apps=[com.target.app/0]]
Agent：已完成。mod2 已启用，作用域已设为 com.target.app。

用户：拉一下最近的框架日志看看有没有报错。
Agent：[调用 vector_log_cat]
Agent：日志显示 dex2oat 一次降级，无致命错误。
```

## 局限与最佳实践

| 局限 | 建议 |
| :--- | :--- |
| 无法实时跟随日志 | 用 `adb logcat` 而非 MCP 工具；一次性拉取用 `vector_log_cat` |
| 破坏性操作（db reset） | Agent 调用前应先 `db backup`，并经用户确认 |
| 多设备 | 用 `VECTOR_DEVICE_SERIAL` 环境变量指定（已支持，见上） |
| 网络抓包 | MCP 不暴露 hook 能力，只暴露管理操作；写 Hook 模块仍需 IDE |

## 相关链接

- [vector-cli 命令参考](../reference/cli/) — 工具背后的 CLI
- [典型用例](./use-cases) — Vector 适合做什么
- [安全与责任](./safety) — 合法使用边界
