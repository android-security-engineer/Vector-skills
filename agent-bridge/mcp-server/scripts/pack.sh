#!/usr/bin/env bash
# 构建 MCP Server 并打包成 npm tgz，供 GitHub Release 分发。
# 产物名形如 vector-mcp-server-0.1.0.tgz，放在当前目录。
# 用法：从 agent-bridge/mcp-server 目录运行 bash scripts/pack.sh
set -euo pipefail

# 1. 安装依赖（CI 已装则跳过本地 node_modules 检查）
if [ ! -d node_modules ]; then
  echo "==> installing dependencies"
  npm ci 2>/dev/null || npm install
fi

# 2. 编译
echo "==> building"
npm run build

# 3. 打包
echo "==> packing"
npm pack

# 4. 校验 tgz 含 dist/index.js（防 files 字段漏配）
TGZ=$(ls vector-mcp-server-*.tgz | head -1)
echo "==> verifying $TGZ contains dist/index.js"
if ! tar tzf "$TGZ" | grep -q "package/dist/index.js"; then
  echo "ERROR: tgz missing dist/index.js — check package.json files field" >&2
  exit 1
fi
echo "==> OK: $TGZ ready"
