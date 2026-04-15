/**
 * 护理体征规则引擎 - 单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  checkNursingRule,
  createNursingRules,
  getNursingRulesByType,
  findMatchingNursingRules,
  loadCustomNursingRules,
  BUILTIN_VITAL_SIGN_RULES,
  BUILTIN_SYMPTOM_RULES,
  BUILTIN_SKIN_RULES,
} from '../src/engine/nursing-rules.js';
import type { NursingAssessment } from '../src/engine/types.js';

describe('护理体征规则引擎', () => {
  describe('内置规则库', () => {
    it('应包含生命体征规则', () => {
      expect(BUILTIN_VITAL_SIGN_RULES.length).toBeGreaterThan(0);
      expect(BUILTIN_VITAL_SIGN_RULES.some(r => r.id === 'nursing-temp-high')).toBe(true);
      expect(BUILTIN_VITAL_SIGN_RULES.some(r => r.id === 'nursing-bp-drop')).toBe(true);
    });

    it('应包含症状关键词规则', () => {
      expect(BUILTIN_SYMPTOM_RULES.length).toBeGreaterThan(0);
      expect(BUILTIN_SYMPTOM_RULES.some(r => r.id === 'nursing-symptom-chills')).toBe(true);
      expect(BUILTIN_SYMPTOM_RULES.some(r => r.id === 'nursing-symptom-rash')).toBe(true);
    });

    it('应包含皮肤表现规则', () => {
      expect(BUILTIN_SKIN_RULES.length).toBeGreaterThan(0);
      expect(BUILTIN_SKIN_RULES.some(r => r.id === 'nursing-skin-rash')).toBe(true);
      expect(BUILTIN_SKIN_RULES.some(r => r.id === 'nursing-skin-allergy')).toBe(true);
    });
  });

  describe('checkNursingRule - 体温检查', () => {
    it('体温38.5℃以上应触发规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        patientName: '张三',
        assessmentTime: new Date(),
        temperature: 38.8,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      expect(result.score).toBeGreaterThan(0);
      expect(result.details).toBeDefined();
    });

    it('体温39.5℃以上应触发高权重规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        temperature: 40.0,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      // 39.5℃以上触发 nursing-temp-critical (weight: 3.5)
      const tempRules = (result.details?.matchedRules as Array<{category: string; ruleId: string}>)?.filter(
        r => r.category === 'vital_sign:temperature'
      );
      expect(tempRules?.some(r => r.ruleId === 'nursing-temp-critical')).toBe(true);
    });

    it('体温正常不应触发规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        temperature: 36.8,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      // 体温正常不会触发任何规则
      const tempRules = (result.details?.matchedRules as Array<{category: string}>)?.filter(
        r => r.category === 'vital_sign:temperature'
      );
      expect(tempRules?.length ?? 0).toBe(0);
    });
  });

  describe('checkNursingRule - 心率检查', () => {
    it('心率>100次/分应触发心动过速规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        heartRate: 110,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const hrRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-hr-tachycardia'
      );
      expect(hrRules?.length).toBeGreaterThan(0);
    });

    it('心率>130次/分应触发危重心动过速规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        heartRate: 140,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const hrRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-hr-critical'
      );
      expect(hrRules?.length).toBeGreaterThan(0);
    });

    it('心率<60次/分应触发心动过缓规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        heartRate: 55,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const hrRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-hr-bradycardia'
      );
      expect(hrRules?.length).toBeGreaterThan(0);
    });
  });

  describe('checkNursingRule - 呼吸频率检查', () => {
    it('呼吸频率>30次/分应触发危重规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        respiratoryRate: 35,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const rrRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-rr-critical'
      );
      expect(rrRules?.length).toBeGreaterThan(0);
    });

    it('呼吸频率<12次/分应触发呼吸过缓规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        respiratoryRate: 10,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
    });
  });

  describe('checkNursingRule - 血压检查', () => {
    it('收缩压<90mmHg应触发低血压规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        bloodPressureSystolic: 85,
        bloodPressureDiastolic: 60,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const bpRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-bp-systolic-low'
      );
      expect(bpRules?.length).toBeGreaterThan(0);
    });

    it('收缩压<80mmHg应触发危重低血压规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        bloodPressureSystolic: 75,
        bloodPressureDiastolic: 50,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const bpRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-bp-systolic-critical'
      );
      expect(bpRules?.length).toBeGreaterThan(0);
    });
  });

  describe('checkNursingRule - 症状关键词检查', () => {
    it('症状包含"寒战"应触发寒战规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: ['寒战', '发热'],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const symptomRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-symptom-chills'
      );
      expect(symptomRules?.length).toBeGreaterThan(0);
    });

    it('症状包含"皮疹"应触发皮疹规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: ['全身皮疹', '瘙痒'],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const symptomRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-symptom-rash'
      );
      expect(symptomRules?.length).toBeGreaterThan(0);
    });

    it('症状包含"胸闷"和"呼吸困难"应触发高权重胸闷规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: ['胸闷', '呼吸困难'],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const symptomRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-symptom-chest-tightness'
      );
      expect(symptomRules?.length).toBeGreaterThan(0);
    });

    it('症状包含过敏性休克前兆应触发最高权重规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: ['面色苍白', '大汗淋漓', '四肢湿冷'],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const anaphylaxisRules = (result.details?.matchedRules as Array<{ruleId: string; weight: number}>)?.filter(
        r => r.ruleId === 'nursing-symptom-anaphylaxis'
      );
      expect(anaphylaxisRules?.length).toBeGreaterThan(0);
      expect(anaphylaxisRules?.[0]?.weight).toBe(5.0);
    });
  });

  describe('checkNursingRule - 皮肤表现检查', () => {
    it('皮肤表现包含"荨麻疹"应触发皮肤规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: [],
        skinFindings: ['荨麻疹', '风团'],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const skinRules = (result.details?.matchedRules as Array<{ruleId: string}>)?.filter(
        r => r.ruleId === 'nursing-skin-rash' || r.ruleId === 'nursing-skin-allergy'
      );
      expect(skinRules?.length).toBeGreaterThan(0);
    });

    it('皮肤表现包含"水疱"应触发严重皮肤规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: [],
        skinFindings: ['水疱', '皮肤破溃'],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      const skinRules = (result.details?.matchedRules as Array<{ruleId: string; weight: number}>)?.filter(
        r => r.ruleId === 'nursing-skin-bullae'
      );
      expect(skinRules?.length).toBeGreaterThan(0);
      expect(skinRules?.[0]?.weight).toBe(4.5);
    });
  });

  describe('checkNursingRule - 综合评估', () => {
    it('多项异常应累计加分', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        temperature: 39.0, // 触发 nursing-temp-high (2.0)
        heartRate: 115,   // 触发 nursing-hr-tachycardia (1.5)
        symptoms: ['寒战'], // 触发 nursing-symptom-chills (2.5)
        skinFindings: ['皮疹'],
      };

      const result = checkNursingRule(record);
      expect(result.triggered).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(4.0); // 至少 2.0 + 1.5 + 2.5 = 6.0
    });

    it('正常记录不应触发规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        temperature: 36.5,
        heartRate: 72,
        respiratoryRate: 18,
        bloodPressureSystolic: 120,
        bloodPressureDiastolic: 80,
        symptoms: [],
        skinFindings: [],
      };

      const result = checkNursingRule(record);
      // 正常值不会触发内置规则
      expect(result.triggered).toBe(false);
      expect(result.score).toBe(0);
    });
  });

  describe('createNursingRules', () => {
    it('应返回所有内置规则的合并集合', () => {
      const rules = createNursingRules();
      expect(rules.length).toBe(
        BUILTIN_VITAL_SIGN_RULES.length +
        BUILTIN_SYMPTOM_RULES.length +
        BUILTIN_SKIN_RULES.length
      );
    });
  });

  describe('getNursingRulesByType', () => {
    it('应返回指定类型的规则', () => {
      const vitalRules = getNursingRulesByType('vital_sign');
      expect(vitalRules.length).toBe(BUILTIN_VITAL_SIGN_RULES.length);

      const symptomRules = getNursingRulesByType('symptom');
      expect(symptomRules.length).toBe(BUILTIN_SYMPTOM_RULES.length);

      const skinRules = getNursingRulesByType('skin_finding');
      expect(skinRules.length).toBe(BUILTIN_SKIN_RULES.length);
    });
  });

  describe('findMatchingNursingRules', () => {
    it('应返回与记录匹配的所有规则', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        temperature: 39.0,
        symptoms: ['寒战'],
        skinFindings: [],
      };

      const matchedRules = findMatchingNursingRules(record);
      expect(matchedRules.length).toBeGreaterThan(0);
      expect(matchedRules.some(r => r.id === 'nursing-temp-high')).toBe(true);
      expect(matchedRules.some(r => r.id === 'nursing-symptom-chills')).toBe(true);
    });
  });

  describe('loadCustomNursingRules', () => {
    it('应加载自定义症状规则', () => {
      const customRules = loadCustomNursingRules({
        symptomRules: [
          {
            id: 'custom-drowsiness',
            name: '嗜睡',
            type: 'symptom',
            condition: { keywords: ['嗜睡', '昏睡', '意识模糊'] },
            weight: 2.0,
            description: '自定义嗜睡规则',
          },
        ],
      });

      expect(customRules.length).toBe(1);
      expect(customRules[0].id).toBe('custom-drowsiness');
      expect(customRules[0].weight).toBe(2.0);
    });

    it('自定义规则应与内置规则同时生效', () => {
      const record: NursingAssessment = {
        patientId: 'P001',
        assessmentTime: new Date(),
        symptoms: ['嗜睡', '寒战'], // 嗜睡=自定义，寒战=内置
        skinFindings: [],
      };

      const customRules = loadCustomNursingRules({
        symptomRules: [
          {
            id: 'custom-drowsiness',
            name: '嗜睡',
            type: 'symptom',
            condition: { keywords: ['嗜睡', '昏睡', '意识模糊'] },
            weight: 2.0,
          },
        ],
      });

      const result = checkNursingRule(record, customRules);
      expect(result.triggered).toBe(true);
      const matchedRules = result.details?.matchedRules as Array<{ruleId: string}>;
      expect(matchedRules?.some(r => r.ruleId === 'custom-drowsiness')).toBe(true);
      expect(matchedRules?.some(r => r.ruleId === 'nursing-symptom-chills')).toBe(true);
    });

    it('无效配置应跳过', () => {
      const customRules = loadCustomNursingRules({
        symptomRules: [
          { id: 'invalid', name: '测试' }, // 缺少必需字段
          {
            id: 'valid-rule',
            name: '有效规则',
            type: 'symptom',
            condition: { keywords: ['测试'] },
            weight: 1.0,
          },
        ],
      });

      expect(customRules.length).toBe(1);
      expect(customRules[0].id).toBe('valid-rule');
    });
  });
});
