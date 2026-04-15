/**
 * Excel 数据加载器单元测试
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';
import ExcelJS from 'exceljs';
import {
  loadExcel,
  loadMedicationExcel,
  loadLabExcel,
  loadNursingExcel,
  getSheetNames,
} from '../src/data/excel-loader.js';
import { FieldMappingConfig } from '../src/engine/types.js';

const TEST_DIR = join(process.cwd(), 'test-temp');
const DATA_DIR = join(TEST_DIR, 'data');

// 测试配置
const medicationMapping: FieldMappingConfig = {
  medication: {
    '患者ID': 'patientId',
    '患者姓名': 'patientName',
    '药品名称': 'medicationName',
    '剂量': 'dosage',
    '单位': 'unit',
    '给药途径': 'route',
    '开始时间': 'startTime',
  },
};

const labMapping: FieldMappingConfig = {
  lab: {
    '患者ID': 'patientId',
    '检验项目': 'testName',
    '检验值': 'testValue',
    '单位': 'unit',
    '参考范围': 'referenceRange',
    '检验时间': 'testTime',
  },
};

const nursingMapping: FieldMappingConfig = {
  nursing: {
    '患者ID': 'patientId',
    '评估时间': 'assessmentTime',
    '体温': 'temperature',
    '收缩压': 'bloodPressureSystolic',
    '舒张压': 'bloodPressureDiastolic',
    '症状': 'symptoms',
  },
};

// 创建测试 Excel 文件
async function createTestExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | null)[][]
): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  // 添加表头
  worksheet.addRow(headers);

  // 添加数据行
  for (const row of rows) {
    worksheet.addRow(row);
  }

  const filepath = join(DATA_DIR, filename);
  await workbook.xlsx.writeFile(filepath);
  return filepath;
}

// 创建带多 Sheet 的测试 Excel
async function createMultiSheetExcel(
  filename: string,
  sheets: { name: string; headers: string[]; rows: (string | number | null)[][] }[]
): Promise<string> {
  const workbook = new ExcelJS.Workbook();

  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name);
    worksheet.addRow(sheet.headers);
    for (const row of sheet.rows) {
      worksheet.addRow(row);
    }
  }

  const filepath = join(DATA_DIR, filename);
  await workbook.xlsx.writeFile(filepath);
  return filepath;
}

beforeAll(() => {
  mkdirSync(DATA_DIR, { recursive: true });
});

afterAll(() => {
  rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('loadExcel', () => {
  it('应正确解析基本的 Excel 数据', async () => {
    const filepath = await createTestExcel(
      'basic.xlsx',
      'Sheet1',
      ['患者ID', '患者姓名', '药品名称', '剂量', '单位', '给药途径', '开始时间'],
      [
        ['P001', '张三', '阿莫西林', 500, 'mg', '口服', '2024-01-15'],
        ['P002', '李四', '头孢克肟', 200, 'mg', '静脉', '2024-01-16'],
      ]
    );

    const records = await loadExcel(filepath, medicationMapping, 'medication');

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      patientId: 'P001',
      patientName: '张三',
      medicationName: '阿莫西林',
      dosage: 500,
      unit: 'mg',
      route: '口服',
      startTime: expect.stringContaining('2024-01-15'),
    });
  });

  it('应正确处理空文件', async () => {
    const filepath = await createTestExcel('empty.xlsx', 'Sheet1', [], []);

    const records = await loadExcel(filepath, medicationMapping, 'medication');
    expect(records).toHaveLength(0);
  });

  it('应跳过全空行', async () => {
    const filepath = await createTestExcel(
      'with-empty-rows.xlsx',
      'Sheet1',
      ['患者ID', '药品名称'],
      [
        ['P001', '阿莫西林'],
        [null, null],
        ['P002', '头孢克肟'],
        ['', ''],
        ['P003', '青霉素'],
      ]
    );

    const records = await loadExcel(filepath, medicationMapping, 'medication');
    expect(records).toHaveLength(3);
  });

  it('应正确推断数字字段类型', async () => {
    const filepath = await createTestExcel(
      'numeric.xlsx',
      'Sheet1',
      ['患者ID', '体温', '收缩压'],
      [
        ['P001', 36.5, 120],
        ['P002', 38.5, 135],
      ]
    );

    const records = await loadExcel(filepath, nursingMapping, 'nursing');

    expect(records[0]).toMatchObject({
      patientId: 'P001',
      temperature: 36.5,
      bloodPressureSystolic: 120,
    });
  });

  it('应正确推断字符串字段类型', async () => {
    const filepath = await createTestExcel(
      'string.xlsx',
      'Sheet1',
      ['患者ID', '患者姓名', '药品名称'],
      [
        ['P001', '张三', '阿莫西林'],
        ['P002', '李四', '头孢克肟'],
      ]
    );

    const records = await loadExcel(filepath, medicationMapping, 'medication');

    expect(records[0]).toMatchObject({
      patientId: 'P001',
      patientName: '张三',
      medicationName: '阿莫西林',
    });
  });

  it('应支持指定 Sheet 名称', async () => {
    const filepath = await createMultiSheetExcel('multi-sheet.xlsx', [
      {
        name: '处方数据',
        headers: ['患者ID', '药品名称'],
        rows: [['P001', '阿莫西林']],
      },
      {
        name: '检验数据',
        headers: ['患者ID', '检验项目'],
        rows: [['P001', 'ALT']],
      },
    ]);

    const records = await loadExcel(
      filepath,
      medicationMapping,
      'medication',
      { sheetName: '处方数据' }
    );

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      patientId: 'P001',
      medicationName: '阿莫西林',
    });
  });

  it('应支持自定义表头行号', async () => {
    // 创建 Excel 文件，其中 Row 1 是无关行，Row 2 是真正的表头，Row 3+ 是数据
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sheet1');

    // Row 1: 无关行（会被忽略）
    worksheet.addRow(['预留', '预留', '预留', '预留']);
    // Row 2: 真正的表头
    worksheet.addRow(['无关行', '患者ID', '药品名称', '剂量']);
    // Row 3: 第一条数据
    worksheet.addRow(['忽略', 'P001', '阿莫西林', 500]);
    // Row 4: 第二条数据
    worksheet.addRow(['忽略', 'P002', '头孢克肟', 200]);

    const filepath = join(DATA_DIR, 'custom-header.xlsx');
    await workbook.xlsx.writeFile(filepath);

    const records = await loadExcel(
      filepath,
      medicationMapping,
      'medication',
      { headerRow: 2 }
    );

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      patientId: 'P001',
      medicationName: '阿莫西林',
      dosage: 500,
    });
  });

  it('应在指定 Sheet 不存在时抛出错误', async () => {
    const filepath = await createTestExcel(
      'single-sheet.xlsx',
      'Sheet1',
      ['患者ID', '药品名称'],
      [['P001', '阿莫西林']]
    );

    await expect(
      loadExcel(filepath, medicationMapping, 'medication', { sheetName: '不存在的Sheet' })
    ).rejects.toThrow('Sheet "不存在的Sheet" not found');
  });

  it('应在文件不存在时抛出错误', async () => {
    await expect(
      loadExcel(join(DATA_DIR, 'non-existent.xlsx'), medicationMapping, 'medication')
    ).rejects.toThrow();
  });

  it('应正确处理混合类型数据', async () => {
    const filepath = await createTestExcel(
      'mixed.xlsx',
      'Sheet1',
      ['患者ID', '药品名称', '剂量', '开始时间', '备注'],
      [
        ['P001', '阿莫西林', 500, '2024-01-15', '无'],
        ['P002', '头孢克肟', null, '2024-01-16', ''],
        ['P003', '青霉素', 300, '2024-01-17', null],
      ]
    );

    const records = await loadExcel(filepath, medicationMapping, 'medication');

    expect(records).toHaveLength(3);
    expect(records[1]).toMatchObject({
      patientId: 'P002',
      medicationName: '头孢克肟',
      dosage: null,
    });
    expect(records[2]).toMatchObject({
      patientId: 'P003',
      medicationName: '青霉素',
      dosage: 300,
    });
  });
});

describe('loadMedicationExcel', () => {
  it('应返回正确类型的处方记录', async () => {
    const filepath = await createTestExcel(
      'medication.xlsx',
      'Sheet1',
      ['患者ID', '患者姓名', '药品名称', '剂量', '单位', '给药途径', '开始时间'],
      [
        ['P001', '张三', '阿莫西林', 500, 'mg', '口服', '2024-01-15'],
      ]
    );

    const records = await loadMedicationExcel(filepath, medicationMapping);

    expect(records).toHaveLength(1);
    expect(records[0]).toHaveProperty('patientId');
    expect(records[0]).toHaveProperty('medicationName');
  });
});

describe('loadLabExcel', () => {
  it('应返回正确类型的检验记录', async () => {
    const filepath = await createTestExcel(
      'lab.xlsx',
      'Sheet1',
      ['患者ID', '检验项目', '检验值', '单位', '参考范围', '检验时间'],
      [
        ['P001', 'ALT', 85, 'U/L', '0-40', '2024-01-15'],
      ]
    );

    const records = await loadLabExcel(filepath, labMapping);

    expect(records).toHaveLength(1);
    expect(records[0]).toHaveProperty('patientId');
    expect(records[0]).toHaveProperty('testName');
  });
});

describe('loadNursingExcel', () => {
  it('应返回正确类型的护理记录', async () => {
    const filepath = await createTestExcel(
      'nursing.xlsx',
      'Sheet1',
      ['患者ID', '评估时间', '体温', '收缩压', '舒张压', '症状'],
      [
        ['P001', '2024-01-15', 38.5, 120, 80, '发热'],
      ]
    );

    const records = await loadNursingExcel(filepath, nursingMapping);

    expect(records).toHaveLength(1);
    expect(records[0]).toHaveProperty('patientId');
    expect(records[0]).toHaveProperty('assessmentTime');
  });
});

describe('getSheetNames', () => {
  it('应返回所有 Sheet 名称', async () => {
    const filepath = await createMultiSheetExcel('sheets.xlsx', [
      { name: '处方', headers: ['ID'], rows: [] },
      { name: '检验', headers: ['ID'], rows: [] },
      { name: '护理', headers: ['ID'], rows: [] },
    ]);

    const names = await getSheetNames(filepath);

    expect(names).toContain('处方');
    expect(names).toContain('检验');
    expect(names).toContain('护理');
  });

  it('应在文件不存在时抛出错误', async () => {
    await expect(getSheetNames(join(DATA_DIR, 'non-existent.xlsx'))).rejects.toThrow();
  });
});
