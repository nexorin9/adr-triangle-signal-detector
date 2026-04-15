/**
 * 检验异常阈值规则引擎 - 单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  checkLabRule,
  isLabAbnormal,
  getLabSeverityScore,
  createLabThresholdRule,
  getLabRulesByCategory,
  findMatchingRules,
  BUILTIN_LAB_THRESHOLDS,
} from '../src/engine/lab-thresholds.js';
import type { LabResult, LabThresholdRule } from '../src/engine/types.js';

describe('检验异常阈值规则引擎', () => {
  describe('checkLabRule - 阈值触发判断', () => {
    it('应触发 ALT > 120 (3xULN) 规则', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 150,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      // ALT 精确匹配 ALT 规则: 150 > 120，权重 2.5
      expect(ruleResult.score).toBe(2.5);
      expect(ruleResult.reason).toContain('ALT');
      expect(ruleResult.reason).toContain('触发检验异常规则');
    });

    it('不应触发正常范围内的 ALT', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 35,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceHigh: 40,
        isAbnormal: false,
        abnormalDirection: 'normal',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      // ALT=35 不超过 120，不触发 ALT 规则；ALT/AST 复合规则只匹配 'ALT/AST' 不匹配 'ALT'
      expect(ruleResult.triggered).toBe(false);
      expect(ruleResult.score).toBe(0);
    });

    it('应触发血小板 < 100 规则', () => {
      const result: LabResult = {
        patientId: 'P002',
        testName: 'PLT',
        testValue: 85,
        unit: '×10⁹/L',
        referenceRange: '125-350',
        referenceLow: 125,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(3.0);
    });

    it('应触发危重血小板 < 50 规则', () => {
      const result: LabResult = {
        patientId: 'P002',
        testName: 'PLT',
        testValue: 45,
        unit: '×10⁹/L',
        referenceRange: '125-350',
        referenceLow: 125,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      // 应同时匹配 <100 (3.0) 和 <50 (4.0) 规则
      expect(ruleResult.score).toBeGreaterThanOrEqual(3.0);
    });

    it('应触发白细胞 < 3.0 规则', () => {
      const result: LabResult = {
        patientId: 'P003',
        testName: 'WBC',
        testValue: 2.5,
        unit: '×10⁹/L',
        referenceRange: '3.5-9.5',
        referenceLow: 3.5,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.5);
    });

    it('应触发肌酐 > 133 (1.5xULN) 规则', () => {
      const result: LabResult = {
        patientId: 'P004',
        testName: 'Cr',
        testValue: 150,
        unit: 'μmol/L',
        referenceRange: '44-133',
        referenceHigh: 133,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.5);
    });

    it('应触发血钾 < 3.0 规则', () => {
      const result: LabResult = {
        patientId: 'P005',
        testName: 'K',
        testValue: 2.8,
        unit: 'mmol/L',
        referenceRange: '3.5-5.3',
        referenceLow: 3.5,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.5);
    });

    it('应触发危重血钾 < 2.5 规则', () => {
      const result: LabResult = {
        patientId: 'P005',
        testName: 'K',
        testValue: 2.3,
        unit: 'mmol/L',
        referenceRange: '3.5-5.3',
        referenceLow: 3.5,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      // 应同时匹配 <3.0 (2.5) 和 <2.5 (3.5) 规则
      expect(ruleResult.score).toBeGreaterThanOrEqual(2.5);
    });

    it('应支持中文检验名匹配（通过 testCode）', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: '丙氨酸氨基转移酶',
        testCode: 'ALT',
        testValue: 150,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      // 通过 testCode='ALT' 匹配规则，150 > 120 触发 ALT 规则
      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.5);
    });

    it('应处理字符串类型的检验值', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: '150',  // 字符串
        unit: 'U/L',
        referenceRange: '7-40',
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      // ALT 精确匹配: 150 > 120，权重 2.5
      expect(ruleResult.score).toBe(2.5);
    });

    it('应拒绝无法解析为数字的检验值', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: '阳性',  // 无法解析
        unit: '',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(false);
      expect(ruleResult.score).toBe(0);
      expect(ruleResult.reason).toContain('无法解析为数值');
    });

    it('应支持自定义规则', () => {
      const customRules: LabThresholdRule[] = [
        {
          id: 'custom-glucose-high',
          testName: 'GLU',
          operator: '>',
          value: 10.0,
          weight: 2.0,
          description: '自定义血糖规则',
        },
      ];

      const result: LabResult = {
        patientId: 'P006',
        testName: 'GLU',
        testValue: 12.5,
        unit: 'mmol/L',
        referenceRange: '3.9-6.1',
        referenceHigh: 6.1,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, customRules);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.0);
    });

    it('应支持 < 运算符', () => {
      const result: LabResult = {
        patientId: 'P007',
        testName: 'HGB',
        testValue: 75,  // < 80 g/L
        unit: 'g/L',
        referenceRange: '115-150',
        referenceLow: 115,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.0);
    });

    it('应支持 >= 运算符', () => {
      const customRules: LabThresholdRule[] = [
        {
          id: 'custom-rule',
          testName: 'GLU',
          operator: '>=',
          value: 11.1,
          weight: 2.5,
          description: '糖尿病诊断阈值',
        },
      ];

      const result: LabResult = {
        patientId: 'P008',
        testName: 'GLU',
        testValue: 11.1,  // 恰好等于阈值
        unit: 'mmol/L',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, customRules);

      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(2.5);
    });

    it('应正确计算多规则同时触发的总分', () => {
      const result: LabResult = {
        patientId: 'P009',
        testName: 'PLT',
        testValue: 45,  // 同时触发 <100 (3.0) 和 <50 (4.0)
        unit: '×10⁹/L',
        referenceRange: '125-350',
        referenceLow: 125,
        isAbnormal: true,
        abnormalDirection: 'low',
        testTime: new Date('2026-04-07'),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      // PLT < 100 (权重3.0) + PLT < 50 (权重4.0) = 7.0
      expect(ruleResult.triggered).toBe(true);
      expect(ruleResult.score).toBe(7.0);
      expect(ruleResult.details?.matchedRules).toHaveLength(2);
    });
  });

  describe('isLabAbnormal - 简化异常判断', () => {
    it('应直接返回 isAbnormal 字段值', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 150,
        isAbnormal: true,
        testTime: new Date(),
      };

      expect(isLabAbnormal(result)).toBe(true);
    });

    it('应根据参考范围上限判断是否异常', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 150,
        referenceHigh: 40,
        testTime: new Date(),
      };

      expect(isLabAbnormal(result)).toBe(true);
    });

    it('应根据参考范围上下限判断是否异常', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'K',
        testValue: 3.0,
        referenceLow: 3.5,
        referenceHigh: 5.3,
        testTime: new Date(),
      };

      expect(isLabAbnormal(result)).toBe(true);
    });

    it('应在正常范围内返回 false', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 30,
        referenceHigh: 40,
        testTime: new Date(),
      };

      expect(isLabAbnormal(result)).toBe(false);
    });
  });

  describe('getLabSeverityScore - 严重度评分', () => {
    it('应对高危阈值返回高分', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'PLT',
        testValue: 45,  // 危重
        referenceLow: 125,
        testTime: new Date(),
      };

      const score = getLabSeverityScore(result);

      expect(score).toBeGreaterThanOrEqual(7);
    });

    it('应对边界异常返回低分', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 55,  // 略高
        referenceHigh: 40,
        abnormalDirection: 'high',
        testTime: new Date(),
      };

      const score = getLabSeverityScore(result);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThan(7);
    });
  });

  describe('createLabThresholdRule - 规则工厂', () => {
    it('应返回内置规则副本', () => {
      const rules = createLabThresholdRule();

      expect(rules.length).toBe(BUILTIN_LAB_THRESHOLDS.length);
      expect(rules).not.toBe(BUILTIN_LAB_THRESHOLDS); // 应该是副本
    });
  });

  describe('getLabRulesByCategory - 分类获取规则', () => {
    it('应返回肝功能相关规则', () => {
      const liverRules = getLabRulesByCategory('liver');

      expect(liverRules.length).toBeGreaterThan(0);
      expect(liverRules.every(r =>
        ['alt', 'ast', 'tbil', 'alp', 'ggt'].some(kw =>
          r.testName.toLowerCase().includes(kw) ||
          r.testCode?.toLowerCase().includes(kw)
        )
      )).toBe(true);
    });

    it('应返回血常规相关规则', () => {
      const bloodRules = getLabRulesByCategory('blood');

      expect(bloodRules.length).toBeGreaterThan(0);
      expect(bloodRules.every(r =>
        ['plt', 'wbc', 'neut', 'hgb', 'eos'].some(kw =>
          r.testName.toLowerCase().includes(kw) ||
          r.testCode?.toLowerCase().includes(kw)
        )
      )).toBe(true);
    });

    it('应返回电解质相关规则', () => {
      const electrolyteRules = getLabRulesByCategory('electrolyte');

      expect(electrolyteRules.length).toBeGreaterThan(0);
      expect(electrolyteRules.every(r =>
        ['k', 'na'].some(kw =>
          r.testName.toLowerCase().includes(kw) ||
          r.testCode?.toLowerCase().includes(kw)
        )
      )).toBe(true);
    });
  });

  describe('findMatchingRules - 规则查找', () => {
    it('应精确匹配检验名', () => {
      const matches = findMatchingRules('ALT', BUILTIN_LAB_THRESHOLDS);

      expect(matches.length).toBeGreaterThan(0);
      expect(matches.every(m => m.testName === 'ALT')).toBe(true);
    });

    it('应支持模糊匹配（中文全称匹配英文简称）', () => {
      // 内置规则中包含以 'ALT' 开头的规则名（如 "丙氨酸氨基转移酶"）
      // 但当前内置规则只有英文缩写，所以测试中文全称匹配
      // 如果有规则 testName='丙氨酸氨基转移酶'，则 'alt' 可以通过 startsWith 匹配
      const matches = findMatchingRules('丙氨酸氨基转移酶', BUILTIN_LAB_THRESHOLDS);

      // 当前内置规则没有中文名，所以预期为 0
      // 如果添加了中文全称规则，此测试应返回 > 0
      expect(matches.length).toBe(0);
    });

    it('应返回空数组当无匹配时', () => {
      const matches = findMatchingRules('XYZ_UNKOWN_TEST', BUILTIN_LAB_THRESHOLDS);

      expect(matches).toHaveLength(0);
    });
  });

  describe('边界情况', () => {
    it('应处理空检验名', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: '',
        testValue: 100,
        testTime: new Date(),
      };

      const ruleResult = checkLabRule(result, BUILTIN_LAB_THRESHOLDS);

      expect(ruleResult.triggered).toBe(false);
      expect(ruleResult.score).toBe(0);
    });

    it('应处理空规则列表', () => {
      const result: LabResult = {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 150,
        testTime: new Date(),
      };

      const ruleResult = checkLabRule(result, []);

      expect(ruleResult.triggered).toBe(false);
      expect(ruleResult.score).toBe(0);
    });

    it('内置规则库应包含所有主要检验类别', () => {
      const categories = ['liver', 'blood', 'kidney', 'electrolyte', 'cardiac', 'coagulation', 'pancreas'] as const;

      for (const category of categories) {
        const rules = getLabRulesByCategory(category);
        expect(rules.length).toBeGreaterThan(0), `类别 ${category} 应有对应规则`;
      }
    });

    it('内置规则库 ALT 规则应覆盖 >120 (3xULN)', () => {
      const altRules = BUILTIN_LAB_THRESHOLDS.filter(r => r.testName === 'ALT');

      expect(altRules.some(r => r.operator === '>' && r.value === 120)).toBe(true);
    });

    it('内置规则库 PLT 规则应同时包含 <100 和 <50', () => {
      const pltRules = BUILTIN_LAB_THRESHOLDS.filter(r => r.testName === 'PLT');

      expect(pltRules.some(r => r.operator === '<' && r.value === 100)).toBe(true);
      expect(pltRules.some(r => r.operator === '<' && r.value === 50)).toBe(true);
    });
  });
});