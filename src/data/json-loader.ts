/**
 * JSON 数据加载器
 * 支持 JSON 数组和 { data: [...] } 两种格式，支持字段映射配置
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { applyFieldMapping } from './field-mapper.js';
import { FieldMappingConfig, MedicationOrder, LabResult, NursingAssessment } from '../engine/types.js';

/**
 * JSON 数据解析选项
 */
export interface JSONLoadOptions {
  dataPath?: string;  // 当 JSON 为对象时，数据所在的字段路径，默认为 'data'
}

/**
 * 推断字段类型
 */
function inferFieldType(values: unknown[]): 'string' | 'number' | 'date' {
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
 * 转换值到指定类型
 */
function convertValue(value: unknown, targetType: 'string' | 'number' | 'date'): unknown {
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
 * 推断记录中每个字段的类型
 */
function inferSchema(records: Record<string, unknown>[]): Record<string, 'string' | 'number' | 'date'> {
  if (records.length === 0) {
    return {};
  }

  const schema: Record<string, 'string' | 'number' | 'date'> = {};
  const allKeys = new Set<string>();

  // 收集所有可能的字段
  for (const record of records) {
    Object.keys(record).forEach(key => allKeys.add(key));
  }

  // 对每个字段推断类型
  for (const key of allKeys) {
    const values = records.map(r => r[key]);
    schema[key] = inferFieldType(values);
  }

  return schema;
}

/**
 * 加载 JSON 文件
 * @param filepath JSON 文件路径
 * @param config 字段映射配置
 * @param recordType 记录类型：'medication' | 'lab' | 'nursing'
 * @param options 加载选项
 * @returns 解析后的记录数组
 */
export async function loadJSON(
  filepath: string,
  config: FieldMappingConfig,
  recordType: 'medication' | 'lab' | 'nursing' = 'medication',
  options: JSONLoadOptions = {}
): Promise<Record<string, unknown>[]> {
  const absolutePath = resolve(filepath);
  const { dataPath = 'data' } = options;

  const fileContent = readFileSync(absolutePath, 'utf-8');

  let parsedData: unknown;

  try {
    parsedData = JSON.parse(fileContent);
  } catch (error) {
    throw new Error(`JSON 解析失败: ${(error as Error).message}`);
  }

  // 支持两种格式：数组 或 { data: [...] } 对象
  let records: Record<string, unknown>[];

  if (Array.isArray(parsedData)) {
    records = parsedData as Record<string, unknown>[];
  } else if (typeof parsedData === 'object' && parsedData !== null) {
    const obj = parsedData as Record<string, unknown>;

    if (dataPath in obj && Array.isArray(obj[dataPath])) {
      records = obj[dataPath] as Record<string, unknown>[];
    } else {
      // 如果指定路径不存在，尝试将整个对象作为单条记录
      records = [obj];
    }
  } else {
    throw new Error('JSON 格式不支持：根元素必须是数组或对象');
  }

  if (records.length === 0) {
    return [];
  }

  // 过滤掉非对象记录（如 null）
  const validRecords = records.filter(r => typeof r === 'object' && r !== null) as Record<string, unknown>[];

  if (validRecords.length === 0) {
    return [];
  }

  // 推断字段类型
  const schema = inferSchema(validRecords);

  // 处理每条记录
  const processedRecords: Record<string, unknown>[] = [];

  for (const record of validRecords) {

    const processedRecord: Record<string, unknown> = {};

    // 类型转换
    for (const [key, value] of Object.entries(record)) {
      const targetType = schema[key];
      processedRecord[key] = convertValue(value, targetType);
    }

    // 应用字段映射
    const mappedRecord = applyFieldMapping(processedRecord, config, recordType);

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

  return processedRecords;
}

/**
 * 加载 JSON 文件并转换为指定类型
 */
export async function loadMedicationJSON(
  filepath: string,
  config: FieldMappingConfig,
  options?: JSONLoadOptions
): Promise<MedicationOrder[]> {
  const records = await loadJSON(filepath, config, 'medication', options);
  return records as unknown as MedicationOrder[];
}

export async function loadLabJSON(
  filepath: string,
  config: FieldMappingConfig,
  options?: JSONLoadOptions
): Promise<LabResult[]> {
  const records = await loadJSON(filepath, config, 'lab', options);
  return records as unknown as LabResult[];
}

export async function loadNursingJSON(
  filepath: string,
  config: FieldMappingConfig,
  options?: JSONLoadOptions
): Promise<NursingAssessment[]> {
  const records = await loadJSON(filepath, config, 'nursing', options);
  // 将 semicolon-separated 字符串字段转换为数组
  for (const record of records) {
    if (typeof record.symptoms === 'string' && record.symptoms) {
      record.symptoms = record.symptoms.split(';').map((s: string) => s.trim()).filter((s: string) => s);
    } else {
      record.symptoms = [];
    }
    if (typeof record.skinFindings === 'string' && record.skinFindings) {
      record.skinFindings = record.skinFindings.split(';').map((s: string) => s.trim()).filter((s: string) => s);
    } else {
      record.skinFindings = [];
    }
    if (typeof record.allergies === 'string' && record.allergies) {
      record.allergies = record.allergies.split(';').map((s: string) => s.trim()).filter((s: string) => s);
    } else {
      record.allergies = [];
    }
  }
  return records as unknown as NursingAssessment[];
}