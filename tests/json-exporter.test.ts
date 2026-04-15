/**
 * JSON 导出器单元测试
 */

import { describe, it, expect, afterEach } from 'vitest';
import { writeFileSync, unlinkSync } from 'fs';
import {
  signalsToJSON,
  signalsToJSONMinified,
  exportToJSON,
  exportToJSONSync,
  calculateSeveritySummary,
  getSummaryOnly,
  parseSignalsFromJSON,
  loadSignalsFromJSON,
} from '../src/reports/json-exporter.js';
import type { ADRSignal, MedicationOrder, LabResult, NursingAssessment } from '../src/engine/types.js';
import { SignalSeverity } from '../src/engine/types.js';

// 创建测试用 ADR 信号
function createTestSignal(overrides?: Partial<ADRSignal>): ADRSignal {
  const medication: MedicationOrder = {
    patientId: 'P001',
    patientName: '张三',
    medicationName: '头孢曲松',
    dosage: '2g',
    unit: 'g',
    route: '静脉滴注',
    startTime: new Date('2026-04-01T08:00:00'),
    department: '呼吸内科',
  };

  const lab: LabResult = {
    patientId: 'P001',
    patientName: '张三',
    testName: 'ALT',
    testCode: 'ALT',
    testValue: 128,
    unit: 'U/L',
    referenceRange: '9-50',
    referenceHigh: 50,
    abnormalDirection: 'high',
    testTime: new Date('2026-04-02T10:00:00'),
    department: '检验科',
  };

  const nursing: NursingAssessment = {
    patientId: 'P001',
    patientName: '张三',
    assessmentTime: new Date('2026-04-02T14:00:00'),
    department: '呼吸内科',
    temperature: 38.8,
    bloodPressureSystolic: 88,
    bloodPressureDiastolic: 55,
    heartRate: 105,
    respiratoryRate: 22,
    symptoms: ['寒战', '发热'],
    skinFindings: ['皮疹'],
  };

  return {
    id: 'SIG001',
    patientId: 'P001',
    patientName: '张三',
    medication,
    labAbnormality: lab,
    nursingFinding: nursing,
    medicationScore: 7.5,
    labScore: 6.0,
    nursingScore: 5.5,
    totalScore: 6.5,
    severity: SignalSeverity.HIGH,
    detectionTime: new Date('2026-04-02T15:00:00'),
    timeWindowStart: new Date('2026-04-01T00:00:00'),
    timeWindowEnd: new Date('2026-04-04T00:00:00'),
    department: '呼吸内科',
    explanation: '患者使用头孢曲松后出现ALT升高，伴发热和皮疹，疑似药物性肝损伤',
    status: 'detected',
    ...overrides,
  };
}

describe('JSON 导出器', () => {
  describe('calculateSeveritySummary', () => {
    it('应正确统计各严重度数量', () => {
      const signals = [
        createTestSignal({ id: 'S1', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: 'S2', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 'S3', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 'S4', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: 'S5', severity: SignalSeverity.LOW }),
      ];

      const summary = calculateSeveritySummary(signals);

      expect(summary.total).toBe(5);
      expect(summary.critical).toBe(1);
      expect(summary.high).toBe(2);
      expect(summary.medium).toBe(1);
      expect(summary.low).toBe(1);
    });

    it('应正确处理空数组', () => {
      const summary = calculateSeveritySummary([]);

      expect(summary.total).toBe(0);
      expect(summary.critical).toBe(0);
      expect(summary.high).toBe(0);
      expect(summary.medium).toBe(0);
      expect(summary.low).toBe(0);
    });

    it('应正确处理全为同一严重度的情况', () => {
      const signals = [
        createTestSignal({ id: 'S1', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: 'S2', severity: SignalSeverity.CRITICAL }),
      ];

      const summary = calculateSeveritySummary(signals);

      expect(summary.total).toBe(2);
      expect(summary.critical).toBe(2);
      expect(summary.high).toBe(0);
      expect(summary.medium).toBe(0);
      expect(summary.low).toBe(0);
    });
  });

  describe('getSummaryOnly', () => {
    it('应返回与 calculateSeveritySummary 相同的结果', () => {
      const signals = [
        createTestSignal({ id: 'S1', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: 'S2', severity: SignalSeverity.HIGH }),
      ];

      const summary = getSummaryOnly(signals);

      expect(summary.total).toBe(2);
      expect(summary.critical).toBe(1);
      expect(summary.high).toBe(1);
    });
  });

  describe('signalsToJSON', () => {
    it('应返回有效的 JSON 字符串', () => {
      const signals: ADRSignal[] = [];
      const json = signalsToJSON(signals);

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('应包含正确的顶层结构', () => {
      const json = signalsToJSON([]);

      const data = JSON.parse(json);
      expect(data).toHaveProperty('summary');
      expect(data).toHaveProperty('signals');
      expect(data).toHaveProperty('generatedAt');
      expect(data).toHaveProperty('version');
    });

    it('应正确序列化单个信号', () => {
      const signal = createTestSignal();
      const json = signalsToJSON([signal]);
      const data = JSON.parse(json);

      expect(data.signals).toHaveLength(1);
      expect(data.signals[0].id).toBe('SIG001');
      expect(data.signals[0].patientId).toBe('P001');
      expect(data.signals[0].patientName).toBe('张三');
      expect(data.signals[0].medication.medicationName).toBe('头孢曲松');
      expect(data.signals[0].severity).toBe('high');
      expect(data.signals[0].totalScore).toBe(6.5);
    });

    it('应正确序列化多个信号', () => {
      const signal1 = createTestSignal({ id: 'SIG001', patientId: 'P001' });
      const signal2 = createTestSignal({
        id: 'SIG002',
        patientId: 'P002',
        medication: { ...signal1.medication, medicationName: '阿莫西林', patientId: 'P002' },
      });
      const json = signalsToJSON([signal1, signal2]);
      const data = JSON.parse(json);

      expect(data.signals).toHaveLength(2);
      expect(data.signals[0].id).toBe('SIG001');
      expect(data.signals[1].id).toBe('SIG002');
    });

    it('应将 Date 对象转换为 ISO 字符串', () => {
      const signal = createTestSignal();
      const json = signalsToJSON([signal]);
      const data = JSON.parse(json);

      // detectionTime 应为 ISO 格式字符串
      expect(data.signals[0].detectionTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    it('应正确处理 null 和 undefined 字段', () => {
      const signal = createTestSignal({
        patientName: undefined,
        explanation: undefined,
        department: undefined,
      });
      const json = signalsToJSON([signal]);
      const data = JSON.parse(json);

      expect(data.signals[0].patientName).toBeNull();
      expect(data.signals[0].explanation).toBeNull();
      expect(data.signals[0].department).toBeNull();
    });

    it('应正确处理嵌套对象中的 null 和 undefined', () => {
      const signal = createTestSignal({
        medication: {
          ...createTestSignal().medication,
          patientName: undefined,
          medicationCode: undefined,
          dosage: undefined,
        } as MedicationOrder,
      });
      const json = signalsToJSON([signal]);
      const data = JSON.parse(json);

      expect(data.signals[0].medication.patientName).toBeNull();
      expect(data.signals[0].medication.medicationCode).toBeNull();
      expect(data.signals[0].medication.dosage).toBeNull();
    });

    it('应正确统计摘要', () => {
      const signals = [
        createTestSignal({ id: 'S1', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: 'S2', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 'S3', severity: SignalSeverity.MEDIUM }),
      ];
      const json = signalsToJSON(signals);
      const data = JSON.parse(json);

      expect(data.summary.total).toBe(3);
      expect(data.summary.critical).toBe(1);
      expect(data.summary.high).toBe(1);
      expect(data.summary.medium).toBe(1);
      expect(data.summary.low).toBe(0);
    });

    it('应包含 version 字段', () => {
      const json = signalsToJSON([]);
      const data = JSON.parse(json);

      expect(data.version).toBe('1.0.0');
    });

    it('应包含 generatedAt 时间戳', () => {
      const before = new Date().toISOString();
      const json = signalsToJSON([]);
      const after = new Date().toISOString();
      const data = JSON.parse(json);

      expect(data.generatedAt).toBeDefined();
      expect(data.generatedAt >= before).toBe(true);
      expect(data.generatedAt <= after).toBe(true);
    });

    it('应正确序列化检验异常值（数字和字符串）', () => {
      const signal1 = createTestSignal({
        labAbnormality: { ...createTestSignal().labAbnormality, testValue: 128 } as LabResult,
      });
      const signal2 = createTestSignal({
        labAbnormality: { ...createTestSignal().labAbnormality, testValue: '阳性' } as LabResult,
      });

      const json1 = signalsToJSON([signal1]);
      const data1 = JSON.parse(json1);
      expect(data1.signals[0].labAbnormality.testValue).toBe(128);

      const json2 = signalsToJSON([signal2]);
      const data2 = JSON.parse(json2);
      expect(data2.signals[0].labAbnormality.testValue).toBe('阳性');
    });

    it('应正确序列化数组字段', () => {
      const signal = createTestSignal();
      const json = signalsToJSON([signal]);
      const data = JSON.parse(json);

      expect(Array.isArray(data.signals[0].nursingFinding.symptoms)).toBe(true);
      expect(data.signals[0].nursingFinding.symptoms).toContain('寒战');
      expect(data.signals[0].nursingFinding.symptoms).toContain('发热');
    });
  });

  describe('signalsToJSONMinified', () => {
    it('应返回压缩后的 JSON（无缩进）', () => {
      const signal = createTestSignal();
      const json = signalsToJSONMinified([signal]);

      // 压缩后不应包含换行和多余空格
      expect(json).not.toContain('\n');
      expect(json).not.toContain('  ');
    });

    it('应与普通 JSON 包含相同数据', () => {
      const signal = createTestSignal();
      const normalJson = signalsToJSON([signal]);
      const minifiedJson = signalsToJSONMinified([signal]);

      const normalData = JSON.parse(normalJson);
      const minifiedData = JSON.parse(minifiedJson);

      expect(minifiedData.signals).toEqual(normalData.signals);
      expect(minifiedData.summary).toEqual(normalData.summary);
    });
  });

  describe('exportToJSON', () => {
    const tmpPath = '/tmp/test-adr-signals.json';

    afterEach(() => {
      try {
        unlinkSync(tmpPath);
      } catch {
        // ignore
      }
    });

    it('应正确写入 JSON 文件', async () => {
      const signal = createTestSignal();

      await exportToJSON([signal], tmpPath);

      const { readFileSync } = await import('fs');
      const content = readFileSync(tmpPath, 'utf-8');
      const data = JSON.parse(content);

      expect(data.signals).toHaveLength(1);
      expect(data.signals[0].id).toBe('SIG001');
    });

    it('写入内容应为有效的 JSON', async () => {
      const signal = createTestSignal();

      await exportToJSON([signal], tmpPath);

      const { readFileSync } = await import('fs');
      const content = readFileSync(tmpPath, 'utf-8');

      expect(() => JSON.parse(content)).not.toThrow();
    });
  });

  describe('exportToJSONSync', () => {
    const tmpPath = '/tmp/test-adr-signals-sync.json';

    afterEach(() => {
      try {
        unlinkSync(tmpPath);
      } catch {
        // ignore
      }
    });

    it('应正确写入 JSON 文件（同步）', () => {
      const signal = createTestSignal();

      exportToJSONSync([signal], tmpPath);

      const { readFileSync } = require('fs');
      const content = readFileSync(tmpPath, 'utf-8');
      const data = JSON.parse(content);

      expect(data.signals).toHaveLength(1);
      expect(data.signals[0].patientId).toBe('P001');
    });
  });

  describe('parseSignalsFromJSON', () => {
    it('应正确解析 JSON 为信号数组', () => {
      const signal = createTestSignal();
      const json = signalsToJSON([signal]);

      const signals = parseSignalsFromJSON(json);

      expect(signals).toHaveLength(1);
      expect(signals[0].id).toBe('SIG001');
    });

    it('应正确处理空数组', () => {
      const json = signalsToJSON([]);
      const signals = parseSignalsFromJSON(json);

      expect(signals).toHaveLength(0);
    });

    it('应抛出无效 JSON 错误', () => {
      expect(() => parseSignalsFromJSON('not valid json')).toThrow();
    });
  });

  describe('loadSignalsFromJSON', () => {
    const tmpPath = '/tmp/test-adr-signals-load.json';

    afterEach(() => {
      try {
        unlinkSync(tmpPath);
      } catch {
        // ignore
      }
    });

    it('应正确从文件加载信号', async () => {
      const signal = createTestSignal();
      writeFileSync(tmpPath, signalsToJSON([signal]), 'utf-8');

      const signals = await loadSignalsFromJSON(tmpPath);

      expect(signals).toHaveLength(1);
      expect(signals[0].id).toBe('SIG001');
      expect(signals[0].patientId).toBe('P001');
    });
  });
});
