# 合成测试数据集说明

本目录包含用于验证 ADR 三角信号预警系统的合成测试数据。

## 数据概述

| 文件 | 记录数 | 说明 |
|------|--------|------|
| medication-orders.csv | 20 | 处方记录 |
| lab-results.csv | 20 | 检验结果 |
| nursing-assessments.csv | 20 | 护理评估 |

## 患者信息

| patientId | patientName | 背景 | 预期 ADR 信号 |
|-----------|-------------|------|---------------|
| P001 | 张三 | 呼吸内科，使用阿莫西林克拉维酸钾（抗菌药） | **有** - 肝功能异常+荨麻疹 |
| P002 | 李四 | 肿瘤内科，使用顺铂（抗肿瘤药） | **有** - 血小板下降+休克表现 |
| P003 | 王五 | 泌尿外科，使用头孢曲松钠（抗菌药） | **有** - 肾功能异常+皮疹 |
| P004 | 赵六 | 消化内科，使用奥美拉唑（质子泵抑制剂） | **无** - 正常对照组 |
| P005 | 孙八 | 皮肤科，使用氯苯那敏（抗组胺药） | **弱** - 轻度瘙痒，指标轻度异常 |
| P006 | 周九 | 骨科，使用布洛芬（非甾体抗炎药） | **无** - 正常对照组 |

## ADR 信号对齐时间窗口

### P001 - 张三（高风险 ADR）
- **给药**: 2026-04-03 ~ 2026-04-06（阿莫西林克拉维酸钾 1.2g ivdrip bid）
- **检验异常**: 2026-04-07 ALT 135 U/L↑, AST 112 U/L↑（肝功能损伤）
- **护理体征**: 2026-04-05 皮肤瘙痒，2026-04-06 荨麻疹/风团
- **信号**: 三边关联 → 高置信度

### P002 - 李四（骨髓抑制+休克）
- **给药**: 2026-04-01 ~ 2026-04-04（顺铂 40mg ivdrip qd）
- **检验异常**: 2026-04-05 PLT 89↓, 2026-04-07 PLT 67↓↓（血小板持续下降）
- **护理体征**: 2026-04-05 寒战/乏力/恶心，2026-04-07 意识模糊/四肢湿冷（休克表现）
- **信号**: 三边关联 → 高置信度

### P003 - 王五（抗菌药过敏+肾功能）
- **给药**: 2026-04-08 ~ 2026-04-10（头孢曲松钠 2g ivdrip qd）
- **检验异常**: 2026-04-10 Cr 156↑（肾功能异常）
- **护理体征**: 2026-04-10 寒战/恶心，2026-04-11 皮疹（头孢菌素类过敏）
- **信号**: 三边关联 → 中高置信度

### P004 - 赵六（正常对照）
- 所有指标正常，无异常症状
- **预期**: 无 ADR 信号

### P005 - 孙八（弱信号）
- 氯苯那敏为常用抗组胺药，安全性较高
- 仅轻度瘙痒，ALT 轻度升高（45 U/L）
- **预期**: 可能触发弱信号或无信号

### P006 - 周九（正常对照）
- 布洛芬为常见 NSAID，常规剂量使用
- 所有指标正常，无异常症状
- **预期**: 无 ADR 信号

## 字段格式

### medication-orders.csv
```csv
patientId,patientName,medicationName,dosage,unit,route,frequency,startTime,department,prescriber
```
- `route`: 静脉滴注/口服/肌注 等
- `frequency`: bid(每日2次)/qd(每日1次)/tid(每日3次) 等

### lab-results.csv
```csv
patientId,patientName,testName,testValue,unit,referenceRange,testTime,department
```
- `referenceRange`: 格式为 "下限-上限"
- 异常判断：testValue < referenceLow 或 testValue > referenceHigh

### nursing-assessments.csv
```csv
patientId,patientName,assessmentTime,temperature,bloodPressureSystolic,bloodPressureDiastolic,heartRate,department,symptoms,skinFindings,allergies
```
- `symptoms`: 分号分隔的关键词列表（如 "寒战;乏力;恶心"）
- `skinFindings`: 分号分隔的皮肤表现（如 "荨麻疹;风团"）
- `allergies`: 分号分隔的过敏史

## 预期检测结果

在默认配置（72小时时间窗口）下运行：
- **高置信度信号**: P001, P002, P003（三角关联完整）
- **中/低置信度信号**: P005（仅两辺满足）
- **无信号**: P004, P006（正常对照）
