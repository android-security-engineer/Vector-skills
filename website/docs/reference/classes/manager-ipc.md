# manager · ipc 包

> 📂 [`manager/src/main/kotlin/org/matrix/vector/manager/ipc/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager/ipc)
> 📡 Binder 调用的唯一出口 · 包变更监听 · 安装会话

## 包职责

管理器的所有跨进程动作都在这里收口。界面层不直接碰 `IManagerService`，只经 [`DaemonClient`](#daemonclient) 的方法；包安装/卸载的事件、安装会话的建立与结果也在这里归一化成 Kotlin 结构。

## 文件清单

| 文件 | 说明 |
| :--- | :--- |
| [`DaemonClient`](#daemonclient) | 每个 daemon 调用，包成挂起函数并返回 `Result` |
| [`PackageBroadcasts`](#packagebroadcasts) | 4 个包广播 → `Flow<PackageEvent>` |
| [`InstallResult`](#installresult) | `PackageInstaller` 会话 + `INSTALL_REPLACE_EXISTING` 的寄生模式坑 |

```mermaid
classDiagram
    class DaemonClient {
        -serviceState: StateFlow~IManagerService?~
        +service: IManagerService?
        +isAlive: Boolean
        -runIpc(block) Result~T~
        +setModuleEnabled(pkg, enable) Result~Boolean~
        +getModuleScope(pkg) Result~List~ScopeEntry~~
        +getModuleLoadFailures() Result~Map~String,Int~~
        +startActivityAsUser(intent, userId, noUserSwitch) Result~Int~
    }
    class PackageEvent {
        <<sealed>>
    }
    PackageEvent <|-- Added
    PackageEvent <|-- Removed
    PackageEvent <|-- Changed
    DaemonClient --> IManagerService : 包装
```

## DaemonClient

```kotlin
class DaemonClient(private val serviceState: StateFlow<IManagerService?>)
```

Binder 事务是同步的，对面的 daemon 可能慢、忙或已死，所以**没有一次调用可以在画界面的线程上发生**。

### runIpc：唯一的执行路径

```kotlin
private suspend fun <T> runIpc(block: (IManagerService) -> T): Result<T> =
    withContext(Dispatchers.IO) {
        val binder = service                       // 只读一次
        if (binder == null || binder.asBinder()?.isBinderAlive != true) {
            return@withContext Result.failure(IllegalStateException("Daemon is not active"))
        }
        try { Result.success(block(binder)) }
        catch (e: Exception) { logW("ipc: daemon transaction failed", e); Result.failure(e) }
    }
```

三个非显然的决定：

1. **binder 只读一次**。它来自一个 daemon 可能在底下改动的 `StateFlow`——先验一个值是否活着、再调另一个，就是在和 daemon 死亡赛跑。
2. **catch 刻意宽泛**。`SecurityException`、`IllegalArgumentException`、以及解包大 `ParcelableListSlice` 时抛的 `RuntimeException` 都会到这里；任何一条逃出去都会让调用方协程失败——对 `viewModelScope` 里的未处理失败来说就是进程崩溃。
3. **返回 `Result` 而不是抛异常**。不可达或拒绝的 daemon 是调用方**可以渲染的一个值**。

### 返回值的坑（在文档里反复出现）

| 坑 | 后果 | 正确处理 |
| :--- | :--- | :--- |
| 代理对未实现的事务返回**默认值**而不抛 | `0` / `null` / 空 与真实回答无法区分 | 先读 `getProtocolVersion` |
| 调用成功 ≠ 调用做了事 | 若干方法返回 `boolean` 供 daemon 拒绝 | 检查返回值 |
| `getModuleScope` 返回 `null` | 那是框架伪模块（没有作用域），**不是空作用域** | 转成 `Result.failure`，别写回空列表 |
| `startActivityAsUser` 返回启动码 | 不是扁平 `true` | 0..99 才算成功（`isStartResultSuccessful` 的区间，@hide 所以写死） |

### findAppUi / openAppUi

找"这个包应该打开哪个 Activity"，三类按序：模块声明的 Xposed settings category（模块作者写给自己的配置屏）→ `CATEGORY_INFO`（有值得打开的屏、但刻意不进启动器，这是模块的常见形态）→ `CATEGORY_LAUNCHER`。

全程**以该包自己的用户身份**、**经 daemon 解析**——管理器自己的 `PackageManager` 看不到另一个配置文件的 Activity。

`companionFirst` **刻意不给默认值**：问"有没有配套屏"的调用方和打开它的调用方必须是同一个问题，否则管理器会给出一个解析到空处的按钮。

`openAppUi` 用解析到的 `ActivityInfo` 的 `FLAG_SHOW_FOR_ALL_USERS` 决定是否抑制 daemon 的用户切换。

## PackageBroadcasts

`Context.packageEventsFlow(): Flow<PackageEvent>`，四种广播归一：

| 广播 | 事件 |
| :--- | :--- |
| `ACTION_PACKAGE_ADDED` / `ACTION_PACKAGE_REPLACED` | `Added(pkg, userId)` |
| `ACTION_PACKAGE_REMOVED` | `Removed(pkg, userId, fullyRemoved)` |
| `ACTION_PACKAGE_CHANGED` | `Changed(pkg, userId)` |

要点：

- **接收器只在 flow 被收集期间存在**（`callbackFlow` + `awaitClose`）。`ServiceLocator` 在活到进程结束的作用域上收集它，这才是管理器的列表不会变旧的原因。
- **只覆盖本进程自己的用户**。工作配置或次要用户里的安装不会送到这里，它们走 `daemonPackageEventsFlow()`，两者一起收集。
- **一次更新会产生 REMOVED（旧副本）、ADDED（带 `EXTRA_REPLACING`）、REPLACED**。后两个说的是同一件事（包现在装好了），都映射成 `Added`，重复对收集方只意味着一次多余的重算。

## InstallResult

`PackageInstaller.SessionParams.requestReplaceExisting()`——把 `installFlags` 或上 `INSTALL_REPLACE_EXISTING`。

### 为什么需要这一行

`MODE_FULL_INSTALL` 并不表示这个。**寄生模式下也没有别的东西表示它**：

- `PackageInstallerService.createSessionInternal` 对普通调用方自己会设这个标志，但走的是 `SHELL_UID` / `ROOT_UID` 的另一支，那一支加 `INSTALL_FROM_ADB` 而**不**补这个标志。
- `pm install` 在自己的参数解析里设它，所以 adb 安装仍然会替换、`-r` 被接受并忽略。
- 框架 API 的调用方得不到这种照顾。而在宿主下，管理器**就是那个 uid**。

结果：`PackageManagerService` 把设备已有的模块当成首次安装，以 `INSTALL_FAILED_ALREADY_EXISTS` 失败。这支代码从 API 27（本应用的下限）到 AOSP main 读法相同——所以**经 store 更新模块在寄生模式下从来没成功过**，经宿主更新已安装的管理器同样。

独立模式下这行什么也不改（平台在会话存在之前就已设好标志），所以设不上只值得一条警告。字段是 `@hide` 但灰名单（`@UnsupportedAppUsage` 无 `maxTargetSdk`），所以反射在两种模式下都被允许，而不只在平台签名的宿主下。

## 相关

- [manager · 入口](./manager-entry) · [manager · data](./manager-data)
- [IManagerService · AIDL 契约](../aidl/imanagerservice)
