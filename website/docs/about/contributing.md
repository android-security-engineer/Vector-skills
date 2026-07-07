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

文档站位于 `website/docs/`，基于 VitePress。详见 [部署 · 本地预览](../deployment/local) 与 [关于本文档](../about) 的「如何贡献文档」一节。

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

- [← 更新日志](./changelog) · [🔐 安全披露](./security-policy) · [📖 关于本文档](../about) →
