/**
 * 药品可疑度规则引擎 - 单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  checkMedicationRule,
  createMedicationRule,
  getDrugCategoryWeights,
  getRouteWeights,
  getHighRiskDrugs,
} from '../src/engine/medication-rules.js';
import type { MedicationOrder, ADRSignalContext } from '../src/engine/types.js';

describe('药品可疑度规则引擎', () => {
  // 正常上下文（无关联检验/护理记录）
  const emptyContext: ADRSignalContext = {
    medications: [],
    labs: [],
    nursingRecords: [],
  };

  // 包含 ADR 相关检验异常的上下文
  const adrContext: ADRSignalContext = {
    medications: [],
    labs: [
      {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 135,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      },
      {
        patientId: 'P001',
        testName: 'AST',
        testValue: 112,
        unit: 'U/L',
        referenceRange: '13-35',
        referenceHigh: 35,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-07'),
      },
    ],
    nursingRecords: [
      {
        patientId: 'P001',
        assessmentTime: new Date('2026-04-06'),
        department: '呼吸内科',
        symptoms: ['皮肤瘙痒'],
        allergies: [],
        skinFindings: ['荨麻疹'],
      },
    ],
  };

  describe('checkMedicationRule - 基本触发测试', () => {
    it('顺铂（抗肿瘤药）+ 静脉给药 + ADR 上下文 → 应触发', () => {
      const order: MedicationOrder = {
        patientId: 'P002',
        medicationName: '顺铂',
        dosage: '40',
        unit: 'mg',
        route: '静脉滴注',
        frequency: 'qd',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, adrContext);
      expect(result.triggered).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(4);
    });

    it('阿莫西林克拉维酸钾（抗菌药）+ 静脉给药 + ADR 上下文 → 应触发', () => {
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '阿莫西林克拉维酸钾',
        dosage: '1.2',
        unit: 'g',
        route: '静脉滴注',
        frequency: 'bid',
        startTime: new Date('2026-04-05'),
      };
      const result = checkMedicationRule(order, adrContext);
      expect(result.triggered).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(4);
    });

    it('头孢曲松钠（抗菌药）+ 静脉给药 → 应触发', () => {
      const order: MedicationOrder = {
        patientId: 'P003',
        medicationName: '头孢曲松钠',
        dosage: '2',
        unit: 'g',
        route: '静脉滴注',
        frequency: 'qd',
        startTime: new Date('2026-04-10'),
      };
      const result = checkMedicationRule(order, adrContext);
      expect(result.triggered).toBe(true);
    });

    it('布洛芬（NSAID）+ 口服 → 可能触发（取决于上下文）', () => {
      const order: MedicationOrder = {
        patientId: 'P006',
        medicationName: '布洛芬缓释胶囊',
        dosage: '300',
        unit: 'mg',
        route: '口服',
        frequency: 'bid',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, emptyContext);
      // NSAID 权重 1.5 + 口服 0 + 空上下文 temporal=0 + dechallenge=0.5 + altExp=0.5
      // 总分约 2.5，不触发
      expect(result.score).toBeLessThan(4);
      expect(result.triggered).toBe(false);
    });

    it('奥美拉唑（ PPI）+ 口服 → 通常不触发（低风险）', () => {
      const order: MedicationOrder = {
        patientId: 'P004',
        medicationName: '奥美拉唑肠溶胶囊',
        dosage: '20',
        unit: 'mg',
        route: '口服',
        frequency: 'bid',
        startTime: new Date('2026-04-02'),
      };
      const result = checkMedicationRule(order, emptyContext);
      expect(result.triggered).toBe(false);
      expect(result.score).toBeLessThan(4);
    });

    it('中药注射剂 → 高权重应触发', () => {
      const order: MedicationOrder = {
        patientId: 'P007',
        medicationName: '清开灵注射液',
        dosage: '20',
        unit: 'ml',
        route: '静脉滴注',
        frequency: 'qd',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, adrContext);
      expect(result.triggered).toBe(true);
      // 中药注射剂权重 2.5 + 静脉 2 + temporal 2 + dechallenge 0.5 + altExp 0 = 7.0
      expect(result.score).toBeGreaterThanOrEqual(5);
    });
  });

  describe('checkMedicationRule - 口服 vs 静脉权重差异', () => {
    it('相同药品，静脉给药评分高于口服', () => {
      const orderIV: MedicationOrder = {
        patientId: 'P001',
        medicationName: '阿莫西林克拉维酸钾',
        route: '静脉滴注',
        startTime: new Date('2026-04-05'),
      };
      const orderOral: MedicationOrder = {
        patientId: 'P001',
        medicationName: '阿莫西林克拉维酸钾',
        route: '口服',
        startTime: new Date('2026-04-05'),
      };

      const resultIV = checkMedicationRule(orderIV, emptyContext);
      const resultOral = checkMedicationRule(orderOral, emptyContext);

      expect(resultIV.score).toBeGreaterThan(resultOral.score);
    });
  });

  describe('checkMedicationRule - ADR 上下文影响', () => {
    it('有 ADR 上下文的抗菌药评分更高', () => {
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '头孢曲松钠',
        route: '静脉滴注',
        startTime: new Date('2026-04-09'),
      };

      const resultWithContext = checkMedicationRule(order, adrContext);
      const resultWithoutContext = checkMedicationRule(order, emptyContext);

      expect(resultWithContext.score).toBeGreaterThan(resultWithoutContext.score);
    });
  });

  describe('checkMedicationRule - 未知药品处理', () => {
    it('未知药品名应不触发（除非有特殊 ADR 上下文）', () => {
      const order: MedicationOrder = {
        patientId: 'P999',
        medicationName: '某实验性新药XYZ',
        route: '口服',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, emptyContext);
      expect(result.triggered).toBe(false);
      expect(result.reason).toContain('未达触发阈值');
    });
  });

  describe('checkMedicationRule - details 字段验证', () => {
    it('返回结果应包含详细评分明细', () => {
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '顺铂',
        route: '静脉滴注',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, adrContext);
      expect(result.details).toBeDefined();
      expect(result.details).toHaveProperty('drugCategory');
      expect(result.details).toHaveProperty('route');
      expect(result.details).toHaveProperty('temporal');
      expect(result.details).toHaveProperty('dechallenge');
      expect(result.details).toHaveProperty('alternativeExplanation');
    });
  });

  describe('createMedicationRule', () => {
    it('应返回一个符合 MedicationRule 接口的规则对象', () => {
      const rule = createMedicationRule();
      expect(rule.id).toBe('medication-suspicion-rule-v1');
      expect(rule.name).toBeTruthy();
      expect(typeof rule.check).toBe('function');

      // 验证规则可执行
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '顺铂',
        route: '静脉滴注',
        startTime: new Date('2026-04-03'),
      };
      const result = rule.check(order, emptyContext);
      expect(result).toBeDefined();
      expect(typeof result.triggered === 'boolean').toBe(true);
    });
  });

  describe('getDrugCategoryWeights', () => {
    it('应返回药品分类权重映射', () => {
      const weights = getDrugCategoryWeights();
      expect(weights).toHaveProperty('antibiotic');
      expect(weights).toHaveProperty('antineoplastic');
      expect(weights).toHaveProperty('chineseMedicineInjection');
      expect(weights.antibiotic).toBeGreaterThan(0);
      expect(weights.antineoplastic).toBeGreaterThan(weights.antibiotic);
    });
  });

  describe('getRouteWeights', () => {
    it('应返回给药途径权重映射', () => {
      const weights = getRouteWeights();
      expect(weights).toHaveProperty('静脉滴注');
      expect(weights).toHaveProperty('口服');
      expect(weights['静脉滴注']).toBeGreaterThan(weights['口服']);
    });
  });

  describe('getHighRiskDrugs', () => {
    it('应返回高风险药品分类列表', () => {
      const drugs = getHighRiskDrugs();
      expect(drugs).toHaveProperty('antibiotic');
      expect(drugs).toHaveProperty('antineoplastic');
      expect(drugs).toHaveProperty('chineseMedicineInjection');
      expect(Array.isArray(drugs.antibiotic)).toBe(true);
      expect(drugs.antibiotic).toContain('头孢曲松钠');
      expect(drugs.antineoplastic).toContain('顺铂');
    });
  });

  describe('边界情况', () => {
    it('空药品名应不崩溃', () => {
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '',
        route: '口服',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, emptyContext);
      expect(result.triggered).toBe(false);
      expect(result.reason).toBeTruthy();
    });

    it('缺少 route 字段应不崩溃', () => {
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '顺铂',
        startTime: new Date('2026-04-03'),
      };
      const result = checkMedicationRule(order, emptyContext);
      expect(result).toBeDefined();
      expect(typeof result.score === 'number').toBe(true);
    });

    it('无效日期格式应不崩溃', () => {
      const order: MedicationOrder = {
        patientId: 'P001',
        medicationName: '顺铂',
        route: '静脉滴注',
        startTime: 'invalid-date' as unknown as Date,
      };
      const result = checkMedicationRule(order, emptyContext);
      expect(result).toBeDefined();
    });
  });
});
