# 🤖 vector-cli 命令参考

> 📂 [`daemon/src/main/kotlin/org/matrix/vector/daemon/Cli.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/Cli.kt)
> 🧰 脚本化、结构化输出的设备侧管理 CLI

## 概述

`vector-cli` 是 Vector daemon 提供的命令行管理工具。它以 root 身份在设备本地运行，通过 Unix 域 socket 与 daemon 通信，原生支持 `--json` 结构化输出，因此是 AI Agent、自动化脚本、CI 流水线对接 Vector 的**首选入口**。

```mermaid
graph LR
    A["调用方<br/>adb shell / 本地脚本 / MCP Server"]:::caller
    C["vector-cli<br/>picocli 客户端"]:::cli
    S["CliSocketServer<br/>LocalSocket 服务端"]:::daemon
    H["CliHandler<br/>命令执行"]:::daemon
    D["Daemon 内存空间<br/>ConfigCache / ModuleDatabase"]:::daemon

    A -->|"adb shell vector-cli --json status"| C
    C -->|"UUID token + CliRequest JSON"| S
    S --> H
    H --> D
    D -->|"CliResponse JSON"| H
    H -->|"原路返回"| C
    C -->|"stdout JSON / 表格"| A

    classDef caller fill:#143a4a,stroke:#4fb3d8,color:#cfeefb
    classDef cli fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef daemon fill:#1a2030,stroke:#6b7689,color:#cdd6e3
```

## 运行方式

```bash
# 经 adb 在设备上运行（AI Agent / PC 侧桥接的唯一推荐路径）
adb shell vector-cli status

# 结构化 JSON 输出（自动化与 Agent 对接必须加）
adb shell vector-cli --json modules ls

# 查看帮助
adb shell vector-cli --help
adb shell vector-cli modules --help
```

::: warning 必须以 root 运行
`vector-cli` 在 `main()` 内校验 `Process.myUid() == 0`，非 root 直接退出码 1。经 `adb shell` 调用时，shell 用户具备 root（Magisk/KernelSU 授权），可直接运行。
:::

## 安全模型

| 维度 | 说明 |
| :--- | :--- |
| 传输通道 | Unix 域 LocalSocket，socket 文件路径由 `FileSystem.setupCli()` 在 daemon 数据目录下创建（`.cli_sock`） |
| 认证 | 客户端连接时先发送 128-bit token（`CLI_TOKEN_MSB` + `CLI_TOKEN_LSB`，编译期随机 UUID 写入 daemon BuildConfig），token 不匹配立即断开 |
| Token 来源 | `daemon/build.gradle.kts` 在构建时 `UUID.randomUUID()` 生成，注入 daemon 与 CLI 同一份 APK，**外部进程无法读取** |
| 后果 | PC 侧 / 云端进程**不能**直接连 socket，因为没有 token；唯一可行路径是 `adb shell vector-cli`，因为 CLI 二进制自带 token |

::: danger PC 侧不要直连 socket
`CLI_TOKEN` 不在任何可外部读取的配置文件中。AI Agent / MCP Server 必须通过 `adb shell vector-cli --json ...` 间接调用，禁止尝试从设备读取 token 直连 socket。
:::

## JSON 输出契约

加 `--json` 时，stdout 输出单个 `CliResponse` 对象：

```json
{
  "success": true,
  "data": null,
  "error": null,
  "isFdAttached": false
}
```

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `success` | boolean | 命令是否成功 |
| `data` | any \| null | 成功时的返回数据，结构随命令变化（见各命令页） |
| `error` | string \| null | 失败时的错误消息 |
| `isFdAttached` | boolean | 是否附带文件描述符（仅 `log stream` 为 true，Agent 一般不消费） |

## 命令清单

| 命令 | 说明 | 文档 |
| :--- | :--- | :--- |
| `status` | 查看框架与系统健康状态 | [status](./status) |
| `modules` | 管理模块（ls/enable/disable） | [modules](./modules) |
| `scope` | 管理模块作用域（ls/add/set/rm） | [scope](./scope) |
| `config` | 读写 daemon 配置（get/set） | [config](./config) |
| `db` | 数据库维护（backup/restore/reset） | [database](./database) |
| `log` | 日志查看与清理（cat/tail/clear） | [log](./log) |

## 相关链接

- [AI Agent 对接指南](../../guide/ai-agent-integration) — 用 MCP Server 把 CLI 接入 Claude
- [IPC 与 CLI 架构](../../architecture/ipc) — socket 通信细节
- [daemon · ipc 包](../classes/daemon-ipc) — CliHandler 源码级说明
