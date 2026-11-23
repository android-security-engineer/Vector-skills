# 📡 IFrameworkInstallReceiver

框架刷写结果的汇报通道：一行一行地报，最后再报一次。

> 📂 [`services/manager-service/src/main/aidl/org/matrix/vector/ipc/IFrameworkInstallReceiver.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/manager-service/src/main/aidl/org/matrix/vector/ipc/IFrameworkInstallReceiver.aidl)
> 包：`org.matrix.vector.ipc`

## 谁实现它

**管理器**实现，交给 [`IManagerService.installFrameworkZip`](./imanagerservice#框架安装)——它是唯一会调用它的东西。所以它跑在管理器进程里，由 Daemon 线程驱动。

它有独立的 binder descriptor，但只可能经 `IManagerService` 到达，所以 descriptor 对上即来源可信。

## 全程 oneway，且必须保持

Daemon 在安装器运行期间**绝不能**阻塞在管理器上。管理器是 UI 进程，可能被暂停、被杀、或只是慢；因为没人读一行而卡住的刷机就是一次中途放弃的刷机——模块树会停在安装器当时达到的状态。接收端已经消失时记日志然后继续，同样出于这个原因。

## 常量

三个哨兵值都是**负数**，与真实的退出状态（0..255）不可能混淆。它们放在这个接口上而非发起刷写的接口上，因为这里是它们唯一的送达处——`installFrameworkZip` 不返回任何值。

| 常量 | 值 | 含义 |
| :--- | :--- | :--- |
| `INSTALL_NO_ROOT` | `-1` | 没有可用的 root 实现 |
| `INSTALL_NOT_EXECUTED` | `-2` | 安装器二进制完全起不来 |
| `INSTALL_NO_SUCH_FILE` | `-3` | 管理器给出的 zip 不存在，或 Daemon 读不了 |

## 方法

### onLine

```aidl
void onLine(String line);
```

安装器输出的一行，不含行尾换行。**stdout 与 stderr 合并**——安装器把诊断送到一个、进度送到另一个，分开读会让顺序交错成不是它们发生的顺序。真正启动安装器时第一行是要执行的命令；在此之前拒绝的路径会先送一条诊断，随后送对应的 `INSTALL_*` 码。

同时边送边写进 Daemon 自己的日志，所以即使当时没人看着，事后仍能从保存的 bug report 里读回一次刷写。

### onFinished

```aidl
void onFinished(int exitCode);
```

刷写结束，这是最后一句话。`exitCode` 是安装器进程自身的状态（0 为成功），或者在没有进程可谈状态时，是上面某个 `INSTALL_*` 值。

> [!IMPORTANT]
> 认不出的值必须**当作退出状态并显示那个数字**，而不是当作一个它能叫出名字的失败来对待。

## 刷写时序

```mermaid
sequenceDiagram
    participant M as 管理器
    participant D as Daemon
    participant I as 安装器
    M->>D: installFrameworkZip(zipPath, receiver)
    D->>I: 启动安装器
    D-->>M: onLine(命令行)
    loop 输出
        D-->>M: onLine(line)
    end
    D-->>M: onFinished(exitCode)
```

## 相关

- [IManagerService](./imanagerservice) · [索引](./)
