# config 命令

> 读写 daemon 原生配置项

## 子命令

| 子命令 | 语法 | 说明 |
| :--- | :--- | :--- |
| `get` | `config get KEY` | 读取配置值 |
| `set` | `config set KEY VALUE` | 写入配置值（VALUE 必须是 true/false） |

## 支持的配置键

| KEY | 类型 | 说明 |
| :--- | :--- | :--- |
| `status-notification` | boolean | 框架状态通知开关 |
| `verbose-log` | boolean | 详细日志开关 |

## 示例

```bash
$ adb shell vector-cli --json config get verbose-log
{
  "success": true,
  "data": { "KEY": "verbose-log", "VALUE": false },
  "error": null,
  "isFdAttached": false
}

$ adb shell vector-cli --json config set verbose-log true
{
  "success": true,
  "data": "Successfully set verbose-log to true.",
  "error": null,
  "isFdAttached": false
}
```

## 错误情况

| 场景 | error 内容 |
| :--- | :--- | :--- |
| 未知配置键 | `Unknown config key: <key>` |
| 值非布尔 | `Value must be 'true' or 'false'.` |
| 参数不足 | `Key and value required.` |
