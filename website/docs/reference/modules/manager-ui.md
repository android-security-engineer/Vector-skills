# 🎨 manager-ui — 共享管理器 UI 层

`manager-ui` 是**与后端无关**的可复用 Compose 层。它同时被 Vector 的管理器（`:manager`）与 LSPatch 的管理器消费——后者经 composite build 把 `vector:manager-ui` 替换进来。

> 命名空间：`org.matrix.vector.ui` · 依赖：Compose BOM、Navigation3、OkHttp、Coil

## 它为什么单独成一个模块

管理器的相当一部分界面与"跟谁的后端通信"无关：面板头、搜索框、氛围背景、主题色种子、store HTML 渲染、以及网络栈。把这部分抽出来有两个直接收益：

1. **两套管理器共用同一套观感**，不必各画一份；
2. **网络解析路径统一**——DoH 解析器与它的状态区块在同一个地方，两个 app 以同样方式解析域名。

## 它持有什么

| 分类 | 内容 |
| :--- | :--- |
| 通用控件 | `PanelHeader`、`SearchField`、`TabbedListPanel`、`SheetParts`、`Snackbar`、`ClippingLabel` |
| 外观 | `ambience/`（氛围背景：`MatrixRenderer`、`SnowRenderer`、`MazeRenderer`、`CircuitRenderer`）、`appearance/`（主题与外观设置） |
| 导航 | `navigation/`（`Navigator`、`NavPanels`、`PanelBar`、`FloatingPanelNav`、`TopLevelDestination`） |
| 模块与包行 | `ModuleRow`、`PackageRow`、`AppIcon`、`IconCluster`、`UpdatableVersion`、`ApiBadge` |
| 日志 | `logs/`（`LogModel`、`LogsViewModel`、`LogsScreen`、`LogContent`、`LogTraceScreen`、`StackTrace`、`WriterLabeler`） |
| Store | `store/`（`StoreNotes`、`StoreInstallHost`、`RepoDetailsViewModel`） |
| 网络 | `net/`（`HttpClientFactory`、`VectorDns`、`DohSettingSection`） |
| 本地化 | `locale/`（`LocaleController`、`AppLocale`、`LanguageSheet`、`Translators`） |
| 更新 | `update/`（`VariantPicker`、`VersionHistory`） |

## 公开依赖约定

`build.gradle.kts` 里 `api(libs.androidx.navigation3.runtime)`——因为 `NavKey` 与 `NavBackStack` 出现在**本模块的公开签名**里（`TopLevelDestination` 携带一个 route，`PanelBar` 接收一个），消费方不拿到它们就用不了这个容器。

## 与 manager 的分工

| | `manager-ui` | `manager` |
| :--- | :--- | :--- |
| 定位 | 与后端无关的 UI 与网络 | Vector 管理器的具体后端接线 |
| binder | 不持有 | `ServiceLocator` + `DaemonClient` |
| 数据 | 接收 `StateFlow` / 回调 | 定义 repository 并从 daemon 取数 |
| 消费者 | Vector 管理器、LSPatch 管理器 | 仅 Vector |

LSPatch 的管理器接进来时，把自己那一份 repository 喂给这些同样的屏幕。

## 依赖图

```mermaid
graph LR
    MGR[":manager<br/>Vector 管理器"]:::app --> UI[":manager-ui<br/>共享 UI 层"]:::lib
    LSP["LSPatch 管理器"]:::ext --> UI
    UI --> C["Compose BOM"]:::dep
    UI --> N3["Navigation3 runtime<br/>(api)"]:::dep
    UI --> OK["OkHttp + DoH"]:::dep

    classDef app fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef lib fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
    classDef dep fill:#1a2030,stroke:#6b7689,color:#cdd6e3
    classDef ext fill:#1a2030,stroke:#6b7689,color:#cdd6e3
```

## 相关

- [manager 模块](./manager)
- [模块索引](./) · [Zygisk · 寄生式管理器](../../architecture/zygisk#寄生式管理器与身份移植)
