# Hidden API 桥接

> Android 的 hidden/@hide API 无法通过普通 SDK 访问。Vector 通过 `HiddenApiBridge` 在运行期反射调用这些 API。本页基于 [`hiddenapi/bridge/.../HiddenApiBridge.java`](https://github.com/android-security-engineer/Vector-skills/blob/master/hiddenapi/bridge/src/main/java/hidden/HiddenApiBridge.java)。

## 桥接 vs 桩

| 机制 | 阶段 | 作用 |
|------|------|------|
| stubs（桩） | 编译期 | 提供占位类签名，让代码能编译通过 |
| bridge（桥） | 运行期 | 反射调用系统真实 hidden 方法 |

> stubs 详见 [Hidden API 桩总览](../reference/hiddenapi/stubs)，bridge 方法参考见 [bridge 桥方法](../reference/classes/hiddenapi/bridge-methods-invoke)。

## 桥接方法分类

`HiddenApiBridge` 提供 30+ 个静态方法，按目标类分组：

| 目标类 | 代表方法 | 用途 |
|--------|---------|------|
| `AssetManager` | `addAssetPath` | 追加资源路径 |
| `Binder` | `allowBlocking` | 允许阻塞式 binder 调用 |
| `Resources` | `setImpl` / `getCompatibilityInfo` | 资源实现替换 |
| `PackageInstaller` | `SessionParams_installFlags`（get/set） | 读取/设置安装 flags |
| `Context` | `getActivityToken` / `registerReceiverAsUser` | 跨用户注册接收器 |
| `ApplicationInfo` | `credentialProtectedDataDir` / `resourceDirs` / `overlayPaths`（get/set） | 应用信息字段访问 |
| `Os` | `ioctlInt` | 底层 ioctl |
| `ActivityManager` | `UID_OBSERVER_*` / `PROCESS_STATE_UNKNOWN` | 常量获取 |
| `UserHandle` | `ALL` / `UserHandle(int)` | 用户句柄构造 |
| `Environment` | `getDataProfilesDePackageDirectory` | 用户 profile 目录 |

## 协作流程

```mermaid
sequenceDiagram
    participant Caller as 框架代码
    participant Bridge as HiddenApiBridge
    participant Stub as 编译期 stub
    participant Real as 系统真实 API
    Caller->>Stub: 编译期引用 stub 签名
    Caller->>Bridge: 运行期调用 bridge 静态方法
    Bridge->>Real: 反射 invoke 真实 hidden API
    Real->>Bridge: 返回结果
    Bridge->>Caller: 转发结果
```

## 为什么不直接反射

直接 `Class#getDeclaredMethod` 调用 hidden API 会触发 Android 的 hidden API 限制策略（Android 9+）。`HiddenApiBridge` 通过框架提前解除限制或使用 unrestricted 接口绕过。机制见 [Hidden API 桥与桩](../reference/modules/hiddenapi)。

## 深入阅读

- [Hidden API 模块总览](../reference/modules/hiddenapi)
- [bridge 桥方法参考](../reference/classes/hiddenapi/bridge-methods-invoke)
- [stubs 桩总览](../reference/hiddenapi/stubs)

---

- [← 数据库 Schema](./database-schema) · [📦 仓库源协议](./repo-protocol) →
