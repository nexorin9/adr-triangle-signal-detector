/**
 * ADR 告警卡片 HTML 报告生成器
 *
 * 生成精美的 HTML 格式 ADR 信号告警卡片，支持内联 ECharts 图表
 */

import type { ADRSignal } from '../engine/types.js';
import { SignalSeverity } from '../engine/types.js';
import {
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  SEVERITY_RECOMMENDATIONS,
} from '../engine/severity-calculator.js';
import { generateBriefExplanation } from '../engine/explanation-generator.js';

// ==================== 类型定义 ====================

export interface AlertCardOptions {
  title?: string;
  includeCharts?: boolean;
  includeExplanations?: boolean;
}

// ==================== 工具函数 ====================

/**
 * 格式化日期时间
 */
function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * 格式化日期（短格式）
 */
function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 获取严重度颜色
 */
function getSeverityColor(severity: SignalSeverity): string {
  return SEVERITY_COLORS[severity] || '#999999';
}

/**
 * 获取严重度标签
 */
function getSeverityLabel(severity: SignalSeverity): string {
  return SEVERITY_LABELS[severity] || '未知';
}

/**
 * 生成随机 ID
 */
function generateId(): string {
  return `adr-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// ==================== ECharts 配置生成 ====================

/**
 * 生成雷达图配置（单信号）
 */
function generateRadarChartConfig(signal: ADRSignal): string {
  const chartId = `radar-${generateId()}`;
  const medicationScore = signal.medicationScore;
  const labScore = signal.labScore;
  const nursingScore = signal.nursingScore;
  const totalScore = Math.min(signal.totalScore, 15); // 限制最大值为15

  const config = {
    chartId,
    option: {
      backgroundColor: 'transparent',
      radar: {
        indicator: [
          { name: '药品可疑度', max: 10 },
          { name: '检验异常度', max: 10 },
          { name: '护理体征度', max: 10 },
          { name: '综合评分', max: 15 },
        ],
        radius: '60%',
        axisName: {
          color: '#666',
          fontSize: 10,
        },
        splitArea: {
          areaStyle: {
            color: ['rgba(200,200,200,0.05)', 'rgba(200,200,200,0.1)'],
          },
        },
        axisLine: {
          lineStyle: {
            color: 'rgba(200,200,200,0.3)',
          },
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(200,200,200,0.2)',
          },
        },
      },
      series: [
        {
          type: 'radar',
          data: [
            {
              value: [medicationScore, labScore, nursingScore, totalScore],
              name: '信号评分',
              areaStyle: {
                color: getSeverityColor(signal.severity) + '40',
              },
            },
          ],
          label: {
            show: true,
            formatter: '{c}',
            fontSize: 10,
          },
        },
      ],
    },
  };

  return JSON.stringify(config);
}

/**
 * 生成时间轴 HTML
 */
function generateTimelineChart(signal: ADRSignal): string {
  const chartId = `timeline-${generateId()}`;

  // 收集时间点
  const events: { time: string; label: string; type: string }[] = [];

  if (signal.medication.startTime) {
    events.push({
      time: formatDateTime(signal.medication.startTime),
      label: `用药：${signal.medication.medicationName || '未知药品'}`,
      type: 'medication',
    });
  }

  if (signal.labAbnormality.testTime) {
    events.push({
      time: formatDateTime(signal.labAbnormality.testTime),
      label: `检验异常：${signal.labAbnormality.testName || '未知项目'}`,
      type: 'lab',
    });
  }

  if (signal.nursingFinding.assessmentTime) {
    events.push({
      time: formatDateTime(signal.nursingFinding.assessmentTime),
      label: `护理评估`,
      type: 'nursing',
    });
  }

  if (signal.detectionTime) {
    events.push({
      time: formatDateTime(signal.detectionTime),
      label: `信号检出`,
      type: 'detection',
    });
  }

  // 按时间排序
  events.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  // 生成 HTML 时间轴
  const typeColors: Record<string, string> = {
    medication: '#1890ff',
    lab: '#52c41a',
    nursing: '#faad14',
    detection: '#ff4d4f',
  };

  const timelineHtml = events
    .map(
      (event) => `
    <div style="display: flex; align-items: center; margin-bottom: 8px;">
      <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: ${
        typeColors[event.type] || '#999'
      }; margin-right: 8px;"></span>
      <span style="color: #666; font-size: 12px; min-width: 140px;">${event.time}</span>
      <span style="color: #333; font-size: 12px;">${event.label}</span>
    </div>
  `
    )
    .join('');

  return `
    <div id="${chartId}" style="width: 100%; min-height: 80px;">
      <div style="font-size: 11px; color: #999; margin-bottom: 8px;">关联时间轴</div>
      ${timelineHtml}
    </div>
  `;
}

// ==================== 单个告警卡片生成 ====================

/**
 * 生成单个 ADR 信号的告警卡片 HTML
 */
function generateSingleAlertCard(signal: ADRSignal, options: AlertCardOptions = {}): string {
  const { includeCharts = true, includeExplanations = true } = options;

  const severityColor = getSeverityColor(signal.severity);
  const severityLabel = getSeverityLabel(signal.severity);
  const recommendation = SEVERITY_RECOMMENDATIONS[signal.severity];
  const briefExplanation = includeExplanations ? generateBriefExplanation(signal) : '';

  // 药品信息
  const medicationInfo = signal.medication;
  const medName = medicationInfo.medicationName || '未知药品';
  const medDosage = medicationInfo.dosage || '';
  const medUnit = medicationInfo.unit || '';
  const medRoute = medicationInfo.route || '未知途径';
  const medStartTime = formatDateTime(medicationInfo.startTime);

  // 检验异常信息
  const labInfo = signal.labAbnormality;
  const labName = labInfo.testName || '未知项目';
  const labValue = labInfo.testValue ?? '';
  const labUnit = labInfo.unit || '';
  const labDirection = labInfo.abnormalDirection === 'high' ? '升高' : labInfo.abnormalDirection === 'low' ? '降低' : '异常';
  const labTime = formatDateTime(labInfo.testTime);

  // 护理评估信息
  const nursingInfo = signal.nursingFinding;
  const symptoms = nursingInfo.symptoms?.join('、') || '';
  const skinFindings = nursingInfo.skinFindings?.join('、') || '';
  const temp = nursingInfo.temperature ? `${nursingInfo.temperature}℃` : '';
  const bpSys = nursingInfo.bloodPressureSystolic ? `${nursingInfo.bloodPressureSystolic}mmHg` : '';
  const hr = nursingInfo.heartRate ? `${nursingInfo.heartRate}次/分` : '';
  const nursingTime = formatDateTime(nursingInfo.assessmentTime);

  // 时间窗口
  const timeWindowStart = formatDate(signal.timeWindowStart);
  const timeWindowEnd = formatDate(signal.timeWindowEnd);

  // 雷达图容器
  const radarContainer = includeCharts
    ? `<div id="radar-placeholder-${signal.id}" style="width: 180px; height: 160px;"></div>`
    : '';

  // 时间轴
  const timelineHtml = includeCharts ? generateTimelineChart(signal) : '';

  return `
    <div style="border: 2px solid ${severityColor}; border-radius: 8px; margin-bottom: 20px; background: #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
      <!-- 卡片头部 -->
      <div style="background: ${severityColor}; padding: 12px 16px; border-radius: 6px 6px 0 0;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center;">
            <span style="font-size: 20px; margin-right: 8px;">⚠️</span>
            <span style="color: #fff; font-size: 16px; font-weight: bold;">ADR 信号预警</span>
          </div>
          <span style="background: rgba(255,255,255,0.2); padding: 4px 12px; border-radius: 12px; color: #fff; font-size: 12px;">
            ${severityLabel}
          </span>
        </div>
      </div>

      <!-- 患者信息 -->
      <div style="padding: 16px; border-bottom: 1px solid #eee;">
        <div style="display: flex; align-items: center; margin-bottom: 8px;">
          <span style="font-size: 24px; margin-right: 12px;">👤</span>
          <div>
            <div style="font-size: 16px; font-weight: bold; color: #333;">${signal.patientName || '未知患者'}</div>
            <div style="font-size: 12px; color: #999;">ID: ${signal.patientId}${signal.department ? ` | 科室: ${signal.department}` : ''}</div>
          </div>
        </div>
        ${signal.explanation || briefExplanation ? `
        <div style="background: #f5f5f5; padding: 10px 12px; border-radius: 4px; font-size: 13px; color: #666; line-height: 1.6; margin-top: 8px;">
          ${signal.explanation || briefExplanation}
        </div>
        ` : ''}
      </div>

      <!-- 三角要素详情 -->
      <div style="padding: 16px;">
        <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">🔺 三角关联信号</div>

        <!-- 药品信息 -->
        <div style="background: #e6f7ff; padding: 12px; border-radius: 6px; margin-bottom: 10px; border-left: 4px solid #1890ff;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="font-size: 13px; font-weight: bold; color: #1890ff;">💊 药品信息</div>
            <div style="font-size: 12px; color: #1890ff;">评分: <strong>${signal.medicationScore.toFixed(1)}</strong></div>
          </div>
          <div style="margin-top: 6px; font-size: 13px; color: #333;">
            <div><strong>${medName}</strong>${medDosage ? ` ${medDosage}${medUnit}` : ''}</div>
            <div style="color: #666; font-size: 12px;">途径: ${medRoute} | 开始: ${medStartTime}</div>
          </div>
        </div>

        <!-- 检验异常 -->
        <div style="background: #fff7e6; padding: 12px; border-radius: 6px; margin-bottom: 10px; border-left: 4px solid #faad14;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="font-size: 13px; font-weight: bold; color: #fa8c16;">🧪 检验异常</div>
            <div style="font-size: 12px; color: #fa8c16;">评分: <strong>${signal.labScore.toFixed(1)}</strong></div>
          </div>
          <div style="margin-top: 6px; font-size: 13px; color: #333;">
            <div><strong>${labName}</strong>: ${labValue} ${labUnit} <span style="color: #ff4d4f;">(${labDirection})</span></div>
            <div style="color: #666; font-size: 12px;">参考: ${labInfo.referenceRange || 'N/A'} | 检验: ${labTime}</div>
          </div>
        </div>

        <!-- 护理评估 -->
        <div style="background: #f6ffed; padding: 12px; border-radius: 6px; margin-bottom: 10px; border-left: 4px solid #52c41a;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="font-size: 13px; font-weight: bold; color: #52c41a;">📋 护理评估</div>
            <div style="font-size: 12px; color: #52c41a;">评分: <strong>${signal.nursingScore.toFixed(1)}</strong></div>
          </div>
          <div style="margin-top: 6px; font-size: 13px; color: #333;">
            ${symptoms ? `<div>症状: ${symptoms}</div>` : ''}
            ${skinFindings ? `<div>皮肤: ${skinFindings}</div>` : ''}
            ${temp || bpSys || hr ? `<div>体征: ${[temp, bpSys, hr].filter(Boolean).join(' / ')}</div>` : ''}
            <div style="color: #666; font-size: 12px;">评估: ${nursingTime}</div>
          </div>
        </div>

        <!-- 综合评分 -->
        <div style="background: linear-gradient(135deg, ${severityColor}15, ${severityColor}30); padding: 12px; border-radius: 6px; margin-bottom: 10px; text-align: center;">
          <div style="font-size: 12px; color: #666; margin-bottom: 4px;">综合评分</div>
          <div style="font-size: 32px; font-weight: bold; color: ${severityColor};">${signal.totalScore.toFixed(1)}</div>
          <div style="font-size: 12px; color: #666;">时间窗口: ${timeWindowStart} ~ ${timeWindowEnd}</div>
        </div>

        <!-- 雷达图 -->
        ${radarContainer}

        <!-- 时间轴 -->
        ${timelineHtml}

        <!-- 处置建议 -->
        <div style="background: #fff2e8; padding: 12px; border-radius: 6px; margin-top: 12px; border-left: 4px solid #ff4d4f;">
          <div style="font-size: 13px; font-weight: bold; color: #ff4d4f; margin-bottom: 4px;">💡 处置建议</div>
          <div style="font-size: 13px; color: #666;">${recommendation}</div>
        </div>
      </div>

      <!-- 卡片底部 -->
      <div style="background: #fafafa; padding: 8px 16px; border-radius: 0 0 6px 6px; font-size: 11px; color: #999; text-align: right;">
        信号ID: ${signal.id} | 检测时间: ${formatDateTime(signal.detectionTime)}
      </div>
    </div>
  `;
}

// ==================== 主报告生成函数 ====================

/**
 * 生成 ADR 告警卡片 HTML 报告
 *
 * @param signals ADR 信号数组
 * @param options 生成选项
 * @returns HTML 字符串
 */
export function generateAlertCard(
  signals: ADRSignal[],
  options: AlertCardOptions = {}
): string {
  const { title = '药品不良反应三角信号预警报告', includeCharts = true } = options;

  if (!signals || signals.length === 0) {
    return generateEmptyReport();
  }

  const now = formatDateTime(new Date());
  const totalSignals = signals.length;

  // 按严重度排序（危重 > 重度 > 中度 > 轻度）
  const severityOrder: Record<SignalSeverity, number> = {
    [SignalSeverity.CRITICAL]: 0,
    [SignalSeverity.HIGH]: 1,
    [SignalSeverity.MEDIUM]: 2,
    [SignalSeverity.LOW]: 3,
  };
  const sortedSignals = [...signals].sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );

  // 统计摘要
  const criticalCount = signals.filter(s => s.severity === SignalSeverity.CRITICAL).length;
  const highCount = signals.filter(s => s.severity === SignalSeverity.HIGH).length;
  const mediumCount = signals.filter(s => s.severity === SignalSeverity.MEDIUM).length;
  const lowCount = signals.filter(s => s.severity === SignalSeverity.LOW).length;

  // 生成单个卡片
  const cardsHtml = sortedSignals.map(signal => generateSingleAlertCard(signal, options)).join('');

  // ECharts CDN
  const echartsScript = `
    <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  `;

  // 渲染雷达图的脚本
  const renderRadarScripts = sortedSignals
    .map(signal => {
      const config = generateRadarChartConfig(signal);
      const parsed = JSON.parse(config);
      return `
        (function() {
          var chartDom = document.getElementById('radar-placeholder-${signal.id}');
          if (chartDom) {
            var chart = echarts.init(chartDom, null, { renderer: 'canvas' });
            chart.setOption(${JSON.stringify(parsed.option)});
          }
        })();
      `;
    })
    .join('');

  const initScript = `
    <script>
      ${echartsScript}
      document.addEventListener('DOMContentLoaded', function() {
        setTimeout(function() {
          ${renderRadarScripts}
        }, 100);
      });
    </script>
  `;

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    * {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #f0f2f5;
      margin: 0;
      padding: 20px;
      color: #333;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
    }
    .report-header {
      background: linear-gradient(135deg, #1890ff, #096dd9);
      color: #fff;
      padding: 24px;
      border-radius: 8px;
      margin-bottom: 20px;
      box-shadow: 0 4px 12px rgba(24, 144, 255, 0.3);
    }
    .report-header h1 {
      margin: 0 0 8px 0;
      font-size: 24px;
      font-weight: bold;
    }
    .report-header .subtitle {
      font-size: 14px;
      opacity: 0.9;
    }
    .summary-cards {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 20px;
    }
    .summary-card {
      flex: 1;
      min-width: 120px;
      background: #fff;
      padding: 16px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      text-align: center;
    }
    .summary-card .number {
      font-size: 28px;
      font-weight: bold;
    }
    .summary-card .label {
      font-size: 12px;
      color: #666;
      margin-top: 4px;
    }
    .summary-card.critical { border-top: 3px solid #722ed1; }
    .summary-card.critical .number { color: #722ed1; }
    .summary-card.high { border-top: 3px solid #ff4d4f; }
    .summary-card.high .number { color: #ff4d4f; }
    .summary-card.medium { border-top: 3px solid #faad14; }
    .summary-card.medium .number { color: #faad14; }
    .summary-card.low { border-top: 3px solid #52c41a; }
    .summary-card.low .number { color: #52c41a; }
    .summary-card.total { border-top: 3px solid #1890ff; }
    .summary-card.total .number { color: #1890ff; }
    .alert-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .report-footer {
      text-align: center;
      padding: 20px;
      color: #999;
      font-size: 12px;
    }
    @media print {
      body { background: #fff; }
      .summary-card { box-shadow: none; border: 1px solid #eee; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="report-header">
      <h1>${title}</h1>
      <div class="subtitle">生成时间: ${now} | 共检测到 ${totalSignals} 个 ADR 信号</div>
    </div>

    <div class="summary-cards">
      <div class="summary-card total">
        <div class="number">${totalSignals}</div>
        <div class="label">信号总数</div>
      </div>
      <div class="summary-card critical">
        <div class="number">${criticalCount}</div>
        <div class="label">危重</div>
      </div>
      <div class="summary-card high">
        <div class="number">${highCount}</div>
        <div class="label">重度</div>
      </div>
      <div class="summary-card medium">
        <div class="number">${mediumCount}</div>
        <div class="label">中度</div>
      </div>
      <div class="summary-card low">
        <div class="number">${lowCount}</div>
        <div class="label">轻度</div>
      </div>
    </div>

    <div class="alert-list">
      ${cardsHtml}
    </div>

    <div class="report-footer">
      <p>※ 本报告由 ADR 三角信号预警系统自动生成，仅供参考。</p>
      <p>具体诊断和治疗方案请遵医嘱。</p>
    </div>
  </div>
  ${includeCharts ? initScript : ''}
</body>
</html>`;

  return html;
}

/**
 * 生成空报告（无信号时）
 */
function generateEmptyReport(): string {
  const now = formatDateTime(new Date());

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ADR 信号预警报告</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #f0f2f5;
      margin: 0;
      padding: 20px;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }
    .empty-report {
      background: #fff;
      padding: 48px;
      border-radius: 8px;
      text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    .empty-report .icon {
      font-size: 64px;
      margin-bottom: 16px;
    }
    .empty-report h2 {
      color: #52c41a;
      margin: 0 0 8px 0;
    }
    .empty-report p {
      color: #999;
      margin: 0;
    }
    .empty-report .time {
      margin-top: 16px;
      font-size: 12px;
      color: #ccc;
    }
  </style>
</head>
<body>
  <div class="empty-report">
    <div class="icon">✅</div>
    <h2>未检测到 ADR 信号</h2>
    <p>本次分析未发现药品不良反应三角关联信号</p>
    <div class="time">生成时间: ${now}</div>
  </div>
</body>
</html>`;
}

/**
 * 保存 HTML 报告到文件
 */
export async function saveAlertCardToFile(
  signals: ADRSignal[],
  outputPath: string,
  options: AlertCardOptions = {}
): Promise<void> {
  const html = generateAlertCard(signals, options);
  const { writeFileSync } = await import('fs');
  writeFileSync(outputPath, html, 'utf-8');
}

/**
 * 生成输出文件名
 */
export function generateOutputFilename(prefix = 'adr-alerts'): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${prefix}-${year}${month}${day}-${hours}${minutes}${seconds}.html`;
}
