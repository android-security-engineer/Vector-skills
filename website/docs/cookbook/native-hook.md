# 🪝 native 函数 Hook

> 难度 ⭐⭐⭐⭐ · 直接在 native 层做 inline hook，适合 Java 层够不着的场景。

## 何时用

| 场景 | Java Hook | native Hook |
| :--- | :--- | :--- |
| Hook Java 方法 | ✓ | — |
| Hook `libart.so` 内部函数 | ✗ | ✓ |
| Hook 系统 syscall 包装 | ✗ | ✓ |
| 需要 Java 上下文 | ✓ | 复杂 |

native Hook 不经过 Java，直接改写 native 函数的机器码入口，插一个跳转。基于 [Dobby](https://github.com/JingMatrix/Dobby)。

## 声明 native 模块

在模块 APK 里放 `assets/native_init`，内容是 native 库文件名：

```text
libmynative.so
```

框架加载模块时，把这些名字经 `NativeAPI::recordNativeEntrypoint` 注册。当系统 `do_dlopen` 加载同名库时，框架检测到并调用该库的 `native_init` 入口点。

## 入口点

你的 native 库需导出 `native_init`，接收一个 API 表：

```cpp
#include "native_api.h"

extern "C" void native_init(VectorNativeApi *api) {
    // api 提供创建 inline hook 的能力
    // 例：hook libart.so 里的某个内部函数
    void *target = /* 目标函数地址，可经 ElfImage 查找 */;
    void *replace = &my_replace_func;
    void **backup = &orig_func;
    api->hook(target, replace, backup);   // Dobby inline hook
}
```

## 工作流程

```mermaid
graph TD
    A["模块声明 libmynative.so"]:::in
    A --> B["框架注册到 NativeAPI"]:::step
    B --> C["系统 do_dlopen(\"libmynative.so\")"]:::step
    C --> D["native 模块 hook 了 do_dlopen<br/>检测到已注册库"]:::step
    D --> E["调用 native_init，传入 API 表"]:::step
    E --> F["native_init 里用 Dobby 做 inline hook"]:::out
    classDef in fill:#1a2030,stroke:#6b7689,color:#cdd6e3
    classDef step fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef out fill:#1a3a1a,stroke:#5cd980,color:#bfffd0
```

## 符号解析

native Hook 的前提是找到目标函数地址。Vector 的 `ElfImage` 能解析 stripped 二进制——解压 `.gnu_debugdata` 段拿隐藏符号表，再用 GNU hash → ELF hash → 线性扫描级联查找。

你的 native 模块通常不需自己写 ELF 解析，框架的 `ElfSymbolCache` 已缓存 `libart.so`、linker 等常用库。详见 [native · elf 包](../reference/classes/native-elf)。

## 与 Java 模块共存

native 模块可和 Java 模块在同一 APK 共存——同时声明 `assets/xposed_init` 和 `assets/native_init`。Java 部分 hook Java 方法，native 部分 hook native 函数，独立运作。

## 完整工程骨架

native 模块需一个可编译的 `.so` 工程。最小 `CMakeLists.txt`：

```cmake
cmake_minimum_required(VERSION 3.10)
project(vector_native_demo)

add_library(${LIBRARY_NAME} SHARED
    src/main/cpp/native_init.cpp
)

# Android 日志库
find_library(log-lib log)
target_link_libraries(${LIBRARY_NAME} ${log-lib})
```

`native_init.cpp` 入口：

```cpp
#include <jni.h>
#include <android/log.h>
#include "dobby.h"

#define LOG_TAG "VectorDemo"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)

extern "C" [[gnu::visibility("default")]] void native_on_load(JNIEnv*) {
    LOGI("native module loaded");
    // 在此通过 Dobby 注册 inline hook
    // void* target = DobbySymbolResolver("libtarget.so", "target_func");
    // DobbyHook(target, (void*)replacement, (void**)&origin);
}
```

## Dobby trampoline 机制简述

```mermaid
flowchart LR
    A[原函数入口] --> B[Dobby 写入跳转指令]
    B --> C[跳到 replacement]
    D[replacement 调用 origin] --> E[执行原函数体副本]
    E --> F[返回 replacement]
```

Dobby 通过在原函数入口写入跳转指令实现 inline hook，原函数体被重定位到 trampoline 供 `origin` 调用。

## VectorNativeApi 能力表

native 模块可通过框架桥接获得的能力（具体字段以 `native/` 源码为准，见 [native · HookBridge](../reference/classes/native/hook-bridge-cpp)）：

| 能力 | 用途 |
|------|------|
| hook | 注册 inline hook |
| unhook | 卸载 hook |
| sym | 符号解析 |
| deopt | 触发反优化 |

## 并发注意

- native hook 在多线程下**注册与调用可能交错**——注册阶段需确保目标函数未被并发调用，否则跳转写入瞬间可能读到半写入指令。
- 卸载 hook 时若有线程正在 trampoline 内执行，需保证 trampoline 生命周期不早于所有在途调用。

## 卸载 hook

```cpp
// 卸载已注册的 hook
DobbyDestroy(target_addr);
```

> native 异常会**直接崩溃宿主进程**（无 Java 层 PROTECTIVE 兜底），system_server 中尤为危险，务必做好空指针与符号未找到检查。

## 深入阅读

- [native 模块（参考页）](../developer/native)
- [native · inline hook 引擎](../reference/classes/native/inline-scope)
- [external · Dobby inline hook](../reference/classes/external/dobby-inline)

## 参考

- [Native 模块](../developer/native)
- [native · core 包](../reference/classes/native-core)
- [native_api.h 头文件](https://github.com/android-security-engineer/Vector-skills/blob/master/native/include/core/native_api.h)
