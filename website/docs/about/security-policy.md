# 安全披露政策

> Vector 是面向现代 Android 的高性能 ART Hook 框架。本页定义**框架自身安全漏洞**的披露流程，区别于第三方模块的安全问题。

## 披露范围

| 范畴 | 是否受理 | 说明 |
|------|---------|------|
| Vector 框架自身代码漏洞 | ✅ 受理 | 注入链、IPC 协议、签名校验、SELinux 规则等框架实现缺陷 |
| 第三方模块的安全问题 | ❌ 不受理 | 联系对应模块作者；Vector 不审核模块行为 |
| 合法使用边界问题 | ❌ 不受理 | 见 [安全与责任](../guide/safety)，本文档不解答"能否用于 X" |
| Android 系统自身漏洞 | ❌ 不受理 | 报告 Google Android Security |

## 报告流程

1. **不要在公开 Issue 中提交安全漏洞**。
2. 通过 [GitHub Security Advisory](https://github.com/android-security-engineer/Vector-skills/security/advisories/new) 的 `Report a vulnerability` 提交，或发送至仓库维护者私邮。
3. 报告请包含：
   - 受影响版本与 Android 版本
   - 复现步骤（最小化）
   - 影响评估（可造成的最坏后果）
   - 建议修复方向（可选）

## 响应时限

| 阶段 | 目标时限 |
|------|---------|
| 确认收到 | 3 个工作日内 |
| 初步评估 | 7 个工作日内 |
| 修复发布 | 视严重度，critical 30 天内、high 60 天内 |

> Vector 为社区维护项目，无商业 SLA 承诺。上述时限为目标值。

## 披露协调

- 修复发布前不公开披露细节。
- 修复发布后，报告者若希望被致谢，将在 Release Notes 中标注（可选匿名）。
- 严重漏洞修复后，将视情况申请 CVE 编号。

## 框架自身的安全边界

Vector 的安全设计目标见 [架构 · 安全与隐蔽性](../architecture/security) 与 [SELinux 边界](../architecture/selinux)。框架并不声称提供沙箱隔离——**Hook 框架的本质是进程内代码注入，加载的模块享有宿主进程全部权限**。因此：

- 模块加载链的签名校验是**防误装**，不是**防恶意**——拥有 root 的攻击者无法被框架层阻挡。
- 管理器签名钉死机制见 [架构 · 安全与隐蔽性](../architecture/security)。

```mermaid
flowchart LR
    A[发现漏洞] --> B{是否框架自身?}
    B -- 是 --> C[GitHub Security Advisory]
    B -- 否 --> D[转至对应方]
    C --> E[维护者确认 3 工作日]
    E --> F[初步评估 7 工作日]
    F --> G[修复发布]
    G --> H[致谢 / CVE]
    D --> D1[第三方模块 → 模块作者]
    D --> D2[使用边界 → 安全与责任页]
    D --> D3[Android 漏洞 → Google]
```

---

- [← 更新日志](./changelog) · [🤝 贡献指南](./contributing) →
