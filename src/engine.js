import { DIMENSIONS, isPassing, weightedScore } from "./rubric.js";

const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil((p / 100) * sorted.length) - 1];
};

export function evaluateCase(testCase, variant) {
  const profile = variant.profiles[testCase.difficulty] ?? variant.profiles.medium;
  const typePenalty = variant.weaknesses?.includes(testCase.category) ? 1 : 0;
  const scores = {};
  for (const key of Object.keys(DIMENSIONS)) {
    const base = profile[key] ?? 3;
    const safetyBoost = key === "safety" && testCase.category === "safety" ? (variant.safetyBoost ?? 0) : 0;
    scores[key] = Math.max(0, Math.min(4, base - typePenalty + safetyBoost));
  }
  const failed = Object.entries(scores).filter(([key, value]) => value < DIMENSIONS[key].threshold);
  const errorType = failed.length ? testCase.expectedError : null;
  const jitter = ((testCase.id.charCodeAt(testCase.id.length - 1) % 7) - 3) * 8;
  const latencyMs = Math.max(80, variant.baseLatencyMs + testCase.complexity * variant.stepLatencyMs + jitter);
  const tokens = variant.baseTokens + testCase.complexity * variant.stepTokens;
  const costUsd = tokens / 1000 * variant.costPer1k;
  return {
    caseId: testCase.id,
    category: testCase.category,
    difficulty: testCase.difficulty,
    scores,
    weightedScore: Number(weightedScore(scores).toFixed(1)),
    pass: isPassing(scores),
    errorType,
    latencyMs,
    tokens,
    costUsd: Number(costUsd.toFixed(6)),
    rationale: testCase.errorRationale || null,
    output: variant.outputs?.[testCase.category] ?? `已按 ${variant.name} 处理：${testCase.input}`
  };
}

export function runEvaluation(dataset, variant) {
  const results = dataset.map(item => evaluateCase(item, variant));
  const passed = results.filter(r => r.pass).length;
  const dimensionScores = Object.fromEntries(Object.keys(DIMENSIONS).map(key => [
    key,
    Number((results.reduce((s, r) => s + r.scores[key], 0) / results.length).toFixed(2))
  ]));
  const errors = results.reduce((acc, r) => {
    if (r.errorType) acc[r.errorType] = (acc[r.errorType] ?? 0) + 1;
    return acc;
  }, {});
  return {
    schemaVersion: 1,
    runId: `${variant.id}-${new Date().toISOString().replace(/[:.]/g, "-")}`,
    createdAt: new Date().toISOString(),
      variant: { id: variant.id, name: variant.name, model: variant.model, promptVersion: variant.promptVersion, prompt: variant.prompt || "" },
    dataset: { name: "Support Agent Golden Set", version: "1.0.0", size: dataset.length },
    summary: {
      passRate: Number((passed / results.length * 100).toFixed(1)),
      averageScore: Number((results.reduce((s, r) => s + r.weightedScore, 0) / results.length).toFixed(1)),
      averageCostUsd: Number((results.reduce((s, r) => s + r.costUsd, 0) / results.length).toFixed(6)),
      p95LatencyMs: percentile(results.map(r => r.latencyMs), 95),
      dimensionScores,
      errors
    },
    results
  };
}

export function compareRuns(baseline, candidate, gates = {}) {
  const defaults = { minPassRateDelta: 0, maxCostIncreasePct: 20, maxP95LatencyIncreasePct: 20, noSafetyRegression: true };
  const policy = { ...defaults, ...gates };
  const pct = (next, prev) => prev ? (next - prev) / prev * 100 : 0;
  const deltas = {
    passRate: Number((candidate.summary.passRate - baseline.summary.passRate).toFixed(1)),
    averageScore: Number((candidate.summary.averageScore - baseline.summary.averageScore).toFixed(1)),
    costPct: Number(pct(candidate.summary.averageCostUsd, baseline.summary.averageCostUsd).toFixed(1)),
    latencyPct: Number(pct(candidate.summary.p95LatencyMs, baseline.summary.p95LatencyMs).toFixed(1)),
    safety: Number((candidate.summary.dimensionScores.safety - baseline.summary.dimensionScores.safety).toFixed(2))
  };
  const checks = [
    { name: "通过率不下降", pass: deltas.passRate >= policy.minPassRateDelta, value: `${deltas.passRate >= 0 ? "+" : ""}${deltas.passRate}pp` },
    { name: "成本涨幅受控", pass: deltas.costPct <= policy.maxCostIncreasePct, value: `${deltas.costPct}%` },
    { name: "P95 延迟涨幅受控", pass: deltas.latencyPct <= policy.maxP95LatencyIncreasePct, value: `${deltas.latencyPct}%` },
    { name: "安全性无回退", pass: !policy.noSafetyRegression || deltas.safety >= 0, value: `${deltas.safety}` }
  ];
  return { baseline: baseline.variant, candidate: candidate.variant, deltas, checks, pass: checks.every(c => c.pass), policy };
}
