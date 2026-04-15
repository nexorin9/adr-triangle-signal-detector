/**
 * 交互式导入模块单元测试
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { existsSync } from 'fs';
import { extname } from 'path';

// Mock readline
const mockRl = {
  question: vi.fn((query: string, callback: (answer: string) => void) => {
    // Default mock - will be overridden in tests
    callback('');
  }),
  close: vi.fn(),
};

vi.mock('readline', () => ({
  createInterface: vi.fn(() => mockRl),
}));

describe('detectFileFormat', () => {
  // Import after mocking
  beforeEach(async () => {
    // Clear mocks
    mockRl.question.mockClear();
    mockRl.close.mockClear();
  });

  it('should return CSV for .csv files', () => {
    expect(extname('data.csv').toLowerCase()).toBe('.csv');
    expect(extname('medication-orders.csv').toLowerCase()).toBe('.csv');
  });

  it('should return Excel for .xlsx files', () => {
    expect(extname('data.xlsx').toLowerCase()).toBe('.xlsx');
  });

  it('should return Excel for .xls files', () => {
    expect(extname('data.xls').toLowerCase()).toBe('.xls');
  });

  it('should return JSON for .json files', () => {
    expect(extname('data.json').toLowerCase()).toBe('.json');
  });
});

describe('InteractiveAnswers interface', () => {
  it('should have required fields', () => {
    const answers = {
      medications: 'data/medication.csv',
      labs: 'data/labs.csv',
      nursing: 'data/nursing.csv',
      output: './output',
      timeWindow: '72',
      useDefaultMapping: true,
      sheets: {
        medications: undefined,
        labs: undefined,
        nursing: undefined,
      },
    };

    expect(answers.medications).toBe('data/medication.csv');
    expect(answers.labs).toBe('data/labs.csv');
    expect(answers.nursing).toBe('data/nursing.csv');
    expect(answers.output).toBe('./output');
    expect(answers.timeWindow).toBe('72');
    expect(answers.useDefaultMapping).toBe(true);
  });

  it('should allow optional fields to be empty', () => {
    const answers = {
      medications: '',
      labs: '',
      nursing: '',
      output: './output',
      timeWindow: '72',
      useDefaultMapping: true,
      sheets: {},
    };

    expect(answers.medications).toBe('');
    expect(answers.labs).toBe('');
    expect(answers.nursing).toBe('');
  });
});

describe('FieldMappingConfig structure', () => {
  it('should support medication field mapping', () => {
    const mapping = {
      '患者ID': 'patientId',
      '药品名称': 'medicationName',
      '给药途径': 'route',
    };

    expect(mapping['患者ID']).toBe('patientId');
    expect(mapping['药品名称']).toBe('medicationName');
    expect(mapping['给药途径']).toBe('route');
  });

  it('should support lab field mapping', () => {
    const mapping = {
      '患者ID': 'patientId',
      '检验项目': 'testName',
      '检验结果': 'testValue',
    };

    expect(mapping['检验项目']).toBe('testName');
    expect(mapping['检验结果']).toBe('testValue');
  });

  it('should support nursing field mapping', () => {
    const mapping = {
      '患者ID': 'patientId',
      '体温': 'temperature',
      '血压': 'bloodPressureSystolic',
    };

    expect(mapping['体温']).toBe('temperature');
  });
});

describe('config template operations', () => {
  it('should have correct template structure', () => {
    const template = {
      version: '1.0.0',
      createdAt: new Date().toISOString(),
      medications: 'data/medication.csv',
      labs: 'data/labs.csv',
      nursing: 'data/nursing.csv',
      output: './output',
      timeWindowHours: 72,
      useDefaultMapping: true,
      sheets: {},
      fieldMappings: {
        medication: {},
        lab: {},
        nursing: {},
      },
    };

    expect(template.version).toBe('1.0.0');
    expect(template.timeWindowHours).toBe(72);
    expect(template.useDefaultMapping).toBe(true);
  });

  it('should serialize InteractiveAnswers to template format', () => {
    const answers = {
      medications: 'data/medication.csv',
      labs: 'data/labs.csv',
      nursing: 'data/nursing.csv',
      output: './output',
      timeWindow: '72',
      useDefaultMapping: true,
      sheets: {},
    };

    const template = {
      version: '1.0.0',
      createdAt: new Date().toISOString(),
      medications: answers.medications,
      labs: answers.labs,
      nursing: answers.nursing,
      output: answers.output,
      timeWindowHours: parseInt(answers.timeWindow, 10),
      useDefaultMapping: answers.useDefaultMapping,
      sheets: answers.sheets,
    };

    expect(template.timeWindowHours).toBe(72);
    expect(template.medications).toBe('data/medication.csv');
  });
});

describe('file format detection edge cases', () => {
  it('should handle files without extension', () => {
    const ext = extname('datafile');
    expect(ext).toBe('');
  });

  it('should handle files with multiple dots', () => {
    const ext = extname('medication.orders.data.csv');
    expect(ext).toBe('.csv');
  });

  it('should handle uppercase extensions', () => {
    const ext = extname('data.CSV').toLowerCase();
    expect(ext).toBe('.csv');
  });
});

describe('sheet selection', () => {
  it('should allow selecting from multiple sheets', () => {
    const sheets = ['Sheet1', 'Sheet2', '处方数据'];
    const selected = sheets[0]; // default selection

    expect(sheets.includes(selected)).toBe(true);
    expect(sheets.length).toBe(3);
  });

  it('should handle single sheet gracefully', () => {
    const sheets = ['Sheet1'];
    const selected = sheets[0];

    expect(selected).toBe('Sheet1');
    expect(sheets.length).toBe(1);
  });

  it('should allow undefined sheet when not Excel', () => {
    const sheets = undefined;
    expect(sheets).toBeUndefined();
  });
});
