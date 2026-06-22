export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheRead: number;
  calls: number;
  costUsd: number;
};

export type DayRecord = {
  usage: TokenUsage;
};

export type UsageReport = {
  daily: Record<string, DayRecord>;
  allTime: TokenUsage;
  byModel: Record<string, TokenUsage>;
};

export function emptyUsage(): TokenUsage {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheRead: 0,
    calls: 0,
    costUsd: 0,
  };
}

export function addUsage(
  usage: TokenUsage,
  promptTokens: number,
  cachedPromptTokens: number,
  completionTokens: number,
  modelId: string | undefined,
  computeCost: (
    modelId: string | undefined,
    prompt: number,
    cached: number,
    completion: number,
  ) => number,
): void {
  const cached = Math.max(0, Math.min(cachedPromptTokens, promptTokens));
  const uncached = Math.max(0, promptTokens - cached);
  usage.inputTokens += uncached;
  usage.cacheRead += cached;
  usage.outputTokens += completionTokens;
  usage.calls += 1;
  usage.costUsd += computeCost(modelId, promptTokens, cachedPromptTokens, completionTokens);
}

export function totalTokens(usage: TokenUsage): number {
  return usage.inputTokens + usage.cacheRead + usage.outputTokens;
}