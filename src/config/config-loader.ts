/**
 * 全局配置加载器 - 支持 JSON 和 YAML 格式
 *
 * 配置文件优先级：
 * 1. 用户指定的自定义配置文件（最高优先级）
 * 2. 环境变量 ADR_CONFIG_PATH 指定的配置
 * 3. 默认配置（内置默认参数）
 */

import { readFileSync } from 'fs';
import { extname } from 'path';
import type { TriangleConfig } from '../engine/types.js';
import { DEFAULT_TRIANGLE_CONFIG } from '../engine/triangle-engine.js';

// ==================== 配置加载选项 ====================

export interface LoadConfigOptions {
  /** 配置文件路径 */
  configPath?: string;
  /** 是否启用调试模式 */
  debug?: boolean;
  /** 是否允许缺失配置（使用默认） */
  allowMissing?: boolean;
}

// ==================== 配置解析结果 ====================

export interface LoadConfigResult {
  /** 解析后的配置 */
  config: TriangleConfig;
  /** 加载来源 */
  source: 'default' | 'json' | 'yaml' | 'env';
  /** 配置文件路径（如果有） */
  configPath?: string;
  /** 警告信息列表 */
  warnings: string[];
}

// ==================== YAML 解析（可选） ====================

let yamlParser: ((content: string) => Record<string, unknown>) | null = null;

function tryParseYAML(content: string): Record<string, unknown> | null {
  // 延迟加载 yaml 模块（如果可用）
  if (yamlParser === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const yaml = require('yaml');
      yamlParser = (c: string) => yaml.parse(c);
    } catch {
      yamlParser = null;
    }
  }
  if (yamlParser) {
    return yamlParser(content);
  }
  return null;
}

// ==================== JSON 解析 ====================

function parseJSON(content: string): Record<string, unknown> {
  try {
    return JSON.parse(content);
  } catch (e) {
    const error = e as Error;
    throw new Error(`JSON 解析失败: ${error.message}`);
  }
}

// ==================== 配置文件发现 ====================

/**
 * 查找配置文件
 * 优先级：1. 显式路径 2. 环境变量 3. 默认位置
 */
export function findConfigFile(explicitPath?: string): string | null {
  // 1. 显式路径
  if (explicitPath) {
    return explicitPath;
  }

  // 2. 环境变量
  const envPath = process.env.ADR_CONFIG_PATH;
  if (envPath) {
    return envPath;
  }

  // 3. 默认位置（相对当前工作目录）
  const defaultPaths = [
    'config/default-config.json',
    'config/default-config.yaml',
    'config/default-config.yml',
    './adr-config.json',
    './adr-config.yaml',
    './adr-config.yml',
  ];

  for (const p of defaultPaths) {
    try {
      const { existsSync } = require('fs');
      if (existsSync(p)) {
        return p;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

// ==================== 配置合并 ====================

/**
 * 深度合并两个配置对象（用户配置覆盖默认配置）
 */
export function mergeConfig(
  defaultConfig: TriangleConfig,
  userConfig: Partial<TriangleConfig>
): TriangleConfig {
  const result: TriangleConfig = {
    ...defaultConfig,
  };

  // 直接覆盖的字段
  if (userConfig.timeWindowHours !== undefined) {
    result.timeWindowHours = userConfig.timeWindowHours;
  }
  if (userConfig.medicationThreshold !== undefined) {
    result.medicationThreshold = userConfig.medicationThreshold;
  }
  if (userConfig.labThreshold !== undefined) {
    result.labThreshold = userConfig.labThreshold;
  }
  if (userConfig.nursingThreshold !== undefined) {
    result.nursingThreshold = userConfig.nursingThreshold;
  }
  if (userConfig.minTriangleSides !== undefined) {
    result.minTriangleSides = userConfig.minTriangleSides;
  }

  // 嵌套对象：severityThresholds
  if (userConfig.severityThresholds) {
    result.severityThresholds = {
      ...defaultConfig.severityThresholds,
      ...userConfig.severityThresholds,
    };
  }

  return result;
}

// ==================== 配置验证 ====================

export interface ValidationIssue {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

/**
 * 验证配置的有效性
 */
export function validateConfig(config: TriangleConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // 时间窗口验证
  if (config.timeWindowHours <= 0) {
    issues.push({
      field: 'timeWindowHours',
      message: '时间窗口必须大于 0',
      severity: 'error',
    });
  } else if (config.timeWindowHours > 168) {
    issues.push({
      field: 'timeWindowHours',
      message: '时间窗口建议不超过 168 小时（7天），当前值: ' + config.timeWindowHours,
      severity: 'warning',
    });
  }

  // 阈值验证
  if (config.medicationThreshold < 0) {
    issues.push({
      field: 'medicationThreshold',
      message: '药品可疑度阈值不能为负数',
      severity: 'error',
    });
  }

  if (config.labThreshold < 0) {
    issues.push({
      field: 'labThreshold',
      message: '检验异常阈值不能为负数',
      severity: 'error',
    });
  }

  if (config.nursingThreshold < 0) {
    issues.push({
      field: 'nursingThreshold',
      message: '护理体征阈值不能为负数',
      severity: 'error',
    });
  }

  // 严重度阈值验证
  const { low, medium, high, critical } = config.severityThresholds;
  if (low >= medium) {
    issues.push({
      field: 'severityThresholds.low',
      message: `轻度阈值(${low})应小于中度阈值(${medium})`,
      severity: 'error',
    });
  }
  if (medium >= high) {
    issues.push({
      field: 'severityThresholds.medium',
      message: `中度阈值(${medium})应小于重度阈值(${high})`,
      severity: 'error',
    });
  }
  if (high >= critical) {
    issues.push({
      field: 'severityThresholds.high',
      message: `重度阈值(${high})应小于危重阈值(${critical})`,
      severity: 'error',
    });
  }

  // 三角边数验证
  if (config.minTriangleSides < 1 || config.minTriangleSides > 3) {
    issues.push({
      field: 'minTriangleSides',
      message: '最小三角边数应在 1-3 之间，当前值: ' + config.minTriangleSides,
      severity: 'error',
    });
  }

  return issues;
}

// ==================== 主加载函数 ====================

/**
 * 加载配置文件
 *
 * @param options 加载选项
 * @returns 解析结果
 */
export function loadConfig(options: LoadConfigOptions = {}): LoadConfigResult {
  const { configPath, debug = false, allowMissing = true } = options;
  const warnings: string[] = [];

  // 1. 尝试查找配置文件
  const foundPath = findConfigFile(configPath);

  // 2. 如果没有找到配置文件
  if (!foundPath) {
    if (!allowMissing) {
      throw new Error('未找到配置文件，且 allowMissing=false');
    }
    if (debug) {
      warnings.push('未找到配置文件，使用默认配置');
    }
    return {
      config: { ...DEFAULT_TRIANGLE_CONFIG },
      source: 'default',
      warnings,
    };
  }

  // 3. 读取并解析配置文件
  let rawContent: string;
  try {
    const { existsSync } = require('fs');
    if (!existsSync(foundPath)) {
      if (allowMissing) {
        warnings.push(`配置文件不存在: ${foundPath}，使用默认配置`);
        return {
          config: { ...DEFAULT_TRIANGLE_CONFIG },
          source: 'default',
          warnings,
        };
      }
      throw new Error('未找到配置文件: ' + foundPath);
    }
    rawContent = readFileSync(foundPath, 'utf-8');
  } catch (e) {
    const error = e as Error;
    if (allowMissing) {
      warnings.push(`读取配置文件失败: ${error.message}，使用默认配置`);
      return {
        config: { ...DEFAULT_TRIANGLE_CONFIG },
        source: 'default',
        warnings,
      };
    }
    throw new Error(`读取配置文件失败: ${error.message}`);
  }

  // 4. 根据扩展名选择解析器
  const ext = extname(foundPath).toLowerCase();
  let parsedConfig: Partial<TriangleConfig>;

  if (ext === '.yaml' || ext === '.yml') {
    const yamlContent = tryParseYAML(rawContent);
    if (yamlContent === null) {
      warnings.push('YAML 解析库不可用，尝试作为 JSON 解析');
      try {
        parsedConfig = parseJSON(rawContent);
      } catch (parseError) {
        throw new Error(`配置文件解析失败: ${(parseError as Error).message}`);
      }
    } else {
      parsedConfig = yamlContent as Partial<TriangleConfig>;
    }
  } else {
    // JSON 或其他扩展名
    try {
      parsedConfig = parseJSON(rawContent);
    } catch (parseError) {
      throw new Error(`JSON 解析失败: ${(parseError as Error).message}`);
    }
  }

  // 5. 合并配置
  const mergedConfig = mergeConfig(DEFAULT_TRIANGLE_CONFIG, parsedConfig);

  // 6. 验证配置
  const issues = validateConfig(mergedConfig);
  for (const issue of issues) {
    if (issue.severity === 'warning') {
      warnings.push(`[${issue.field}] ${issue.message}`);
    } else {
      warnings.push(`[${issue.field}] 错误: ${issue.message}`);
    }
  }

  if (debug) {
    console.log(`[ConfigLoader] 已加载配置文件: ${foundPath}`);
    console.log(`[ConfigLoader] 配置来源: ${ext === '.yaml' || ext === '.yml' ? 'yaml' : 'json'}`);
  }

  return {
    config: mergedConfig,
    source: ext === '.yaml' || ext === '.yml' ? 'yaml' : 'json',
    configPath: foundPath,
    warnings,
  };
}

// ==================== 便捷函数 ====================

/**
 * 快速加载配置（使用默认选项）
 */
export function quickLoadConfig(configPath?: string): TriangleConfig {
  const result = loadConfig({ configPath, allowMissing: true });
  return result.config;
}

/**
 * 加载配置并返回详细信息
 */
export function loadConfigWithDetails(configPath?: string): LoadConfigResult {
  return loadConfig({ configPath, debug: true });
}

/**
 * 获取配置摘要信息
 */
export function getConfigSummary(config: TriangleConfig): string {
  return [
    `时间窗口: ${config.timeWindowHours}h`,
    `药品阈值: ${config.medicationThreshold}`,
    `检验阈值: ${config.labThreshold}`,
    `护理阈值: ${config.nursingThreshold}`,
    `严重度阈值: 低=${config.severityThresholds.low}, 中=${config.severityThresholds.medium}, 高=${config.severityThresholds.high}, 危重=${config.severityThresholds.critical}`,
  ].join('\n');
}
