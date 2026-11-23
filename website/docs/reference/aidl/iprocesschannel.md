# 📡 IProcessChannel

Daemon **反向调用**被注入进程的唯一入口——驱动模块的生命周期。

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IProcessChannel.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IProcessChannel.aidl)
> 包：`org.matrix.vector.ipc`

## 方法

```aidl
oneway void hotReload(String modulePackageName, in Bundle extras, in LoadedModule module,
                      IHotReloadOutcomeReceiver receiver) = 1;
```

### hotReload

在已运行的模块上加载新一代代码，结果经 `receiver` 带回。

| 参数 | 含义 |
| :--- | :--- |
| `modulePackageName` | 要替换哪个已加载模块 |
| `extras` | 模块 app 传给 `hotReloadModule` 的内容，以 `HotReloadingParam#getExtras` 到达旧代码；Daemon 在 `autoHotReload` 上自行发起时为 null |
| `module` | 要加载的那一代（`LoadedModule`） |
| `receiver` | 结果回调，见 [`IHotReloadOutcomeReceiver`](#ihotreloadoutcome) |

**oneway，且结果走带外回调**——因为这会执行旧代码的 `onHotReloading` 与新代码的 `onHotReloaded`，都是模块代码，耗时无上界。同步形式会占住一个 Daemon 线程那么久；更糟的是，若模块永不返回，目标会永远停在 RELOADING（binder 自身没有超时）。超时由 Daemon 自己供给。

## 为什么不是通用控制面

指向这个方向的接口只有两个（另一个是 `IRemotePreferenceCallback`，它只携带偏好差分）。它驱动模块生命周期，所以被刻意限制为不是通用控制面：被 Hook 的进程以 app 身份运行，这里若更宽泛，app 自己就能摸到。进程侧另外还会校验调用方是 Daemon。

## 通道怎么来的

由 [`IFrameworkService#attachProcessChannel`](./iframeworkservice#attachprocesschannel-不能改成-oneway) 在框架引导期交出去——早于任何模块加载，不携带模块身份。这正是它能为 system_server 工作的原因：system_server 的模块在 Daemon 模块缓存存在之前就已加载。

## 结果回调 {#ihotreloadoutcome}

`IHotReloadOutcomeReceiver` 只有一个 `oneway void onOutcome(in HotReloadOutcome outcome)`，**与请求分开**，这样请求本身可以是 oneway。实际工作跑在独立线程上。

`HotReloadOutcome` 有三个字段（见[数据模型](./models#hotreloadoutcome)）：`status`、`message`、`refused`、`generationChanged`。

## 相关

- [IFrameworkService](./iframeworkservice) · [IModuleService](./imoduleservice)
- [数据模型](./models)
