# 📡 IFrameworkService

被注入进程报到成功后拿到的**框架服务**。进程借此取回自己的模块、偏好路径、管理器 APK 与管理器服务 binder。

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IFrameworkService.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IFrameworkService.aidl)
> 包：`org.matrix.vector.ipc` · 实现：[`daemon/src/main/kotlin/org/matrix/vector/daemon/ipc/FrameworkService.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/ipc/FrameworkService.kt)

## 方法

```aidl
boolean isLogMuted();
List<LoadedModule> getLegacyModules();
List<LoadedModule> getModules();
String getPrefsPath(String packageName);
@nullable ParcelFileDescriptor openManagerApk();
@nullable IBinder requestManagerService();
void attachProcessChannel(IProcessChannel channel);
```

| 方法 | 说明 |
| :--- | :--- |
| `isLogMuted` | 用户是否要求框架在日志里保持安静。**故意不鉴权**——它只泄露一个全局布尔 |
| `getLegacyModules` | 本进程作用域内的 legacy（de.robv）模块 |
| `getModules` | 本进程作用域内的 libxposed 模块。**回答它同时使本进程成为这些模块的热重载目标** |
| `getPrefsPath` | 某模块的 XSharedPreferences 应去哪找 |
| `openManagerApk` | 管理器 APK，签名校验通过后以只读打开；缺失或校验失败返回 null |
| `requestManagerService` | 本进程若是管理器宿主，返回其服务 binder；其余几乎所有进程都是 null |
| `attachProcessChannel` | 把 Daemon 回调本进程所需的通道交出去 |

## 鉴权模型

**每个带有调用方信息的回答都用 `Binder.getCallingUid() / getCallingPid()` 对照报到时建立的进程登记表鉴权**，所以调用方只能以自己的身份行事。唯一例外是 `isLogMuted`——它在进程尚未有任何可被鉴权的身份之前就被问起。

## getModules 与热重载目标的因果关系

回答 `getModules` 就是登记热重载目标。Daemon 由此知道"我把模块 M 供给了进程 P"，这已是 `getRunningTargets()` 所需的全部，事后无需回报。

这是刻意的：从被注入进程发起的注册调用推导目标，正是第一次尝试热重载时 system_server 不可达的原因——system_server 在 Daemon 的模块缓存存在之前就加载了模块，任何需要查该缓存的注册都会失败并被吞掉。

## attachProcessChannel：不能改成 oneway

```aidl
void attachProcessChannel(IProcessChannel channel);
```

在框架引导期调用一次，早于任何模块加载，且**不携带任何模块身份**——所以它不依赖 Daemon 模块缓存已就绪，这正是它解决了 system_server 问题的原因。Daemon 把通道登记在它已鉴权的 `(uid, pid)` 下，进程只能附上自己的通道。

> [!IMPORTANT]
> **不是 oneway，且不得改成 oneway。** binder 驱动只为同步事务记录发起线程（`binder_transaction()` 仅在 `TF_ONE_WAY` 清零时才设 `t->from`），异步调用到达时 euid 正确但 `getCallingPid()` 为 **0**。Daemon 的进程登记表以 `(uid, pid)` 为键，改成 oneway 会让每次 attach 都鉴权失败，症状是之后每次热重载都以 "no hot reload entry point" 答 UNSUPPORTED。

## 事务号是隐式的

同 `IVectorDaemon`：新方法只能追加，插在中间会重排其后的编号；Daemon 与被注入进程由同一个 zip 保证一致。

## 相关

- [IVectorDaemon](./ivectordaemon) — 报到入口
- [IModuleService](./imoduleservice) · [IProcessChannel](./iprocesschannel)
- [数据模型](./models)
