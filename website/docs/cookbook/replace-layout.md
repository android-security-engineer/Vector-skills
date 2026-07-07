# 🖼️ 替换布局资源

> 难度 ⭐⭐⭐ · 让目标应用显示你提供的布局、图标、字符串。

## 场景

替换应用图标、改应用名、用自定义布局替换某个 Activity 的界面。

## 经典 API

实现 `IXposedHookInitPackageResources`：

```kotlin
class ResHook : IXposedHookInitPackageResources {
    override fun handleInitPackageResources(resparam: XC_InitPackageResources.InitPackageResourcesParam) {
        if (resparam.packageName != "com.target.app") return

        // 替换字符串
        resparam.res.setReplacement("com.target.app", "string", "app_name", "Hacked")

        // 替换图片（用模块自己的资源）
        resparam.res.setReplacement(
            "com.target.app", "drawable", "icon",
            XResources.DIMENSION_REPLACEMENTS /* 或 R.drawable.my_icon */
        )

        // 替换整个布局
        resparam.res.setReplacement(
            "com.target.app", "layout", "main_activity",
            R.layout.my_layout   // 模块内的布局资源 ID
        )
    }
}
```

## 底层发生了什么

```mermaid
graph TD
    REG["模块调 setReplacement"]:::in
    REG --> BIT["无锁 bitmask 缓存 O(1) 判断是否被替换"]:::core
    APP["应用请求 getDrawable / inflate"]:::app
    APP --> BIT
    BIT -->|未替换| ORIG["返回原资源（不碰锁）"]:::out
    BIT -->|有替换| MAP["查 sReplacements map"]:::core
    MAP --> REPL["返回模块替换值"]:::out
    LAY["布局 inflate"] --> XML["native ResXMLParser 解析二进制 XML"]
    XML --> MUT["resources_hook.cpp 原地改写属性 ID"]:::core
    MUT --> OUT2["系统读到模块替换后的布局"]:::out
    classDef in fill:#1a2030,stroke:#6b7689,color:#cdd6e3
    classDef core fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
    classDef app fill:#143a4a,stroke:#4fb3d8,color:#bff0f5
    classDef out fill:#1a3a1a,stroke:#5cd980,color:#bfffd0
```

详见 [架构 · 资源 Hook 子系统](../architecture/resources)。

## 替换 ID 的限制

替换的资源必须**类型兼容**：字符串只能换字符串，drawable 只能换 drawable。模块资源 ID 经 `XResources.translateResId` 翻译，框架会处理 ID 命名空间转换。

## 性能

- 字符串/图片替换：bitmask 缓存，高频请求不拖慢 UI。
- 布局替换：首次 inflate 触发二进制 XML 突变，之后缓存，开销在首次。

## 各资源类型的替换

资源 Hook 不止 layout，drawable/dimen/color/style 均可替换：

| 资源类型 | 替换方式 | 示例 |
|---------|---------|------|
| layout | `setReplacement` 指向新 layout ID | 替换整个布局 |
| drawable | 改资源 ID 指向另一 drawable | 换图标 |
| dimen | 改返回的尺寸值 | 调整间距 |
| color | 改返回的颜色值 | 换主题色 |
| style | 改 style 引用的 parent | 换样式继承 |

## 多 configuration 适配

资源在不同 configuration（夜间模式、语言、屏幕密度）下有不同值。替换时需注意：

```mermaid
flowchart TD
    A[目标资源 ID] --> B{当前 configuration?}
    B -- 夜间 --> C[查 night 限定值]
    B -- 普通 --> D[查默认值]
    C --> E[替换对应 configuration 的值]
    D --> E
```

替换夜间模式资源时，需 Hook `Resources` 在 `Configuration` 为 `UI_MODE_NIGHT_YES` 时的返回。

## 属性 ID 翻译失败排错

替换 layout 后，若新 layout 引用了目标 APK 不存在的 `@id`，运行时会抛 `Resources.NotFoundException`。对策：

- 新 layout 的 `@id` 必须使用目标 APK 已有的 ID，或用 `@android:id/*` 系统预定义 ID。
- 不要在新 layout 引用模块自带的 `@id`——模块资源与目标资源 ID 空间不共享。

## 与 setReplacement 重载差异

`XResources.setReplacement` 有多个重载，差异在于定位资源的方式：

| 重载 | 定位方式 | 适用 |
|------|---------|------|
| 按 ID | 直接传资源 ID | 已知 ID |
| 按名称+类型 | 传资源名与类型 | 不知 ID，按名找 |
| 按 type/name 全限定 | 完整限定 | 精确替换 |

## 深入阅读

- [资源与偏好](../developer/resources)
- [native · 资源重写循环](../reference/classes/native/resource-rewriter)
- [完全替换实现](./replace-implementation)

## 相关

- [资源与偏好](../developer/resources)
- [架构 · 资源 Hook](../architecture/resources)
- [legacy · resources 包](../reference/classes/legacy-resources)
