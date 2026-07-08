# 数据库 Schema

> Daemon 用 SQLite 持久化模块注册、作用域、模块配置。本页基于 [`daemon/.../data/Database.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/data/Database.kt) 的真实 schema。

## 概览

| 项 | 值 |
|----|----|
| 存储 | SQLite（`SQLiteOpenHelper`） |
| 当前版本 | 4（`DB_VERSION`） |
| 数据库文件 | `FileSystem.dbPath` |
| 并发模式 | WAL（`enableWriteAheadLogging`） |
| 外键约束 | 开启（`setForeignKeyConstraintsEnabled(true)`） |
| 写性能 | `PRAGMA synchronous=NORMAL` |

## 三张表

### modules — 模块注册表

```sql
CREATE TABLE IF NOT EXISTS modules (
    mid integer PRIMARY KEY AUTOINCREMENT,
    module_pkg_name text NOT NULL UNIQUE,
    apk_path text NOT NULL,
    enabled BOOLEAN DEFAULT 0 CHECK (enabled IN (0, 1)),
    auto_include BOOLEAN DEFAULT 0 CHECK (auto_include IN (0, 1))
);
```

| 字段 | 说明 |
|------|------|
| `mid` | 自增主键，作用域与配置表的外键来源 |
| `module_pkg_name` | 模块包名，唯一 |
| `apk_path` | 模块 APK 路径 |
| `enabled` | 是否启用 |
| `auto_include` | 是否自动包含进作用域（v4 新增） |

> Daemon 自身作为一个特殊模块写入：`INSERT OR IGNORE INTO modules (module_pkg_name, apk_path) VALUES ('lspd', ?)`。

### scope — 作用域表

```sql
CREATE TABLE IF NOT EXISTS scope (
    mid integer,
    app_pkg_name text NOT NULL,
    user_id integer NOT NULL,
    PRIMARY KEY (mid, app_pkg_name, user_id),
    CONSTRAINT scope_module_constraint FOREIGN KEY (mid) REFERENCES modules (mid) ON DELETE CASCADE
);
```

删除模块时，其作用域行因 `ON DELETE CASCADE` 自动清理。

### configs — 模块配置表

```sql
CREATE TABLE IF NOT EXISTS configs (
    module_pkg_name text NOT NULL,
    user_id integer NOT NULL,
    `group` text NOT NULL,
    `key` text NOT NULL,
    data blob NOT NULL,
    PRIMARY KEY (module_pkg_name, user_id, `group`, `key`),
    CONSTRAINT config_module_constraint FOREIGN KEY (module_pkg_name) REFERENCES modules (module_pkg_name) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS configs_idx ON configs (module_pkg_name, user_id);
```

`data` 为 blob，存储模块通过 `XRemotePreferences` 持久化的任意配置。

## ER 图

```mermaid
erDiagram
    modules ||--o{ scope : "mid"
    modules ||--o{ configs : "module_pkg_name"
    modules {
        integer mid PK
        text module_pkg_name UK
        text apk_path
        boolean enabled
        boolean auto_include
    }
    scope {
        integer mid FK
        text app_pkg_name PK
        integer user_id PK
    }
    configs {
        text module_pkg_name PK
        integer user_id PK
        text group PK
        text key PK
        blob data
    }
```

## 版本迁移

```mermaid
flowchart TD
    A[DB v1 初始] --> B{onUpgrade}
    B --> C[v2: 重建 scope/configs 加严约束]
    C --> D[v3: scope 中 android→system]
    D --> E[v4: modules 加 auto_include 列]
    E --> F[当前 v4]
    G[LSPosed v101+] --> H{onDowngrade}
    H --> I[rename lsp_* 表]
    I --> J[创建 Vector schema]
    J --> K[三步数据搬运]
    K --> L[清理 lsp_* 表]
```

### onUpgrade（Vector 内部升级）

| 版本跨越 | 改动 |
|---------|------|
| <2 | 重建 `scope`/`configs` 加严格约束，从 `old_scope`/`old_configs` 搬数据 |
| <3 | `scope.app_pkg_name` 中 `'android'` → `'system'` |
| <4 | `modules` 加 `auto_include` 列 |

### onDowngrade（从 LSPosed 迁移）

当检测到 LSPosed 数据库（`oldVersion >= 101`）时，执行迁移而非清空：

1. 备份原库到 `modules_config_lsposed.db`
2. rename LSPosed 的 `modules`/`modules_state`/`scope`/`module_configs` 为 `lsp_*`
3. 创建 Vector schema
4. 三步数据搬运：
   - modules：合并 `lsp_modules` + `lsp_modules_state`（取 enabled 的 MAX）
   - scope：通过 `module_pkg_name` 关联到新 `mid`
   - configs：直接搬（`group_name`/`key_name` → `group`/`key`）
5. 清理 `lsp_*` 等遗留表

若 `oldVersion < 101`（未知高版本），直接 wipe 重建。

> 迁移失败会 `wipeDatabase` + `onCreate` 回到干净状态，保证不阻塞启动。机制见 [容错与降级](./fault-tolerance)。

## 深入阅读

- [Daemon 守护进程](./daemon) — 数据库的宿主
- [容错与降级](./fault-tolerance) — 迁移失败的兜底
- [reference · daemon-data](../reference/classes/daemon-data) — 数据层类参考

---

- [← 清单文件格式](./config-format) · [👁️ Hidden API 桥接](./hiddenapi-bridge) →
