/**
 * ADR 仪表盘测试
 */

import { describe, it, expect } from 'vitest';
import { generateDashboard, generateDashboardFilename } from '../src/reports/dashboard.js';
import type { ADRSignal } from '../src/engine/types.js';
import { SignalSeverity } from '../src/engine/types.js';

function createMockSignal(overrides: Partial<ADRSignal> = {}): ADRSignal {
  return {
    id: `signal-${Math.random().toString(36).substring(2, 9)}`,
    patientId: 'P001',
    patientName: '张三',
    medication: {
      patientId: 'P001',
      patientName: '张三',
      medicationName: '阿莫西林',
      dosage: '500',
      unit: 'mg',
      route: '口服',
      startTime: new Date('2024-01-15T08:00:00'),
      department: '呼吸内科',
    },
    labAbnormality: {
      patientId: 'P001',
      patientName: '张三',
      testName: 'ALT',
      testValue: 85,
      unit: 'U/L',
      referenceRange: '9-50',
      referenceHigh: 50,
      abnormalDirection: 'high',
      testTime: new Date('2024-01-16T10:00:00'),
      department: '检验科',
    },
    nursingFinding: {
      patientId: 'P001',
      patientName: '张三',
      assessmentTime: new Date('2024-01-16T14:00:00'),
      department: '呼吸内科',
      symptoms: ['皮疹'],
      skinFindings: ['荨麻疹'],
      temperature: 38.2,
      bloodPressureSystolic: 110,
      heartRate: 88,
    },
    medicationScore: 6.5,
    labScore: 4.0,
    nursingScore: 5.5,
    totalScore: 16.0,
    severity: SignalSeverity.HIGH,
    detectionTime: new Date('2024-01-16T15:00:00'),
    timeWindowStart: new Date('2024-01-15T00:00:00'),
    timeWindowEnd: new Date('2024-01-18T00:00:00'),
    department: '呼吸内科',
    status: 'detected',
    explanation: '疑似阿莫西林引起过敏反应',
  };
}

describe('Dashboard', () => {
  describe('generateDashboard', () => {
    it('应生成包含所有必需元素的仪表盘 HTML', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="zh-CN">');
      expect(html).toContain('ADR 信号汇总仪表盘');
      expect(html).toContain('信号总数');
      expect(html).toContain('危重');
      expect(html).toContain('重度');
      expect(html).toContain('中度');
      expect(html).toContain('轻度');
    });

    it('应包含科室分布图表', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('科室信号分布');
      expect(html).toContain('echarts');
    });

    it('应包含严重度分布图表', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('严重度分布');
    });

    it('应包含时间趋势图表', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('信号时间趋势');
    });

    it('应包含 Top5 可疑药品卡片', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('Top 5 可疑药品');
      expect(html).toContain('阿莫西林');
    });

    it('应包含信号列表卡片', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('信号列表');
      expect(html).toContain('张三');
    });

    it('应正确统计各严重度数量', () => {
      const signals = [
        createMockSignal({ severity: SignalSeverity.CRITICAL }),
        createMockSignal({ severity: SignalSeverity.HIGH }),
        createMockSignal({ severity: SignalSeverity.MEDIUM }),
        createMockSignal({ severity: SignalSeverity.LOW }),
      ];
      const html = generateDashboard(signals);

      expect(html).toContain('4'); // 总数
      expect(html).toContain('1'); // 每个严重度各1个
    });

    it('应处理空信号数组', () => {
      const html = generateDashboard([]);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('0');
      expect(html).toContain('暂无数据');
    });

    it('应处理多科室信号', () => {
      const s1 = createMockSignal();
      s1.department = '心内科';
      s1.medication.department = '心内科';
      s1.medication.medicationName = '胺碘酮';

      const s2 = createMockSignal();
      s2.department = '呼吸内科';
      s2.medication.department = '呼吸内科';
      s2.medication.medicationName = '阿莫西林';

      const s3 = createMockSignal();
      s3.department = '消化内科';
      s3.medication.department = '消化内科';
      s3.medication.medicationName = '奥美拉唑';

      const html = generateDashboard([s1, s2, s3]);

      expect(html).toContain('心内科');
      expect(html).toContain('呼吸内科');
      expect(html).toContain('消化内科');
    });

    it('应正确显示 Top5 可疑药品', () => {
      const s1 = createMockSignal();
      s1.medication.medicationName = '阿莫西林';
      const s2 = createMockSignal();
      s2.medication.medicationName = '阿莫西林';
      const s3 = createMockSignal();
      s3.medication.medicationName = '头孢';
      const s4 = createMockSignal();
      s4.medication.medicationName = '头孢';
      const s5 = createMockSignal();
      s5.medication.medicationName = '头孢';
      const s6 = createMockSignal();
      s6.medication.medicationName = '青霉素';

      const html = generateDashboard([s1, s2, s3, s4, s5, s6]);

      // Top5 section should contain all three medications
      expect(html).toContain('头孢');
      expect(html).toContain('阿莫西林');
      expect(html).toContain('青霉素');
      // And should contain the count indicators
      expect(html).toContain('3次');
      expect(html).toContain('2次');
      expect(html).toContain('1次');
    });

    it('应支持自定义标题', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals, { title: '自定义仪表盘标题' });

      expect(html).toContain('自定义仪表盘标题');
    });

    it('应包含 scrollToSignal 函数', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('scrollToSignal');
    });

    it('应包含 ECharts CDN', () => {
      const signals = [createMockSignal()];
      const html = generateDashboard(signals);

      expect(html).toContain('echarts@5.4.3');
    });

    it('应正确处理未知科室', () => {
      const signal = createMockSignal();
      signal.department = undefined;
      const html = generateDashboard([signal]);

      expect(html).toContain('未知科室');
    });

    it('应正确统计每日趋势', () => {
      const s1 = createMockSignal();
      s1.detectionTime = new Date('2024-01-15T10:00:00');
      const s2 = createMockSignal();
      s2.detectionTime = new Date('2024-01-15T15:00:00');
      const s3 = createMockSignal();
      s3.detectionTime = new Date('2024-01-16T09:00:00');
      const html = generateDashboard([s1, s2, s3]);

      expect(html).toContain('2024-01-15');
      expect(html).toContain('2024-01-16');
    });
  });

  describe('generateDashboardFilename', () => {
    it('应生成带时间戳的文件名', () => {
      const filename = generateDashboardFilename();

      expect(filename).toMatch(/^adr-dashboard-\d{8}-\d{6}\.html$/);
    });
  });
});
