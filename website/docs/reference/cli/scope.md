# scope 命令

> 管理模块的注入作用域（目标应用清单）

## 子命令

| 子命令 | 语法 | 说明 |
| :--- | :--- | :--- |
| `ls` | `scope ls MODULE_PKG` | 列出模块作用域内的应用 |
| `add` | `scope add MODULE_PKG APP[/USER_ID]...` | 追加应用到作用域 |
| `set` | `scope set MODULE_PKG APP[/USER_ID]...` | 覆盖整个作用域 |
| `rm` | `scope rm MODULE_PKG APP[/USER_ID]...` | 从作用域移除应用 |

## 应用标识格式

`PACKAGE/USER_ID`，`USER_ID` 可省略（默认 0，主用户）。多用户场景必填。

## ls

```bash
$ adb shell vector-cli --json scope ls com.example.mod1
{
  "success": true,
  "data": [
    { "APP_PACKAGE": "com.target.app", "USER_ID": 0 }
  ],
  "error": null,
  "isFdAttached": false
}
```

## add / set / rm

```bash
$ adb shell vector-cli --json scope add com.example.mod1 com.target.app/0 com.other.app/0
{
  "success": true,
  "data": "Successfully appended 2 apps to com.example.mod1 scope.",
  "error": null,
  "isFdAttached": false
}
```

`set` 会**覆盖**整个作用域（先清空再写入），适合 Agent 做声明式配置。`add` 是幂等追加，`rm` 是幂等移除。

## 错误情况

| 场景 | error 内容 |
| :--- | :--- |
| 未提供模块包名 | `Module package name required.` |
| 模块不存在 | `Module not found: <pkg>` |
| 未提供目标应用 | `No target apps provided.` |
