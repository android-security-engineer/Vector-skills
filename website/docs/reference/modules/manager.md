# 🟦 manager — 寄生式管理器

`manager` 模块是用户唯一能直接交互的界面——Vector 的**管理器**，用 Jetpack Compose 重写，取代了 v2.1 及以前的 `app` 模块（后者已删除）。

> 命名空间：`org.matrix.vector.manager.*` · 语言：Kotlin · UI：Jetpack Compose（Material 3 Expressive）
> 它**不持有任何自己的特权**——它对设备做的每一件事，都是请 daemon 去做。

## 寄生模型

管理器平时**注入 `com.android.shell`** 运行，而不是被安装。它的 `AndroidManifest.xml` 从不被注册，所以那里声明的东西在运行时都不存在：

- 没有 `ContentProvider`，因此没有 `androidx.startup`，也没有任何通过 `InitializationProvider` 自注册的东西；
- 没有 `FileProvider`；
- 没有 per-app 语言 API——`setApplicationLocales` 以已安装包为键。

语言覆盖改在 composition 里应用，这也是它**无需重启就生效**的原因。一切都由 activity 显式初始化。同一个 APK 也能作为普通应用安装（开发用），**两种模式都必须工作**——任何假定只居其一的东西，都在等着另一种模式来暴露它。

它的内存就是 `com.android.shell` 的内存。这就是那些在普通应用里显得偏执的决定的来由：日志读取器索引字节偏移并分页窗口，而不是持有一个文件；模块扫描做缓存而不是反复重扫。

## binder 怎么到达

框架从被注入的 dex 里**反射加载** `<managerPackage>.Constants` 并调用静态方法 `setBinder(IBinder)`。本 APK 里没有任何东西调用它，所以 R8 被要求在 `proguard-rules.pro` 里保留它。改名那个类或方法，握手会在运行时断掉且**没有任何编译错误**——应用只是启动起来就报告没有框架。

顺序不固定：binder 可能先于 activity 到达，activity 也可能先于任何 binder 启动。`ServiceLocator.attach()` 幂等，`bind()` 是对 `StateFlow` 的普通赋值，所以两种顺序都安全；各 repository 收集那个 flow，而不是被塞给一个 binder——迟到的到达或重连会让它们重读，而不是抱着之前抓到的东西不放。

## 与 daemon 通信

`ipc/DaemonClient` 把每个 AIDL 调用包进 `runIpc`，移到 `Dispatchers.IO` 并返回 `Result`。接口是 [`IManagerService`](../aidl/imanagerservice)，每个调用是什么意思以它为准。

Binder 的两个性质塑造了这里的大多数失误：

1. **对 daemon 未实现的事务，代理返回*默认值*而不抛异常**——所以 `0`、`null`、空 与真实回答无法区分（见 `getProtocolVersion`、`ROOT_UNKNOWN`）。
2. **调用成功不等于调用做了事**——若干方法返回 `boolean` 供 daemon 拒绝，丢掉它就把拒绝变成静默成功。

**daemon 拥有真相**：写入与读取不一致时，读通常来自 daemon 的异步缓存，而写已进了它的数据库。

## 日志

只用 `Constants.TAG` 打日志。`daemon/src/main/jni/logcat.cpp` 把任何以 `Vector` 开头的 tag 路由进 daemon 的 verbose 流，于是这些行会到达日志页、并随 zip 导出。文件级局部 tag 是普通 Android 实践，但在这里会落到无处。崩溃写到 `cacheDir/crash`——那是 `FileSystem.getLogs` 在管理器的两种归属下都会收集的位置。

## 字符串

`res/values/strings.xml`、`strings_logs.xml`、`strings_store.xml`，翻译成 18 种语言。`manager/build.gradle.kts` 合并了 `../daemon/src/main/res`，**两个模块的名字冲突就是构建错误**。composable 里不硬编码任何用户可见文本，不能翻译的标识符标 `translatable="false"`。构建扫描含 `strings.xml` 的 `values-*` 目录生成 `BuildConfig.TRANSLATIONS`，所以 Crowdin 新增的语言无需改代码。

> 改变一个字符串的**含义**需要新 key。原地改措辞，18 份翻译会继续断言旧含义直到有人发现。

## 构建

```sh
./gradlew :manager:assembleDebug   # APK
./gradlew :zygisk:zipDebug         # 含它的模块 zip
./gradlew ktfmtFormat              # 格式化为 ktfmt；CI 不检查
```

版本号是 `git rev-list --count refs/remotes/origin/master`，所以分支构建与 master 构建可能同号；`module.prop` 与状态页带构建戳，常是在设备上区分两个构建的唯一手段。它同时说明构建从哪来：`93d66473-JingMatrix-Vector` 是 CI 构建，裸 `93d66473` 是本地构建，`93d66473+thinkpad` 表示工作区不干净。

Debug 构建多一个启动 activity——带脚本化设备状态的 demo 模式，位于 `src/debug`、release 构建中不存在，所以不能用来让 release 报告一个健康的框架。这也意味着 `monkey -c LAUNCHER` 会随机挑二者之一：

```sh
adb shell am start -n org.matrix.vector.manager/.ui.MainActivity
```

## 与 manager-ui 的分工

`manager-ui` 是可复用的、与后端无关的 Compose 层，同时被 Vector 的管理器与 LSPatch 的管理器消费（经 composite-build 替换 `vector:manager-ui`）。它持有面板头、搜索框、氛围背景、主题种子、store HTML 渲染，以及共享网络栈（唯一的 OkHttp client、DoH 解析器及其状态区块）。详见 [manager-ui](./manager-ui)。

## 模块结构

```mermaid
graph TD
    APP["ui/MainActivity.kt<br/>单 Activity 入口"]:::entry
    LOC["di/ServiceLocator.kt<br/>binder 到达与状态流"]:::core
    IPC["ipc/DaemonClient.kt<br/>IManagerService 门面"]:::core
    DATA["data/repository/<br/>各 Repository"]:::ui
    SCR["ui/screens/<br/>各功能屏"]:::ui
    UI["manager-ui<br/>共享 Compose 层"]:::ext

    APP --> SCR
    SCR --> DATA
    DATA --> IPC
    SCR --> UI
    APP --> LOC
    LOC --> IPC

    classDef entry fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef core fill:#3a2a10,stroke:#e8a838,color:#ffd9b0
    classDef ui fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
    classDef ext fill:#1a2030,stroke:#6b7689,color:#cdd6e3
```

## 关键包

| 包 | 职责 |
| :--- | :--- |
| `ui/` | `MainActivity`、`VectorApp`、各 screen、components |
| `ipc/` | `DaemonClient`（全部 AIDL 调用）、`PackageBroadcasts`、`InstallResult` |
| `data/repository/` | `ModuleRepository`、`AppRepository`、`RepoRepository`、`SettingsRepository`、`ModuleInstaller` 等 |
| `data/log/` | `LogFile`、`LogFormat`、`CrashRecorder` |
| `di/` | `ServiceLocator` |

## 与框架的关系

管理器运行在宿主进程里，通过 daemon 提供的 [`IManagerService`](../aidl/imanagerservice) 操控全局状态。它本身不做 Hook，只是管理界面。寄生注入机制见 [Zygisk 模块 · 寄生式管理器](../../architecture/zygisk#寄生式管理器与身份移植)。

## 子文档

类级参考见 [类参考 · manager](../classes/manager-entry) 起的系列页。

## 旧 app 模块的文档

v2.2 之前 `app` 模块（Java + AndroidX/Material Components，单 Activity + 多 Fragment）是管理器。它的类级文档仍保留在 [类参考 · app](../classes/app-activity)，其中的源码链接固定在删除前最后一个提交 `29dd7f79` 上，因为那些文件已不在 `master`。
