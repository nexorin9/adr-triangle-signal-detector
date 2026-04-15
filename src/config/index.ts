/**
 * 配置模块 - 统一导出
 */

export {
  loadConfig,
  quickLoadConfig,
  loadConfigWithDetails,
  findConfigFile,
  mergeConfig,
  validateConfig,
  getConfigSummary,
  type LoadConfigOptions,
  type LoadConfigResult,
  type ValidationIssue,
} from './config-loader.js';
