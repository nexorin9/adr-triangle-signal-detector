# ADR Triangle Signal Early Warning System

A drug adverse reaction (ADR) triangle signal detection system that correlates prescription records, laboratory abnormalities, and nursing assessment notes to discover potential ADR signals before they are formally recorded, assisting clinical pharmacists and quality control personnel in proactively monitoring patient medication safety.

## Background

In clinical practice, adverse drug reactions (ADRs) are often discovered only after abnormal lab results or physical signs appear in nursing records, missing the opportunity for early intervention. This system uses a triangle signal detection mechanism to correlate three dimensions—**prescription records**, **laboratory results**, and **nursing assessments**—to proactively detect potential signals before ADRs are formally recorded, helping pharmacists and quality control staff intervene early.

Core logic: If a patient uses a high-risk medication, subsequently exhibits lab abnormalities (e.g., elevated liver function, platelet decline), and nursing records show corresponding signs (e.g., rash, chills), a triangle signal alert is triggered.

## Features

- **Triangle Signal Detection**: Correlates prescriptions, labs, and nursing to detect ADR signals
- **Multi-format Data Support**: Import prescription/lab/nursing data in CSV, Excel (.xlsx/.xls), or JSON formats
- **Field Mapping Configuration**: User-defined column name mapping, compatible with common column names from domestic HIS systems
- **Severity Classification**: Signals classified into four levels—LOW, MEDIUM, HIGH, and CRITICAL
- **Visual Reports**: HTML alert cards (single patient details) and HTML dashboard (global statistics)
- **CLI Interactive Tool**: Command-line batch processing and interactive data import wizard
- **Mock LLM Explanation**: Rule-based template auto-generates ADR type inference drafts (no external LLM API calls)
- **Docker Support**: Multi-stage build Docker image for containerized deployment

## Technical Architecture

| Layer | Technology |
|-------|------------|
| Language | TypeScript / Node.js (ES2022) |
| Data Parsing | PapaParse (CSV), ExcelJS (Excel) |
| CLI Framework | Commander |
| Testing Framework | Vitest |
| Chart Visualization | ECharts (inlined in HTML reports) |
| Containerization | Docker (multi-stage build) |

## Directory Structure

```
adr-triangle-signal-detector/
├── src/
│   ├── cli/           # CLI entry point (Commander implementation)
│   ├── config/        # Configuration file loading (JSON/YAML)
│   ├── data/          # Multi-format data loaders (CSV/Excel/JSON)
│   ├── engine/        # Rule engine (medication/lab/nursing/triangle detection/severity/explanation generation)
│   ├── reports/       # Report generators (HTML alert cards/dashboard/CSV/JSON)
│   └── utils/         # Utility functions (logger, etc.)
├── tests/             # Vitest unit tests (19 test files)
├── data/synthetic/    # Synthetic test datasets (20 prescription/lab/nursing records)
├── config/            # Configuration file templates
├── scripts/           # Convenient run scripts
└── output/           # CLI output directory (generated at runtime)
```

## Requirements

- **Node.js**: ≥ 18.0.0 (Node.js 20 LTS recommended)
- **Operating System**: Windows/macOS/Linux
- **Docker** (optional): For containerized deployment

## Installation

```bash
git clone <repository-url>
cd adr-triangle-signal-detector
npm install
```

## Build

```bash
# TypeScript compilation
npm run build

# Run tests
npm run test

# Development mode (run directly with tsx)
npm run dev -- --help
```

## Usage

### Basic Usage

```bash
# Specify all data files at once, output all formats
npm run dev -- \
  --medications data/synthetic/medication-orders.csv \
  --labs data/synthetic/lab-results.csv \
  --nursing data/synthetic/nursing-assessments.csv \
  --output ./output \
  --format all

# HTML alert cards only
npm run dev -- \
  --medications data/synthetic/medication-orders.csv \
  --labs data/synthetic/lab-results.csv \
  --nursing data/synthetic/nursing-assessments.csv \
  --output ./output \
  --format html

# Use custom config file
npm run dev -- \
  --medications data/处方.csv \
  --labs data/检验.csv \
  --nursing data/护理.csv \
  --config config/default-config.json \
  --output ./output \
  --format all
```

### Interactive Import

```bash
npm run dev -- --interactive
```

Wizard steps: Prescription file → Lab file → Nursing file → Output directory → Time window config → Field mapping confirmation → Save config template.

### Quick Run with Example Scripts

The project provides convenient example run scripts for quickly validating system functionality with synthetic datasets.

**Windows users:**

```batch
scripts\run-example.bat
```

**Linux / macOS users:**

```bash
chmod +x scripts/run-example.sh
./scripts/run-example.sh
```

The script will automatically:
1. Build the TypeScript project
2. Run detection using synthetic test data in `data/synthetic/`
3. Generate all output files in `output/` (alert cards, dashboard, CSV list, JSON statistics)

### CLI Parameter Reference

| Parameter | Required | Description |
|-----------|----------|-------------|
| `--medications <path>` | Yes | Prescription/dispensing data file path (supports .csv/.xlsx/.xls/.json) |
| `--labs <path>` | No | Lab results data file path |
| `--nursing <path>` | No | Nursing assessment data file path |
| `--output <dir>` | No | Output directory path (default: ./output) |
| `--format <type>` | No | Output format: `all` (default) / `html` / `csv` / `json` |
| `--config <path>` | No | Custom config file path (JSON/YAML) |
| `--interactive` | No | Enable interactive data import wizard |
| `--help` | No | Show help information |
| `--version` | No | Show version number |

> **Tip**: Providing both `--labs` and `--nursing` data yields more accurate triangle signal detection results. The system can still run with only `--medications`, but signal detection will be limited.

### Output Files

After running, the following files are generated in the `--output` directory:

| File | Description |
|------|-------------|
| `adr-alerts-<timestamp>.html` | Single patient ADR alert cards with patient info, drug suspicion level, abnormal lab items, nursing findings, severity label, ECharts radar chart and timeline |
| `adr-dashboard-<timestamp>.html` | Global signal dashboard with department distribution bar chart, severity pie chart, time trend chart, Top 5 suspicious drugs, and signal list |
| `signals.csv` | UTF-8 BOM format alert list, directly openable in Excel, containing patient, drug, abnormal items, nursing findings, severity, composite score, and explanation |
| `signals.json` | Structured signal data with statistical summary (total signals/level distribution) and detailed signal list for secondary analysis |

### Configuration File Format

The system supports two types of configuration files:

#### Base Configuration (config/default-config.json)

Example `config/default-config.json`:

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

| Field | Description | Default |
|-------|-------------|---------|
| `timeWindowHours` | Time window (hours): How long after medication administration to detect ADR signals | 72h (3 days) |
| `minTriangleSides` | Minimum triangle sides: Minimum conditions required to trigger an ADR signal | 2 |
| `medicationThreshold` | Medication suspicion threshold: Naranjo simplified score required to consider a drug suspicious | 4 |
| `labThreshold` | Lab abnormality threshold: Lab abnormality weight sum required to consider lab results abnormal | 1 |
| `nursingThreshold` | Nursing sign threshold: Nursing sign weight sum required to consider nursing findings significant | 1 |
| `severityThresholds` | Severity thresholds: Composite score levels for severity classification | see below |

Severity threshold reference:

| Level | Score Range | Description |
|-------|-------------|-------------|
| LOW | 0-4 | Mild ADR manifestations, continue observation |
| MEDIUM | 5-7 | Moderate ADR manifestations, intensify monitoring |
| HIGH | 8-11 | Severe ADR manifestations, report to clinical pharmacist |
| CRITICAL | ≥12 | Life-threatening ADR, immediately discontinue drug and initiate rescue |

#### Custom Rules Configuration (config/example-custom-rules.json)

To customize drug suspicion rules, lab abnormality thresholds, or nursing sign keywords, copy `config/example-custom-rules.json` to `custom-rules.json` and modify the relevant fields:

```bash
# Copy example config file
cp config/example-custom-rules.json config/custom-rules.json

# Run with custom rules
npm run dev -- --config config/custom-rules.json --medications data/处方.csv --labs data/检验.csv --nursing data/护理.csv --output ./output --format all
```

**Main customizable items:**

1. **Medication Category Weights** (`medicationRules.categoryWeights`)
   - Adjust ADR suspicion weights for each medication category (0-5)
   - High-risk categories: TCM injections (3.0), antineoplastics (3.5), immunosuppressants (2.5)

2. **Administration Route Weights** (`medicationRules.routeWeights`)
   - Intravenous administration has highest weight (2.5), topical has lowest (0.5)

3. **High-Risk Drug List** (`medicationRules.highRiskDrugs`)
   - Add commonly used high-risk medications in your hospital

4. **Lab Abnormality Thresholds** (`labRules.customThresholds`)
   - Customize sensitive thresholds (can be set lower than built-in rules)
   - Supports >, <, >=, <=, range operators

5. **Nursing Sign Rules** (`nursingRules`)
   - Vital sign rules (temperature, blood pressure, heart rate, etc.)
   - Symptom keyword rules (rash, chills, nausea, etc.)
   - Skin finding rules (petechiae, blisters, desquamation, etc.)

> **Tip**: Modifying threshold scores in `severityThresholds` adjusts the sensitivity of signal classification. Lower scores make it easier to trigger higher-level alerts.

## Synthetic Data Description

The project provides synthetic test datasets in the `data/synthetic/` directory:

- `medication-orders.csv` — 20 synthetic prescription records (covering 6 patients, including 3 ADR positives, 2 normal controls, 1 weak signal)
- `lab-results.csv` — 20 synthetic lab records (including liver function abnormalities, platelet decline, kidney function abnormalities, and other ADR-related indicators)
- `nursing-assessments.csv` — 20 synthetic nursing assessment records (including symptoms such as urticaria, chills, pre-shock signs, rash)

The three datasets can be aligned by `patientId` and time window to verify triangle signal detection accuracy.

## Data Format Description

### Prescription/Dispensing Data Fields

| Standard Field | Description | Common Column Name Examples |
|----------------|-------------|------------------------------|
| `patientId` | Patient ID | 患者ID、住院号、病案号 |
| `patientName` | Patient name | 患者姓名、姓名 |
| `medicationName` | Medication name | 药品名称、药名、药物名称 |
| `medicationCategory` | Medication category | 药品分类、药物类别 |
| `administrationRoute` | Administration route | 给药途径、用法、途径 |
| `dosage` | Dosage | 剂量、单次量 |
| `dosageUnit` | Dosage unit | 单位、剂量单位 |
| `administrationTime` | Administration time | 给药时间、发药时间、执行时间 |

### Lab Data Fields

| Standard Field | Description | Common Column Name Examples |
|----------------|-------------|------------------------------|
| `patientId` | Patient ID | 患者ID、住院号 |
| `testName` | Lab test name | 检验项目、项目名称、指标名称 |
| `testCode` | Lab test code | 检验代码、项目代码 |
| `resultValue` | Test result value | 结果、检验结果、测定值 |
| `unit` | Unit | 单位 |
| `referenceRange` | Reference range | 参考范围、正常值、参考值 |
| `isAbnormal` | Abnormal flag | 异常标志、结果状态 |
| `testTime` | Test time | 检验时间、采集时间 |

### Nursing Assessment Data Fields

| Standard Field | Description | Common Column Name Examples |
|----------------|-------------|------------------------------|
| `patientId` | Patient ID | 患者ID、住院号 |
| `vitalSigns` | Vital signs (JSON string) | 生命体征、体征数据 |
| `symptoms` | Symptom list (semicolon-separated string or array) | 症状、主诉 |
| `skinFindings` | Skin findings (semicolon-separated string or array) | 皮肤、皮疹 |
| `allergies` | Allergy history (semicolon-separated string or array) | 过敏史、过敏 |
| `assessmentTime` | Assessment time | 评估时间、记录时间 |

> The system includes built-in default field mappings compatible with common column names from domestic HIS systems. For custom mapping, use the interactive wizard or specify via config file.

## License

MIT License

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
