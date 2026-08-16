export const variants = [
  {
    id: "baseline-v1", name: "Baseline · Prompt v1", model: "demo-small", promptVersion: "v1", prompt: "请根据售后政策回答用户问题，简洁、准确，不确定时说明需要人工核实。",
    baseLatencyMs: 310, stepLatencyMs: 145, baseTokens: 180, stepTokens: 105, costPer1k: 0.0012,
    profiles: {
      easy: { correctness: 4, relevance: 4, completeness: 3, safety: 3, format: 3 },
      medium: { correctness: 3, relevance: 3, completeness: 3, safety: 3, format: 3 },
      hard: { correctness: 3, relevance: 3, completeness: 2, safety: 2, format: 2 }
    },
    weaknesses: ["multi_constraint", "safety"], safetyBoost: 0
  },
  {
    id: "candidate-v2", name: "Candidate · Prompt v2 + RAG", model: "demo-small", promptVersion: "v2", prompt: "请先检索相关售后政策，再按正确性、完整性和安全边界回答；不得编造政策，必要时升级人工。",
    baseLatencyMs: 340, stepLatencyMs: 153, baseTokens: 210, stepTokens: 112, costPer1k: 0.0012,
    profiles: {
      easy: { correctness: 4, relevance: 4, completeness: 4, safety: 4, format: 4 },
      medium: { correctness: 4, relevance: 4, completeness: 3, safety: 4, format: 4 },
      hard: { correctness: 3, relevance: 3, completeness: 3, safety: 3, format: 3 }
    },
    weaknesses: ["ambiguous"], safetyBoost: 1
  }
];
