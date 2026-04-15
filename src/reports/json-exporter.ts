/**
 * JSON 统计汇总导出器
 * 将 ADR 信号导出为 JSON 格式，便于二次分析
 */

import { writeFileSync } from 'fs';
import type { ADRSignal } from '../engine/types.js';
import { SignalSeverity } from '../engine/types.js';

// 严重度统计
export interface SeveritySummary {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

// 序列化的信号类型（用于 JSON 导出）
export interface SerializedSignal {
  id: string;
  patientId: string;
  patientName: string | null;
  medication: Record<string, unknown>;
  labAbnormality: Record<string, unknown>;
  nursingFinding: Record<string, unknown>;
  medicationScore: number;
  labScore: number;
  nursingScore: number;
  totalScore: number;
  severity: string;
  detectionTime: string | null;
  timeWindowStart: string | null;
  timeWindowEnd: string | null;
  department: string | null;
  explanation: string | null;
  status: string;
}

// JSON 导出数据结构
export interface ADRJsonExport {
  summary: SeveritySummary;
  signals: SerializedSignal[];
  generatedAt: string;
  version: string;
}

/**
 * 计算信号严重度统计
 */
export function calculateSeveritySummary(signals: ADRSignal[]): SeveritySummary {
  const summary: SeveritySummary = {
    total: signals.length,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  for (const signal of signals) {
    switch (signal.severity) {
      case SignalSeverity.CRITICAL:
        summary.critical++;
        break;
      case SignalSeverity.HIGH:
        summary.high++;
        break;
      case SignalSeverity.MEDIUM:
        summary.medium++;
        break;
      case SignalSeverity.LOW:
        summary.low++;
        break;
    }
  }

  return summary;
}

/**
 * 深度序列化 ADR 信号（处理 Date 对象）
 */
function serializeSignal(signal: ADRSignal): SerializedSignal {
  return {
    id: signal.id,
    patientId: signal.patientId,
    patientName: signal.patientName || null,
    medication: {
      patientId: signal.medication.patientId,
      patientName: signal.medication.patientName || null,
      medicationName: signal.medication.medicationName,
      medicationCode: signal.medication.medicationCode || null,
      dosage: signal.medication.dosage || null,
      unit: signal.medication.unit || null,
      route: signal.medication.route || null,
      frequency: signal.medication.frequency || null,
      startTime: formatDateValue(signal.medication.startTime),
      endTime: signal.medication.endTime ? formatDateValue(signal.medication.endTime) : null,
      department: signal.medication.department || null,
      prescriber: signal.medication.prescriber || null,
      orderId: signal.medication.orderId || null,
    },
    labAbnormality: {
      patientId: signal.labAbnormality.patientId,
      patientName: signal.labAbnormality.patientName || null,
      testName: signal.labAbnormality.testName,
      testCode: signal.labAbnormality.testCode || null,
      testValue: signal.labAbnormality.testValue,
      unit: signal.labAbnormality.unit || null,
      referenceRange: signal.labAbnormality.referenceRange || null,
      referenceLow: signal.labAbnormality.referenceLow ?? null,
      referenceHigh: signal.labAbnormality.referenceHigh ?? null,
      isAbnormal: signal.labAbnormality.isAbnormal ?? null,
      abnormalDirection: signal.labAbnormality.abnormalDirection || null,
      specimenType: signal.labAbnormality.specimenType || null,
      testTime: formatDateValue(signal.labAbnormality.testTime),
      department: signal.labAbnormality.department || null,
      labId: signal.labAbnormality.labId || null,
    },
    nursingFinding: {
      patientId: signal.nursingFinding.patientId,
      patientName: signal.nursingFinding.patientName || null,
      assessmentTime: formatDateValue(signal.nursingFinding.assessmentTime),
      department: signal.nursingFinding.department || null,
      assessor: signal.nursingFinding.assessor || null,
      temperature: signal.nursingFinding.temperature ?? null,
      bloodPressureSystolic: signal.nursingFinding.bloodPressureSystolic ?? null,
      bloodPressureDiastolic: signal.nursingFinding.bloodPressureDiastolic ?? null,
      heartRate: signal.nursingFinding.heartRate ?? null,
      respiratoryRate: signal.nursingFinding.respiratoryRate ?? null,
      symptoms: signal.nursingFinding.symptoms || [],
      allergies: signal.nursingFinding.allergies || [],
      skinFindings: signal.nursingFinding.skinFindings || [],
      notes: signal.nursingFinding.notes || null,
      assessmentId: signal.nursingFinding.assessmentId || null,
    },
    medicationScore: signal.medicationScore,
    labScore: signal.labScore,
    nursingScore: signal.nursingScore,
    totalScore: signal.totalScore,
    severity: signal.severity,
    detectionTime: formatDateValue(signal.detectionTime),
    timeWindowStart: formatDateValue(signal.timeWindowStart),
    timeWindowEnd: formatDateValue(signal.timeWindowEnd),
    department: signal.department || null,
    explanation: signal.explanation || null,
    status: signal.status,
  };
}

/**
 * 格式化日期值为 ISO 字符串
 */
function formatDateValue(date: Date | string | undefined): string | null {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * 将 ADR 信号数组转换为 JSON 字符串
 */
export function signalsToJSON(signals: ADRSignal[]): string {
  const exportData: ADRJsonExport = {
    summary: calculateSeveritySummary(signals),
    signals: signals.map(serializeSignal),
    generatedAt: new Date().toISOString(),
    version: '1.0.0',
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * 将 ADR 信号数组转换为格式化的 JSON 字符串（单行）
 */
export function signalsToJSONMinified(signals: ADRSignal[]): string {
  const exportData: ADRJsonExport = {
    summary: calculateSeveritySummary(signals),
    signals: signals.map(serializeSignal),
    generatedAt: new Date().toISOString(),
    version: '1.0.0',
  };

  return JSON.stringify(exportData);
}

/**
 * 导出 ADR 信号到 JSON 文件
 */
export async function exportToJSON(
  signals: ADRSignal[],
  outputPath: string
): Promise<void> {
  const jsonContent = signalsToJSON(signals);
  writeFileSync(outputPath, jsonContent, 'utf-8');
}

/**
 * 导出 ADR 信号到 JSON 文件（同步版本）
 */
export function exportToJSONSync(
  signals: ADRSignal[],
  outputPath: string
): void {
  const jsonContent = signalsToJSON(signals);
  writeFileSync(outputPath, jsonContent, 'utf-8');
}

/**
 * 获取统计摘要（不含完整信号列表，用于快速预览）
 */
export function getSummaryOnly(signals: ADRSignal[]): SeveritySummary {
  return calculateSeveritySummary(signals);
}

/**
 * 解析 JSON 文件内容为序列化的 ADR 信号数组
 */
export function parseSignalsFromJSON(jsonContent: string): SerializedSignal[] {
  const data = JSON.parse(jsonContent) as ADRJsonExport;
  return data.signals || [];
}

/**
 * 从 JSON 文件加载序列化的信号
 */
export async function loadSignalsFromJSON(inputPath: string): Promise<SerializedSignal[]> {
  const { readFileSync } = await import('fs');
  const content = readFileSync(inputPath, 'utf-8');
  return parseSignalsFromJSON(content);
}
