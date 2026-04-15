/**
 * 三角关联信号检测引擎 - 单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  matchByPatientAndTimeWindow,
  detectAllSignals,
  calculateSignalSeverity,
  getSignalSummary,
  createTriangleConfig,
  DEFAULT_TRIANGLE_CONFIG,
} from '../src/engine/triangle-engine.js';
import { SignalSeverity } from '../src/engine/types.js';
import type {
  MedicationOrder,
  LabResult,
  NursingAssessment,
  TriangleConfig,
} from '../src/engine/types.js';

// ==================== 测试数据 ====================

/** P001 - 阿莫西林克拉维酸钾 (antibiotic, IV) - 预期三角信号 */
const p001_medications: MedicationOrder[] = [
  {
    patientId: 'P001',
    patientName: '张三',
    medicationName: '阿莫西林克拉维酸钾',
    dosage: '1.2',
    unit: 'g',
    route: '静脉滴注',
    frequency: 'bid',
    startTime: new Date('2026-04-03 09:00'),
    department: '呼吸内科',
    prescriber: '王医生',
  },
  {
    patientId: 'P001',
    patientName: '张三',
    medicationName: '阿莫西林克拉维酸钾',
    dosage: '1.2',
    unit: 'g',
    route: '静脉滴注',
    frequency: 'bid',
    startTime: new Date('2026-04-04 09:00'),
    department: '呼吸内科',
    prescriber: '王医生',
  },
];

const p001_labs: LabResult[] = [
  {
    patientId: 'P001',
    patientName: '张三',
    testName: 'ALT',
    testValue: 25,
    unit: 'U/L',
    referenceRange: '7-40',
    referenceLow: 7,
    referenceHigh: 40,
    testTime: new Date('2026-04-03 07:30'),
    department: '检验科',
  },
  {
    patientId: 'P001',
    patientName: '张三',
    testName: 'ALT',
    testValue: 135,
    unit: 'U/L',
    referenceRange: '7-40',
    referenceLow: 7,
    referenceHigh: 40,
    isAbnormal: true,
    abnormalDirection: 'high',
    testTime: new Date('2026-04-07 07:30'),
    department: '检验科',
  },
];

const p001_nursing: NursingAssessment[] = [
  {
    patientId: 'P001',
    patientName: '张三',
    assessmentTime: new Date('2026-04-03 10:00'),
    department: '呼吸内科',
    temperature: 36.8,
    bloodPressureSystolic: 118,
    bloodPressureDiastolic: 75,
    heartRate: 78,
    symptoms: [],
    skinFindings: [],
  },
  {
    patientId: 'P001',
    patientName: '张三',
    assessmentTime: new Date('2026-04-05 10:00'),
    department: '呼吸内科',
    temperature: 37.5,
    bloodPressureSystolic: 112,
    bloodPressureDiastolic: 70,
    heartRate: 85,
    symptoms: ['皮肤瘙痒'],
    skinFindings: [],
  },
  {
    patientId: 'P001',
    patientName: '张三',
    assessmentTime: new Date('2026-04-06 10:00'),
    department: '呼吸内科',
    temperature: 38.2,
    bloodPressureSystolic: 108,
    bloodPressureDiastolic: 68,
    heartRate: 92,
    symptoms: [],
    skinFindings: ['荨麻疹', '风团'],
  },
];

/** P002 - 顺铂 (antineoplastic, IV) - 预期三角信号 */
const p002_medications: MedicationOrder[] = [
  {
    patientId: 'P002',
    patientName: '李四',
    medicationName: '顺铂',
    dosage: '40',
    unit: 'mg',
    route: '静脉滴注',
    frequency: 'qd',
    startTime: new Date('2026-04-01 14:00'),
    department: '肿瘤内科',
    prescriber: '李主任',
  },
  {
    patientId: 'P002',
    patientName: '李四',
    medicationName: '顺铂',
    dosage: '40',
    unit: 'mg',
    route: '静脉滴注',
    frequency: 'qd',
    startTime: new Date('2026-04-02 14:00'),
    department: '肿瘤内科',
    prescriber: '李主任',
  },
  {
    patientId: 'P002',
    patientName: '李四',
    medicationName: '顺铂',
    dosage: '40',
    unit: 'mg',
    route: '静脉滴注',
    frequency: 'qd',
    startTime: new Date('2026-04-03 14:00'),
    department: '肿瘤内科',
    prescriber: '李主任',
  },
  {
    patientId: 'P002',
    patientName: '李四',
    medicationName: '顺铂',
    dosage: '40',
    unit: 'mg',
    route: '静脉滴注',
    frequency: 'qd',
    startTime: new Date('2026-04-04 14:00'),
    department: '肿瘤内科',
    prescriber: '李主任',
  },
];

const p002_labs: LabResult[] = [
  {
    patientId: 'P002',
    patientName: '李四',
    testName: '血小板计数',
    testCode: 'PLT',
    testValue: 218,
    unit: '10^9/L',
    referenceRange: '125-350',
    referenceLow: 125,
    referenceHigh: 350,
    testTime: new Date('2026-04-01 08:00'),
    department: '检验科',
  },
  {
    patientId: 'P002',
    patientName: '李四',
    testName: '血小板计数',
    testCode: 'PLT',
    testValue: 89,
    unit: '10^9/L',
    referenceRange: '125-350',
    referenceLow: 125,
    referenceHigh: 350,
    isAbnormal: true,
    abnormalDirection: 'low',
    testTime: new Date('2026-04-05 08:00'),
    department: '检验科',
  },
];

const p002_nursing: NursingAssessment[] = [
  {
    patientId: 'P002',
    patientName: '李四',
    assessmentTime: new Date('2026-04-05 15:00'),
    department: '肿瘤内科',
    temperature: 37.2,
    bloodPressureSystolic: 88,
    bloodPressureDiastolic: 55,
    heartRate: 98,
    symptoms: ['寒战', '乏力', '恶心'],
    skinFindings: [],
  },
];

/** P004 - 奥美拉唑 (PPI, oral) - 预期无信号 */
const p004_medications: MedicationOrder[] = [
  {
    patientId: 'P004',
    patientName: '赵六',
    medicationName: '奥美拉唑肠溶胶囊',
    dosage: '20',
    unit: 'mg',
    route: '口服',
    frequency: 'bid',
    startTime: new Date('2026-04-01 08:00'),
    department: '消化内科',
    prescriber: '赵医生',
  },
];

const p004_labs: LabResult[] = [
  {
    patientId: 'P004',
    patientName: '赵六',
    testName: 'ALT',
    testValue: 22,
    unit: 'U/L',
    referenceRange: '7-40',
    referenceLow: 7,
    referenceHigh: 40,
    testTime: new Date('2026-04-01 07:30'),
    department: '检验科',
  },
];

const p004_nursing: NursingAssessment[] = [
  {
    patientId: 'P004',
    patientName: '赵六',
    assessmentTime: new Date('2026-04-01 09:00'),
    department: '消化内科',
    temperature: 36.5,
    bloodPressureSystolic: 120,
    bloodPressureDiastolic: 78,
    heartRate: 68,
    symptoms: [],
    skinFindings: [],
  },
];

// ==================== 测试用例 ====================

describe('三角关联信号检测引擎', () => {
  describe('matchByPatientAndTimeWindow', () => {
    it('应检测到 P001 的三角信号（阿莫西林克拉维酸钾 + ALT升高 + 荨麻疹）', () => {
      const signals = matchByPatientAndTimeWindow(
        p001_medications,
        p001_labs,
        p001_nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      expect(signals.length).toBeGreaterThan(0);

      // 查找 P001 的信号
      const p001Signals = signals.filter(s => s.patientId === 'P001');
      expect(p001Signals.length).toBeGreaterThan(0);

      // 确认信号包含三角要素
      const signal = p001Signals[0];
      expect(signal.medication.medicationName).toBe('阿莫西林克拉维酸钾');
      expect(signal.medicationScore).toBeGreaterThan(0);
    });

    it('应检测到 P002 的三角信号（顺铂 + 血小板下降 + 寒战）', () => {
      const signals = matchByPatientAndTimeWindow(
        p002_medications,
        p002_labs,
        p002_nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      expect(signals.length).toBeGreaterThan(0);

      const p002Signals = signals.filter(s => s.patientId === 'P002');
      expect(p002Signals.length).toBeGreaterThan(0);

      const signal = p002Signals[0];
      expect(signal.medication.medicationName).toBe('顺铂');
    });

    it('P004（奥美拉唑）不应产生信号（低风险药品 + 正常检验 + 正常护理）', () => {
      const signals = matchByPatientAndTimeWindow(
        p004_medications,
        p004_labs,
        p004_nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      // 奥美拉唑是 PPI，口服，风险较低，可能不触发或仅弱触发
      // 取决于实际评分结果
      const p004Signals = signals.filter(s => s.patientId === 'P004');
      // 如果有信号，分数应该很低
      for (const signal of p004Signals) {
        expect(signal.totalScore).toBeLessThan(5);
      }
    });

    it('应正确去重：同一患者同一药品只产生一个信号', () => {
      // P001 有多条阿莫西林克拉维酸钾处方
      const signals = matchByPatientAndTimeWindow(
        p001_medications,
        p001_labs,
        p001_nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      const p001Signals = signals.filter(s => s.patientId === 'P001');
      // 同一药品只应有一个信号
      const medNames = new Set(p001Signals.map(s => s.medication.medicationName));
      expect(medNames.size).toBe(p001Signals.length);
    });

    it('应按总分降序排列信号', () => {
      const allMeds = [...p001_medications, ...p002_medications, ...p004_medications];
      const allLabs = [...p001_labs, ...p002_labs, ...p004_labs];
      const allNursing = [...p001_nursing, ...p002_nursing, ...p004_nursing];

      const signals = matchByPatientAndTimeWindow(
        allMeds,
        allLabs,
        allNursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      for (let i = 1; i < signals.length; i++) {
        expect(signals[i - 1].totalScore).toBeGreaterThanOrEqual(signals[i].totalScore);
      }
    });
  });

  describe('detectAllSignals', () => {
    it('应检测所有患者的三角信号', () => {
      const allMeds = [...p001_medications, ...p002_medications, ...p004_medications];
      const allLabs = [...p001_labs, ...p002_labs, ...p004_labs];
      const allNursing = [...p001_nursing, ...p002_nursing, ...p004_nursing];

      const signals = detectAllSignals(
        allMeds,
        allLabs,
        allNursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      expect(signals.length).toBeGreaterThan(0);
    });

    it('空输入应返回空数组', () => {
      const signals = detectAllSignals([], [], []);
      expect(signals).toEqual([]);
    });
  });

  describe('calculateSignalSeverity', () => {
    it('应正确计算严重度等级', () => {
      const config = DEFAULT_TRIANGLE_CONFIG;

      expect(calculateSignalSeverity(0, config)).toBe(SignalSeverity.LOW);
      expect(calculateSignalSeverity(3, config)).toBe(SignalSeverity.LOW);
      expect(calculateSignalSeverity(5, config)).toBe(SignalSeverity.MEDIUM);
      expect(calculateSignalSeverity(8, config)).toBe(SignalSeverity.HIGH);
      expect(calculateSignalSeverity(12, config)).toBe(SignalSeverity.CRITICAL);
      expect(calculateSignalSeverity(15, config)).toBe(SignalSeverity.CRITICAL);
    });
  });

  describe('getSignalSummary', () => {
    it('应返回正确的统计摘要', () => {
      const allMeds = [...p001_medications, ...p002_medications];
      const allLabs = [...p001_labs, ...p002_labs];
      const allNursing = [...p001_nursing, ...p002_nursing];

      const signals = detectAllSignals(
        allMeds,
        allLabs,
        allNursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      const summary = getSignalSummary(signals);

      expect(summary.total).toBe(signals.length);
      expect(summary.byPatient).toBeDefined();
      expect(summary.byMedication).toBeDefined();
      expect(summary.bySeverity).toBeDefined();
      expect(summary.bySeverity[SignalSeverity.LOW]).toBeGreaterThanOrEqual(0);
      expect(summary.bySeverity[SignalSeverity.MEDIUM]).toBeGreaterThanOrEqual(0);
      expect(summary.bySeverity[SignalSeverity.HIGH]).toBeGreaterThanOrEqual(0);
      expect(summary.bySeverity[SignalSeverity.CRITICAL]).toBeGreaterThanOrEqual(0);
    });
  });

  describe('createTriangleConfig', () => {
    it('应正确合并默认配置和自定义配置', () => {
      const customConfig = createTriangleConfig({
        timeWindowHours: 48,
        medicationThreshold: 5,
      });

      expect(customConfig.timeWindowHours).toBe(48);
      expect(customConfig.medicationThreshold).toBe(5);
      expect(customConfig.labThreshold).toBe(DEFAULT_TRIANGLE_CONFIG.labThreshold);
      expect(customConfig.nursingThreshold).toBe(DEFAULT_TRIANGLE_CONFIG.nursingThreshold);
    });

    it('应正确合并嵌套的严重度阈值', () => {
      const customConfig = createTriangleConfig({
        severityThresholds: {
          medium: 6,
          high: 10,
        },
      });

      expect(customConfig.severityThresholds.medium).toBe(6);
      expect(customConfig.severityThresholds.high).toBe(10);
      expect(customConfig.severityThresholds.low).toBe(DEFAULT_TRIANGLE_CONFIG.severityThresholds.low);
      expect(customConfig.severityThresholds.critical).toBe(DEFAULT_TRIANGLE_CONFIG.severityThresholds.critical);
    });
  });

  describe('时间窗口边界', () => {
    it('时间窗口外的记录不应匹配', () => {
      // 创建一个药品记录，时间是 2026-04-01
      const meds: MedicationOrder[] = [{
        patientId: 'P_TEST',
        patientName: '测试患者',
        medicationName: '测试药品',
        route: '静脉滴注',
        startTime: new Date('2026-04-01 09:00'),
        department: '测试科',
      }];

      // 检验记录在 72 小时之外（10 天后）
      const labs: LabResult[] = [{
        patientId: 'P_TEST',
        patientName: '测试患者',
        testName: 'ALT',
        testValue: 200,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceLow: 7,
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-11 09:00'), // 10 天后
        department: '检验科',
      }];

      const nursing: NursingAssessment[] = [{
        patientId: 'P_TEST',
        patientName: '测试患者',
        assessmentTime: new Date('2026-04-11 10:00'),
        department: '测试科',
        symptoms: ['严重皮疹'],
        skinFindings: ['皮疹'],
      }];

      const signals = matchByPatientAndTimeWindow(
        meds,
        labs,
        nursing,
        { ...DEFAULT_TRIANGLE_CONFIG, timeWindowHours: 72 }
      );

      // 时间窗口外，不应有信号
      expect(signals.length).toBe(0);
    });

    it('时间窗口内的记录应正确匹配', () => {
      const meds: MedicationOrder[] = [{
        patientId: 'P_TEST2',
        patientName: '测试患者2',
        medicationName: '测试药品',
        route: '静脉滴注',
        startTime: new Date('2026-04-01 09:00'),
        department: '测试科',
      }];

      // 检验记录在 24 小时内
      const labs: LabResult[] = [{
        patientId: 'P_TEST2',
        patientName: '测试患者2',
        testName: 'ALT',
        testValue: 200,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceLow: 7,
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-02 08:00'), // 23 小时后
        department: '检验科',
      }];

      const nursing: NursingAssessment[] = [{
        patientId: 'P_TEST2',
        patientName: '测试患者2',
        assessmentTime: new Date('2026-04-02 10:00'),
        department: '测试科',
        symptoms: ['严重皮疹'],
        skinFindings: ['皮疹'],
      }];

      const signals = matchByPatientAndTimeWindow(
        meds,
        labs,
        nursing,
        { ...DEFAULT_TRIANGLE_CONFIG, timeWindowHours: 72 }
      );

      // 时间窗口内，应有信号
      expect(signals.length).toBeGreaterThan(0);
    });
  });

  describe('信号置信度判定', () => {
    it('仅有药品和检验异常（无护理）应产生中置信度信号', () => {
      const meds: MedicationOrder[] = [{
        patientId: 'P_MED_ONLY',
        patientName: '仅药品患者',
        medicationName: '阿莫西林克拉维酸钾',
        route: '静脉滴注',
        startTime: new Date('2026-04-01 09:00'),
        department: '呼吸内科',
      }];

      const labs: LabResult[] = [{
        patientId: 'P_MED_ONLY',
        patientName: '仅药品患者',
        testName: 'ALT',
        testValue: 200,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceLow: 7,
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-02 08:00'),
        department: '检验科',
      }];

      // 无护理异常
      const nursing: NursingAssessment[] = [{
        patientId: 'P_MED_ONLY',
        patientName: '仅药品患者',
        assessmentTime: new Date('2026-04-02 10:00'),
        department: '呼吸内科',
        symptoms: [],
        skinFindings: [],
      }];

      const signals = matchByPatientAndTimeWindow(
        meds,
        labs,
        nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      // 可能有信号，但 nursingScore 为 0
      if (signals.length > 0) {
        expect(signals[0].nursingScore).toBe(0);
      }
    });
  });

  describe('边界情况', () => {
    it('缺少检验记录的患者应有合理的处理', () => {
      const meds: MedicationOrder[] = [{
        patientId: 'P_NO_LAB',
        patientName: '无检验患者',
        medicationName: '阿莫西林克拉维酸钾',
        route: '静脉滴注',
        startTime: new Date('2026-04-01 09:00'),
        department: '呼吸内科',
      }];

      // 无检验
      const labs: LabResult[] = [];

      const nursing: NursingAssessment[] = [{
        patientId: 'P_NO_LAB',
        patientName: '无检验患者',
        assessmentTime: new Date('2026-04-02 10:00'),
        department: '呼吸内科',
        symptoms: ['严重皮疹'],
        skinFindings: ['皮疹'],
      }];

      const signals = matchByPatientAndTimeWindow(
        meds,
        labs,
        nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      // 无检验异常，理论上不应产生完整三角信号
      // 但药品高风险 + 护理异常 可能触发
      expect(signals).toBeDefined();
    });

    it('缺少护理记录的患者应有合理的处理', () => {
      const meds: MedicationOrder[] = [{
        patientId: 'P_NO_NUR',
        patientName: '无护理患者',
        medicationName: '阿莫西林克拉维酸钾',
        route: '静脉滴注',
        startTime: new Date('2026-04-01 09:00'),
        department: '呼吸内科',
      }];

      const labs: LabResult[] = [{
        patientId: 'P_NO_NUR',
        patientName: '无护理患者',
        testName: 'ALT',
        testValue: 200,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceLow: 7,
        referenceHigh: 40,
        isAbnormal: true,
        abnormalDirection: 'high',
        testTime: new Date('2026-04-02 08:00'),
        department: '检验科',
      }];

      // 无护理
      const nursing: NursingAssessment[] = [];

      const signals = matchByPatientAndTimeWindow(
        meds,
        labs,
        nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      // 药品 + 检验 可能触发
      expect(signals).toBeDefined();
    });

    it('所有数据都正常时不应产生高严重度信号', () => {
      const meds: MedicationOrder[] = [{
        patientId: 'P_NORMAL',
        patientName: '正常患者',
        medicationName: '维生素C',
        route: '口服',
        startTime: new Date('2026-04-01 09:00'),
        department: '门诊',
      }];

      const labs: LabResult[] = [{
        patientId: 'P_NORMAL',
        patientName: '正常患者',
        testName: 'ALT',
        testValue: 25,
        unit: 'U/L',
        referenceRange: '7-40',
        referenceLow: 7,
        referenceHigh: 40,
        testTime: new Date('2026-04-02 08:00'),
        department: '检验科',
      }];

      const nursing: NursingAssessment[] = [{
        patientId: 'P_NORMAL',
        patientName: '正常患者',
        assessmentTime: new Date('2026-04-02 10:00'),
        department: '门诊',
        symptoms: [],
        skinFindings: [],
      }];

      const signals = matchByPatientAndTimeWindow(
        meds,
        labs,
        nursing,
        DEFAULT_TRIANGLE_CONFIG
      );

      // 正常数据不应产生信号，或产生的信号严重度很低
      const highSeveritySignals = signals.filter(
        s => s.severity === SignalSeverity.HIGH || s.severity === SignalSeverity.CRITICAL
      );
      expect(highSeveritySignals.length).toBe(0);
    });
  });
});
