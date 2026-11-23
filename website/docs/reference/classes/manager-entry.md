# manager · 入口与 binder 握手

> 📂 [`manager/src/main/kotlin/org/matrix/vector/manager/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager)
> 🚀 进程入口 · `Constants` 握手点 · `ServiceLocator`

## 三个文件的分工

| 文件 | 职责 |
| :--- | :--- |
| [`Constants`](#constants) | 框架通过反射唯一能摸到的入口：`setBinder(IBinder)`，以及全 app 唯一的日志 tag |
| [`ui/MainActivity`](#mainactivity) | 唯一 Activity：装 splash、挂 `ServiceLocator`、装主题与本地化、处理深链 |
| [`di/ServiceLocator`](#servicelocator) | 手写的服务定位（刻意不用 DI 框架）：binder 状态流、各 Repository、网络栈 |
| [`Logging`](#logging) | `logE`/`logW`/`logI`，全部走 `Constants.TAG` |

## Constants

框架从被注入的 dex 里**反射加载** `<managerPackage>.Constants` 并调用静态 `setBinder(IBinder)`。本 APK 里没有任何东西调用它，所以 R8 必须在 `proguard-rules.pro` 里保留类和这个方法。

> 改名类或方法 → 握手在运行时静默断掉，**任何地方都没有编译错误**。应用只是启动起来就报告没有框架。

### 为什么先问 descriptor

```kotlin
val theirDescriptor = runCatching { binder.interfaceDescriptor }.getOrNull()
if (theirDescriptor != null && theirDescriptor != IManagerService.DESCRIPTOR) {
    logE("ipc: the daemon speaks $theirDescriptor, this manager speaks ...; refusing to bind")
    ServiceLocator.bindMismatch(theirDescriptor)
    return false
}
```

接口的全限定名就是它的 binder descriptor，而管理器 APK 可以比推 binder 的框架更旧或更新（`getManagerApk` 正是为了让管理器能作为普通应用安装，已安装副本会活过之后每次刷机）。

这种不匹配本身**不会响**：`Stub.asInterface` 不检查任何东西就给任意 binder 套上代理，binder 还活着所以 `isBinderAlive()` 一直答 true，随后的每个事务都从 daemon 的 `enforceInterface` 抛出 `SecurityException`——于是每个界面都画成一个什么都不答的框架。所以先问这一句。

**这一问按构造免检**：`INTERFACE_TRANSACTION` 位于 `FIRST_CALL_TRANSACTION..LAST_CALL_TRANSACTION` 之外，而生成的 dispatcher 只对那个区间校验接口 token，所以跨任何不匹配都能被回答。它仍然可能抛（远程调用，daemon 可能在推送与此刻之间死了），而**抛不等于不匹配**——落到绑定，由下面的 `linkToDeath` 报告死亡。

### descriptor 对上 ≠ 内容对上

descriptor 相同只说明两端对这个接口**叫什么**有共识，不说明里面**有什么**。事务号按声明顺序分配，所以版本握手（`getProtocolVersion`）是第二道闸。

### TAG

`const val TAG = "VectorManager"`——**不是随手定的**。`logcat.cpp` 把任何以 `Vector` 开头的 tag 路由进 daemon 的 **verbose** 流，所以开着详细日志时，这里的每一行都会出现在 Verbose 标签页、并随 zip 导出。文件级局部 tag 是普通 Android 实践，但在本 app 里会落到无处——**这个 app 里一个都没有**。

## MainActivity

```mermaid
sequenceDiagram
    participant P as 平台
    participant A as MainActivity
    participant S as ServiceLocator
    P->>A: onCreate
    A->>A: installSplashScreen()（必须先于 super）
    A->>A: enableEdgeToEdge()
    A->>S: attach(this)（幂等）
    A->>S: prefetch()
    A->>A: LaunchShortcut.update(this)
    A->>A: DeepLink.offerFromCreate(intent)
    A->>A: watchSecondaryButton()
    A->>A: setContent { VectorTheme { SplashGate { VectorApp() } } }
```

几个非显然的约束：

| 位置 | 约束 |
| :--- | :--- |
| `installSplashScreen()` | **必须先于 `super.onCreate`**，否则系统 splash 与 Compose splash 之间会闪一帧无主题的界面 |
| `ServiceLocator.attach` | 幂等；无论 `Constants.setBinder` 是否已发生都安全 |
| `prefetch()` | 放这里而不是放需要它的面板里——splash 是应用本来就要花掉的死时间 |
| `DeepLink.offerFromCreate` | **不能用 `savedInstanceState == null` 守卫**。寄生模式下 zygisk hooker 自己保存/恢复 activity 状态，所以一个由通知启动的 activity 是**带着** bundle 到达的，无法靠它把自己和旋转区分开——那个显而易见的守卫会恰好跳过最要紧的那次启动 |
| `onNewIntent` 里的 `setIntent` | 不是记账。平台让 `getIntent()` 一直回答本 activity **创建时**的那个 intent，不调它，之后每次重建都会重新提议**第一个**通知的模块 |
| `onDestroy` + `isFinishing` | `DeepLink` 是 object，它记住的目标会活过 activity。配置变化也会销毁 activity，在那里忘记会让重建时的重放 intent 直接通过 |

> 寄生模式下 `launchMode` 用的是**宿主**的 `ActivityInfo`（`ParasiticManagerSystemHooker` 只改了进程名、主题、flags），所以 `onNewIntent` 可能永远不会跑。这就是为什么深链的判断不能依赖"哪个回调跑了"——由 `DeepLink` 判断目标本身，两条路径都通到那里。

## ServiceLocator

手写的服务定位，**刻意不用 DI 框架**。管理器正常是**寄生**运行的，`AndroidManifest.xml` 从不被安装，所以那里声明的一切在运行时都不存在——没有 `ContentProvider`，因此没有 `androidx.startup`，也没有保证存在的自定义 `Application`。任何通过 `InitializationProvider` 自初始化并静默永不运行。所以一切都**显式且惰性**地初始化。

初始化顺序同样不固定：daemon 可能在 activity 存在之前调用 `Constants.setBinder()`，activity 也可能在任何 binder 到达之前启动。`attach` 与 `bind` 都幂等、两种顺序都安全，**没有任何一处会因为另一半还没发生而抛异常**。

### 关键成员

| 成员 | 说明 |
| :--- | :--- |
| `appScope` | `SupervisorJob() + Dispatchers.Default`，活过配置变化 |
| `service: StateFlow<IManagerService?>` | daemon binder 作为可观察状态。Repository **收集**它而不是被 setter 捅一下，所以迟到的 binder 或重连会让它们重读 |
| `peerMismatch: StateFlow<String?>` | 有 binder 到达**却**被拒时的说明（descriptor 不符 / 协议版本不符）。普通情形（含"根本没有 daemon"）为 null |
| `daemon` | `DaemonClient(service)` |
| `http` / `dns` | 来自 `HttpClientFactory.create(context, settings)` 的共享网络栈 |
| `settings` / `modules` / `apps` / … | 各 Repository，全部 `by lazy` |

> `peerMismatch` 与"没有 daemon"必须分开渲染：binder 活着、框架明明在跑，不区分的话每个界面都会把它画成一个什么都不答的东西。它的取值是**给日志看的文本、给页头看的标记**，不是用来分支的东西——两种情形读者能做的反应完全一样。

## Logging

`logE` / `logW` / `logI` 持有 `Constants.TAG`。什么内容说什么、用哪个级别，约定写在它们身上。

## 构建产物

| 任务 | 产物 |
| :--- | :--- |
| `./gradlew :manager:assembleDebug` | `manager.apk` |
| `./gradlew :zygisk:zipDebug` | 含它的模块 zip |

版本号 = `git rev-list --count refs/remotes/origin/master`。构建戳说明构建从哪来：`93d66473-JingMatrix-Vector`（CI）、`93d66473`（本地干净）、`93d66473+thinkpad`（工作区不干净）。

## 相关

- [manager 模块总览](../modules/manager)
- [manager · ipc](./manager-ipc) · [manager · data](./manager-data) · [manager · ui](./manager-ui-screens)
- [IManagerService · AIDL 契约](../aidl/imanagerservice)
