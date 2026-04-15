/**
 * CSV 预警清单导出器
 * 将 ADR 信号导出为 CSV 格式，使用 UTF-8 BOM 确保 Excel 中文显示正常
 */

import { writeFileSync } from 'fs';
import type { ADRSignal } from '../engine/types.js';

// CSV 表头
const CSV_HEADERS = [
  'patientId',
  'patientName',
  'medicationName',
  'labAbnormalItem',
  'nursingFinding',
  'severity',
  'score',
  'explanation',
  'detectedAt',
] as const;

// 字段别名（更友好的列名）
const CSV_HEADER_LABELS: Record<string, string> = {
  patientId: '患者ID',
  patientName: '患者姓名',
  medicationName: '可疑药品',
  labAbnormalItem: '检验异常项',
  nursingFinding: '护理体征',
  severity: '严重度',
  score: '综合评分',
  explanation: '说明',
  detectedAt: '检出时间',
};

/**
 * 转义 CSV 单元格值
 * - 包含逗号、引号或换行符的值用双引号包裹
 * - 双引号用两个双引号转义
 */
function escapeCSVValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  const str = String(value);

  // 检查是否需要转义（包含逗号、引号或换行符）
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    // 双引号转义为两个双引号，然后用双引号包裹
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * 格式化日期为 YYYY-MM-DD HH:mm:ss
 */
function formatDate(date: Date | string | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * 从 ADR 信号中提取检验异常项描述
 */
function extractLabAbnormalItem(signal: ADRSignal): string {
  const lab = signal.labAbnormality;
  if (!lab) return '';

  const parts: string[] = [];
  if (lab.testName) parts.push(lab.testName);
  if (lab.testValue !== undefined && lab.testValue !== null) {
    parts.push(`值:${lab.testValue}${lab.unit || ''}`);
  }
  if (lab.referenceRange) {
    parts.push(`参考:${lab.referenceRange}`);
  } else if (lab.referenceLow !== undefined && lab.referenceHigh !== undefined) {
    parts.push(`参考:${lab.referenceLow}-${lab.referenceHigh}`);
  } else if (lab.referenceHigh !== undefined) {
    parts.push(`参考:<${lab.referenceHigh}`);
  } else if (lab.referenceLow !== undefined) {
    parts.push(`参考:>${lab.referenceLow}`);
  }
  if (lab.abnormalDirection) {
    parts.push(lab.abnormalDirection === 'high' ? '↑' : '↓');
  }

  return parts.join(' ');
}

/**
 * 从 ADR 信号中提取护理体征描述
 */
function extractNursingFinding(signal: ADRSignal): string {
  const nursing = signal.nursingFinding;
  if (!nursing) return '';

  const parts: string[] = [];

  // 生命体征
  if (nursing.temperature !== undefined) {
    parts.push(`体温:${nursing.temperature}℃`);
  }
  if (nursing.bloodPressureSystolic !== undefined && nursing.bloodPressureDiastolic !== undefined) {
    parts.push(`血压:${nursing.bloodPressureSystolic}/${nursing.bloodPressureDiastolic}mmHg`);
  } else if (nursing.bloodPressureSystolic !== undefined) {
    parts.push(`收缩压:${nursing.bloodPressureSystolic}mmHg`);
  }
  if (nursing.heartRate !== undefined) {
    parts.push(`心率:${nursing.heartRate}次/分`);
  }
  if (nursing.respiratoryRate !== undefined) {
    parts.push(`呼吸:${nursing.respiratoryRate}次/分`);
  }

  // 症状关键词
  if (nursing.symptoms && nursing.symptoms.length > 0) {
    parts.push(...nursing.symptoms);
  }

  // 皮肤表现
  if (nursing.skinFindings && nursing.skinFindings.length > 0) {
    parts.push(...nursing.skinFindings);
  }

  return parts.join('; ');
}

/**
 * 将单个 ADR 信号转换为 CSV 行
 */
function signalToCSVRow(signal: ADRSignal): string {
  const row = [
    signal.patientId || '',
    signal.patientName || '',
    signal.medication?.medicationName || '',
    extractLabAbnormalItem(signal),
    extractNursingFinding(signal),
    signal.severity || '',
    signal.totalScore !== undefined ? signal.totalScore.toFixed(2) : '',
    signal.explanation || '',
    formatDate(signal.detectionTime),
  ];

  return row.map(escapeCSVValue).join(',');
}

/**
 * 将 ADR 信号数组转换为 CSV 字符串
 */
export function signalsToCSV(signals: ADRSignal[]): string {
  if (signals.length === 0) {
    // 只有表头行
    return [CSV_HEADERS.join(','), ''].join('\n');
  }

  const headerRow = CSV_HEADERS.join(',');
  const dataRows = signals.map(signalToCSVRow);

  return [headerRow, ...dataRows].join('\n');
}

/**
 * 将 ADR 信号数组转换为带 UTF-8 BOM 的 CSV 字符串
 * 用于确保 Excel 打开时中文显示正常
 */
export function signalsToCSVBOM(signals: ADRSignal[]): string {
  // UTF-8 BOM
  const BOM = '\uFEFF';
  return BOM + signalsToCSV(signals);
}

/**
 * 导出 ADR 信号到 CSV 文件
 */
export async function exportToCSV(
  signals: ADRSignal[],
  outputPath: string
): Promise<void> {
  const csvContent = signalsToCSVBOM(signals);
  writeFileSync(outputPath, csvContent, 'utf-8');
}

/**
 * 导出 ADR 信号到 CSV 文件（同步版本）
 */
export function exportToCSVSync(
  signals: ADRSignal[],
  outputPath: string
): void {
  const csvContent = signalsToCSVBOM(signals);
  writeFileSync(outputPath, csvContent, 'utf-8');
}

/**
 * 获取 CSV 表头行（含中文列名）
 */
export function getCSVHeaderRow(): string {
  return CSV_HEADERS.map((key) => escapeCSVValue(CSV_HEADER_LABELS[key] || key)).join(',');
}
