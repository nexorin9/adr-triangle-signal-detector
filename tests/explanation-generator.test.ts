/**
 * 说明生成器单元测试
 */

import { describe, it, expect } from 'vitest';
import type { ADRSignal } from '../src/engine/types.js';
import { SignalSeverity } from '../src/engine/types.js';
import {
  generateExplanation,
  generateExplanations,
  generateBriefExplanation,
} from '../src/engine/explanation-generator.js';

describe('说明生成器', () => {
  // 创建测试用 ADR 信号
  const createTestSignal = (overrides: Partial<ADRSignal> = {}): ADRSignal => ({
    id: 'test-signal-1',
    patientId: 'P001',
    patientName: '张三',
    medication: {
      patientId: 'P001',
      medicationName: '头孢呋辛钠',
      dosage: '1.5g',
      unit: 'g',
      route: '静脉滴注',
      startTime: new Date('2024-01-01T10:00:00'),
    },
    labAbnormality: {
      patientId: 'P001',
      testName: '谷丙转氨酶',
      testCode: 'ALT',
      testValue: 120,
      unit: 'U/L',
      referenceRange: '9-50',
      abnormalDirection: 'high',
      testTime: new Date('2024-01-03T14:00:00'),
    },
    nursingFinding: {
      patientId: 'P001',
      assessmentTime: new Date('2024-01-03T14:00:00'),
      temperature: 38.8,
      symptoms: ['发热', '皮疹', '瘙痒'],
      skinFindings: ['皮疹'],
    },
    medicationScore: 5.0,
    labScore: 3.0,
    nursingScore: 2.5,
    totalScore: 10.5,
    severity: SignalSeverity.HIGH,
    detectionTime: new Date('2024-01-03T14:00:00'),
    timeWindowStart: new Date('2024-01-01T10:00:00'),
    timeWindowEnd: new Date('2024-01-04T10:00:00'),
    department: '呼吸内科',
    status: 'detected',
    ...overrides,
  });

  describe('generateExplanation', () => {
    it('应生成包含所有关键信息的说明', () => {
      const signal = createTestSignal();
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('张三');
      expect(explanation).toContain('P001');
      expect(explanation).toContain('头孢呋辛钠');
      expect(explanation).toContain('谷丙转氨酶');
      expect(explanation).toContain('发热');
    });

    it('应正确推断肝功能损伤类型的 ADR', () => {
      const signal = createTestSignal({
        labAbnormality: {
          patientId: 'P001',
          testName: '谷丙转氨酶',
          testCode: 'ALT',
          testValue: 120,
          unit: 'U/L',
          abnormalDirection: 'high',
          testTime: new Date('2024-01-03T14:00:00'),
        },
      });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('肝功能损伤');
    });

    it('应正确推断血液系统损伤类型的 ADR', () => {
      const signal = createTestSignal({
        labAbnormality: {
          patientId: 'P001',
          testName: '血小板计数',
          testCode: 'PLT',
          testValue: 60,
          unit: '×10⁹/L',
          abnormalDirection: 'low',
          testTime: new Date('2024-01-03T14:00:00'),
        },
      });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('血液系统损伤');
    });

    it('应正确推断过敏反应的护理症状', () => {
      const signal = createTestSignal({
        nursingFinding: {
          patientId: 'P001',
          assessmentTime: new Date('2024-01-03T14:00:00'),
          symptoms: ['荨麻疹', '瘙痒', '水肿'],
        },
      });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('急性过敏反应');
      expect(explanation).toContain('荨麻疹');
    });

    it('应处理缺失的患者姓名', () => {
      const signal = createTestSignal({ patientName: undefined });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('P001');
    });

    it('应处理缺失的剂量信息', () => {
      const signal = createTestSignal({
        medication: {
          patientId: 'P001',
          medicationName: '阿莫西林',
          route: '口服',
          startTime: new Date('2024-01-01T10:00:00'),
        },
      });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('阿莫西林');
      expect(explanation).toContain('口服');
    });

    it('应正确反映不同严重度等级的建议', () => {
      const lowSignal = createTestSignal({
        severity: SignalSeverity.LOW,
        totalScore: 3.0,
        medicationScore: 1.5,
        labScore: 0.8,
        nursingScore: 0.7,
      });
      const lowExplanation = generateExplanation(lowSignal);
      expect(lowExplanation).toContain('继续观察');

      const criticalSignal = createTestSignal({
        severity: SignalSeverity.CRITICAL,
        totalScore: 15.0,
        medicationScore: 6.0,
        labScore: 5.0,
        nursingScore: 4.0,
      });
      const criticalExplanation = generateExplanation(criticalSignal);
      expect(criticalExplanation).toContain('立即停药');
      expect(criticalExplanation).toContain('急诊');
    });

    it('应包含时间窗口信息', () => {
      const signal = createTestSignal({
        timeWindowStart: new Date('2024-01-01T00:00:00'),
        timeWindowEnd: new Date('2024-01-04T00:00:00'),
      });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('2024年1月1日');
      expect(explanation).toContain('2024年1月4日');
    });

    it('应包含综合评分信息', () => {
      const signal = createTestSignal({
        totalScore: 8.5,
        medicationScore: 4.0,
        labScore: 2.5,
        nursingScore: 2.0,
      });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('8.5');
      expect(explanation).toContain('4.0');
      expect(explanation).toContain('2.5');
      expect(explanation).toContain('2.0');
    });

    it('应包含科室信息', () => {
      const signal = createTestSignal({ department: '心内科' });
      const explanation = generateExplanation(signal);

      expect(explanation).toContain('心内科');
    });
  });

  describe('generateExplanations', () => {
    it('应批量生成多条说明', () => {
      const signals = [
        createTestSignal({ id: 'signal-1' }),
        createTestSignal({ id: 'signal-2', patientName: '李四' }),
      ];
      const explanations = generateExplanations(signals);

      expect(explanations).toHaveLength(2);
      expect(explanations[0]).toContain('张三');
      expect(explanations[1]).toContain('李四');
    });

    it('应处理空数组', () => {
      const explanations = generateExplanations([]);
      expect(explanations).toHaveLength(0);
    });
  });

  describe('generateBriefExplanation', () => {
    it('应生成简短的一句话说明', () => {
      const signal = createTestSignal({
        severity: SignalSeverity.HIGH,
        medication: {
          patientId: 'P001',
          medicationName: '青霉素',
          route: '静脉滴注',
          startTime: new Date('2024-01-01T10:00:00'),
        },
        labAbnormality: {
          patientId: 'P001',
          testName: '血小板',
          testValue: 50,
          abnormalDirection: 'low',
          testTime: new Date('2024-01-03T14:00:00'),
        },
        nursingFinding: {
          patientId: 'P001',
          assessmentTime: new Date('2024-01-03T14:00:00'),
          symptoms: ['皮疹'],
        },
      });
      const brief = generateBriefExplanation(signal);

      expect(brief).toContain('青霉素');
      expect(brief).toContain('皮疹');
      expect(brief).toContain('血小板');
      expect(brief).toContain('重度');
    });

    it('当无关键症状时应使用检验项目', () => {
      const signal = createTestSignal({
        nursingFinding: {
          patientId: 'P001',
          assessmentTime: new Date('2024-01-03T14:00:00'),
          symptoms: [],
          skinFindings: [],
          bloodPressureSystolic: 110,
        },
      });
      const brief = generateBriefExplanation(signal);

      expect(brief).toContain('谷丙转氨酶');
    });
  });
});
