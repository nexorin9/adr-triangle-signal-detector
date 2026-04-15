/**
 * CSV 数据加载器
 * 使用 PapaParse 解析 CSV 文件，支持字段映射配置
 */

import Papa from 'papaparse';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { applyFieldMapping } from './field-mapper.js';
import { FieldMappingConfig, MedicationOrder, LabResult, NursingAssessment } from '../engine/types.js';

// 字段类型推断结果
interface InferredField {
  name: string;
  type: 'string' | 'number' | 'date';
}

/**
 * 推断字段类型
 */
function inferFieldType(values: unknown[]): InferredField['type'] {
  const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== '');

  if (nonNullValues.length === 0) {
    return 'string';
  }

  // 检查是否全为数字
  const allNumbers = nonNullValues.every(v => {
    const num = Number(v);
    return !isNaN(num) && isFinite(num);
  });
  if (allNumbers) {
    return 'number';
  }

  // 检查是否全为日期
  const allDates = nonNullValues.every(v => {
    if (typeof v === 'number') return false;
    const date = new Date(String(v));
    return !isNaN(date.getTime());
  });
  if (allDates) {
    return 'date';
  }

  return 'string';
}

/**
 * 推断 CSV 表头的字段类型
 */
function inferSchema(headers: string[], rows: unknown[][]): Record<string, InferredField['type']> {
  const schema: Record<string, InferredField['type']> = {};

  for (let i = 0; i < headers.length; i++) {
    const values = rows.map(row => row[i]);
    schema[headers[i]] = inferFieldType(values);
  }

  return schema;
}

/**
 * 转换值到指定类型
 */
function convertValue(value: unknown, targetType: InferredField['type']): unknown {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  switch (targetType) {
    case 'number': {
      const num = Number(value);
      return isNaN(num) ? null : num;
    }
    case 'date': {
      const date = new Date(String(value));
      return isNaN(date.getTime()) ? null : date.toISOString();
    }
    default:
      return String(value).trim();
  }
}

/**
 * 加载 CSV 文件
 * @param filepath CSV 文件路径
 * @param config 字段映射配置
 * @param recordType 记录类型：'medication' | 'lab' | 'nursing'
 * @returns 解析后的记录数组
 */
export async function loadCSV(
  filepath: string,
  config: FieldMappingConfig,
  recordType: 'medication' | 'lab' | 'nursing' = 'medication'
): Promise<Record<string, unknown>[]> {
  const absolutePath = resolve(filepath);

  const fileContent = readFileSync(absolutePath, 'utf-8');

  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(fileContent, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
      complete: (results) => {
        if (results.errors.length > 0) {
          // 仅记录关键错误（Quotes 和 Delimiter 类型），其他类型忽略
          const criticalErrors = results.errors.filter(e =>
            e.type === 'Quotes' || e.type === 'Delimiter'
          );
          if (criticalErrors.length > 0) {
            console.warn(`CSV 解析警告: ${criticalErrors.length} 个非关键错误已忽略`);
          }
        }

        const rows = results.data;

        if (rows.length === 0) {
          resolve([]);
          return;
        }

        // 获取原始表头
        const headers = results.meta.fields || [];
        if (headers.length === 0) {
          resolve([]);
          return;
        }

        // 推断字段类型
        const dataRows = rows.map(row => Object.values(row));
        const schema = inferSchema(headers, dataRows);

        // 处理每一行
        const processedRecords: Record<string, unknown>[] = [];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const processedRow: Record<string, unknown> = {};

          // 跳过全空行
          const hasValue = Object.values(row).some(v => v !== null && v !== undefined && v !== '');
          if (!hasValue) {
            continue;
          }

          for (const header of headers) {
            const value = row[header];
            const targetType = schema[header];
            processedRow[header] = convertValue(value, targetType);
          }

          // 应用字段映射
          const mappedRecord = applyFieldMapping(processedRow, config, recordType);

          // 护理记录：将 semicolon-separated 字符串字段转换为数组
          if (recordType === 'nursing') {
            if (typeof mappedRecord.symptoms === 'string' && mappedRecord.symptoms) {
              mappedRecord.symptoms = mappedRecord.symptoms.split(';').map(s => s.trim()).filter(s => s);
            } else {
              mappedRecord.symptoms = [];
            }
            if (typeof mappedRecord.skinFindings === 'string' && mappedRecord.skinFindings) {
              mappedRecord.skinFindings = mappedRecord.skinFindings.split(';').map(s => s.trim()).filter(s => s);
            } else {
              mappedRecord.skinFindings = [];
            }
            if (typeof mappedRecord.allergies === 'string' && mappedRecord.allergies) {
              mappedRecord.allergies = mappedRecord.allergies.split(';').map(s => s.trim()).filter(s => s);
            } else {
              mappedRecord.allergies = [];
            }
          }

          processedRecords.push(mappedRecord);
        }

        resolve(processedRecords);
      },
      error: (error: Error) => {
        reject(new Error(`CSV 解析失败: ${error.message}`));
      }
    });
  });
}

/**
 * 加载 CSV 文件并转换为指定类型
 */
export async function loadMedicationCSV(
  filepath: string,
  config: FieldMappingConfig
): Promise<MedicationOrder[]> {
  const records = await loadCSV(filepath, config, 'medication');
  return records as unknown as MedicationOrder[];
}

export async function loadLabCSV(
  filepath: string,
  config: FieldMappingConfig
): Promise<LabResult[]> {
  const records = await loadCSV(filepath, config, 'lab');
  return records as unknown as LabResult[];
}

export async function loadNursingCSV(
  filepath: string,
  config: FieldMappingConfig
): Promise<NursingAssessment[]> {
  const records = await loadCSV(filepath, config, 'nursing');
  // 将 semicolon-separated 字符串字段转换为数组
  for (const record of records) {
    if (typeof record.symptoms === 'string' && record.symptoms) {
      record.symptoms = record.symptoms.split(';').map(s => s.trim()).filter(s => s);
    } else {
      record.symptoms = [];
    }
    if (typeof record.skinFindings === 'string' && record.skinFindings) {
      record.skinFindings = record.skinFindings.split(';').map(s => s.trim()).filter(s => s);
    } else {
      record.skinFindings = [];
    }
    if (typeof record.allergies === 'string' && record.allergies) {
      record.allergies = record.allergies.split(';').map(s => s.trim()).filter(s => s);
    } else {
      record.allergies = [];
    }
  }
  return records as unknown as NursingAssessment[];
}
