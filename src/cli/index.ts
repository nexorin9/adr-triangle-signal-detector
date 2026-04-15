/**
 * ADR Triangle Signal Detector - CLI Entry Point
 *
 * 药品不良反应三角信号预警系统命令行工具
 */

import { Command } from 'commander';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname, extname } from 'path';

// 导入引擎和数据模块
import { loadData } from '../data/loader.js';
import { matchByPatientAndTimeWindow, DEFAULT_TRIANGLE_CONFIG, createTriangleConfig } from '../engine/triangle-engine.js';
import { calculateSeverity } from '../engine/severity-calculator.js';
import { SignalSeverity, type TriangleConfig, type MedicationOrder, type LabResult, type NursingAssessment, type ADRSignal } from '../engine/types.js';

// 导入报告模块
import { generateAlertCard, generateOutputFilename as generateAlertFilename } from '../reports/html-report.js';
import { exportToCSVSync } from '../reports/csv-exporter.js';
import { exportToJSONSync } from '../reports/json-exporter.js';
import { generateDashboard, generateDashboardFilename } from '../reports/dashboard.js';

// 导入日志模块
import { getCLILogger } from '../utils/logger.js';

// 版本信息
const VERSION = '1.0.0';

// ==================== 进度条工具 ====================

/**
 * 简单的进度条
 */
function renderProgressBar(current: number, total: number, width: number = 40): string {
  const progress = total > 0 ? Math.min(current / total, 1) : 0;
  const filled = Math.round(progress * width);
  const empty = width - filled;
  const percentage = Math.round(progress * 100);

  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  return `[${bar}] ${percentage}% (${current}/${total})`;
}

/**
 * 打印进度信息
 */
function printProgress(message: string, current: number, total: number): void {
  const bar = renderProgressBar(current, total);
  process.stdout.write(`\r${message}: ${bar}`);
  if (current >= total) {
    process.stdout.write('\n');
  }
}

/**
 * 打印带颜色的控制台输出
 */
function logInfo(message: string): void {
  console.log(`\x1b[36mℹ\x1b[0m ${message}`);
}

function logSuccess(message: string): void {
  console.log(`\x1b[32m✓\x1b[0m ${message}`);
}

function logWarning(message: string): void {
  console.log(`\x1b[33m⚠\x1b[0m ${message}`);
}

function logError(message: string): void {
  console.error(`\x1b[31m✗\x1b[0m ${message}`);
}

// ==================== 配置加载 ====================

interface CLIConfig extends Partial<TriangleConfig> {
  timeWindowHours?: number;
}

/**
 * 加载配置文件
 */
function loadConfigFile(configPath: string): CLIConfig {
  try {
    const content = readFileSync(configPath, 'utf-8');
    const config = JSON.parse(content);
    return config as CLIConfig;
  } catch (error) {
    logWarning(`配置文件加载失败: ${configPath}`);
    return {};
  }
}

// ==================== 数据验证 ====================

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * 验证输入文件
 */
function validateInputFiles(files: { medications?: string; labs?: string; nursing?: string }): ValidationResult {
  const errors: string[] = [];

  if (files.medications && !existsSync(files.medications)) {
    errors.push(`处方文件不存在: ${files.medications}`);
  }
  if (files.labs && !existsSync(files.labs)) {
    errors.push(`检验文件不存在: ${files.labs}`);
  }
  if (files.nursing && !existsSync(files.nursing)) {
    errors.push(`护理记录文件不存在: ${files.nursing}`);
  }

  // 至少需要药品和检验/护理之一
  if (!files.medications) {
    errors.push('必须指定处方文件 (--medications)');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ==================== 主程序 ====================

/**
 * 确保输出目录存在
 */
function ensureOutputDir(outputPath: string): void {
  // 如果路径没有扩展名，说明是目录路径，直接创建
  if (!extname(outputPath)) {
    if (!existsSync(outputPath)) {
      mkdirSync(outputPath, { recursive: true });
    }
    return;
  }
  // 否则是文件路径，创建其父目录
  const dir = dirname(outputPath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

/**
 * 执行信号检测
 */
async function detectSignals(
  medicationsPath: string,
  labsPath: string | undefined,
  nursingPath: string | undefined,
  config: TriangleConfig
): Promise<ADRSignal[]> {
  const logger = getCLILogger();

  // 加载数据
  logger.info('开始加载处方数据', { path: medicationsPath });
  logInfo('加载处方数据...');
  const medications = await loadData(medicationsPath, {}, { recordType: 'medication' }) as unknown as MedicationOrder[];
  printProgress('处方数据', medications.length, medications.length);
  logSuccess(`处方数据加载完成: ${medications.length} 条记录`);
  logger.info('处方数据加载成功', { count: medications.length });

  let labs: LabResult[] = [];
  if (labsPath) {
    logger.info('开始加载检验数据', { path: labsPath });
    logInfo('加载检验数据...');
    labs = await loadData(labsPath, {}, { recordType: 'lab' }) as unknown as LabResult[];
    printProgress('检验数据', labs.length, labs.length);
    logSuccess(`检验数据加载完成: ${labs.length} 条记录`);
    logger.info('检验数据加载成功', { count: labs.length });
  }

  let nursingRecords: NursingAssessment[] = [];
  if (nursingPath) {
    logger.info('开始加载护理评估数据', { path: nursingPath });
    logInfo('加载护理评估数据...');
    nursingRecords = await loadData(nursingPath, {}, { recordType: 'nursing' }) as unknown as NursingAssessment[];
    printProgress('护理评估数据', nursingRecords.length, nursingRecords.length);
    logSuccess(`护理评估数据加载完成: ${nursingRecords.length} 条记录`);
    logger.info('护理评估数据加载成功', { count: nursingRecords.length });
  }

  // 执行三角信号检测
  logger.info('开始执行三角信号检测', {
    medicationCount: medications.length,
    labCount: labs.length,
    nursingCount: nursingRecords.length,
    timeWindowHours: config.timeWindowHours
  });
  logInfo('执行三角信号检测...');
  const signals = matchByPatientAndTimeWindow(medications, labs, nursingRecords, config);

  // 计算严重度
  for (const signal of signals) {
    signal.severity = calculateSeverity(signal, config);
  }

  logger.info('三角信号检测完成', { signalCount: signals.length });
  logSuccess(`信号检测完成: 发现 ${signals.length} 个 ADR 信号`);

  return signals;
}

/**
 * 导出报告
 */
function exportReports(
  signals: ADRSignal[],
  outputDir: string,
  format: string
): void {
  const logger = getCLILogger();
  logger.info('开始导出报告', { outputDir, format, signalCount: signals.length });

  ensureOutputDir(outputDir);

  if (format === 'all' || format === 'html') {
    // 生成告警卡 HTML
    const alertFilename = generateAlertFilename();
    const alertPath = join(outputDir, alertFilename);
    const alertHtml = generateAlertCard(signals);
    writeFileSync(alertPath, alertHtml, 'utf-8');
    logger.info('告警卡 HTML 已生成', { path: alertPath, size: alertHtml.length });
    logSuccess(`告警卡 HTML 已生成: ${alertPath}`);

    // 生成仪表盘 HTML
    const dashboardFilename = generateDashboardFilename();
    const dashboardPath = join(outputDir, dashboardFilename);
    const dashboardHtml = generateDashboard(signals);
    writeFileSync(dashboardPath, dashboardHtml, 'utf-8');
    logger.info('仪表盘 HTML 已生成', { path: dashboardPath, size: dashboardHtml.length });
    logSuccess(`汇总仪表盘 HTML 已生成: ${dashboardPath}`);
  }

  if (format === 'all' || format === 'csv') {
    const csvPath = join(outputDir, 'signals.csv');
    exportToCSVSync(signals, csvPath);
    logger.info('CSV 预警清单已导出', { path: csvPath });
    logSuccess(`CSV 预警清单已导出: ${csvPath}`);
  }

  if (format === 'all' || format === 'json') {
    const jsonPath = join(outputDir, 'signals.json');
    exportToJSONSync(signals, jsonPath);
    logger.info('JSON 统计已导出', { path: jsonPath });
    logSuccess(`JSON 统计已导出: ${jsonPath}`);
  }

  logger.info('报告导出完成');
}

/**
 * 打印信号摘要
 */
function printSignalSummary(signals: ADRSignal[]): void {
  if (signals.length === 0) {
    logInfo('未检测到任何 ADR 信号');
    return;
  }

  const bySeverity = {
    critical: signals.filter(s => s.severity === SignalSeverity.CRITICAL).length,
    high: signals.filter(s => s.severity === SignalSeverity.HIGH).length,
    medium: signals.filter(s => s.severity === SignalSeverity.MEDIUM).length,
    low: signals.filter(s => s.severity === SignalSeverity.LOW).length,
  };

  console.log('\n╔══════════════════════════════════════╗');
  console.log('║         ADR 信号检测摘要              ║');
  console.log('╠══════════════════════════════════════╣');
  console.log(`║  总信号数: ${signals.length.toString().padStart(15)}    ║`);
  console.log(`║  危重: ${bySeverity.critical.toString().padStart(20)}    ║`);
  console.log(`║  重度: ${bySeverity.high.toString().padStart(20)}    ║`);
  console.log(`║  中度: ${bySeverity.medium.toString().padStart(20)}    ║`);
  console.log(`║  轻度: ${bySeverity.low.toString().padStart(20)}    ║`);
  console.log('╚══════════════════════════════════════╝');

  // Top 5 可疑药品
  const medCount = new Map<string, number>();
  for (const signal of signals) {
    const name = signal.medication.medicationName || '未知药品';
    medCount.set(name, (medCount.get(name) || 0) + 1);
  }
  const topMeds = Array.from(medCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  if (topMeds.length > 0) {
    console.log('\nTop 5 可疑药品:');
    topMeds.forEach(([name, count], i) => {
      console.log(`  ${i + 1}. ${name}: ${count} 次`);
    });
  }
}

// ==================== CLI 主入口 ====================

async function main() {
  const logger = getCLILogger();
  logger.info('ADR信号检测程序启动');

  const program = new Command();

  program
    .name('adr-detect')
    .description('药品不良反应三角信号预警系统 - 将处方信号+检验异常值+护理评估记录三角关联，检测潜在 ADR 信号')
    .version(VERSION);

  program
    .option('-m, --medications <path>', '处方数据文件路径 (CSV/Excel/JSON)')
    .option('-l, --labs <path>', '检验数据文件路径 (CSV/Excel/JSON)')
    .option('-n, --nursing <path>', '护理评估数据文件路径 (CSV/Excel/JSON)')
    .option('-o, --output <dir>', '输出目录', './output')
    .option('-c, --config <path>', '配置文件路径 (JSON)')
    .option('-f, --format <type>', '输出格式: all/html/csv/json', 'all')
    .option('-t, --time-window <hours>', '时间窗口（小时）', '72')
    .option('--no-summary', '不打印信号摘要')
    .option('--no-progress', '不显示进度条');

  program.parse();

  const opts = program.opts();

  // 显示版本
  if (opts.version) {
    console.log(`adr-detect v${VERSION}`);
    return;
  }

  // 验证输入文件
  const validation = validateInputFiles({
    medications: opts.medications,
    labs: opts.labs,
    nursing: opts.nursing,
  });

  if (!validation.valid) {
    logError('输入验证失败:');
    validation.errors.forEach(err => logError(`  - ${err}`));
    process.exit(1);
  }

  // 加载配置
  let config = { ...DEFAULT_TRIANGLE_CONFIG };
  if (opts.config) {
    const fileConfig = loadConfigFile(opts.config);
    config = createTriangleConfig({
      ...fileConfig,
      timeWindowHours: fileConfig.timeWindowHours || parseInt(opts.timeWindow, 10),
    });
  } else {
    config.timeWindowHours = parseInt(opts.timeWindow, 10);
  }

  try {
    // 执行检测
    const signals = await detectSignals(
      opts.medications!,
      opts.labs,
      opts.nursing,
      config
    );

    // 打印摘要
    if (opts.summary) {
      printSignalSummary(signals);
    }

    // 导出报告
    exportReports(signals, opts.output, opts.format);

    logSuccess('检测完成!');
    logger.info('ADR信号检测程序执行完成');
  } catch (error) {
    logger.error('检测失败', { error: error instanceof Error ? error.message : String(error) });
    logError(`检测失败: ${error instanceof Error ? error.message : String(error)}`);
    if (process.env.DEBUG) {
      console.error(error);
    }
    process.exit(1);
  }
}

// 导出供测试使用
export { main, detectSignals, exportReports, printSignalSummary };

// 运行主程序
main().catch((error) => {
  logError(`程序异常: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
