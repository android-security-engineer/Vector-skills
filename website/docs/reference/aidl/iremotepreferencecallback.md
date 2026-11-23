# 📡 IRemotePreferenceCallback

Daemon 通知被注入进程"某模块的远程偏好变了"的回调接口。

> 📂 [`services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IRemotePreferenceCallback.aidl`](https://github.com/android-security-engineer/Vector-skills/blob/master/services/daemon-service/src/main/aidl/org/matrix/vector/ipc/IRemotePreferenceCallback.aidl)
> 包：`org.matrix.vector.ipc`

## 方法

```aidl
oneway void onRemotePreferencesChanged(in Bundle diff);
```

| 参数 | 含义 |
| :--- | :--- |
| `diff` | 变了什么，形状与 `RemotePreferences.Editor` 写出的一致：一个 `put` map、一个 `delete` set、一个 `clear` 标志——**不是**整个组 |

## 注册方式

经 [`IModuleService#requestRemotePreferences`](./imoduleservice) 按 `(module, group, user)` 注册。没有它，被 Hook 的进程会一直服务模块 app 已经替换掉的值，直到进程重启。

## 相关

- [IModuleService](./imoduleservice) — 注册处
- [IProcessChannel](./iprocesschannel) — 另一个反向接口
