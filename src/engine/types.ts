/**
 * 药品不良反应三角信号预警系统 - 核心类型定义
 */

// 严重度等级枚举
export enum SignalSeverity {
  LOW = 'low',           // 轻度
  MEDIUM = 'medium',     // 中度
  HIGH = 'high',         // 重度
  CRITICAL = 'critical'  // 危重
}

// 规则检查结果
export interface RuleResult {
  triggered: boolean;
  score: number;
  reason: string;
  details?: Record<string, unknown>;
}

// 处方记录
export interface MedicationOrder {
  patientId: string;
  patientName?: string;
  medicationName: string;
  medicationCode?: string;
  dosage?: string;
  unit?: string;
  route?: string;         // 给药途径：口服/静脉/肌注等
  frequency?: string;
  startTime: Date | string;
  endTime?: Date | string;
  department?: string;
  prescriber?: string;
  orderId?: string;
}

// 检验结果
export interface LabResult {
  patientId: string;
  patientName?: string;
  testName: string;
  testCode?: string;
  testValue: number | string;
  unit?: string;
  referenceRange?: string;
  referenceLow?: number;
  referenceHigh?: number;
  isAbnormal?: boolean;   // 是否异常（由系统判断）
  abnormalDirection?: 'high' | 'low' | 'normal';
  specimenType?: string;
  testTime: Date | string;
  department?: string;
  labId?: string;
}

// 护理评估记录
export interface NursingAssessment {
  patientId: string;
  patientName?: string;
  assessmentTime: Date | string;
  department?: string;
  assessor?: string;
  temperature?: number;          // 体温（℃）
  bloodPressureSystolic?: number; // 收缩压（mmHg）
  bloodPressureDiastolic?: number; // 舒张压（mmHg）
  heartRate?: number;           // 心率（次/分）
  respiratoryRate?: number;     // 呼吸频率（次/分）
  symptoms: string[];           // 症状关键词列表
  allergies?: string[];          // 过敏史
  skinFindings?: string[];      // 皮肤表现：皮疹/瘙痒/红肿等
  notes?: string;
  assessmentId?: string;
}

// ADR信号上下文（三角关联引擎使用）
export interface ADRSignalContext {
  medications: MedicationOrder[];
  labs: LabResult[];
  nursingRecords: NursingAssessment[];
}

// ADR信号
export interface ADRSignal {
  id: string;
  patientId: string;
  patientName?: string;
  // 三角要素
  medication: MedicationOrder;
  labAbnormality: LabResult;
  nursingFinding: NursingAssessment;
  // 信号评分
  medicationScore: number;
  labScore: number;
  nursingScore: number;
  totalScore: number;
  severity: SignalSeverity;
  // 时间和科室
  detectionTime: Date | string;
  timeWindowStart: Date | string;
  timeWindowEnd: Date | string;
  department?: string;
  // 说明
  explanation?: string;
  // 状态
  status: 'detected' | 'confirmed' | 'ruled_out' | 'pending';
}

// 告警卡片
export interface AlertCard {
  signal: ADRSignal;
  generatedAt: Date | string;
  reportType: 'individual' | 'summary';
  htmlContent?: string;
}

// 三角配置
export interface TriangleConfig {
  timeWindowHours: number;       // 时间窗口（小时），默认72小时
  severityThresholds: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
  medicationThreshold: number;   // 药品可疑度阈值
  labThreshold: number;          // 检验异常阈值
  nursingThreshold: number;      // 护理体征阈值
  minTriangleSides: number;      // 最小三角边数（触发信号所需的最少条件数）
}

// 字段映射配置
export interface FieldMappingConfig {
  medication?: Record<string, string>;
  lab?: Record<string, string>;
  nursing?: Record<string, string>;
}

// 规则接口
export interface MedicationRule {
  id: string;
  name: string;
  description?: string;
  check: (order: MedicationOrder, context: ADRSignalContext) => RuleResult;
}

export interface LabThresholdRule {
  id: string;
  testName: string;
  testCode?: string;
  operator: '>' | '<' | '>=' | '<=' | 'range';
  value: number;
  valueHigh?: number;  // range 类型使用
  weight: number;
  description?: string;
}

export interface NursingRule {
  id: string;
  name: string;
  type: 'vital_sign' | 'symptom' | 'skin_finding' | 'allergy';
  condition: Record<string, unknown>;
  weight: number;
  description?: string;
}

// 加载器错误类型
export class UnsupportedFormatError extends Error {
  constructor(format: string) {
    super(`Unsupported file format: ${format}`);
    this.name = 'UnsupportedFormatError';
  }
}

// 验证结果
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ValidationWarning {
  field: string;
  message: string;
}
