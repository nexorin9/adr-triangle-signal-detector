/**
 * 进度追踪日志模块
 *
 * 提供分级日志功能，记录程序运行关键步骤
 */

import * as fs from 'fs';
import * as path from 'path';

/** 日志级别 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/** 日志级别标签 */
const LOG_LEVEL_LABELS: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.ERROR]: 'ERROR',
};

/** 日志级别颜色（ANSI） */
const LOG_LEVEL_COLORS: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: '\x1b[36m',   // 青色
  [LogLevel.INFO]: '\x1b[32m',    // 绿色
  [LogLevel.WARN]: '\x1b[33m',    // 黄色
  [LogLevel.ERROR]: '\x1b[31m',   // 红色
};

const RESET_COLOR = '\x1b[0m';

/** Logger 配置 */
export interface LoggerConfig {
  /** 日志级别 */
  level: LogLevel;
  /** 日志目录 */
  logDir: string;
  /** 日志文件名前缀 */
  prefix: string;
  /** 是否输出到控制台 */
  console: boolean;
  /** 是否写入文件 */
  file: boolean;
}

/** 默认配置 */
const DEFAULT_CONFIG: LoggerConfig = {
  level: LogLevel.INFO,
  logDir: 'logs',
  prefix: 'adr-detector',
  console: true,
  file: true,
};

/** Logger 接口 - 子模块 logger 使用的简化接口 */
export interface ILogger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
  getLogFilePath(): string | null;
}

/** 全局日志实例 */
let globalLogger: Logger | null = null;

/**
 * Logger 类
 */
export class Logger {
  private config: LoggerConfig;
  private logFilePath: string | null = null;

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.ensureLogDir();
    this.initLogFile();
  }

  /**
   * 初始化日志文件
   */
  private initLogFile(): void {
    if (!this.config.file) return;

    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const logFileName = `${this.config.prefix}-${dateStr}.log`;
    this.logFilePath = path.join(this.config.logDir, logFileName);

    // 确保目录存在
    this.ensureLogDir();
  }

  /**
   * 确保日志目录存在
   */
  private ensureLogDir(): void {
    if (!this.config.file) return;
    if (!fs.existsSync(this.config.logDir)) {
      fs.mkdirSync(this.config.logDir, { recursive: true });
    }
  }

  /**
   * 格式化日志消息
   */
  private formatMessage(level: LogLevel, module: string, message: string, data?: unknown): string {
    const timestamp = new Date().toISOString();
    const levelLabel = LOG_LEVEL_LABELS[level];

    let formatted = `[${timestamp}] [${levelLabel}] [${module}] ${message}`;

    if (data !== undefined) {
      if (typeof data === 'object') {
        formatted += `\n${JSON.stringify(data, null, 2)}`;
      } else {
        formatted += ` ${String(data)}`;
      }
    }

    return formatted;
  }

  /**
   * 输出日志
   */
  private log(level: LogLevel, module: string, message: string, data?: unknown): void {
    if (level < this.config.level) return;

    const formatted = this.formatMessage(level, module, message, data);

    // 输出到控制台
    if (this.config.console) {
      const color = LOG_LEVEL_COLORS[level];
      console.log(`${color}${formatted}${RESET_COLOR}`);
    }

    // 写入文件
    if (this.config.file && this.logFilePath) {
      fs.appendFileSync(this.logFilePath, formatted + '\n', 'utf-8');
    }
  }

  /**
   * Debug 级别日志
   */
  debug(module: string, message: string, data?: unknown): void {
    this.log(LogLevel.DEBUG, module, message, data);
  }

  /**
   * Info 级别日志
   */
  info(module: string, message: string, data?: unknown): void {
    this.log(LogLevel.INFO, module, message, data);
  }

  /**
   * Warn 级别日志
   */
  warn(module: string, message: string, data?: unknown): void {
    this.log(LogLevel.WARN, module, message, data);
  }

  /**
   * Error 级别日志
   */
  error(module: string, message: string, data?: unknown): void {
    this.log(LogLevel.ERROR, module, message, data);
  }

  /**
   * 获取当前日志文件路径
   */
  getLogFilePath(): string | null {
    return this.logFilePath;
  }

  /**
   * 创建子模块 Logger
   */
  child(moduleName: string): ILogger {
    const parent = this;
    return {
      debug(msg: string, data?: unknown): void {
        parent.debug(moduleName, msg, data);
      },
      info(msg: string, data?: unknown): void {
        parent.info(moduleName, msg, data);
      },
      warn(msg: string, data?: unknown): void {
        parent.warn(moduleName, msg, data);
      },
      error(msg: string, data?: unknown): void {
        parent.error(moduleName, msg, data);
      },
      getLogFilePath(): string | null {
        return parent.getLogFilePath();
      },
    };
  }
}

/**
 * 获取全局 Logger 实例
 */
export function getLogger(config?: Partial<LoggerConfig>): Logger {
  if (!globalLogger) {
    globalLogger = new Logger(config);
  }
  return globalLogger;
}

/**
 * 创建新的 Logger 实例（不使用全局单例）
 */
export function createLogger(config?: Partial<LoggerConfig>): Logger {
  return new Logger(config);
}

/**
 * 便捷函数：获取 data 模块 logger
 */
export function getDataLogger(): ILogger {
  return getLogger().child('data');
}

/**
 * 便捷函数：获取 engine 模块 logger
 */
export function getEngineLogger(): ILogger {
  return getLogger().child('engine');
}

/**
 * 便捷函数：获取 reports 模块 logger
 */
export function getReportsLogger(): ILogger {
  return getLogger().child('reports');
}

/**
 * 便捷函数：获取 cli 模块 logger
 */
export function getCLILogger(): ILogger {
  return getLogger().child('cli');
}
