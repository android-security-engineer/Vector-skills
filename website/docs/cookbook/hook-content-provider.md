# Hook ContentProvider

> ContentProvider 是 Android 跨进程数据共享的核心。本配方讲解 Hook `query`/`insert`/`update`/`delete`/`call` 方法的模式。

## 常见场景

- 监控某应用读取联系人/短信
- 拦截设置提供者的敏感写入
- 审计 `call` 方法的自定义指令

## Hook query 方法

`query` 有多个重载，注意参数类型精确匹配：

```java
XposedHelpers.findAndHookMethod(
    "com.example.provider.MyProvider",
    lpparam.classLoader,
    "query",
    Uri.class, String[].class, String.class, String[].class, String.class,
    new XC_MethodHook() {
        @Override
        protected void afterHookedMethod(MethodHookParam param) {
            Uri uri = (Uri) param.args[0];
            XposedBridge.log("query: " + uri);
        }
    }
);
```

## Hook call 方法

`call(String method, String arg, Bundle extras)` 常用于自定义 RPC：

```java
XposedHelpers.findAndHookMethod(
    "com.example.provider.MyProvider",
    lpparam.classLoader,
    "call",
    String.class, String.class, Bundle.class,
    new XC_MethodHook() {
        @Override
        protected void beforeHookedMethod(MethodHookParam param) {
            String method = (String) param.args[0];
            XposedBridge.log("call method: " + method);
        }
    }
);
```

## 流程

```mermaid
sequenceDiagram
    participant App as 目标应用
    participant CP as ContentProvider
    participant V as Vector Hook
    App->>CP: query/insert/call
    CP->>V: beforeHookedMethod
    V->>V: 审计/改参数
    V->>CP: 放行或改返回
    CP->>App: Cursor/结果
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| `query` 重载多，参数类型不匹配 → `NoSuchMethodError` | 用 `XposedHelpers.findAndHookMethod` 逐参数精确传 Class |
| Provider 在多进程实例化 | 在 `scope` 中覆盖所有相关进程 |
| `call` 的 Bundle 序列化限制 | 不要在 Bundle 放非 Parcelable 大对象 |
| 拦截 `insert` 后未放行导致数据丢失 | `before` 中如不改则不阻断 |

## 深入阅读

- [作用域与多进程](./scope) — Provider 多进程实例
- [修改方法参数](./modify-args) — 改 query 参数
- [拦截改写返回值](./replace-return) — 改 query 返回的 Cursor

---

- [← Hook Lambda](./hook-lambda-methodhandle) · [📦 运行时动态加载 DEX](./dynamic-dex-loading) →
