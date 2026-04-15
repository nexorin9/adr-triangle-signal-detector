# ADR 三角信号预警系统

药品不良反应三角信号预警系统 — 将「处方信号 + 检验异常值 + 护理评估记录」三角关联，在药物不良反应被正式记录前发现潜在信号并生成预警标签，辅助临床药师和质控办主动监护患者用药安全。

## 项目背景

临床上，药品不良反应（ADR）往往在检验结果异常或护理记录出现体征后才被发现，错失早期干预时机。本系统通过三角信号检测机制，将**处方记录**、**检验结果**、**护理评估**三个维度关联，在 ADR 被正式记录前主动发现潜在信号，帮助药师和质控人员提前介入。

核心逻辑：若某患者使用了高风险药品，随后出现检验异常（如肝功能升高、血小板下降），且护理记录出现相应体征（如皮疹、寒战），则触发三角信号告警。

## 功能特性

- **三角信号检测**：关联处方、检验、护理三个维度发现 ADR 信号
- **多格式数据支持**：支持 CSV、Excel（.xlsx/.xls）、JSON 格式的处方/检验/护理数据导入
- **字段映射配置**：支持用户自定义列名映射，兼容国内各 HIS 系统常见列名
- **严重度分级**：信号分为轻度（LOW）、中度（MEDIUM）、重度（HIGH）、危重（CRITICAL）四个等级
- **可视化报告**：生成 HTML 告警卡片（单患者详情）和 HTML 仪表盘（全局统计）
- **CLI 交互工具**：支持命令行批量处理和交互式数据导入引导
- **Mock LLM 说明**：基于规则模板自动生成 ADR 类型推断说明草稿（不调用外部 LLM API）
- **Docker 支持**：提供多阶段构建的 Docker 镜像，可在容器中直接运行

## 技术架构

| 层次 | 技术选型 |
|------|----------|
| 语言 | TypeScript / Node.js (ES2022) |
| 数据解析 | PapaParse（CSV）、ExcelJS（Excel） |
| CLI 框架 | Commander |
| 测试框架 | Vitest |
| 图表可视化 | ECharts（内联于 HTML 报告中） |
| 容器化 | Docker（multi-stage build） |

## 目录结构

```
adr-triangle-signal-detector/
├── src/
│   ├── cli/           # 命令行入口（commander 实现）
│   ├── config/        # 配置文件加载（JSON/YAML）
│   ├── data/          # 多格式数据加载器（CSV/Excel/JSON）
│   ├── engine/        # 规则引擎（药品/检验/护理/三角检测/严重度/说明生成）
│   ├── reports/       # 报告生成器（HTML 告警卡/仪表盘/CSV/JSON）
│   └── utils/         # 工具函数（logger 等）
├── tests/             # Vitest 单元测试（19 个测试文件）
├── data/synthetic/    # 合成测试数据集（20 条处方/检验/护理记录）
├── config/            # 配置文件模板
├── scripts/           # 便捷运行脚本
└── output/           # CLI 输出目录（运行时生成）
```

## 环境要求

- **Node.js**：≥ 18.0.0（建议 Node.js 20 LTS）
- **操作系统**：Windows/macOS/Linux
- **Docker**（可选）：用于容器化部署

## 安装

```bash
git clone <repository-url>
cd adr-triangle-signal-detector
npm install
```

## 构建

```bash
# TypeScript 编译
npm run build

# 运行测试
npm run test

# 开发模式（直接运行 tsx）
npm run dev -- --help
```

## 使用方法

### 基本用法

```bash
# 一次性指定所有数据文件，输出全部格式
npm run dev -- \
  --medications data/synthetic/medication-orders.csv \
  --labs data/synthetic/lab-results.csv \
  --nursing data/synthetic/nursing-assessments.csv \
  --output ./output \
  --format all

# 仅输出 HTML 告警卡
npm run dev -- \
  --medications data/synthetic/medication-orders.csv \
  --labs data/synthetic/lab-results.csv \
  --nursing data/synthetic/nursing-assessments.csv \
  --output ./output \
  --format html

# 使用自定义配置文件
npm run dev -- \
  --medications data/处方.csv \
  --labs data/检验.csv \
  --nursing data/护理.csv \
  --config config/default-config.json \
  --output ./output \
  --format all
```

### 交互式导入

```bash
npm run dev -- --interactive
```

引导步骤：处方文件 → 检验文件 → 护理文件 → 输出目录 → 时间窗口配置 → 字段映射确认 → 保存配置模板。

### 使用示例脚本快速运行

项目提供了便捷的示例运行脚本，可快速使用合成数据集验证系统功能。

**Windows 用户：**

```batch
scripts\run-example.bat
```

**Linux / macOS 用户：**

```bash
chmod +x scripts/run-example.sh
./scripts/run-example.sh
```

脚本会自动：
1. 构建 TypeScript 项目
2. 使用 `data/synthetic/` 目录下的合成测试数据运行检测
3. 在 `output/` 目录生成所有输出文件（告警卡片、仪表盘、CSV清单、JSON统计）

### CLI 参数说明

| 参数 | 必填 | 说明 |
|------|------|------|
| `--medications <path>` | 是 | 处方/发药数据文件路径（支持 .csv/.xlsx/.xls/.json） |
| `--labs <path>` | 否 | 检验结果数据文件路径 |
| `--nursing <path>` | 否 | 护理评估数据文件路径 |
| `--output <dir>` | 否 | 输出目录路径（默认为 ./output） |
| `--format <type>` | 否 | 输出格式：`all`（默认）/ `html` / `csv` / `json` |
| `--config <path>` | 否 | 自定义配置文件路径（JSON/YAML） |
| `--interactive` | 否 | 启用交互式数据导入引导 |
| `--help` | 否 | 显示帮助信息 |
| `--version` | 否 | 显示版本号 |

> **提示**：同时提供 `--labs` 和 `--nursing` 数据可获得更准确的三角信号检测结果。仅提供 `--medications` 时系统仍可运行，但信号检测受限。

### 输出文件

运行后将在 `--output` 目录生成以下文件：

| 文件 | 说明 |
|------|------|
| `adr-alerts-<timestamp>.html` | 单患者 ADR 告警卡片，含患者信息、药品可疑度、检验异常项、护理表现、严重度标签、ECharts 雷达图与时间轴 |
| `adr-dashboard-<timestamp>.html` | 全局信号仪表盘，含科室分布柱状图、严重度饼图、时间趋势图、Top5 可疑药品、信号列表 |
| `signals.csv` | UTF-8 BOM 格式预警清单，可用 Excel 直接打开，含患者、药品、异常项、护理表现、严重度、综合评分、说明 |
| `signals.json` | 结构化信号数据，含统计摘要（总信号数/各级别分布）和详细信号列表，便于二次分析 |

### 配置文件格式

本系统支持两种配置文件：

#### 基础配置（config/default-config.json）

`config/default-config.json` 示例：

```json
{
  "timeWindowHours": 72,
  "medicationThreshold": 4,
  "labThreshold": 1,
  "nursingThreshold": 1,
  "severityThresholds": {
    "low": 3,
    "medium": 5,
    "high": 7,
    "critical": 9
  }
}
```

| 字段 | 说明 | 默认值 |
|------|------|--------|
| `timeWindowHours` | 时间窗口（小时）：药品给药后多长时间内检测 ADR 信号 | 72h（3天） |
| `minTriangleSides` | 最小三角边数：触发 ADR 信号所需的最少条件数 | 2 |
| `medicationThreshold` | 药品可疑度阈值：Naranjo 简化评分达到此分数才认为药品可疑 | 4 |
| `labThreshold` | 检验异常阈值：检验异常权重和达到此分数才认为有检验异常 | 1 |
| `nursingThreshold` | 护理体征阈值：护理体征权重和达到此分数才认为有护理体征 | 1 |
| `severityThresholds` | 严重度阈值：综合评分达到对应分数则判定为相应严重度等级 | 见下方 |

严重度阈值说明：

| 等级 | 分数范围 | 说明 |
|------|----------|------|
| LOW（轻度） | 0-4 | 轻微 ADR 表现，继续观察 |
| MEDIUM（中度） | 5-7 | 明显 ADR 表现，加强监测 |
| HIGH（重度） | 8-11 | 严重 ADR 表现，报告临床药师 |
| CRITICAL（危重） | ≥12 | 危及生命的 ADR，立即停药并抢救 |

#### 自定义规则配置（config/example-custom-rules.json）

如需自定义药品可疑度规则、检验异常阈值或护理体征关键词，可复制 `config/example-custom-rules.json` 为 `custom-rules.json` 并修改相应字段：

```bash
# 复制示例配置文件
cp config/example-custom-rules.json config/custom-rules.json

# 使用自定义规则运行
npm run dev -- --config config/custom-rules.json --medications data/处方.csv --labs data/检验.csv --nursing data/护理.csv --output ./output --format all
```

**主要可自定义项：**

1. **药品分类权重**（`medicationRules.categoryWeights`）
   - 调整各类药品的 ADR 可疑度权重（0-5）
   - 高风险类别：中药注射剂(3.0)、抗肿瘤药(3.5)、免疫抑制剂(2.5)

2. **给药途径权重**（`medicationRules.routeWeights`）
   - 静脉给药权重最高(2.5)，外用最低(0.5)

3. **高风险药品列表**（`medicationRules.highRiskDrugs`）
   - 添加本院常用的高风险药品名称

4. **检验异常阈值**（`labRules.customThresholds`）
   - 自定义敏感阈值（可设为比内置规则更低的触发值）
   - 支持 >、<、>=、<=、range 操作符

5. **护理体征规则**（`nursingRules`）
   - 生命体征规则（体温、血压、心率等）
   - 症状关键词规则（皮疹、寒战、恶心等）
   - 皮肤表现规则（瘀点、水疱、脱屑等）

> **提示**：修改 `severityThresholds` 中的阈值分数可以调整信号分级的敏感度。分数越低，越容易触发更高级别的告警。

## 合成数据说明

项目提供合成测试数据集，位于 `data/synthetic/` 目录：

- `medication-orders.csv` — 20 条合成处方记录（覆盖 6 个患者，含 3 个 ADR 阳性、2 个正常对照、1 个弱信号）
- `lab-results.csv` — 20 条合成检验记录（含肝功能异常、血小板下降、肾功能异常等 ADR 相关指标）
- `nursing-assessments.csv` — 20 条合成护理评估记录（含荨麻疹、寒战、休克前兆、皮疹等症状）

三条数据可通过 `patientId` 和时间窗口对齐，验证三角信号检测准确性。

## 数据格式说明

### 处方/发药数据字段

| 标准字段 | 说明 | 常见列名举例 |
|----------|------|-------------|
| `patientId` | 患者ID | 患者ID、住院号、病案号 |
| `patientName` | 患者姓名 | 患者姓名、姓名 |
| `medicationName` | 药品名称 | 药品名称、药名、药物名称 |
| `medicationCategory` | 药品分类 | 药品分类、药物类别 |
| `administrationRoute` | 给药途径 | 给药途径、用法、途径 |
| `dosage` | 剂量 | 剂量、单次量 |
| `dosageUnit` | 剂量单位 | 单位、剂量单位 |
| `administrationTime` | 给药时间 | 给药时间、发药时间、执行时间 |

### 检验数据字段

| 标准字段 | 说明 | 常见列名举例 |
|----------|------|-------------|
| `patientId` | 患者ID | 患者ID、住院号 |
| `testName` | 检验项目名称 | 检验项目、项目名称、指标名称 |
| `testCode` | 检验项目代码 | 检验代码、项目代码 |
| `resultValue` | 检验结果值 | 结果、检验结果、测定值 |
| `unit` | 单位 | 单位 |
| `referenceRange` | 参考值范围 | 参考范围、正常值、参考值 |
| `isAbnormal` | 是否异常 | 异常标志、结果状态 |
| `testTime` | 检验时间 | 检验时间、采集时间 |

### 护理评估数据字段

| 标准字段 | 说明 | 常见列名举例 |
|----------|------|-------------|
| `patientId` | 患者ID | 患者ID、住院号 |
| `vitalSigns` | 生命体征（JSON 字符串） | 生命体征、体征数据 |
| `symptoms` | 症状列表（分号分隔字符串或数组） | 症状、主诉 |
| `skinFindings` | 皮肤表现（分号分隔字符串或数组） | 皮肤、皮疹 |
| `allergies` | 过敏史（分号分隔字符串或数组） | 过敏史、过敏 |
| `assessmentTime` | 评估时间 | 评估时间、记录时间 |

> 系统内置默认字段映射，兼容国内 HIS 常见列名。如需自定义映射，可通过交互式引导或配置文件指定。

## 许可

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
