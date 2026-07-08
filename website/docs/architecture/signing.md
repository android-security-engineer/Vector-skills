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
