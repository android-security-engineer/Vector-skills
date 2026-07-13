# modules 命令

> 管理 Xposed 模块（列出 / 启用 / 禁用）

## 子命令

| 子命令 | 语法 | 说明 |
| :--- | :--- | :--- |
| `ls` | `modules ls [-e] [-d]` | 列出已安装模块 |
| `enable` | `modules enable PKG [PKG...]` | 批量启用模块 |
| `disable` | `modules disable PKG [PKG...]` | 批量禁用模块 |

## ls

```bash
$ adb shell vector-cli --json modules ls
{
  "success": true,
  "data": [
    { "PACKAGE": "com.example.mod1", "UID": 10001, "STATUS": "enabled" },
    { "PACKAGE": "com.example.mod2", "UID": 10002, "STATUS": "disabled" }
  ],
  "error": null,
  "isFdAttached": false
}
```

### 过滤选项

- `-e` / `--enabled`：只显示已启用
- `-d` / `--disabled`：只显示已禁用

## enable / disable

```bash
$ adb shell vector-cli --json modules enable com.example.mod1 com.example.mod2
{
  "success": true,
  "data": {
    "Enabled": ["com.example.mod1"],
    "Failed": ["com.example.mod2"]
  },
  "error": null,
  "isFdAttached": false
}
```

`data` 始终包含 `Enabled`/`Disabled`（成功列表）与 `Failed`（失败列表），便于 Agent 判断部分失败。

## 错误情况

| 场景 | error 内容 |
| :--- | :--- |
| 未提供包名 | `No packages provided to enable.` |
| 模块未安装 | 该包进入 `Failed` 列表，`success` 仍为 true |
