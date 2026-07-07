# 清单文件格式

> Vector 涉及多类清单/配置文件，散见于各章。本页集中所有清单文件的字段表与版本兼容矩阵，作为单一参考。

## 文件总览

| 文件 | 位置 | 作用 | 见 |
|------|------|------|------|
| `module.prop` | Magisk 模块根 | 声明 Magisk 模块元信息 | [magisk-loader · module.prop](../reference/classes/magisk-loader/module-prop) |
| `xposed_init` | 模块 APK `assets/` | legacy API 入口类 | [模块机制](../guide/modules) |
| `java_init.list` | 模块 APK `META-INF/xposed/` | 现代 API 入口类清单 | [模块机制](../guide/modules) |
| `scope.list` | 模块 APK `assets/` | 默认作用域包名 | [作用域与多进程](../cookbook/scope) |
| `native_init` | 模块 APK `assets/` | native 库加载入口 | [native 模块](../developer/native) |
| `update.json` | 仓库源 | 模块在线更新元信息 | [模块更新与 OTA](./update) |

## module.prop 字段

```properties
id=vector-module
name=Vector Demo Module
version=1.0.0
versionCode=100
author=YourName
description=A demo Vector module
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `id` | ✅ | 全局唯一模块 ID，小写字母/数字/连字符 |
| `name` | ✅ | 显示名称 |
| `version` | ✅ | 版本号字符串 |
| `versionCode` | ✅ | 整数版本码 |
| `author` | ✅ | 作者 |
| `description` | ✅ | 描述 |

## xposed_init（legacy）

```text
# assets/xposed_init
com.example.module.MainHook
```

每行一个入口类，需实现 `IXposedMod` 接口。详见 [legacy · IXposedMod 规范](../reference/classes/legacy/xposed-module-interface)。

## java_init.list（现代 API 100）

```text
# META-INF/xposed/java_init.list
com.example.module.ModuleEntryPoint
```

入口类需实现 libxposed API 100 的 `XposedModule` 抽象类。与 `xposed_init` 互斥——现代模块用 `java_init.list`，legacy 模块用 `xposed_init`。

## scope.list

```text
# assets/scope.list
com.example.target
android
```

每行一个目标包名。用户可在管理器中覆盖此默认作用域。

## native_init

```text
# assets/native_init
libdemo.so
```

声明模块自带、需在目标进程加载的 native 库（不带 `lib` 前缀与 `.so` 后缀的裸名）。加载机制见 [native · inline hook 引擎](../reference/classes/native/inline-scope)。

## update.json

```json
{
  "version": "1.0.0",
  "versionCode": 100,
  "zipUrl": "https://example.com/module.zip",
  "changelog": "https://example.com/changelog.md"
}
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `version` | ✅ | 新版本号 |
| `versionCode` | ✅ | 整数版本码，大于当前才触发更新 |
| `zipUrl` | ✅ | 模块 zip 下载地址 |
| `changelog` | ❌ | 更新日志 URL |

## 版本兼容矩阵

```mermaid
flowchart TD
    A[模块 APK] --> B{含 META-INF/xposed?}
    B -- 是 --> C[现代 API 100 模块]
    B -- 否 --> D{含 assets/xposed_init?}
    D -- 是 --> E[legacy 模块]
    D -- 否 --> F[非 Xposed 模块，拒载]
    C --> G{含 native_init?}
    E --> G
    G -- 是 --> H[加载 native 库]
    G -- 否 --> I[纯 Java 模块]
```

---

- [← 构建系统](./build) · [🛡️ 容错与降级](./fault-tolerance) →
