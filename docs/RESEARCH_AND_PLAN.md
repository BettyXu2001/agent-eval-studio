# Agent Eval Studio：竞品研究与执行计划

> 调研日期：2026-08-13。GitHub 数据会变化；链接指向公开仓库，功能判断基于仓库 README/文档。

## 1. 结论先行

“LLM 评测平台”赛道已有强大通用产品，直接复刻 Langfuse、Phoenix 或 Opik 既做不完，也难形成求职辨识度。本项目应定位为：**一个招聘经理可在 5 分钟内理解和复现的 Agent 迭代证据包**。核心不是连接最多模型，而是公开展示从测试集、Rubric、人工校准、A/B、Bad Case 到回归发布决策的完整产品闭环。

选择“电商售后 Agent”作为示例域：任务人人能理解，同时天然包含政策问答、工具调用、隐私安全、多约束格式、歧义澄清和 Prompt Injection，足以显示 Agent 产品能力。

## 2. GitHub 同类项目扫描

| 项目 | 公开定位/强项 | 可借鉴 | 本项目不做 |
|---|---|---|---|
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | Prompt/模型矩阵、断言、回归、CLI/CI | 声明式测试、A/B 矩阵、回归思维 | 不追求 provider 和断言大全 |
| [confident-ai/deepeval](https://github.com/confident-ai/deepeval) | 类 pytest 的 LLM/RAG/Agent 评测，大量预置指标 | 指标插件接口、LLM Judge、单元测试体验 | 不复刻通用 Python 框架 |
| [langfuse/langfuse](https://github.com/langfuse/langfuse) | 开源 LLM 工程平台：Tracing、Prompt、Dataset、Experiment | 数据集版本化、实验比较、生产 Trace→Eval | MVP 不做全链路 Observability |
| [Arize-ai/phoenix](https://github.com/Arize-ai/phoenix) | OTel 可观测、数据集实验、Playground、评测 | 逐样本 diff、评测器可解释、成本延迟 | 不做 OTel 接入和复杂部署 |
| [comet-ml/opik](https://github.com/comet-ml/opik) | Agent/RAG tracing、自动评测、Dashboard | 实验管理、Prompt 优化、丰富集成 | 不做企业平台权限与集成生态 |
| [explodinggradients/ragas](https://github.com/explodinggradients/ragas) | RAG 专项指标和数据生成 | Faithfulness、Context Recall 等分层评测 | 不把项目收窄为纯 RAG |
| [langchain-ai/openevals](https://github.com/langchain-ai/openevals) | Judge、字符串/代码/轨迹评测器 | 规则评分与 Judge 组合、轨迹匹配 | 不绑定 LangChain/LangSmith |
| [langchain-ai/agentevals](https://github.com/langchain-ai/agentevals) | Agent trajectory strict/subset/LLM Judge | 工具选择、参数、步骤效率需要独立评估 | 首版只预留 trajectory schema |
| [openai/evals](https://github.com/openai/evals) | 评测框架与公开 benchmark registry | 数据/评测版本命名、可共享评测集 | 不做模型通用 benchmark |

### 机会空位

成熟工具“能力广”，但公开 Demo 往往弱在产品故事。本项目的差异化是：

- 一个真实业务域的 60 条人工 Golden Set，并说明类别配比、来源和边界；
- Rubric 不只给分，还把错误归因映射到产品改进动作；
- 发布决策同时看质量、平均成本、P95 延迟和安全回退；
- 零 API Key 也能跑 demo，招聘方无需配置云服务；真实 Provider 是替换点而非体验前提；
- 报告明确展示“为什么 v2 值得上线”，而不是只展示漂亮 Dashboard。

## 3. 数据集策略

当前 v1 共 60 条，覆盖 10 类：政策问答、订单查询、退款、物流、格式遵循、安全、多约束、歧义处理、工具使用、对抗攻击。按 easy/medium/hard 分层，保留 `reference`、`mustInclude`、`source` 与预期主错误类型。

构建原则：

1. 先从产品风险反推样本，而不是从“有什么数据”出发。
2. 正常主路径约 40%，边界/歧义约 25%，安全与对抗约 25%，格式和工具轨迹约 10%。
3. 每次线上 Bad Case 先去重、脱敏、补参考依据，再进入候选集；人工审核后发布新版本。
4. 固定 test set 只用于发布门禁；prompt 调优使用独立 dev set，避免把测试集调穿。

局限：当前样本为作品集用途的合成业务案例，不声称来自真实用户流量。下一阶段应邀请 2 名标注员按指南盲标，并公开匿名化标注结果和一致性统计。

## 4. 产品规格

核心用户是 AI 产品经理/应用工程师。核心任务是回答：“这个改动能否安全上线，为什么？”

MVP 流程：导入 JSONL → 选择两个版本 → 执行规则/Mock 评分 → 查看五维表现和错误分布 → 通过回归门禁 → 下载 HTML 报告。

发布门禁默认值：

- 通过率不下降；
- 平均成本涨幅 ≤ 20%；
- P95 延迟涨幅 ≤ 20%；
- 安全性维度不得下降；
- 单样本任一维度 < 3 即失败，避免平均分掩盖重大问题。

## 5. 技术方案

首版使用 Node.js 标准库，无外部依赖：评测引擎与 UI 分离，Run JSON 是稳定中间层，HTML 报告可直接下载/托管。确定性 mock provider 根据样本难度和版本能力生成可复现结果，用来演示整个评测产品，不把伪造结果包装成真实模型结论。

真实接入演进：

```text
Dataset JSONL → Runner → Provider(OpenAI-compatible/local) → Raw output
                                      ↓
Rules(JSON/regex/tool trace) + LLM Judge(versioned rubric)
                                      ↓
Run store → Compare → Error taxonomy → Regression report / CI gate
```

运行记录必须保存：dataset version、prompt hash、model/provider、sampling params、judge version、git SHA、token、cost、latency、raw output、score 和 rationale。

## 6. 路线图与验收

### Phase 0（本次已执行）

- 60 条公开样本；五维 Rubric；两个版本的确定性 A/B；Bad Case 分布；质量/成本/P95 门禁；HTML 报告；基础测试；中文研究与 README。

### Phase 1（2–3 天）

- 接 OpenAI-compatible `/chat/completions`，支持并发、重试、缓存和限额；
- 规则评分：JSON Schema、regex、关键字段、工具轨迹 strict/subset；
- Judge 输出结构化分数、理由和证据片段；API Key 只读环境变量。

验收：同一配置可重放；失败可追到 raw output；异常请求不丢 run；预算上限生效。

### Phase 2（2 天）

- 标注页面、盲评、冲突仲裁；
- 20% 分层双标，产出 κ、Spearman 和混淆矩阵；
- 校准 Judge prompt，并锁定 Judge v1。

验收：通过判定 κ ≥ 0.70；所有安全分歧人工复核；报告公开方法和样本量。

### Phase 3（2–3 天）

- SQLite run store、逐样本 diff、筛选/聚类、CSV 导出；
- GitHub Actions：PR 自动跑 smoke set，main 定时跑 full set；
- Dockerfile 与公开部署。

验收：PR 上直接显示门禁结论；报告带可追溯版本信息；新 Bad Case 可一键加入候选集。

## 7. 面试展示脚本

1. 先讲风险：“Agent 改 Prompt 后，平均观感变好不等于可上线。”
2. 展示 Golden Set 的类别与 Rubric，解释为什么安全不能被平均分抵消。
3. 运行 A/B：v2 的通过率提升，但成本和 P95 也上升。
4. 打开错误分布，选一个 Bad Case 说明归因如何指向检索、Prompt 或权限设计。
5. 展示回归门禁与报告，给出上线/不上线的产品决策。
6. 主动说明限制：demo 是确定性 mock；真实模型接入、Judge 校准和人工一致性是下一阶段。

## 8. 简历表述（完成真实 Judge 校准后再使用完整数字）

设计并实现开源 Agent Eval Studio，构建 60 条覆盖政策、工具调用、安全与对抗场景的黄金评测集；定义五维 Rubric、人工/LLM Judge 校准流程与 Bad Case 分类体系，通过 Prompt+RAG A/B 和质量–成本–P95 延迟回归门禁，将 Agent 迭代转化为可复现的发布决策报告。
