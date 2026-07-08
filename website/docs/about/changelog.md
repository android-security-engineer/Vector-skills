# 更新日志

> 本页整理 Vector 框架的版本演进，技术细节源自仓库 [`zygisk/changelog.md`](https://github.com/android-security-engineer/Vector-skills/blob/master/zygisk/changelog.md)，经文档站转述与结构化。

## Vector 2.0

Vector 2.0 是项目由 `LSPosed` 正式更名为 `Vector` 后的首个稳定版本。在内部重构仍在推进的同时发布 2.0，为依赖 legacy libxposed API 的生态提供一个稳定、功能完整的环境。

### 📚 libxposed API 100 与 101

随着 libxposed API 101 的发布，生态正迈向带有重大破坏性变更的新标准。由于 API 100 从未正式发布，**Vector 2.0 是 API 100 时代的最终实现**，构建自 API 101 跳变更前的那次提交。

```mermaid
timeline
    title libxposed API 演进与 Vector 定位
    API 100 草案 : 从未正式发布
    Vector 2.0 : 作为 API 100 时代的最终实现
    API 101 发布 : 引入重大破坏性变更
    后续路线 : 向 API 101 迁移（规划中）
```

### 🏗️ 架构与 API 更新

- **Vector 与 Zygisk 全面重构**：项目正式更名并模块化，采用完全重写的现代 Zygisk 架构。
- **API 100 终结化**：补全 libxposed API 100 的全部剩余特性，包括对静态初始化器、构造函数 Hook、集中式日志的完整支持。

### ⚙️ 核心引擎与系统增强

- 🔓 **绕过 Bionic `LD_PRELOAD` 限制**：通过 `memfd_create` 创建 tmpfs 支持的文件描述符加载 `dex2oat` hook 库，绕过 linker 命名空间检查，解决 Android 10 上的致命命名空间错误。
- 🛡️ **反射一致性重构**：完全重建 `invokeSpecialMethod` 后端，提升性能与健壮性，使其行为对齐标准 Java 反射。
- ⏱️ **Late Injection 独立启动**：原生支持由 NeoZygisk 触发的手动 late injection，无需依赖 Magisk 的 early-init 阶段，对 AOSP debug 构建尤为有用。

### 🔄 兼容性

- 支持 **Android 8.1 至 Android 17 Beta**。
- 同时支持 legacy 与现代 hook 标准，确保模块兼容性广度。

## 历史背景

Vector 源自 LSPosed 生态的演进分支。本文档站聚焦当前 `android-security-engineer/Vector-skills` 仓库的可构建状态，历史版本细节请参考 [GitHub Releases](https://github.com/android-security-engineer/Vector-skills/releases)。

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

## 后续路线

项目持续内部重构中，目标是向 libxposed API 101 迁移。具体计划见 [贡献指南 · 路线图](./contributing)（待补）与各架构文档。

---

- [← 关于本文档](./../about) · [🔐 安全披露](./security-policy) · [🤝 贡献指南](./contributing) →
