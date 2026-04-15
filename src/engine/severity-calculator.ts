/**
 * 信号严重度分级器
 *
 * 根据 ADR 信号的各项评分计算综合严重度等级
 * 综合评分 = 药品可疑度权重×0.4 + 检验异常程度权重×0.3 + 护理体征严重度权重×0.3
 */

import type { ADRSignal, TriangleConfig } from './types.js';
import { SignalSeverity } from './types.js';

// ==================== 严重度等级定义 ====================

/** 严重度等级对应的颜色标签 */
export const SEVERITY_COLORS: Record<SignalSeverity, string> = {
  [SignalSeverity.LOW]: '#52c41a',      // 绿色 - 轻度
  [SignalSeverity.MEDIUM]: '#faad14',   // 橙色 - 中度
  [SignalSeverity.HIGH]: '#ff4d4f',     // 红色 - 重度
  [SignalSeverity.CRITICAL]: '#722ed1', // 紫色 - 危重
};

/** 严重度等级对应的中文标签 */
export const SEVERITY_LABELS: Record<SignalSeverity, string> = {
  [SignalSeverity.LOW]: '轻度',
  [SignalSeverity.MEDIUM]: '中度',
  [SignalSeverity.HIGH]: '重度',
  [SignalSeverity.CRITICAL]: '危重',
};

/** 严重度等级对应的建议措施 */
export const SEVERITY_RECOMMENDATIONS: Record<SignalSeverity, string> = {
  [SignalSeverity.LOW]: '继续观察，记录不良反应',
  [SignalSeverity.MEDIUM]: '加强监测，考虑调整剂量或更换药品',
  [SignalSeverity.HIGH]: '立即报告临床药师，密切监测，必要时停药',
  [SignalSeverity.CRITICAL]: '立即停药，急诊/住院处理，填写药品不良反应报告表',
};

// ==================== 权重配置 ====================

/** 默认权重配置 */
export const DEFAULT_SEVERITY_WEIGHTS = {
  medication: 0.4,
  lab: 0.3,
  nursing: 0.3,
};

/** 严重度阈值配置 */
export interface SeverityThresholds {
  low: number;      // < low → LOW
  medium: number;   // >= medium → MEDIUM
  high: number;     // >= high → HIGH
  critical: number; // >= critical → CRITICAL
}

/** 默认严重度阈值 */
export const DEFAULT_SEVERITY_THRESHOLDS: SeverityThresholds = {
  low: 0,
  medium: 5,
  high: 8,
  critical: 12,
};

// ==================== 核心计算函数 ====================

/**
 * 计算综合严重度评分
 *
 * @param signal ADR 信号
 * @param weights 权重配置（可选，默认使用 DEFAULT_SEVERITY_WEIGHTS）
 * @returns 综合评分（0-10+）
 */
export function calculateCompositeScore(
  signal: ADRSignal,
  weights = DEFAULT_SEVERITY_WEIGHTS
): number {
  const { medicationScore, labScore, nursingScore } = signal;
  return (
    medicationScore * weights.medication +
    labScore * weights.lab +
    nursingScore * weights.nursing
  );
}

/**
 * 根据综合评分计算严重度等级
 *
 * @param compositeScore 综合评分
 * @param thresholds 阈值配置（可选，默认使用 DEFAULT_SEVERITY_THRESHOLDS）
 * @returns 严重度等级
 */
export function calculateSeverityLevel(
  compositeScore: number,
  thresholds: SeverityThresholds = DEFAULT_SEVERITY_THRESHOLDS
): SignalSeverity {
  if (compositeScore >= thresholds.critical) {
    return SignalSeverity.CRITICAL;
  }
  if (compositeScore >= thresholds.high) {
    return SignalSeverity.HIGH;
  }
  if (compositeScore >= thresholds.medium) {
    return SignalSeverity.MEDIUM;
  }
  return SignalSeverity.LOW;
}

/**
 * 根据配置计算信号严重度等级
 *
 * @param signal ADR 信号
 * @param config 三角配置（可选）
 * @returns 严重度等级
 */
export function calculateSeverity(
  signal: ADRSignal,
  config?: TriangleConfig
): SignalSeverity {
  // 如果信号已经有 severity 字段，直接返回
  if (signal.severity) {
    return signal.severity;
  }

  const compositeScore = calculateCompositeScore(signal);

  // 如果有配置，使用配置中的阈值
  if (config?.severityThresholds) {
    return calculateSeverityLevel(compositeScore, config.severityThresholds);
  }

  return calculateSeverityLevel(compositeScore);
}

/**
 * 获取严重度详细信息
 */
export function getSeverityInfo(severity: SignalSeverity): {
  label: string;
  color: string;
  recommendation: string;
  level: number;
} {
  return {
    label: SEVERITY_LABELS[severity],
    color: SEVERITY_COLORS[severity],
    recommendation: SEVERITY_RECOMMENDATIONS[severity],
    level: severityLevelToNumber(severity),
  };
}

/**
 * 将严重度等级转换为数字（用于排序）
 */
export function severityLevelToNumber(severity: SignalSeverity): number {
  switch (severity) {
    case SignalSeverity.LOW:
      return 1;
    case SignalSeverity.MEDIUM:
      return 2;
    case SignalSeverity.HIGH:
      return 3;
    case SignalSeverity.CRITICAL:
      return 4;
    default:
      return 0;
  }
}

/**
 * 批量计算信号严重度
 *
 * @param signals 信号列表
 * @param config 三角配置（可选）
 * @returns 更新后的信号列表（severity 字段已填充）
 */
export function calculateAllSeverities(
  signals: ADRSignal[],
  config?: TriangleConfig
): ADRSignal[] {
  return signals.map(signal => ({
    ...signal,
    severity: calculateSeverity(signal, config),
  }));
}

/**
 * 按严重度等级分组信号
 */
export function groupBySeverity(
  signals: ADRSignal[]
): Record<SignalSeverity, ADRSignal[]> {
  const groups: Record<SignalSeverity, ADRSignal[]> = {
    [SignalSeverity.LOW]: [],
    [SignalSeverity.MEDIUM]: [],
    [SignalSeverity.HIGH]: [],
    [SignalSeverity.CRITICAL]: [],
  };

  for (const signal of signals) {
    groups[signal.severity].push(signal);
  }

  return groups;
}

/**
 * 获取严重度统计摘要
 */
export function getSeveritySummary(
  signals: ADRSignal[]
): {
  total: number;
  byLevel: Record<SignalSeverity, number>;
  criticalList: ADRSignal[];
  highList: ADRSignal[];
} {
  const byLevel: Record<SignalSeverity, number> = {
    [SignalSeverity.LOW]: 0,
    [SignalSeverity.MEDIUM]: 0,
    [SignalSeverity.HIGH]: 0,
    [SignalSeverity.CRITICAL]: 0,
  };

  const criticalList: ADRSignal[] = [];
  const highList: ADRSignal[] = [];

  for (const signal of signals) {
    byLevel[signal.severity]++;
    if (signal.severity === SignalSeverity.CRITICAL) {
      criticalList.push(signal);
    }
    if (signal.severity === SignalSeverity.HIGH) {
      highList.push(signal);
    }
  }

  return {
    total: signals.length,
    byLevel,
    criticalList,
    highList,
  };
}
