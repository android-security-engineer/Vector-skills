# 🟦 app — 旧寄生式管理器（已移除）

> [!WARNING]
> **`app` 模块在 v2.2 已被删除**，由 Compose 重写的 [`manager`](./manager) + [`manager-ui`](./manager-ui) 取代。
> 本页保留 URL 以承载指向它的历史类文档。现役归档见 [manager](./manager)。

`app` 是 v2.1 及以前的管理器：Java + AndroidX/Material Components，单 Activity + 多 Fragment，以[寄生方式](../../architecture/zygisk#寄生式管理器与身份移植)运行在宿主进程（如 `com.android.shell`）里。

> 包名空间：`org.lsposed.manager.*`（继承自 LSPosed 管理器）
> 语言：Java · UI 框架：AndroidX + Material Components

## 它解决什么

用户需要一处图形界面来：启用/禁用模块、为模块勾选作用域、浏览在线模块仓库、查看日志、调整设置。但 Vector 框架本身**没有独立包名**——管理器 APK 被注入宿主进程运行。`app` 模块就是这套寄生 UI 的全部代码。

## 它为什么被替换

上游在 `Replace the manager with one written in Compose (#796)` 中整体替换了它。新模块的变化：

| | `app`（旧） | `manager`（现） |
| :--- | :--- | :--- |
| 语言 | Java | Kotlin |
| UI | AndroidX + Material Components，单 Activity + 多 Fragment | Jetpack Compose（Material 3 Expressive） |
| 包名 | `org.lsposed.manager` | `org.matrix.vector.manager` |
| 共享层 | 无 | 抽出 [`manager-ui`](./manager-ui) 供 LSPatch 复用 |
| IPC 门面 | `ConfigManager` | `ipc/DaemonClient` |

## 模块结构（历史）

```mermaid
graph TD
    APP["App.java<br/>Application 入口"]:::entry
    CFG["ConfigManager<br/>与 Daemon 的 IPC 门面"]:::core
    ADP["adapters/<br/>列表适配器"]:::ui
    RCV["receivers/<br/>广播接收器"]:::ui
    REPO["repo/<br/>在线模块仓库"]:::ui
    UI["ui/<br/>activity · fragment · dialog · widget"]:::ui
    UTL["util/<br/>工具集"]:::ui

    APP --> CFG
    UI --> CFG
    UI --> ADP
    UI --> REPO
    APP --> RCV
    UI --> UTL

    classDef entry fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef core fill:#3a2a10,stroke:#e8a838,color:#ffd9b0
    classDef ui fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
```

## 关键组件（历史）

| 包 | 关键类 | 职责 |
| :--- | :--- | :--- |
| 根 | `App` | `Application` 子类，初始化主题、语言、通知通道 |
| 根 | `ConfigManager` | **核心门面**：所有与 Daemon 的 IPC 调用都经此封装 |
| `adapters` | `AppHelper` · `ScopeAdapter` | 应用列表与作用域列表的 RecyclerView 适配器 |
| `receivers` | `LSPManagerServiceHolder` | 持有管理器服务 Binder |
| `repo` | `RepoLoader` · `OnlineModule` · `Release` | 在线模块仓库拉取与解析 |
| `ui/activity` | `MainActivity` · `BaseActivity` | 单 Activity + 多 Fragment 架构 |
| `ui/fragment` | `HomeFragment` · `ModulesFragment` · `LogsFragment` · `RepoFragment` · `SettingsFragment` · `AppListFragment` | 各功能页 |
| `util` | `ModuleUtil` · `BackupUtils` · `ThemeUtil` · `UpdateUtil` · `NavUtil` · `ShortcutUtil` | 工具集 |

## 源码去哪了

`app/` 目录已不在 `master`。本页与各子文档中的源码链接**固定在它最后存在的提交** [`29dd7f79`](https://github.com/android-security-engineer/Vector-skills/tree/29dd7f79/app/src/main/java/org/lsposed/manager) 上，因此仍然可点。

## 子文档

- 包级：[adapters](../classes/app-adapters) · [receivers](../classes/app-receivers) · [repo](../classes/app-repo) · [ui/activity](../classes/app-activity) · [ui/fragment](../classes/app-fragment) · [ui/dialog](../classes/app-dialog) · [ui/widget](../classes/app-widget) · [util](../classes/app-util)
- 单类：[ConfigManager](../classes/app/config-manager) · [MainActivity](../classes/app/main-activity) · [HomeFragment](../classes/app/home-fragment) · [ModulesFragment](../classes/app/modules-fragment) · [LogsFragment](../classes/app/logs-fragment) · [SettingsFragment](../classes/app/settings-fragment) · [RepoLoader](../classes/app/repo-loader) · [ScopeAdapter](../classes/app/scope-adapter) · [ThemeUtil](../classes/app/theme-util) · [UpdateUtil](../classes/app/update-util) · [ModuleUtil](../classes/app/module-util) · [BackupUtils](../classes/app/backup-utils) · [NavUtil](../classes/app/nav-util) · [AppIconModelLoader](../classes/app/app-icon-model-loader) · [CloudflareDNS](../classes/app/cloudflare-dns) · [AccessibilityUtils](../classes/app/accessibility-utils) · [StatefulRecyclerView](../classes/app/stateful-recyclerview) · [ExpandableTextView](../classes/app/expandable-text-view) · [WelcomeDialog](../classes/app/welcome-dialog) · [AppEntry](../classes/app/app-entry)
