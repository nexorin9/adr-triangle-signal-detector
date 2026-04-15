/**
 * 统一数据加载器单元测试
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadData, getAvailableSheets, isFormatSupported } from '../src/data/loader.js';
import { UnsupportedFormatError } from '../src/engine/types.js';
import { writeFileSync, unlinkSync, mkdirSync, rmdirSync, existsSync } from 'fs';
import { join } from 'path';

const TEST_DIR = join(process.cwd(), 'tests', 'temp-loader');

function setupTestDir() {
  if (!existsSync(TEST_DIR)) {
    mkdirSync(TEST_DIR, { recursive: true });
  }
}

function cleanupTestDir() {
  if (existsSync(TEST_DIR)) {
    try {
      const files = ['test.csv', 'test.xlsx', 'test.json', 'test.txt', 'test.unknown'];
      for (const file of files) {
        const path = join(TEST_DIR, file);
        if (existsSync(path)) {
          unlinkSync(path);
        }
      }
      rmdirSync(TEST_DIR);
    } catch {
      // ignore cleanup errors
    }
  }
}

beforeEach(() => {
  setupTestDir();
});

afterEach(() => {
  cleanupTestDir();
});

describe('isFormatSupported', () => {
  it('should return true for supported formats', () => {
    expect(isFormatSupported('data.csv')).toBe(true);
    expect(isFormatSupported('data.xlsx')).toBe(true);
    expect(isFormatSupported('data.xls')).toBe(true);
    expect(isFormatSupported('data.json')).toBe(true);
  });

  it('should return true for case-insensitive extensions', () => {
    expect(isFormatSupported('data.CSV')).toBe(true);
    expect(isFormatSupported('data.XLSX')).toBe(true);
    expect(isFormatSupported('data.Json')).toBe(true);
  });

  it('should return false for unsupported formats', () => {
    expect(isFormatSupported('data.txt')).toBe(false);
    expect(isFormatSupported('data.xml')).toBe(false);
    expect(isFormatSupported('data.yaml')).toBe(false);
    expect(isFormatSupported('data')).toBe(false);
  });
});

describe('getAvailableSheets', () => {
  it('should return empty array for non-Excel files', async () => {
    // Create a minimal JSON file
    const jsonPath = join(TEST_DIR, 'test.json');
    writeFileSync(jsonPath, '[]');

    const sheets = await getAvailableSheets(jsonPath);
    expect(sheets).toEqual([]);
  });

  it('should return empty array for unsupported formats', async () => {
    const txtPath = join(TEST_DIR, 'test.txt');
    writeFileSync(txtPath, 'some text');

    const sheets = await getAvailableSheets(txtPath);
    expect(sheets).toEqual([]);
  });
});

describe('loadData', () => {
  const defaultConfig = {
    medication: {
      '患者ID': 'patientId',
      '患者姓名': 'patientName',
      '药品名称': 'medicationName',
      '给药时间': 'startTime'
    },
    lab: {
      '患者ID': 'patientId',
      '检验项目': 'testName',
      '检验值': 'testValue',
      '检验时间': 'testTime'
    },
    nursing: {
      '患者ID': 'patientId',
      '评估时间': 'assessmentTime'
    }
  };

  it('should load CSV files correctly', async () => {
    const csvContent = `患者ID,患者姓名,药品名称,给药时间
P001,张三,头孢曲松,2024-01-15T08:00:00
P002,李四,阿莫西林,2024-01-16T09:00:00`;

    const csvPath = join(TEST_DIR, 'test.csv');
    writeFileSync(csvPath, csvContent);

    const records = await loadData(csvPath, defaultConfig, { recordType: 'medication' });

    expect(records).toHaveLength(2);
    expect(records[0].patientId).toBe('P001');
    expect(records[0].medicationName).toBe('头孢曲松');
    expect(records[1].patientId).toBe('P002');
    expect(records[1].medicationName).toBe('阿莫西林');
  });

  it('should load JSON array files correctly', async () => {
    // Use undefined for medication to bypass field mapping entirely
    const noMappingConfig = { medication: undefined, lab: undefined, nursing: undefined };
    const jsonContent = JSON.stringify([
      { patientId: 'P001', medicationName: '头孢曲松' },
      { patientId: 'P002', medicationName: '阿莫西林' }
    ]);

    const jsonPath = join(TEST_DIR, 'test.json');
    writeFileSync(jsonPath, jsonContent);

    const records = await loadData(jsonPath, noMappingConfig, { recordType: 'medication' });

    expect(records).toHaveLength(2);
    expect(records[0].patientId).toBe('P001');
    expect(records[0].medicationName).toBe('头孢曲松');
  });

  it('should load JSON object with data field correctly', async () => {
    // Use undefined for medication to bypass field mapping entirely
    const noMappingConfig = { medication: undefined, lab: undefined, nursing: undefined };
    const jsonContent = JSON.stringify({
      data: [
        { patientId: 'P001', medicationName: '头孢曲松' },
        { patientId: 'P002', medicationName: '阿莫西林' }
      ]
    });

    const jsonPath = join(TEST_DIR, 'test.json');
    writeFileSync(jsonPath, jsonContent);

    const records = await loadData(jsonPath, noMappingConfig, { recordType: 'medication' });

    expect(records).toHaveLength(2);
    expect(records[0].patientId).toBe('P001');
  });

  it('should throw UnsupportedFormatError for unsupported formats', async () => {
    const txtPath = join(TEST_DIR, 'test.txt');
    writeFileSync(txtPath, 'some text');

    await expect(loadData(txtPath, defaultConfig))
      .rejects
      .toThrow(UnsupportedFormatError);
  });

  it('should throw UnsupportedFormatError for files without extension', async () => {
    const unknownPath = join(TEST_DIR, 'test.unknown');
    writeFileSync(unknownPath, 'some content');

    await expect(loadData(unknownPath, defaultConfig))
      .rejects
      .toThrow(UnsupportedFormatError);
  });

  it('should use default recordType when not specified', async () => {
    const csvContent = `patientId,medicationName
P001,头孢曲松`;

    const csvPath = join(TEST_DIR, 'test.csv');
    writeFileSync(csvPath, csvContent);

    // Should not throw even without explicit recordType
    const records = await loadData(csvPath, defaultConfig);
    expect(Array.isArray(records)).toBe(true);
  });

  it('should apply field mapping correctly', async () => {
    const csvContent = `患者ID,药品名称
P001,青霉素`;

    const csvPath = join(TEST_DIR, 'test.csv');
    writeFileSync(csvPath, csvContent);

    const records = await loadData(csvPath, defaultConfig, { recordType: 'medication' });

    // Should have mapped field names
    expect(records[0].patientId).toBe('P001');
    expect(records[0].medicationName).toBe('青霉素');
  });

  it('should handle empty CSV file', async () => {
    const csvContent = `patientId,medicationName`;

    const csvPath = join(TEST_DIR, 'test.csv');
    writeFileSync(csvPath, csvContent);

    const records = await loadData(csvPath, defaultConfig, { recordType: 'medication' });
    expect(records).toHaveLength(0);
  });

  it('should handle empty JSON array', async () => {
    const jsonPath = join(TEST_DIR, 'test.json');
    writeFileSync(jsonPath, '[]');

    const records = await loadData(jsonPath, defaultConfig, { recordType: 'medication' });
    expect(records).toHaveLength(0);
  });

  it('should route to lab record type correctly', async () => {
    const csvContent = `患者ID,检验项目,检验值,检验时间
P001,ALT,85,2024-01-15T10:00:00`;

    const csvPath = join(TEST_DIR, 'test.csv');
    writeFileSync(csvPath, csvContent);

    const records = await loadData(csvPath, defaultConfig, { recordType: 'lab' });

    expect(records).toHaveLength(1);
    expect(records[0].patientId).toBe('P001');
    expect(records[0].testName).toBe('ALT');
  });

  it('should route to nursing record type correctly', async () => {
    const csvContent = `患者ID,评估时间
P001,2024-01-15T10:00:00`;

    const csvPath = join(TEST_DIR, 'test.csv');
    writeFileSync(csvPath, csvContent);

    const records = await loadData(csvPath, defaultConfig, { recordType: 'nursing' });

    expect(records).toHaveLength(1);
    expect(records[0].patientId).toBe('P001');
    expect(records[0].assessmentTime).toBeDefined();
  });
});
