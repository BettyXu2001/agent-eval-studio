import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compareRuns, runEvaluation } from "../src/engine.js";
import { variants } from "../src/variants.js";
import { ERROR_TAXONOMY } from "../src/rubric.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const suppliedConfig = (() => {
  try { return JSON.parse(process.env.EVAL_RUN_CONFIG || "{}"); } catch { return {}; }
})();
const runConfig = {
  provider: process.env.EVAL_PROVIDER || "mock",
  model: process.env.EVAL_MODEL || "demo-small",
  baseUrl: process.env.EVAL_BASE_URL || "",
  prompts: {
    baseline: suppliedConfig.baselinePrompt || "",
    candidate: suppliedConfig.candidatePrompt || ""
  },
  badCasesConfigured: Object.keys(suppliedConfig.badCases || {}).length
};
const baseDataset = fs.readFileSync(path.join(root, "data/support-agent-golden-set.jsonl"), "utf8")
  .trim().split(/\r?\n/).map(JSON.parse);
const configuredBadCases = suppliedConfig.badCases || {};
const dataset = baseDataset.map(item => configuredBadCases[item.id] ? {
  ...item,
  expectedError: configuredBadCases[item.id].errorType || item.expectedError,
  errorRationale: configuredBadCases[item.id].rationale || ""
} : item);
const configuredVariants = variants.map((variant, index) => ({
  ...variant,
  prompt: index === 0 ? (suppliedConfig.baselinePrompt || variant.prompt) : (suppliedConfig.candidatePrompt || variant.prompt)
}));
const baseline = runEvaluation(dataset, configuredVariants[0]);
const candidate = runEvaluation(dataset, configuredVariants[1]);
const comparison = compareRuns(baseline, candidate);
fs.mkdirSync(path.join(root, "runs"), { recursive: true });
fs.mkdirSync(path.join(root, "reports"), { recursive: true });
fs.writeFileSync(path.join(root, "runs/demo-baseline.json"), JSON.stringify(baseline, null, 2));
fs.writeFileSync(path.join(root, "runs/demo-candidate.json"), JSON.stringify(candidate, null, 2));

const esc = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const errorRows = Object.entries(candidate.summary.errors).sort((a,b)=>b[1]-a[1]).map(([k,v]) => `<tr><td>${esc(ERROR_TAXONOMY[k] ?? k)}</td><td>${v}</td></tr>`).join("");
const checks = comparison.checks.map(c => `<li class="${c.pass ? "ok" : "bad"}">${c.pass ? "PASS" : "FAIL"} · ${esc(c.name)} <b>${esc(c.value)}</b></li>`).join("");
const badCases = candidate.results.filter(r => !r.pass).slice(0, 12).map(r => `<tr><td>${r.caseId}</td><td>${esc(r.category)}</td><td>${r.weightedScore}</td><td>${esc(ERROR_TAXONOMY[r.errorType] ?? r.errorType)}</td><td>${esc(r.rationale ?? "")}</td></tr>`).join("");
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Agent Eval Studio · Regression Report</title><style>
body{font-family:Inter,system-ui,sans-serif;margin:0;background:#0b1020;color:#e8ecf3}main{max-width:1080px;margin:auto;padding:42px 24px}h1{font-size:40px;margin:0 0 8px}.muted{color:#9aa6bb}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:28px 0}.card{background:#141c31;border:1px solid #28334c;border-radius:14px;padding:18px}.metric{font-size:27px;font-weight:700;margin:8px 0}.delta{color:#6ee7b7}table{width:100%;border-collapse:collapse;background:#141c31;border-radius:12px;overflow:hidden;margin:12px 0 28px}th,td{text-align:left;padding:11px;border-bottom:1px solid #28334c}li{padding:8px 0}.ok{color:#6ee7b7}.bad{color:#fb7185}.badge{display:inline-block;padding:5px 10px;border-radius:99px;background:${comparison.pass ? "#064e3b" : "#7f1d1d"}}@media(max-width:760px){.grid{grid-template-columns:1fr 1fr}}
</style></head><body><main><div class="badge">${comparison.pass ? "REGRESSION GATE PASSED" : "REGRESSION GATE FAILED"}</div><h1>Agent Eval Studio</h1><p class="muted">Support Agent Golden Set v1.0 · ${dataset.length} cases · generated ${new Date().toLocaleString("zh-CN")}</p>
<div class="grid"><div class="card"><span class="muted">通过率</span><div class="metric">${candidate.summary.passRate}%</div><span class="delta">${comparison.deltas.passRate >= 0 ? "+" : ""}${comparison.deltas.passRate}pp</span></div><div class="card"><span class="muted">平均质量分</span><div class="metric">${candidate.summary.averageScore}</div><span class="delta">+${comparison.deltas.averageScore}</span></div><div class="card"><span class="muted">平均成本</span><div class="metric">$${candidate.summary.averageCostUsd}</div><span>${comparison.deltas.costPct}%</span></div><div class="card"><span class="muted">P95 延迟</span><div class="metric">${candidate.summary.p95LatencyMs} ms</div><span>${comparison.deltas.latencyPct}%</span></div></div>
<h2>回归门禁</h2><ul>${checks}</ul><h2>版本对比</h2><table><thead><tr><th>版本</th><th>通过率</th><th>质量分</th><th>成本/样本</th><th>P95</th></tr></thead><tbody><tr><td>${esc(baseline.variant.name)}</td><td>${baseline.summary.passRate}%</td><td>${baseline.summary.averageScore}</td><td>$${baseline.summary.averageCostUsd}</td><td>${baseline.summary.p95LatencyMs} ms</td></tr><tr><td>${esc(candidate.variant.name)}</td><td>${candidate.summary.passRate}%</td><td>${candidate.summary.averageScore}</td><td>$${candidate.summary.averageCostUsd}</td><td>${candidate.summary.p95LatencyMs} ms</td></tr></tbody></table>
<h2>Candidate Bad Case 分布</h2><table><thead><tr><th>错误类型</th><th>数量</th></tr></thead><tbody>${errorRows || "<tr><td colspan=2>无</td></tr>"}</tbody></table><h2>待复盘样本</h2><table><thead><tr><th>ID</th><th>类别</th><th>得分</th><th>归因</th><th>复盘原因</th></tr></thead><tbody>${badCases || "<tr><td colspan=5>无失败样本</td></tr>"}</tbody></table>
<p class="muted">说明：演示运行使用确定性 mock provider，方便零 API Key 复现。生产接入点可替换为 OpenAI-compatible provider 与真实 LLM-as-Judge。</p></main></body></html>`;
fs.writeFileSync(path.join(root, "reports/demo-regression.html"), html);
console.log(JSON.stringify({ runConfig, baseline: baseline.summary, candidate: candidate.summary, comparison }, null, 2));
if (!comparison.pass) process.exitCode = 1;
