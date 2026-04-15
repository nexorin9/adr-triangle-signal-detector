/**
 * 药品可疑度规则引擎 - ADR Naranjo 简化版 + 自定义权重规则
 */

import type { MedicationOrder, MedicationRule, RuleResult, ADRSignalContext } from './types.js';

// ==================== 内置药品分类权重 ====================

/** 高风险 ADR 药品分类 */
const HIGH_RISK_CATEGORIES: Record<string, string[]> = {
  // 抗菌药物（尤其是需要皮试的头孢菌素类等）
  antibiotic: [
    '阿莫西林克拉维酸钾', '阿莫西林', '克拉维酸钾', '头孢曲松钠', '头孢呋辛', '头孢哌酮',
    '头孢唑林', '头孢克洛', '阿奇霉素', '克拉霉素', '左氧氟沙星', '莫西沙星',
    '庆大霉素', '阿米卡星', '万古霉素', '利奈唑胺', '替考拉宁',
  ],
  // 中药注射剂（不良反应发生率较高）
  chineseMedicineInjection: [
    '清开灵注射液', '双黄连注射液', '鱼腥草注射液', '穿琥宁注射液', '炎琥宁注射液',
    '参麦注射液', '生脉注射液', '黄芪注射液', '丹参注射液', '红花注射液',
    '痰热清注射液', '热毒宁注射液', '喜炎平注射液',
  ],
  // 抗肿瘤药物（骨髓抑制等 ADR 高发）
  antineoplastic: [
    '顺铂', '卡铂', '奥沙利铂', '紫杉醇', '多西他赛', '吉西他滨', '培美曲塞',
    '氟尿嘧啶', '阿霉素', '表阿霉素', '吡柔比星', '环磷酰胺', '异环磷酰胺',
    '伊马替尼', '吉非替尼', '厄洛替尼', '贝伐单抗', '利妥昔单抗',
  ],
  // 质子泵抑制剂
  ppi: [
    '奥美拉唑', '兰索拉唑', '泮托拉唑', '雷贝拉唑', '艾司奥美拉唑',
  ],
  // 非甾体抗炎药（NSAIDs）
  nsaid: [
    '布洛芬', '对乙酰氨基酚', '双氯芬酸', '萘普生', '塞来昔布', '依托考昔',
    '吲哚美辛', '保泰松', '氟芬那酸',
  ],
  // 抗病毒药物
  antiviral: [
    '阿昔洛韦', '更昔洛韦', '泛昔洛韦', '伐昔洛韦', '利巴韦林', '干扰素',
    '拉米夫定', '恩替卡韦', '替比夫定', '替诺福韦', '达芦那韦',
  ],
  // 造影剂
  contrast: [
    '碘普罗胺', '碘海醇', '碘克沙醇', '碘佛醇', '泛影葡胺',
  ],
};

/** 药品分类权重表 */
const CATEGORY_WEIGHTS: Record<string, number> = {
  antibiotic: 2.0,              // 抗菌药：时间相关性+ADR已知性
  chineseMedicineInjection: 2.5,  // 中药注射剂：高风险
  antineoplastic: 3.0,          // 抗肿瘤药：ADR 明确
  ppi: 1.0,                     // PPI：相对安全
  nsaid: 1.5,                   // NSAIDs：胃肠道/肝肾风险
  antiviral: 1.5,                // 抗病毒药：肝毒性等
  contrast: 2.0,                 // 造影剂：过敏反应
};

/** 根据药品名获取分类 */
function getDrugCategory(medicationName: string): string | null {
  const name = medicationName.trim();

  // 精确匹配
  for (const [category, drugs] of Object.entries(HIGH_RISK_CATEGORIES)) {
    if (drugs.some(drug => name.includes(drug) || drug.includes(name))) {
      return category;
    }
  }

  // 模糊匹配关键词
  const keywordMap: Record<string, string> = {
    '头孢': 'antibiotic',
    '青霉素': 'antibiotic',
    '阿莫西林': 'antibiotic',
    '阿奇霉素': 'antibiotic',
    '克拉霉素': 'antibiotic',
    '左氧氟': 'antibiotic',
    '莫西沙星': 'antibiotic',
    '万古霉素': 'antibiotic',
    '利奈唑胺': 'antibiotic',
    '抗肿瘤': 'antineoplastic',
    '化疗': 'antineoplastic',
    '顺铂': 'antineoplastic',
    '卡铂': 'antineoplastic',
    '奥沙利铂': 'antineoplastic',
    '紫杉醇': 'antineoplastic',
    '中药注射': 'chineseMedicineInjection',
    '注射液': 'chineseMedicineInjection',
    '质子泵': 'ppi',
    '奥美拉唑': 'ppi',
    '兰索拉唑': 'ppi',
    '泮托拉唑': 'ppi',
    '布洛芬': 'nsaid',
    'NSAID': 'nsaid',
  };

  for (const [keyword, category] of Object.entries(keywordMap)) {
    if (name.includes(keyword)) {
      return category;
    }
  }

  return null;
}

// ==================== 给药途径权重 ====================

/** 给药途径权重 */
const ROUTE_WEIGHTS: Record<string, number> = {
  '静脉滴注': 2.0,   // 静脉给药直接入血，ADR 风险较高
  '静脉注射': 2.0,
  '注射': 1.5,       // 注射剂型
  '肌注': 1.5,
  '皮下注射': 1.5,
  '吸入': 1.5,       // 吸入剂直接作用于呼吸道
  '外用': 0.5,       // 外用风险较低
  '口服': 1.0,       // 口服常规
};

// ==================== Naranjo 简化评分逻辑 ====================

/**
 * 计算 Naranjo 简化评分
 * 简化版评分项（0/1/2 分制）
 */
function calculateNaranjoScore(order: MedicationOrder, context: ADRSignalContext): { score: number; details: Record<string, number> } {
  const details: Record<string, number> = {};
  let total = 0;

  // 1. 药品类型已知 ADR（权重 0-2）
  const category = getDrugCategory(order.medicationName);
  if (category) {
    const weight = CATEGORY_WEIGHTS[category] ?? 1.0;
    details['drugCategory'] = Math.min(2, weight);
    total += details['drugCategory'];
  } else {
    details['drugCategory'] = 0;
  }

  // 2. 给药途径（0-2）
  const routeWeight = ROUTE_WEIGHTS[order.route ?? ''] ?? 1.0;
  details['route'] = routeWeight >= 2 ? 2 : routeWeight >= 1.5 ? 1 : 0;
  total += details['route'];

  // 3. 时间相关性（需要结合检验/护理记录时间判断，这里简化）
  // 如果存在同期检验异常或护理记录，暗示时间相关
  const orderTime = new Date(order.startTime).getTime();
  const hasRelevantLab = context.labs.some(lab => {
    const labTime = new Date(lab.testTime).getTime();
    const diffHours = Math.abs(labTime - orderTime) / (1000 * 60 * 60);
    return lab.isAbnormal && diffHours <= 168; // 7天内
  });
  const hasRelevantNursing = context.nursingRecords.some(nursing => {
    const nursingTime = new Date(nursing.assessmentTime).getTime();
    const diffHours = Math.abs(nursingTime - orderTime) / (1000 * 60 * 60);
    return ((nursing.symptoms?.length ?? 0) > 0 || (nursing.skinFindings?.length ?? 0) > 0) && diffHours <= 168;
  });

  details['temporal'] = (hasRelevantLab || hasRelevantNursing) ? 2 : 0;
  total += details['temporal'];

  // 4. 去激发（停药后是否好转，难以从单次记录判断，这里给 0.5）
  details['dechallenge'] = 0.5;

  // 5. 其他解释（是否有其他可能原因，这里简化评估）
  // 如果检验异常涉及肝/肾/血常规，且药品为高风险类别，则其他解释可能性低
  if (category && hasRelevantLab) {
    const labAbnormalNames = context.labs
      .filter(l => l.isAbnormal)
      .map(l => l.testName.toLowerCase());
    const isTypicalADR = labAbnormalNames.some(name =>
      ['alt', 'ast', '谷丙', '谷草', '血小板', '白细胞', '肌酐', '尿素'].some(k => name.includes(k))
    );
    details['alternativeExplanation'] = isTypicalADR ? 0 : 1;
    total += details['alternativeExplanation'];
  } else {
    details['alternativeExplanation'] = 0.5;
    total += details['alternativeExplanation'];
  }

  return { score: total, details };
}

// ==================== 检查函数 ====================

/**
 * 检查处方是否触发 ADR 可疑度规则
 */
export function checkMedicationRule(
  order: MedicationOrder,
  context: ADRSignalContext
): RuleResult {
  const { score, details } = calculateNaranjoScore(order, context);

  // 阈值：分数 >= 4 为触发（简化 Naranjo 边界）
  const triggered = score >= 4;

  // 获取分类信息用于 reason 描述
  const category = getDrugCategory(order.medicationName);
  const categoryNames: Record<string, string> = {
    antibiotic: '抗菌药物',
    chineseMedicineInjection: '中药注射剂',
    antineoplastic: '抗肿瘤药物',
    ppi: '质子泵抑制剂',
    nsaid: '非甾体抗炎药',
    antiviral: '抗病毒药物',
    contrast: '造影剂',
  };

  const routeNames: Record<string, string> = {
    '静脉滴注': '静脉滴注',
    '静脉注射': '静脉注射',
    '肌注': '肌内注射',
    '皮下注射': '皮下注射',
    '吸入': '吸入给药',
    '口服': '口服',
    '外用': '外用',
  };

  const categoryName = category ? categoryNames[category] ?? category : '其他药品';
  const routeName = routeNames[order.route ?? ''] ?? order.route ?? '未知途径';

  const reason = triggered
    ? `${order.medicationName}（${categoryName}，${routeName}）触发药品可疑度规则，Naranjo简化评分: ${score.toFixed(1)}，评分明细: ${JSON.stringify(details)}`
    : `${order.medicationName} Naranjo简化评分: ${score.toFixed(1)}，未达触发阈值（>=4）`;

  return {
    triggered,
    score,
    reason,
    details,
  };
}

// ==================== 预定义规则实例 ====================

/**
 * 创建完整的药品可疑度规则
 */
export function createMedicationRule(): MedicationRule {
  return {
    id: 'medication-suspicion-rule-v1',
    name: '药品可疑度规则（Naranjo简化版）',
    description: '基于Naranjo评分简化版+药品分类权重+给药途径权重评估药品可疑度',
    check: checkMedicationRule,
  };
}

/**
 * 获取药品分类权重映射（供配置使用）
 */
export function getDrugCategoryWeights(): Record<string, number> {
  return { ...CATEGORY_WEIGHTS };
}

/**
 * 获取给药途径权重映射
 */
export function getRouteWeights(): Record<string, number> {
  return { ...ROUTE_WEIGHTS };
}

/**
 * 获取高风险药品列表
 */
export function getHighRiskDrugs(): Record<string, string[]> {
  return JSON.parse(JSON.stringify(HIGH_RISK_CATEGORIES));
}
