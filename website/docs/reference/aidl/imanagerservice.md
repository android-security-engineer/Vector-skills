# 📡 IManagerService

管理器 app 向 Daemon 索取一切的控制接口。框架把 binder 推给管理器之后，管理器从这里驱动整个设备。

> 📂 [`services/manager-service/src/main/aidl/org/matrix/vector/ipc/IManagerService.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/manager-service/src/main/aidl/org/matrix/vector/ipc/IManagerService.aidl)
> 包：`org.matrix.vector.ipc` · 实现：[`daemon/src/main/kotlin/org/matrix/vector/daemon/ipc/ManagerService.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/ipc/ManagerService.kt) · 调用侧：[`manager/.../ipc/DaemonClient.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/manager/src/main/kotlin/org/matrix/vector/manager/ipc/DaemonClient.kt)

## 鉴权：一次性、凭持有

这个 binder **不注册到任何地方**。[`IFrameworkService.requestManagerService`](./iframeworkservice) 只对 Daemon 拉起管理器的那个 pid、或已安装管理器包的 uid 作答，随后被注入的框架用反射把它推进那个进程。下面的方法**没有**一个重新校验调用方，也不需要——决定在 binder 交出时就做完了。

> [!WARNING]
> 后果是：持有这个 binder 的进程握有 Daemon 对整个设备的授权。它**绝不能**发布到 servicemanager，也绝不能转手。

## 协议版本：为什么事务号是隐式的

事务号按声明顺序分配，增删或重排方法会平移其下所有编号，而这种平移对端完全不可见——它只会安静地调用另一个方法。过去用手工编号防这个，代价是每个方法旁一个数字、每个退役方法旁一个洞。

现在靠版本握手：`getProtocolVersion` **声明在最前**，因此无论别的怎么变它都是事务零，也是管理器发出的第一个调用。版本不一致就直接拒绝。

所以规则不是"只许追加"，而是：**随意改这个文件，同一个提交里把 `PROTOCOL_VERSION` 一起 bump。**

> 对照：[`IVectorDaemon`](./ivectordaemon) / [`IFrameworkService`](./iframeworkservice) 用隐式编号，因为 Daemon 与 zygisk 桥/框架 dex 永远同 zip。

## 方法（按声明顺序）

### 协议与版本

```aidl
const int PROTOCOL_VERSION = 3;
int getProtocolVersion();
long getFrameworkVersionCode();
String getFrameworkVersionName();
@nullable String getBuildStamp();
int getLibxposedApiVersion();
```

| 方法 | 说明 |
| :--- | :--- |
| `getProtocolVersion` | 事务零，握手用 |
| `getFrameworkVersionCode` / `getFrameworkVersionName` | 框架版本 |
| `getBuildStamp` | 构建戳（commit 前缀 + 来源），null 表示匿名构建 |
| `getLibxposedApiVersion` | libxposed API 版本 |

### 运行状态

```aidl
boolean isSystemServerAttached();
boolean isSepolicyLoaded();
int getDex2OatWrapperState();          // DEX2OAT_OK/C…/SEPOLICY_INCORRECT
boolean isDex2OatInliningDisabled();
```

`DEX2OAT_*`：`OK=0` / `CRASHED=1` / `MOUNT_FAILED=2` / `SELINUX_PERMISSIVE=3` / `SEPOLICY_INCORRECT=4`。

### 模块与作用域

```aidl
List<String> getEnabledModules();
boolean setModuleEnabled(String packageName, boolean enabled);
@nullable List<ScopeEntry> getModuleScope(String packageName);
boolean setModuleScope(String packageName, in List<ScopeEntry> scope);
boolean getIncludeNewApps(String packageName, int userId);
boolean setIncludeNewApps(String packageName, int userId, boolean enable);
List<ModuleLoadFailure> getModuleLoadFailures();   // MODULE_LOAD_NO_APK/UNUSABLE/UNSUPPORTED_API
```

| 要点 | 说明 |
| :--- | :--- |
| `setModuleEnabled` 返回 `true` | 意为 **Daemon 已存下**，不是"调用到达了"。包名是框架自身的伪模块、或禁用时该模块无记录 → `false` |
| `setModuleScope` | 拒绝不是事务失败——只看调用是否成功，就会显示一个框架其实没接受的作用域 |
| `getModuleScope` 返回 `null` | 表示那是框架的伪模块（它没有作用域）。**null 绝不是空作用域**：把拒绝读成"没有行"再写回去，就是一次作用域擦除 |
| `getModuleLoadFailures` | 用户打开了但框架加载失败的模块。不在列表里 = 加载成功或本就关闭 |

### 通知与日志

```aidl
boolean isStatusNotificationEnabled();  void setStatusNotificationEnabled(boolean);
boolean isVerboseLogEnabled();          void setVerboseLogEnabled(boolean);
@nullable ParcelFileDescriptor getLiveLogPart(boolean verbose);
List<String> getLogParts(boolean verbose);
@nullable ParcelFileDescriptor getLogPart(boolean verbose, String name);
void startNewLogPart(boolean verbose);
void writeBugReport(in ParcelFileDescriptor zipFd);
```

- `setStatusNotificationEnabled` 同一次调用里就和状态栏对齐（开则投递、关则取消），界面不会和开关打架。
- `setVerboseLogEnabled` 让日志读取器以写进日志的哨兵值行动，而不是等本调用返回，所以回来时采集尚未同步。
- `getLiveLogPart` 是**正在写的那一段**；`getLogParts` 是磁盘上仍保留的分段名（最旧在前，带 ISO-8601 时间戳）。
- `getLogPart(name)` 只接受 `getLogParts` 返回过的名字——**按该清单校验**而不是模式匹配 `..`，路径穿越从构造上被排除。
- `startNewLogPart` **不删除、不截断**任何东西；旧的分段仍可读、仍进 bug report（旧名 `clearLogs` 与此矛盾）。

### 包与用户

```aidl
ParcelableListSlice<PackageInfo> getInstalledPackagesFromAllUsers(int flags, boolean filterNoProcess);
ParcelableListSlice<ResolveInfo> queryIntentActivitiesAsUser(in Intent intent, int flags, int userId);
List<DeviceUser> getUsers();
int[] getPackageUsers(String packageName);
@nullable ParcelFileDescriptor getUserIcon(int userId);
int startActivityAsUser(in Intent intent, int userId, boolean noUserSwitch);
void forceStopPackage(String packageName, int userId);
boolean uninstallPackage(String packageName, int userId);
boolean installExistingPackageAsUser(String packageName, int userId);
boolean optimizePackage(String packageName);
```

`startActivityAsUser` 返回 **ActivityManager 自己的启动码**，不是扁平的 `true`：0..99 为成功，-100..-1 为致命拒绝，100..199 为非致命错误带（`START_SWITCHES_CANCELED=100`、`START_RETURN_LOCK_TASK_MODE_VIOLATION=101`、`START_ABORTED=102`）。

### 设备控制

```aidl
void softReboot();  void reboot();
boolean isForcedLauncherIcons();  void setForcedLauncherIcons(boolean force);
const int ALL_USERS = -1;
int getRootImplementation();
```

`ROOT_*`：`UNKNOWN=0` / `NONE=1` / `MULTIPLE=2` / `MAGISK=3` / `KERNELSU=4` / `APATCH=5`。

> `setForcedLauncherIcons` 取代旧的 `setHiddenIcon`（同一事务号 33，但语义相反）。这正是版本握手存在的理由。

### 框架安装与管理器 APK

```aidl
void installFrameworkZip(String zipPath, IFrameworkInstallReceiver receiver);
@nullable ParcelFileDescriptor getManagerApk();
```

`installFrameworkZip` 自身**不返回值**，三类失败哨兵都在接收端接口上。`getManagerApk` 让管理器能被作为普通应用安装——已安装的副本会活过之后每一次刷机。

## 通信全景

```mermaid
graph LR
    MGR["管理器 app"]:::ui -->|IManagerService| D["Daemon"]:::core
    D -->|"IFrameworkInstallReceiver<br/>(oneway)"| MGR
    classDef ui fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
    classDef core fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
```

## 相关

- [IFrameworkService](./iframeworkservice) — binder 由此交出
- [IFrameworkInstallReceiver](./iframeworkinstallreceiver)
- [数据模型](./models) · [索引](./)
