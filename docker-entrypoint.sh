#!/bin/sh
set -e

# ADR Triangle Signal Detector Docker Entrypoint
# Supports both direct CLI args and interactive mode

echo "=============================================="
echo "ADR Triangle Signal Detector"
echo "药品不良反应三角信号预警系统"
echo "=============================================="
echo ""

# If no arguments provided, show help
if [ $# -eq 0 ]; then
    echo "Usage:"
    echo "  docker run adr-detector [OPTIONS]"
    echo ""
    echo "Examples:"
    echo "  docker run adr-detector --help"
    echo "  docker run -v \$(pwd)/data:/app/data adr-detector \\"
    echo "    --medications /app/data/medication-orders.csv \\"
    echo "    --labs /app/data/lab-results.csv \\"
    echo "    --nursing /app/data/nursing-assessments.csv \\"
    echo "    --output /app/output --format all"
    echo ""
    echo "For interactive mode:"
    echo "  docker run -it adr-detector --interactive"
    echo ""
    exec node /app/dist/cli/index.js --help
fi

# Run the CLI with all arguments passed to this script
exec node /app/dist/cli/index.js "$@"