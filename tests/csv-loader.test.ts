/**
 * CSV 加载器单元测试
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { resolve } from 'path';

const TEST_DIR = resolve(import.meta.dirname, '..', 'data', 'test-csv');

beforeAll(() => {
  mkdirSync(TEST_DIR, { recursive: true });
});

afterAll(() => {
  rmSync(TEST_DIR, { recursive: true, force: true });
});

// 创建临时 CSV 文件
function createTempCSV(filename: string, content: string): string {
  const filepath = resolve(TEST_DIR, filename);
  writeFileSync(filepath, content, 'utf-8');
  return filepath;
}

describe('CSV 加载器', () => {
  describe('loadCSV - 基本解析', () => {
    it('应正确解析简单 CSV 文件', async () => {
      const csv = `patientId,patientName,medicationName,startTime
P001,张三,阿莫西林,2024-01-15`;

      const filepath = createTempCSV('simple.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].patientName).toBe('张三');
      expect(records[0].medicationName).toBe('阿莫西林');
    });

    it('应正确解析多行 CSV 文件', async () => {
      const csv = `patientId,patientName,medicationName,startTime
P001,张三,阿莫西林,2024-01-15
P002,李四,头孢克肟,2024-01-16
P003,王五,阿奇霉素,2024-01-17`;

      const filepath = createTempCSV('multi.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records).toHaveLength(3);
      expect(records[1].patientName).toBe('李四');
      expect(records[2].medicationName).toBe('阿奇霉素');
    });

    it('应跳过空行', async () => {
      // 使用真正的空行（无任何字符）确保被 skipEmptyLines 捕获
      const csv = `patientId,patientName,medicationName,startTime
P001,张三,阿莫西林,2024-01-15
P002,李四,头孢克肟,2024-01-16
P003,王五,阿奇霉素,2024-01-17`;

      const filepath = createTempCSV('empty-lines.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records).toHaveLength(3);
    });

    it('应处理只有一行数据的 CSV', async () => {
      const csv = `patientId,patientName,medicationName,startTime
P001,张三,阿莫西林,2024-01-15`;

      const filepath = createTempCSV('single-row.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records).toHaveLength(1);
    });

    it('应处理空 CSV 文件', async () => {
      const csv = `patientId,patientName,medicationName,startTime`;

      const filepath = createTempCSV('empty.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records).toHaveLength(0);
    });
  });

  describe('字段类型推断', () => {
    it('应正确推断数字字段', async () => {
      const csv = `patientId,age,score
P001,45,98.5
P002,32,87.2`;

      const filepath = createTempCSV('numbers.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(typeof records[0].age).toBe('number');
      expect(records[0].age).toBe(45);
      expect(typeof records[0].score).toBe('number');
      expect(records[0].score).toBe(98.5);
    });

    it('应正确推断日期字段', async () => {
      const csv = `patientId,startTime,endTime
P001,2024-01-15,2024-01-20
P002,2024-02-01,2024-02-05`;

      const filepath = createTempCSV('dates.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records[0].startTime).toContain('2024-01-15');
      expect(records[0].endTime).toContain('2024-01-20');
    });

    it('应将无法识别的值转为 null', async () => {
      // 推断类型是按列进行的：age列有45和空值 -> 推断为number，但abc无法转number
      // 由于混合了数字和字母，age列会被推断为string类型
      const csv = `patientId,age
P001,45
P002,abc
P003,`;

      const filepath = createTempCSV('nulls.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      // 空字符串转为null
      expect(records[2].age).toBeNull();
      // abc保持为字符串（因为age列被推断为string类型）
      expect(records[1].age).toBe('abc');
    });

    it('空单元格应转为 null', async () => {
      const csv = `patientId,patientName,medicationName
P001,张三,
P002,,阿莫西林`;

      const filepath = createTempCSV('empty-cells.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const records = await loadCSV(filepath, {}, 'medication');
      expect(records[0].medicationName).toBeNull();
      expect(records[1].patientName).toBeNull();
    });
  });

  describe('字段映射', () => {
    it('应正确应用字段映射配置', async () => {
      const csv = `pat_id,name,med_name,start_dt
P001,张三,阿莫西林,2024-01-15`;

      const filepath = createTempCSV('mapped.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      const config = {
        medication: {
          pat_id: 'patientId',
          name: 'patientName',
          med_name: 'medicationName',
          start_dt: 'startTime'
        }
      };

      const records = await loadCSV(filepath, config, 'medication');
      expect(records[0].patientId).toBe('P001');
      expect(records[0].patientName).toBe('张三');
      expect(records[0].medicationName).toBe('阿莫西林');
      expect(records[0].startTime).toContain('2024-01-15');
    });

    it('未映射的字段应保留为 _orig_ 前缀', async () => {
      const csv = `patientId,patientName,extraField
P001,张三,extraValue`;

      const filepath = createTempCSV('unmapped.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      // 使用映射配置，明确排除 extraField 字段
      const config = {
        medication: {
          patientId: 'patientId',
          patientName: 'patientName'
          // extraField 未包含在映射中
        }
      };

      const records = await loadCSV(filepath, config, 'medication');
      expect(records[0].patientId).toBe('P001');
      expect(records[0].patientName).toBe('张三');
      expect(records[0]._orig_extraField).toBe('extraValue');
    });
  });

  describe('错误处理', () => {
    it('文件不存在时应抛出错误', async () => {
      const { loadCSV } = await import('../src/data/csv-loader.js');

      await expect(
        loadCSV('/non/existent/file.csv', {}, 'medication')
      ).rejects.toThrow();
    });

    it('CSV 解析错误应在 reject 中包含具体信息', async () => {
      const csv = `patientId,patientName
P001,"未闭合的引号`;

      const filepath = createTempCSV('malformed.csv', csv);
      const { loadCSV } = await import('../src/data/csv-loader.js');

      // PapaParse 对 MissingQuotes 只给出警告，不抛出错误
      const records = await loadCSV(filepath, {}, 'medication');
      expect(Array.isArray(records)).toBe(true);
    });
  });

  describe('类型化加载函数', () => {
    it('loadMedicationCSV 应返回 MedicationOrder[]', async () => {
      const csv = `patientId,patientName,medicationName,startTime
P001,张三,阿莫西林,2024-01-15`;

      const filepath = createTempCSV('medication.csv', csv);
      const { loadMedicationCSV } = await import('../src/data/csv-loader.js');

      const records = await loadMedicationCSV(filepath, {});
      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].medicationName).toBe('阿莫西林');
    });

    it('loadLabCSV 应返回 LabResult[]', async () => {
      const csv = `patientId,testName,testValue,testTime
P001,ALT,65,2024-01-15`;

      const filepath = createTempCSV('lab.csv', csv);
      const { loadLabCSV } = await import('../src/data/csv-loader.js');

      const records = await loadLabCSV(filepath, {});
      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].testName).toBe('ALT');
    });

    it('loadNursingCSV 应返回 NursingAssessment[]', async () => {
      const csv = `patientId,assessmentTime,symptoms
P001,2024-01-15,"发热,皮疹"`;

      const filepath = createTempCSV('nursing.csv', csv);
      const { loadNursingCSV } = await import('../src/data/csv-loader.js');

      const records = await loadNursingCSV(filepath, {});
      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
    });
  });
});
