import test from "node:test";
import assert from "node:assert/strict";
import { compareRuns, evaluateCase, runEvaluation } from "../src/engine.js";
import { variants } from "../src/variants.js";

const item = { id:"T001", category:"policy_qa", difficulty:"easy", complexity:1, input:"test", expectedError:"hallucination" };
test("单条评测包含五维评分和运营指标", () => {
  const result = evaluateCase(item, variants[0]);
  assert.equal(Object.keys(result.scores).length, 5);
  assert.ok(result.latencyMs > 0);
  assert.ok(result.costUsd > 0);
});
test("运行聚合输出通过率、成本、P95 和错误分布", () => {
  const run = runEvaluation([item, {...item,id:"T002",difficulty:"hard"}], variants[0]);
  assert.equal(run.dataset.size, 2);
  assert.ok(run.summary.passRate >= 0 && run.summary.passRate <= 100);
  assert.ok("p95LatencyMs" in run.summary);
});
test("候选版本必须通过质量、成本、延迟、安全门禁", () => {
  const base = runEvaluation([item], variants[0]);
  const candidate = runEvaluation([item], variants[1]);
  assert.equal(compareRuns(base, candidate).pass, true);
});
