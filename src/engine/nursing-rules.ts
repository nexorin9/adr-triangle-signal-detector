/**
 * 护理体征规则引擎 - 内置规则库 + 自定义关键词配置支持
 */

import type { NursingAssessment, NursingRule, RuleResult } from './types.js';

// ==================== 内置护理规则库 ====================

/** 内置护理体征规则（体温/血压/心率等） */
export const BUILTIN_VITAL_SIGN_RULES: NursingRule[] = [
  // ---------- 体温异常 ----------
  {
    id: 'nursing-temp-high',
    name: '体温过高',
    type: 'vital_sign',
    condition: { temperature: { operator: '>', value: 38.5 } },
    weight: 2.0,
    description: '体温超过38.5℃，提示发热或感染',
  },
  {
    id: 'nursing-temp-critical',
    name: '高热',
    type: 'vital_sign',
    condition: { temperature: { operator: '>', value: 39.5 } },
    weight: 3.5,
    description: '体温超过39.5℃，高热需紧急处理',
  },
  {
    id: 'nursing-temp-low',
    name: '体温过低',
    type: 'vital_sign',
    condition: { temperature: { operator: '<', value: 36.0 } },
    weight: 2.0,
    description: '体温低于36.0℃，体温过低需关注',
  },

  // ---------- 血压异常 ----------
  {
    id: 'nursing-bp-drop',
    name: '血压下降',
    type: 'vital_sign',
    condition: { bloodPressureDrop: { percent: 20 } },
    weight: 2.5,
    description: '血压下降超过20%，可能提示过敏性休克或循环衰竭',
  },
  {
    id: 'nursing-bp-systolic-low',
    name: '低收缩压',
    type: 'vital_sign',
    condition: { bloodPressureSystolic: { operator: '<', value: 90 } },
    weight: 2.0,
    description: '收缩压低于90mmHg，低血压状态',
  },
  {
    id: 'nursing-bp-systolic-critical',
    name: '危重低血压',
    type: 'vital_sign',
    condition: { bloodPressureSystolic: { operator: '<', value: 80 } },
    weight: 4.0,
    description: '收缩压低于80mmHg，危重低血压休克风险',
  },
  {
    id: 'nursing-bp-diastolic-high',
    name: '舒张压过高',
    type: 'vital_sign',
    condition: { bloodPressureDiastolic: { operator: '>', value: 100 } },
    weight: 1.5,
    description: '舒张压高于100mmHg，高血压状态',
  },

  // ---------- 心率异常 ----------
  {
    id: 'nursing-hr-tachycardia',
    name: '心动过速',
    type: 'vital_sign',
    condition: { heartRate: { operator: '>', value: 100 } },
    weight: 1.5,
    description: '心率超过100次/分，心动过速',
  },
  {
    id: 'nursing-hr-critical',
    name: '危重心动过速',
    type: 'vital_sign',
    condition: { heartRate: { operator: '>', value: 130 } },
    weight: 3.0,
    description: '心率超过130次/分，危重心动过速',
  },
  {
    id: 'nursing-hr-bradycardia',
    name: '心动过缓',
    type: 'vital_sign',
    condition: { heartRate: { operator: '<', value: 60 } },
    weight: 1.5,
    description: '心率低于60次/分，心动过缓',
  },
  {
    id: 'nursing-hr-critical-bradycardia',
    name: '危重心动过缓',
    type: 'vital_sign',
    condition: { heartRate: { operator: '<', value: 50 } },
    weight: 3.0,
    description: '心率低于50次/分，危重心动过缓',
  },

  // ---------- 呼吸频率异常 ----------
  {
    id: 'nursing-rr-tachypnea',
    name: '呼吸急促',
    type: 'vital_sign',
    condition: { respiratoryRate: { operator: '>', value: 24 } },
    weight: 2.0,
    description: '呼吸频率超过24次/分，呼吸急促',
  },
  {
    id: 'nursing-rr-critical',
    name: '危重呼吸急促',
    type: 'vital_sign',
    condition: { respiratoryRate: { operator: '>', value: 30 } },
    weight: 3.5,
    description: '呼吸频率超过30次/分，危重呼吸窘迫',
  },
  {
    id: 'nursing-rr-bradyapnea',
    name: '呼吸过缓',
    type: 'vital_sign',
    condition: { respiratoryRate: { operator: '<', value: 12 } },
    weight: 2.5,
    description: '呼吸频率低于12次/分，呼吸过缓',
  },
];

/** 内置症状关键词规则 */
export const BUILTIN_SYMPTOM_RULES: NursingRule[] = [
  // ---------- 过敏/免疫相关症状 ----------
  {
    id: 'nursing-symptom-chills',
    name: '寒战',
    type: 'symptom',
    condition: { keywords: ['寒战', '寒颤', '发抖', '颤抖', '怕冷'] },
    weight: 2.5,
    description: '出现寒战症状，警惕发热反应或过敏前兆',
  },
  {
    id: 'nursing-symptom-fever',
    name: '发热症状',
    type: 'symptom',
    condition: { keywords: ['发热', '发烧', '高热', '体温升高', '自觉发热'] },
    weight: 2.0,
    description: '出现发热症状',
  },
  {
    id: 'nursing-symptom-rash',
    name: '皮疹',
    type: 'symptom',
    condition: { keywords: ['皮疹', '出疹', '斑疹', '丘疹', '红疹', '麻疹'] },
    weight: 3.0,
    description: '出现皮疹，警惕药物过敏反应',
  },
  {
    id: 'nursing-symptom-pruritus',
    name: '瘙痒',
    type: 'symptom',
    condition: { keywords: ['瘙痒', '痒', '发痒', '皮肤痒', '全身痒'] },
    weight: 2.0,
    description: '出现皮肤瘙痒，过敏反应表现',
  },
  {
    id: 'nursing-symptom-urticaria',
    name: '荨麻疹',
    type: 'symptom',
    condition: { keywords: ['荨麻疹', '风团', '风疹', '块状皮疹'] },
    weight: 3.5,
    description: '出现荨麻疹，典型过敏反应',
  },
  {
    id: 'nursing-symptom-edema',
    name: '水肿',
    type: 'symptom',
    condition: { keywords: ['水肿', '浮肿', '肿胀', '眼睑水肿', '下肢水肿', '全身浮肿'] },
    weight: 2.5,
    description: '出现水肿表现，可能与药物相关',
  },

  // ---------- 消化道症状 ----------
  {
    id: 'nursing-symptom-nausea',
    name: '恶心呕吐',
    type: 'symptom',
    condition: { keywords: ['恶心', '呕吐', '呕血', '干呕', '胃部不适'] },
    weight: 1.5,
    description: '出现恶心呕吐，药物胃肠道反应',
  },
  {
    id: 'nursing-symptom-diarrhea',
    name: '腹泻',
    type: 'symptom',
    condition: { keywords: ['腹泻', '稀便', '水样便', '大便次数增多', '拉肚子'] },
    weight: 1.5,
    description: '出现腹泻症状，警惕抗菌药相关性腹泻',
  },
  {
    id: 'nursing-symptom-constipation',
    name: '便秘',
    type: 'symptom',
    condition: { keywords: ['便秘', '排便困难', '大便干结', '腹胀'] },
    weight: 1.0,
    description: '出现便秘，可能与药物副作用相关',
  },

  // ---------- 神经系统症状 ----------
  {
    id: 'nursing-symptom-dizziness',
    name: '头晕',
    type: 'symptom',
    condition: { keywords: ['头晕', '眩晕', '头昏', '站立不稳'] },
    weight: 1.5,
    description: '出现头晕症状，可能与药物相关',
  },
  {
    id: 'nursing-symptom-headache',
    name: '头痛',
    type: 'symptom',
    condition: { keywords: ['头痛', '头疼', '头胀', '头部不适'] },
    weight: 1.0,
    description: '出现头痛症状',
  },
  {
    id: 'nursing-symptom-paresthesia',
    name: '感觉异常',
    type: 'symptom',
    condition: { keywords: ['麻木', '刺痛', '感觉异常', '手脚麻木', '唇麻'] },
    weight: 2.0,
    description: '出现感觉异常，可能与神经毒性药物相关',
  },

  // ---------- 心血管症状 ----------
  {
    id: 'nursing-symptom-palpitations',
    name: '心悸',
    type: 'symptom',
    condition: { keywords: ['心悸', '心慌', '心跳快', '心跳不适', '心前区不适'] },
    weight: 2.0,
    description: '出现心悸症状，可能与心血管药物不良反应相关',
  },
  {
    id: 'nursing-symptom-chest-tightness',
    name: '胸闷',
    type: 'symptom',
    condition: { keywords: ['胸闷', '胸憋', '呼吸困难', '气促', '憋气'] },
    weight: 3.0,
    description: '出现胸闷症状，严重时警惕过敏性休克',
  },

  // ---------- 出血/凝血症状 ----------
  {
    id: 'nursing-symptom-bleeding',
    name: '出血',
    type: 'symptom',
    condition: { keywords: ['出血', '牙龈出血', '鼻出血', '皮下出血', '瘀斑', '血肿', '黑便'] },
    weight: 3.0,
    description: '出现出血症状，可能与抗凝药物相关',
  },

  // ---------- 全身症状 ----------
  {
    id: 'nursing-symptom-fatigue',
    name: '乏力',
    type: 'symptom',
    condition: { keywords: ['乏力', '疲劳', '疲倦', '精神差', '浑身无力'] },
    weight: 1.0,
    description: '出现乏力症状',
  },
  {
    id: 'nursing-symptom-anaphylaxis',
    name: '过敏性休克前兆',
    type: 'symptom',
    condition: { keywords: ['意识模糊', '面色苍白', '大汗淋漓', '口唇发绀', '四肢湿冷', '脉搏细弱'] },
    weight: 5.0,
    description: '过敏性休克前兆表现，需立即抢救',
  },
];

/** 内置皮肤表现规则 */
export const BUILTIN_SKIN_RULES: NursingRule[] = [
  {
    id: 'nursing-skin-rash',
    name: '皮疹',
    type: 'skin_finding',
    condition: { keywords: ['皮疹', '斑疹', '丘疹', '红斑', '红疹', '斑丘疹', '荨麻疹', '风团'] },
    weight: 3.0,
    description: '皮肤出现皮疹表现',
  },
  {
    id: 'nursing-skin-pruritus',
    name: '皮肤瘙痒',
    type: 'skin_finding',
    condition: { keywords: ['瘙痒', '痒感', '皮肤瘙痒', '全身瘙痒'] },
    weight: 2.0,
    description: '皮肤瘙痒表现',
  },
  {
    id: 'nursing-skin-edema',
    name: '皮肤水肿',
    type: 'skin_finding',
    condition: { keywords: ['水肿', '浮肿', '皮肤肿胀', '血管性水肿'] },
    weight: 2.5,
    description: '皮肤或黏膜水肿',
  },
  {
    id: 'nursing-skin-hyperemia',
    name: '皮肤充血',
    type: 'skin_finding',
    condition: { keywords: ['充血', '发红', '红肿', '潮红', '面部潮红'] },
    weight: 1.5,
    description: '皮肤充血发红表现',
  },
  {
    id: 'nursing-skin-petechiae',
    name: '瘀点/瘀斑',
    type: 'skin_finding',
    condition: { keywords: ['瘀点', '瘀斑', '皮下出血', '紫癜', '血点'] },
    weight: 3.0,
    description: '皮肤出现瘀点或瘀斑，警惕凝血功能障碍',
  },
  {
    id: 'nursing-skin-bullae',
    name: '水疱/大疱',
    type: 'skin_finding',
    condition: { keywords: ['水疱', '大疱', '疱疹', '皮肤破溃', '表皮坏死'] },
    weight: 4.5,
    description: '皮肤出现水疱或大疱，严重皮肤反应',
  },
  {
    id: 'nursing-skin-desquamation',
    name: '皮肤脱屑',
    type: 'skin_finding',
    condition: { keywords: ['脱屑', '皮肤脱落', '表皮剥脱', '皮肤糜烂'] },
    weight: 3.5,
    description: '皮肤出现脱屑表现，重症药疹可能',
  },
  {
    id: 'nursing-skin-allergy',
    name: '过敏性皮疹',
    type: 'skin_finding',
    condition: { keywords: ['过敏性皮疹', '药物疹', '药疹', '变态反应性皮损'] },
    weight: 3.5,
    description: '疑似过敏性药物皮疹',
  },
];

// ==================== 规则检查逻辑 ====================

/**
 * 检查体温规则
 */
function checkTemperatureRule(
  temp: number | undefined,
  rules: NursingRule[]
): { triggered: boolean; score: number; details: { rule: NursingRule; value: number }[] } {
  if (typeof temp !== 'number' || isNaN(temp)) {
    return { triggered: false, score: 0, details: [] };
  }

  const matchedRules: { rule: NursingRule; value: number }[] = [];

  for (const rule of rules) {
    if (rule.type !== 'vital_sign') continue;
    const cond = rule.condition as { temperature?: { operator: string; value: number } };
    if (!cond.temperature) continue;

    const { operator, value } = cond.temperature;
    let isViolation = false;

    switch (operator) {
      case '>':
        isViolation = temp > value;
        break;
      case '<':
        isViolation = temp < value;
        break;
      case '>=':
        isViolation = temp >= value;
        break;
      case '<=':
        isViolation = temp <= value;
        break;
    }

    if (isViolation) {
      matchedRules.push({ rule, value: temp });
    }
  }

  return {
    triggered: matchedRules.length > 0,
    score: matchedRules.reduce((sum, m) => sum + m.rule.weight, 0),
    details: matchedRules,
  };
}

/**
 * 检查血压规则
 */
function checkBloodPressureRules(
  systolic: number | undefined,
  diastolic: number | undefined,
  rules: NursingRule[],
  baselineSystolic?: number
): { triggered: boolean; score: number; details: { rule: NursingRule; value: number }[] } {
  const matchedRules: { rule: NursingRule; value: number }[] = [];

  for (const rule of rules) {
    if (rule.type !== 'vital_sign') continue;
    const cond = rule.condition as {
      bloodPressureSystolic?: { operator: string; value: number };
      bloodPressureDiastolic?: { operator: string; value: number };
      bloodPressureDrop?: { percent: number };
    };

    // 收缩压检查
    if (cond.bloodPressureSystolic && typeof systolic === 'number') {
      const { operator, value } = cond.bloodPressureSystolic;
      let isViolation = false;

      switch (operator) {
        case '>':
          isViolation = systolic > value;
          break;
        case '<':
          isViolation = systolic < value;
          break;
        case '>=':
          isViolation = systolic >= value;
          break;
        case '<=':
          isViolation = systolic <= value;
          break;
      }

      if (isViolation) {
        matchedRules.push({ rule, value: systolic });
      }
    }

    // 舒张压检查
    if (cond.bloodPressureDiastolic && typeof diastolic === 'number') {
      const { operator, value } = cond.bloodPressureDiastolic;
      let isViolation = false;

      switch (operator) {
        case '>':
          isViolation = diastolic > value;
          break;
        case '<':
          isViolation = diastolic < value;
          break;
        case '>=':
          isViolation = diastolic >= value;
          break;
        case '<=':
          isViolation = diastolic <= value;
          break;
      }

      if (isViolation) {
        matchedRules.push({ rule, value: diastolic });
      }
    }

    // 血压下降检查（需要基线血压）
    if (cond.bloodPressureDrop && typeof baselineSystolic === 'number' && typeof systolic === 'number') {
      const dropPercent = ((baselineSystolic - systolic) / baselineSystolic) * 100;
      if (dropPercent >= cond.bloodPressureDrop.percent) {
        matchedRules.push({ rule, value: dropPercent });
      }
    }
  }

  return {
    triggered: matchedRules.length > 0,
    score: matchedRules.reduce((sum, m) => sum + m.rule.weight, 0),
    details: matchedRules,
  };
}

/**
 * 检查心率规则
 */
function checkHeartRateRule(
  hr: number | undefined,
  rules: NursingRule[]
): { triggered: boolean; score: number; details: { rule: NursingRule; value: number }[] } {
  if (typeof hr !== 'number' || isNaN(hr)) {
    return { triggered: false, score: 0, details: [] };
  }

  const matchedRules: { rule: NursingRule; value: number }[] = [];

  for (const rule of rules) {
    if (rule.type !== 'vital_sign') continue;
    const cond = rule.condition as { heartRate?: { operator: string; value: number } };
    if (!cond.heartRate) continue;

    const { operator, value } = cond.heartRate;
    let isViolation = false;

    switch (operator) {
      case '>':
        isViolation = hr > value;
        break;
      case '<':
        isViolation = hr < value;
        break;
      case '>=':
        isViolation = hr >= value;
        break;
      case '<=':
        isViolation = hr <= value;
        break;
    }

    if (isViolation) {
      matchedRules.push({ rule, value: hr });
    }
  }

  return {
    triggered: matchedRules.length > 0,
    score: matchedRules.reduce((sum, m) => sum + m.rule.weight, 0),
    details: matchedRules,
  };
}

/**
 * 检查呼吸频率规则
 */
function checkRespiratoryRateRule(
  rr: number | undefined,
  rules: NursingRule[]
): { triggered: boolean; score: number; details: { rule: NursingRule; value: number }[] } {
  if (typeof rr !== 'number' || isNaN(rr)) {
    return { triggered: false, score: 0, details: [] };
  }

  const matchedRules: { rule: NursingRule; value: number }[] = [];

  for (const rule of rules) {
    if (rule.type !== 'vital_sign') continue;
    const cond = rule.condition as { respiratoryRate?: { operator: string; value: number } };
    if (!cond.respiratoryRate) continue;

    const { operator, value } = cond.respiratoryRate;
    let isViolation = false;

    switch (operator) {
      case '>':
        isViolation = rr > value;
        break;
      case '<':
        isViolation = rr < value;
        break;
      case '>=':
        isViolation = rr >= value;
        break;
      case '<=':
        isViolation = rr <= value;
        break;
    }

    if (isViolation) {
      matchedRules.push({ rule, value: rr });
    }
  }

  return {
    triggered: matchedRules.length > 0,
    score: matchedRules.reduce((sum, m) => sum + m.rule.weight, 0),
    details: matchedRules,
  };
}

/**
 * 检查关键词规则（症状、皮肤表现）
 */
function checkKeywordRules(
  textFields: string[],
  rules: NursingRule[]
): { triggered: boolean; score: number; details: { rule: NursingRule; matchedKeyword: string }[] } {
  const matchedRules: { rule: NursingRule; matchedKeyword: string }[] = [];

  for (const rule of rules) {
    if (rule.type !== 'symptom' && rule.type !== 'skin_finding') continue;
    const cond = rule.condition as { keywords: string[] };
    const keywords = cond.keywords ?? [];

    for (const keyword of keywords) {
      // 在所有文本字段中搜索关键词
      for (const field of textFields) {
        if (field.includes(keyword)) {
          matchedRules.push({ rule, matchedKeyword: keyword });
          break;
        }
      }
    }
  }

  return {
    triggered: matchedRules.length > 0,
    score: matchedRules.reduce((sum, m) => sum + m.rule.weight, 0),
    details: matchedRules,
  };
}

// ==================== 主检查函数 ====================

/**
 * 检查护理评估记录是否触发 ADR 相关规则
 */
export function checkNursingRule(
  record: NursingAssessment,
  customRules?: NursingRule[]
): RuleResult {
  // 合并内置规则和自定义规则
  const allRules: NursingRule[] = [
    ...BUILTIN_VITAL_SIGN_RULES,
    ...BUILTIN_SYMPTOM_RULES,
    ...BUILTIN_SKIN_RULES,
    ...(customRules ?? []),
  ];

  // 收集所有文本字段用于关键词匹配
  const textFields: string[] = [
    ...(record.symptoms ?? []),
    ...(record.skinFindings ?? []),
    ...(record.allergies ?? []),
    ...(record.notes ? [record.notes] : []),
  ];

  // 执行各项检查
  const tempResult = checkTemperatureRule(record.temperature, allRules);
  const hrResult = checkHeartRateRule(record.heartRate, allRules);
  const rrResult = checkRespiratoryRateRule(record.respiratoryRate, allRules);
  const symptomResult = checkKeywordRules(textFields, allRules.filter(r => r.type === 'symptom'));
  const skinResult = checkKeywordRules(textFields, allRules.filter(r => r.type === 'skin_finding'));

  // 血压需要基线血压，这里简化为直接使用当前血压值
  // 实际应用中应从历史记录获取基线
  const bpResult = checkBloodPressureRules(
    record.bloodPressureSystolic,
    record.bloodPressureDiastolic,
    allRules,
    undefined // 基线血压，如果需要可从外部传入
  );

  // 汇总所有触发的规则
  const allMatchedDetails: {
    category: string;
    ruleId: string;
    ruleName: string;
    weight: number;
    description: string;
    detail: string | number;
  }[] = [];

  for (const m of tempResult.details) {
    allMatchedDetails.push({
      category: 'vital_sign:temperature',
      ruleId: m.rule.id,
      ruleName: m.rule.name,
      weight: m.rule.weight,
      description: m.rule.description ?? '',
      detail: `${m.value}℃`,
    });
  }

  for (const m of hrResult.details) {
    allMatchedDetails.push({
      category: 'vital_sign:heartRate',
      ruleId: m.rule.id,
      ruleName: m.rule.name,
      weight: m.rule.weight,
      description: m.rule.description ?? '',
      detail: `${m.value}次/分`,
    });
  }

  for (const m of rrResult.details) {
    allMatchedDetails.push({
      category: 'vital_sign:respiratoryRate',
      ruleId: m.rule.id,
      ruleName: m.rule.name,
      weight: m.rule.weight,
      description: m.rule.description ?? '',
      detail: `${m.value}次/分`,
    });
  }

  for (const m of bpResult.details) {
    allMatchedDetails.push({
      category: 'vital_sign:bloodPressure',
      ruleId: m.rule.id,
      ruleName: m.rule.name,
      weight: m.rule.weight,
      description: m.rule.description ?? '',
      detail: `${m.value}`,
    });
  }

  for (const m of symptomResult.details) {
    allMatchedDetails.push({
      category: 'symptom',
      ruleId: m.rule.id,
      ruleName: m.rule.name,
      weight: m.rule.weight,
      description: m.rule.description ?? '',
      detail: `匹配关键词: "${m.matchedKeyword}"`,
    });
  }

  for (const m of skinResult.details) {
    allMatchedDetails.push({
      category: 'skin_finding',
      ruleId: m.rule.id,
      ruleName: m.rule.name,
      weight: m.rule.weight,
      description: m.rule.description ?? '',
      detail: `匹配关键词: "${m.matchedKeyword}"`,
    });
  }

  // 计算总分
  const totalScore =
    tempResult.score +
    hrResult.score +
    rrResult.score +
    bpResult.score +
    symptomResult.score +
    skinResult.score;

  // 判断是否触发（总分 >= 1 触发，或有任何高权重规则触发）
  const hasHighSeverity = allMatchedDetails.some(m => m.weight >= 3.5);
  const triggered = totalScore >= 1.0 || hasHighSeverity;

  // 构建原因描述
  let reason: string;
  if (allMatchedDetails.length === 0) {
    reason = `护理评估记录（患者${record.patientId}）未触发任何异常规则`;
  } else {
    const summary = allMatchedDetails
      .map(m => `${m.ruleName}(权重${m.weight})`)
      .join('、');
    reason = `护理评估记录（患者${record.patientId}）触发护理体征规则，总权重: ${totalScore.toFixed(1)}。触发规则: ${summary}`;
  }

  return {
    triggered,
    score: totalScore,
    reason,
    details: {
      matchedRules: allMatchedDetails,
      vitals: {
        temperature: record.temperature,
        heartRate: record.heartRate,
        respiratoryRate: record.respiratoryRate,
        bloodPressureSystolic: record.bloodPressureSystolic,
        bloodPressureDiastolic: record.bloodPressureDiastolic,
      },
      symptoms: record.symptoms,
      skinFindings: record.skinFindings,
      allergies: record.allergies,
    },
  };
}

// ==================== 辅助函数 ====================

/**
 * 创建完整的护理规则集
 */
export function createNursingRules(): NursingRule[] {
  return [
    ...BUILTIN_VITAL_SIGN_RULES,
    ...BUILTIN_SYMPTOM_RULES,
    ...BUILTIN_SKIN_RULES,
  ];
}

/**
 * 获取指定类型的护理规则
 */
export function getNursingRulesByType(
  type: 'vital_sign' | 'symptom' | 'skin_finding' | 'allergy'
): NursingRule[] {
  const allRules = createNursingRules();
  return allRules.filter(rule => rule.type === type);
}

/**
 * 从规则集合中查找匹配的规则
 */
export function findMatchingNursingRules(
  record: NursingAssessment
): NursingRule[] {
  const allRules = createNursingRules();
  const matchedRuleIds = new Set<string>();

  // 检查生命体征
  const tempResult = checkTemperatureRule(record.temperature, allRules);
  for (const m of tempResult.details) {
    matchedRuleIds.add(m.rule.id);
  }

  const hrResult = checkHeartRateRule(record.heartRate, allRules);
  for (const m of hrResult.details) {
    matchedRuleIds.add(m.rule.id);
  }

  const rrResult = checkRespiratoryRateRule(record.respiratoryRate, allRules);
  for (const m of rrResult.details) {
    matchedRuleIds.add(m.rule.id);
  }

  const bpResult = checkBloodPressureRules(
    record.bloodPressureSystolic,
    record.bloodPressureDiastolic,
    allRules,
    undefined
  );
  for (const m of bpResult.details) {
    matchedRuleIds.add(m.rule.id);
  }

  // 检查关键词
  const textFields: string[] = [
    ...(record.symptoms ?? []),
    ...(record.skinFindings ?? []),
    ...(record.allergies ?? []),
    ...(record.notes ? [record.notes] : []),
  ];

  const symptomResult = checkKeywordRules(textFields, allRules.filter(r => r.type === 'symptom'));
  for (const m of symptomResult.details) {
    matchedRuleIds.add(m.rule.id);
  }

  const skinResult = checkKeywordRules(textFields, allRules.filter(r => r.type === 'skin_finding'));
  for (const m of skinResult.details) {
    matchedRuleIds.add(m.rule.id);
  }

  return allRules.filter(rule => matchedRuleIds.has(rule.id));
}

/**
 * 加载自定义护理规则（从 JSON 配置）
 */
export function loadCustomNursingRules(config: {
  vitalSignRules?: Partial<NursingRule>[];
  symptomRules?: Partial<NursingRule>[];
  skinRules?: Partial<NursingRule>[];
}): NursingRule[] {
  const rules: NursingRule[] = [];

  const processRules = (configs: Partial<NursingRule>[], type: NursingRule['type']) => {
    for (const cfg of configs) {
      if (!cfg.id || !cfg.name || !cfg.condition || cfg.weight === undefined) {
        console.warn(`跳过无效的自定义规则配置: ${JSON.stringify(cfg)}`);
        continue;
      }
      rules.push({
        id: cfg.id,
        name: cfg.name,
        type,
        condition: cfg.condition,
        weight: cfg.weight,
        description: cfg.description,
      });
    }
  };

  if (config.vitalSignRules) {
    processRules(config.vitalSignRules, 'vital_sign');
  }
  if (config.symptomRules) {
    processRules(config.symptomRules, 'symptom');
  }
  if (config.skinRules) {
    processRules(config.skinRules, 'skin_finding');
  }

  return rules;
}
