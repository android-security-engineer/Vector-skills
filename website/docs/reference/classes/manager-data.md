# manager · data 包

> 📂 `manager/src/main/kotlin/org/matrix/vector/manager/data/`
> [`github/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager/data/github) · [`log/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager/data/log) · [`model/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager/data/model) · [`repository/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager/data/repository)
> 🗄️ 数据层：GitHub 数据源 · 日志与崩溃 · 模型 · Repository

## repository/ — 与 daemon 和数据源打交道的唯一层

```mermaid
graph TD
    SL["ServiceLocator"]:::core --> MR["ModuleRepository"]:::repo
    SL --> AR["AppRepository"]:::repo
    SL --> RR["RepoRepository"]:::repo
    SL --> SR["SettingsRepository"]:::repo
    SL --> MI["ModuleInstaller"]:::repo
    SL --> FI["FrameworkInstaller"]:::repo
    MR --> DC["DaemonClient"]:::ipc
    AR --> DC
    RR --> DC
    MI --> PI["PackageInstaller"]:::sys
    FI --> DC
    RR --> GH["GitHubRepository / StoreRepository"]:::net

    classDef core fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef repo fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
    classDef ipc fill:#3a2a10,stroke:#e8a838,color:#ffd9b0
    classDef net fill:#1a2030,stroke:#6b7689,color:#cdd6e3
    classDef sys fill:#1a2030,stroke:#6b7689,color:#cdd6e3
```

### ModuleRepository

**"哪些模块被启用"的唯一真相来源。**

它**观察 binder 而不是在构造时取一次**。这个对象在任何 daemon 连接存在之前就建好了，所以 `init` 里单次拉取会跑得太早、失败、且没有东西重试它——启用集合会整个进程生命周期都是空的。

`scopeRevision` 在作用域被写入时自增：作用域编辑器是独立屏幕、有自己的 viewModel，它背后的列表没有别的方式得知刚被编辑的对象已经变了。

### AppRepository

从 daemon 取已装应用列表并缓存（`cachedApps` / `cachedModulePackages`），配 `ModuleDetectionCache` 判断哪些是模块。

`invalidate` 自增一个计数，让**在失效发生时已经在途**的一次读取知道自己错过了那次包事件——把它的答案写回缓存会把陈旧列表一直留到**下一次**事件。

### RepoRepository

Store 的数据源：`StoreRepository` 的子类，把"设备上装了什么"交给 daemon。

只有两件事是 Vector 自己的：已装版本号来自 daemon（binder 到达时重读，包括重连），日志行走 `logI` / `logW`（这才让它们进 Verbose 页和导出 zip）。

> daemon 消失时**刻意不清空**已装包映射——哪些包被安装是关于设备的事实，不是关于框架的。因为 daemon 死了就抹掉所有"已安装"标记，等于陈述一件不实之事。

### ModuleInstaller

**直接下载进 `PackageInstaller.Session`**，不落临时文件——这不是优化。寄生模式下管理器 manifest 从不被安装，所以它没有 `ContentProvider`，也就没有 `FileProvider`；带 `content://` URI 的 `ACTION_INSTALL_PACKAGE` 完全不可用。`Session.openWrite` 是两种模式下行为一致且不需要存储权限的唯一路径。

> [!WARNING]
> **两种模式的授权故事差别极大。** 寄生模式下管理器跑在 `com.android.shell` 里，持有 `INSTALL_PACKAGES`——所以 commit 会**不经任何系统确认**地装上一个第三方 APK。独立模式下同一段代码会产生通常的 `REQUEST_INSTALL_PACKAGES` 提示。在大多数人运行的那种模式下，**Vector 自己的确认框就是唯一的确认**。

配套还有 [`requestReplaceExisting`](./manager-ipc#installresult)——不加它，寄生模式下更新已安装的模块必然 `INSTALL_FAILED_ALREADY_EXISTS`。

### FrameworkInstaller

刷写流程的状态机 `FlashStep`：`Idle` → `Downloading(bytes, total)` → `Flashing`（daemon 跑安装器，`lines` 随它说话增长）。下载用 OkHttp，刷写经 `installFrameworkZip` + [`IFrameworkInstallReceiver`](../aidl/iframeworkinstallreceiver)。

### 其余

| 类 | 职责 |
| :--- | :--- |
| `SettingsRepository` | 管理器自身设置（导航面板顺序/隐藏、DoH、通知开关等） |
| `FrameworkUpdateRepository` | 框架版本与更新检查 |
| `ModuleUpdateQueue` | 模块更新排队 |
| `ManagerInstaller` | 管理器自身（已安装副本）的更新 |
| `BackupRepository` | 模块作用域备份 |
| `LaunchShortcut` | 固定快捷方式：启动器在固定时复制标签与图标，不刷新就永远是钉住时那一版 |
| `VectorLogSource` / `VectorStoreInstallHost` | 喂给 `manager-ui` 的日志源与安装宿主 |
| `CanaryLayout` | canary 列表布局 |

## github/ — 数据源

`GitHubRepository`、`GitHubModels`、`CommitArchive`、`FeedLayout`。Store 的数据由 `manager-ui` 的 `StoreRepository` 组装，本包提供 GitHub 侧的模型与分页。

## log/ — 日志与崩溃

| 类 | 职责 |
| :--- | :--- |
| `LogFile` | 日志文件读取：**索引字节偏移、分页窗口**，不持文件（内存是 `com.android.shell` 的） |
| `LogFormat` | 行格式解析 |
| `CrashRecorder` / `CrashReport` | 崩溃写进 `cacheDir/crash`——`FileSystem.getLogs` 在管理器的两种归属下都从那里收集 |
| `LogArchiveName` | 导出 zip 的命名 |

## model/ — 模型

`AppInfo`、`BuildStamp`、`InstalledModule`、`ManagerCopy`、`ModuleDetectionCache`、`PackageVersion`、`XposedApi`。

## 相关

- [manager · 入口](./manager-entry) · [manager · ipc](./manager-ipc)
- [manager 模块总览](../modules/manager)
