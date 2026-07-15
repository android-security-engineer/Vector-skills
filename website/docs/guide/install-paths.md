# 📦 安装路径选择

> Vector 生态产物提供两种安装路径：下载预构建包（快）或源码编译（可控）。

## 产物总览

| 产物 | 用途 | 预构建包 | 源码编译 |
| :--- | :--- | :--- | :--- |
| Vector 框架 zip | 装到已 root 设备的 Magisk/KernelSU | GitHub Release `Vector-v*-Release.zip` | `./gradlew zipAll` |
| MCP Server | AI Agent 经 adb 操作 Vector | GitHub Release `vector-mcp-server-<version>.tgz` | `npm run build` |

## Vector 框架（设备端）

### 方式一：下载预构建包（推荐）

1. 前往 [Releases](https://github.com/android-security-engineer/Vector-skills/releases)。
2. 下载目标版本的 `Vector-v<version>-Release.zip`（Debug 版用于排障）。
3. 在 Magisk/KernelSU 中刷入该 zip。

### 方式二：源码编译

```bash
git clone --recursive https://github.com/android-security-engineer/Vector-skills.git
cd Vector-skills
./gradlew zipAll
# 产物在 zygisk/release/Vector-v*-Release.zip
```

构建环境要求见 [构建系统](../architecture/build)。

## MCP Server（AI Agent 端）

### 方式一：下载预构建 tgz（推荐 Agent 使用）

AI Agent 对接时，从 Release 下载 tgz 全局安装，免去源码编译：

```bash
# 从 Release 页下载最新 vector-mcp-server-<version>.tgz
npm install -g vector-mcp-server-0.1.0.tgz
vector-mcp-server   # 直接启动 stdio 传输
```

::: tip 适合 Agent
Agent 只需一次 `npm install -g <tgz>` 即可获得可执行命令 `vector-mcp-server`，npm 自动解析依赖，无需手动 `npm install && npm run build`。
:::

### 方式二：源码编译

```bash
cd agent-bridge/mcp-server
npm install
npm run build
node dist/index.js
```

详见 [AI Agent 对接指南](./ai-agent-integration)。

## 如何选择

| 场景 | 推荐 |
| :--- | :--- |
| Agent 自动化对接 | 预构建 tgz |
| 普通用户装框架 | 预构建 zip |
| 二次开发 / 调试 | 源码编译 |
| 修改 MCP 工具后验证 | 源码编译 |

## 相关链接

- [AI Agent 对接指南](./ai-agent-integration) — MCP Server 接入 Claude
- [vector-cli 命令参考](../reference/cli/) — CLI 能力清单
- [构建系统](../architecture/build) — 源码构建环境
