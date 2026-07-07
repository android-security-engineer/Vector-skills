# 运行时动态加载 DEX

> 模块有时需在运行时加载额外 DEX（热修复、插件化、按需下载逻辑）。本配方讲解在 Hook 进程内安全加载 DEX 的方式。

## 三种加载方式对比

| 方式 | API | 适用 | 限制 |
|------|-----|------|------|
| DexClassLoader | `dalvik.system.DexClassLoader` | 从文件加载 | 需落盘，文件可被扫描 |
| InMemoryDexClassLoader | `dalvik.system.InMemoryDexClassLoader` | 从内存 ByteBuffer 加载 | Android 8+，不落盘更隐蔽 |
| PathClassLoader 复用 | 已加载的 ClassLoader | 加载模块自带类 | 仅限模块 APK 内类 |

## InMemoryDexClassLoader 示例（推荐）

```java
// 从字节数组加载 DEX，不落盘
ByteBuffer dexBuffer = ByteBuffer.wrap(dexBytes);
ClassLoader loader = new InMemoryDexClassLoader(
    new ByteBuffer[]{ dexBuffer },
    lpparam.classLoader  // 父加载器用宿主，便于 Hook 框架类
);
Class<?> clazz = loader.loadClass("com.example.dynamic.Runner");
Method run = clazz.getMethod("run");
run.invoke(clazz.newInstance());
```

```mermaid
flowchart LR
    A[DEX 字节] --> B[ByteBuffer]
    B --> C[InMemoryDexClassLoader]
    C --> D[loadClass]
    D --> E[反射调用]
    E --> F[业务逻辑执行]
```

## DexClassLoader 示例（落盘）

```java
File dexFile = new File(context.getCodeCacheDir(), "dynamic.dex");
// 写入 dex 字节到 dexFile
DexClassLoader loader = new DexClassLoader(
    dexFile.getAbsolutePath(),
    context.getCodeCacheDir().getAbsolutePath(),
    null,
    lpparam.classLoader
);
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| 父加载器选错导致类找不到 | 用 `lpparam.classLoader` 作父，确保能解析框架类 |
| InMemoryDexClassLoader 在 Android <8 不存在 | 检测版本降级到 DexClassLoader |
| 加载的类无法被其他 Hook 模块访问 | 动态类不在共享 ClassLoader，跨模块不可见 |
| 多次加载同名类产生 ClassCastException | 用单例缓存 ClassLoader，避免重复加载 |
| ART 对内存 DEX 的 hidden API 限制 | 见 [Hidden API 桥](../reference/hiddenapi/bridge) |

## 安全注意

- 仅加载可信来源的 DEX——**加载的 DEX 享有宿主进程全部权限**。
- 不要从可被第三方写入的路径加载（防篡改）。
- 与 [安全与责任](../guide/safety) 的合法使用边界一致。

## 深入阅读

- [内存 ClassLoader](../architecture/loader) — 框架自身的 ClassLoader 机制
- [native 模块](../developer/native) — 配合 native 库动态加载
- [Hook API](../developer/hook-api) — Hook 动态加载的类的方法

---

- [← Hook ContentProvider](./hook-content-provider) · [📚 打包 native 库](./native-inline-lib) →
