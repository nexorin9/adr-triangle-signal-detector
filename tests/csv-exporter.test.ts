/**
 * CSV 导出器单元测试
 */

import { describe, it, expect, afterEach } from 'vitest';
import { writeFileSync, unlinkSync } from 'fs';
import {
  signalsToCSV,
  signalsToCSVBOM,
  exportToCSV,
  exportToCSVSync,
  getCSVHeaderRow,
} from '../src/reports/csv-exporter.js';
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

describe('CSV 导出器', () => {
  describe('signalsToCSV', () => {
    it('应返回正确的 CSV 表头', () => {
      const csv = signalsToCSV([]);
      expect(csv.startsWith('patientId,patientName,medicationName,labAbnormalItem,nursingFinding,severity,score,explanation,detectedAt')).toBe(true);
    });

    it('应正确转换单个信号', () => {
      const signal = createTestSignal();
      const csv = signalsToCSV([signal]);

      expect(csv).toContain('P001');
      expect(csv).toContain('张三');
      expect(csv).toContain('头孢曲松');
      expect(csv).toContain('high');
      expect(csv).toContain('6.50');
    });

    it('应正确转换多个信号', () => {
      const signal1 = createTestSignal({ id: 'SIG001', patientId: 'P001' });
      const signal2 = createTestSignal({
        id: 'SIG002',
        patientId: 'P002',
        patientName: '李四',
        medication: { ...signal1.medication, medicationName: '阿莫西林', patientId: 'P002' }
      });
      const csv = signalsToCSV([signal1, signal2]);

      expect(csv).toContain('P001');
      expect(csv).toContain('P002');
      expect(csv).toContain('李四');
      expect(csv).toContain('阿莫西林');
    });

    it('应正确处理空值', () => {
      const signal = createTestSignal({
        patientName: undefined,
        explanation: undefined,
      });
      const csv = signalsToCSV([signal]);

      // 空值应被转义为空字符串
      expect(csv).not.toContain('undefined');
      expect(csv).not.toContain('null');
    });

    it('应正确处理包含逗号的值', () => {
      const signal = createTestSignal({
        explanation: '患者出现恶心,呕吐,腹泻症状',
      });
      const csv = signalsToCSV([signal]);

      // 包含逗号的值应该被双引号包裹
      expect(csv).toContain('"患者出现恶心,呕吐,腹泻症状"');
    });

    it('应正确处理包含引号的值', () => {
      const signal = createTestSignal({
        explanation: '患者说"感觉不舒服"',
      });
      const csv = signalsToCSV([signal]);

      // 引号应该被转义为两个引号并用双引号包裹
      expect(csv).toContain('"患者说""感觉不舒服"""');
    });

    it('应正确处理包含换行符的值', () => {
      const signal = createTestSignal({
        explanation: '第一行\n第二行',
      });
      const csv = signalsToCSV([signal]);

      // 包含换行符的值应该被双引号包裹（整个行不会被\n分割）
      // CSV 在有换行符时会跨多行，所以检查整个csv是否包含换行符在引号内
      expect(csv).toContain('"第一行');
      expect(csv).toContain('第二行"');
    });

    it('应正确格式化检验异常项', () => {
      const signal = createTestSignal();
      const csv = signalsToCSV([signal]);

      // 检验项应包含：项目名、值、参考范围、方向
      expect(csv).toContain('ALT');
      expect(csv).toContain('128');
      expect(csv).toContain('参考:9-50');
    });

    it('应正确格式化护理体征', () => {
      const signal = createTestSignal();
      const csv = signalsToCSV([signal]);

      // 护理体征应包含：体温、血压、心率、症状
      expect(csv).toContain('体温:38.8℃');
      expect(csv).toContain('血压:88/55mmHg');
      expect(csv).toContain('心率:105次/分');
      expect(csv).toContain('寒战');
      expect(csv).toContain('发热');
      expect(csv).toContain('皮疹');
    });

    it('应正确格式化日期', () => {
      const signal = createTestSignal({
        detectionTime: new Date('2026-04-02T15:30:45'),
      });
      const csv = signalsToCSV([signal]);

      expect(csv).toContain('2026-04-02 15:30:45');
    });

    it('应正确处理 score 为 0', () => {
      const signal = createTestSignal({
        totalScore: 0,
      });
      const csv = signalsToCSV([signal]);

      expect(csv).toContain('0.00');
    });
  });

  describe('signalsToCSVBOM', () => {
    it('应包含 UTF-8 BOM', () => {
      const csv = signalsToCSVBOM([]);
      expect(csv.charCodeAt(0)).toBe(0xFEFF);
    });

    it('BOM 后应跟正确的 CSV 内容', () => {
      const signal = createTestSignal();
      const csv = signalsToCSVBOM([signal]);
      const content = csv.slice(1); // 去掉 BOM

      expect(content).toBe(signalsToCSV([signal]));
    });
  });

  describe('getCSVHeaderRow', () => {
    it('应返回中文列名', () => {
      const header = getCSVHeaderRow();
      expect(header).toContain('患者ID');
      expect(header).toContain('患者姓名');
      expect(header).toContain('可疑药品');
      expect(header).toContain('检验异常项');
      expect(header).toContain('护理体征');
      expect(header).toContain('严重度');
      expect(header).toContain('综合评分');
      expect(header).toContain('说明');
      expect(header).toContain('检出时间');
    });
  });

  describe('exportToCSV', () => {
    const tmpPath = '/tmp/test-adr-signals.csv';

    afterEach(() => {
      try {
        unlinkSync(tmpPath);
      } catch {
        // ignore
      }
    });

    it('应正确写入 CSV 文件', async () => {
      const signal = createTestSignal();

      await exportToCSV([signal], tmpPath);

      // 读取文件验证
      const { readFileSync } = await import('fs');
      const content = readFileSync(tmpPath, 'utf-8');

      expect(content).toContain('P001');
      expect(content).toContain('张三');
      expect(content).toContain('头孢曲松');
    });

    it('写入内容应包含 UTF-8 BOM', async () => {
      const signal = createTestSignal();

      await exportToCSV([signal], tmpPath);

      const { readFileSync } = await import('fs');
      const content = readFileSync(tmpPath, 'utf-8');
      // UTF-8 BOM 是 EF BB BF 三个字节，在字符串中显示为 \uFEFF
      expect(content.charCodeAt(0)).toBe(0xFEFF);
    });
  });

  describe('exportToCSVSync', () => {
    const tmpPath = '/tmp/test-adr-signals-sync.csv';

    afterEach(() => {
      try {
        unlinkSync(tmpPath);
      } catch {
        // ignore
      }
    });

    it('应正确写入 CSV 文件（同步）', () => {
      const signal = createTestSignal();

      exportToCSVSync([signal], tmpPath);

      const { readFileSync } = require('fs');
      const content = readFileSync(tmpPath, 'utf-8');

      expect(content).toContain('P001');
      expect(content).toContain('张三');
      expect(content).toContain('头孢曲松');
    });
  });
});
