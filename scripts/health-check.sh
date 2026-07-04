#!/usr/bin/env bash
# AgentHub 项目健康监控脚本
# 用法: bash scripts/health-check.sh

set -e

PROJECT_DIR="/e/bitdance-agenthub"
DB_FILE="$PROJECT_DIR/.agenthub-data/agenthub.db"
LOG_FILE="$PROJECT_DIR/.hermes/health.log"

echo "=== AgentHub 健康检查 $(date '+%Y-%m-%d %H:%M:%S') ==="

# 1. 检查 dev server
if curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:3000/ 2>/dev/null | grep -q 200; then
  echo "✅ Dev server: running (200)"
else
  echo "❌ Dev server: NOT running"
fi

# 2. 检查数据库
if [ -f "$DB_FILE" ]; then
  DB_SIZE=$(stat -c%s "$DB_FILE" 2>/dev/null || stat -f%z "$DB_FILE" 2>/dev/null)
  echo "✅ DB: exists ($((DB_SIZE / 1024)) KB)"
else
  echo "❌ DB: NOT found"
fi

# 3. 检查磁盘
DISK_USAGE=$(df -h /e/ 2>/dev/null | tail -1 | awk '{print $5}')
echo "✅ Disk: $DISK_USAGE used"

# 4. 检查内存
MEM_INFO=$(free -h 2>/dev/null | grep Mem || echo "N/A")
if [ "$MEM_INFO" != "N/A" ]; then
  echo "✅ Memory: $(echo $MEM_INFO | awk '{print $3}') / $(echo $MEM_INFO | awk '{print $2}')"
fi

# 5. 检查 node_modules 完整性
if [ -d "$PROJECT_DIR/node_modules/.pnpm" ]; then
  echo "✅ node_modules: present"
else
  echo "❌ node_modules: MISSING"
fi

echo "---"
