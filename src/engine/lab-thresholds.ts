/**
 * 检验异常阈值规则引擎 - 内置规则库 + 自定义配置支持
 */

import type { LabResult, LabThresholdRule, RuleResult } from './types.js';

// ==================== 内置检验阈值规则库 ====================

/** 内置检验阈值规则（基于临床常用标准） */
export const BUILTIN_LAB_THRESHOLDS: LabThresholdRule[] = [
  // ---------- 肝功能 ----------
  {
    id: 'lab-alt-high',
    testName: 'ALT',
    testCode: 'ALT',
    operator: '>',
    value: 120,           // > 3×ULN (ULN≈40)
    weight: 2.5,
    description: 'ALT超过3倍正常上限（>120 U/L），提示药物性肝损伤',
  },
  {
    id: 'lab-ast-high',
    testName: 'AST',
    testCode: 'AST',
    operator: '>',
    value: 105,           // > 3×ULN (ULN≈35)
    weight: 2.5,
    description: 'AST超过3倍正常上限（>105 U/L），提示药物性肝损伤',
  },
  {
    id: 'lab-alt-ast-high',
    testName: 'ALT/AST',
    testCode: 'ALT/AST',
    operator: '>',
    value: 0.5,           // ALT/AST > 0.5 提示药物性肝损伤
    weight: 1.5,
    description: 'ALT/AST比值>0.5，提示药物性肝损伤可能',
  },
  {
    id: 'lab-tbil-high',
    testName: 'TBIL',
    testCode: 'TBIL',
    operator: '>',
    value: 40,            // > 2×ULN (ULN≈20)
    weight: 2.0,
    description: '总胆红素超过2倍正常上限，提示胆汁淤积或肝细胞损伤',
  },
  {
    id: 'lab-alp-high',
    testName: 'ALP',
    testCode: 'ALP',
    operator: '>',
    value: 300,           // > 3×ULN (ULN≈100)
    weight: 1.5,
    description: 'ALP超过3倍正常上限，提示胆汁淤积',
  },
  {
    id: 'lab-ggt-high',
    testName: 'GGT',
    testCode: 'GGT',
    operator: '>',
    value: 150,           // > 3×ULN (ULN≈50)
    weight: 1.5,
    description: 'GGT超过3倍正常上限，提示肝胆系统损伤',
  },

  // ---------- 血常规 ----------
  {
    id: 'lab-plt-low',
    testName: 'PLT',
    testCode: 'PLT',
    operator: '<',
    value: 100,           // < 100×10⁹/L
    weight: 3.0,
    description: '血小板<100×10⁹/L，提示骨髓抑制或免疫性血小板减少',
  },
  {
    id: 'lab-plt-crit',
    testName: 'PLT',
    testCode: 'PLT',
    operator: '<',
    value: 50,            // < 50×10⁹/L 危重
    weight: 4.0,
    description: '血小板<50×10⁹/L，危重出血风险',
  },
  {
    id: 'lab-wbc-low',
    testName: 'WBC',
    testCode: 'WBC',
    operator: '<',
    value: 3.0,           // < 3×10⁹/L
    weight: 2.5,
    description: '白细胞<3×10⁹/L，提示骨髓抑制或严重感染',
  },
  {
    id: 'lab-wbc-crit',
    testName: 'WBC',
    testCode: 'WBC',
    operator: '<',
    value: 2.0,           // < 2×10⁹/L 危重
    weight: 3.5,
    description: '白细胞<2×10⁹/L，粒细胞缺乏风险极高',
  },
  {
    id: 'lab-neut-low',
    testName: 'NEUT',
    testCode: 'NEUT',
    operator: '<',
    value: 1.5,           // < 1.5×10⁹/L
    weight: 2.5,
    description: '中性粒细胞<1.5×10⁹/L，粒细胞缺乏',
  },
  {
    id: 'lab-neut-crit',
    testName: 'NEUT',
    testCode: 'NEUT',
    operator: '<',
    value: 0.5,           // < 0.5×10⁹/L 危重
    weight: 3.5,
    description: '中性粒细胞<0.5×10⁹/L，危及生命的感染风险',
  },
  {
    id: 'lab-hgb-low',
    testName: 'HGB',
    testCode: 'HGB',
    operator: '<',
    value: 80,            // < 80 g/L 中度贫血
    weight: 2.0,
    description: '血红蛋白<80 g/L，提示溶血或骨髓抑制',
  },
  {
    id: 'lab-hgb-crit',
    testName: 'HGB',
    testCode: 'HGB',
    operator: '<',
    value: 60,            // < 60 g/L 重度贫血
    weight: 3.0,
    description: '血红蛋白<60 g/L，重度贫血需紧急处理',
  },
  {
    id: 'lab-eos-high',
    testName: 'EOS',
    testCode: 'EOS',
    operator: '>',
    value: 0.5,           // EOS% > 5% 或绝对值 > 0.5×10⁹/L
    weight: 1.5,
    description: '嗜酸性粒细胞升高，提示过敏反应或药物反应',
  },

  // ---------- 肾功能 ----------
  {
    id: 'lab-cr-high',
    testName: 'Cr',
    testCode: 'Cr',
    operator: '>',
    value: 133,           // > 1.5×ULN (ULN≈88)
    weight: 2.5,
    description: '肌酐超过1.5倍正常上限，提示药物性肾损伤',
  },
  {
    id: 'lab-cr-crit',
    testName: 'Cr',
    testCode: 'Cr',
    operator: '>',
    value: 177,           // > 2×ULN
    weight: 3.5,
    description: '肌酐超过2倍正常上限，急性肾损伤可能',
  },
  {
    id: 'lab-bun-high',
    testName: 'BUN',
    testCode: 'BUN',
    operator: '>',
    value: 20,            // > 2×ULN (ULN≈8)
    weight: 1.5,
    description: '尿素氮超过2倍正常上限，提示肾功能异常',
  },
  {
    id: 'lab-ua-high',
    testName: 'UA',
    testCode: 'UA',
    operator: '>',
    value: 480,           // > 2×ULN (ULN≈240)
    weight: 1.5,
    description: '尿酸超过2倍正常上限，代谢异常或肾损伤',
  },

  // ---------- 电解质 ----------
  {
    id: 'lab-k-low',
    testName: 'K',
    testCode: 'K',
    operator: '<',
    value: 3.0,           // < 3.0 mmol/L
    weight: 2.5,
    description: '血钾<3.0 mmol/L，低钾血症心律失常风险',
  },
  {
    id: 'lab-k-crit',
    testName: 'K',
    testCode: 'K',
    operator: '<',
    value: 2.5,           // < 2.5 mmol/L 危重
    weight: 3.5,
    description: '血钾<2.5 mmol/L，危重低钾危及心脏',
  },
  {
    id: 'lab-k-high',
    testName: 'K',
    testCode: 'K',
    operator: '>',
    value: 5.5,           // > 5.5 mmol/L
    weight: 2.5,
    description: '血钾>5.5 mmol/L，高钾血症心律失常风险',
  },
  {
    id: 'lab-na-low',
    testName: 'Na',
    testCode: 'Na',
    operator: '<',
    value: 130,           // < 130 mmol/L
    weight: 2.0,
    description: '血钠<130 mmol/L，低钠血症',
  },
  {
    id: 'lab-na-crit',
    testName: 'Na',
    testCode: 'Na',
    operator: '<',
    value: 120,           // < 120 mmol/L 危重
    weight: 3.0,
    description: '血钠<120 mmol/L，危重低钠脑水肿风险',
  },

  // ---------- 心肌酶谱 ----------
  {
    id: 'lab-ck-high',
    testName: 'CK',
    testCode: 'CK',
    operator: '>',
    value: 400,           // > 5×ULN (ULN≈80)
    weight: 2.5,
    description: '肌酸激酶超过5倍正常上限，提示肌肉损伤',
  },
  {
    id: 'lab-ckmb-high',
    testName: 'CKMB',
    testCode: 'CKMB',
    operator: '>',
    value: 50,            // > 5×ULN (ULN≈10)
    weight: 3.0,
    description: 'CKMB超过5倍正常上限，提示心肌损伤',
  },
  {
    id: 'lab-ldh-high',
    testName: 'LDH',
    testCode: 'LDH',
    operator: '>',
    value: 500,           // > 5×ULN (ULN≈100)
    weight: 1.5,
    description: 'LDH超过5倍正常上限，细胞损伤标志',
  },
  {
    id: 'lab-trop-high',
    testName: 'TropI',
    testCode: 'TropI',
    operator: '>',
    value: 0.04,          // > 0.04 ng/mL 阳性
    weight: 4.0,
    description: '肌钙蛋白I阳性，急性心肌损伤',
  },

  // ---------- 凝血功能 ----------
  {
    id: 'lab-pt-high',
    testName: 'PT',
    testCode: 'PT',
    operator: '>',
    value: 25,            // > 25秒（正常约11-13秒）
    weight: 2.5,
    description: '凝血酶原时间延长，凝血功能障碍',
  },
  {
    id: 'lab-aptt-high',
    testName: 'APTT',
    testCode: 'APTT',
    operator: '>',
    value: 60,            // > 60秒（正常约25-35秒）
    weight: 2.5,
    description: '活化部分凝血活酶时间延长',
  },
  {
    id: 'lab-fib-low',
    testName: 'FIB',
    testCode: 'FIB',
    operator: '<',
    value: 1.5,           // < 1.5 g/L
    weight: 2.0,
    description: '纤维蛋白原降低，弥散性血管内凝血可能',
  },

  // ---------- 胰酶 ----------
  {
    id: 'lab-amyl-high',
    testName: 'AMY',
    testCode: 'AMY',
    operator: '>',
    value: 300,           // > 3×ULN (ULN≈100)
    weight: 3.0,
    description: '淀粉酶超过3倍正常上限，急性胰腺炎可能',
  },
  {
    id: 'lab-lps-high',
    testName: 'LPS',
    testCode: 'LPS',
    operator: '>',
    value: 300,           // > 3×ULN (ULN≈100)
    weight: 3.0,
    description: '脂肪酶超过3倍正常上限，急性胰腺炎可能',
  },
];

// ==================== 阈值检查逻辑 ====================

/**
 * 检查单个检验结果是否触发阈值
 */
export function checkLabRule(
  result: LabResult,
  rules: LabThresholdRule[]
): RuleResult {
  const numericValue = typeof result.testValue === 'number'
    ? result.testValue
    : parseFloat(String(result.testValue));

  // 如果无法转为数字，返回未触发
  if (isNaN(numericValue)) {
    return {
      triggered: false,
      score: 0,
      reason: `${result.testName} 检验值 "${result.testValue}" 无法解析为数值`,
    };
  }

  // 查找匹配的规则
  const matchedRules: { rule: LabThresholdRule; score: number }[] = [];

  // 标准化检验名和检验码用于匹配
  const resultNameLower = result.testName.toLowerCase().trim();
  const resultCodeLower = (result.testCode ?? '').toLowerCase().trim();

  // 空检验名不匹配任何规则
  if (!resultNameLower) {
    return {
      triggered: false,
      score: 0,
      reason: `${result.testName} 检验名为空，未匹配任何规则`,
    };
  }

  for (const rule of rules) {
    const ruleNameLower = rule.testName.toLowerCase().trim();
    const ruleCodeLower = (rule.testCode ?? '').toLowerCase().trim();

    // 跳过空规则名
    if (!ruleNameLower && !ruleCodeLower) {
      continue;
    }

    // 精确匹配（大小写不敏感）
    // 比较：结果的名称/编码 vs 规则的名称/编码
    const testNameMatch =
      resultNameLower === ruleNameLower ||
      resultNameLower === ruleCodeLower ||
      (resultCodeLower.length > 0 && resultCodeLower === ruleNameLower) ||
      (resultCodeLower.length > 0 && resultCodeLower === ruleCodeLower);

    if (!testNameMatch) {
      continue;
    }

    // 应用阈值判断
    let isViolation = false;

    switch (rule.operator) {
      case '>':
        isViolation = numericValue > rule.value;
        break;
      case '<':
        isViolation = numericValue < rule.value;
        break;
      case '>=':
        isViolation = numericValue >= rule.value;
        break;
      case '<=':
        isViolation = numericValue <= rule.value;
        break;
      case 'range':
        // range: valueLow < x < valueHigh
        isViolation = numericValue > rule.value && numericValue < (rule.valueHigh ?? Infinity);
        break;
    }

    if (isViolation) {
      matchedRules.push({ rule, score: rule.weight });
    }
  }

  if (matchedRules.length === 0) {
    return {
      triggered: false,
      score: 0,
      reason: `${result.testName} 值为 ${numericValue}，未触发任何阈值规则`,
    };
  }

  // 计算加权总分
  const totalScore = matchedRules.reduce((sum, m) => sum + m.score, 0);
  const triggered = totalScore >= 1; // 任何规则触发即触发

  // 构建原因描述
  const ruleDescriptions = matchedRules
    .map(m => `${m.rule.testName} ${m.rule.operator} ${m.rule.value} (权重${m.score}): ${m.rule.description ?? ''}`)
    .join('; ');

  const reason = triggered
    ? `${result.testName} 值为 ${numericValue}，触发检验异常规则，总权重: ${totalScore.toFixed(1)}。规则详情: ${ruleDescriptions}`
    : `${result.testName} 值为 ${numericValue}，但总分未达触发阈值`;

  return {
    triggered,
    score: totalScore,
    reason,
    details: {
      matchedRules: matchedRules.map(m => ({
        id: m.rule.id,
        testName: m.rule.testName,
        operator: m.rule.operator,
        threshold: m.rule.value,
        actualValue: numericValue,
        weight: m.rule.weight,
        description: m.rule.description,
      })),
    },
  };
}

/**
 * 检查单个检验结果是否异常（简化版，仅判断方向）
 */
export function isLabAbnormal(result: LabResult): boolean {
  // 如果 isAbnormal 字段已设置，直接使用
  if (typeof result.isAbnormal === 'boolean') {
    return result.isAbnormal;
  }

  // 如果有参考范围上下限，根据实际值判断
  const numericValue = typeof result.testValue === 'number'
    ? result.testValue
    : parseFloat(String(result.testValue));

  if (isNaN(numericValue)) {
    return false;
  }

  const hasLowLimit = typeof result.referenceLow === 'number';
  const hasHighLimit = typeof result.referenceHigh === 'number';

  if (hasLowLimit && hasHighLimit) {
    const low = result.referenceLow as number;
    const high = result.referenceHigh as number;
    return numericValue < low || numericValue > high;
  }
  if (hasHighLimit) {
    return numericValue > (result.referenceHigh as number);
  }
  if (hasLowLimit) {
    return numericValue < (result.referenceLow as number);
  }

  // 如果有 abnormalDirection，使用它
  if (result.abnormalDirection && result.abnormalDirection !== 'normal') {
    return true;
  }

  return false;
}

/**
 * 获取检验异常严重度评分（0-10）
 */
export function getLabSeverityScore(result: LabResult): number {
  // 如果已有 labScore 记录，直接使用
  const numericValue = typeof result.testValue === 'number'
    ? result.testValue
    : parseFloat(String(result.testValue));

  if (isNaN(numericValue)) {
    return 0;
  }

  // 检查内置规则获取权重
  const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);
  if (ruleResult.triggered) {
    // 将权重映射到 1-10 分制
    // 权重 1-2 => 1-4分, 2-3 => 5-7分, 3+ => 8-10分
    const w = ruleResult.score;
    if (w >= 3) return Math.min(10, 6 + (w - 3) * 2);
    if (w >= 2) return Math.min(6, 3 + (w - 2) * 3);
    return Math.min(4, 1 + w * 2);
  }

  // 基于偏离参考范围的程度评估
  if (result.abnormalDirection === 'high' && result.referenceHigh) {
    const ratio = numericValue / result.referenceHigh;
    if (ratio > 3) return 7;
    if (ratio > 2) return 5;
    if (ratio > 1.5) return 3;
    return 1;
  }

  if (result.abnormalDirection === 'low' && result.referenceLow) {
    const ratio = result.referenceLow / numericValue; // 反比率（越低越严重）
    if (ratio > 3) return 7;
    if (ratio > 2) return 5;
    if (ratio > 1.5) return 3;
    return 1;
  }

  return 0;
}

// ==================== 预定义规则实例 ====================

/**
 * 创建完整的检验阈值规则
 */
export function createLabThresholdRule(): LabThresholdRule[] {
  return [...BUILTIN_LAB_THRESHOLDS];
}

/**
 * 获取特定类型的检验规则
 */
export function getLabRulesByCategory(
  category: 'liver' | 'blood' | 'kidney' | 'electrolyte' | 'cardiac' | 'coagulation' | 'pancreas'
): LabThresholdRule[] {
  const categoryMap: Record<string, string[]> = {
    liver: ['alt', 'ast', 'tbil', 'alp', 'ggt'],
    blood: ['plt', 'wbc', 'neut', 'hgb', 'eos'],
    kidney: ['cr', 'bun', 'ua'],
    electrolyte: ['k', 'na'],
    cardiac: ['ck', 'ckmb', 'ldh', 'trop'],
    coagulation: ['pt', 'aptt', 'fib'],
    pancreas: ['amyl', 'lps'],
  };

  const keywords = categoryMap[category] ?? [];
  return BUILTIN_LAB_THRESHOLDS.filter(rule =>
    keywords.some(kw =>
      rule.testName.toLowerCase().includes(kw) ||
      rule.testCode?.toLowerCase().includes(kw)
    )
  );
}

/**
 * 从规则集合中查找匹配的规则
 */
export function findMatchingRules(
  testName: string,
  rules: LabThresholdRule[]
): LabThresholdRule[] {
  const normalized = testName.toLowerCase().trim();

  // 空字符串不匹配任何规则
  if (!normalized) {
    return [];
  }

  return rules.filter(rule => {
    const ruleName = rule.testName.toLowerCase().trim();
    const ruleCode = (rule.testCode ?? '').toLowerCase().trim();

    // 精确匹配（大小写不敏感）
    return normalized === ruleName || normalized === ruleCode;
  });
}