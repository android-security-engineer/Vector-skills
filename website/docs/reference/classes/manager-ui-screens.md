# manager · ui 包

> 📂 [`manager/src/main/kotlin/org/matrix/vector/manager/ui/`](https://github.com/android-security-engineer/Vector-skills/tree/master/manager/src/main/kotlin/org/matrix/vector/manager/ui)
> 🎨 Navigation 3 · 各功能屏 · 主题与本地化

## 职责

`ui` 包把 repository 的 `StateFlow` 接到 Compose 屏幕上，并持有**唯一**一个 Activity。界面本身的可复用部分在 [`manager-ui`](../modules/manager-ui)，这里放的是 Vector 管理器自己的接线。

## 目录

| 目录 | 内容 |
| :--- | :--- |
| `MainActivity.kt` | 唯一 Activity（见 [manager · 入口](./manager-entry#mainactivity)） |
| `VectorApp.kt` | 导航容器：`NavDisplay` + 自适应导航套件 + 各屏 entry |
| `navigation/` | `Route.kt`（全部目的地）、`DeepLink.kt`、`NavSettings.kt` |
| `screens/` | 各功能屏及其 viewModel |
| `components/` | `Avatar`、`CommitTimeline`、`FrameworkState`、`PackageActionMenu`、`TakePart`、`TimeText` |
| `theme/` | `Theme.kt`、`AppLocale.kt`、`Translators.kt` |

## Route：目的地是类型，不是字符串

Navigation 3 把返回栈建模成一个**可观察的路由对象列表**，而不是一张路由字符串的图。好处直接：像"模块的 userId"这样的参数是构造参数，**不可能从 URL 形状的 route 里解析错**。

```kotlin
@Serializable sealed interface Route : NavKey

@Serializable
sealed interface TopLevelRoute : Route {
    @Serializable data object Home : TopLevelRoute
    @Serializable data object Modules : TopLevelRoute
    @Serializable data object Store : TopLevelRoute
    @Serializable data object Logs : TopLevelRoute
}

@Serializable data class Scope(val packageName: String, val userId: Int) : Route
@Serializable data class StoreDetail(val packageName: String) : Route
@Serializable data object SystemStatus : Route
@Serializable data object CrashTrace : Route
@Serializable data class LogTrace(val text: String) : Route
@Serializable data object Canary : Route
@Serializable data object Troubleshoot : Route
@Serializable data class FrameworkUpdate(val versionCode: Long = 0) : Route
@Serializable data class Web(val url: String) : Route
```

`TOP_LEVEL_DESTINATIONS` 是面板的**目录与默认顺序**（Home / Modules / Store / Logs）。阅读者自己的顺序与隐藏了哪些面板在 `SettingsRepository` 的 `nav_panels` 里，由 `manager-ui` 的 `NavPanels` 建模。

> [!IMPORTANT]
> **隐藏一个面板从不把它从这个文件里删掉。** 返回栈按类名持久化 `NavKey`——`NavKeySerializer` 用裸 `Class.forName` 解析且没有兜底——而 `NavDisplay` 的 `entryProvider` 对没给过的 key 会抛异常。所以一个保存下来的栈若指向已删除的面板，结果是**崩溃**而不是一个过期的标签页。隐藏是关于导航容器的事实，与别的无关。

### 两个"不带参数"的刻意设计

| Route | 为什么不带参数 |
| :--- | :--- |
| `CrashTrace` | 永远只有一份崩溃值得打开——**最新那份**，屏幕自己从磁盘读。于是这条 route 能挺过进程死亡，而跟进崩溃报告恰恰极可能伴随进程死亡 |
| `LogTrace(text)` | 带**文本**而不是行号：它来自的日志窗口是分页且过滤的，打开时可能已经滚走了。几条 KB 的文本，返回栈扛得住 |

## VectorApp

`NavDisplay` + `NavigationSuiteScaffold`（手机底部导航 / 平板侧栏，由 `currentWindowAdaptiveInfo` 决定）。同时装上 `manager-ui` 的 `FloatingPanelNav`、`PanelBar`、`Navigator`，以及 `RepoDetailsScreen` 等共享屏。

## DeepLink

判断**目的地**而不是"哪个回调跑了"。寄生模式下 zygisk hooker 自己保存/恢复 activity 状态，且 `ParasiticManagerSystemHooker` 用的是宿主 `com.android.shell` activity 的 `ActivityInfo`（只覆盖进程名、主题、flags），所以 `launchMode` 是宿主的、`onNewIntent` 可能永不触发。两条路径都交给 `DeepLink` 判断，由它记住上一 次已应用的目的地，从而抑制重复。

`onDestroy` 时若 `isFinishing` 则 `forget()`——object 的这份记忆会活过 activity，在平台只是缓存着的进程里会一直压着同一个目的地的重复。

## 各功能屏

| 屏 | Route | viewModel |
| :--- | :--- | :--- |
| `home/HomeScreen` | `Home` | `HomeViewModel` |
| `home/SystemStatusScreen` | `SystemStatus` | — |
| `home/CrashTraceScreen` | `CrashTrace` | — |
| `home/HomeAppearanceSheet` | — | — |
| `modules/ModulesScreen` | `Modules` | `ModulesViewModel` |
| `modules/ScopeScreen` | `Scope` | `ScopeViewModel` |
| `canary/CanaryScreen` | `Canary` | `CanaryViewModel` |
| `update/FrameworkUpdateScreen` | `FrameworkUpdate` | `FrameworkUpdateViewModel` |
| `report/TroubleshootScreen` | `Troubleshoot` | — |
| `web/WebScreen` | `Web` | — |
| `splash/SplashScreen` | — | `SplashGate` |

## theme/

| 文件 | 说明 |
| :--- | :--- |
| `Theme.kt` | `VectorTheme` |
| `AppLocale.kt` | `LocalizedContent` / `LocalizedOverlay`——**语言覆盖在 composition 里应用**，不在 `setApplicationLocales`（后者以已安装包为键，寄生模式下不存在） |
| `Translators.kt` | 译者名单 |

> 对话框与 sheet 是**自己的窗口**，Compose 进入时会用那个窗口的 context 重建 Android composition locals——语言覆盖会在边界上丢掉。所以共享界面通过 `LocalDialogLocalizer` 重新应用它，而它必须出现在任何可能打开这类界面的作用域里，而不只是第一个打开它们的地方。

## 相关

- [manager · 入口](./manager-entry) · [manager · data](./manager-data) · [manager · ipc](./manager-ipc)
- [manager-ui 模块](../modules/manager-ui)
