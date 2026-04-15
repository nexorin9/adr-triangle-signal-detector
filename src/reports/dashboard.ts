/**
 * ADR 信号汇总 HTML 仪表盘
 *
 * 生成 ADR 信号的汇总统计仪表盘，支持 ECharts 可视化图表
 */

import type { ADRSignal } from '../engine/types.js';
import { SignalSeverity } from '../engine/types.js';
import { SEVERITY_COLORS, SEVERITY_LABELS } from '../engine/severity-calculator.js';
import { generateOutputFilename } from './html-report.js';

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
 * 生成随机 ID
 */
function generateId(): string {
  return `dash-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// ==================== 数据统计函数 ====================

/**
 * 按科室统计信号数量
 */
function getDepartmentStats(signals: ADRSignal[]): { department: string; count: number }[] {
  const deptMap = new Map<string, number>();
  for (const signal of signals) {
    const dept = signal.department || '未知科室';
    deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
  }
  return Array.from(deptMap.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * 按严重度统计信号数量
 */
function getSeverityStats(signals: ADRSignal[]): Record<SignalSeverity, number> {
  return {
    [SignalSeverity.CRITICAL]: signals.filter(s => s.severity === SignalSeverity.CRITICAL).length,
    [SignalSeverity.HIGH]: signals.filter(s => s.severity === SignalSeverity.HIGH).length,
    [SignalSeverity.MEDIUM]: signals.filter(s => s.severity === SignalSeverity.MEDIUM).length,
    [SignalSeverity.LOW]: signals.filter(s => s.severity === SignalSeverity.LOW).length,
  };
}

/**
 * 获取 Top N 可疑药品
 */
function getTopMedications(signals: ADRSignal[], n = 5): { medicationName: string; count: number }[] {
  const medMap = new Map<string, number>();
  for (const signal of signals) {
    const medName = signal.medication.medicationName || '未知药品';
    medMap.set(medName, (medMap.get(medName) || 0) + 1);
  }
  return Array.from(medMap.entries())
    .map(([medicationName, count]) => ({ medicationName, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

/**
 * 按检测日期统计信号（用于时间线折线图）
 */
function getDailyTrend(signals: ADRSignal[]): { date: string; count: number; critical: number; high: number }[] {
  const dateMap = new Map<string, { total: number; critical: number; high: number }>();

  for (const signal of signals) {
    const dateStr = formatDate(signal.detectionTime);
    const existing = dateMap.get(dateStr) || { total: 0, critical: 0, high: 0 };
    existing.total++;
    if (signal.severity === SignalSeverity.CRITICAL) existing.critical++;
    if (signal.severity === SignalSeverity.HIGH) existing.high++;
    dateMap.set(dateStr, existing);
  }

  return Array.from(dateMap.entries())
    .map(([date, stats]) => ({ date, count: stats.total, critical: stats.critical, high: stats.high }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ==================== ECharts 配置生成 ====================

/**
 * 生成科室分布柱状图配置
 */
function generateDepartmentChartConfig(deptStats: { department: string; count: number }[]): string {
  const chartId = `dept-chart-${generateId()}`;
  const departments = deptStats.map(d => d.department);
  const counts = deptStats.map(d => d.count);

  const config = {
    chartId,
    option: {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: departments,
        axisLabel: {
          rotate: departments.length > 5 ? 30 : 0,
          fontSize: 10,
        },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
      },
      series: [
        {
          type: 'bar',
          data: counts,
          itemStyle: {
            color: '#1890ff',
            borderRadius: [4, 4, 0, 0],
          },
          label: {
            show: true,
            position: 'top',
            fontSize: 10,
          },
        },
      ],
    },
  };

  return JSON.stringify(config);
}

/**
 * 生成严重度饼图配置
 */
function generateSeverityPieChartConfig(severityStats: Record<SignalSeverity, number>): string {
  const chartId = `severity-chart-${generateId()}`;
  const data = [
    { name: '危重', value: severityStats[SignalSeverity.CRITICAL], itemStyle: { color: SEVERITY_COLORS[SignalSeverity.CRITICAL] } },
    { name: '重度', value: severityStats[SignalSeverity.HIGH], itemStyle: { color: SEVERITY_COLORS[SignalSeverity.HIGH] } },
    { name: '中度', value: severityStats[SignalSeverity.MEDIUM], itemStyle: { color: SEVERITY_COLORS[SignalSeverity.MEDIUM] } },
    { name: '轻度', value: severityStats[SignalSeverity.LOW], itemStyle: { color: SEVERITY_COLORS[SignalSeverity.LOW] } },
  ].filter(d => d.value > 0);

  const config = {
    chartId,
    option: {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
      },
      legend: {
        orient: 'vertical',
        right: '5%',
        top: 'center',
        textStyle: { fontSize: 11 },
      },
      series: [
        {
          type: 'pie',
          radius: ['35%', '60%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            show: true,
            formatter: '{b}\n{c}',
            fontSize: 11,
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 13,
              fontWeight: 'bold',
            },
          },
          data,
        },
      ],
    },
  };

  return JSON.stringify(config);
}

/**
 * 生成时间趋势折线图配置
 */
function generateTrendLineChartConfig(dailyTrend: { date: string; count: number; critical: number; high: number }[]): string {
  const chartId = `trend-chart-${generateId()}`;
  const dates = dailyTrend.map(d => d.date);
  const totalCounts = dailyTrend.map(d => d.count);
  const criticalCounts = dailyTrend.map(d => d.critical);
  const highCounts = dailyTrend.map(d => d.high);

  const config = {
    chartId,
    option: {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
      },
      legend: {
        data: ['总信号', '危重', '重度'],
        top: 0,
        textStyle: { fontSize: 10 },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '25%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: {
          rotate: dates.length > 7 ? 30 : 0,
          fontSize: 9,
        },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
      },
      series: [
        {
          name: '总信号',
          type: 'line',
          data: totalCounts,
          smooth: true,
          lineStyle: { width: 2 },
          itemStyle: { color: '#1890ff' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(24,144,255,0.3)' },
                { offset: 1, color: 'rgba(24,144,255,0.05)' },
              ],
            },
          },
        },
        {
          name: '危重',
          type: 'line',
          data: criticalCounts,
          smooth: true,
          lineStyle: { width: 2 },
          itemStyle: { color: SEVERITY_COLORS[SignalSeverity.CRITICAL] },
        },
        {
          name: '重度',
          type: 'line',
          data: highCounts,
          smooth: true,
          lineStyle: { width: 2 },
          itemStyle: { color: SEVERITY_COLORS[SignalSeverity.HIGH] },
        },
      ],
    },
  };

  return JSON.stringify(config);
}

// ==================== 汇总卡片生成 ====================

/**
 * 生成 Top5 可疑药品卡片 HTML
 */
function generateTopMedicationsCard(topMeds: { medicationName: string; count: number }[]): string {
  if (topMeds.length === 0) {
    return `
      <div style="background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">💊 Top 5 可疑药品</div>
        <div style="color: #999; font-size: 13px; text-align: center; padding: 20px 0;">暂无数据</div>
      </div>
    `;
  }

  const maxCount = topMeds[0]?.count || 1;
  const itemsHtml = topMeds
    .map((med, idx) => {
      const barWidth = Math.round((med.count / maxCount) * 100);
      return `
        <div style="margin-bottom: 8px;">
          <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 2px;">
            <span style="color: #333;">${idx + 1}. ${med.medicationName}</span>
            <span style="color: #666;">${med.count}次</span>
          </div>
          <div style="height: 6px; background: #f0f0f0; border-radius: 3px; overflow: hidden;">
            <div style="height: 100%; width: ${barWidth}%; background: linear-gradient(90deg, #1890ff, #096dd9); border-radius: 3px;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div style="background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
      <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">💊 Top 5 可疑药品</div>
      ${itemsHtml}
    </div>
  `;
}

/**
 * 生成信号列表卡片（点击跳转用）
 */
function generateSignalListCard(signals: ADRSignal[]): string {
  const severityOrder: Record<SignalSeverity, number> = {
    [SignalSeverity.CRITICAL]: 0,
    [SignalSeverity.HIGH]: 1,
    [SignalSeverity.MEDIUM]: 2,
    [SignalSeverity.LOW]: 3,
  };
  const sorted = [...signals].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const itemsHtml = sorted
    .slice(0, 20)
    .map(signal => {
      const color = SEVERITY_COLORS[signal.severity];
      const label = SEVERITY_LABELS[signal.severity];
      return `
        <div style="display: flex; align-items: center; padding: 8px 0; border-bottom: 1px solid #f0f0f0; cursor: pointer;"
             onclick="scrollToSignal('${signal.id}')"
             onmouseover="this.style.background='#f5f5f5'"
             onmouseout="this.style.background='transparent'">
          <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${color}; margin-right: 8px;"></span>
          <span style="flex: 1; font-size: 12px; color: #333;">${signal.patientName || signal.patientId}</span>
          <span style="font-size: 11px; color: ${color}; background: ${color}20; padding: 2px 6px; border-radius: 3px; margin-right: 8px;">${label}</span>
          <span style="font-size: 11px; color: #999;">${signal.medication.medicationName}</span>
        </div>
      `;
    })
    .join('');

  const moreCount = sorted.length - 20;
  const moreHtml = moreCount > 0
    ? `<div style="text-align: center; padding: 8px; color: #999; font-size: 12px;">还有 ${moreCount} 条...</div>`
    : '';

  return `
    <div style="background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
      <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">📋 信号列表（点击跳转详情）</div>
      <div style="max-height: 300px; overflow-y: auto;">
        ${itemsHtml}
        ${moreHtml}
      </div>
    </div>
  `;
}

// ==================== 主报告生成函数 ====================

/**
 * 生成 ADR 信号汇总仪表盘 HTML
 *
 * @param signals ADR 信号数组
 * @param options 生成选项
 * @returns HTML 字符串
 */
export function generateDashboard(signals: ADRSignal[], options: { title?: string } = {}): string {
  const { title = 'ADR 信号汇总仪表盘' } = options;

  const now = formatDateTime(new Date());
  const totalSignals = signals.length;

  // 统计数据
  const deptStats = getDepartmentStats(signals);
  const severityStats = getSeverityStats(signals);
  const topMeds = getTopMedications(signals, 5);
  const dailyTrend = getDailyTrend(signals);

  const criticalCount = severityStats[SignalSeverity.CRITICAL];
  const highCount = severityStats[SignalSeverity.HIGH];
  const mediumCount = severityStats[SignalSeverity.MEDIUM];
  const lowCount = severityStats[SignalSeverity.LOW];

  // ECharts 配置
  const deptChartConfig = generateDepartmentChartConfig(deptStats);
  const severityChartConfig = generateSeverityPieChartConfig(severityStats);
  const trendChartConfig = generateTrendLineChartConfig(dailyTrend);

  const deptChart = JSON.parse(deptChartConfig);
  const severityChart = JSON.parse(severityChartConfig);
  const trendChart = JSON.parse(trendChartConfig);

  // ECharts CDN
  const echartsScript = `
    <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  `;

  // 渲染图表的脚本
  const renderChartsScript = `
    (function() {
      setTimeout(function() {
        // 科室分布图
        var deptChartDom = document.getElementById('${deptChart.chartId}');
        if (deptChartDom && echarts) {
          var deptChart = echarts.init(deptChartDom, null, { renderer: 'canvas' });
          deptChart.setOption(${JSON.stringify(deptChart.option)});
        }

        // 严重度饼图
        var severityChartDom = document.getElementById('${severityChart.chartId}');
        if (severityChartDom && echarts) {
          var severityChart = echarts.init(severityChartDom, null, { renderer: 'canvas' });
          severityChart.setOption(${JSON.stringify(severityChart.option)});
        }

        // 时间趋势图
        var trendChartDom = document.getElementById('${trendChart.chartId}');
        if (trendChartDom && echarts) {
          var trendChart = echarts.init(trendChartDom, null, { renderer: 'canvas' });
          trendChart.setOption(${JSON.stringify(trendChart.option)});
        }
      }, 100);
    })();
  `;

  const initScript = `
    <script>
      ${echartsScript}
      document.addEventListener('DOMContentLoaded', function() {
        ${renderChartsScript}
      });
      ${renderChartsScript}
    </script>
  `;

  // 信号列表卡片
  const signalListCard = generateSignalListCard(signals);

  // Top 药品卡片
  const topMedsCard = generateTopMedicationsCard(topMeds);

  // 图表占位符容器
  const chartsHtml = `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
      <div style="background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">🏥 科室信号分布</div>
        <div id="${deptChart.chartId}" style="width: 100%; height: 220px;"></div>
      </div>
      <div style="background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">📊 严重度分布</div>
        <div id="${severityChart.chartId}" style="width: 100%; height: 220px;"></div>
      </div>
    </div>
    <div style="background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); margin-bottom: 20px;">
      <div style="font-size: 14px; font-weight: bold; color: #333; margin-bottom: 12px;">📈 信号时间趋势</div>
      <div id="${trendChart.chartId}" style="width: 100%; height: 200px;"></div>
    </div>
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
      max-width: 1200px;
      margin: 0 auto;
    }
    .dashboard-header {
      background: linear-gradient(135deg, #722ed1, #531d93);
      color: #fff;
      padding: 24px;
      border-radius: 8px;
      margin-bottom: 20px;
      box-shadow: 0 4px 12px rgba(114, 46, 209, 0.3);
    }
    .dashboard-header h1 {
      margin: 0 0 8px 0;
      font-size: 24px;
      font-weight: bold;
    }
    .dashboard-header .subtitle {
      font-size: 14px;
      opacity: 0.9;
    }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }
    .summary-card {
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
    .summary-card.critical { border-top: 3px solid ${SEVERITY_COLORS[SignalSeverity.CRITICAL]}; }
    .summary-card.critical .number { color: ${SEVERITY_COLORS[SignalSeverity.CRITICAL]}; }
    .summary-card.high { border-top: 3px solid ${SEVERITY_COLORS[SignalSeverity.HIGH]}; }
    .summary-card.high .number { color: ${SEVERITY_COLORS[SignalSeverity.HIGH]}; }
    .summary-card.medium { border-top: 3px solid ${SEVERITY_COLORS[SignalSeverity.MEDIUM]}; }
    .summary-card.medium .number { color: ${SEVERITY_COLORS[SignalSeverity.MEDIUM]}; }
    .summary-card.low { border-top: 3px solid ${SEVERITY_COLORS[SignalSeverity.LOW]}; }
    .summary-card.low .number { color: ${SEVERITY_COLORS[SignalSeverity.LOW]}; }
    .summary-card.total { border-top: 3px solid #722ed1; }
    .summary-card.total .number { color: #722ed1; }
    .bottom-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .dashboard-footer {
      text-align: center;
      padding: 20px;
      color: #999;
      font-size: 12px;
    }
    @media (max-width: 768px) {
      .summary-cards { grid-template-columns: repeat(3, 1fr); }
      .bottom-grid { grid-template-columns: 1fr; }
    }
    @media print {
      body { background: #fff; }
      .summary-card, .chart-card { box-shadow: none; border: 1px solid #eee; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="dashboard-header">
      <h1>${title}</h1>
      <div class="subtitle">生成时间: ${now} | 共 ${totalSignals} 个 ADR 信号</div>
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

    ${chartsHtml}

    <div class="bottom-grid">
      ${signalListCard}
      ${topMedsCard}
    </div>

    <div class="dashboard-footer">
      <p>※ 本仪表盘由 ADR 三角信号预警系统自动生成</p>
    </div>
  </div>

  <script>
    function scrollToSignal(signalId) {
      var alertCards = document.querySelectorAll('[id^="adr-alert-"]');
      for (var i = 0; i < alertCards.length; i++) {
        var card = alertCards[i];
        if (card.dataset.signalId === signalId) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.style.boxShadow = '0 0 0 3px #1890ff';
          setTimeout(function() {
            card.style.boxShadow = '';
          }, 2000);
          break;
        }
      }
    }
  </script>
  ${initScript}
</body>
</html>`;

  return html;
}

/**
 * 生成仪表盘输出文件名
 */
export function generateDashboardFilename(): string {
  return generateOutputFilename('adr-dashboard');
}

/**
 * 保存仪表盘 HTML 到文件
 */
export async function saveDashboardToFile(
  signals: ADRSignal[],
  outputPath: string
): Promise<void> {
  const html = generateDashboard(signals);
  const { writeFileSync } = await import('fs');
  writeFileSync(outputPath, html, 'utf-8');
}
