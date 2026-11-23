# 📡 IVectorDaemon

Daemon 的**前门接口**。被 zygote 特化出来的进程通过 zygisk 桥接拿到这个 binder，向 Daemon 报到并索取属于自己的框架服务。

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IVectorDaemon.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IVectorDaemon.aidl)
> 包：`org.matrix.vector.ipc` · 实现：[`daemon/src/main/kotlin/org/matrix/vector/daemon/VectorService.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/VectorService.kt)

## 这个 binder 是怎么到的

它**不注册到 servicemanager**。zygisk 原生模块拦截 `Binder.execTransact`，Daemon 对任意 binder 发起一次带魔术码的事务（`BRIDGE_TRANSACTION_CODE`，即 `_VEC`），原生侧截获后把 Daemon 的 `IVectorDaemon` 推给当前进程。所以 lookup 是无意义的——它是被塞过来的。

## 方法

```aidl
@nullable IFrameworkService attachProcess(int uid, int pid, String processName,
                                          IBinder processLifeToken);

oneway void dispatchSystemServerContext(in IBinder activityThread, in IBinder activityToken);

boolean preStartManager();
```

| 方法 | 标记 | 说明 |
| :--- | :--- | :--- |
| `attachProcess` | — | 进程向 Daemon 报到，索取该进程专属的 `IFrameworkService`；`null` 表示不注入 |
| `dispatchSystemServerContext` | `oneway` | system_server 把 `ActivityThread` 与 activity token 交给 Daemon |
| `preStartManager` | — | 请 Daemon 提前拉起管理器，返回是否受理 |

### attachProcess

```kotlin
override fun attachProcess(uid: Int, pid: Int, processName: String, heartBeat: IBinder): IFrameworkService?
```

实现顺序（`VectorService.kt`）：

1. `Binder.getCallingUid() != 1000` → 记 `Unauthorized attachProcess call`，返回 `null`。
2. `FrameworkService.hasRegister(uid, pid)` 已注册过 → 返回 `null`（重复报到被拒）。
3. 构造 `ProcessScope(processName, uid)`：
   - `ManagerService.tryRegisterManagerProcess(pid, uid, processName)` 命中管理器进程 → 放行；
   - 否则 `ConfigCache.shouldSkipProcess(scope)` 为真（不在任何模块作用域）→ 返回 `null`，记日志 `Skipped`。
4. `FrameworkService.registerHeartBeat(...)` 成功 → 返回 `FrameworkService` 单例；失败 → `null`。

#### 参数

| 参数 | 类型 | 含义 |
| :--- | :--- | :--- |
| `uid` | `int` | 进程 uid，Daemon 会从 binder 调用重新推导 |
| `pid` | `int` | 进程 id |
| `processName` | `String` | Android 进程名，模块作用域正是以它为键 |
| `processLifeToken` | `IBinder` | 调用进程持有的裸 Binder，**仅**用于 `linkToDeath`；调用方必须保持强引用（原生侧取 JNI global ref），被回收看起来与进程死亡完全一样 |

#### `null` 的四种情形

返回值 `null` 是常态，且调用方**无法区分**下列四种——因为对任何一种，它能做的事都一样：

| 情形 | 说明 |
| :--- | :--- |
| 非 uid 1000 发起 | 被拒绝 |
| 该 `(uid, pid)` 已报到过 | 重复注册 |
| 该进程不在任何模块作用域内 | 绝大多数进程走这条 |
| 注册本身失败 | `registerHeartBeat` 返回 false |

被回答 `null` 的进程就是继续不注入地跑下去。

### dispatchSystemServerContext

`oneway`。system_server 把它自己的 `ActivityThread`（`IApplicationThread`）和 activity token 交给 Daemon，使 Daemon 获得 startActivity 等系统级能力。

参数均标 `in`：`activityThread`（`IBinder`）、`activityToken`（`IBinder`）。`activityThread` 为 null 时不设 appThread；两者都允许 null。`oneway` 保证 system_server 不阻塞。

副作用：`SystemContext.appThread` / `token` 落地 → `registerReceivers()`（包变更、启动完成、UID observer 等）→ 若 `VectorDaemon.startedAfterSystemServer` 则强制 `dispatchBootCompleted()`。

### preStartManager

`preStartManager() = ManagerService.preStartManager()`：只置预启动标志，真正拉起发生在其后管理器进程报到时——那时 `pendingManager` 被消费，Daemon 据此认出寄生管理器。

## 事务号是隐式的

与 `IFrameworkService` 同理：Daemon 与调用它的 zygisk 桥来自**同一个 zip**，永远是同一构建，没有跨版本存活的同伴。新方法只能**追加**，插在任何位置都会重排其后的所有编号。对照 `IManagerService` 用显式编号——管理器 APK 可以独立安装，会活得比一次刷机更久。

## 调用时序

```mermaid
sequenceDiagram
    participant Z as Zygote/system_server
    participant N as Zygisk 桥
    participant V as VectorService<br/>(Daemon)
    participant CC as ConfigCache
    participant FS as FrameworkService

    Z->>N: fork 出新进程
    N->>V: 魔术码事务（_VEC）
    V-->>N: IVectorDaemon binder
    Z->>V: attachProcess(uid, pid, name, lifeToken)
    V->>V: 校验 callingUid == 1000
    V->>FS: hasRegister(uid, pid)?
    FS-->>V: false
    V->>V: tryRegisterManagerProcess 或 shouldSkipProcess
    alt 不在作用域
        V-->>Z: null（不注入）
    else 在作用域
        V->>FS: registerHeartBeat(...)
        FS-->>V: true
        V-->>Z: IFrameworkService
    end
```

## 相关

- [IFrameworkService](./iframeworkservice) — 报到后拿到的框架服务
- [索引](./) · [数据模型](./models)
