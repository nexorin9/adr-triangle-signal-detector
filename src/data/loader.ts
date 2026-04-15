/**
 * 统一数据加载器
 * 根据文件扩展名自动选择对应的加载器
 */

import { extname } from 'path';
import { loadCSV } from './csv-loader.js';
import { loadExcel, getSheetNames, ExcelLoadOptions } from './excel-loader.js';
import { loadJSON, JSONLoadOptions } from './json-loader.js';
import { FieldMappingConfig } from '../engine/types.js';
import { UnsupportedFormatError } from '../engine/types.js';
import { getDataLogger } from '../utils/logger.js';

/**
 * 统一加载选项
 */
export interface UnifiedLoadOptions {
  recordType?: 'medication' | 'lab' | 'nursing';
  excelOptions?: ExcelLoadOptions;
  jsonOptions?: JSONLoadOptions;
}

/**
 * 根据文件扩展名确定记录类型
 */
function getFormatFromExtension(filepath: string): string {
  const ext = extname(filepath).toLowerCase();
  return ext;
}

/**
 * 统一数据加载器
 * 根据文件扩展名自动选择对应的加载器
 * @param filepath 文件路径
 * @param config 字段映射配置
 * @param options 加载选项（recordType, excelOptions, jsonOptions）
 * @returns 解析后的记录数组
 */
export async function loadData(
  filepath: string,
  config: FieldMappingConfig,
  options: UnifiedLoadOptions = {}
): Promise<Record<string, unknown>[]> {
  const logger = getDataLogger();
  const { recordType = 'medication', excelOptions, jsonOptions } = options;
  const format = getFormatFromExtension(filepath);

  logger.debug('loadData开始', { filepath, format, recordType });

  let result: Record<string, unknown>[];

  switch (format) {
    case '.csv':
      result = await loadCSV(filepath, config, recordType);
      break;

    case '.xlsx':
    case '.xls':
      result = await loadExcel(filepath, config, recordType, excelOptions);
      break;

    case '.json':
      result = await loadJSON(filepath, config, recordType, jsonOptions);
      break;

    default:
      logger.error('不支持的文件格式', { format });
      throw new UnsupportedFormatError(format);
  }

  logger.debug('loadData完成', { filepath, recordCount: result.length });
  return result;
}

/**
 * 获取文件支持的 Sheet 名称（仅 Excel 文件）
 * @param filepath 文件路径
 * @returns Sheet 名称数组
 */
export async function getAvailableSheets(filepath: string): Promise<string[]> {
  const format = getFormatFromExtension(filepath);

  switch (format) {
    case '.xlsx':
    case '.xls':
      return getSheetNames(filepath);

    default:
      return [];
  }
}

/**
 * 检查文件格式是否支持
 * @param filepath 文件路径
 * @returns 是否支持
 */
export function isFormatSupported(filepath: string): boolean {
  const format = getFormatFromExtension(filepath);
  return ['.csv', '.xlsx', '.xls', '.json'].includes(format);
}
