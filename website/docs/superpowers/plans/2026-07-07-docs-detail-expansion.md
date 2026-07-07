# 文档站细节深化与文档数量扩充 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development`
> Steps use checkbox (`- [ ]`) syntax.

**Goal:** 在现有 242 篇基础上，扩充薄弱文档的技术细节讲解，并新增 12 篇 Markdown 填补主题缺口（changelog / 安全披露 / 贡献指南 / 竞品对比 / 配置文件格式 / 容错降级 / 多个高价值 cookbook 配方），使文档站从"覆盖完整"迈向"深度可学"。

**Architecture:** 调研 → 新增 `about/` 板块（changelog/security-policy/contributing）独立 sidebar → 在现有板块内新增主题页（guide/comparison、architecture/config-format、architecture/fault-tolerance）→ 新增高价值 cookbook 配方（hook-lambda、hook-content-provider、dynamic-dex-loading）→ 扩充 3 篇真单薄文档（cookbook/native-hook、guide/modules、cookbook/replace-layout）→ 全站交叉链接 + mermaid 图补齐 → `config.ts` 注册所有新页到导航/侧边栏 → VitePress 严格死链构建验证 → 分 Task 提交。数据流：调研结论 → 各 Task 独立产出文档 → 任务 7 统一交叉链接 → 任务 8 构建兜底验收。

**Tech Stack:** VitePress 1.6.4，vitepress-plugin-mermaid（命名导出 `{ MermaidPlugin }`），GitHub Pages（base `/Vector-skills/`），`ignoreDeadLinks: false` 严格模式，简体中文，源码链接锚定 `https://github.com/android-security-engineer/Vector-skills/blob/master/<path>`。

**Risks:**
- 新增页正文相对链接易写错目录深度（`about/` 与 `cookbook/` 都只深一级，跨到 `docs/` 根要用 `../`）→ 缓解：每个 Task 在代码块注释里写明相对路径规则，任务 8 构建兜底
- `config.ts` 侧边栏新增条目若 link 路径写错会触发死链 → 缓解：任务 1 先建骨架但不落 link，各内容 Task 落页后再回填 link，任务 8 构建
- 转化 `zygisk/changelog.md` 与 `README.md` 上游内容时措辞与许可证 → 缓解：仅转述技术事实，标注来源链接，不照搬营销措辞
- native 模块相关文档（cookbook/native-hook + developer/native）原本重叠 → 缓解：任务 6 只扩充不合并，分别定位为"配方"与"参考页"

---

### Task 1: 注册新页到导航与侧边栏 — 建立 about 板块骨架

**Depends on:** None
**Files:**
- Modify: `website/docs/.vitepress/config.ts:60-84`（nav 资源下拉）
- Modify: `website/docs/.vitepress/config.ts:552-566`（deployment sidebar 之后追加 about sidebar）

- [ ] **Step 1: 在 nav 资源下拉新增 about 入口**

文件: `website/docs/.vitepress/config.ts:74-83`（`text: '资源'` 的 items 数组）

在 `🚀 部署文档` 条目之后、`📖 关于本文档` 之前插入关于板块入口：

```typescript
// 替换 config.ts:74-83 的资源 items
      {
        text: '资源',
        items: [
          { text: '⬇️ 下载', link: 'https://github.com/android-security-engineer/Vector-skills/releases' },
          { text: '💻 源代码', link: repo },
          { text: '🚀 部署文档', link: '/deployment/' },
          { text: '📝 更新日志', link: '/about/changelog' },
          { text: '🔐 安全披露', link: '/about/security-policy' },
          { text: '🤝 贡献指南', link: '/about/contributing' },
          { text: '📖 关于本文档', link: '/about' },
          { text: '🧬 LSPlant 引擎', link: 'https://github.com/JingMatrix/LSPlant' }
        ]
      }
```

- [ ] **Step 2: 在 guide sidebar 新增竞品对比条目**

文件: `website/docs/.vitepress/config.ts:101-110`（guide「基础概念」items）

在「术语表」之后、「🎯 典型用例」之前插入对比页：

```typescript
// 替换 config.ts:101-110 的基础概念 items
        {
          text: '基础概念',
          collapsed: false,
          items: [
            { text: 'ART Hook 原理', link: '/guide/art-hook' },
            { text: '模块机制', link: '/guide/modules' },
            { text: '术语表', link: '/guide/glossary' },
            { text: '⚖️ 与竞品对比', link: '/guide/comparison' },
            { text: '🎯 典型用例', link: '/guide/use-cases' }
          ]
        },
```

- [ ] **Step 3: 在 architecture sidebar 新增 config-format 与 fault-tolerance 条目**

文件: `website/docs/.vitepress/config.ts:143-155`（architecture「深入机制」items）

在「🏥 寄生管理器深入」之后追加两条：

```typescript
// 替换 config.ts:143-155 的深入机制 items
        {
          text: '深入机制',
          collapsed: false,
          items: [
            { text: '安全与隐蔽性', link: '/architecture/security' },
            { text: 'SELinux 边界', link: '/architecture/selinux' },
            { text: '类名混淆', link: '/architecture/obfuscation' },
            { text: '进程生命周期', link: '/architecture/lifecycle' },
            { text: 'Daemon 并发模型', link: '/architecture/concurrency' },
            { text: '内存 ClassLoader', link: '/architecture/loader' },
            { text: '🏥 寄生管理器深入', link: '/architecture/manager-parasitic' },
            { text: '📋 清单文件格式', link: '/architecture/config-format' },
            { text: '🛡️ 容错与降级', link: '/architecture/fault-tolerance' }
          ]
        },
```

- [ ] **Step 4: 在 cookbook sidebar 新增三个配方条目**

文件: `website/docs/.vitepress/config.ts:199-230`（cookbook sidebar items）

在「✅ 发布前自检清单」之前追加三条新配方：

```typescript
// 在 config.ts:227 的 '✅ 发布前自检清单' 条目之前插入
            { text: '🌀 Hook Lambda 与 MethodHandle', link: '/cookbook/hook-lambda-methodhandle' },
            { text: '🗃️ Hook ContentProvider', link: '/cookbook/hook-content-provider' },
            { text: '📦 运行时动态加载 DEX', link: '/cookbook/dynamic-dex-loading' },
            { text: '✅ 发布前自检清单', link: '/cookbook/repo-publish-checklist' }
```

- [ ] **Step 5: 新增 about 板块 sidebar（独立分组）**

文件: `website/docs/.vitepress/config.ts:566`（deployment sidebar 闭合 `}` 之后、`}` 闭合 sidebar 对象之前）

```typescript
// 在 config.ts:566 的 deployment sidebar 块之后追加
      '/about/': [
        {
          text: '关于',
          collapsed: false,
          items: [
            { text: '关于本文档', link: '/about' },
            { text: '📝 更新日志', link: '/about/changelog' },
            { text: '🔐 安全披露政策', link: '/about/security-policy' },
            { text: '🤝 贡献指南', link: '/about/contributing' }
          ]
        }
      ]
```

> 注意：现有 `docs/about.md` 是单文件，新增的 `docs/about/changelog.md` 等在 `about/` 子目录。`/about` 仍指向单文件 `about.md`，`/about/xxx` 指向子目录文件，两者并存不冲突。

- [ ] **Step 6: 验证 config.ts 语法**

Run: `cd website && npx vitepress build docs --mode 2>&1 | head -20 || true`
Expected:
  - 不出现 `SyntaxError` 或 `Unexpected token`（此时新页文件尚未创建，会出现死链报错是正常的，只要 config.ts 本身解析通过）

> 本步只验证 config.ts 能被解析，死链报错留给任务 8 统一修复。

- [ ] **Step 7: 提交**

Run: `git add website/docs/.vitepress/config.ts && git commit -m "docs(nav): 注册 about 板块与新增主题页到导航/侧边栏"`

---

### Task 2: 创建更新日志页 — 转化 zygisk/changelog.md 为文档站版本

**Depends on:** Task 1
**Files:**
- Create: `website/docs/about/changelog.md`

- [ ] **Step 1: 创建 about/changelog.md — 整理 Vector 2.0 版本演进为可读更新日志**

```markdown
# 更新日志

> 本页整理 Vector 框架的版本演进，技术细节源自仓库 [`zygisk/changelog.md`](https://github.com/android-security-engineer/Vector-skills/blob/master/zygisk/changelog.md)，经文档站转述与结构化。

## Vector 2.0

Vector 2.0 是项目由 `LSPosed` 正式更名为 `Vector` 后的首个稳定版本。在内部重构仍在推进的同时发布 2.0，为依赖 legacy libxposed API 的生态提供一个稳定、功能完整的环境。

### 📚 libxposed API 100 与 101

随着 libxposed API 101 的发布，生态正迈向带有重大破坏性变更的新标准。由于 API 100 从未正式发布，**Vector 2.0 是 API 100 时代的最终实现**，构建自 API 101 跳变更前的那次提交。

```mermaid
timeline
    title libxposed API 演进与 Vector 定位
    API 100 草案 : 从未正式发布
    Vector 2.0 : 作为 API 100 时代的最终实现
    API 101 发布 : 引入重大破坏性变更
    后续路线 : 向 API 101 迁移（规划中）
```

### 🏗️ 架构与 API 更新

- **Vector 与 Zygisk 全面重构**：项目正式更名并模块化，采用完全重写的现代 Zygisk 架构。
- **API 100 终结化**：补全 libxposed API 100 的全部剩余特性，包括对静态初始化器、构造函数 Hook、集中式日志的完整支持。

### ⚙️ 核心引擎与系统增强

- 🔓 **绕过 Bionic `LD_PRELOAD` 限制**：通过 `memfd_create` 创建 tmpfs 支持的文件描述符加载 `dex2oat` hook 库，绕过 linker 命名空间检查，解决 Android 10 上的致命命名空间错误。
- 🛡️ **反射一致性重构**：完全重建 `invokeSpecialMethod` 后端，提升性能与健壮性，使其行为对齐标准 Java 反射。
- ⏱️ **Late Injection 独立启动**：原生支持由 NeoZygisk 触发的手动 late injection，无需依赖 Magisk 的 early-init 阶段，对 AOSP debug 构建尤为有用。

### 🔄 兼容性

- 支持 **Android 8.1 至 Android 17 Beta**。
- 同时支持 legacy 与现代 hook 标准，确保模块兼容性广度。

## 历史背景

Vector 源自 LSPosed 生态的演进分支。本文档站聚焦当前 `android-security-engineer/Vector-skills` 仓库的可构建状态，历史版本细节请参考 [GitHub Releases](https://github.com/android-security-engineer/Vector-skills/releases)。

## 后续路线

项目持续内部重构中，目标是向 libxposed API 101 迁移。具体计划见 [贡献指南 · 路线图](./contributing)（待补）与各架构文档。

---

- [← 关于本文档](./../about) · [🔐 安全披露](./security-policy) · [🤝 贡献指南](./contributing) →
```

- [ ] **Step 2: 验证 changelog 页可渲染**

Run: `cd website && npx vitepress build docs 2>&1 | grep -iE "changelog|dead" | head -10`
Expected:
  - 不出现 `about/changelog.md` 的 dead link 报错（页内链接 `./security-policy` `./contributing` 会暂时报死链，任务 3、4 创建后消除）

- [ ] **Step 3: 提交**

Run: `git add website/docs/about/changelog.md && git commit -m "docs(about): 新增更新日志页，转化 zygisk/changelog.md 为文档站版本"`

---

### Task 3: 创建安全披露政策页 — 填补 Hook 框架的披露流程缺口

**Depends on:** Task 1
**Files:**
- Create: `website/docs/about/security-policy.md`

- [ ] **Step 1: 创建 about/security-policy.md — 定义漏洞披露流程与响应时限**

```markdown
# 安全披露政策

> Vector 是面向现代 Android 的高性能 ART Hook 框架。本页定义**框架自身安全漏洞**的披露流程，区别于第三方模块的安全问题。

## 披露范围

| 范畴 | 是否受理 | 说明 |
|------|---------|------|
| Vector 框架自身代码漏洞 | ✅ 受理 | 注入链、IPC 协议、签名校验、SELinux 规则等框架实现缺陷 |
| 第三方模块的安全问题 | ❌ 不受理 | 联系对应模块作者；Vector 不审核模块行为 |
| 合法使用边界问题 | ❌ 不受理 | 见 [安全与责任](../guide/safety)，本文档不解答"能否用于 X" |
| Android 系统自身漏洞 | ❌ 不受理 | 报告 Google Android Security |

## 报告流程

1. **不要在公开 Issue 中提交安全漏洞**。
2. 通过 [GitHub Security Advisory](https://github.com/android-security-engineer/Vector-skills/security/advisories/new) 的 `Report a vulnerability` 提交，或发送至仓库维护者私邮。
3. 报告请包含：
   - 受影响版本与 Android 版本
   - 复现步骤（最小化）
   - 影响评估（可造成的最坏后果）
   - 建议修复方向（可选）

## 响应时限

| 阶段 | 目标时限 |
|------|---------|
| 确认收到 | 3 个工作日内 |
| 初步评估 | 7 个工作日内 |
| 修复发布 | 视严重度，critical 30 天内、high 60 天内 |

> Vector 为社区维护项目，无商业 SLA 承诺。上述时限为目标值。

## 披露协调

- 修复发布前不公开披露细节。
- 修复发布后，报告者若希望被致谢，将在 Release Notes 中标注（可选匿名）。
- 严重漏洞修复后，将视情况申请 CVE 编号。

## 框架自身的安全边界

Vector 的安全设计目标见 [架构 · 安全与隐蔽性](../architecture/security) 与 [SELinux 边界](../architecture/selinux)。框架并不声称提供沙箱隔离——**Hook 框架的本质是进程内代码注入，加载的模块享有宿主进程全部权限**。因此：

- 模块加载链的签名校验是**防误装**，不是**防恶意**——拥有 root 的攻击者无法被框架层阻挡。
- 管理器签名钉死机制见 [架构 · 安全与隐蔽性](../architecture/security)。

```mermaid
flowchart LR
    A[发现漏洞] --> B{是否框架自身?}
    B -- 是 --> C[GitHub Security Advisory]
    B -- 否 --> D[转至对应方]
    C --> E[维护者确认 3 工作日]
    E --> F[初步评估 7 工作日]
    F --> G[修复发布]
    G --> H[致谢 / CVE]
    D --> D1[第三方模块 → 模块作者]
    D --> D2[使用边界 → 安全与责任页]
    D --> D3[Android 漏洞 → Google]
```

---

- [← 更新日志](./changelog) · [🤝 贡献指南](./contributing) →
```

- [ ] **Step 2: 提交**

Run: `git add website/docs/about/security-policy.md && git commit -m "docs(about): 新增安全披露政策页，定义漏洞报告流程与响应时限"`

---

### Task 4: 创建贡献指南页 — 补全代码与文档贡献流程

**Depends on:** Task 1
**Files:**
- Create: `website/docs/about/contributing.md`

- [ ] **Step 1: 创建 about/contributing.md — 覆盖代码/文档/翻译三类贡献**

```markdown
# 贡献指南

> 欢迎为 Vector 贡献代码、文档与翻译。本页覆盖三类贡献的流程与约定。

## 代码贡献

### 环境准备

详见 [🛠️ 构建环境搭建](../developer/build-environment)。核心要求：

- JDK 17（Android Gradle Plugin 要求）
- Android SDK（compileSdk 见 `build.gradle.kts`）
- Git 子模块：`git submodule update --init --recursive`（`xposed/` 与 `services/` 是 libxposed API 子模块）

### 子模块对齐

`xposed/`（模块 API）与 `services/`（服务 API）是 git 子模块，指向 libxposed API 的特定 commit。

```mermaid
flowchart LR
    A[克隆仓库] --> B[git submodule update --init --recursive]
    B --> C{修改 API 子模块?}
    C -- 否 --> D[正常开发]
    C -- 是 --> E[先在 libxposed 上游提 PR]
    E --> F[合并后更新子模块指针]
    F --> D
```

> ⚠️ 不要直接修改 `xposed/` 或 `services/` 内的文件并提交——子模块指针漂移会导致 CI 构建失败。

### Commit 规范

采用 [Conventional Commits](https://www.conventionalcommits.org/)：

| 前缀 | 用途 | 示例 |
|------|------|------|
| `feat(scope)` | 新功能 | `feat(zygisk): 支持 late injection 独立启动` |
| `fix(scope)` | bug 修复 | `fix(daemon): 修复 ConfigCache 并发读写` |
| `refactor(scope)` | 重构（行为不变） | `refactor(xposed): 拆分 HookBridge` |
| `docs` | 文档 | `docs: 扩充 native 模块参考` |
| `ci` | CI 配置 | `ci: 验证 push 触发 deploy-docs` |

`scope` 优先使用 Gradle 模块名：`app` / `daemon` / `zygisk` / `native` / `xposed` / `services` / `dex2oat` / `hiddenapi` / `legacy` / `magisk-loader`。

### PR 流程

1. Fork 仓库，从 `master` 切特性分支。
2. 提交前确保 `./gradlew :app:assembleRelease`（或对应模块）构建通过。
3. PR 描述说明动机、改动范围、测试方式。
4. CI 必须全绿（见 [部署 · CI/CD](../deployment/ci-cd)）。

## 文档贡献

文档站位于 `website/docs/`，基于 VitePress。详见 [部署 · 本地预览](../deployment/local) 与 [关于本文档](./..) 的「如何贡献文档」一节。

### 风格约定

- **语言**：简体中文，代码/命令/标识符保持原样。
- **篇幅**：每篇 120–250 行为宜，过短则细节不足，过长则拆分。
- **图**：每篇至少 1 个 mermaid 图（流程/时序/类图），配色锚定站点强调色。
- **源码链接**：正文涉及源码处用可点击 GitHub blob 链接，格式 `https://github.com/android-security-engineer/Vector-skills/blob/master/<path>`。

### 相对链接规则（易错）

```text
docs/about/x.md      内部链接同级用 ./y        跨到 guide 用 ../guide/z
docs/cookbook/x.md   内部链接同级用 ./y        跨到 guide 用 ../guide/z
docs/reference/classes/sub/x.md  跨到 modules 用 ../../modules/y
```

### 构建验证

提交前在 `website/` 下运行 `npm run build`，**必须零死链**（`ignoreDeadLinks: false`）。

## 翻译贡献

项目使用 [Crowdin](https://crowdin.com/project/lsposed_jingmatrix) 管理翻译，覆盖 `app` 与 `daemon` 的 `strings.xml`。

```mermaid
flowchart LR
    A[登录 Crowdin] --> B[选择语言]
    B --> C[在线翻译条目]
    C --> D[Crowdin 生成 PR]
    D --> E[维护者审核合并]
```

> 文档站本身目前为简体中文，多语言计划待定。术语对照见 [术语表](../guide/glossary)。

## 社区

- [GitHub Discussions](https://github.com/JingMatrix/Vector/discussions)：技术讨论与求助。
- Issue：仅用于 bug 报告与功能请求，**安全漏洞走 [安全披露](./security-policy)**。

---

- [← 更新日志](./changelog) · [🔐 安全披露](./security-policy) · [📖 关于本文档](./..) →
```

- [ ] **Step 2: 提交**

Run: `git add website/docs/about/contributing.md && git commit -m "docs(about): 新增贡献指南页，覆盖代码/文档/翻译三类贡献流程"`

---

### Task 5: 创建竞品对比页 — 横评主流 Hook 框架

**Depends on:** Task 1
**Files:**
- Create: `website/docs/guide/comparison.md`

- [ ] **Step 1: 创建 guide/comparison.md — 系统性对比五大 Hook 方案**

```markdown
# 与竞品对比

> 本页系统性对比 Android 主流 Hook/注入方案，帮助开发者选择合适工具。数据基于各项目公开文档与 Vector 仓库可构建状态（2026/07）。

## 一句话定位

| 方案 | 定位 |
|------|------|
| **Vector** | 面向现代 Android 的高性能 ART Hook 框架，libxposed API 100 时代的最终实现 |
| LSPosed | Xposed 生态的现代延续，Vector 的上游分支之一 |
| EdXposed | 早期 ART Hook 尝试，已基本停止维护 |
| 原版 Xposed | Dalvik 时代的 Hook 框架，不支持 ART（Android 5+） |
| Frida | 跨平台动态插桩工具，偏逆向分析而非常驻模块 |

## 维度对比

| 维度 | Vector | LSPosed | EdXposed | 原版 Xposed | Frida |
|------|--------|---------|----------|-------------|-------|
| 注入方式 | Zygisk + late injection | Zygisk | Riru | 自带 app_process 替换 | ptrace/frida-server |
| API 风格 | libxposed API 100/101 + legacy | libxposed + legacy | Xposed legacy | Xposed legacy | JavaScript/Python 脚本 |
| 常驻模块 | ✅ APK 模块 | ✅ APK 模块 | ✅ APK 模块 | ✅ APK 模块 | ❌ 脚本即用即走 |
| 隐蔽性 | 高（寄生管理器、类名混淆） | 中高 | 中 | 低（替换 app_process 显眼） | 低（frida-server 进程可见） |
| 性能开销 | 极低（ART 方法级 Hook） | 极低 | 低 | N/A（Dalvik） | 中（JS 桥接开销） |
| Android 版本 | 8.1 – 17 Beta | 8.1+ | ≤ 11 | ≤ 4.4 | 全版本 |
| Root 要求 | Magisk/KernelSU + Zygisk | 同左 | Magisk + Riru | 需自定义 ROM | root 或重打包 |
| 模块生态 | 复用 LSPosed/Xposed 模块 | 丰富 | 较少 | 老模块 | 独立脚本生态 |
| 现代特性 | ✅ 静态初始化器 Hook、构造 Hook、集中日志 | 部分 | ❌ | ❌ | N/A |

```mermaid
quadrantChart
    title Hook 方案定位象限
    x-axis "低常驻性" --> "高常驻性"
    y-axis "低性能" --> "高性能"
    quadrant-1 "高性能常驻"
    quadrant-2 "高性能非常驻"
    quadrant-3 "低性能非常驻"
    quadrant-4 "低性能常驻"
    "Vector": [0.85, 0.9]
    "LSPosed": [0.8, 0.85]
    "EdXposed": [0.7, 0.6]
    "Xposed": [0.75, 0.4]
    "Frida": [0.3, 0.55]
```

## 何时选 Vector

- 需要**常驻 ART Hook 模块**（不是一次性逆向）。
- 目标 **Android 8.1+**，尤其 Android 12+。
- 复用现有 **Xposed/LSPosed 模块生态**，同时需要现代特性（静态初始化器、构造 Hook）。
- 重视**隐蔽性**（寄生管理器、类名混淆，见 [架构 · 安全与隐蔽性](../architecture/security)）。

## 何时选 Frida

- 一次性**逆向分析**，无需常驻。
- 需要 **跨平台**（不只 Android）。
- 需要**脚本即改即跑**的灵活性。
- 不介意 frida-server 被检测。

## 何时选原版 Xposed

- 目标 **Android 4.4 及以下**（Dalvik）。
- 维护老项目，无法升级 ART。

## 与 LSPosed 的关系

Vector 由 LSPosed 生态演进而来，正式更名并模块化。Vector 2.0 定位为 **libxposed API 100 时代的最终实现**，构建自 API 101 跳变更前的 commit。模块兼容性方面，Vector 复用 LSPosed/Xposed 模块生态，迁移成本见 [从 LSPosed 迁移](../developer/migration)。

## 深入阅读

- [ART Hook 原理](./art-hook) — 理解 Vector 的底层机制
- [架构 · 系统全景](../architecture/overview) — Vector 的子系统组成
- [术语表](./glossary) — 各方案术语对照

---

- [← 模块机制](./modules) · [🎯 典型用例](./use-cases) →
```

- [ ] **Step 2: 提交**

Run: `git add website/docs/guide/comparison.md && git commit -m "docs(guide): 新增竞品对比页，横评 Vector/LSPosed/EdXposed/Xposed/Frida"`

---

### Task 6: 创建清单文件格式与容错降级两篇架构页

**Depends on:** Task 1
**Files:**
- Create: `website/docs/architecture/config-format.md`
- Create: `website/docs/architecture/fault-tolerance.md`

- [ ] **Step 1: 创建 architecture/config-format.md — 集中所有清单文件字段参考**

```markdown
# 清单文件格式

> Vector 涉及多类清单/配置文件，散见于各章。本页集中所有清单文件的字段表与版本兼容矩阵，作为单一参考。

## 文件总览

| 文件 | 位置 | 作用 | 见 |
|------|------|------|------|
| `module.prop` | Magisk 模块根 | 声明 Magisk 模块元信息 | [magisk-loader · module.prop](../reference/classes/magisk-loader/module-prop) |
| `xposed_init` | 模块 APK `assets/` | legacy API 入口类 | [模块机制](../guide/modules) |
| `java_init.list` | 模块 APK `META-INF/xposed/` | 现代 API 入口类清单 | [模块机制](../guide/modules) |
| `scope.list` | 模块 APK `assets/` | 默认作用域包名 | [作用域与多进程](../cookbook/scope) |
| `native_init` | 模块 APK `assets/` | native 库加载入口 | [native 模块](../developer/native) |
| `update.json` | 仓库源 | 模块在线更新元信息 | [模块更新与 OTA](./update) |

## module.prop 字段

```properties
id=vector-module
name=Vector Demo Module
version=1.0.0
versionCode=100
author=YourName
description=A demo Vector module
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `id` | ✅ | 全局唯一模块 ID，小写字母/数字/连字符 |
| `name` | ✅ | 显示名称 |
| `version` | ✅ | 版本号字符串 |
| `versionCode` | ✅ | 整数版本码 |
| `author` | ✅ | 作者 |
| `description` | ✅ | 描述 |

## xposed_init（legacy）

```text
# assets/xposed_init
com.example.module.MainHook
```

每行一个入口类，需实现 `IXposedMod` 接口。详见 [legacy · IXposedMod 规范](../reference/classes/legacy/xposed-module-interface)。

## java_init.list（现代 API 100）

```text
# META-INF/xposed/java_init.list
com.example.module.ModuleEntryPoint
```

入口类需实现 libxposed API 100 的 `XposedModule` 抽象类。与 `xposed_init` 互斥——现代模块用 `java_init.list`，legacy 模块用 `xposed_init`。

## scope.list

```text
# assets/scope.list
com.example.target
android
```

每行一个目标包名。用户可在管理器中覆盖此默认作用域。

## native_init

```text
# assets/native_init
libdemo.so
```

声明模块自带、需在目标进程加载的 native 库（不带 `lib` 前缀与 `.so` 后缀的裸名）。加载机制见 [native · inline hook 引擎](../reference/classes/native/inline-scope)。

## update.json

```json
{
  "version": "1.0.0",
  "versionCode": 100,
  "zipUrl": "https://example.com/module.zip",
  "changelog": "https://example.com/changelog.md"
}
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `version` | ✅ | 新版本号 |
| `versionCode` | ✅ | 整数版本码，大于当前才触发更新 |
| `zipUrl` | ✅ | 模块 zip 下载地址 |
| `changelog` | ❌ | 更新日志 URL |

## 版本兼容矩阵

```mermaid
flowchart TD
    A[模块 APK] --> B{含 META-INF/xposed?}
    B -- 是 --> C[现代 API 100 模块]
    B -- 否 --> D{含 assets/xposed_init?}
    D -- 是 --> E[legacy 模块]
    D -- 否 --> F[非 Xposed 模块，拒载]
    C --> G{含 native_init?}
    E --> G
    G -- 是 --> H[加载 native 库]
    G -- 否 --> I[纯 Java 模块]
```

---

- [← 构建系统](./build) · [🛡️ 容错与降级](./fault-tolerance) →
```

- [ ] **Step 2: 创建 architecture/fault-tolerance.md — 汇总各子系统降级路径**

```markdown
# 容错与降级

> Vector 在多个环节设有失败模式与降级路径。本页汇总各子系统的容错策略，帮助排查"部分功能静默失效"的疑难症状。

## 失败模式总览

| 子系统 | 失败点 | 降级行为 | 用户可见症状 |
|--------|--------|---------|-------------|
| Zygisk 注入 | Zygisk 未启用 | late injection 兜底 | 模块延迟生效 |
| Native 符号解析 | libbinder 符号未找到 | 回退到反射/dlsym | 部分 IPC 失效 |
| Daemon | 单实例锁失败 | 退出旧实例 | 偶发重启 |
| system_server | 崩溃重启循环 | 自救重注入 | system_server 频繁重启 |
| 模块加载 | 单模块异常 | 隔离该模块 | 该模块功能缺失，其他正常 |
| Hook 注册 | ArtMethod 不可写 | 回退到 deopt | 目标方法未被 Hook |
| dex2oat | 命名空间拒绝 | memfd_create 绕过 | Android 10 上 dex2oat hook 失败 |

## Zygisk 注入降级

```mermaid
flowchart TD
    A[进程启动] --> B{Zygisk 早注入?}
    B -- 是 --> C[常规注入路径]
    B -- 否 --> D{NeoZygisk late injection?}
    D -- 是 --> E[late injection 兜底]
    D -- 否 --> F[模块不生效]
    C --> G[加载模块]
    E --> G
    F --> H[日志: 未注入]
```

详见 [启动与注入链路](./boot-flow) 与 [Zygisk 模块](./zygisk)。

## Native 符号解析降级

native 库在解析 `libbinder.so` 等系统库符号时，若直接符号查找失败，依次回退：

1. `dlsym(RTLD_DEFAULT, ...)` 全局查找
2. 反射调用 Java 层等价方法
3. 该功能禁用，记日志

机制见 [native · 符号解析与缓存](../reference/classes/native/symbol-resolver)。

## system_server 崩溃自愈

system_server 崩溃会被系统自动重启。Vector 在 `system_server` 进程的注入逻辑需具备**幂等性**——重启后能重新完成注入而不残留旧状态。

```mermaid
sequenceDiagram
    participant SS as system_server
    participant ZG as Zygisk
    participant V as Vector 注入逻辑
    SS->>SS: 崩溃
    SS->>ZG: 系统重启 system_server
    ZG->>V: 触发注入
    V->>V: 检查残留状态
    V->>V: 清理 → 重新注入
    V->>SS: Hook 生效
```

## 模块加载隔离

单个模块加载失败不应影响其他模块。Vector 在 `VectorModuleManager` 中对每个模块的加载包裹异常捕获：

- 模块 A 抛异常 → 记录到日志，跳过 A
- 模块 B、C 正常加载

机制见 [xposed · VectorModuleManager](../reference/classes/xposed/vector-module-manager)。

## Hook 注册回退

当 ArtMethod 因 AOT/JIT 状态不可直接 Hook 时，回退到反优化（deopt）路径强制可写：

```mermaid
flowchart LR
    A[注册 Hook] --> B{ArtMethod 可写?}
    B -- 是 --> C[直接 Hook]
    B -- 否 --> D[触发 deopt]
    D --> E[等待方法解释执行]
    E --> C
```

详见 [native · 反优化跳板](../reference/classes/native/deopt-trampoline) 与 [xposed · VectorDeopter](../reference/classes/xposed/vector-deopter)。

## 构建容忍

文档站构建使用 `ignoreDeadLinks: false` 严格模式——**任何死链都会导致构建失败**。这是文档质量的兜底，参见 [贡献指南](../about/contributing) 的构建验证一节。

---

- [← 清单文件格式](./config-format) · [🔄 模块更新与 OTA](./update) →
```

- [ ] **Step 3: 提交**

Run: `git add website/docs/architecture/config-format.md website/docs/architecture/fault-tolerance.md && git commit -m "docs(architecture): 新增清单文件格式与容错降级两篇架构页"`

---

### Task 7: 创建三个高价值 Cookbook 配方

**Depends on:** Task 1
**Files:**
- Create: `website/docs/cookbook/hook-lambda-methodhandle.md`
- Create: `website/docs/cookbook/hook-content-provider.md`
- Create: `website/docs/cookbook/dynamic-dex-loading.md`

- [ ] **Step 1: 创建 cookbook/hook-lambda-methodhandle.md — Hook Lambda 与 MethodHandle 的陷阱**

```markdown
# Hook Lambda 与 MethodHandle

> 现代 Android 大量使用 lambda（invokedynamic）与 MethodHandle。本配方讲解 Hook 这类调用时的类型匹配陷阱与可行路径。

## 背景：lambda 在 ART 上的表示

Kotlin/Java lambda 在编译期通过 `invokedynamic` 指令生成，ART 在运行时为每个 lambda 合成一个类（如 `LambdaMetafactory` 生成 `-$$Lambda$ClassName$xxx`）。**这些合成类名不稳定**，不同 Android 版本、不同构建会产生不同命名。

```mermaid
flowchart TD
    A[源码 lambda] --> B[javac/kotlenc invokedynamic]
    B --> C[ART LambdaMetafactory]
    C --> D[运行时合成类 -$$Lambda$...]
    D --> E[实例实现函数式接口]
    E --> F[调用 accept/apply/get 等]
```

## 为什么不能直接 Hook lambda 类

- 合成类名**不可预测**：`-$$Lambda$Foo$bar$0` 的后缀数字由编译器分配。
- 同一 lambda 在不同设备上**可能合成不同类名**。
- 因此 `findAndHookMethod("-$$Lambda$Foo$bar$0", ...)` 不可移植。

## 可行路径

### 路径 A：Hook 消费 lambda 的方法

不去 Hook lambda 本身，而是 Hook **接收 lambda 作为参数的方法**，在 `before` 中替换 lambda 参数：

```java
// 目标：Hook 某 API 调用 lambda 的地方
XposedHelpers.findAndHookMethod(
    TargetClass.class,
    "forEach",
    Consumer.class,  // lambda 实现的函数式接口
    new XC_MethodHook() {
        @Override
        protected void beforeHookedMethod(MethodHookParam param) {
            // 替换传入的 lambda 为自己的实现
            param.args[0] = (Consumer<String>) s -> {
                XposedBridge.log("intercepted: " + s);
            };
        }
    }
);
```

### 路径 B：Hook lambda 体内的实际方法

lambda 通常委托给某个**具名方法**（Kotlin lambda 默认委托到外层方法或单例方法）。Hook 那个具名方法更稳定：

```mermaid
flowchart LR
    A[lambda 调用] --> B[委托到具名方法]
    B --> C[Hook 具名方法 ✅ 稳定]
    D[直接 Hook 合成类 ❌ 不稳定]
```

## MethodHandle 的特殊性

`MethodHandle.invoke/invokeExact` 是 native 方法且签名多态（polymorphic signature），无法用常规 `findAndHookMethod` 匹配参数类型。需 Hook `MethodHandle` 的具体子类或其构造点。

## 陷阱速查

| 陷阱 | 症状 | 对策 |
|------|------|------|
| 合成类名不稳定 | 换设备/版本后 Hook 失效 | 用路径 A/B |
| invokeddynamic 无法匹配参数 | `NoSuchMethodError` | Hook 消费方而非 lambda 本身 |
| MethodHandle 签名多态 | `findAndHookMethod` 找不到 | Hook 构造点或子类 |
| lambda 捕获外部变量 | 改后行为异常 | 注意闭包捕获的 final 变量 |

## 深入阅读

- [Hook API](../developer/hook-api) — 基础 Hook 用法
- [Hook 内部类与匿名类](./hook-inner-class) — 相关的合成类 Hook
- [ART Hook 原理](../guide/art-hook) — invokedynamic 的底层

---

- [← 修改方法参数](./modify-args) · [🗃️ Hook ContentProvider](./hook-content-provider) →
```

- [ ] **Step 2: 创建 cookbook/hook-content-provider.md — Hook ContentProvider 的查询/插入/call**

```markdown
# Hook ContentProvider

> ContentProvider 是 Android 跨进程数据共享的核心。本配方讲解 Hook `query`/`insert`/`update`/`delete`/`call` 方法的模式。

## 常见场景

- 监控某应用读取联系人/短信
- 拦截设置提供者的敏感写入
- 审计 `call` 方法的自定义指令

## Hook query 方法

`query` 有多个重载，注意参数类型精确匹配：

```java
XposedHelpers.findAndHookMethod(
    "com.example.provider.MyProvider",
    lpparam.classLoader,
    "query",
    Uri.class, String[].class, String.class, String[].class, String.class,
    new XC_MethodHook() {
        @Override
        protected void afterHookedMethod(MethodHookParam param) {
            Uri uri = (Uri) param.args[0];
            XposedBridge.log("query: " + uri);
        }
    }
);
```

## Hook call 方法

`call(String method, String arg, Bundle extras)` 常用于自定义 RPC：

```java
XposedHelpers.findAndHookMethod(
    "com.example.provider.MyProvider",
    lpparam.classLoader,
    "call",
    String.class, String.class, Bundle.class,
    new XC_MethodHook() {
        @Override
        protected void beforeHookedMethod(MethodHookParam param) {
            String method = (String) param.args[0];
            XposedBridge.log("call method: " + method);
        }
    }
);
```

## 流程

```mermaid
sequenceDiagram
    participant App as 目标应用
    participant CP as ContentProvider
    participant V as Vector Hook
    App->>CP: query/insert/call
    CP->>V: beforeHookedMethod
    V->>V: 审计/改参数
    V->>CP: 放行或改返回
    CP->>App: Cursor/结果
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| `query` 重载多，参数类型不匹配 → `NoSuchMethodError` | 用 `XposedHelpers.findAndHookMethod` 逐参数精确传 Class |
| Provider 在多进程实例化 | 在 `scope` 中覆盖所有相关进程 |
| `call` 的 Bundle 序列化限制 | 不要在 Bundle 放非 Parcelable 大对象 |
| 拦截 `insert` 后未放行导致数据丢失 | `before` 中如不改则不阻断 |

## 深入阅读

- [作用域与多进程](./scope) — Provider 多进程实例
- [修改方法参数](./modify-args) — 改 query 参数
- [拦截改写返回值](./replace-return) — 改 query 返回的 Cursor

---

- [← Hook Lambda](./hook-lambda-methodhandle) · [📦 运行时动态加载 DEX](./dynamic-dex-loading) →
```

- [ ] **Step 3: 创建 cookbook/dynamic-dex-loading.md — 运行时动态加载 DEX**

```markdown
# 运行时动态加载 DEX

> 模块有时需在运行时加载额外 DEX（热修复、插件化、按需下载逻辑）。本配方讲解在 Hook 进程内安全加载 DEX 的方式。

## 三种加载方式对比

| 方式 | API | 适用 | 限制 |
|------|-----|------|------|
| DexClassLoader | `dalvik.system.DexClassLoader` | 从文件加载 | 需落盘，文件可被扫描 |
| InMemoryDexClassLoader | `dalvik.system.InMemoryDexClassLoader` | 从内存 ByteBuffer 加载 | Android 8+，不落盘更隐蔽 |
| PathClassLoader 复用 | 已加载的 ClassLoader | 加载模块自带类 | 仅限模块 APK 内类 |

## InMemoryDexClassLoader 示例（推荐）

```java
// 从字节数组加载 DEX，不落盘
ByteBuffer dexBuffer = ByteBuffer.wrap(dexBytes);
ClassLoader loader = new InMemoryDexClassLoader(
    new ByteBuffer[]{ dexBuffer },
    lpparam.classLoader  // 父加载器用宿主，便于 Hook 框架类
);
Class<?> clazz = loader.loadClass("com.example.dynamic.Runner");
Method run = clazz.getMethod("run");
run.invoke(clazz.newInstance());
```

```mermaid
flowchart LR
    A[DEX 字节] --> B[ByteBuffer]
    B --> C[InMemoryDexClassLoader]
    C --> D[loadClass]
    D --> E[反射调用]
    E --> F[业务逻辑执行]
```

## DexClassLoader 示例（落盘）

```java
File dexFile = new File(context.getCodeCacheDir(), "dynamic.dex");
// 写入 dex 字节到 dexFile
DexClassLoader loader = new DexClassLoader(
    dexFile.getAbsolutePath(),
    context.getCodeCacheDir().getAbsolutePath(),
    null,
    lpparam.classLoader
);
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| 父加载器选错导致类找不到 | 用 `lpparam.classLoader` 作父，确保能解析框架类 |
| InMemoryDexClassLoader 在 Android <8 不存在 | 检测版本降级到 DexClassLoader |
| 加载的类无法被其他 Hook 模块访问 | 动态类不在共享 ClassLoader，跨模块不可见 |
| 多次加载同名类产生 ClassCastException | 用单例缓存 ClassLoader，避免重复加载 |
| ART 对内存 DEX 的 hidden API 限制 | 见 [Hidden API 桥](../reference/hiddenapi/bridge) |

## 安全注意

- 仅加载可信来源的 DEX——**加载的 DEX 享有宿主进程全部权限**。
- 不要从可被第三方写入的路径加载（防篡改）。
- 与 [安全与责任](../guide/safety) 的合法使用边界一致。

## 深入阅读

- [内存 ClassLoader](../architecture/loader) — 框架自身的 ClassLoader 机制
- [native 模块](../developer/native) — 配合 native 库动态加载
- [Hook API](../developer/hook-api) — Hook 动态加载的类的方法

---

- [← Hook ContentProvider](./hook-content-provider) · [📚 打包 native 库](./native-inline-lib) →
```

- [ ] **Step 4: 提交**

Run: `git add website/docs/cookbook/hook-lambda-methodhandle.md website/docs/cookbook/hook-content-provider.md website/docs/cookbook/dynamic-dex-loading.md && git commit -m "docs(cookbook): 新增 Hook Lambda/ContentProvider/动态加载 DEX 三个配方"`

---

### Task 8: 扩充三篇真单薄文档并构建验证

**Depends on:** Task 1, Task 2, Task 3, Task 4, Task 5, Task 6, Task 7
**Files:**
- Modify: `website/docs/guide/modules.md`（全文扩充）
- Modify: `website/docs/cookbook/native-hook.md`（全文扩充）
- Modify: `website/docs/cookbook/replace-layout.md`（全文扩充）

- [ ] **Step 1: 读取三篇待扩充文档当前内容**

Run: `wc -l website/docs/guide/modules.md website/docs/cookbook/native-hook.md website/docs/cookbook/replace-layout.md`
Expected:
  - modules.md 约 73 行
  - native-hook.md 约 72 行
  - replace-layout.md 约 71 行

> 读取三篇全文，定位可扩充的位置（末尾追加章节为主，不破坏现有结构）。

- [ ] **Step 2: 扩充 guide/modules.md — 补清单文件字段表与模块目录结构图**

文件: `website/docs/guide/modules.md`（在文末「深入阅读」之前追加新章节）

```markdown
## 模块 APK 目录结构

一个完整的 Vector 模块 APK 典型结构：

```text
module.apk
├── AndroidManifest.xml          # 含 xposedminversion / xposedscope meta-data
├── assets/
│   ├── xposed_init              # legacy 入口类清单（每行一个全限定名）
│   ├── scope.list               # 默认作用域包名清单
│   └── native_init              # 需加载的 native 库裸名清单
├── META-INF/xposed/
│   └── java_init.list           # 现代 API 100 入口类清单
├── lib/
│   └── arm64-v8a/
│       └── libdemo.so           # native 模块库
└── classes.dex                  # 模块 Java 代码
```

## 入口清单文件对照

| 文件 | API 代际 | 互斥关系 |
|------|---------|---------|
| `assets/xposed_init` | legacy | 与 `java_init.list` 互斥 |
| `META-INF/xposed/java_init.list` | 现代 API 100 | 与 `xposed_init` 互斥 |
| `assets/native_init` | native（可与现代/legacy 共存） | 独立 |

> 各文件字段细节见 [架构 · 清单文件格式](../architecture/config-format)。

## meta-data 字段

`AndroidManifest.xml` 中的关键 meta-data：

| 字段 | 作用 |
|------|------|
| `xposedminversion` | 要求的最低 Xposed API 版本 |
| `xposedscope` | 默认作用域（可被 scope.list 覆盖） |
| `xposeddescription` | 模块描述 |

## 模块被拒载的排查

模块未生效时，按此顺序排查：

```mermaid
flowchart TD
    A[模块不生效] --> B{入口清单存在?}
    B -- 否 --> C[补 xposed_init 或 java_init.list]
    B -- 是 --> D{作用域含目标进程?}
    D -- 否 --> E[在管理器加作用域]
    D -- 是 --> F{API 类同源校验通过?}
    F -- 否 --> G[模块用了与框架不同源的 API 类]
    F -- 是 --> H[查日志: 是否抛异常]
```

> API 类同源校验：模块引用的 `XposedBridge` 等类必须来自框架注入的 ClassLoader，而非模块自带，否则拒载。
```

- [ ] **Step 3: 扩充 cookbook/native-hook.md — 补完整工程骨架与并发注意**

文件: `website/docs/cookbook/native-hook.md`（在文末「深入阅读」之前追加）

```markdown
## 完整工程骨架

native 模块需一个可编译的 `.so` 工程。最小 `CMakeLists.txt`：

```cmake
cmake_minimum_required(VERSION 3.10)
project(vector_native_demo)

add_library(${LIBRARY_NAME} SHARED
    src/main/cpp/native_init.cpp
)

# Android 日志库
find_library(log-lib log)
target_link_libraries(${LIBRARY_NAME} ${log-lib})
```

`native_init.cpp` 入口：

```cpp
#include <jni.h>
#include <android/log.h>
#include "dobby.h"

#define LOG_TAG "VectorDemo"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)

extern "C" [[gnu::visibility("default")]] void native_on_load(JNIEnv*) {
    LOGI("native module loaded");
    // 在此通过 Dobby 注册 inline hook
    // void* target = DobbySymbolResolver("libtarget.so", "target_func");
    // DobbyHook(target, (void*)replacement, (void**)&origin);
}
```

## Dobby trampoline 机制简述

```mermaid
flowchart LR
    A[原函数入口] --> B[Dobby 写入跳转指令]
    B --> C[跳到 replacement]
    D[replacement 调用 origin] --> E[执行原函数体副本]
    E --> F[返回 replacement]
```

Dobby 通过在原函数入口写入跳转指令实现 inline hook，原函数体被重定位到 trampoline 供 `origin` 调用。

## VectorNativeApi 能力表

native 模块可通过框架桥接获得的能力（具体字段以 `native/` 源码为准，见 [native · HookBridge](../reference/classes/native/hook-bridge-cpp)）：

| 能力 | 用途 |
|------|------|
| hook | 注册 inline hook |
| unhook | 卸载 hook |
| sym | 符号解析 |
| deopt | 触发反优化 |

## 并发注意

- native hook 在多线程下**注册与调用可能交错**——注册阶段需确保目标函数未被并发调用，否则跳转写入瞬间可能读到半写入指令。
- 卸载 hook 时若有线程正在 trampoline 内执行，需保证 trampoline 生命周期不早于所有在途调用。

## 卸载 hook

```cpp
// 卸载已注册的 hook
DobbyDestroy(target_addr);
```

> native 异常会**直接崩溃宿主进程**（无 Java 层 PROTECTIVE 兜底），system_server 中尤为危险，务必做好空指针与符号未找到检查。

## 深入阅读

- [native 模块（参考页）](../developer/native)
- [native · inline hook 引擎](../reference/classes/native/inline-scope)
- [external · Dobby inline hook](../reference/classes/external/dobby-inline)
```

- [ ] **Step 4: 扩充 cookbook/replace-layout.md — 补多资源类型与配置适配**

文件: `website/docs/cookbook/replace-layout.md`（在文末「深入阅读」之前追加）

```markdown
## 各资源类型的替换

资源 Hook 不止 layout，drawable/dimen/color/style 均可替换：

| 资源类型 | 替换方式 | 示例 |
|---------|---------|------|
| layout | `setReplacement` 指向新 layout ID | 替换整个布局 |
| drawable | 改资源 ID 指向另一 drawable | 换图标 |
| dimen | 改返回的尺寸值 | 调整间距 |
| color | 改返回的颜色值 | 换主题色 |
| style | 改 style 引用的 parent | 换样式继承 |

## 多 configuration 适配

资源在不同 configuration（夜间模式、语言、屏幕密度）下有不同值。替换时需注意：

```mermaid
flowchart TD
    A[目标资源 ID] --> B{当前 configuration?}
    B -- 夜间 --> C[查 night 限定值]
    B -- 普通 --> D[查默认值]
    C --> E[替换对应 configuration 的值]
    D --> E
```

替换夜间模式资源时，需 Hook `Resources` 在 `Configuration` 为 `UI_MODE_NIGHT_YES` 时的返回。

## 属性 ID 翻译失败排错

替换 layout 后，若新 layout 引用了目标 APK 不存在的 `@id`，运行时会抛 `Resources.NotFoundException`。对策：

- 新 layout 的 `@id` 必须使用目标 APK 已有的 ID，或用 `@android:id/*` 系统预定义 ID。
- 不要在新 layout 引用模块自带的 `@id`——模块资源与目标资源 ID 空间不共享。

## 与 setReplacement 重载差异

`XResources.setReplacement` 有多个重载，差异在于定位资源的方式：

| 重载 | 定位方式 | 适用 |
|------|---------|------|
| 按 ID | 直接传资源 ID | 已知 ID |
| 按名称+类型 | 传资源名与类型 | 不知 ID，按名找 |
| 按 type/name 全限定 | 完整限定 | 精确替换 |

## 深入阅读

- [资源与偏好](../developer/resources)
- [native · 资源重写循环](../reference/classes/native/resource-rewriter)
- [替换布局资源（基础）](./replace-layout) <!-- 此为本页自身，避免自引用，改为指向 developer/resources -->
```

> 修正：上一步最后一行的自引用链接改为指向 `../developer/resources`，避免本页链接到自身。

- [ ] **Step 5: 修正 replace-layout.md 的自引用链接**

文件: `website/docs/cookbook/replace-layout.md`（Step 4 追加内容末尾）

将 `./replace-layout` 自引用改为：

```markdown
- [资源与偏好](../developer/resources)
- [native · 资源重写循环](../reference/classes/native/resource-rewriter)
- [替换布局资源（进阶）](./replace-implementation)
```

- [ ] **Step 6: 构建验证 — 零死链**

Run: `cd website && npm run build 2>&1 | tail -30`
Expected:
  - Exit code: 0
  - 输出包含 `building client` 完成与 `transformed` 统计
  - 输出**不包含** `dead link` 或 `404`（`ignoreDeadLinks: false` 严格模式）

- [ ] **Step 7: 提交**

Run: `git add website/docs/guide/modules.md website/docs/cookbook/native-hook.md website/docs/cookbook/replace-layout.md && git commit -m "docs: 扩充 modules/native-hook/replace-layout 三篇薄弱文档的细节讲解"`

---

## 验收清单

- [ ] 新增 12 篇 Markdown（about/×3、guide/×1、architecture/×2、cookbook/×3）+ 扩充 3 篇
- [ ] `config.ts` 导航/侧边栏注册全部新页
- [ ] 每篇含至少 1 个 mermaid 图
- [ ] 全站交叉链接无死链（`npm run build` 通过）
- [ ] 每个 Task 独立提交
```
