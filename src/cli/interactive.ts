/**
 * CLI 交互式数据导入引导
 * 使用 Node.js 内置 readline 实现交互式问答
 */

import * as readline from 'readline';
import { existsSync } from 'fs';
import { extname } from 'path';
import { isFormatSupported, getAvailableSheets } from '../data/loader.js';
import { defaultFieldMappings } from '../data/default-mappings.js';

/**
 * 交互式问答接口
 */
interface InteractiveAnswers {
  medications: string;
  labs: string;
  nursing: string;
  output: string;
  timeWindow: string;
  configTemplate?: string;
  useDefaultMapping: boolean;
  sheets: {
    medications?: string;
    labs?: string;
    nursing?: string;
  };
}

/**
 * 读取单行输入
 */
function promptInput(question: string, rl: readline.Interface): Promise<string> {
  return new Promise((resolve) => {
    rl.question(`\x1b[36m${question}\x1b[0m\n> `, (answer) => {
      resolve(answer.trim());
    });
  });
}

/**
 * 读取确认问答（Y/n）
 */
async function promptConfirm(question: string, rl: readline.Interface, defaultValue: boolean = true): Promise<boolean> {
  const defaultStr = defaultValue ? 'Y' : 'N';
  const answer = await promptInput(`${question} (${defaultStr})`, rl);
  if (!answer) return defaultValue;
  return answer.toLowerCase() === 'y';
}

/**
 * 选择问答（带选项列表）
 */
async function promptChoice<T extends string>(
  question: string,
  options: T[],
  rl: readline.Interface,
  defaultValue?: T
): Promise<T> {
  console.log(`\x1b[33m${question}\x1b[0m`);
  options.forEach((opt, idx) => {
    const marker = defaultValue === opt ? '>' : ' ';
    console.log(`  ${marker} ${idx + 1}. ${opt}`);
  });
  const defaultIdx = defaultValue ? options.indexOf(defaultValue) + 1 : 1;
  const answer = await promptInput(`选择 (${defaultIdx}):`, rl);
  if (!answer) return defaultValue || options[0];
  const idx = parseInt(answer, 10) - 1;
  if (idx >= 0 && idx < options.length) return options[idx];
  return defaultValue || options[0];
}

/**
 * 检测文件格式
 */
function detectFileFormat(filepath: string): string {
  const ext = extname(filepath).toLowerCase();
  switch (ext) {
    case '.csv': return 'CSV';
    case '.xlsx': return 'Excel (.xlsx)';
    case '.xls': return 'Excel (.xls)';
    case '.json': return 'JSON';
    default: return '未知格式';
  }
}

/**
 * 打印标题
 */
function printHeader(title: string): void {
  console.log('\n\x1b[32m╔' + '═'.repeat(50) + '╗\x1b[0m');
  console.log(`\x1b[32m║ ${title.padEnd(50)} ║\x1b[0m`);
  console.log('\x1b[32m╚' + '═'.repeat(50) + '╝\x1b[0m');
}

/**
 * 打印分割线
 */
function printDivider(): void {
  console.log('\x1b[90m' + '─'.repeat(52) + '\x1b[0m');
}

/**
 * 打印字段映射确认信息
 */
function printFieldMappingSummary(type: 'medication' | 'lab' | 'nursing'): void {
  const mapping = defaultFieldMappings[type];
  if (!mapping) return;
  const typeName = type === 'medication' ? '处方' : type === 'lab' ? '检验' : '护理';
  console.log(`\n\x1b[33m[${typeName}] 默认字段映射:\x1b[0m`);
  const entries = Object.entries(mapping).slice(0, 8);
  entries.forEach(([source, target]) => {
    console.log(`  ${source} → ${target}`);
  });
  if (Object.keys(mapping).length > 8) {
    console.log(`  ... 共 ${Object.keys(mapping).length} 个映射规则`);
  }
}

/**
 * 交互式数据导入引导
 * @param rl readline 接口
 * @returns 收集的答案
 */
async function runImportWizard(rl: readline.Interface): Promise<InteractiveAnswers> {
  printHeader('ADR三角信号检测 - 数据导入向导');
  console.log('\n本向导将引导您完成数据文件的配置...\n');

  // 1. 输入处方文件路径
  printDivider();
  console.log('\x1b[1m步骤 1/6: 处方数据文件\x1b[0m');
  const medications = await promptInput(
    '请输入处方数据文件路径 (CSV/Excel/JSON):\n  例如: data/medication-orders.csv',
    rl
  );

  // 验证处方文件
  if (medications && existsSync(medications)) {
    const format = detectFileFormat(medications);
    console.log(`  检测到格式: ${format}`);
    if (!isFormatSupported(medications)) {
      console.log(`  \x1b[31m警告: 不支持的文件格式!\x1b[0m`);
    }
  } else if (medications) {
    console.log(`  \x1b[31m文件不存在: ${medications}\x1b[0m`);
  }

  // 2. Excel 文件选择 Sheet
  let medicationsSheet: string | undefined;
  if (medications && (extname(medications).toLowerCase() === '.xlsx' || extname(medications).toLowerCase() === '.xls')) {
    try {
      const sheets = await getAvailableSheets(medications);
      if (sheets.length > 1) {
        console.log(`\n\x1b[33m检测到 Excel 文件有 ${sheets.length} 个工作表:\x1b[0m`);
        medicationsSheet = await promptChoice('请选择处方数据所在的工作表:', sheets, rl, sheets[0]);
      } else if (sheets.length === 1) {
        medicationsSheet = sheets[0];
        console.log(`  使用默认工作表: ${medicationsSheet}`);
      }
    } catch {
      // ignore sheet detection errors
    }
  }

  // 3. 输入检验文件路径
  printDivider();
  console.log('\n\x1b[1m步骤 2/6: 检验数据文件\x1b[0m');
  const labs = await promptInput(
    '请输入检验数据文件路径 (CSV/Excel/JSON，可直接回车跳过):\n  例如: data/lab-results.csv',
    rl
  );

  // 验证检验文件
  let labsSheet: string | undefined;
  if (labs && existsSync(labs)) {
    const format = detectFileFormat(labs);
    console.log(`  检测到格式: ${format}`);
    if (!isFormatSupported(labs)) {
      console.log(`  \x1b[31m警告: 不支持的文件格式!\x1b[0m`);
    } else if (extname(labs).toLowerCase() === '.xlsx' || extname(labs).toLowerCase() === '.xls') {
      try {
        const sheets = await getAvailableSheets(labs);
        if (sheets.length > 1) {
          labsSheet = await promptChoice('请选择检验数据所在的工作表:', sheets, rl, sheets[0]);
        } else if (sheets.length === 1) {
          labsSheet = sheets[0];
        }
      } catch {
        // ignore
      }
    }
  } else if (labs) {
    console.log(`  \x1b[31m文件不存在: ${labs}\x1b[0m`);
  }

  // 4. 输入护理记录文件路径
  printDivider();
  console.log('\n\x1b[1m步骤 3/6: 护理评估数据文件\x1b[0m');
  const nursing = await promptInput(
    '请输入护理评估数据文件路径 (CSV/Excel/JSON，可直接回车跳过):\n  例如: data/nursing-assessments.csv',
    rl
  );

  // 验证护理文件
  let nursingSheet: string | undefined;
  if (nursing && existsSync(nursing)) {
    const format = detectFileFormat(nursing);
    console.log(`  检测到格式: ${format}`);
    if (!isFormatSupported(nursing)) {
      console.log(`  \x1b[31m警告: 不支持的文件格式!\x1b[0m`);
    } else if (extname(nursing).toLowerCase() === '.xlsx' || extname(nursing).toLowerCase() === '.xls') {
      try {
        const sheets = await getAvailableSheets(nursing);
        if (sheets.length > 1) {
          nursingSheet = await promptChoice('请选择护理数据所在的工作表:', sheets, rl, sheets[0]);
        } else if (sheets.length === 1) {
          nursingSheet = sheets[0];
        }
      } catch {
        // ignore
      }
    }
  } else if (nursing) {
    console.log(`  \x1b[31m文件不存在: ${nursing}\x1b[0m`);
  }

  // 5. 输出目录
  printDivider();
  console.log('\n\x1b[1m步骤 4/6: 输出目录\x1b[0m');
  const output = await promptInput(
    '请输入输出目录路径:\n  (直接回车使用默认目录 ./output)',
    rl
  ) || './output';

  // 6. 时间窗口
  printDivider();
  console.log('\n\x1b[1m步骤 5/6: 时间窗口设置\x1b[0m');
  const timeWindow = await promptInput(
    '请输入信号检测时间窗口（小时）:\n  (直接回车使用默认值 72 小时)',
    rl
  ) || '72';

  // 7. 字段映射确认
  printDivider();
  console.log('\n\x1b[1m步骤 6/6: 字段映射配置\x1b[0m');
  const useDefaultMapping = await promptConfirm(
    '是否使用默认字段映射（兼容国内HIS常见列名）?',
    rl,
    true
  );

  if (useDefaultMapping) {
    console.log('\n\x1b[32m将使用默认字段映射配置\x1b[0m');
    if (medications) printFieldMappingSummary('medication');
    if (labs) printFieldMappingSummary('lab');
    if (nursing) printFieldMappingSummary('nursing');
  } else {
    console.log('\n\x1b[33m将跳过字段映射，请确保您的文件使用标准字段名\x1b[0m');
  }

  // 摘要确认
  printDivider();
  printHeader('配置摘要');
  console.log(`  处方文件: ${medications || '\x1b[31m未指定\x1b[0m'}`);
  console.log(`  检验文件: ${labs || '\x1b[33m未指定（可选）\x1b[0m'}`);
  console.log(`  护理文件: ${nursing || '\x1b[33m未指定（可选）\x1b[0m'}`);
  console.log(`  输出目录: ${output}`);
  console.log(`  时间窗口: ${timeWindow} 小时`);
  console.log(`  字段映射: ${useDefaultMapping ? '默认映射' : '无/标准字段'}`);
  if (medicationsSheet) console.log(`  处方工作表: ${medicationsSheet}`);
  if (labsSheet) console.log(`  检验工作表: ${labsSheet}`);
  if (nursingSheet) console.log(`  护理工作表: ${nursingSheet}`);

  const confirmed = await promptConfirm('\n确认开始检测?', rl, true);
  if (!confirmed) {
    console.log('\n\x1b[31m已取消操作\x1b[0m');
    rl.close();
    process.exit(0);
  }

  return {
    medications,
    labs,
    nursing,
    output,
    timeWindow,
    useDefaultMapping,
    sheets: {
      medications: medicationsSheet,
      labs: labsSheet,
      nursing: nursingSheet,
    },
  };
}

/**
 * 保存配置模板
 */
export async function saveConfigTemplate(
  answers: InteractiveAnswers,
  filepath: string
): Promise<void> {
  const { writeFileSync } = await import('fs');
  const config = {
    version: '1.0.0',
    createdAt: new Date().toISOString(),
    medications: answers.medications,
    labs: answers.labs,
    nursing: answers.nursing,
    output: answers.output,
    timeWindowHours: parseInt(answers.timeWindow, 10),
    useDefaultMapping: answers.useDefaultMapping,
    sheets: answers.sheets,
    fieldMappings: answers.useDefaultMapping ? defaultFieldMappings : undefined,
  };
  writeFileSync(filepath, JSON.stringify(config, null, 2), 'utf-8');
}

/**
 * 加载配置模板
 */
export async function loadConfigTemplate(filepath: string): Promise<InteractiveAnswers | null> {
  try {
    const { readFileSync, existsSync } = await import('fs');
    if (!existsSync(filepath)) {
      return null;
    }
    const content = readFileSync(filepath, 'utf-8');
    const config = JSON.parse(content);

    return {
      medications: config.medications || '',
      labs: config.labs || '',
      nursing: config.nursing || '',
      output: config.output || './output',
      timeWindow: String(config.timeWindowHours || 72),
      useDefaultMapping: config.useDefaultMapping !== false,
      sheets: config.sheets || {},
    };
  } catch {
    return null;
  }
}

/**
 * 启动交互式导入
 * @returns 收集的答案，如果用户取消则返回 null
 */
export async function startInteractiveImport(): Promise<InteractiveAnswers | null> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    // 确保关闭时清理
    rl.on('close', () => {
      // do not resolve here, will be resolved in the wizard
    });

    runImportWizard(rl)
      .then((answers) => {
        rl.close();
        resolve(answers);
      })
      .catch((err) => {
        console.error('\x1b[31m向导执行出错:\x1b[0m', err);
        rl.close();
        resolve(null);
      });
  });
}

/**
 * 从已保存配置快速加载
 */
export async function loadAndRunWithTemplate(templatePath: string): Promise<InteractiveAnswers | null> {
  const config = await loadConfigTemplate(templatePath);
  if (!config) {
    console.log(`\x1b[31m无法加载配置文件: ${templatePath}\x1b[0m`);
    return null;
  }

  console.log(`\x1b[32m已从配置模板加载: ${templatePath}\x1b[0m`);
  console.log(`  处方文件: ${config.medications}`);
  console.log(`  检验文件: ${config.labs}`);
  console.log(`  护理文件: ${config.nursing}`);
  console.log(`  输出目录: ${config.output}`);
  console.log(`  时间窗口: ${config.timeWindow} 小时`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const confirmed = await promptConfirm('确认使用此配置开始检测?', rl, true);
  rl.close();

  if (!confirmed) {
    console.log('\x1b[31m已取消操作\x1b[0m');
    return null;
  }

  return config;
}

export type { InteractiveAnswers };
