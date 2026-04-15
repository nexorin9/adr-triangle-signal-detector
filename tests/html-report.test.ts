/**
 * HTML 告警卡片报告生成器单元测试
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { ADRSignal } from '../src/engine/types.js';
import { SignalSeverity } from '../src/engine/types.js';
import {
  generateAlertCard,
  generateOutputFilename,
  saveAlertCardToFile,
  type AlertCardOptions,
} from '../src/reports/html-report.js';
import { writeFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// 创建测试用 ADR 信号
function createTestSignal(overrides: Partial<ADRSignal> = {}): ADRSignal {
  const defaultSignal: ADRSignal = {
    id: 'test-signal-001',
    patientId: 'P001',
    patientName: '张三',
    medication: {
      patientId: 'P001',
      medicationName: '头孢呋辛酯',
      dosage: '500mg',
      unit: 'mg',
      route: '静脉滴注',
      frequency: 'bid',
      startTime: new Date('2024-01-15T08:00:00'),
      department: '呼吸内科',
      prescriber: '李医生',
      orderId: 'ORD-001',
    },
    labAbnormality: {
      patientId: 'P001',
      patientName: '张三',
      testName: '谷丙转氨酶',
      testCode: 'ALT',
      testValue: 120,
      unit: 'U/L',
      referenceRange: '9-50 U/L',
      referenceHigh: 50,
      abnormalDirection: 'high',
      isAbnormal: true,
      specimenType: '血清',
      testTime: new Date('2024-01-16T10:00:00'),
      department: '检验科',
      labId: 'LAB-001',
    },
    nursingFinding: {
      patientId: 'P001',
      patientName: '张三',
      assessmentTime: new Date('2024-01-16T14:00:00'),
      department: '呼吸内科',
      assessor: '王护士',
      temperature: 38.8,
      bloodPressureSystolic: 135,
      bloodPressureDiastolic: 85,
      heartRate: 88,
      respiratoryRate: 20,
      symptoms: ['发热', '皮疹'],
      skinFindings: ['皮疹', '瘙痒'],
      allergies: ['青霉素'],
      notes: '患者自述用药后出现不适',
      assessmentId: 'NA-001',
    },
    medicationScore: 6.5,
    labScore: 4.0,
    nursingScore: 3.5,
    totalScore: 8.5,
    severity: SignalSeverity.HIGH,
    detectionTime: new Date('2024-01-16T15:00:00'),
    timeWindowStart: new Date('2024-01-15T08:00:00'),
    timeWindowEnd: new Date('2024-01-18T08:00:00'),
    department: '呼吸内科',
    explanation: '患者服用头孢呋辛酯后出现肝功能异常和皮肤过敏反应，疑似药品不良反应。',
    status: 'detected',
  };

  return { ...defaultSignal, ...overrides };
}

describe('HTML 告警卡片生成器', () => {
  describe('generateAlertCard', () => {
    it('应生成包含所有必要元素的 HTML 报告', () => {
      const signals = [createTestSignal()];
      const html = generateAlertCard(signals);

      // 验证基本结构
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="zh-CN">');
      expect(html).toContain('药品不良反应三角信号预警报告');

      // 验证患者信息
      expect(html).toContain('张三');
      expect(html).toContain('P001');
      expect(html).toContain('呼吸内科');

      // 验证药品信息
      expect(html).toContain('头孢呋辛酯');
      expect(html).toContain('500mg');
      expect(html).toContain('静脉滴注');

      // 验证检验异常信息
      expect(html).toContain('谷丙转氨酶');
      expect(html).toContain('120');
      expect(html).toContain('U/L');
      expect(html).toContain('升高');

      // 验证护理评估信息
      expect(html).toContain('发热');
      expect(html).toContain('皮疹');
      expect(html).toContain('38.8');

      // 验证严重度标签
      expect(html).toContain('重度');

      // 验证评分
      expect(html).toContain('8.5');
    });

    it('应正确处理多个信号', () => {
      const signals = [
        createTestSignal({ id: 'signal-1', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: 'signal-2', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 'signal-3', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: 'signal-4', severity: SignalSeverity.LOW }),
      ];
      const html = generateAlertCard(signals);

      // 验证所有严重度等级都出现
      expect(html).toContain('危重');
      expect(html).toContain('重度');
      expect(html).toContain('中度');
      expect(html).toContain('轻度');

      // 验证统计摘要
      expect(html).toContain('信号总数');
      expect(html).toContain('4');
    });

    it('应按严重度排序（危重优先）', () => {
      const signals = [
        createTestSignal({ id: 'low', severity: SignalSeverity.LOW }),
        createTestSignal({ id: 'critical', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: 'high', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: 'medium', severity: SignalSeverity.MEDIUM }),
      ];
      const html = generateAlertCard(signals);

      // 危重应该在最前面
      const criticalIndex = html.indexOf('危重');
      const lowIndex = html.indexOf('轻度');
      expect(criticalIndex).toBeLessThan(lowIndex);
    });

    it('应正确生成空报告', () => {
      const html = generateAlertCard([]);

      expect(html).toContain('未检测到 ADR 信号');
      expect(html).toContain('<!DOCTYPE html>');
    });

    it('应支持自定义标题', () => {
      const signals = [createTestSignal()];
      const options: AlertCardOptions = { title: '自定义报告标题' };
      const html = generateAlertCard(signals, options);

      expect(html).toContain('自定义报告标题');
    });

    it('当 includeCharts 为 false 时不应包含 ECharts 脚本', () => {
      const signals = [createTestSignal()];
      const options: AlertCardOptions = { includeCharts: false };
      const html = generateAlertCard(signals, options);

      expect(html).not.toContain('echarts');
      expect(html).not.toContain('radar-placeholder');
    });

    it('当 includeExplanations 为 false 时不应包含说明', () => {
      // 创建一个没有预置 explanation 的信号，仅依赖 briefExplanation
      const signal = createTestSignal({ explanation: undefined });
      const options: AlertCardOptions = { includeExplanations: false };
      const html = generateAlertCard([signal], options);

      // 不应该有自动生成的简短说明文本（基于 generateBriefExplanation 的输出）
      expect(html).not.toContain('患者服用头孢呋辛酯后出现');
    });

    it('应正确处理无患者姓名的情况', () => {
      const signal = createTestSignal({ patientName: undefined, patientId: 'P999' });
      const html = generateAlertCard([signal]);

      expect(html).toContain('P999');
    });

    it('应正确处理无科室信息的情况', () => {
      const signal = createTestSignal({ department: undefined });
      const html = generateAlertCard([signal]);

      expect(html).toContain('张三');
      expect(html).not.toContain('科室: undefined');
    });

    it('应正确显示综合评分', () => {
      const signal = createTestSignal({ totalScore: 12.5 });
      const html = generateAlertCard([signal]);

      expect(html).toContain('12.5');
    });

    it('应正确显示各项评分', () => {
      const signal = createTestSignal({
        medicationScore: 7.5,
        labScore: 5.0,
        nursingScore: 4.0,
      });
      const html = generateAlertCard([signal]);

      expect(html).toContain('7.5');
      expect(html).toContain('5.0');
      expect(html).toContain('4.0');
    });

    it('应正确处理症状列表', () => {
      const signal = createTestSignal({
        nursingFinding: {
          ...createTestSignal().nursingFinding,
          symptoms: ['发热', '皮疹', '瘙痒', '寒战'],
        },
      });
      const html = generateAlertCard([signal]);

      expect(html).toContain('发热');
      expect(html).toContain('皮疹');
    });

    it('应正确处理皮肤表现', () => {
      const signal = createTestSignal({
        nursingFinding: {
          ...createTestSignal().nursingFinding,
          skinFindings: ['皮疹', '红肿'],
        },
      });
      const html = generateAlertCard([signal]);

      expect(html).toContain('皮肤');
      expect(html).toContain('皮疹');
    });

    it('应正确显示时间窗口', () => {
      const signal = createTestSignal({
        timeWindowStart: new Date('2024-01-15T08:00:00'),
        timeWindowEnd: new Date('2024-01-18T08:00:00'),
      });
      const html = generateAlertCard([signal]);

      expect(html).toContain('2024-01-15');
      expect(html).toContain('2024-01-18');
      expect(html).toContain('~');
    });

    it('应显示处置建议', () => {
      const signals = [createTestSignal({ severity: SignalSeverity.CRITICAL })];
      const html = generateAlertCard(signals);

      expect(html).toContain('处置建议');
      expect(html).toContain('立即停药');
    });

    it('应显示雷达图容器（当 includeCharts 为 true）', () => {
      const signals = [createTestSignal()];
      const options: AlertCardOptions = { includeCharts: true };
      const html = generateAlertCard(signals, options);

      expect(html).toContain('radar-placeholder');
      expect(html).toContain('echarts');
    });

    it('应显示时间轴（当 includeCharts 为 true）', () => {
      const signals = [createTestSignal()];
      const options: AlertCardOptions = { includeCharts: true };
      const html = generateAlertCard(signals, options);

      expect(html).toContain('关联时间轴');
    });

    it('应正确计算统计摘要', () => {
      const signals = [
        createTestSignal({ id: '1', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: '2', severity: SignalSeverity.CRITICAL }),
        createTestSignal({ id: '3', severity: SignalSeverity.HIGH }),
        createTestSignal({ id: '4', severity: SignalSeverity.MEDIUM }),
        createTestSignal({ id: '5', severity: SignalSeverity.LOW }),
      ];
      const html = generateAlertCard(signals);

      expect(html).toContain('信号总数');
      expect(html).toContain('5');
      expect(html).toContain('危重');
      expect(html).toContain('2'); // 2个危重
      expect(html).toContain('1'); // 1个重度
    });
  });

  describe('generateOutputFilename', () => {
    it('应生成正确格式的文件名', () => {
      const filename = generateOutputFilename();

      expect(filename).toMatch(/^adr-alerts-\d{8}-\d{6}\.html$/);
    });

    it('应支持自定义前缀', () => {
      const filename = generateOutputFilename('custom-prefix');

      expect(filename).toMatch(/^custom-prefix-\d{8}-\d{6}\.html$/);
    });
  });

  describe('saveAlertCardToFile', () => {
    const testOutputDir = join(process.cwd(), 'test-output');

    beforeAll(() => {
      if (!existsSync(testOutputDir)) {
        mkdirSync(testOutputDir, { recursive: true });
      }
    });

    afterAll(() => {
      // 清理测试文件
      const testFile = join(testOutputDir, 'test-alert.html');
      if (existsSync(testFile)) {
        unlinkSync(testFile);
      }
    });

    it('应能保存 HTML 到文件', async () => {
      const signals = [createTestSignal()];
      const outputPath = join(testOutputDir, 'test-alert.html');

      await saveAlertCardToFile(signals, outputPath);

      expect(existsSync(outputPath)).toBe(true);

      // 验证文件内容
      const { readFileSync } = await import('fs');
      const content = readFileSync(outputPath, 'utf-8');
      expect(content).toContain('张三');
      expect(content).toContain('头孢呋辛酯');
    });
  });
});
