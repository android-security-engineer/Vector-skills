# Hook 动态广播接收器

> 应用常通过 `registerReceiver` 动态注册 BroadcastReceiver。本配方讲解 Hook 动态注册调用与广播分发的模式。源码参考 [`daemon/.../VectorService.kt::registerReceivers`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/VectorService.kt) 的真实 IntentFilter 用法。

## 常见场景

- 监控目标应用注册了哪些广播
- 拦截某广播不让目标收到
- 在目标注册的 receiver 上追加处理

## Hook registerReceiver 调用

拦截 `Context.registerReceiver`，审计目标注册的 IntentFilter：

```java
XposedHelpers.findAndHookMethod(
    Context.class,
    "registerReceiver",
    BroadcastReceiver.class, IntentFilter.class,
    new XC_MethodHook() {
        @Override
        protected void beforeHookedMethod(MethodHookParam param) {
            IntentFilter filter = (IntentFilter) param.args[1];
            XposedBridge.log("registerReceiver actions:");
            for (String action : filter.getActionList()) {  // 见各版本 API
                XposedBridge.log("  " + action);
            }
        }
    }
);
```

> `registerReceiver` 有多个重载（带 flags、带 UserHandle 等），需按目标调用的重载精确匹配参数类型。Vector 自身在 `VectorService.registerReceivers` 用 `registerReceiverCompat` 注册了 configuration/uid_removed/locked_boot_completed 等多个 filter。

## 真实 IntentFilter 示例（来自 Vector 自身）

| Filter | Action |
|--------|--------|
| configFilter | `ACTION_CONFIGURATION_CHANGED` |
| uidFilter | `ACTION_UID_REMOVED` |
| bootFilter | `ACTION_LOCKED_BOOT_COMPLETED`（SYSTEM_HIGH_PRIORITY） |
| openManagerFilter | `NotificationManager.openManagerAction` |
| moduleScopeFilter | `NotificationManager.moduleScopeAction`（dataScheme=module） |

## 流程

```mermaid
sequenceDiagram
    participant App as 目标应用
    participant Ctx as Context
    participant V as Vector Hook
    participant Sys as 系统 AMS
    App->>Ctx: registerReceiver(receiver, filter)
    Ctx->>V: beforeHookedMethod
    V->>V: 审计/改 filter
    V->>Ctx: 放行或替换
    Ctx->>Sys: 注册到 AMS
    Sys->>App: 广播送达 receiver
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| `registerReceiver` 重载多 | 按 `XposedBridge` log 确认目标调用的重载再 Hook |
| exported receiver 安全限制（Android 13+） | 注意 `RECEIVER_EXPORTED`/`RECEIVER_NOT_EXPORTED` flags |
| 改 filter 后目标收不到预期广播 | 替换前保留原 action |
| 静态 receiver（manifest 注册）不在本配方范围 | 静态 receiver 需 Hook `PackageManager` 解析 |

## 深入阅读

- [模块广播通信](./broadcast-module) — 模块与管理器间通信
- [Hook API](../developer/hook-api) — 基础 Hook 用法
- [reference · daemon/VectorService](../reference/classes/daemon/vector-service)

---

- [← 🌐 Hook OkHttp 网络栈](./network-hook-okhttp) · [📦 运行时动态加载 DEX](./dynamic-dex-loading) →
