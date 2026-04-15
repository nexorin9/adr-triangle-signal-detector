/**
 * 类型定义单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  SignalSeverity,
  MedicationOrder,
  LabResult,
  NursingAssessment,
  ADRSignal,
  AlertCard,
  TriangleConfig,
  RuleResult,
  UnsupportedFormatError,
  ValidationResult
} from '../src/engine/types.js';

describe('SignalSeverity 枚举', () => {
  it('应包含所有严重度等级', () => {
    expect(SignalSeverity.LOW).toBe('low');
    expect(SignalSeverity.MEDIUM).toBe('medium');
    expect(SignalSeverity.HIGH).toBe('high');
    expect(SignalSeverity.CRITICAL).toBe('critical');
  });
});

describe('MedicationOrder 类型', () => {
  it('应正确创建处方记录对象', () => {
    const order: MedicationOrder = {
      patientId: 'P001',
      patientName: '张三',
      medicationName: '阿莫西林胶囊',
      dosage: '500',
      unit: 'mg',
      route: '口服',
      frequency: '每日3次',
      startTime: new Date('2026-04-01T08:00:00'),
      department: '呼吸内科',
      prescriber: '李医生',
      orderId: 'ORD001'
    };

    expect(order.patientId).toBe('P001');
    expect(order.medicationName).toBe('阿莫西林胶囊');
    expect(order.route).toBe('口服');
  });

  it('应支持最小必填字段', () => {
    const order: MedicationOrder = {
      patientId: 'P002',
      medicationName: '头孢克肟',
      startTime: '2026-04-01'
    };

    expect(order.patientId).toBe('P002');
    expect(order.medicationName).toBe('头孢克肟');
  });
});

describe('LabResult 类型', () => {
  it('应正确创建检验结果对象', () => {
    const lab: LabResult = {
      patientId: 'P001',
      patientName: '张三',
      testName: 'ALT',
      testCode: 'ALT001',
      testValue: 85,
      unit: 'U/L',
      referenceRange: '0-40',
      referenceLow: 0,
      referenceHigh: 40,
      isAbnormal: true,
      abnormalDirection: 'high',
      specimenType: '血清',
      testTime: new Date('2026-04-01T10:30:00'),
      department: '检验科',
      labId: 'LAB001'
    };

    expect(lab.patientId).toBe('P001');
    expect(lab.testName).toBe('ALT');
    expect(lab.testValue).toBe(85);
    expect(lab.isAbnormal).toBe(true);
    expect(lab.abnormalDirection).toBe('high');
  });

  it('应支持字符串类型的检验值', () => {
    const lab: LabResult = {
      patientId: 'P003',
      testName: '血型',
      testValue: 'A型',
      testTime: '2026-04-01'
    };

    expect(typeof lab.testValue).toBe('string');
    expect(lab.testValue).toBe('A型');
  });
});

describe('NursingAssessment 类型', () => {
  it('应正确创建护理评估记录', () => {
    const nursing: NursingAssessment = {
      patientId: 'P001',
      patientName: '张三',
      assessmentTime: new Date('2026-04-01T14:00:00'),
      department: '呼吸内科',
      assessor: '护士王',
      temperature: 38.8,
      bloodPressureSystolic: 90,
      bloodPressureDiastolic: 60,
      heartRate: 95,
      respiratoryRate: 22,
      symptoms: ['寒战', '出汗'],
      allergies: ['青霉素'],
      skinFindings: ['皮疹', '瘙痒'],
      notes: '患者主诉不适',
      assessmentId: 'NA001'
    };

    expect(nursing.patientId).toBe('P001');
    expect(nursing.temperature).toBe(38.8);
    expect(nursing.symptoms).toContain('寒战');
    expect(nursing.allergies).toContain('青霉素');
  });

  it('应支持最小必填字段', () => {
    const nursing: NursingAssessment = {
      patientId: 'P004',
      assessmentTime: '2026-04-01',
      symptoms: []
    };

    expect(nursing.patientId).toBe('P004');
    expect(nursing.symptoms).toEqual([]);
  });
});

describe('ADRSignal 类型', () => {
  it('应正确创建ADR信号对象', () => {
    const signal: ADRSignal = {
      id: 'SIG001',
      patientId: 'P001',
      patientName: '张三',
      medication: {
        patientId: 'P001',
        medicationName: '阿莫西林',
        startTime: '2026-04-01'
      },
      labAbnormality: {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 85,
        testTime: '2026-04-01'
      },
      nursingFinding: {
        patientId: 'P001',
        assessmentTime: '2026-04-01',
        symptoms: ['皮疹']
      },
      medicationScore: 7,
      labScore: 5,
      nursingScore: 4,
      totalScore: 16,
      severity: SignalSeverity.MEDIUM,
      detectionTime: new Date('2026-04-01T18:00:00'),
      timeWindowStart: new Date('2026-03-29T00:00:00'),
      timeWindowEnd: new Date('2026-04-01T23:59:59'),
      department: '呼吸内科',
      explanation: '疑似阿莫西林引起肝功能异常',
      status: 'detected'
    };

    expect(signal.id).toBe('SIG001');
    expect(signal.severity).toBe(SignalSeverity.MEDIUM);
    expect(signal.medicationScore).toBe(7);
    expect(signal.totalScore).toBe(16);
  });
});

describe('AlertCard 类型', () => {
  it('应正确创建告警卡片', () => {
    const signal: ADRSignal = {
      id: 'SIG001',
      patientId: 'P001',
      medication: {
        patientId: 'P001',
        medicationName: '阿莫西林',
        startTime: '2026-04-01'
      },
      labAbnormality: {
        patientId: 'P001',
        testName: 'ALT',
        testValue: 85,
        testTime: '2026-04-01'
      },
      nursingFinding: {
        patientId: 'P001',
        assessmentTime: '2026-04-01',
        symptoms: ['皮疹']
      },
      medicationScore: 7,
      labScore: 5,
      nursingScore: 4,
      totalScore: 16,
      severity: SignalSeverity.MEDIUM,
      detectionTime: '2026-04-01',
      timeWindowStart: '2026-03-29',
      timeWindowEnd: '2026-04-01',
      status: 'detected'
    };

    const alertCard: AlertCard = {
      signal,
      generatedAt: new Date('2026-04-01T18:00:00'),
      reportType: 'individual',
      htmlContent: '<html>...</html>'
    };

    expect(alertCard.signal.id).toBe('SIG001');
    expect(alertCard.reportType).toBe('individual');
  });
});

describe('TriangleConfig 类型', () => {
  it('应正确创建三角配置对象', () => {
    const config: TriangleConfig = {
      timeWindowHours: 72,
      severityThresholds: {
        low: 5,
        medium: 10,
        high: 15,
        critical: 20
      },
      medicationThreshold: 3,
      labThreshold: 3,
      nursingThreshold: 3,
      minTriangleSides: 2
    };

    expect(config.timeWindowHours).toBe(72);
    expect(config.severityThresholds.medium).toBe(10);
    expect(config.minTriangleSides).toBe(2);
  });
});

describe('RuleResult 类型', () => {
  it('应正确创建规则结果', () => {
    const result: RuleResult = {
      triggered: true,
      score: 8,
      reason: '时间相关性符合',
      details: {
        timeDiffHours: 24,
        dosageMatch: true
      }
    };

    expect(result.triggered).toBe(true);
    expect(result.score).toBe(8);
    expect(result.details?.timeDiffHours).toBe(24);
  });
});

describe('UnsupportedFormatError 类', () => {
  it('应正确抛出错误', () => {
    const error = new UnsupportedFormatError('.xyz');
    expect(error.name).toBe('UnsupportedFormatError');
    expect(error.message).toBe('Unsupported file format: .xyz');
    expect(error instanceof Error).toBe(true);
  });
});

describe('ValidationResult 类型', () => {
  it('应正确创建验证结果', () => {
    const result: ValidationResult = {
      valid: false,
      errors: [
        { field: 'patientId', message: '患者ID不能为空', code: 'REQUIRED' }
      ],
      warnings: [
        { field: 'medicationName', message: '药品名称格式不规范' }
      ]
    };

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBe(1);
    expect(result.warnings.length).toBe(1);
  });
});
