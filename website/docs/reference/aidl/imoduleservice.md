# 📡 IModuleService

模块的**自有服务**，从"被注入进程"的视角看它。与 `io.github.libxposed.service.IXposedService` 刻意不同——后者是同一模块从其 **app** 视角看到的服务。

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IModuleService.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IModuleService.aidl)
> 包：`org.matrix.vector.ipc` · 实现：[`daemon/src/main/kotlin/org/matrix/vector/daemon/ipc/InjectedModuleService.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/ipc/InjectedModuleService.kt)

## 为什么分成两个接口

| 视角 | 接口 | 实现类 | 权限 |
| :--- | :--- | :--- | :--- |
| 模块的 **app** | `IXposedService` | `ModuleAppService` | 可**写**远程文件 |
| 被 Hook 的**进程** | `IModuleService` | `InjectedModuleService` | 只能**读**远程文件 |

被 Hook 的进程是以它被注入的那个 app 身份运行的，不是以模块身份。所以它只能读。两个实现类的名字直接说明谁是谁，不必靠 import 列表辨认。

## 方法

```aidl
long getFrameworkProperties();
Bundle requestRemotePreferences(String group, IRemotePreferenceCallback callback);
@nullable ParcelFileDescriptor openRemoteFile(String path);
String[] getRemoteFileNames();
```

| 方法 | 说明 |
| :--- | :--- |
| `getFrameworkProperties` | 框架能力位，即 `XposedInterface#getFrameworkProperties` |
| `requestRemotePreferences` | 读一个偏好组，可选地订阅模块 app 侧的变更（`callback` 传 null 表示只读一次、不订阅） |
| `openRemoteFile` | 以**只读**打开模块的一个远程文件；不存在或路径被拒时返回 null，调用方据此抛出 API 文档写明的 `FileNotFoundException` |
| `getRemoteFileNames` | 模块远程文件的文件名列表 |

## 可达性

这个 binder 随 [`LoadedModule`](./models#loadedmodule) 进入被注入进程，因此只在同一 zip 里的 Daemon 与框架 dex 之间穿越。事务号隐式，新方法追加。

## 相关

- [IFrameworkService](./iframeworkservice) — 模块列表从这里取
- [IRemotePreferenceCallback](./iremotepreferencecallback)
- [IProcessChannel](./iprocesschannel)
