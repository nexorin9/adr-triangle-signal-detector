@echo off
REM ADR Triangle Signal Detector - 示例运行脚本（Windows）
REM 使用合成测试数据集运行三角信号检测

echo ========================================
echo ADR 三角信号预警系统 - 示例运行
echo ========================================
echo.

REM 设置项目根目录（脚本所在目录的父目录）
set PROJECT_ROOT=%~dp0..

REM 设置输出目录
set OUTPUT_DIR=%PROJECT_ROOT%\output

REM 创建输出目录（如果不存在）
if not exist "%OUTPUT_DIR%" mkdir "%OUTPUT_DIR%"

echo [1/2] 构建项目...
call npm run build
if errorlevel 1 (
    echo 构建失败，请检查错误信息
    exit /b 1
)

echo.
echo [2/2] 运行三角信号检测...
call npm run dev -- ^
    --medications "%PROJECT_ROOT%\data\synthetic\medication-orders.csv" ^
    --labs "%PROJECT_ROOT%\data\synthetic\lab-results.csv" ^
    --nursing "%PROJECT_ROOT%\data\synthetic\nursing-assessments.csv" ^
    --output "%OUTPUT_DIR%" ^
    --format all

if errorlevel 1 (
    echo 运行失败，请检查错误信息
    exit /b 1
)

echo.
echo ========================================
echo 运行完成！
echo 输出文件位于: %OUTPUT_DIR%
echo ========================================
echo.
echo 生成的文件：
echo   - adr-alerts-*.html  ^（ADR告警卡片）
echo   - adr-dashboard-*.html ^（信号仪表盘）
echo   - signals.csv         ^（预警清单）
echo   - signals.json        ^（统计数据）
echo.

pause
