/**
 * ADR 信号说明生成器（Mock 版本）
 *
 * 基于模板和规则生成 ADR 信号的自然语言说明草稿
 * 不调用真实 LLM API，适用于快速生成和测试
 */

import type { ADRSignal } from './types.js';
import { SignalSeverity } from './types.js';
import { SEVERITY_LABELS } from './severity-calculator.js';

// ==================== 说明模板 ====================

/** ADR 类型推断映射（基于检验异常） */
const ADR_TYPE_MAPPING: Record<string, string[]> = {
  '肝功能损伤': ['ALT', 'AST', 'GGT', 'TBIL', 'ALP', 'ALB'],
  '血液系统损伤': ['PLT', 'WBC', 'NEUT', 'HGB', 'EOS'],
  '肾功能损伤': ['Cr', 'BUN', 'UA'],
  '电解质紊乱': ['K', 'Na', 'Cl', 'Ca'],
  '心肌损伤': ['CK', 'CKMB', 'LDH', 'TropI'],
  '凝血功能障碍': ['PT', 'APTT', 'FIB', 'INR'],
  '胰腺损伤': ['AMY', 'LPS'],
};

/** 护理症状对应的 ADR 类型 */
const SYMPTOM_ADR_MAPPING: Record<string, string> = {
  '寒战': '过敏反应',
  '发热': '药物热',
  '皮疹': '皮肤过敏反应',
  '瘙痒': '皮肤过敏反应',
  '荨麻疹': '急性过敏反应',
  '水肿': '血管性水肿',
  '恶心': '消化道反应',
  '呕吐': '消化道反应',
  '腹泻': '消化道反应',
  '头晕': '神经系统反应',
  '心悸': '心血管反应',
  '胸闷': '心血管/呼吸系统反应',
  '出血': '凝血功能障碍',
  '过敏性休克前兆': '过敏性休克',
};

/** 严重度建议后缀 */
const SEVERITY_SUFFIX: Record<SignalSeverity, string> = {
  [SignalSeverity.LOW]: '建议继续观察，记录不良反应。可根据情况考虑是否需要干预。',
  [SignalSeverity.MEDIUM]: '建议加强监测，必要时请临床药师评估是否需要调整剂量或更换药品。',
  [SignalSeverity.HIGH]: '建议立即报告临床药师，密切监测生命体征和检验指标，必要时考虑停药。',
  [SignalSeverity.CRITICAL]: '建议立即停药，急诊/住院处理，并填写《药品不良反应报告表》。',
};

// ==================== 辅助函数 ====================

/**
 * 根据检验项目名称推断 ADR 类型
 */
function inferADRType(testCode: string, testName: string): string {
  const upperCode = (testCode || '').toUpperCase();
  const upperName = (testName || '').toUpperCase();

  for (const [adrType, codes] of Object.entries(ADR_TYPE_MAPPING)) {
    for (const code of codes) {
      if (upperCode.includes(code) || upperName.includes(code)) {
        return adrType;
      }
    }
  }
  return '疑似不良反应';
}

/**
 * 根据护理症状推断 ADR 类型
 */
function inferADRTypeFromSymptoms(symptoms: string[]): string {
  for (const symptom of symptoms) {
    if (SYMPTOM_ADR_MAPPING[symptom]) {
      return SYMPTOM_ADR_MAPPING[symptom];
    }
  }
  return '疑似不良反应';
}

/**
 * 提取护理关键症状（取最重要的前3个）
 */
function extractKeySymptoms(symptoms: string[]): string {
  const priority = ['过敏性休克前兆', '荨麻疹', '寒战', '皮疹', '瘙痒', '水肿', '胸闷', '心悸', '出血', '发热', '恶心', '呕吐', '腹泻', '头晕'];
  const filtered = symptoms.filter(s => priority.includes(s));
  return filtered.slice(0, 3).join('、') || symptoms.slice(0, 3).join('、');
}

/**
 * 格式化日期为中文格式
 */
function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/**
 * 格式化时间窗口
 */
function formatTimeWindow(start: Date | string, end: Date | string): string {
  const startStr = formatDate(start);
  const endStr = formatDate(end);
  if (startStr === endStr) {
    return startStr;
  }
  return `${startStr}至${endStr}`;
}

// ==================== 核心生成函数 ====================

/**
 * 生成 ADR 信号的自然语言说明
 *
 * @param signal ADR 信号
 * @returns 说明文本
 */
export function generateExplanation(signal: ADRSignal): string {
  const { medication, labAbnormality, nursingFinding } = signal;
  const severityLabel = SEVERITY_LABELS[signal.severity] || '未知';

  // 药品信息
  const medName = medication.medicationName || '未知药品';
  const medRoute = medication.route || '未知途径';
  const medDosage = medication.dosage || '';
  const medUnit = medication.unit || '';

  // 检验异常信息
  const labName = labAbnormality.testName || '未知检验项目';
  const labValue = labAbnormality.testValue ?? '';
  const labUnit = labAbnormality.unit || '';
  const labDirection = labAbnormality.abnormalDirection === 'high' ? '升高' : labAbnormality.abnormalDirection === 'low' ? '降低' : '异常';

  // 推断 ADR 类型
  const adrType = inferADRType(labAbnormality.testCode || '', labName);
  const adrTypeFromSymptoms = inferADRTypeFromSymptoms(nursingFinding.symptoms || []);

  // 护理关键症状
  const keySymptoms = extractKeySymptoms(nursingFinding.symptoms || []);

  // 时间窗口
  const timeWindow = formatTimeWindow(signal.timeWindowStart, signal.timeWindowEnd);

  // 构建说明文本
  const parts: string[] = [];

  // 第一段：基本信息
  parts.push(`【信号概述】`);
  parts.push(`患者「${signal.patientName || signal.patientId}」（ID：${signal.patientId}）在服用${medName}后出现不良反应信号${signal.department ? `，科室：${signal.department}` : ''}。`);

  // 第二段：药品信息
  if (medDosage) {
    parts.push(`用药信息：${medName}${medDosage}${medUnit}，${medRoute}，于${formatDate(medication.startTime)}开始用药。`);
  } else {
    parts.push(`用药信息：${medName}，${medRoute}，于${formatDate(medication.startTime)}开始用药。`);
  }

  // 第三段：检验异常
  parts.push(`检验异常：${labName}检测结果为${labValue}${labUnit}，较参考值${labDirection}，提示${adrType}。`);

  // 第四段：护理表现
  if (keySymptoms) {
    parts.push(`护理观察：患者出现${keySymptoms}等表现，${adrTypeFromSymptoms}可能性高。`);
  } else if (nursingFinding.skinFindings && nursingFinding.skinFindings.length > 0) {
    parts.push(`皮肤表现：${nursingFinding.skinFindings.slice(0, 3).join('、')}。`);
  } else if (nursingFinding.temperature || nursingFinding.bloodPressureSystolic || nursingFinding.heartRate) {
    const vitalParts: string[] = [];
    if (nursingFinding.temperature) vitalParts.push(`体温${nursingFinding.temperature}℃`);
    if (nursingFinding.bloodPressureSystolic) vitalParts.push(`收缩压${nursingFinding.bloodPressureSystolic}mmHg`);
    if (nursingFinding.heartRate) vitalParts.push(`心率${nursingFinding.heartRate}次/分`);
    parts.push(`生命体征：${vitalParts.join('、')}。`);
  }

  // 第五段：时间窗口
  parts.push(`关联时间窗口：${timeWindow}。`);

  // 第六段：严重度评估
  parts.push(`严重度评估：${severityLabel}（综合评分：${signal.totalScore.toFixed(1)}分，药品可疑度${signal.medicationScore.toFixed(1)}分，检验异常${signal.labScore.toFixed(1)}分，护理体征${signal.nursingScore.toFixed(1)}分）。`);

  // 第七段：建议
  parts.push(`处置建议：${SEVERITY_SUFFIX[signal.severity]}`);

  // 第八段：说明
  parts.push('');
  parts.push(`※ 本说明为系统基于规则模板自动生成，仅供参考。具体诊断和治疗方案请遵医嘱。`);

  return parts.join('\n');
}

/**
 * 批量生成说明
 */
export function generateExplanations(signals: ADRSignal[]): string[] {
  return signals.map(signal => generateExplanation(signal));
}

/**
 * 生成简短说明（一句话）
 */
export function generateBriefExplanation(signal: ADRSignal): string {
  const medName = signal.medication.medicationName || '未知药品';
  const labName = signal.labAbnormality.testName || '未知项目';
  const keySymptoms = extractKeySymptoms(signal.nursingFinding.symptoms || []);
  const severityLabel = SEVERITY_LABELS[signal.severity] || '未知';

  if (keySymptoms) {
    return `患者服用${medName}后出现${keySymptoms}，${labName}异常，判定为${severityLabel}疑似药品不良反应。`;
  }
  return `患者服用${medName}后出现${labName}异常，判定为${severityLabel}疑似药品不良反应。`;
}
