# status 命令

> 查看框架与系统健康状态

## 语法

```bash
vector-cli [--json] status
```

## 说明

返回 daemon 版本、已启用模块数量、状态通知开关。无参数，只读。

## 示例

### 表格输出（默认）

```bash
$ adb shell vector-cli status
FRAMEWORK VERSION: 1.0.0
VERSION CODE: 100
ENABLED MODULES: 3
STATUS NOTIFICATION: true
```

### JSON 输出

```bash
$ adb shell vector-cli --json status
{
  "success": true,
  "data": {
    "Framework Version": "1.0.0",
    "Version Code": 100,
    "Enabled Modules": 3,
    "Status Notification": true
  },
  "error": null,
  "isFdAttached": false
}
```

## 返回字段

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| Framework Version | string | daemon 版本名 |
| Version Code | int | daemon 版本号 |
| Enabled Modules | int | 当前已启用模块数 |
| Status Notification | boolean | 状态通知是否开启 |
