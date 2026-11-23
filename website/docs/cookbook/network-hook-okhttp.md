# Hook OkHttp 网络栈

> OkHttp 是 Android 最流行的网络库。本配方讲解 Hook OkHttp 请求/响应的常见切入点。源码参考 [`manager-ui/.../net/HttpClientFactory.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/manager-ui/src/main/kotlin/org/matrix/vector/ui/net/HttpClientFactory.kt) 的 OkHttpClient 构建方式。

## 常见场景

- 审计目标应用的网络请求
- 修改请求头/响应体
- 注入自定义拦截器

## 切入点选择

| 切入点 | 适用 | 优势 |
|--------|------|------|
| `OkHttpClient` 构造 | 全局注入 Interceptor | 一次拦截所有请求 |
| `RealCall.execute` | 拦截同步请求 | 看到最终 Request |
| `Interceptor.intercept` | 已有拦截链 | 改 Chain |
| `Response.body` | 改响应 | 后处理 |

## 注入自定义 Interceptor

Hook `OkHttpClient.Builder.build`，在构建出的 client 上追加拦截器：

```java
XposedHelpers.findAndHookMethod(
    "okhttp3.OkHttpClient$Builder",
    lpparam.classLoader,
    "build",
    new XC_MethodHook() {
        @Override
        protected void afterHookedMethod(MethodHookParam param) {
            Object builder = param.thisObject;
            Object client = param.getResult();
            // 通过反射 addInterceptor 注入自己的拦截器
            Object myInterceptor = Proxy.newProxyInstance(
                lpparam.classLoader,
                new Class[]{ /* Interceptor 接口 */ },
                (proxy, method, args) -> {
                    XposedBridge.log("okhttp request intercepted");
                    return null;  // 实际应调用 chain.proceed
                }
            );
            // 注意：build 后追加 interceptor 需重建 client
        }
    }
);
```

> 更稳妥的做法是 Hook `Builder.addInterceptor` 之前的构造点，或在 `Builder` 内部 list 上 prepend。Vector 自身在 `App.getOkHttpClient` 用 `HttpLoggingInterceptor`（HEADERS 级别）做日志拦截。

## 流程

```mermaid
sequenceDiagram
    participant App as 目标应用
    participant Client as OkHttpClient
    participant V as Vector Hook
    participant Server as 远程服务器
    App->>Client: newCall(request).execute()
    Client->>V: Interceptor 拦截
    V->>V: 审计/改 Request
    V->>Server: 发送
    Server->>V: Response
    V->>V: 审计/改 Response
    V->>App: 返回
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| OkHttp 混淆后类名变化 | 用 `Bridge` 识别或按特征方法定位 |
| `RealCall` 异步 enqueue 与同步 execute 不同 | 分别 Hook 或 Hook `Interceptor` 链 |
| 响应体只能读一次（是流） | `peekBody` 或缓存后重放 |
| HTTPS 证书校验失败 | 不要为 Hook 关闭校验，改用 `SSLContext` 信任 |

## 深入阅读

- [Hook API](../developer/hook-api)
- [日志与调试](./debugging)
- [reference · app/update-util](../reference/classes/app/update-util)

---

- [← 📻 Hook 动态广播接收器](./hook-broadcast-receiver) · [📡 模块广播通信](./broadcast-module) →
