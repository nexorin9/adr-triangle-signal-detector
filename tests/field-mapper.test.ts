/**
 * 字段映射器单元测试
 */

import { describe, it, expect } from 'vitest';
import {
  applyFieldMapping,
  validateMappingConfig,
  getMappedFields,
} from '../src/data/field-mapper.js';
import { FieldMappingConfig } from '../src/engine/types.js';
import {
  defaultMedicationMapping,
  defaultLabMapping,
  defaultNursingMapping,
  defaultFieldMappings,
} from '../src/data/default-mappings.js';

describe('applyFieldMapping', () => {
  it('should map source columns to target fields', () => {
    const record = {
      '患者ID': 'P001',
      '患者姓名': '张三',
      '药品名称': '阿莫西林',
      '剂量': '500mg',
    };

    const mapping: FieldMappingConfig = {
      medication: {
        '患者ID': 'patientId',
        '患者姓名': 'patientName',
        '药品名称': 'medicationName',
        '剂量': 'dosage',
      },
    };

    const result = applyFieldMapping(record, mapping, 'medication');

    expect(result.patientId).toBe('P001');
    expect(result.patientName).toBe('张三');
    expect(result.medicationName).toBe('阿莫西林');
    expect(result.dosage).toBe('500mg');
  });

  it('should preserve unmapped fields with _orig_ prefix', () => {
    const record = {
      '患者ID': 'P001',
      '药品名称': '阿莫西林',
      '原始备注': '这是一条备注',
    };

    const mapping: FieldMappingConfig = {
      medication: {
        '患者ID': 'patientId',
        '药品名称': 'medicationName',
      },
    };

    const result = applyFieldMapping(record, mapping, 'medication');

    expect(result.patientId).toBe('P001');
    expect(result.medicationName).toBe('阿莫西林');
    expect(result._orig_原始备注).toBe('这是一条备注');
  });

  it('should return original record if no mapping for type exists', () => {
    const record = { patientId: 'P001', medicationName: '阿莫西林' };

    const mapping: FieldMappingConfig = {};

    const result = applyFieldMapping(record, mapping, 'medication');

    expect(result.patientId).toBe('P001');
    expect(result.medicationName).toBe('阿莫西林');
  });

  it('should work with default medication mapping', () => {
    const record = {
      '患者ID': 'P002',
      'patient_name': '李四',
      '药品名称': '头孢克洛',
      '给药途径': '口服',
      '开始时间': '2024-01-15',
    };

    const result = applyFieldMapping(record, defaultFieldMappings, 'medication');

    expect(result.patientId).toBe('P002');
    expect(result.patientName).toBe('李四');
    expect(result.medicationName).toBe('头孢克洛');
    expect(result.route).toBe('口服');
    expect(result.startTime).toBe('2024-01-15');
  });

  it('should work with default lab mapping', () => {
    const record = {
      '患者ID': 'P003',
      '检验项目': 'ALT',
      '检验结果': 85,
      '参考范围': '0-40',
      '检验时间': '2024-01-15 10:30',
    };

    const result = applyFieldMapping(record, defaultFieldMappings, 'lab');

    expect(result.patientId).toBe('P003');
    expect(result.testName).toBe('ALT');
    expect(result.testValue).toBe(85);
    expect(result.referenceRange).toBe('0-40');
    expect(result.testTime).toBe('2024-01-15 10:30');
  });

  it('should work with default nursing mapping', () => {
    const record = {
      '患者ID': 'P004',
      '体温': 38.5,
      '心率': 95,
      '收缩压': 110,
      '舒张压': 70,
      '症状': '发热,头痛',
      '过敏史': '青霉素',
    };

    const result = applyFieldMapping(record, defaultFieldMappings, 'nursing');

    expect(result.patientId).toBe('P004');
    expect(result.temperature).toBe(38.5);
    expect(result.heartRate).toBe(95);
    expect(result.bloodPressureSystolic).toBe(110);
    expect(result.bloodPressureDiastolic).toBe(70);
    expect(result.symptoms).toBe('发热,头痛');
    expect(result.allergies).toBe('青霉素');
  });

  it('should handle numeric values', () => {
    const record = {
      '患者ID': 'P005',
      '体温': '37.2',
    };

    const result = applyFieldMapping(record, defaultFieldMappings, 'nursing');

    expect(result.temperature).toBe('37.2');
  });
});

describe('validateMappingConfig', () => {
  it('should return true for valid config with mappings', () => {
    const config: FieldMappingConfig = {
      medication: { '患者ID': 'patientId' },
    };

    expect(validateMappingConfig(config)).toBe(true);
  });

  it('should return true for full default mapping', () => {
    expect(validateMappingConfig(defaultFieldMappings)).toBe(true);
  });

  it('should return false for empty config', () => {
    expect(validateMappingConfig({})).toBe(false);
  });

  it('should return false for null/undefined', () => {
    expect(validateMappingConfig(null as any)).toBe(false);
    expect(validateMappingConfig(undefined as any)).toBe(false);
  });

  it('should return false if mapping value is not an object', () => {
    const config = {
      medication: 'invalid' as any,
    };

    expect(validateMappingConfig(config)).toBe(false);
  });

  it('should return false if mapping contains empty source column', () => {
    const config: FieldMappingConfig = {
      medication: { '': 'patientId' },
    };

    expect(validateMappingConfig(config)).toBe(false);
  });

  it('should return false if mapping contains empty target field', () => {
    const config: FieldMappingConfig = {
      medication: { '患者ID': '' },
    };

    expect(validateMappingConfig(config)).toBe(false);
  });

  it('should return false if mapping has whitespace-only source', () => {
    const config: FieldMappingConfig = {
      medication: { '   ': 'patientId' },
    };

    expect(validateMappingConfig(config)).toBe(false);
  });

  it('should return false if mapping has whitespace-only target', () => {
    const config: FieldMappingConfig = {
      medication: { '患者ID': '   ' },
    };

    expect(validateMappingConfig(config)).toBe(false);
  });
});

describe('getMappedFields', () => {
  it('should return list of target fields for medication', () => {
    const config: FieldMappingConfig = {
      medication: {
        '患者ID': 'patientId',
        '患者姓名': 'patientName',
        '药品名称': 'medicationName',
      },
    };

    const fields = getMappedFields(config, 'medication');

    expect(fields).toContain('patientId');
    expect(fields).toContain('patientName');
    expect(fields).toContain('medicationName');
    expect(fields.length).toBe(3);
  });

  it('should return empty array if no mapping for type', () => {
    const config: FieldMappingConfig = {
      medication: { '患者ID': 'patientId' },
    };

    const fields = getMappedFields(config, 'lab');

    expect(fields.length).toBe(0);
  });

  it('should return empty array for empty config', () => {
    const fields = getMappedFields({}, 'medication');

    expect(fields.length).toBe(0);
  });

  it('should work with default mappings', () => {
    const medFields = getMappedFields(defaultFieldMappings, 'medication');
    const labFields = getMappedFields(defaultFieldMappings, 'lab');
    const nursingFields = getMappedFields(defaultFieldMappings, 'nursing');

    expect(medFields.length).toBeGreaterThan(10);
    expect(labFields.length).toBeGreaterThan(10);
    expect(nursingFields.length).toBeGreaterThan(10);

    expect(medFields).toContain('patientId');
    expect(labFields).toContain('patientId');
    expect(nursingFields).toContain('patientId');
  });
});
