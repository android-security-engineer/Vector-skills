# 仓库源协议

> 模块仓库源（repo）是 Vector 在线模块分发的来源。本页基于 [`manager/.../repository/RepoRepository.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/manager/src/main/kotlin/org/matrix/vector/manager/data/repository/RepoRepository.kt) 与 `repo/model/` 的数据模型。

## 数据模型

仓库源返回的数据由 4 个模型组成：

| 模型 | 含义 | 关键字段 |
|------|------|---------|
| `OnlineModule` | 一个在线模块 | 包名、名称、描述、最新版本、releases |
| `Release` | 一次发布 | 版本号、changelog、assets |
| `ReleaseAsset` | 发布产物 | 下载 URL、文件名、大小 |
| `Collaborator` | 协作者 | 名称、角色 |

```mermaid
erDiagram
    OnlineModule ||--o{ Release : "包含"
    Release ||--o{ ReleaseAsset : "产物"
    OnlineModule ||--o{ Collaborator : "协作者"
    OnlineModule {
        text pkg_name PK
        text name
        text description
    }
    Release {
        text version
        text changelog
    }
    ReleaseAsset {
        text download_url
        text name
        long size
    }
```

## 拉取流程

```mermaid
sequenceDiagram
    participant App as 管理器
    participant RL as RepoLoader
    participant Repo as 仓库源
    App->>RL: loadRepos()
    RL->>Repo: HTTP 拉取模块清单
    Repo->>RL: 返回 OnlineModule 列表
    RL->>RL: 解析 Release/Asset
    RL->>App: 通知 RepoListener 更新
    App->>App: 刷新 UI
```

`RepoLoader` 通过 `RepoListener` 接口向 UI 层通知加载完成与失败，实现解耦。

## 仓库源配置

管理器中可添加多个仓库源，每个源独立拉取并合并。`RepoLoader` 负责去重与缓存。

## 与模块更新的关系

仓库源提供模块清单，`update.json` 提供单模块的在线更新元信息。两者关系见 [模块更新与 OTA](./update) 与 [发布模块到仓库](../cookbook/module-repo)。

## 深入阅读

- [模块更新与 OTA](./update)
- [发布模块到仓库](../cookbook/module-repo)
- [reference · app-repo](../reference/classes/app-repo)

---

- [← Hidden API 桥接](./hiddenapi-bridge) · [✍️ 模块签名与校验](./signing) →
