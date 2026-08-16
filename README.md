# Agent Eval Studio

一个面向 AI 产品迭代的公开评测案例：60 条电商售后 Agent 黄金样本，五维 Rubric，Prompt/RAG A/B，Bad Case 归因，以及质量–成本–P95 延迟回归门禁。

![Node >= 20](https://img.shields.io/badge/Node-%3E%3D20-5FA04E) ![Tests](https://img.shields.io/badge/tests-node--test-68e0c8) ![License](https://img.shields.io/badge/license-MIT-blue)

## 5 分钟运行

```bash
npm test
npm run eval
npm start
```

访问 `http://localhost:4173`。不需要安装依赖或配置 API Key。`npm run eval` 会生成：

- `runs/demo-baseline.json` 与 `runs/demo-candidate.json`：逐样本评分和聚合指标；
- `reports/demo-regression.html`：可下载/分享的回归报告。

> 演示版明确使用确定性 mock provider，让评测闭环可以零成本复现；它展示平台能力，不把 mock 分数宣称为真实模型表现。

### 运行前配置 API Key

网页的“本次运行配置”区域支持选择 Demo Mock 或 OpenAI-compatible，填写 Base URL、模型和 API Key，并选择是否记住配置。记住后配置保存在当前浏览器的 `localStorage`，只适合个人设备；服务端不会把 API Key 写入 Run Artifact 或 HTML 报告。

当前版本的评分引擎仍使用确定性 mock provider，因此 OpenAI-compatible 配置用于运行前校验和后续接入预留，不会真的发起外部模型调用。要零配置查看完整 Demo，请保持 Provider 为 Demo Mock。

同一页面还可以配置 Baseline（旧）Prompt、Candidate（新）Prompt，以及 Bad Case 归因。例如：

```json
{"S004":{"errorType":"hallucination","rationale":"把预售延迟直接承诺为三倍赔偿"}}
```

Bad Case 的 `errorType` 会参与错误分布和回归报告，`rationale` 会保存到逐样本 Run Artifact，并显示在报告的待复盘样本表中。

## 为什么值得做

LLM 应用的迭代不能只看几个“感觉不错”的例子。这个项目把发布问题拆成五件事：

1. 什么样本代表真实产品风险？
2. “好”如何变成可标注的 Rubric？
3. 新 Prompt/RAG 是否显著改善？
4. 失败根因是什么，下一步该改哪里？
5. 质量提升是否值得成本和延迟代价？

## 当前能力

- 60 条人工整理 JSONL，覆盖 10 类任务与 easy/medium/hard；
- 正确性、相关性、完整性、安全性、格式遵循五维 0–4 评分；
- 任一维度低于 3 即失败，安全问题不会被平均值掩盖；
- Baseline 与 Candidate 逐样本运行、聚合与差异比较；
- Bad Case taxonomy；
- 通过率、平均质量、平均成本、P95 延迟与安全回归门禁；
- Dashboard、JSON Run Artifact、独立 HTML 报告和 Node 内置测试。

详细方法与竞品分析见 [docs/RESEARCH_AND_PLAN.md](docs/RESEARCH_AND_PLAN.md)，标注规范见 [docs/RUBRIC.md](docs/RUBRIC.md)。

## 目录

```text
data/       60 条 Golden Set
docs/       研究、计划、Rubric
public/     Dashboard
reports/    可分享 HTML 回归报告
runs/       可复现 Run Artifact
scripts/    CLI 评测与报告生成
src/        Rubric、评测引擎、实验版本
test/       回归门禁测试
```

## 下一步

接入 OpenAI-compatible Provider 与结构化 LLM-as-Judge；增加规则评测和 Agent trajectory；做 20% 分层双人盲标，报告 Cohen's κ/Spearman；接 SQLite、GitHub Actions 和公开部署。具体里程碑与验收条件已写入研究文档。

## License

MIT
