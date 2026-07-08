# Hook Lambda 与 MethodHandle

> 现代 Android 大量使用 lambda（invokedynamic）与 MethodHandle。本配方讲解 Hook 这类调用时的类型匹配陷阱与可行路径。

## 背景：lambda 在 ART 上的表示

Kotlin/Java lambda 在编译期通过 `invokedynamic` 指令生成，ART 在运行时为每个 lambda 合成一个类（如 `LambdaMetafactory` 生成 `-$$Lambda$ClassName$xxx`）。**这些合成类名不稳定**，不同 Android 版本、不同构建会产生不同命名。

```mermaid
flowchart TD
    A[源码 lambda] --> B[javac/kotlenc invokedynamic]
    B --> C[ART LambdaMetafactory]
    C --> D[运行时合成类 -$$Lambda$...]
    D --> E[实例实现函数式接口]
    E --> F[调用 accept/apply/get 等]
```

## 为什么不能直接 Hook lambda 类

- 合成类名**不可预测**：`-$$Lambda$Foo$bar$0` 的后缀数字由编译器分配。
- 同一 lambda 在不同设备上**可能合成不同类名**。
- 因此 `findAndHookMethod("-$$Lambda$Foo$bar$0", ...)` 不可移植。

## 可行路径

### 路径 A：Hook 消费 lambda 的方法

不去 Hook lambda 本身，而是 Hook **接收 lambda 作为参数的方法**，在 `before` 中替换 lambda 参数：

```java
// 目标：Hook 某 API 调用 lambda 的地方
XposedHelpers.findAndHookMethod(
    TargetClass.class,
    "forEach",
    Consumer.class,  // lambda 实现的函数式接口
    new XC_MethodHook() {
        @Override
        protected void beforeHookedMethod(MethodHookParam param) {
            // 替换传入的 lambda 为自己的实现
            param.args[0] = (Consumer<String>) s -> {
                XposedBridge.log("intercepted: " + s);
            };
        }
    }
);
```

### 路径 B：Hook lambda 体内的实际方法

lambda 通常委托给某个**具名方法**（Kotlin lambda 默认委托到外层方法或单例方法）。Hook 那个具名方法更稳定：

```mermaid
flowchart LR
    A[lambda 调用] --> B[委托到具名方法]
    B --> C[Hook 具名方法 ✅ 稳定]
    D[直接 Hook 合成类 ❌ 不稳定]
```

## MethodHandle 的特殊性

`MethodHandle.invoke/invokeExact` 是 native 方法且签名多态（polymorphic signature），无法用常规 `findAndHookMethod` 匹配参数类型。需 Hook `MethodHandle` 的具体子类或其构造点。

## 陷阱速查

| 陷阱 | 症状 | 对策 |
|------|------|------|
| 合成类名不稳定 | 换设备/版本后 Hook 失效 | 用路径 A/B |
| invokeddynamic 无法匹配参数 | `NoSuchMethodError` | Hook 消费方而非 lambda 本身 |
| MethodHandle 签名多态 | `findAndHookMethod` 找不到 | Hook 构造点或子类 |
| lambda 捕获外部变量 | 改后行为异常 | 注意闭包捕获的 final 变量 |

## Kotlin coroutine suspend lambda 的特殊性

suspend 函数编译后会附加一个 `Continuation` 参数，其 lambda 形态与普通 lambda 不同：

- suspend lambda 的 `invoke` 签名多一个 `Continuation` 参数。
- 状态机由编译器生成，不是单一方法，难以直接 Hook。
- 对策：Hook suspend 函数本身（按 `Continuation` 参数类型匹配），而非其内部 lambda。

## MethodHandle Hook 思路

`MethodHandle.invoke/invokeExact` 因签名多态无法用 `findAndHookMethod` 匹配。可行思路：

- Hook `MethodHandle` 的具体子类（如 `DirectMethodHandle`）的构造点。
- 或在 native 层 Hook `MethodHandle` 的 invoke native 实现（见 [native 函数 Hook](./native-hook)）。

## dex2oat 对 lambda 的影响

Vector 通过 dex2oat 劫持避免目标方法被内联优化，从而保证 lambda 委托的具名方法可被 Hook。若目标被 AOT 内联，Hook 可能失效——此时触发 deopt 回退。见 [dex2oat 编译劫持](../architecture/dex2oat)。

## 深入阅读

- [Hook API](../developer/hook-api) — 基础 Hook 用法
- [Hook 内部类与匿名类](./hook-inner-class) — 相关的合成类 Hook
- [ART Hook 原理](../guide/art-hook) — invokedynamic 的底层

---

- [← 修改方法参数](./modify-args) · [🗃️ Hook ContentProvider](./hook-content-provider) →
