# log 命令

> 查看、跟随、清理框架日志

## 子命令

| 子命令 | 语法 | 说明 |
| :--- | :--- | :--- |
| `cat` | `log cat [-v]` | 一次性输出日志后退出 |
| `tail` | `log tail [-v]` | 实时跟随日志（不退出） |
| `clear` | `log clear [-v]` | 清空日志缓冲 |

`-v` / `--verbose`：操作 verbose daemon 日志而非模块日志。

## cat

```bash
$ adb shell vector-cli --json log cat
{
  "success": true,
  "data": null,
  "error": null,
  "isFdAttached": true
}
```

`isFdAttached: true` 时，日志内容通过文件描述符**附带传输**并打印到 stdout，不在 `data` 字段中。Agent 若需结构化日志，应对 stdout 文本自行解析。

## clear

```bash
$ adb shell vector-cli --json log clear -v
{
  "success": true,
  "data": "Logs cleared successfully.",
  "error": null,
  "isFdAttached": false
}
```

## Agent 使用注意

`log tail` 是阻塞式流式输出，**不适合**作为一次性工具调用。Agent 需要日志时用 `log cat`；需实时监控应通过 `adb logcat` 而非 MCP 工具。

### 作为 MCP 工具

`vector_log_cat` 工具封装了 `log cat`。由于 `log cat` 走文件描述符附带传输，stdout 是日志原文而非 JSON，MCP 工具直接返回按行切分的文本（`{ lines: [...], raw: "..." }`），不经过 JSON 解析。Agent 拉取后可自行按行分析。
