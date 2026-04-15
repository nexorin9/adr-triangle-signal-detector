/**
 * 字段映射配置层
 * 支持用户通过 JSON 配置文件指定 CSV/Excel 列名到标准字段名的映射
 */

import { FieldMappingConfig } from '../engine/types.js';

/**
 * 应用字段映射：将源记录中的列名映射到标准字段名
 * @param record 源记录（原始 CSV/Excel 行数据）
 * @param config 字段映射配置
 * @param recordType 记录类型：'medication' | 'lab' | 'nursing'
 * @returns 映射后的标准格式记录
 */
export function applyFieldMapping(
  record: Record<string, unknown>,
  config: FieldMappingConfig,
  recordType: 'medication' | 'lab' | 'nursing'
): Record<string, unknown> {
  const mapping = config[recordType];
  if (!mapping) {
    return record;
  }

  const result: Record<string, unknown> = {};

  for (const [sourceColumn, targetField] of Object.entries(mapping)) {
    if (sourceColumn in record) {
      result[targetField] = record[sourceColumn];
    }
  }

  // 保留未映射的原始字段（方便调试和追溯）
  for (const [key, value] of Object.entries(record)) {
    if (!(key in mapping)) {
      result[`_orig_${key}`] = value;
    }
  }

  return result;
}

/**
 * 验证字段映射配置是否有效
 * @param config 字段映射配置
 * @returns 配置是否有效
 */
export function validateMappingConfig(config: FieldMappingConfig): boolean {
  if (!config || typeof config !== 'object') {
    return false;
  }

  const validTypes = ['medication', 'lab', 'nursing'] as const;

  for (const type of validTypes) {
    const mapping = config[type];
    if (mapping !== undefined) {
      if (typeof mapping !== 'object' || mapping === null) {
        return false;
      }

      for (const [source, target] of Object.entries(mapping)) {
        if (typeof source !== 'string' || source.trim() === '') {
          return false;
        }
        if (typeof target !== 'string' || target.trim() === '') {
          return false;
        }
      }
    }
  }

  // 至少需要一个映射
  const hasAnyMapping = validTypes.some(type => {
    const mapping = config[type];
    return mapping && Object.keys(mapping).length > 0;
  });

  return hasAnyMapping;
}

/**
 * 从映射配置中提取目标字段列表
 * @param config 字段映射配置
 * @param recordType 记录类型
 * @returns 目标字段名列表
 */
export function getMappedFields(
  config: FieldMappingConfig,
  recordType: 'medication' | 'lab' | 'nursing'
): string[] {
  const mapping = config[recordType];
  if (!mapping) {
    return [];
  }
  return Object.values(mapping);
}
