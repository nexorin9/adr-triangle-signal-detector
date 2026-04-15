/**
 * 配置加载器测试
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { writeFileSync, unlinkSync, mkdirSync, existsSync, rmSync } from 'fs';
import { resolve } from 'path';
import { tmpdir } from 'os';
import {
  loadConfig,
  quickLoadConfig,
  findConfigFile,
  mergeConfig,
  validateConfig,
  getConfigSummary,
  type LoadConfigOptions,
} from '../src/config/config-loader.js';
import { DEFAULT_TRIANGLE_CONFIG } from '../src/engine/triangle-engine.js';

describe('配置加载器', () => {
  const testDir = resolve(tmpdir(), 'adr-config-test');

  beforeEach(() => {
    // 创建临时测试目录
    if (!existsSync(testDir)) {
      mkdirSync(testDir, { recursive: true });
    }
    // 清除环境变量
    delete process.env.ADR_CONFIG_PATH;
  });

  afterEach(() => {
    // 清理测试文件
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
    delete process.env.ADR_CONFIG_PATH;
  });

  describe('findConfigFile', () => {
    it('应返回显式指定的路径', () => {
      const configPath = '/path/to/config.json';
      const result = findConfigFile(configPath);
      expect(result).toBe(configPath);
    });

    it('应返回环境变量指定的路径', () => {
      process.env.ADR_CONFIG_PATH = '/env/config.json';
      const result = findConfigFile();
      expect(result).toBe('/env/config.json');
    });
  });

  describe('mergeConfig', () => {
    it('应正确合并默认配置', () => {
      const userConfig = {
        timeWindowHours: 48,
        medicationThreshold: 5,
      };
      const result = mergeConfig(DEFAULT_TRIANGLE_CONFIG, userConfig);

      expect(result.timeWindowHours).toBe(48);
      expect(result.medicationThreshold).toBe(5);
      // 未指定的字段应使用默认值
      expect(result.labThreshold).toBe(DEFAULT_TRIANGLE_CONFIG.labThreshold);
      expect(result.nursingThreshold).toBe(DEFAULT_TRIANGLE_CONFIG.nursingThreshold);
    });

    it('应正确合并嵌套对象', () => {
      const userConfig = {
        severityThresholds: {
          medium: 6,
          high: 10,
        },
      };
      const result = mergeConfig(DEFAULT_TRIANGLE_CONFIG, userConfig);

      // 用户指定的值
      expect(result.severityThresholds.medium).toBe(6);
      expect(result.severityThresholds.high).toBe(10);
      // 默认值保持不变
      expect(result.severityThresholds.low).toBe(DEFAULT_TRIANGLE_CONFIG.severityThresholds.low);
      expect(result.severityThresholds.critical).toBe(DEFAULT_TRIANGLE_CONFIG.severityThresholds.critical);
    });

    it('空用户配置应返回完整默认配置', () => {
      const result = mergeConfig(DEFAULT_TRIANGLE_CONFIG, {});
      expect(result).toEqual(DEFAULT_TRIANGLE_CONFIG);
    });
  });

  describe('validateConfig', () => {
    it('有效配置应无错误', () => {
      const issues = validateConfig(DEFAULT_TRIANGLE_CONFIG);
      const errors = issues.filter(i => i.severity === 'error');
      expect(errors).toHaveLength(0);
    });

    it('应检测到无效的时间窗口', () => {
      const invalidConfig = {
        ...DEFAULT_TRIANGLE_CONFIG,
        timeWindowHours: -10,
      };
      const issues = validateConfig(invalidConfig);
      const errors = issues.filter(i => i.field === 'timeWindowHours' && i.severity === 'error');
      expect(errors).toHaveLength(1);
    });

    it('应检测到过大的时间窗口（警告）', () => {
      const largeWindowConfig = {
        ...DEFAULT_TRIANGLE_CONFIG,
        timeWindowHours: 200,
      };
      const issues = validateConfig(largeWindowConfig);
      const warnings = issues.filter(i => i.field === 'timeWindowHours' && i.severity === 'warning');
      expect(warnings).toHaveLength(1);
    });

    it('应检测到无效阈值', () => {
      const invalidConfig = {
        ...DEFAULT_TRIANGLE_CONFIG,
        medicationThreshold: -1,
        labThreshold: -5,
        nursingThreshold: -10,
      };
      const issues = validateConfig(invalidConfig);
      const errors = issues.filter(i => i.severity === 'error');
      expect(errors.length).toBeGreaterThanOrEqual(3);
    });

    it('应检测到严重度阈值顺序错误', () => {
      const invalidConfig = {
        ...DEFAULT_TRIANGLE_CONFIG,
        severityThresholds: {
          low: 10,
          medium: 5,
          high: 8,
          critical: 12,
        },
      };
      const issues = validateConfig(invalidConfig);
      const errors = issues.filter(i => i.field === 'severityThresholds.low' && i.severity === 'error');
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain('应小于');
    });

    it('应检测到无效的 minTriangleSides', () => {
      const invalidConfig = {
        ...DEFAULT_TRIANGLE_CONFIG,
        minTriangleSides: 5,
      };
      const issues = validateConfig(invalidConfig);
      const errors = issues.filter(i => i.field === 'minTriangleSides' && i.severity === 'error');
      expect(errors).toHaveLength(1);
    });
  });

  describe('loadConfig', () => {
    it('不存在的文件应返回默认配置（allowMissing=true）', () => {
      const result = loadConfig({
        configPath: '/non/existent/config.json',
        allowMissing: true,
      });

      expect(result.source).toBe('default');
      expect(result.config).toEqual(DEFAULT_TRIANGLE_CONFIG);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('不存在的文件应抛出错误（allowMissing=false）', () => {
      expect(() => {
        loadConfig({
          configPath: '/non/existent/config.json',
          allowMissing: false,
        });
      }).toThrow('未找到配置文件');
    });

    it('应正确加载 JSON 配置文件', () => {
      const configPath = resolve(testDir, 'test-config.json');
      const customConfig = {
        timeWindowHours: 48,
        medicationThreshold: 6,
        severityThresholds: {
          low: 0,
          medium: 6,
          high: 10,
          critical: 15,
        },
      };
      writeFileSync(configPath, JSON.stringify(customConfig, null, 2));

      const result = loadConfig({
        configPath,
        allowMissing: true,
      });

      expect(result.source).toBe('json');
      expect(result.configPath).toBe(configPath);
      expect(result.config.timeWindowHours).toBe(48);
      expect(result.config.medicationThreshold).toBe(6);
      expect(result.config.severityThresholds.medium).toBe(6);
    });

    it('应正确处理无效的 JSON', () => {
      const configPath = resolve(testDir, 'invalid.json');
      writeFileSync(configPath, '{ invalid json content }');

      expect(() => {
        loadConfig({
          configPath,
          allowMissing: true,
        });
      }).toThrow('JSON 解析失败');
    });

    it('应支持部分配置字段', () => {
      const configPath = resolve(testDir, 'partial-config.json');
      const partialConfig = {
        timeWindowHours: 36,
      };
      writeFileSync(configPath, JSON.stringify(partialConfig));

      const result = loadConfig({
        configPath,
        allowMissing: true,
      });

      expect(result.config.timeWindowHours).toBe(36);
      // 其他字段使用默认值
      expect(result.config.medicationThreshold).toBe(DEFAULT_TRIANGLE_CONFIG.medicationThreshold);
    });
  });

  describe('quickLoadConfig', () => {
    it('无配置文件时应返回默认配置', () => {
      const config = quickLoadConfig('/non/existent/path.json');
      expect(config).toEqual(DEFAULT_TRIANGLE_CONFIG);
    });

    it('应正确加载指定配置文件', () => {
      const configPath = resolve(testDir, 'quick-test.json');
      const customConfig = { timeWindowHours: 96 };
      writeFileSync(configPath, JSON.stringify(customConfig));

      const config = quickLoadConfig(configPath);
      expect(config.timeWindowHours).toBe(96);
    });
  });

  describe('getConfigSummary', () => {
    it('应返回格式化的配置摘要', () => {
      const summary = getConfigSummary(DEFAULT_TRIANGLE_CONFIG);

      expect(summary).toContain('时间窗口: 72h');
      expect(summary).toContain('药品阈值: 4');
      expect(summary).toContain('检验阈值: 1');
      expect(summary).toContain('护理阈值: 1');
      expect(summary).toContain('严重度阈值');
    });
  });
});
