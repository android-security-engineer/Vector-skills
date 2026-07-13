# db 命令

> 数据库维护（备份 / 恢复 / 重置）

## 子命令

| 子命令 | 语法 | 说明 |
| :--- | :--- | :--- |
| `backup` | `db backup PATH` | 用 `VACUUM INTO` 导出一致快照 |
| `restore` | `db restore PATH` | 从备份恢复并刷新 daemon 状态 |
| `reset` | `db reset [--force]` | 清空并重建数据库 schema |

## backup / restore

```bash
$ adb shell vector-cli --json db backup /data/local/tmp/vector_backup.db
{
  "success": true,
  "data": "Database backed up successfully to: /data/local/tmp/vector_backup.db",
  "error": null,
  "isFdAttached": false
}
```

## reset

`reset` 默认交互式确认。Agent / 自动化场景**必须加 `--force`** 跳过确认。

```bash
$ adb shell vector-cli --json db reset --force
{
  "success": true,
  "data": "Database reset successfully. Schema recreated.",
  "error": null,
  "isFdAttached": false
}
```

::: danger reset 不可逆
`db reset` 删除所有模块与作用域配置。Agent 调用前应先 `db backup`，且仅在用户明确要求时执行。
:::

## 错误情况

| 场景 | error 内容 |
| :--- | :--- | :--- |
| 未提供路径 | `Target path is required for database operations.` |
| 恢复时源文件不存在 | `Source file does not exist: <path>` |
| 删除数据库失败 | `Failed to delete database file.` |
