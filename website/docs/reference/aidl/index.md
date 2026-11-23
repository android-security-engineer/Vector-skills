# 📡 AIDL 接口参考

Vector 跨进程通信的全部 **AIDL 接口契约**。源码位于 `services` 模块的两个子模块，纯接口定义，实现散落在 [daemon](../modules/daemon) 与 [manager](../modules/manager)。

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/`](https://github.com/android-security-engineer/Vector-skills/tree/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc) · [`services/manager-service/src/main/aidl/org/matrix/vector/ipc/`](https://github.com/android-security-engineer/Vector-skills/tree/master/services/manager-service/src/main/aidl/org/matrix/vector/ipc)
> 包：统一为 `org.matrix.vector.ipc`（v2.2 起；此前是 `org.lsposed.lspd.service` / `.models`）

## 接口清单

### daemon-service

| 接口 | 方向 | 职责 |
| :--- | :--- | :--- |
| [`IVectorDaemon`](./ivectordaemon) | 进程 → Daemon | 前门：报到并索取框架服务、分派系统上下文、预启动管理器 |
| [`IFrameworkService`](./iframeworkservice) | 进程 → Daemon | per 进程：模块列表、偏好路径、管理器 APK、管理器 binder、挂通道 |
| [`IModuleService`](./imoduleservice) | 模块 → Daemon | 模块侧 API：框架属性、远程偏好、远程文件（只读） |
| [`IProcessChannel`](./iprocesschannel) | Daemon → 进程 | 热重载——唯一反向调用被注入进程的入口 |
| [`IRemotePreferenceCallback`](./iremotepreferencecallback) | Daemon → 进程 | 远程偏好变更推送 |
| `IHotReloadOutcomeReceiver` | 进程 → Daemon | 热重载结果（见 [IProcessChannel](./iprocesschannel)） |

### manager-service

| 接口 | 方向 | 职责 |
| :--- | :--- | :--- |
| [`IManagerService`](./imanagerservice) | 管理器 → Daemon | 全部管理操作（方法最多） |
| [`IFrameworkInstallReceiver`](./iframeworkinstallreceiver) | Daemon → 管理器 | 框架刷写的逐行进度与结束码 |

## 与旧接口的对应

v2.2 做了整体改名，旧文档里的接口名对照如下：

| 旧名 | 现名 |
| :--- | :--- |
| `IDaemonService` | `IVectorDaemon` |
| `ILSPApplicationService` | `IFrameworkService` |
| `ILSPInjectedModuleService` | `IModuleService` |
| `ILSPManagerService` | `IManagerService` |
| `ILSPSystemServerService` | 已不存在：`SystemServerService` 现在是裸 `Binder`，直接答 `_VEC` 事务 |
| `IFrameworkInstallCallback` | `IFrameworkInstallReceiver` |
| `Module` | `LoadedModule` |
| `PreLoadedApk` | `ModuleCode` |
| `Application` | `ScopeEntry` |
| `UserInfo` | `DeviceUser` |

## 数据模型

| parcelable | 字段 | 定义处 |
| :--- | :--- | :--- |
| [`LoadedModule`](./models#loadedmodule) | packageName · appId · versionCode · apkPath · code · applicationInfo · service | daemon-service |
| [`ModuleCode`](./models#modulecode) | preLoadedDexes · moduleClassNames · moduleLibraryNames · legacy · targetApiVersion · autoHotReload · exceptionPassthrough · nativeLibraryDir | daemon-service |
| [`HotReloadOutcome`](./models#hotreloadoutcome) | status · message · refused · generationChanged | daemon-service |
| [`ScopeEntry`](./models#scopeentry) | packageName · userId | manager-service |
| [`DeviceUser`](./models#deviceuser) | id · name | manager-service |
| [`ModuleLoadFailure`](./models#moduleloadfailure) | packageName · reason | manager-service |

## 通信全景

```mermaid
graph LR
    MGR["管理器 app"]:::ui -->|IManagerService| D["Daemon"]:::core
    D -->|"IFrameworkInstallReceiver<br/>(oneway)"| MGR
    PROC["被注入进程"]:::app -->|"IVectorDaemon.attachProcess"| D
    D -->|IFrameworkService| PROC
    PROC -->|"IProcessChannel / IRemotePreferenceCallback"| D
    MOD["libxposed 模块"]:::mod -->|"IModuleService"| D
    classDef ui fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
    classDef core fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef app fill:#1a2030,stroke:#6b7689,color:#cdd6e3
    classDef mod fill:#1a2030,stroke:#6b7689,color:#cdd6e3
```

## 报到时序

```mermaid
sequenceDiagram
    participant ZG as Zygote
    participant N as Zygisk 桥
    participant D as Daemon
    participant P as 被注入进程
    ZG->>N: fork
    N->>D: 魔术码事务（_VEC）
    D-->>N: IVectorDaemon
    ZG->>D: attachProcess(uid, pid, name, lifeToken)
    D-->>ZG: IFrameworkService（不在作用域则为 null）
    ZG->>D: getModules() / getLegacyModules()
    D-->>ZG: List<LoadedModule>
    ZG->>D: attachProcessChannel(IProcessChannel)
    Note over D,ZG: 至此本进程成为这些模块的热重载目标
```

## 相关

- [services 模块总览](../modules/services)
- [daemon 模块](../modules/daemon) — 接口实现侧
- [manager 模块](../modules/manager) — 管理器调用侧
