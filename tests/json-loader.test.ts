/**
 * JSON 数据加载器单元测试
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from 'fs';
import { resolve } from 'path';
import { loadJSON, loadMedicationJSON, loadLabJSON, loadNursingJSON } from '../src/data/json-loader.js';
import { FieldMappingConfig } from '../src/engine/types.js';

// 测试数据目录
const TEST_DIR = resolve(import.meta.dirname, 'test-data-json');

// 默认空配置（数据已使用标准字段名时）
const emptyConfig: FieldMappingConfig = {};

beforeEach(() => {
  if (!existsSync(TEST_DIR)) {
    mkdirSync(TEST_DIR, { recursive: true });
  }
});

afterEach(() => {
  // 清理测试文件
  const testFiles = [
    'medication.json',
    'lab.json',
    'nursing.json',
    'nested-data.json',
    'empty.json',
    'invalid.json'
  ];

  for (const file of testFiles) {
    const filePath = resolve(TEST_DIR, file);
    try {
      unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
});

describe('loadJSON', () => {
  describe('基本解析', () => {
    it('应正确解析 JSON 数组格式', async () => {
      const data = [
        { patientId: 'P001', medicationName: '阿莫西林', route: '口服' },
        { patientId: 'P002', medicationName: '头孢克肟', route: '静脉' }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), emptyConfig, 'medication');

      expect(result).toHaveLength(2);
      expect(result[0].patientId).toBe('P001');
      expect(result[0].medicationName).toBe('阿莫西林');
    });

    it('应正确解析 { data: [...] } 嵌套格式', async () => {
      const data = {
        total: 2,
        data: [
          { patientId: 'P001', medicationName: '阿莫西林' },
          { patientId: 'P002', medicationName: '头孢克肟' }
        ]
      };
      writeFileSync(resolve(TEST_DIR, 'nested-data.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'nested-data.json'), emptyConfig, 'medication');

      expect(result).toHaveLength(2);
      expect(result[0].patientId).toBe('P001');
    });

    it('应正确处理自定义 dataPath', async () => {
      const data = {
        records: [
          { patientId: 'P001', medicationName: '阿莫西林' }
        ],
        meta: { source: 'test' }
      };
      writeFileSync(resolve(TEST_DIR, 'nested-data.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'nested-data.json'), emptyConfig, 'medication', { dataPath: 'records' });

      expect(result).toHaveLength(1);
      expect(result[0].patientId).toBe('P001');
    });

    it('dataPath 不存在时应将整个对象作为单条记录', async () => {
      const data = {
        patientId: 'P001',
        medicationName: '阿莫西林',
        dosage: '500mg'
      };
      writeFileSync(resolve(TEST_DIR, 'nested-data.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'nested-data.json'), emptyConfig, 'medication');

      expect(result).toHaveLength(1);
      expect(result[0].patientId).toBe('P001');
    });

    it('应正确处理空数组', async () => {
      writeFileSync(resolve(TEST_DIR, 'empty.json'), JSON.stringify([]));

      const result = await loadJSON(resolve(TEST_DIR, 'empty.json'), emptyConfig, 'medication');

      expect(result).toHaveLength(0);
    });

    it('应正确推断数字字段类型', async () => {
      const data = [
        { patientId: 'P001', age: 45, temperature: 36.5 },
        { patientId: 'P002', age: 50, temperature: 37.0 }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), emptyConfig, 'medication');

      expect(typeof result[0].age).toBe('number');
      expect(result[0].age).toBe(45);
      expect(typeof result[0].temperature).toBe('number');
    });

    it('应正确推断日期字段类型', async () => {
      const data = [
        { patientId: 'P001', startTime: '2024-01-01T08:00:00Z' },
        { patientId: 'P002', startTime: '2024-01-02T09:30:00Z' }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), emptyConfig, 'medication');

      expect(result[0].startTime).toContain('2024-01-01');
    });

    it('应正确应用字段映射', async () => {
      const data = [
        { pat_id: 'P001', med_name: '阿莫西林', route: '口服' }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const config: FieldMappingConfig = {
        medication: {
          pat_id: 'patientId',
          med_name: 'medicationName'
        }
      };

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), config, 'medication');

      expect(result[0].patientId).toBe('P001');
      expect(result[0].medicationName).toBe('阿莫西林');
    });

    it('应正确处理 null 和空值', async () => {
      const data = [
        { patientId: 'P001', medicationName: null, dosage: '' },
        { patientId: 'P002', medicationName: '头孢', dosage: '100mg' }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), emptyConfig, 'medication');

      expect(result[0].medicationName).toBeNull();
      expect(result[0].dosage).toBeNull();
      expect(result[1].medicationName).toBe('头孢');
    });

    it('应跳过非对象记录', async () => {
      const data = [
        { patientId: 'P001', medicationName: '阿莫西林' },
        null,
        { patientId: 'P002', medicationName: '头孢' }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), emptyConfig, 'medication');

      expect(result).toHaveLength(2);
    });

    it('应在 JSON 解析失败时抛出错误', async () => {
      writeFileSync(resolve(TEST_DIR, 'invalid.json'), '{ invalid json }');

      await expect(loadJSON(resolve(TEST_DIR, 'invalid.json'), emptyConfig, 'medication'))
        .rejects.toThrow('JSON 解析失败');
    });

    it('未映射的字段应保留为 _orig_ 前缀', async () => {
      const data = [
        { patientId: 'P001', patientName: '张三', extraField: 'extraValue' }
      ];
      writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

      const config: FieldMappingConfig = {
        medication: {
          patientId: 'patientId',
          patientName: 'patientName'
          // extraField 未包含在映射中
        }
      };

      const result = await loadJSON(resolve(TEST_DIR, 'medication.json'), config, 'medication');

      expect(result[0].patientId).toBe('P001');
      expect(result[0].patientName).toBe('张三');
      expect(result[0]._orig_extraField).toBe('extraValue');
    });
  });
});

describe('loadMedicationJSON', () => {
  it('应正确加载处方 JSON 文件', async () => {
    const data = [
      {
        patientId: 'P001',
        patientName: '张三',
        medicationName: '阿莫西林',
        dosage: '500mg',
        route: '口服',
        startTime: '2024-01-01T08:00:00Z'
      }
    ];
    writeFileSync(resolve(TEST_DIR, 'medication.json'), JSON.stringify(data));

    const result = await loadMedicationJSON(resolve(TEST_DIR, 'medication.json'), emptyConfig);

    expect(result).toHaveLength(1);
    expect(result[0].patientId).toBe('P001');
    expect(result[0].patientName).toBe('张三');
    expect(result[0].medicationName).toBe('阿莫西林');
  });
});

describe('loadLabJSON', () => {
  it('应正确加载检验 JSON 文件', async () => {
    const data = [
      {
        patientId: 'P001',
        patientName: '张三',
        testName: 'ALT',
        testValue: 85,
        unit: 'U/L',
        referenceRange: '9-50',
        testTime: '2024-01-01T10:00:00Z'
      }
    ];
    writeFileSync(resolve(TEST_DIR, 'lab.json'), JSON.stringify(data));

    const result = await loadLabJSON(resolve(TEST_DIR, 'lab.json'), emptyConfig);

    expect(result).toHaveLength(1);
    expect(result[0].patientId).toBe('P001');
    expect(result[0].testName).toBe('ALT');
    expect(typeof result[0].testValue).toBe('number');
  });
});

describe('loadNursingJSON', () => {
  it('应正确加载护理 JSON 文件', async () => {
    const data = [
      {
        patientId: 'P001',
        patientName: '张三',
        assessmentTime: '2024-01-01T08:00:00Z',
        temperature: 37.2,
        bloodPressureSystolic: 120,
        bloodPressureDiastolic: 80,
        symptoms: ['头痛', '乏力']
      }
    ];
    writeFileSync(resolve(TEST_DIR, 'nursing.json'), JSON.stringify(data));

    const result = await loadNursingJSON(resolve(TEST_DIR, 'nursing.json'), emptyConfig);

    expect(result).toHaveLength(1);
    expect(result[0].patientId).toBe('P001');
    expect(result[0].temperature).toBe(37.2);
    expect(result[0].bloodPressureSystolic).toBe(120);
  });
});