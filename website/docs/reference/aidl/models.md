# 📦 AIDL 数据模型

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/`](https://github.com/android-security-engineer/Vector-skills/tree/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc) · [`services/manager-service/src/main/aidl/org/matrix/vector/ipc/`](https://github.com/android-security-engineer/Vector-skills/tree/master/services/manager-service/src/main/aidl/org/matrix/vector/ipc)
> 这些 parcelable 与接口**同包**，从 v2 起不再有独立的 `models/` 子目录。

## 清单

| parcelable | 定义处 | 字段 |
| :--- | :--- | :--- |
| `LoadedModule` | daemon-service | packageName · appId · versionCode · apkPath · code · applicationInfo · service |
| `ModuleCode` | daemon-service | preLoadedDexes · moduleClassNames · moduleLibraryNames · legacy · targetApiVersion · autoHotReload · exceptionPassthrough · nativeLibraryDir |
| `HotReloadOutcome` | daemon-service | status · message · refused · generationChanged |
| `ScopeEntry` | manager-service | packageName · userId |
| `DeviceUser` | manager-service | id · name |
| `ModuleLoadFailure` | manager-service | packageName · reason |

## LoadedModule

Daemon 交给某个被注入进程的一个模块：它是谁、要跑的代码、以及模块自身 API 调用回到 Daemon 的通道。

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `packageName` | `String` | 模块 app 的包名，也是模块在各处的身份 |
| `appId` | `int` | 模块 app 的 app id（去掉用户部分的 uid） |
| `versionCode` | `long` | 模块 app 的版本号，`PackageManager` 报告不来时为 `0`。**`0` 表示未知而非很旧**，不能凭它把一个目标报成 STALE |
| `apkPath` | `String` | 模块 APK 路径，用于构建原生库搜索路径 |
| `code` | `ModuleCode` | 要加载的那一代代码 |
| `applicationInfo` | `ApplicationInfo` | 模块 app 自己的 ApplicationInfo。**随包携带**——接收方通常取不到：它是以被注入的那个 app 的身份跑的，而 system_server 在 `PackageManager` 发布之前就被供给 |
| `service` | `IModuleService` | 模块 `XposedInterface` 的远程偏好/远程文件调用所经之处 |

它同时也是热重载的载荷：`IProcessChannel#hotReload` 为一个进程已经有的模块再送一个，进程做的就是把代换掉。

## ModuleCode

一个模块的**一代可执行代码**，由 Daemon 从模块 APK 里读出。命名按"它是什么"而非"它从哪来"——dex 已在共享内存里，入口列表来自 `META-INF/xposed/`，另有两位是从 `module.prop` 读出的策略。

| 字段 | 说明 |
| :--- | :--- |
| `preLoadedDexes` | dex 文件，只读映射。由接收方消费（映射进 class loader 后关闭），所以新一代需要另一套 |
| `moduleClassNames` | Java 入口类全名，来自 `META-INF/xposed/java_init.list`（legacy 模块则是 `assets/xposed_init`）。API 要求至少一个，且**热重载只对恰好声明一个**的模块成立 |
| `moduleLibraryNames` | 要对其调用 `native_init` 的原生库，来自 native_init.list |
| `legacy` | 是否由 `assets/xposed_init` 选中，而非 targetApiVersion |
| `targetApiVersion` | `module.prop` 的 `targetApiVersion` 原样，缺失或不可解析时为 `0`。带入进程是因为 API 102 有一条规则只能在那里执行 |
| `autoHotReload` | `module.prop` 的 `autoHotReload`：重装模块 app 时是否向已在运行它的进程**提议**热重载。是提议不是命令，运行中的模块仍由 `onHotReloading` 决定 |
| `exceptionPassthrough` | `module.prop` 的 `exceptionMode`，由 Daemon 归一化。`false`（缺省键解析出的值）是 PROTECTIVE |
| `nativeLibraryDir` | Daemon 为本模块暂存原生库的位置，只给唯一不能从 APK 映射它们的进程：`/data/app` 是 apk_data_file，system_server 可读写映射但不可执行 |

> `module.prop` 的 `minApiVersion` **刻意不带**：API 把这个检查交给模块自己（`XposedInterface#getApiVersion()`），管理器显示所需的内容自己读 `module.prop`，这里的副本没有读者。

## HotReloadOutcome

被注入进程在尝试热重载后回报的东西。**三个字段而非一个状态**，因为 API 的编码在两处有损，而这两处损失模块 app 都无法恢复。

| 字段 | 说明 |
| :--- | :--- |
| `status` | `IXposedService.HOT_RELOAD_*` 之一，原样透传，模块与模块 app 之间无需重新编码 |
| `message` | 框架的诊断；为 null 表示没什么可说——即成功，恰好也只有一种失败会这样 |
| `refused` | **仅当** `onHotReloading` 返回 `false` 时为 true。它让 Daemon 能为真正的拒绝保留 null message，同时给其他所有失败（包括不带 message 的模块异常）补上一条 |
| `generationChanged` | 进程**确实已换代**时为 true，与 `status` 说什么无关。`onHotReloaded` 在换代提交后才调用，所以它抛异常会报 FAILED 而进程已在跑新代码；Daemon 仍必须记下新版本，否则 `getRunningTargets()` 会一直指着一个已不再加载的代 |

## ScopeEntry

模块作用域的一行：模块要注入哪个 app，以及哪个用户的副本。

| 字段 | 说明 |
| :--- | :--- |
| `packageName` | 要注入的 app。`system` 不是包名，而是系统框架，且是不属于任何用户的唯一目标 |
| `userId` | 指哪个已安装副本。是**目标**的用户，不是模块的：一个模块对整台设备只有一个包名、一个 APK、一套作用域。`packageName` 是系统框架时，此处写入值一律存为 `0` |

> 旧名 `Application` 既没说清它是作用域，又与 `android.app.Application` 冲突。
> `userId` 归一化而非拒绝，是为了兼容旧管理器写出的备份（它把框架记在模块自己的用户下）。

## DeviceUser

设备上的一个 Android 用户或配置，缩到管理器要显示的部分。

| 字段 | 说明 |
| :--- | :--- |
| `id` | 用户 id，作用域与包可见性都以它为键。`0` 是设备主用户。不连续、不受用户数量限制 |
| `name` | 平台对该用户的称呼，原样显示。**显示文本，不是可解析字段**——既不唯一也不稳定 |

> 旧名 `UserInfo` 与平台隐藏类 `android.content.pm.UserInfo` 重名。只留两个字段是刻意的：平台类型还有 flags、创建时间、配置组、图标路径，管理器都不读。

## ModuleLoadFailure

用户打开了、但框架加载不了的一个模块，以及原因。

| 字段 | 说明 |
| :--- | :--- |
| `packageName` | 模块 app 包名 |
| `reason` | `MODULE_LOAD_NO_APK=1` / `MODULE_LOAD_UNUSABLE=2` / `MODULE_LOAD_UNSUPPORTED_API=3`。**永不为 0**——0 是未写入的 parcel 会读到的值，留着不占用就能让"Daemon 没回答"不被当成一个诊断 |

只有失败被描述；不在列表里就是其余所有模块的答案（已加载，或本就关闭）。

## 相关

- [索引](./) · [IVectorDaemon](./ivectordaemon) · [IFrameworkService](./iframeworkservice)
