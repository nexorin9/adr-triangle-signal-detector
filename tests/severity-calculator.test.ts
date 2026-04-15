/**
 * 严重度分级器单元测试
 */

import { describe, it, expect } from 'vitest';
import type { ADRSignal } from '../src/engine/types.js';
import { SignalSeverity } from '../src/engine/types.js';
import {
  calculateCompositeScore,
  calculateSeverityLevel,
  calculateSeverity,
  getSeverityInfo,
  severityLevelToNumber,
  calculateAllSeverities,
  groupBySeverity,
  getSeveritySummary,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  SEVERITY_RECOMMENDATIONS,
  DEFAULT_SEVERITY_WEIGHTS,
  DEFAULT_SEVERITY_THRESHOLDS,
} from '../src/engine/severity-calculator.js';

describe('严重度分级器', () => {
  // 创建测试用 ADR 信号
  const createTestSignal = (overrides: Partial<ADRSignal> = {}): ADRSignal => ({
    id: 'test-signal-1',
    patientId: 'P001',
    patientName: '测试患者',
    medication: {
      medicationId: 'M001',
      medicationName: '测试药品',
      dosage: '100mg',
      route: 'iv',
      startTime: new Date('2024-01-01T10:00:00'),
      department: '内科',
    },
    labAbnormality: {
      testCode: 'ALT',
      testName: '谷丙转氨酶',
      testValue: 120,
      unit: 'U/L',
      referenceRange: '9-50',
      testTime: new Date('2024-01-01T14:00:00'),
    },
    nursingFinding: {
      patientId: 'P001',
      assessmentTime: new Date('2024-01-01T14:00:00'),
      symptoms: ['发热', '皮疹'],
      vitalSigns: {
        temperature: 38.5,
        bloodPressureSystolic: 100,
        bloodPressureDiastolic: 60,
        heartRate: 95,
        respiratoryRate: 20,
      },
    },
    medicationScore: 5,
    labScore: 3,
    nursingScore: 2,
    totalScore: 10,
    severity: SignalSeverity.MEDIUM,
    detectionTime: new Date(),
    timeWindowStart: new Date('2024-01-01T10:00:00'),
    timeWindowEnd: new Date('2024-01-04T10:00:00'),
    department: '内科',
    explanation: '测试信号',
    status: 'detected',
    ...overrides,
  });

  describe('calculateCompositeScore', () => {
    it('应使用默认权重计算综合评分', () => {
      const signal = createTestSignal({
        medicationScore: 5,
        labScore: 3,
        nursingScore: 2,
      });
      // 5 * 0.4 + 3 * 0.3 + 2 * 0.3 = 2 + 0.9 + 0.6 = 3.5
      const score = calculateCompositeScore(signal);
      expect(score).toBe(3.5);
    });

    it('应使用自定义权重计算综合评分', () => {
      const signal = createTestSignal({
        medicationScore: 5,
        labScore: 3,
        nursingScore: 2,
      });
      const customWeights = {
        medication: 0.5,
        lab: 0.3,
        nursing: 0.2,
      };
      // 5 * 0.5 + 3 * 0.3 + 2 * 0.2 = 2.5 + 0.9 + 0.4 = 3.8
      const score = calculateCompositeScore(signal, customWeights);
      expect(score).toBe(3.8);
    });

    it('应正确处理零分情况', () => {
      const signal = createTestSignal({
        medicationScore: 0,
        labScore: 0,
        nursingScore: 0,
      });
      const score = calculateCompositeScore(signal);
      expect(score).toBe(0);
    });

    it('应正确处理高分区情况', () => {
      const signal = createTestSignal({
        medicationScore: 8,
        labScore: 6,
        nursingScore: 5,
      });
      // 8 * 0.4 + 6 * 0.3 + 5 * 0.3 = 3.2 + 1.8 + 1.5 = 6.5
      const score = calculateCompositeScore(signal);
      expect(score).toBe(6.5);
    });
  });

  describe('calculateSeverityLevel', () => {
    it('应正确识别轻度信号', () => {
      const severity = calculateSeverityLevel(2);
      expect(severity).toBe(SignalSeverity.LOW);
    });

    it('应正确识别中度信号', () => {
      const severity = calculateSeverityLevel(5.5);
      expect(severity).toBe(SignalSeverity.MEDIUM);
    });

    it('应正确识别重度信号', () => {
      const severity = calculateSeverityLevel(9);
      expect(severity).toBe(SignalSeverity.HIGH);
    });

    it('应正确识别危重信号', () => {
      const severity = calculateSeverityLevel(15);
      expect(severity).toBe(SignalSeverity.CRITICAL);
    });

    it('应正确处理边界值', () => {
      // medium 阈值 = 5
      expect(calculateSeverityLevel(4.9)).toBe(SignalSeverity.LOW);
      expect(calculateSeverityLevel(5)).toBe(SignalSeverity.MEDIUM);
      // high 阈值 = 8
      expect(calculateSeverityLevel(7.9)).toBe(SignalSeverity.MEDIUM);
      expect(calculateSeverityLevel(8)).toBe(SignalSeverity.HIGH);
      // critical 阈值 = 12
      expect(calculateSeverityLevel(11.9)).toBe(SignalSeverity.HIGH);
      expect(calculateSeverityLevel(12)).toBe(SignalSeverity.CRITICAL);
    });

    it('应使用自定义阈值', () => {
      const customThresholds = {
        low: 0,
        medium: 3,
        high: 6,
        critical: 10,
      };
      expect(calculateSeverityLevel(2, customThresholds)).toBe(SignalSeverity.LOW);
      expect(calculateSeverityLevel(4, customThresholds)).toBe(SignalSeverity.MEDIUM);
      expect(calculateSeverityLevel(7, customThresholds)).toBe(SignalSeverity.HIGH);
      expect(calculateSeverityLevel(11, customThresholds)).toBe(SignalSeverity.CRITICAL);
    });
  });

  describe('calculateSeverity', () => {
    it('应返回信号已有的 severity', () => {
      const signal = createTestSignal({
        severity: SignalSeverity.HIGH,
      });
      const severity = calculateSeverity(signal);
      expect(severity).toBe(SignalSeverity.HIGH);
    });

    it('应基于 compositeScore 计算新的 severity', () => {
      const signal = createTestSignal({
        // 不设置 severity，让函数计算
        severity: undefined as any,
        medicationScore: 8,
        labScore: 4,
        nursingScore: 3,
      });
      // 8*0.4 + 4*0.3 + 3*0.3 = 3.2 + 1.2 + 0.9 = 5.3 → MEDIUM
      const severity = calculateSeverity(signal);
      expect(severity).toBe(SignalSeverity.MEDIUM);
    });
  });

  describe('getSeverityInfo', () => {
    it('应返回严重度详细信息', () => {
      const info = getSeverityInfo(SignalSeverity.HIGH);
      expect(info.label).toBe('重度');
      expect(info.color).toBe('#ff4d4f');
      expect(info.recommendation).toContain('临床药师');
      expect(info.level).toBe(3);
    });

    it('应返回所有严重度等级的信息', () => {
      const levels = [
        SignalSeverity.LOW,
        SignalSeverity.MEDIUM,
        SignalSeverity.HIGH,
        SignalSeverity.CRITICAL,
      ];
      levels.forEach(level => {
        const info = getSeverityInfo(level);
        expect(info.label).toBeTruthy();
        expect(info.color).toBeTruthy();
        expect(info.recommendation).toBeTruthy();
        expect(info.level).toBeGreaterThan(0);
      });
    });
  });

  describe('severityLevelToNumber', () => {
    it('应将严重度等级转换为数字', () => {
      expect(severityLevelToNumber(SignalSeverity.LOW)).toBe(1);
      expect(severityLevelToNumber(SignalSeverity.MEDIUM)).toBe(2);
      expect(severityLevelToNumber(SignalSeverity.HIGH)).toBe(3);
      expect(severityLevelToNumber(SignalSeverity.CRITICAL)).toBe(4);
    });
  });

  describe('calculateAllSeverities', () => {
    it('应批量计算信号严重度', () => {
      const signals = [
        createTestSignal({
          id: 's1',
          medicationScore: 8,
          labScore: 4,
          nursingScore: 3,
          severity: undefined as any,
        }),
        createTestSignal({
          id: 's2',
          medicationScore: 3,
          labScore: 2,
          nursingScore: 1,
          severity: undefined as any,
        }),
      ];
      const results = calculateAllSeverities(signals);
      expect(results[0].severity).toBe(SignalSeverity.MEDIUM); // 5.3
      expect(results[1].severity).toBe(SignalSeverity.LOW);    // 2.3
    });
  });

  describe('groupBySeverity', () => {
    it('应按严重度分组信号', () => {
      const signals = [
        createTestSignal({ id: 's1', severity: SignalSeverity.LOW }),
        createTestSignal({ id: 's2', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: 's3', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 's4', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: 's5', severity: SignalSeverity.CRITICAL }),
      ];
      const groups = groupBySeverity(signals);
      expect(groups[SignalSeverity.LOW]).toHaveLength(1);
      expect(groups[SignalSeverity.MEDIUM]).toHaveLength(2);
      expect(groups[SignalSeverity.HIGH]).toHaveLength(1);
      expect(groups[SignalSeverity.CRITICAL]).toHaveLength(1);
    });

    it('应正确处理空数组', () => {
      const groups = groupBySeverity([]);
      expect(groups[SignalSeverity.LOW]).toHaveLength(0);
      expect(groups[SignalSeverity.MEDIUM]).toHaveLength(0);
      expect(groups[SignalSeverity.HIGH]).toHaveLength(0);
      expect(groups[SignalSeverity.CRITICAL]).toHaveLength(0);
    });
  });

  describe('getSeveritySummary', () => {
    it('应返回正确的统计摘要', () => {
      const signals = [
        createTestSignal({ id: 's1', severity: SignalSeverity.LOW }),
        createTestSignal({ id: 's2', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: 's3', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 's4', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: 's5', severity: SignalSeverity.CRITICAL }),
      ];
      const summary = getSeveritySummary(signals);
      expect(summary.total).toBe(5);
      expect(summary.byLevel[SignalSeverity.LOW]).toBe(1);
      expect(summary.byLevel[SignalSeverity.MEDIUM]).toBe(2);
      expect(summary.byLevel[SignalSeverity.HIGH]).toBe(1);
      expect(summary.byLevel[SignalSeverity.CRITICAL]).toBe(1);
      expect(summary.criticalList).toHaveLength(1);
      expect(summary.highList).toHaveLength(1);
    });
  });

  describe('常量验证', () => {
    it('SEVERITY_COLORS 应包含所有严重度等级的颜色', () => {
      expect(SEVERITY_COLORS[SignalSeverity.LOW]).toBeTruthy();
      expect(SEVERITY_COLORS[SignalSeverity.MEDIUM]).toBeTruthy();
      expect(SEVERITY_COLORS[SignalSeverity.HIGH]).toBeTruthy();
      expect(SEVERITY_COLORS[SignalSeverity.CRITICAL]).toBeTruthy();
    });

    it('SEVERITY_LABELS 应包含所有严重度等级的中文标签', () => {
      expect(SEVERITY_LABELS[SignalSeverity.LOW]).toBe('轻度');
      expect(SEVERITY_LABELS[SignalSeverity.MEDIUM]).toBe('中度');
      expect(SEVERITY_LABELS[SignalSeverity.HIGH]).toBe('重度');
      expect(SEVERITY_LABELS[SignalSeverity.CRITICAL]).toBe('危重');
    });

    it('DEFAULT_SEVERITY_WEIGHTS 总和应等于 1', () => {
      const total = Object.values(DEFAULT_SEVERITY_WEIGHTS).reduce((a, b) => a + b, 0);
      expect(total).toBe(1);
    });
  });
});
