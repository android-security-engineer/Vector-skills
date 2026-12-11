# CI 构建发布链路加固 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development`
> Steps use checkbox (`- [ ]`) syntax.

**Goal:** 确保 GitHub Action（core.yml）能跑通：把 APK 构建进 zygisk zip、push tag 时把 zip 发到 GitHub Release——加固脆弱的文件名解析、显式锚定 Release、补全 secrets 配置文档，并做本地可执行的静态校验。

**Architecture:** 数据流：push tag `v*` → core.yml 触发 → `Write key`（从 secrets 写签名密钥到 gradle.properties）→ `./gradlew zipAll`（zygisk/build.gradle.kts:66 注册 zipRelease/zipDebug，每个 zip 内含 `manager.apk`+`daemon.apk`+libzygisk.so+dex2oat+lspd.dex，APK 由 app/daemon 模块 package 产物打包而来，签名从 gradle.properties 的 `androidStoreFile` 等读取）→ `Prepare artifact`（解文件名）→ upload-artifact → `Publish to GitHub Releases`（softprops/action-gh-release@v2，glob `zygisk/release/Vector-v*-Release.zip`）。关键组件：core.yml（构建发布编排）、zygisk/build.gradle.kts（zip 打包规则）、app/build.gradle.kts（APK 签名属性读取）。为什么这样做：APK 是 Magisk 模块 zip 的组成部分而非独立发布物，Release 产物即 zip，符合 Magisk 模块标准形态；签名密钥走 CI secrets 动态注入而非提交到仓库，避免泄露。

**Tech Stack:** GitHub Actions（`actions/checkout@v6`、`actions/setup-java@v5`、`gradle/actions/setup-gradle@v5`、`android-actions/setup-android@v3`、`seanmiddleditch/gha-setup-ninja@v6`、`actions/cache@v5`、`actions/upload-artifact@v6`、`softprops/action-gh-release@v2`）, Gradle Kotlin DSL, AGP 签名（`storeFileProperty`）, bash

**Risks:**
- 本地无 Android SDK（`ANDROID_HOME` 空），无法端到端跑 `./gradlew zipAll` → 缓解：T4 用 YAML 语法 + action 版本 + 关键步骤字段做静态校验，真机验证靠下次 push tag
- `fail_on_unmatched_files: true` 若文件名 glob 与实际产出名不匹配会阻断发布 → 缓解：已核对 zygisk/build.gradle.kts:77 文件名规则 `Vector-v${versionName}-${versionCode}-${variant}.zip` 与 glob `Vector-v*-Release.zip` 一致，`v*` 通配 versionName+versionCode
- `Write key` 在 secrets 未配置时静默跳过（`if [ ! -z ... ]`），构建跑完但 Release 发的是 debug 签名包 → 缓解：T3 文档明确列出 5 个必需 secrets 与配置方法
- core.yml 修改后行号漂移影响后续 Task → 缓解：T1 改 84-87 行、T2 改 115-125 行，T1 在前 T2 在后，逐 Task 重读定位

---

### Task 1: 加固 Prepare artifact 步骤的文件名解析

**Depends on:** None
**Files:**
- Modify: `.github/workflows/core.yml:80-87`（Prepare artifact 步骤的 awk 改为 bash 参数展开 + basename）

- [ ] **Step 1: 修改 Prepare artifact — 用 basename + 参数展开替换脆弱的 awk 解析**
文件: `.github/workflows/core.yml:80-87`（Prepare artifact 步骤）

awk `-F '(/|.zip)' '{print $3}'` 对文件名 `Vector-v1.0-12345-Release.zip` 依赖 `.zip` 分割，版本名含 `.` 或路径多段时行为不稳。改用 bash `basename` + 参数展开，更稳健，且产出名保持不变（供 upload-artifact name 用）。

```yaml
      - name: Prepare artifact
        if: success()
        id: prepareArtifact
        run: |
          releaseZip=`ls zygisk/release/Vector-v*-Release.zip 2>/dev/null | head -1`
          debugZip=`ls zygisk/release/Vector-v*-Debug.zip 2>/dev/null | head -1`
          if [ -z "$releaseZip" ] || [ -z "$debugZip" ]; then
            echo "ERROR: zygisk zip not found (release=$releaseZip debug=$debugZip)" >&2
            exit 1
          fi
          zygiskReleaseName=`basename "$releaseZip" .zip`
          zygiskDebugName=`basename "$debugZip" .zip`
          echo "zygiskReleaseName=$zygiskReleaseName" >> $GITHUB_OUTPUT
          echo "zygiskDebugName=$zygiskDebugName" >> $GITHUB_OUTPUT
          unzip "$releaseZip" -d Vector-Release
          unzip "$debugZip" -d Vector-Debug
```

- [ ] **Step 2: 验证 core.yml YAML 语法**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && python3 -c "import yaml; yaml.safe_load(open('.github/workflows/core.yml')); print('YAML OK')"`
Expected:
  - Exit code: 0
  - Output contains: "YAML OK"
  - Output does NOT contain: "ScannerError"

- [ ] **Step 3: 验证新解析逻辑不含 awk 且用 basename**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && sed -n '80,100p' .github/workflows/core.yml | grep -E "basename|awk|head -1|exit 1"`
Expected:
  - Exit code: 0
  - Output contains: "basename"
  - Output does NOT contain: "awk -F"

- [ ] **Step 4: 本地模拟文件名解析验证 basename 取名正确**
Run: `cd /tmp && touch Vector-v1.0-12345-Release.zip Vector-v1.0-12345-Debug.zip && releaseZip=$(ls /tmp/Vector-v*-Release.zip | head -1) && basename "$releaseZip" .zip && rm /tmp/Vector-v*.zip`
Expected:
  - Exit code: 0
  - Output contains: "Vector-v1.0-12345-Release"

- [ ] **Step 5: 提交**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add .github/workflows/core.yml && git commit -m "ci(core): 加固 Prepare artifact 文件名解析，用 basename 替换脆弱的 awk"`

---

### Task 2: 加固 Release 步骤（显式锚定 tag 与标题）

**Depends on:** Task 1
**Files:**
- Modify: `.github/workflows/core.yml:115-125`（Publish 步骤补 tag_name / name / body 与文件名注释，T1 后行号可能下移约 3 行，需重读定位）

- [ ] **Step 1: 修改 Publish 步骤 — 显式锚定 tag_name 与可读标题，补文件路径注释**
文件: `.github/workflows/core.yml`（Publish zygisk release to GitHub Releases 步骤，T1 后需 grep 定位）

`softprops/action-gh-release@v2` 默认用触发 workflow 的 tag，但显式 `tag_name` 消除歧义；`name` 让 Release 标题可读；保留 `fail_on_unmatched_files: true` 确保不会发空 release。先重读定位行号。

```yaml
      - name: Publish zygisk release to GitHub Releases
        if: startsWith(github.ref, 'refs/tags/') && success()
        uses: softprops/action-gh-release@v2
        with:
          tag_name: ${{ github.ref_name }}
          name: Vector ${{ github.ref_name }}
          files: |
            zygisk/release/Vector-v*-Release.zip
            zygisk/release/Vector-v*-Debug.zip
          generate_release_notes: true
          fail_on_unmatched_files: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- [ ] **Step 2: 验证 core.yml YAML 语法**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && python3 -c "import yaml; d=yaml.safe_load(open('.github/workflows/core.yml')); print('YAML OK')"`
Expected:
  - Exit code: 0
  - Output contains: "YAML OK"

- [ ] **Step 3: 验证 Release 步骤含 tag_name / name / fail_on_unmatched_files**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && grep -E "tag_name|name: Vector|fail_on_unmatched_files|action-gh-release" .github/workflows/core.yml`
Expected:
  - Exit code: 0
  - Output contains: "tag_name" 且 "name: Vector" 且 "fail_on_unmatched_files: true"

- [ ] **Step 4: 提交**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add .github/workflows/core.yml && git commit -m "ci(core): Release 步骤显式锚定 tag_name 与标题，消除默认值歧义"`

---

### Task 3: 补全 CI secrets 与框架构建发布文档

**Depends on:** None
**Files:**
- Modify: `website/docs/deployment/ci-cd.md`（当前只讲 deploy-docs.yml，新增 core.yml 构建发布 + secrets 配置段）

- [ ] **Step 1: 修改 ci-cd.md — 新增「框架构建与发布（core.yml）」段，含 5 个 secrets 配置表**
文件: `website/docs/deployment/ci-cd.md`（在 `## 相关` 段之前插入新章节）

当前 ci-cd.md 只覆盖文档站部署（deploy-docs.yml），完全没讲框架构建。新增一节说明 core.yml 的构建发布链路与签名 secrets 配置。

```markdown
## 框架构建与发布（core.yml）

框架本体（含 manager.apk 与 daemon.apk）由 [`core.yml`](https://github.com/android-security-engineer/Vector-skills/blob/master/.github/workflows/core.yml) 构建。

### 触发条件

```yaml
on:
  workflow_dispatch:
  push:
    branches: [master]
    tags: [v*]      # push v* tag 时触发并发布 Release
  pull_request:
  merge_group:
```

push 到 master 或 PR 时只构建校验；push `v*` tag 时构建后还会把 zip 发到 GitHub Release。

### 构建流程

```mermaid
graph TD
    CHK["Checkout（含子模块）"]:::step
    CHK --> KEY["Write key（从 secrets 写签名）"]:::step
    KEY --> JAVA["Setup Java 21 + Gradle + ninja + ccache"]:::step
    JAVA --> SDK["Setup Android SDK"]:::step
    SDK --> GRAD["./gradlew zipAll"]:::step
    GRAD --> PREP["Prepare artifact（解文件名）"]:::step
    PREP --> UP["upload-artifact（zip/mappings/symbols）"]:::step
    UP --> REL["action-gh-release（仅 tag）"]:::step
    classDef step fill:#0e3a36,stroke:#3dd8c8,color:#bff5ec
```

`zipAll`（`zygisk/build.gradle.kts`）产出 `zygisk/release/Vector-v<版本>-<版本码>-Release.zip` 与 `-Debug.zip`，每个 zip 内含：

| 文件 | 来源 |
| :--- | :--- |
| `manager.apk` | `app` 模块 package 产物 |
| `daemon.apk` | `daemon` 模块 package 产物 |
| `lib/<abi>/libzygisk.so` | zygisk native 构建 |
| `bin/dex2oat`、`bin/liboat_hook.so` | dex2oat 模块 |
| `framework/lspd.dex` | 合并后的 dex |

**APK 是打进 zip 里的**——Magisk 模块刷入时由 `customize.sh` 解包安装，Release 产物即 zip 本身。

### 签名密钥（secrets）

tag/master 构建会用 release 签名。需在仓库 **Settings → Secrets and variables → Actions** 配置以下 5 个 secrets：

| Secret | 用途 | 示例 |
| :--- | :--- | :--- |
| `KEY_STORE` | keystore 文件（base64 编码） | `base64 key.jks` 的输出 |
| `KEY_STORE_PASSWORD` | keystore 密码 | — |
| `ALIAS` | 签名别名 | `vector` |
| `KEY_PASSWORD` | key 密码 | — |
| （`GITHUB_TOKEN`） | 发 Release，自动提供，无需配置 | — |

未配置时 `Write key` 步骤静默跳过，构建仍能完成但 APK 用 debug 签名——**Release 用户不会接受 debug 签名包**，故发版前务必配置。

生成本地 keystore：

```bash
keytool -genkey -v -keystore key.jks -keyalg RSA -keysize 2048 \
  -validity 10000 -alias vector
base64 key.jks > key.b64   # 把内容粘进 KEY_STORE secret
```

### 发布 Release

push `v*` tag 后，`softprops/action-gh-release@v2` 把 Release/Debug zip 上传到对应 tag 的 Release 页，`fail_on_unmatched_files: true` 确保 zip 缺失时直接失败而非发空 Release。

```bash
git tag v1.0.0
git push origin v1.0.0   # 触发构建与发布
```
```

- [ ] **Step 2: 验证文档站构建无死链**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills/website && npm run build 2>&1 | tail -5`
Expected:
  - Exit code: 0
  - Output contains: "build complete"
  - Output does NOT contain: "dead link"

- [ ] **Step 3: 验证新增段含 5 个 secrets 表**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && grep -cE "KEY_STORE|KEY_STORE_PASSWORD|ALIAS|KEY_PASSWORD|GITHUB_TOKEN" website/docs/deployment/ci-cd.md`
Expected:
  - Exit code: 0
  - Output contains: "5" 或更大数字（5 个 secret 名至少各出现一次）

- [ ] **Step 4: 提交**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add website/docs/deployment/ci-cd.md && git commit -m "docs(deployment): 补全 core.yml 框架构建发布链路与签名 secrets 配置"`

---

### Task 4: 本地可执行的 workflow 静态校验

**Depends on:** Task 1, Task 2
**Files:**
- Create: `scripts/verify-ci.sh`（本地校验 core.yml 语法 + action 版本 + 关键步骤字段的脚本）

- [ ] **Step 1: 创建 verify-ci.sh — 本地校验 core.yml 完整性，无需 Android SDK**
文件: `scripts/verify-ci.sh`

本地无 Android SDK 无法跑 `zipAll`，但可校验 workflow 本身：YAML 语法、关键 action 版本、必备步骤存在、文件名 glob 与 zygisk 打包规则一致。

```bash
#!/usr/bin/env bash
# 本地校验 core.yml 构建发布链路完整性，无需 Android SDK。
# 用法：bash scripts/verify-ci.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
WF=".github/workflows/core.yml"
PASS=0; FAIL=0
ok()   { echo "  ✓ $1"; PASS=$((PASS+1)); }
bad()  { echo "  ✗ $1"; FAIL=$((FAIL+1)); }

echo "== core.yml 静态校验 =="

# 1. YAML 语法
if python3 -c "import yaml; yaml.safe_load(open('$WF'))" 2>/dev/null; then
  ok "YAML 语法合法"
else
  bad "YAML 语法错误"
fi

# 2. 关键 action 版本
for action in "actions/checkout@v6" "actions/setup-java@v5" "android-actions/setup-android@v3" "softprops/action-gh-release@v2" "actions/upload-artifact@v6"; do
  if grep -q "$action" "$WF"; then ok "action $action 存在"; else bad "缺 action $action"; fi
done

# 3. 必备步骤存在
for step in "Build with Gradle" "Prepare artifact" "Publish zygisk release"; do
  if grep -q "name: $step" "$WF"; then ok "步骤「$step」存在"; else bad "缺步骤「$step」"; fi
done

# 4. zipAll 构建命令
if grep -q "./gradlew zipAll" "$WF"; then ok "zipAll 构建命令存在"; else bad "缺 zipAll"; fi

# 5. Release 触发条件限定 tag
if grep -q "startsWith(github.ref, 'refs/tags/')" "$WF"; then ok "Release 限定 tag 触发"; else bad "Release 未限定 tag"; fi

# 6. 文件名 glob 与 zygisk 打包规则一致性
if grep -q 'Vector-v\*-Release.zip' "$WF" && grep -q 'Vector-v${versionName' zygisk/build.gradle.kts; then
  ok "Release glob 与 zygisk 打包规则一致"
else
  bad "Release glob 与打包规则不匹配"
fi

# 7. fail_on_unmatched_files 防空 release
if grep -q "fail_on_unmatched_files: true" "$WF"; then ok "防空 release 检查开启"; else bad "未设 fail_on_unmatched_files"; fi

echo ""
echo "结果: $PASS 通过, $FAIL 失败"
[ "$FAIL" -eq 0 ] || exit 1
```

- [ ] **Step 2: 赋予执行权限并运行校验**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && chmod +x scripts/verify-ci.sh && bash scripts/verify-ci.sh`
Expected:
  - Exit code: 0
  - Output contains: "结果: 13 通过, 0 失败"（7 类检查，部分含多条 action）
  - Output does NOT contain: "✗"

- [ ] **Step 3: 提交**
Run: `cd /home/cc11001100/github/android-security-engineer/Vector-skills && git add scripts/verify-ci.sh && git commit -m "ci(core): 新增 workflow 本地静态校验脚本 verify-ci.sh"`

