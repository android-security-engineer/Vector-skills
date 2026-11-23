# 文档站第四轮细节深化与数量扩充 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development`
> Steps use checkbox (`- [ ]`) syntax.

**Goal:** 在 251 篇基础上，新增 6 篇填补架构与配方缺口（database-schema/hiddenapi-bridge/repo-protocol/signing/hook-broadcast-receiver/network-hook-okhttp），扩充 7 篇上一轮偏薄文档的细节讲解（changelog/comparison/fault-tolerance/hook-lambda/dynamic-dex-loading/developer-native/quickstart），使文档站深度进一步提升。

**Architecture:** 调研（已完成，源码已读）→ Task 1 注册 6 个新页到 config.ts 侧边栏 → Task 2-5 并行新增 4 篇 architecture 页（基于 Database.kt/HiddenApiBridge.java/RepoLoader.java/InstallerVerifier.kt 真实源码）+ 2 篇 cookbook 配方（基于 VectorService.kt/App.java 真实用法）→ Task 6-7 并行扩充 7 篇偏薄文档（每篇追加 2-4 个细节章节）→ Task 8 全站构建零死链验证 + 提交。数据流：真实源码 → 准确的架构/参考文档 → 交叉链接 → 构建兜底。

**Tech Stack:** VitePress 1.6.4，vitepress-plugin-mermaid（命名导出 `{ MermaidPlugin }`），`srcExclude: ['**/superpowers/**']`（已配置），`ignoreDeadLinks: false` 严格模式，简体中文，源码链接锚定 `https://github.com/android-security-engineer/Vector-skills/blob/master/<path>`。

**Risks:**
- 新增 architecture 页跨到 `reference/classes/<子目录>/` 的相对链接易少写一层 → 缓解：`architecture/x.md` → `../reference/classes/sub/y`（深两级），每篇注释链接规则，Task 8 构建兜底
- `developer/native.md` 升格扩充可能与 `cookbook/native-hook.md` 内容重复 → 缓解：developer 聚焦 `native_api.h` API 表 + Dobby 速查 + 构建配置，cookbook 聚焦可运行示例，分工写明
- database-schema 的 ER 图与迁移时间线必须对应 Database.kt 真实 schema（3 表 modules/scope/configs，4 版本，LSPosed 迁移）→ 缓解：已读源码，按真实 DDL 写
- changelog 扩充的 LSPosed→Vector 迁移细节需对应 `Database.kt::onDowngrade` → 缓解：已确认 rename `lsp_*` 表 + 三步数据搬运逻辑

---

### Task 1: 注册 6 个新页到侧边栏

**Depends on:** None
**Files:**
- Modify: `website/docs/.vitepress/config.ts`（architecture sidebar 深入机制组 + cookbook sidebar）

- [ ] **Step 1: 在 architecture sidebar 深入机制组新增 4 条**

文件: `website/docs/.vitepress/config.ts`（`sidebar['/architecture/']` 中 `text: '深入机制'` 分组的 items，当前末尾是 `{ text: '🛡️ 容错与降级', link: '/architecture/fault-tolerance' }`）

在「🛡️ 容错与降级」之后追加 4 条：

```typescript
            { text: '🛡️ 容错与降级', link: '/architecture/fault-tolerance' },
            { text: '🗄️ 数据库 Schema', link: '/architecture/database-schema' },
            { text: '👁️ Hidden API 桥接', link: '/architecture/hiddenapi-bridge' },
            { text: '📦 仓库源协议', link: '/architecture/repo-protocol' },
            { text: '✍️ 模块签名与校验', link: '/architecture/signing' }
```

- [ ] **Step 2: 在 cookbook sidebar 新增 2 个配方条目**

文件: `website/docs/.vitepress/config.ts`（`sidebar['/cookbook/']` 的 items，当前有 `{ text: '📦 运行时动态加载 DEX', link: '/cookbook/dynamic-dex-loading' }`）

在「📦 运行时动态加载 DEX」之后、「✅ 发布前自检清单」之前插入 2 条：

```typescript
            { text: '📦 运行时动态加载 DEX', link: '/cookbook/dynamic-dex-loading' },
            { text: '📻 Hook 动态广播接收器', link: '/cookbook/hook-broadcast-receiver' },
            { text: '🌐 Hook OkHttp 网络栈', link: '/cookbook/network-hook-okhttp' },
            { text: '✅ 发布前自检清单', link: '/cookbook/repo-publish-checklist' }
```

- [ ] **Step 3: 验证 config.ts 语法**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills/website && npx vitepress build docs 2>&1 | grep -iE "SyntaxError|Unexpected token|Cannot read config" | head -5`
Expected:
  - 无输出（config.ts 解析正常；此时新页文件未创建会出现死链报错，属正常，Task 8 修复）

- [ ] **Step 4: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/.vitepress/config.ts && git commit -m "docs(nav): 注册 database-schema/hiddenapi-bridge/repo-protocol/signing 与两个 cookbook 配方到侧边栏"`

---

### Task 2: 创建 database-schema.md — 基于 Database.kt 真实 schema

**Depends on:** Task 1
**Files:**
- Create: `website/docs/architecture/database-schema.md`

> 源码依据：`daemon/src/main/kotlin/org/matrix/vector/daemon/data/Database.kt`（178 行）。DB_VERSION=4，3 表 modules/scope/configs，外键级联 ON DELETE CASCADE，WAL + synchronous=NORMAL，onDowngrade 含 LSPosed→Vector 迁移逻辑（rename `lsp_*` 表 + 三步数据搬运），onUpgrade 有 v2/v3/v4 三步迁移。

- [ ] **Step 1: 创建 architecture/database-schema.md**

```markdown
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
```

- [ ] **Step 2: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/architecture/database-schema.md && git commit -m "docs(architecture): 新增数据库 Schema 页，基于 Database.kt 真实 schema 与迁移逻辑"`

---

### Task 3: 创建 hiddenapi-bridge.md 与 repo-protocol.md

**Depends on:** Task 1
**Files:**
- Create: `website/docs/architecture/hiddenapi-bridge.md`
- Create: `website/docs/architecture/repo-protocol.md`

> 源码依据：`hiddenapi/bridge/src/main/java/hidden/HiddenApiBridge.java`（151 行，30+ 桥接方法）；`app/.../repo/RepoLoader.java`（323 行）+ `repo/model/`（OnlineModule/Release/ReleaseAsset/Collaborator）。

- [ ] **Step 1: 创建 architecture/hiddenapi-bridge.md**

```markdown
# Hidden API 桥接

> Android 的 hidden/@hide API 无法通过普通 SDK 访问。Vector 通过 `HiddenApiBridge` 在运行期反射调用这些 API。本页基于 [`hiddenapi/bridge/.../HiddenApiBridge.java`](https://github.com/android-security-engineer/Vector-skills/blob/master/hiddenapi/bridge/src/main/java/hidden/HiddenApiBridge.java)。

## 桥接 vs 桩

| 机制 | 阶段 | 作用 |
|------|------|------|
| stubs（桩） | 编译期 | 提供占位类签名，让代码能编译通过 |
| bridge（桥） | 运行期 | 反射调用系统真实 hidden 方法 |

> stubs 详见 [Hidden API 桩总览](../reference/hiddenapi/stubs)，bridge 方法参考见 [bridge 桥方法](../reference/classes/hiddenapi/bridge-methods-invoke)。

## 桥接方法分类

`HiddenApiBridge` 提供 30+ 个静态方法，按目标类分组：

| 目标类 | 代表方法 | 用途 |
|--------|---------|------|
| `AssetManager` | `addAssetPath` | 追加资源路径 |
| `Binder` | `allowBlocking` | 允许阻塞式 binder 调用 |
| `Resources` | `setImpl` / `getCompatibilityInfo` | 资源实现替换 |
| `PackageInstaller` | `SessionParams_installFlags`（get/set） | 读取/设置安装 flags |
| `Context` | `getActivityToken` / `registerReceiverAsUser` | 跨用户注册接收器 |
| `ApplicationInfo` | `credentialProtectedDataDir` / `resourceDirs` / `overlayPaths`（get/set） | 应用信息字段访问 |
| `Os` | `ioctlInt` | 底层 ioctl |
| `ActivityManager` | `UID_OBSERVER_*` / `PROCESS_STATE_UNKNOWN` | 常量获取 |
| `UserHandle` | `ALL` / `UserHandle(int)` | 用户句柄构造 |
| `Environment` | `getDataProfilesDePackageDirectory` | 用户 profile 目录 |

## 协作流程

```mermaid
sequenceDiagram
    participant Caller as 框架代码
    participant Bridge as HiddenApiBridge
    participant Stub as 编译期 stub
    participant Real as 系统真实 API
    Caller->>Stub: 编译期引用 stub 签名
    Caller->>Bridge: 运行期调用 bridge 静态方法
    Bridge->>Real: 反射 invoke 真实 hidden API
    Real->>Bridge: 返回结果
    Bridge->>Caller: 转发结果
```

## 为什么不直接反射

直接 `Class#getDeclaredMethod` 调用 hidden API 会触发 Android 的 hidden API 限制策略（Android 9+）。`HiddenApiBridge` 通过框架提前解除限制或使用 unrestricted 接口绕过。机制见 [Hidden API 桥与桩](../reference/modules/hiddenapi)。

## 深入阅读

- [Hidden API 模块总览](../reference/modules/hiddenapi)
- [bridge 桥方法参考](../reference/classes/hiddenapi/bridge-methods-invoke)
- [stubs 桩总览](../reference/hiddenapi/stubs)

---

- [← 数据库 Schema](./database-schema) · [📦 仓库源协议](./repo-protocol) →
```

- [ ] **Step 2: 创建 architecture/repo-protocol.md**

```markdown
# 仓库源协议

> 模块仓库源（repo）是 Vector 在线模块分发的来源。本页基于 [`app/.../repo/RepoLoader.java`](https://github.com/android-security-engineer/Vector-skills/blob/master/app/src/main/java/org/lsposed/manager/repo/RepoLoader.java) 与 `repo/model/` 的数据模型。

## 数据模型

仓库源返回的数据由 4 个模型组成：

| 模型 | 含义 | 关键字段 |
|------|------|---------|
| `OnlineModule` | 一个在线模块 | 包名、名称、描述、最新版本、releases |
| `Release` | 一次发布 | 版本号、changelog、assets |
| `ReleaseAsset` | 发布产物 | 下载 URL、文件名、大小 |
| `Collaborator` | 协作者 | 名称、角色 |

```mermaid
erDiagram
    OnlineModule ||--o{ Release : "包含"
    Release ||--o{ ReleaseAsset : "产物"
    OnlineModule ||--o{ Collaborator : "协作者"
    OnlineModule {
        text pkg_name PK
        text name
        text description
    }
    Release {
        text version
        text changelog
    }
    ReleaseAsset {
        text download_url
        text name
        long size
    }
```

## 拉取流程

```mermaid
sequenceDiagram
    participant App as 管理器
    participant RL as RepoLoader
    participant Repo as 仓库源
    App->>RL: loadRepos()
    RL->>Repo: HTTP 拉取模块清单
    Repo->>RL: 返回 OnlineModule 列表
    RL->>RL: 解析 Release/Asset
    RL->>App: 通知 RepoListener 更新
    App->>App: 刷新 UI
```

`RepoLoader` 通过 `RepoListener` 接口向 UI 层通知加载完成与失败，实现解耦。

## 仓库源配置

管理器中可添加多个仓库源，每个源独立拉取并合并。`RepoLoader` 负责去重与缓存。

## 与模块更新的关系

仓库源提供模块清单，`update.json` 提供单模块的在线更新元信息。两者关系见 [模块更新与 OTA](./update) 与 [发布模块到仓库](../cookbook/module-repo)。

## 深入阅读

- [模块更新与 OTA](./update)
- [发布模块到仓库](../cookbook/module-repo)
- [reference · app-repo](../reference/classes/app-repo)

---

- [← Hidden API 桥接](./hiddenapi-bridge) · [✍️ 模块签名与校验](./signing) →
```

- [ ] **Step 3: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/architecture/hiddenapi-bridge.md website/docs/architecture/repo-protocol.md && git commit -m "docs(architecture): 新增 Hidden API 桥接与仓库源协议两篇架构页"`

---

### Task 4: 创建 signing.md 与两个 cookbook 配方

**Depends on:** Task 1
**Files:**
- Create: `website/docs/architecture/signing.md`
- Create: `website/docs/cookbook/hook-broadcast-receiver.md`
- Create: `website/docs/cookbook/network-hook-okhttp.md`

> 源码依据：`daemon/.../utils/InstallerVerifier.kt`（28 行，ApkVerifier + 证书钉死）；`daemon/.../VectorService.kt::registerReceivers`（5+ IntentFilter）；`app/.../App.java`（OkHttpClient.Builder + HttpLoggingInterceptor）。

- [ ] **Step 1: 创建 architecture/signing.md**

```markdown
# 模块签名与校验

> Vector 对管理器 APK 做签名钉死校验，防止管理器被篡改。本页基于 [`daemon/.../utils/InstallerVerifier.kt`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/utils/InstallerVerifier.kt)。

## 校验机制

`InstallerVerifier.verifyInstallerSignature(path)` 使用 `com.android.apksig.ApkVerifier` 校验 APK 签名：

```mermaid
flowchart TD
    A[传入 APK 路径] --> B[ApkVerifier 校验签名链]
    B --> C{isVerified?}
    C -- 否 --> D[抛 IOException: signature not verified]
    C -- 是 --> E[取主证书]
    E --> F{证书 == SignInfo.CERTIFICATE?}
    F -- 否 --> G[抛 IOException: signature mismatch]
    F -- 是 --> H[校验通过]
```

## 证书钉死

不信任系统证书库，而是与 `SignInfo.CERTIFICATE` 常量逐字节比对（`contentEquals`）。这意味着：

- 管理器必须用**固定密钥**签名，否则 daemon 拒绝服务。
- 重打包管理器会破坏签名，导致校验失败。

## 校验范围

| 范畴 | 是否校验 | 说明 |
|------|---------|------|
| 管理器 APK | ✅ | `verifyInstallerSignature` 钉死证书 |
| 第三方模块 APK | ❌ | 不校验，模块可自签名 |
| Daemon 自身 | 由系统 | Magisk 模块加载链保障 |

> 这是**防误装**而非**防恶意**——拥有 root 的攻击者可绕过 daemon 校验。安全边界见 [安全与责任](../guide/safety) 与 [安全披露政策](../about/security-policy)。

## 与类名混淆的配合

签名钉死保证管理器身份，类名混淆（见 [类名混淆](./obfuscation)）增加逆向成本。两者共同构成管理器的隐蔽性。机制见 [安全与隐蔽性](./security)。

## 深入阅读

- [安全与隐蔽性](./security)
- [类名混淆](./obfuscation)
- [安全披露政策](../about/security-policy)

---

- [← 仓库源协议](./repo-protocol) · [🗄️ 数据库 Schema](./database-schema) →
```

- [ ] **Step 2: 创建 cookbook/hook-broadcast-receiver.md**

```markdown
# Hook 动态广播接收器

> 应用常通过 `registerReceiver` 动态注册 BroadcastReceiver。本配方讲解 Hook 动态注册调用与广播分发的模式。源码参考 [`daemon/.../VectorService.kt::registerReceivers`](https://github.com/android-security-engineer/Vector-skills/blob/master/daemon/src/main/kotlin/org/matrix/vector/daemon/VectorService.kt) 的真实 IntentFilter 用法。

## 常见场景

- 监控目标应用注册了哪些广播
- 拦截某广播不让目标收到
- 在目标注册的 receiver 上追加处理

## Hook registerReceiver 调用

拦截 `Context.registerReceiver`，审计目标注册的 IntentFilter：

```java
XposedHelpers.findAndHookMethod(
    Context.class,
    "registerReceiver",
    BroadcastReceiver.class, IntentFilter.class,
    new XC_MethodHook() {
        @Override
        protected void beforeHookedMethod(MethodHookParam param) {
            IntentFilter filter = (IntentFilter) param.args[1];
            XposedBridge.log("registerReceiver actions:");
            for (String action : filter.getActionList()) {  // 见各版本 API
                XposedBridge.log("  " + action);
            }
        }
    }
);
```

> `registerReceiver` 有多个重载（带 flags、带 UserHandle 等），需按目标调用的重载精确匹配参数类型。Vector 自身在 `VectorService.registerReceivers` 用 `registerReceiverCompat` 注册了 configuration/uid_removed/locked_boot_completed 等多个 filter。

## 真实 IntentFilter 示例（来自 Vector 自身）

| Filter | Action |
|--------|--------|
| configFilter | `ACTION_CONFIGURATION_CHANGED` |
| uidFilter | `ACTION_UID_REMOVED` |
| bootFilter | `ACTION_LOCKED_BOOT_COMPLETED`（SYSTEM_HIGH_PRIORITY） |
| openManagerFilter | `NotificationManager.openManagerAction` |
| moduleScopeFilter | `NotificationManager.moduleScopeAction`（dataScheme=module） |

## 流程

```mermaid
sequenceDiagram
    participant App as 目标应用
    participant Ctx as Context
    participant V as Vector Hook
    participant Sys as 系统 AMS
    App->>Ctx: registerReceiver(receiver, filter)
    Ctx->>V: beforeHookedMethod
    V->>V: 审计/改 filter
    V->>Ctx: 放行或替换
    Ctx->>Sys: 注册到 AMS
    Sys->>App: 广播送达 receiver
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| `registerReceiver` 重载多 | 按 `XposedBridge` log 确认目标调用的重载再 Hook |
| exported receiver 安全限制（Android 13+） | 注意 `RECEIVER_EXPORTED`/`RECEIVER_NOT_EXPORTED` flags |
| 改 filter 后目标收不到预期广播 | 替换前保留原 action |
| 静态 receiver（manifest 注册）不在本配方范围 | 静态 receiver 需 Hook `PackageManager` 解析 |

## 深入阅读

- [模块广播通信](./broadcast-module) — 模块与管理器间通信
- [Hook API](../developer/hook-api) — 基础 Hook 用法
- [reference · daemon/VectorService](../reference/classes/daemon/vector-service)

---

- [← 🌐 Hook OkHttp 网络栈](./network-hook-okhttp) · [📦 运行时动态加载 DEX](./dynamic-dex-loading) →
```

- [ ] **Step 3: 创建 cookbook/network-hook-okhttp.md**

```markdown
# Hook OkHttp 网络栈

> OkHttp 是 Android 最流行的网络库。本配方讲解 Hook OkHttp 请求/响应的常见切入点。源码参考 [`app/.../App.java`](https://github.com/android-security-engineer/Vector-skills/blob/master/app/src/main/java/org/lsposed/manager/App.java) 的 OkHttpClient 构建方式。

## 常见场景

- 审计目标应用的网络请求
- 修改请求头/响应体
- 注入自定义拦截器

## 切入点选择

| 切入点 | 适用 | 优势 |
|--------|------|------|
| `OkHttpClient` 构造 | 全局注入 Interceptor | 一次拦截所有请求 |
| `RealCall.execute` | 拦截同步请求 | 看到最终 Request |
| `Interceptor.intercept` | 已有拦截链 | 改 Chain |
| `Response.body` | 改响应 | 后处理 |

## 注入自定义 Interceptor

Hook `OkHttpClient.Builder.build`，在构建出的 client 上追加拦截器：

```java
XposedHelpers.findAndHookMethod(
    "okhttp3.OkHttpClient$Builder",
    lpparam.classLoader,
    "build",
    new XC_MethodHook() {
        @Override
        protected void afterHookedMethod(MethodHookParam param) {
            Object builder = param.thisObject;
            Object client = param.getResult();
            // 通过反射 addInterceptor 注入自己的拦截器
            Object myInterceptor = Proxy.newProxyInstance(
                lpparam.classLoader,
                new Class[]{ /* Interceptor 接口 */ },
                (proxy, method, args) -> {
                    XposedBridge.log("okhttp request intercepted");
                    return null;  // 实际应调用 chain.proceed
                }
            );
            // 注意：build 后追加 interceptor 需重建 client
        }
    }
);
```

> 更稳妥的做法是 Hook `Builder.addInterceptor` 之前的构造点，或在 `Builder` 内部 list 上 prepend。Vector 自身在 `App.getOkHttpClient` 用 `HttpLoggingInterceptor`（HEADERS 级别）做日志拦截。

## 流程

```mermaid
sequenceDiagram
    participant App as 目标应用
    participant Client as OkHttpClient
    participant V as Vector Hook
    participant Server as 远程服务器
    App->>Client: newCall(request).execute()
    Client->>V: Interceptor 拦截
    V->>V: 审计/改 Request
    V->>Server: 发送
    Server->>V: Response
    V->>V: 审计/改 Response
    V->>App: 返回
```

## 陷阱速查

| 陷阱 | 对策 |
|------|------|
| OkHttp 混淆后类名变化 | 用 `Bridge` 识别或按特征方法定位 |
| `RealCall` 异步 enqueue 与同步 execute 不同 | 分别 Hook 或 Hook `Interceptor` 链 |
| 响应体只能读一次（是流） | `peekBody` 或缓存后重放 |
| HTTPS 证书校验失败 | 不要为 Hook 关闭校验，改用 `SSLContext` 信任 |

## 深入阅读

- [Hook API](../developer/hook-api)
- [日志与调试](./debugging)
- [reference · app/update-util](../reference/classes/app/update-util)

---

- [← 📻 Hook 动态广播接收器](./hook-broadcast-receiver) · [📡 模块广播通信](./broadcast-module) →
```

- [ ] **Step 4: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/architecture/signing.md website/docs/cookbook/hook-broadcast-receiver.md website/docs/cookbook/network-hook-okhttp.md && git commit -m "docs: 新增签名校验/Hook 广播接收器/Hook OkHttp 三篇"`

---

### Task 5: 扩充 about/changelog.md — 补兼容矩阵与迁移注意

**Depends on:** None
**Files:**
- Modify: `website/docs/about/changelog.md`（当前 48 行，在「后续路线」之前追加章节）

- [ ] **Step 1: 读取 changelog.md 确认结构**

Run: `cat /home/cc11001100/github/android-security-engineer/Vector-skills/website/docs/about/changelog.md`
Expected:
  - 输出含「## 后续路线」章节，作为追加定位锚点

- [ ] **Step 2: 在「后续路线」之前追加兼容矩阵与迁移章节**

文件: `website/docs/about/changelog.md`（在 `## 后续路线` 行之前插入以下内容）

```markdown
## 版本兼容矩阵

| Vector | Android | API level | Zygisk 实现 |
|--------|---------|-----------|-----------|
| 2.0 | 8.1 – 17 Beta | 27 – 36 | Magisk 内置 / NeoZygisk / ReZygisk |

详细兼容性见 [兼容性矩阵](../guide/compatibility)。

## 从 LSPosed 迁移

Vector 2.0 内置 LSPosed→Vector 数据库自动迁移（见 [数据库 Schema](../architecture/database-schema) 的 onDowngrade 逻辑）：

- 检测到 LSPosed 数据库（v101+）时，自动备份并迁移模块、作用域、配置。
- 三步搬运：modules（合并状态）、scope（重映射 mid）、configs（字段重命名）。
- 迁移失败自动回退到干净状态，不阻塞启动。

API 层面，Vector 复用 LSPosed/Xposed 模块生态，迁移成本见 [从 LSPosed 迁移](../developer/migration)。

## 已知问题

- 部分 OEM ROM（MIUI/ColorOS）下 late injection 可能失效 → 见 [故障排查](../guide/troubleshooting)。
- Android 10 上 dex2oat hook 需 `memfd_create` 绕过命名空间限制（2.0 已修复）。
- API 101 迁移尚未完成，2.0 仍为 API 100 时代实现。

```

- [ ] **Step 3: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/about/changelog.md && git commit -m "docs(about): 扩充更新日志页，补版本兼容矩阵/LSPosed 迁移/已知问题"`

---

### Task 6: 扩充 comparison.md 与 fault-tolerance.md

**Depends on:** None
**Files:**
- Modify: `website/docs/guide/comparison.md`（当前 76 行）
- Modify: `website/docs/architecture/fault-tolerance.md`（当前 90 行）

- [ ] **Step 1: 在 comparison.md 的「深入阅读」之前追加性能与迁移章节**

文件: `website/docs/guide/comparison.md`（在 `## 深入阅读` 行之前插入）

```markdown
## 性能量级对比

| 方案 | 单次 Hook 调用开销 | 机制原因 |
|------|------------------|---------|
| Vector / LSPosed | ~ns 级 | ART 方法级直接跳转 |
| EdXposed | ~ns 级 | 同为 ART 方法级 |
| Frida | ~µs 级 | JS 桥接 + QuickJS/V8 上下文切换 |

> 数值为机制推导的量级，非实测 benchmark。Vector 通过 dex2oat 劫持避免内联干扰，见 [dex2oat 编译劫持](../architecture/dex2oat)。

## 模块迁移成本

| 迁移路径 | 成本 | 说明 |
|---------|------|------|
| LSPosed → Vector | 低 | API 兼容，数据库自动迁移 |
| Xposed → Vector | 中 | legacy API 兼容，部分 API 需适配 |
| Frida → Vector | 高 | 脚本→常驻模块，重写 |

## API 差异速查

| 能力 | legacy `XposedBridge` | libxposed API 100 |
|------|----------------------|-------------------|
| Hook 方法 | `findAndHookMethod` | `hookMethod` |
| 回调对象 | `XC_MethodHook` | `MethodHooker` |
| 静态初始化器 | ❌ | ✅ |
| 构造函数 Hook | 部分 | ✅ |

详见 [API 对照表](../developer/api-comparison)。

```

- [ ] **Step 2: 在 fault-tolerance.md 的「构建容忍」之前追加排查章节**

文件: `website/docs/architecture/fault-tolerance.md`（在 `## 构建容忍` 行之前插入）

```markdown
## 日志关键字速查

排查降级问题时，按子系统 grep 对应 TAG：

| 子系统 | 日志 TAG / 关键字 | 含义 |
|--------|------------------|------|
| 数据库 | `VectorDatabase` | 迁移/升级失败 |
| 模块加载 | `VectorModuleManager` | 模块加载异常 |
| 符号解析 | `ElfSymbolCache` / `SymbolResolver` | native 符号未找到 |
| system_server | `SystemServerHookers` | 注入/重注入 |
| IPC | `VectorServiceClient` | binder 通信失败 |

## 排查命令

```bash
# 确认 late injection 是否生效
adb logcat | grep -iE "NeoZygisk|late.injection"

# 确认 daemon 数据库迁移结果
adb logcat -s VectorDatabase

# 确认某模块是否被隔离
adb logcat | grep VectorModuleManager | grep -i exception
```

## 模块隔离的常见异常

| 异常 | 含义 | 处置 |
|------|------|------|
| `ClassNotFoundException` | 模块入口类找不到 | 检查 `xposed_init`/`java_init.list` |
| `NoSuchMethodError` | API 类同源校验失败 | 模块用了自带 API 类，改用框架注入的 |
| `IncompatibleClassChangeError` | 模块与框架类版本不匹配 | 重新编译模块对齐当前 API |

## Hook 注册回退的触发条件

"ArtMethod 不可写"具体指：方法已被 AOT 编译为 quick code（`entry_point_from_quick_compiled_code` 指向编译产物），直接改 ArtMethod 入口会被 quick code 覆盖。此时触发 deopt，强制方法回到解释执行，再注册 Hook。见 [ART Hook 原理](../guide/art-hook)。

```

- [ ] **Step 3: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/guide/comparison.md website/docs/architecture/fault-tolerance.md && git commit -m "docs: 扩充竞品对比(性能量级/迁移成本/API差异)与容错降级(日志关键字/排查命令/异常类型)"`

---

### Task 7: 扩充 hook-lambda/dynamic-dex-loading/developer-native/quickstart

**Depends on:** None
**Files:**
- Modify: `website/docs/cookbook/hook-lambda-methodhandle.md`（当前 80 行）
- Modify: `website/docs/cookbook/dynamic-dex-loading.md`（当前 73 行）
- Modify: `website/docs/developer/native.md`（当前 76 行）
- Modify: `website/docs/guide/quickstart.md`（当前 98 行）

- [ ] **Step 1: 在 hook-lambda-methodhandle.md 的「深入阅读」之前追加 coroutine 与 MethodHandle 章节**

文件: `website/docs/cookbook/hook-lambda-methodhandle.md`（在 `## 深入阅读` 行之前插入）

```markdown
## Kotlin coroutine suspend lambda 的特殊性

suspend 函数编译后会附加一个 `Continuation` 参数，其 lambda 形态与普通 lambda 不同：

- suspend lambda 的 `invoke` 签名多一个 `Continuation` 参数。
- 状态机由编译器生成，不是单一方法，难以直接 Hook。
- 对策：Hook suspend 函数本身（按 `Continuation` 参数类型匹配），而非其内部 lambda。

## MethodHandle Hook 思路

`MethodHandle.invoke/invokeExact` 因签名多态无法用 `findAndHookMethod` 匹配。可行思路：

- Hook `MethodHandle` 的具体子类（如 `DirectMethodHandle`）的构造点。
- 或在 native 层 Hook `MethodHandle` 的 invoke native 实现（见 [native 函数 Hook](./native-hook)）。

## dex2oat 对 lambda 的影响

Vector 通过 dex2oat 劫持避免目标方法被内联优化，从而保证 lambda 委托的具名方法可被 Hook。若目标被 AOT 内联，Hook 可能失效——此时触发 deopt 回退。见 [dex2oat 编译劫持](../architecture/dex2oat)。

```

- [ ] **Step 2: 在 dynamic-dex-loading.md 的「深入阅读」之前追加完整示例与校验章节**

文件: `website/docs/cookbook/dynamic-dex-loading.md`（在 `## 深入阅读` 行之前插入）

```markdown
## 完整可运行示例

```java
// 1. 获取 DEX 字节（例如从模块 assets 读取）
byte[] dexBytes = readAsset("dynamic.dex");

// 2. 内存加载
ByteBuffer buf = ByteBuffer.wrap(dexBytes);
ClassLoader loader = new InMemoryDexClassLoader(
    new ByteBuffer[]{ buf }, lpparam.classLoader);

// 3. 反射调用
Class<?> runner = loader.loadClass("com.example.dynamic.Runner");
runner.getMethod("run").invoke(runner.newInstance());
```

## Hidden API 限制的表现

调用内存 DEX 中访问 hidden API 的方法时，可能抛 `NoSuchMethodError` 但方法实际存在。判定与绕过：

- 现象：`getDeclaredMethod("xxx")` 抛异常，但 `getDeclaredMethods()` 列表里有。
- 原因：Android hidden API 限制策略拦截了访问。
- 对策：通过 `HiddenApiBridge` 桥接（见 [Hidden API 桥接](../architecture/hiddenapi-bridge)）。

## DEX 完整性校验

加载前校验 DEX 哈希，防篡改：

```java
MessageDigest md = MessageDigest.getInstance("SHA-256");
byte[] hash = md.digest(dexBytes);
if (!Arrays.equals(hash, EXPECTED_HASH)) {
    throw new SecurityException("DEX tampered");
}
```

## 与模块 ClassLoader 的关系

动态加载的类能否被 Hook 取决于父加载器。用 `lpparam.classLoader` 作父，框架类可见；用独立 ClassLoader，跨模块不可见。流程：

```mermaid
flowchart TD
    A[动态类] --> B{父加载器是宿主?}
    B -- 是 --> C[框架类可见，可 Hook]
    B -- 否 --> D[隔离，跨模块不可见]
```

```

- [ ] **Step 3: 在 developer/native.md 末尾追加 native_api 表与 Dobby 速查**

文件: `website/docs/developer/native.md`（在文末分隔线 `---` 之前追加，或文末）

先 `Read` 该文件确认末尾结构。然后在末尾追加：

```markdown
## native_api 速查

native 模块通过框架桥接获得的能力（见 [`native/include/`](https://github.com/android-security-engineer/Vector-skills/blob/master/native)）：

| 能力 | 用途 | 备注 |
|------|------|------|
| inline hook | 注册 native 函数跳转 | Dobby 实现 |
| unhook | 卸载 hook | `DobbyDestroy` |
| 符号解析 | 按库名+符号名找地址 | `DobbySymbolResolver` |
| deopt | 触发 ART 方法反优化 | 配合 Java 层 Hook |

## Dobby API 速查

| 函数 | 签名 | 用途 |
|------|------|------|
| `DobbyHook` | `int DobbyHook(void* target, void* replacement, void** origin)` | 注册 inline hook |
| `DobbyDestroy` | `int DobbyDestroy(void* target)` | 卸载 hook |
| `DobbySymbolResolver` | `void* DobbySymbolResolver(const char* lib, const char* sym)` | 符号解析 |

## 构建配置要点

- `CMakeLists` 链接日志库：`find_library(log-lib log)`。
- `assets/native_init` 声明库裸名（无 `lib` 前缀与 `.so` 后缀）。
- 入口函数用 `[[gnu::visibility("default")]]` 导出。

> 可运行示例与工程骨架见 [native 函数 Hook 配方](../cookbook/native-hook)。

```

> 注意：developer/native.md 是参考页视角，cookbook/native-hook.md 是配方视角。本步只补 API 表与速查，不重复 cookbook 的可运行示例。

- [ ] **Step 4: 在 guide/quickstart.md 末尾追加最小验证模块**

文件: `website/docs/guide/quickstart.md`（在文末追加，先 Read 确认末尾结构）

```markdown
## 最小可复现验证模块

环境装好后，用这个最小模块 30 秒确认 Hook 链路通了：

```java
// 模块入口（legacy）
public class VerifyHook implements IXposedHookLoadPackage {
    @Override
    public void handleLoadPackage(LoadPackageParam lpparam) {
        XposedBridge.log("Vector hook active in: " + lpparam.packageName);
    }
}
```

`assets/xposed_init` 写入入口类全限定名，作用域勾选任意一个应用，重启该应用后 `adb logcat | grep XposedBridge` 应看到 `Vector hook active in: <包名>`。

```mermaid
flowchart LR
    A[装模块] --> B[勾作用域]
    B --> C[重启目标应用]
    C --> D[logcat 看到激活日志]
    D --> E[环境验证通过 ✅]
```

```

- [ ] **Step 5: 提交**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/cookbook/hook-lambda-methodhandle.md website/docs/cookbook/dynamic-dex-loading.md website/docs/developer/native.md website/docs/guide/quickstart.md && git commit -m "docs: 扩充 hook-lambda/dynamic-dex/developer-native/quickstart 四篇细节"`

---

### Task 8: 全站构建零死链验证与提交

**Depends on:** Task 1, Task 2, Task 3, Task 4, Task 5, Task 6, Task 7
**Files:**
- Verify: 全站构建

- [ ] **Step 1: 运行 VitePress 构建**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills/website && npm run build 2>&1 | tail -40`
Expected:
  - Exit code: 0
  - 输出包含 `build complete`
  - 输出**不包含** `dead link` 或 `404`

- [ ] **Step 2: 修复任何死链**

若出现死链，按目录深度规则修正（参考规则：`architecture/x.md` → `../reference/classes/sub/y`；`cookbook/x.md` → `../guide/z`；`about/x.md` → `../guide/z`）。修后重跑 Step 1。

- [ ] **Step 3: 提交修复（若有）**

Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add -A website/docs && git commit -m "docs: 修复第四轮扩充后的交叉链接死链" || echo "无需修复"`

- [ ] **Step 4: 报告最终状态**

报告：
- 文档总数（应为 257：251 + 6 新增）
- 构建结果
- 各 Task 提交 hash

---

## 验收清单

- [ ] 新增 6 篇 Markdown（architecture/×4、cookbook/×2）
- [ ] 扩充 7 篇偏薄文档（about/changelog、guide/comparison、architecture/fault-tolerance、cookbook/hook-lambda、cookbook/dynamic-dex-loading、developer/native、guide/quickstart）
- [ ] `config.ts` 侧边栏注册 6 个新页
- [ ] 全站交叉链接无死链（`npm run build` 通过）
- [ ] 每个 Task 独立提交
