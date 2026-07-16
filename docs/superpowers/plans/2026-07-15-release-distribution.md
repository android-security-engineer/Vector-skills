# Vector 产物分发体系（GitHub Release 预构建）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development`
> Steps use checkbox (`- [ ]`) syntax.

**Goal:** 为 AI Agent 与框架用户提供预构建产物分发，免去每次源码编译：① 把 Android 框架 zip 发布到 GitHub Release（core.yml 已构建但从未发布）；② 为 agent-bridge MCP Server 新增 CI 打包并发布 `npm pack` 产物；③ 文档给 Agent 提供"下载预构建包"与"源码编译"两种安装路径。

**Architecture:** 两条独立发布线。框架线：push tag `v*` → core.yml 现有构建产出 `zygisk/release/Vector-v*-Release.zip` → 追加 `softprops/action-gh-release` 步骤把 zip 发到对应 tag 的 Release 页。MCP 线：push tag `mcp-v*` 或手动 → 新 workflow `mcp-release.yml` 跑 `npm ci && npm run build && npm pack` 产出 `vector-mcp-server-<ver>.tgz` → 同样用 `action-gh-release` 发布。关键点：MCP 的 `.gitignore` 排除 `dist/`，故 package.json 必须补 `files: ["dist"]` 字段，否则 `npm pack` 产出的 tgz 不含编译产物。文档线：对接指南与 README 当前只写源码编译，补"下载 tgz / 下载 zip"路径，并新增 install-paths 总览页。

**Tech Stack:** GitHub Actions（`actions/upload-artifact@v6`、`softprops/action-gh-release@v2`、`actions/setup-node@v4`、`actions/checkout@v6`）, npm `pack`, TypeScript 5, VitePress

**Risks:**
- T1 改 core.yml，release 步骤语法错只在 push tag 时暴露 → 缓解：用标准 action v2，发布步用 `if: startsWith(github.ref, 'refs/tags/')` 限定，master/PR 不触发
- T2 `npm pack` 因 `.gitignore` 排除 dist 导致 tgz 缺产物 → 缓解：package.json 补 `files: ["dist", "README.md"]`，Step 2 用 `tar tzf` 断言含 `dist/index.js`
- T2 workflow 在 PR 触发无 tag 不能真发 release → 缓解：发布步 `if: startsWith(github.ref, 'refs/tags/')`，PR 时只跑 build+pack 验证
- T3 文档下载 URL 与实际 asset 名不一致 → 缓解：asset 命名规则在 T1/T2 固定，文档用 `Vector-v*-Release.zip` 与 `vector-mcp-server-<version>.tgz` 同款规则
- 本环境无 `gh` CLI，无法端到端验证 release → 缓解：本地验证 `npm pack` 产物，release 步骤靠 workflow 语法审查与 action 标准用法

---

### Task 1: 框架 zip 发布到 GitHub Release

**Depends on:** None
**Files:**
- Modify: `.github/workflows/core.yml`（在文件末尾 113 行 `path: build/symbols` 之后追加 Release 步骤）

- [ ] **Step 1: 修改 core.yml — 追加发布 zygisk zip 到 GitHub Release 步骤**
文件: `.github/workflows/core.yml`（在 113 行 `-          path: build/symbols` 之后追加）

```yaml
      - name: Publish zygisk release to GitHub Releases
        if: startsWith(github.ref, 'refs/tags/') && success()
        uses: softprops/action-gh-release@v2
        with:
          files: |
            zygisk/release/Vector-v*-Release.zip
            zygisk/release/Vector-v*-Debug.zip
          generate_release_notes: true
          fail_on_unmatched_files: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- [ ] **Step 2: 验证 core.yml YAML 语法**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/core.yml')); print('YAML OK')"`
Expected:
  - Exit code: 0
  - Output contains: "YAML OK"
  - Output does NOT contain: "ScannerError" 或 "MappingValueError"

- [ ] **Step 3: 验证新增步骤含预期字段**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && grep -E "softprops/action-gh-release|generate_release_notes|fail_on_unmatched_files|refs/tags/" .github/workflows/core.yml`
Expected:
  - Exit code: 0
  - Output contains: "softprops/action-gh-release@v2"
  - Output contains: "refs/tags/"

- [ ] **Step 4: 提交**
Run: `git add .github/workflows/core.yml && git commit -m "ci(core): 发布 zygisk zip 到 GitHub Release（tag 触发）"`

---

### Task 2: MCP Server 预构建包与发布 workflow

**Depends on:** None
**Files:**
- Modify: `agent-bridge/mcp-server/package.json`（补 `files` 字段与 `pack` 脚本）
- Create: `.github/workflows/mcp-release.yml`
- Create: `agent-bridge/mcp-server/scripts/pack.sh`

- [ ] **Step 1: 修改 package.json — 补 files 字段与 pack 脚本，确保 npm pack 含 dist**
文件: `agent-bridge/mcp-server/package.json`（全文替换）

```json
{
  "name": "vector-mcp-server",
  "version": "0.1.0",
  "description": "MCP server bridging AI agents to the Vector framework via vector-cli over adb",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "vector-mcp-server": "dist/index.js"
  },
  "files": [
    "dist",
    "README.md"
  ],
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run",
    "pack:local": "bash scripts/pack.sh"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "zod": "^3.23.0",
    "zod-to-json-schema": "^3.23.0"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "vitest": "^1.6.0",
    "@types/node": "^22.0.0"
  }
}
```

- [ ] **Step 2: 创建 pack.sh — CI 与本地共用的构建+打包脚本**
文件: `agent-bridge/mcp-server/scripts/pack.sh`

```bash
#!/usr/bin/env bash
# 构建 MCP Server 并打包成 npm tgz，供 GitHub Release 分发。
# 产物名形如 vector-mcp-server-0.1.0.tgz，放在当前目录。
# 用法：从 agent-bridge/mcp-server 目录运行 bash scripts/pack.sh
set -euo pipefail

# 1. 安装依赖（CI 已装则跳过本地 node_modules 检查）
if [ ! -d node_modules ]; then
  echo "==> installing dependencies"
  npm ci 2>/dev/null || npm install
fi

# 2. 编译
echo "==> building"
npm run build

# 3. 打包
echo "==> packing"
npm pack

# 4. 校验 tgz 含 dist/index.js（防 files 字段漏配）
TGZ=$(ls vector-mcp-server-*.tgz | head -1)
echo "==> verifying $TGZ contains dist/index.js"
if ! tar tzf "$TGZ" | grep -q "package/dist/index.js"; then
  echo "ERROR: tgz missing dist/index.js — check package.json files field" >&2
  exit 1
fi
echo "==> OK: $TGZ ready"
```

- [ ] **Step 3: 验证 pack.sh 能产出含 dist 的 tgz**
Run: `cd agent-bridge/mcp-server && chmod +x scripts/pack.sh && bash scripts/pack.sh 2>&1 | tail -8`
Expected:
  - Exit code: 0
  - Output contains: "OK"
  - Output does NOT contain: "ERROR" 或 "missing"
  - 当前目录存在 `vector-mcp-server-0.1.0.tgz`

- [ ] **Step 4: 创建 mcp-release.yml — 构建+打包+发布 MCP Server 到 Release**
文件: `.github/workflows/mcp-release.yml`

```yaml
name: MCP Release

on:
  workflow_dispatch:
  push:
    tags:
      - "mcp-v*"

jobs:
  build-and-release:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: agent-bridge/mcp-server

    steps:
      - name: Checkout
        uses: actions/checkout@v6

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: agent-bridge/mcp-server/package-lock.json

      - name: Install dependencies
        run: npm ci

      - name: Build
        run: npm run build

      - name: Test
        run: npm test

      - name: Pack
        run: bash scripts/pack.sh

      - name: Upload build artifact (for PR / non-tag runs)
        uses: actions/upload-artifact@v6
        with:
          name: vector-mcp-server-tgz
          path: agent-bridge/mcp-server/vector-mcp-server-*.tgz

      - name: Publish tgz to GitHub Release
        if: startsWith(github.ref, 'refs/tags/') && success()
        uses: softprops/action-gh-release@v2
        with:
          files: agent-bridge/mcp-server/vector-mcp-server-*.tgz
          generate_release_notes: true
          fail_on_unmatched_files: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- [ ] **Step 5: 验证 mcp-release.yml YAML 语法与触发条件**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && python3 -c "import yaml; d=yaml.safe_load(open('.github/workflows/mcp-release.yml')); print('YAML OK', 'mcp-v*' in str(d))"`
Expected:
  - Exit code: 0
  - Output contains: "YAML OK" 和 "True"

- [ ] **Step 6: 清理本地打包产物后提交**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && rm -f agent-bridge/mcp-server/vector-mcp-server-*.tgz && git add agent-bridge/mcp-server/package.json agent-bridge/mcp-server/scripts/pack.sh .github/workflows/mcp-release.yml && git commit -m "ci(agent-bridge): 新增 MCP Server 预构建打包与发布 workflow"`

---

### Task 3: 文档安装双路径

**Depends on:** Task 1, Task 2
**Files:**
- Create: `website/docs/guide/install-paths.md`
- Modify: `agent-bridge/README.md`（安装段补下载路径）
- Modify: `website/docs/guide/ai-agent-integration.md`（安装段补下载路径）

- [ ] **Step 1: 创建 install-paths.md — 安装路径总览，对比下载预构建包 vs 源码编译**
文件: `website/docs/guide/install-paths.md`

```markdown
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
```

- [ ] **Step 2: 修改 README — 安装段补"下载预构建包"路径**
文件: `agent-bridge/README.md`（替换 `## 安装与运行` 段落）

```markdown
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
```

- [ ] **Step 3: 修改对接指南 — 安装段补双路径**
文件: `website/docs/guide/ai-agent-integration.md`（替换 `## 安装 MCP Server` 段落）

```markdown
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
```

- [ ] **Step 4: 验证文档站构建无死链**
Run: `cd website && npm run build 2>&1 | tail -5`
Expected:
  - Exit code: 0
  - Output contains: "build complete"
  - Output does NOT contain: "dead link"

- [ ] **Step 5: 提交**
Run: `git add website/docs/guide/install-paths.md agent-bridge/README.md website/docs/guide/ai-agent-integration.md && git commit -m "docs: 新增安装路径总览，提供预构建包与源码编译双选择"`

---

### Task 4: 文档站导航集成

**Depends on:** Task 3
**Files:**
- Modify: `website/docs/.vitepress/config.ts`（guide 侧边栏追加 install-paths）

- [ ] **Step 1: 修改 config.ts — guide 侧边栏「入门」组追加安装路径入口**
文件: `website/docs/.vitepress/config.ts`（定位 `text: '入门'` 的 items 数组，在 `{ text: '安装', link: '/guide/install' }` 项之后追加一项）

```typescript
            { text: '安装', link: '/guide/install' },
            { text: '📦 安装路径选择', link: '/guide/install-paths' },
```

- [ ] **Step 2: 验证文档站构建无死链**
Run: `cd website && npm run build 2>&1 | tail -5`
Expected:
  - Exit code: 0
  - Output contains: "build complete"
  - Output does NOT contain: "dead link" 或 "doesn't exist"

- [ ] **Step 3: 提交**
Run: `git add website/docs/.vitepress/config.ts && git commit -m "docs(nav): 注册安装路径选择页到指南侧边栏"`
