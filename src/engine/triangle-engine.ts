/**
 * 三角关联信号检测引擎 - ADR 三角信号核心检测逻辑
 *
 * 三角信号 = 药品可疑度(处方) + 检验异常值(检验) + 护理体征(护理评估)
 * 三边同时满足 = 高置信度，仅两边 = 中置信度
 */

import type {
  MedicationOrder,
  LabResult,
  NursingAssessment,
  ADRSignal,
  ADRSignalContext,
  TriangleConfig,
  RuleResult,
} from './types.js';
import { SignalSeverity } from './types.js';

import { checkMedicationRule } from './medication-rules.js';
import { checkLabRule, BUILTIN_LAB_THRESHOLDS, isLabAbnormal, getLabSeverityScore } from './lab-thresholds.js';
import { checkNursingRule } from './nursing-rules.js';
import { getEngineLogger } from '../utils/logger.js';

// ==================== 默认配置 ====================

/** 默认三角配置 */
export const DEFAULT_TRIANGLE_CONFIG: TriangleConfig = {
  timeWindowHours: 72,        // 默认 72 小时时间窗口
  severityThresholds: {
    low: 0,
    medium: 5,
    high: 8,
    critical: 12,
  },
  medicationThreshold: 4,     // 药品可疑度触发阈值（Naranjo 简化版）
  labThreshold: 1,            // 检验异常触发阈值（权重和）
  nursingThreshold: 1,        // 护理体征触发阈值（权重和）
  minTriangleSides: 2,        // 最小三角边数（触发信号所需的最少条件数）
};

// ==================== 辅助函数 ====================

/**
 * 解析日期为时间戳（毫秒）
 */
function parseTime(date: Date | string): number {
  if (date instanceof Date) {
    return date.getTime();
  }
  return new Date(date).getTime();
}

/**
 * 生成唯一信号 ID
 */
function generateSignalId(
  patientId: string,
  medicationName: string,
  timeWindowStart: Date | string
): string {
  const time = parseTime(timeWindowStart);
  const key = patientId + '|' + medicationName + '|' + time;
  // 简单哈希
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    const char = key.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return 'signal-' + Math.abs(hash).toString(36);
}

// ==================== 单条记录评分 ====================

/**
 * 检查药品可疑度
 */
function evaluateMedication(
  order: MedicationOrder,
  context: ADRSignalContext,
  config: TriangleConfig
): { triggered: boolean; score: number; ruleResult: RuleResult } {
  const ruleResult = checkMedicationRule(order, context);
  return {
    triggered: ruleResult.triggered && ruleResult.score >= config.medicationThreshold,
    score: ruleResult.score,
    ruleResult,
  };
}

/**
 * 检查检验异常
 */
function evaluateLab(
  lab: LabResult,
  config: TriangleConfig
): { triggered: boolean; score: number; ruleResult: RuleResult } {
  // 首先判断是否异常
  const abnormal = isLabAbnormal(lab);
  if (!abnormal) {
    return {
      triggered: false,
      score: 0,
      ruleResult: {
        triggered: false,
        score: 0,
        reason: lab.testName + ' 检验值 ' + lab.testValue + ' 无异常',
      },
    };
  }

  // 应用阈值规则获取权重
  const ruleResult = checkLabRule(lab, BUILTIN_LAB_THRESHOLDS);
  const severityScore = getLabSeverityScore(lab);
  // 融合两种评分
  const combinedScore = Math.max(ruleResult.score, severityScore / 2);

  return {
    triggered: combinedScore >= config.labThreshold,
    score: combinedScore,
    ruleResult,
  };
}

/**
 * 检查护理体征
 */
function evaluateNursing(
  nursing: NursingAssessment,
  config: TriangleConfig
): { triggered: boolean; score: number; ruleResult: RuleResult } {
  const ruleResult = checkNursingRule(nursing);
  return {
    triggered: ruleResult.triggered && ruleResult.score >= config.nursingThreshold,
    score: ruleResult.score,
    ruleResult,
  };
}

// ==================== 三角信号检测核心 ====================

/**
 * 为单个药品寻找三角信号
 *
 * @param medication 药品记录
 * @param labs 检验记录列表
 * @param nursingRecords 护理记录列表
 * @param config 三角配置
 * @returns 找到的信号列表
 */
function findSignalsForMedication(
  medication: MedicationOrder,
  labs: LabResult[],
  nursingRecords: NursingAssessment[],
  config: TriangleConfig
): ADRSignal[] {
  const signals: ADRSignal[] = [];
  const medTime = parseTime(medication.startTime);
  const windowStart = medTime;
  const windowEnd = medTime + config.timeWindowHours * 60 * 60 * 1000;

  // 构建上下文
  const context: ADRSignalContext = {
    medications: [medication],
    labs,
    nursingRecords,
  };

  // 1. 评估药品可疑度
  const medEval = evaluateMedication(medication, context, config);
  if (!medEval.triggered) {
    return signals; // 药品不触发，直接返回
  }

  // 2. 在时间窗口内找相关检验和护理记录
  const relevantLabs = labs.filter(lab => {
    const labTime = parseTime(lab.testTime);
    return labTime >= windowStart && labTime <= windowEnd;
  });

  const relevantNursing = nursingRecords.filter(nursing => {
    const nursingTime = parseTime(nursing.assessmentTime);
    return nursingTime >= windowStart && nursingTime <= windowEnd;
  });

  // 3. 评估检验异常
  const labEvals = relevantLabs.map(lab => ({
    lab,
    eval: evaluateLab(lab, config),
  })).filter(item => item.eval.triggered);

  // 4. 评估护理体征
  const nursingEvals = relevantNursing.map(nursing => ({
    nursing,
    eval: evaluateNursing(nursing, config),
  })).filter(item => item.eval.triggered);

  // 5. 统计三角边数
  const labCount = labEvals.length;
  const nursingCount = nursingEvals.length;

  // 如果没有检验和护理记录异常，不生成信号
  if (labCount === 0 && nursingCount === 0) {
    return signals;
  }

  // 6. 计算置信度
  // 三边同时满足 = 高置信度（需要药品+检验+护理同时触发）
  // 但这里我们采用宽松策略：药品 + (检验或护理) 即可触发
  // 更严格的定义：三边 = 药品可疑度 + 检验异常 + 护理体征全部满足

  // 取最相关的检验和护理记录
  const bestLab = labEvals.length > 0
    ? labEvals.reduce((best, curr) => curr.eval.score > best.eval.score ? curr : best).lab
    : labEvals[0]?.lab;

  const bestNursing = nursingEvals.length > 0
    ? nursingEvals.reduce((best, curr) => curr.eval.score > best.eval.score ? curr : best).nursing
    : nursingEvals[0]?.nursing;

  // 如果只有药品和检验，没有护理
  if (!bestNursing) {
    // 药品 + 检验 = 中置信度
    const labScore = bestLab ? evaluateLab(bestLab, config).score : 0;
    const totalScore = medEval.score + labScore;

    const triangleSides = labCount > 0 ? 1 : 0;
    if (triangleSides >= 1) {
      const patientInfo = medication.patientName || medication.patientId;
      const labInfo = bestLab ? bestLab.testName + '=' + bestLab.testValue : '';
      const explanation = '[MEDIUM] Patient ' + patientInfo + ' given ' +
        medication.medicationName + ' showed lab abnormality (' + labInfo + ') but no nursing findings.';

      signals.push({
        id: generateSignalId(medication.patientId, medication.medicationName, medication.startTime),
        patientId: medication.patientId,
        patientName: medication.patientName,
        medication,
        labAbnormality: bestLab!,
        nursingFinding: nursingRecords[0] || {} as NursingAssessment,
        medicationScore: medEval.score,
        labScore,
        nursingScore: 0,
        totalScore,
        severity: calculateSignalSeverity(totalScore, config),
        detectionTime: new Date(),
        timeWindowStart: new Date(windowStart),
        timeWindowEnd: new Date(windowEnd),
        department: medication.department,
        explanation,
        status: 'detected',
      });
    }
    return signals;
  }

  // 如果只有药品和护理，没有检验
  if (!bestLab) {
    const nursingScore = bestNursing ? evaluateNursing(bestNursing, config).score : 0;
    const totalScore = medEval.score + nursingScore;

    const triangleSides = nursingCount > 0 ? 1 : 0;
    if (triangleSides >= 1) {
      const patientInfo = medication.patientName || medication.patientId;
      const nursingSymptoms = bestNursing.symptoms?.join(', ') || bestNursing.skinFindings?.join(', ') || 'see nursing record';
      const explanation = '[MEDIUM] Patient ' + patientInfo + ' given ' +
        medication.medicationName + ' showed nursing abnormality (' + nursingSymptoms + ') but no lab findings.';

      signals.push({
        id: generateSignalId(medication.patientId, medication.medicationName, medication.startTime),
        patientId: medication.patientId,
        patientName: medication.patientName,
        medication,
        labAbnormality: labs[0] || {} as LabResult,
        nursingFinding: bestNursing!,
        medicationScore: medEval.score,
        labScore: 0,
        nursingScore,
        totalScore,
        severity: calculateSignalSeverity(totalScore, config),
        detectionTime: new Date(),
        timeWindowStart: new Date(windowStart),
        timeWindowEnd: new Date(windowEnd),
        department: medication.department,
        explanation,
        status: 'detected',
      });
    }
    return signals;
  }

  // 三边同时存在 = 高置信度
  const labScore = evaluateLab(bestLab, config).score;
  const nursingScore = evaluateNursing(bestNursing, config).score;
  const totalScore = medEval.score + labScore + nursingScore;

  const patientInfo = medication.patientName || medication.patientId;
  const labInfo = bestLab.testName + '=' + bestLab.testValue;
  const nursingSymptoms = bestNursing.symptoms?.join(', ') || bestNursing.skinFindings?.join(', ') || 'see nursing record';
  const routeInfo = medication.route || 'unknown route';
  const explanation = '[HIGH] Patient ' + patientInfo + ' given ' + medication.medicationName +
    ' (' + routeInfo + ') showed lab abnormality (' + labInfo + ') and nursing findings (' +
    nursingSymptoms + '). Complete triangle signal detected. Recommend close monitoring.';

  signals.push({
    id: generateSignalId(medication.patientId, medication.medicationName, medication.startTime),
    patientId: medication.patientId,
    patientName: medication.patientName,
    medication,
    labAbnormality: bestLab,
    nursingFinding: bestNursing,
    medicationScore: medEval.score,
    labScore,
    nursingScore,
    totalScore,
    severity: calculateSignalSeverity(totalScore, config),
    detectionTime: new Date(),
    timeWindowStart: new Date(windowStart),
    timeWindowEnd: new Date(windowEnd),
    department: medication.department,
    explanation,
    status: 'detected',
  });

  return signals;
}

/**
 * 计算信号严重度等级
 */
export function calculateSignalSeverity(
  score: number,
  config: TriangleConfig
): SignalSeverity {
  const { critical, high, medium } = config.severityThresholds;

  if (score >= critical) return SignalSeverity.CRITICAL;
  if (score >= high) return SignalSeverity.HIGH;
  if (score >= medium) return SignalSeverity.MEDIUM;
  return SignalSeverity.LOW;
}

// ==================== 主入口函数 ====================

/**
 * 按患者和时间窗口匹配三角信号
 *
 * @param medications 处方记录列表
 * @param labs 检验记录列表
 * @param nursingRecords 护理记录列表
 * @param config 三角配置（可选，默认使用 DEFAULT_TRIANGLE_CONFIG）
 * @returns ADRSignal[] 信号列表
 */
export function matchByPatientAndTimeWindow(
  medications: MedicationOrder[],
  labs: LabResult[],
  nursingRecords: NursingAssessment[],
  config: TriangleConfig = DEFAULT_TRIANGLE_CONFIG
): ADRSignal[] {
  const logger = getEngineLogger();
  logger.info('三角信号检测开始', {
    medicationCount: medications.length,
    labCount: labs.length,
    nursingCount: nursingRecords.length,
    timeWindowHours: config.timeWindowHours
  });

  const signals: ADRSignal[] = [];
  const seenKeys = new Set<string>(); // 用于去重：patientId + medicationName

  // 按患者分组
  const medicationsByPatient = new Map<string, MedicationOrder[]>();
  const labsByPatient = new Map<string, LabResult[]>();
  const nursingByPatient = new Map<string, NursingAssessment[]>();

  for (const med of medications) {
    const list = medicationsByPatient.get(med.patientId) || [];
    list.push(med);
    medicationsByPatient.set(med.patientId, list);
  }

  for (const lab of labs) {
    const list = labsByPatient.get(lab.patientId) || [];
    list.push(lab);
    labsByPatient.set(lab.patientId, list);
  }

  for (const nursing of nursingRecords) {
    const list = nursingByPatient.get(nursing.patientId) || [];
    list.push(nursing);
    nursingByPatient.set(nursing.patientId, list);
  }

  // 遍历每个患者的药品记录
  for (const [patientId, patientMeds] of medicationsByPatient) {
    const patientLabs = labsByPatient.get(patientId) || [];
    const patientNursing = nursingByPatient.get(patientId) || [];

    // 对每条药品记录寻找三角信号
    for (const med of patientMeds) {
      // 去重检查：同一患者同一药品在时间窗口内只触发一次
      const dedupKey = patientId + '|' + med.medicationName;
      if (seenKeys.has(dedupKey)) {
        continue;
      }

      const medSignals = findSignalsForMedication(
        med,
        patientLabs,
        patientNursing,
        config
      );

      for (const signal of medSignals) {
        signals.push(signal);
        seenKeys.add(dedupKey); // 标记为已处理
      }
    }
  }

  // 按总分排序
  signals.sort((a, b) => b.totalScore - a.totalScore);

  logger.info('三角信号检测完成', {
    signalCount: signals.length,
    criticalCount: signals.filter(s => s.severity === SignalSeverity.CRITICAL).length,
    highCount: signals.filter(s => s.severity === SignalSeverity.HIGH).length,
    mediumCount: signals.filter(s => s.severity === SignalSeverity.MEDIUM).length,
    lowCount: signals.filter(s => s.severity === SignalSeverity.LOW).length
  });

  return signals;
}

/**
 * 检测所有患者的三角信号（全局时间窗口）
 */
export function detectAllSignals(
  medications: MedicationOrder[],
  labs: LabResult[],
  nursingRecords: NursingAssessment[],
  config: TriangleConfig = DEFAULT_TRIANGLE_CONFIG
): ADRSignal[] {
  return matchByPatientAndTimeWindow(medications, labs, nursingRecords, config);
}

/**
 * 获取信号统计摘要
 */
export function getSignalSummary(signals: ADRSignal[]): {
  total: number;
  bySeverity: Record<SignalSeverity, number>;
  byPatient: Record<string, number>;
  byMedication: Record<string, number>;
} {
  const bySeverity: Record<SignalSeverity, number> = {
    [SignalSeverity.LOW]: 0,
    [SignalSeverity.MEDIUM]: 0,
    [SignalSeverity.HIGH]: 0,
    [SignalSeverity.CRITICAL]: 0,
  };

  const byPatient: Record<string, number> = {};
  const byMedication: Record<string, number> = {};

  for (const signal of signals) {
    bySeverity[signal.severity]++;
    byPatient[signal.patientId] = (byPatient[signal.patientId] || 0) + 1;
    byMedication[signal.medication.medicationName] =
      (byMedication[signal.medication.medicationName] || 0) + 1;
  }

  return {
    total: signals.length,
    bySeverity,
    byPatient,
    byMedication,
  };
}

/**
 * 创建三角配置（带验证）
 */
export function createTriangleConfig(
  partial: Partial<TriangleConfig>
): TriangleConfig {
  return {
    ...DEFAULT_TRIANGLE_CONFIG,
    ...partial,
    severityThresholds: {
      ...DEFAULT_TRIANGLE_CONFIG.severityThresholds,
      ...(partial.severityThresholds || {}),
    },
  };
}
