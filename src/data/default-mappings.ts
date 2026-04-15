/**
 * 默认字段映射模板
 * 兼容国内HIS常见列名
 */

import { FieldMappingConfig } from '../engine/types.js';

/**
 * 默认处方字段映射（国内HIS常见列名 → 标准字段名）
 */
export const defaultMedicationMapping: Record<string, string> = {
  // 通用字段
  '患者ID': 'patientId',
  'patient_id': 'patientId',
  'PatientID': 'patientId',
  'Patient_Id': 'patientId',

  '患者姓名': 'patientName',
  'patient_name': 'patientName',
  'PatientName': 'patientName',
  '姓名': 'patientName',

  // 药品字段
  '药品名称': 'medicationName',
  '药品名': 'medicationName',
  'drug_name': 'medicationName',
  'DrugName': 'medicationName',
  '药物名称': 'medicationName',
  '药名': 'medicationName',
  '通用名': 'medicationName',

  '药品编码': 'medicationCode',
  'drug_code': 'medicationCode',
  'DrugCode': 'medicationCode',

  '规格': 'dosage',
  '剂量': 'dosage',
  'dosage': 'dosage',
  'Dosage': 'dosage',

  '单位': 'unit',
  'unit': 'unit',

  '给药途径': 'route',
  'route': 'route',
  'Route': 'route',
  '途径': 'route',
  '用药途径': 'route',

  '频率': 'frequency',
  'frequency': 'frequency',
  'Frequency': 'frequency',
  '频次': 'frequency',

  '开始时间': 'startTime',
  'start_time': 'startTime',
  'StartTime': 'startTime',
  '开方时间': 'startTime',
  '处方时间': 'startTime',

  '结束时间': 'endTime',
  'end_time': 'endTime',
  'EndTime': 'endTime',

  '科室': 'department',
  'department': 'department',
  'Department': 'department',
  '开方科室': 'department',
  '科室名称': 'department',

  '医生': 'prescriber',
  'prescriber': 'prescriber',
  'Prescriber': 'prescriber',
  '开方医生': 'prescriber',
  '医师': 'prescriber',

  '医嘱ID': 'orderId',
  'order_id': 'orderId',
  'OrderID': 'orderId',
  '处方号': 'orderId',
};

/**
 * 默认检验字段映射（国内HIS/LIS常见列名 → 标准字段名）
 */
export const defaultLabMapping: Record<string, string> = {
  // 通用字段
  '患者ID': 'patientId',
  'patient_id': 'patientId',
  'PatientID': 'patientId',
  'Patient_Id': 'patientId',

  '患者姓名': 'patientName',
  'patient_name': 'patientName',
  'PatientName': 'patientName',
  '姓名': 'patientName',

  // 检验字段
  '检验项目': 'testName',
  'test_name': 'testName',
  'TestName': 'testName',
  '项目名称': 'testName',
  '项目': 'testName',
  '检验名称': 'testName',

  '检验编码': 'testCode',
  'test_code': 'testCode',
  'TestCode': 'testCode',
  '项目编码': 'testCode',

  '检验结果': 'testValue',
  'test_value': 'testValue',
  'TestValue': 'testValue',
  '结果值': 'testValue',
  '结果': 'testValue',
  '测定值': 'testValue',

  '单位': 'unit',
  'unit': 'unit',

  '参考范围': 'referenceRange',
  'reference_range': 'referenceRange',
  'ReferenceRange': 'referenceRange',
  '正常范围': 'referenceRange',
  '参考值': 'referenceRange',

  '参考低值': 'referenceLow',
  'reference_low': 'referenceLow',
  '下限': 'referenceLow',

  '参考高值': 'referenceHigh',
  'reference_high': 'referenceHigh',
  '上限': 'referenceHigh',

  '是否异常': 'isAbnormal',
  'is_abnormal': 'isAbnormal',
  '异常': 'isAbnormal',
  '结果异常': 'isAbnormal',

  '异常方向': 'abnormalDirection',
  'abnormal_direction': 'abnormalDirection',
  '偏高偏低': 'abnormalDirection',

  '标本类型': 'specimenType',
  'specimen_type': 'specimenType',
  '标本': 'specimenType',

  '检验时间': 'testTime',
  'test_time': 'testTime',
  'TestTime': 'testTime',
  '报告时间': 'testTime',
  '测定时间': 'testTime',

  '科室': 'department',
  'department': 'department',

  '检验ID': 'labId',
  'lab_id': 'labId',
  'LabID': 'labId',
  '报告单号': 'labId',
};

/**
 * 默认护理字段映射（国内HIS护理记录常见列名 → 标准字段名）
 */
export const defaultNursingMapping: Record<string, string> = {
  // 通用字段
  '患者ID': 'patientId',
  'patient_id': 'patientId',
  'PatientID': 'patientId',
  'Patient_Id': 'patientId',

  '患者姓名': 'patientName',
  'patient_name': 'patientName',
  'PatientName': 'patientName',
  '姓名': 'patientName',

  // 护理评估字段
  '评估时间': 'assessmentTime',
  'assessment_time': 'assessmentTime',
  'AssessmentTime': 'assessmentTime',
  '记录时间': 'assessmentTime',
  '护理时间': 'assessmentTime',

  '科室': 'department',
  'department': 'department',

  '评估人': 'assessor',
  'assessor': 'assessor',
  'Assessor': 'assessor',
  '护士': 'assessor',
  '记录人': 'assessor',

  '体温': 'temperature',
  'temperature': 'temperature',
  'Temperature': 'temperature',
  'T': 'temperature',

  '收缩压': 'bloodPressureSystolic',
  'blood_pressure_systolic': 'bloodPressureSystolic',
  '血压收缩压': 'bloodPressureSystolic',
  'BP_S': 'bloodPressureSystolic',
  '收缩期血压': 'bloodPressureSystolic',

  '舒张压': 'bloodPressureDiastolic',
  'blood_pressure_diastolic': 'bloodPressureDiastolic',
  '血压舒张压': 'bloodPressureDiastolic',
  'BP_D': 'bloodPressureDiastolic',
  '舒张期血压': 'bloodPressureDiastolic',

  '心率': 'heartRate',
  'heart_rate': 'heartRate',
  'HeartRate': 'heartRate',
  'HR': 'heartRate',
  '脉搏': 'heartRate',

  '呼吸频率': 'respiratoryRate',
  'respiratory_rate': 'respiratoryRate',
  'RespiratoryRate': 'respiratoryRate',
  'RR': 'respiratoryRate',
  '呼吸': 'respiratoryRate',

  '症状': 'symptoms',
  'symptoms': 'symptoms',
  'Symptoms': 'symptoms',
  '症状描述': 'symptoms',
  '主诉': 'symptoms',

  '过敏史': 'allergies',
  'allergies': 'allergies',
  'Allergies': 'allergies',
  '过敏': 'allergies',
  '药物过敏': 'allergies',

  '皮肤表现': 'skinFindings',
  'skin_findings': 'skinFindings',
  'SkinFindings': 'skinFindings',
  '皮疹': 'skinFindings',
  '皮肤': 'skinFindings',

  '备注': 'notes',
  'notes': 'notes',
  'Notes': 'notes',
  '说明': 'notes',

  '评估ID': 'assessmentId',
  'assessment_id': 'assessmentId',
  'AssessmentID': 'assessmentId',
  '记录ID': 'assessmentId',
};

/**
 * 默认配置（完整配置对象）
 */
export const defaultFieldMappings: FieldMappingConfig = {
  medication: defaultMedicationMapping,
  lab: defaultLabMapping,
  nursing: defaultNursingMapping,
};

/**
 * 获取指定类型的默认映射
 * @param type 'medication' | 'lab' | 'nursing'
 * @returns 该类型的默认映射配置
 */
export function getDefaultMapping(
  type: 'medication' | 'lab' | 'nursing'
): Record<string, string> {
  switch (type) {
    case 'medication':
      return { ...defaultMedicationMapping };
    case 'lab':
      return { ...defaultLabMapping };
    case 'nursing':
      return { ...defaultNursingMapping };
  }
}
