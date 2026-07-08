# 与竞品对比

> 本页系统性对比 Android 主流 Hook/注入方案，帮助开发者选择合适工具。数据基于各项目公开文档与 Vector 仓库可构建状态（2026/07）。

## 一句话定位

| 方案 | 定位 |
|------|------|
| **Vector** | 面向现代 Android 的高性能 ART Hook 框架，libxposed API 100 时代的最终实现 |
| LSPosed | Xposed 生态的现代延续，Vector 的上游分支之一 |
| EdXposed | 早期 ART Hook 尝试，已基本停止维护 |
| 原版 Xposed | Dalvik 时代的 Hook 框架，不支持 ART（Android 5+） |
| Frida | 跨平台动态插桩工具，偏逆向分析而非常驻模块 |

## 维度对比

| 维度 | Vector | LSPosed | EdXposed | 原版 Xposed | Frida |
|------|--------|---------|----------|-------------|-------|
| 注入方式 | Zygisk + late injection | Zygisk | Riru | 自带 app_process 替换 | ptrace/frida-server |
| API 风格 | libxposed API 100/101 + legacy | libxposed + legacy | Xposed legacy | Xposed legacy | JavaScript/Python 脚本 |
| 常驻模块 | ✅ APK 模块 | ✅ APK 模块 | ✅ APK 模块 | ✅ APK 模块 | ❌ 脚本即用即走 |
| 隐蔽性 | 高（寄生管理器、类名混淆） | 中高 | 中 | 低（替换 app_process 显眼） | 低（frida-server 进程可见） |
| 性能开销 | 极低（ART 方法级 Hook） | 极低 | 低 | N/A（Dalvik） | 中（JS 桥接开销） |
| Android 版本 | 8.1 – 17 Beta | 8.1+ | ≤ 11 | ≤ 4.4 | 全版本 |
| Root 要求 | Magisk/KernelSU + Zygisk | 同左 | Magisk + Riru | 需自定义 ROM | root 或重打包 |
| 模块生态 | 复用 LSPosed/Xposed 模块 | 丰富 | 较少 | 老模块 | 独立脚本生态 |
| 现代特性 | ✅ 静态初始化器 Hook、构造 Hook、集中日志 | 部分 | ❌ | ❌ | N/A |

```mermaid
quadrantChart
    title Hook 方案定位象限
    x-axis "低常驻性" --> "高常驻性"
    y-axis "低性能" --> "高性能"
    quadrant-1 "高性能常驻"
    quadrant-2 "高性能非常驻"
    quadrant-3 "低性能非常驻"
    quadrant-4 "低性能常驻"
    "Vector": [0.85, 0.9]
    "LSPosed": [0.8, 0.85]
    "EdXposed": [0.7, 0.6]
    "Xposed": [0.75, 0.4]
    "Frida": [0.3, 0.55]
```

## 何时选 Vector

- 需要**常驻 ART Hook 模块**（不是一次性逆向）。
- 目标 **Android 8.1+**，尤其 Android 12+。
- 复用现有 **Xposed/LSPosed 模块生态**，同时需要现代特性（静态初始化器、构造 Hook）。
- 重视**隐蔽性**（寄生管理器、类名混淆，见 [架构 · 安全与隐蔽性](../architecture/security)）。

## 何时选 Frida

- 一次性**逆向分析**，无需常驻。
- 需要 **跨平台**（不只 Android）。
- 需要**脚本即改即跑**的灵活性。
- 不介意 frida-server 被检测。

## 何时选原版 Xposed

- 目标 **Android 4.4 及以下**（Dalvik）。
- 维护老项目，无法升级 ART。

## 与 LSPosed 的关系

Vector 由 LSPosed 生态演进而来，正式更名并模块化。Vector 2.0 定位为 **libxposed API 100 时代的最终实现**，构建自 API 101 跳变更前的 commit。模块兼容性方面，Vector 复用 LSPosed/Xposed 模块生态，迁移成本见 [从 LSPosed 迁移](../developer/migration)。

## 性能量级对比

| 方案 | 单次 Hook 调用开销 | 机制原因 |
|------|------------------|---------|
| Vector / LSPosed | ~ns 级 | ART 方法级直接跳转 |
| EdXposed | ~ns 级 | 同为 ART 方法级 |
| Frida | ~µs 级 | JS 桥接 + QuickJS/V8 上下文切换 |

> 数值为机制推导的量级，非实测 benchmark。Vector 通过 dex2oat 劫持避免内联干扰，见 [dex2oat 编译劫持](../architecture/dex2oat)。

## 模块迁移成本

| 迁移路径 | 成本 | 说明 |
|---------|------|------|
| LSPosed → Vector | 低 | API 兼容，数据库自动迁移 |
| Xposed → Vector | 中 | legacy API 兼容，部分 API 需适配 |
| Frida → Vector | 高 | 脚本→常驻模块，重写 |

## API 差异速查

| 能力 | legacy `XposedBridge` | libxposed API 100 |
|------|----------------------|-------------------|
| Hook 方法 | `findAndHookMethod` | `hookMethod` |
| 回调对象 | `XC_MethodHook` | `MethodHooker` |
| 静态初始化器 | ❌ | ✅ |
| 构造函数 Hook | 部分 | ✅ |

详见 [API 对照表](../developer/api-comparison)。

## 深入阅读

- [ART Hook 原理](./art-hook) — 理解 Vector 的底层机制
- [架构 · 系统全景](../architecture/overview) — Vector 的子系统组成
- [术语表](./glossary) — 各方案术语对照

---

- [← 模块机制](./modules) · [🎯 典型用例](./use-cases) →
