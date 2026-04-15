#!/bin/bash

# ADR Triangle Signal Detector - 示例运行脚本（Unix/Linux/macOS）
# 使用合成测试数据集运行三角信号检测

set -e

# 获取脚本所在目录的绝对路径
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# 设置输出目录
OUTPUT_DIR="$PROJECT_ROOT/output"

echo "========================================"
echo "ADR 三角信号预警系统 - 示例运行"
echo "========================================"
echo ""

# 创建输出目录（如果不存在）
mkdir -p "$OUTPUT_DIR"

echo "[1/2] 构建项目..."
cd "$PROJECT_ROOT"
npm run build

echo ""
echo "[2/2] 运行三角信号检测..."
npm run dev -- \
    --medications "$PROJECT_ROOT/data/synthetic/medication-orders.csv" \
    --labs "$PROJECT_ROOT/data/synthetic/lab-results.csv" \
    --nursing "$PROJECT_ROOT/data/synthetic/nursing-assessments.csv" \
    --output "$OUTPUT_DIR" \
    --format all

echo ""
echo "========================================"
echo "运行完成！"
echo "输出文件位于: $OUTPUT_DIR"
echo "========================================"
echo ""
echo "生成的文件："
echo "  - adr-alerts-*.html   (ADR告警卡片)"
echo "  - adr-dashboard-*.html (信号仪表盘)"
echo "  - signals.csv          (预警清单)"
echo "  - signals.json         (统计数据)"
echo ""
