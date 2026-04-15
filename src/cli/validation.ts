/**
 * CLI 输入验证模块
 * 验证文件路径、格式支持、字段映射完整性
 */

import { existsSync } from 'fs';
import { extname } from 'path';
import {
  ValidationResult,
  ValidationError,
  ValidationWarning,
  FieldMappingConfig,
} from '../engine/types.js';
import { isFormatSupported } from '../data/loader.js';

/**
 * 支持的文件格式
 */
const SUPPORTED_FORMATS = ['.csv', '.xlsx', '.xls', '.json'];

/**
 * 输入文件类型枚举
 */
export enum InputFileType {
  MEDICATION = 'medication',
  LAB = 'lab',
  NURSING = 'nursing',
}

/**
 * 输入文件描述
 */
const FILE_TYPE_LABELS: Record<InputFileType, string> = {
  [InputFileType.MEDICATION]: '处方',
  [InputFileType.LAB]: '检验',
  [InputFileType.NURSING]: '护理',
};

/**
 * 文件验证项
 */
export interface FileValidationItem {
  path?: string;
  type: InputFileType;
  required: boolean;
  mappingConfig?: FieldMappingConfig;
}

/**
 * 验证错误代码
 */
export const ValidationErrorCode = {
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  UNSUPPORTED_FORMAT: 'UNSUPPORTED_FORMAT',
  MAPPING_INCOMPLETE: 'MAPPING_INCOMPLETE',
  AT_LEAST_ONE_FILE_REQUIRED: 'AT_LEAST_ONE_FILE_REQUIRED',
  MEDICATION_FILE_REQUIRED: 'MEDICATION_FILE_REQUIRED',
  MISSING_PATIENT_ID: 'MISSING_PATIENT_ID',
  EMPTY_FILE: 'EMPTY_FILE',
} as const;

/**
 * 颜色输出辅助
 */
const colors = {
  red: (text: string) => `\x1b[31m${text}\x1b[0m`,
  yellow: (text: string) => `\x1b[33m${text}\x1b[0m`,
  cyan: (text: string) => `\x1b[36m${text}\x1b[0m`,
  bold: (text: string) => `\x1b[1m${text}\x1b[0m`,
};

/**
 * 打印验证错误（友好输出）
 */
export function printValidationErrors(result: ValidationResult): void {
  if (result.valid) {
    return;
  }

  console.error(`\n${colors.red('✗ 输入验证失败')}\n`);

  for (const error of result.errors) {
    console.error(`${colors.red('[ERROR]')} ${error.field}: ${error.message}`);

    // 根据错误代码提供修复建议
    const suggestion = getSuggestion(error.code);
    if (suggestion) {
      console.error(`  ${colors.cyan('→ 建议:')} ${suggestion}`);
    }
    console.error();
  }
}

/**
 * 打印验证警告
 */
export function printValidationWarnings(result: ValidationResult): void {
  if (result.warnings.length === 0) {
    return;
  }

  console.log(`\n${colors.yellow('⚠ 验证警告')}\n`);

  for (const warning of result.warnings) {
    console.log(`${colors.yellow('[WARNING]')} ${warning.field}: ${warning.message}`);
  }
  console.log();
}

/**
 * 根据错误代码获取修复建议
 */
function getSuggestion(code: string): string | null {
  switch (code) {
    case ValidationErrorCode.FILE_NOT_FOUND:
      return '请检查文件路径是否正确，确认文件存在';
    case ValidationErrorCode.UNSUPPORTED_FORMAT:
      return '支持的文件格式: CSV, Excel (.xlsx/.xls), JSON';
    case ValidationErrorCode.MAPPING_INCOMPLETE:
      return '请检查字段映射配置，确保所有必填字段已映射';
    case ValidationErrorCode.AT_LEAST_ONE_FILE_REQUIRED:
      return '至少需要提供一个数据文件';
    case ValidationErrorCode.MEDICATION_FILE_REQUIRED:
      return '处方文件为必填项，请使用 --medications 参数指定';
    case ValidationErrorCode.MISSING_PATIENT_ID:
      return '数据中缺少 patientId 字段，请在字段映射中配置';
    case ValidationErrorCode.EMPTY_FILE:
      return '文件为空或无法解析，请检查文件内容';
    default:
      return null;
  }
}

/**
 * 验证单个文件
 */
function validateSingleFile(
  item: FileValidationItem
): { errors: ValidationError[]; warnings: ValidationWarning[] } {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // 非必填文件且未提供时直接返回
  if (!item.required && !item.path) {
    return { errors, warnings };
  }

  // 必填文件未提供
  if (item.required && !item.path) {
    errors.push({
      field: FILE_TYPE_LABELS[item.type],
      message: `${FILE_TYPE_LABELS[item.type]}文件为必填项`,
      code: item.type === InputFileType.MEDICATION
        ? ValidationErrorCode.MEDICATION_FILE_REQUIRED
        : ValidationErrorCode.AT_LEAST_ONE_FILE_REQUIRED,
    });
    return { errors, warnings };
  }

  if (!item.path) {
    return { errors, warnings };
  }

  // 文件不存在
  if (!existsSync(item.path)) {
    errors.push({
      field: FILE_TYPE_LABELS[item.type],
      message: `文件不存在: ${item.path}`,
      code: ValidationErrorCode.FILE_NOT_FOUND,
    });
    return { errors, warnings };
  }

  // 格式不支持
  if (!isFormatSupported(item.path)) {
    const ext = extname(item.path).toLowerCase();
    errors.push({
      field: FILE_TYPE_LABELS[item.type],
      message: `不支持的文件格式: ${ext}。支持: ${SUPPORTED_FORMATS.join(', ')}`,
      code: ValidationErrorCode.UNSUPPORTED_FORMAT,
    });
  }

  return { errors, warnings };
}

/**
 * 验证字段映射配置完整性
 */
function validateMappingConfig(
  item: FileValidationItem
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!item.mappingConfig || !item.path) {
    return errors;
  }

  const typeMapping = item.mappingConfig[item.type];
  if (!typeMapping || Object.keys(typeMapping).length === 0) {
    // 没有映射配置时发出警告而非错误（系统有默认值）
    return errors;
  }

  // 检查是否有 targetField 为空的情况
  for (const [source, target] of Object.entries(typeMapping)) {
    if (!target || (typeof target === 'string' && !target.trim())) {
      errors.push({
        field: FILE_TYPE_LABELS[item.type],
        message: `字段映射配置不完整: ${source} -> (空)`,
        code: ValidationErrorCode.MAPPING_INCOMPLETE,
      });
    }
  }

  return errors;
}

/**
 * 验证输入文件列表
 * @param items 文件验证项数组
 * @returns 验证结果
 */
export function validateInputFiles(
  items: FileValidationItem[]
): ValidationResult {
  const allErrors: ValidationError[] = [];
  const allWarnings: ValidationWarning[] = [];

  // 验证每个文件
  for (const item of items) {
    const { errors, warnings } = validateSingleFile(item);
    allErrors.push(...errors);
    allWarnings.push(...warnings);

    // 验证映射配置
    const mappingErrors = validateMappingConfig(item);
    allErrors.push(...mappingErrors);
  }

  // 检查是否同时提供了检验和护理（建议至少有一个）
  const hasLab = items.some(i => i.type === InputFileType.LAB && i.path);
  const hasNursing = items.some(i => i.type === InputFileType.NURSING && i.path);

  if (!hasLab && !hasNursing) {
    allWarnings.push({
      field: '数据完整性',
      message: '建议同时提供检验数据和/或护理评估数据，以进行三角关联信号检测',
    });
  }

  return {
    valid: allErrors.length === 0,
    errors: allErrors,
    warnings: allWarnings,
  };
}

/**
 * 便捷函数：从命令行参数验证
 */
export function validateCLIInput(args: {
  medications?: string;
  labs?: string;
  nursing?: string;
  mappingConfig?: FieldMappingConfig;
}): ValidationResult {
  const items: FileValidationItem[] = [
    { path: args.medications, type: InputFileType.MEDICATION, required: true, mappingConfig: args.mappingConfig },
    { path: args.labs, type: InputFileType.LAB, required: false, mappingConfig: args.mappingConfig },
    { path: args.nursing, type: InputFileType.NURSING, required: false, mappingConfig: args.mappingConfig },
  ];

  return validateInputFiles(items);
}
