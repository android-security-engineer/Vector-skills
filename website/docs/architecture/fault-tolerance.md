# 容错与降级

> Vector 在多个环节设有失败模式与降级路径。本页汇总各子系统的容错策略，帮助排查"部分功能静默失效"的疑难症状。

## 失败模式总览

| 子系统 | 失败点 | 降级行为 | 用户可见症状 |
|--------|--------|---------|-------------|
| Zygisk 注入 | Zygisk 未启用 | late injection 兜底 | 模块延迟生效 |
| Native 符号解析 | libbinder 符号未找到 | 回退到反射/dlsym | 部分 IPC 失效 |
| Daemon | 单实例锁失败 | 退出旧实例 | 偶发重启 |
| system_server | 崩溃重启循环 | 自救重注入 | system_server 频繁重启 |
| 模块加载 | 单模块异常 | 隔离该模块 | 该模块功能缺失，其他正常 |
| Hook 注册 | ArtMethod 不可写 | 回退到 deopt | 目标方法未被 Hook |
| dex2oat | 命名空间拒绝 | memfd_create 绕过 | Android 10 上 dex2oat hook 失败 |

## Zygisk 注入降级

```mermaid
flowchart TD
    A[进程启动] --> B{Zygisk 早注入?}
    B -- 是 --> C[常规注入路径]
    B -- 否 --> D{NeoZygisk late injection?}
    D -- 是 --> E[late injection 兜底]
    D -- 否 --> F[模块不生效]
    C --> G[加载模块]
    E --> G
    F --> H[日志: 未注入]
```

详见 [启动与注入链路](./boot-flow) 与 [Zygisk 模块](./zygisk)。

## Native 符号解析降级

native 库在解析 `libbinder.so` 等系统库符号时，若直接符号查找失败，依次回退：

1. `dlsym(RTLD_DEFAULT, ...)` 全局查找
2. 反射调用 Java 层等价方法
3. 该功能禁用，记日志

机制见 [native · 符号解析与缓存](../reference/classes/native/symbol-resolver)。

## system_server 崩溃自愈

system_server 崩溃会被系统自动重启。Vector 在 `system_server` 进程的注入逻辑需具备**幂等性**——重启后能重新完成注入而不残留旧状态。

```mermaid
sequenceDiagram
    participant SS as system_server
    participant ZG as Zygisk
    participant V as Vector 注入逻辑
    SS->>SS: 崩溃
    SS->>ZG: 系统重启 system_server
    ZG->>V: 触发注入
    V->>V: 检查残留状态
    V->>V: 清理 → 重新注入
    V->>SS: Hook 生效
```

## 模块加载隔离

单个模块加载失败不应影响其他模块。Vector 在 `VectorModuleManager` 中对每个模块的加载包裹异常捕获：

- 模块 A 抛异常 → 记录到日志，跳过 A
- 模块 B、C 正常加载

机制见 [xposed · VectorModuleManager](../reference/classes/xposed/vector-module-manager)。

## Hook 注册回退

当 ArtMethod 因 AOT/JIT 状态不可直接 Hook 时，回退到反优化（deopt）路径强制可写：

```mermaid
flowchart LR
    A[注册 Hook] --> B{ArtMethod 可写?}
    B -- 是 --> C[直接 Hook]
    B -- 否 --> D[触发 deopt]
    D --> E[等待方法解释执行]
    E --> C
```

详见 [native · 反优化跳板](../reference/classes/native/deopt-trampoline) 与 [xposed · VectorDeopter](../reference/classes/xposed/vector-deopter)。

## 日志关键字速查

排查降级问题时，按子系统 grep 对应 TAG：

| 子系统 | 日志 TAG / 关键字 | 含义 |
|--------|------------------|------|
| 数据库 | `VectorDatabase` | 迁移/升级失败 |
| 模块加载 | `VectorModuleManager` | 模块加载异常 |
| 符号解析 | `ElfSymbolCache` / `SymbolResolver` | native 符号未找到 |
| system_server | `SystemServerHookers` | 注入/重注入 |
| IPC | `VectorServiceClient` | binder 通信失败 |

## 排查命令

```bash
# 确认 late injection 是否生效
adb logcat | grep -iE "NeoZygisk|late.injection"

# 确认 daemon 数据库迁移结果
adb logcat -s VectorDatabase

# 确认某模块是否被隔离
adb logcat | grep VectorModuleManager | grep -i exception
```

## 模块隔离的常见异常

| 异常 | 含义 | 处置 |
|------|------|------|
| `ClassNotFoundException` | 模块入口类找不到 | 检查 `xposed_init`/`java_init.list` |
| `NoSuchMethodError` | API 类同源校验失败 | 模块用了自带 API 类，改用框架注入的 |
| `IncompatibleClassChangeError` | 模块与框架类版本不匹配 | 重新编译模块对齐当前 API |

## Hook 注册回退的触发条件

"ArtMethod 不可写"具体指：方法已被 AOT 编译为 quick code（`entry_point_from_quick_compiled_code` 指向编译产物），直接改 ArtMethod 入口会被 quick code 覆盖。此时触发 deopt，强制方法回到解释执行，再注册 Hook。见 [ART Hook 原理](../guide/art-hook)。

## 构建容忍

文档站构建使用 `ignoreDeadLinks: false` 严格模式——**任何死链都会导致构建失败**。这是文档质量的兜底，参见 [贡献指南](../about/contributing) 的构建验证一节。

---

- [← 清单文件格式](./config-format) · [🔄 模块更新与 OTA](./update) →
