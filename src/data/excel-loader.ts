/**
 * Excel 数据加载器
 * 使用 ExcelJS 解析 .xlsx/.xls 文件，支持字段映射配置和多 Sheet 导入
 */

import ExcelJS from 'exceljs';
import { resolve } from 'path';
import { applyFieldMapping } from './field-mapper.js';
import { FieldMappingConfig, MedicationOrder, LabResult, NursingAssessment } from '../engine/types.js';

/**
 * Excel 加载选项
 */
export interface ExcelLoadOptions {
  sheetName?: string;  // 指定 Sheet 名称，默认取第一个
  headerRow?: number;  // 表头所在行（从 1 开始），默认 1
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
    if (typeof v === 'number') return false; // Excel 数字不是日期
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
      // ExcelJS 的日期可能是数字或 Date 对象
      if (value instanceof Date) {
        return value.toISOString();
      }
      const date = new Date(String(value));
      return isNaN(date.getTime()) ? null : date.toISOString();
    }
    default:
      return String(value).trim();
  }
}

/**
 * 处理 Excel 单元格值，转换为可预测的类型
 */
function getCellValue(cell: ExcelJS.Cell): unknown {
  const value = cell.value;

  if (value === null || value === undefined) {
    return null;
  }

  // Date 对象
  if (value instanceof Date) {
    return value.toISOString();
  }

  // ExcelJS 数字类型（可能是日期序号）
  if (typeof value === 'number') {
    // 检查是否是日期格式（可通过 cell 来判断）
    if (cell.numFmt && (cell.numFmt.includes('yy') || cell.numFmt.includes('mm') || cell.numFmt.includes('dd'))) {
      const date = new Date((value - 25569) * 86400 * 1000); // Excel 日期转换
      if (!isNaN(date.getTime())) {
        return date.toISOString();
      }
    }
    return value;
  }

  // Hyperlink 类型的值
  if (typeof value === 'object' && value !== null && 'text' in value) {
    return String((value as { text: unknown }).text);
  }

  return String(value).trim();
}

/**
 * 加载 Excel 文件
 * @param filepath Excel 文件路径
 * @param config 字段映射配置
 * @param recordType 记录类型：'medication' | 'lab' | 'nursing'
 * @param options 加载选项
 * @returns 解析后的记录数组
 */
export async function loadExcel(
  filepath: string,
  config: FieldMappingConfig,
  recordType: 'medication' | 'lab' | 'nursing' = 'medication',
  options: ExcelLoadOptions = {}
): Promise<Record<string, unknown>[]> {
  const absolutePath = resolve(filepath);
  const { sheetName, headerRow = 1 } = options;

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(absolutePath);

  // 选择 Sheet
  const foundWorksheet = sheetName
    ? workbook.getWorksheet(sheetName)
    : workbook.getWorksheet(1);

  if (!foundWorksheet) {
    throw new Error(sheetName
      ? `Sheet "${sheetName}" not found in workbook`
      : 'No worksheets found in workbook');
  }

  const worksheet = foundWorksheet;

  // 获取表头行
  const headerCells = worksheet.getRow(headerRow);
  const headers: string[] = [];
  headerCells.eachCell?.((cell, colNumber) => {
    if (colNumber !== undefined) {
      const value = getCellValue(cell);
      headers[colNumber - 1] = typeof value === 'string' ? value.trim() : String(value ?? '');
    }
  });

  // 过滤空表头
  const validHeaders: { index: number; name: string }[] = [];
  headers.forEach((h, i) => {
    if (h && h.trim() !== '') {
      validHeaders.push({ index: i, name: h.trim() });
    }
  });

  if (validHeaders.length === 0) {
    return [];
  }

  // 推断字段类型（基于第一行以外的数据）
  const dataStartRow = headerRow + 1;
  const fieldTypes: Record<string, 'string' | 'number' | 'date'> = {};

  for (const { index } of validHeaders) {
    const values: unknown[] = [];
    for (let rowNum = dataStartRow; rowNum <= worksheet.rowCount; rowNum++) {
      const row = worksheet.getRow(rowNum);
      const cell = row.getCell(index + 1);
      values.push(getCellValue(cell));
    }
    fieldTypes[headers[index]] = inferFieldType(values);
  }

  // 处理数据行
  const processedRecords: Record<string, unknown>[] = [];

  for (let rowNum = dataStartRow; rowNum <= worksheet.rowCount; rowNum++) {
    const row = worksheet.getRow(rowNum);
    const record: Record<string, unknown> = {};
    let hasValue = false;

    for (const { index, name } of validHeaders) {
      const cell = row.getCell(index + 1);
      const rawValue = getCellValue(cell);
      const targetType = fieldTypes[name];
      record[name] = convertValue(rawValue, targetType);

      if (rawValue !== null && rawValue !== undefined && rawValue !== '') {
        hasValue = true;
      }
    }

    // 跳过全空行
    if (!hasValue) {
      continue;
    }

    // 应用字段映射
    const mappedRecord = applyFieldMapping(record, config, recordType);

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
 * 加载 Excel 文件并转换为指定类型
 */
export async function loadMedicationExcel(
  filepath: string,
  config: FieldMappingConfig,
  options?: ExcelLoadOptions
): Promise<MedicationOrder[]> {
  const records = await loadExcel(filepath, config, 'medication', options);
  return records as unknown as MedicationOrder[];
}

export async function loadLabExcel(
  filepath: string,
  config: FieldMappingConfig,
  options?: ExcelLoadOptions
): Promise<LabResult[]> {
  const records = await loadExcel(filepath, config, 'lab', options);
  return records as unknown as LabResult[];
}

export async function loadNursingExcel(
  filepath: string,
  config: FieldMappingConfig,
  options?: ExcelLoadOptions
): Promise<NursingAssessment[]> {
  const records = await loadExcel(filepath, config, 'nursing', options);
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

/**
 * 获取 Excel 文件中的所有 Sheet 名称
 */
export async function getSheetNames(filepath: string): Promise<string[]> {
  const absolutePath = resolve(filepath);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(absolutePath);

  return workbook.worksheets.map(ws => ws.name);
}
