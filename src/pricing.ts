export type ModelPricing = {
  inputPerM: number;
  cachedInputPerM: number;
  outputPerM: number;
};

const PRICING: Record<string, ModelPricing> = {
  "grok-build": { inputPerM: 1.0, cachedInputPerM: 0.2, outputPerM: 2.0 },
  "grok-build-0.1": { inputPerM: 1.0, cachedInputPerM: 0.2, outputPerM: 2.0 },
  "grok-composer-2.5": { inputPerM: 0.5, cachedInputPerM: 0.1, outputPerM: 2.5 },
  "grok-composer-2.5-fast": { inputPerM: 3.0, cachedInputPerM: 0.6, outputPerM: 15.0 },
};

const DEFAULT_MODEL = "grok-build";

export function getPricing(modelId: string | undefined): ModelPricing {
  if (!modelId) return PRICING[DEFAULT_MODEL];
  return PRICING[modelId] ?? PRICING[DEFAULT_MODEL];
}

export function computeCost(
  modelId: string | undefined,
  promptTokens: number,
  cachedPromptTokens: number,
  completionTokens: number,
): number {
  const pricing = getPricing(modelId);
  const cached = Math.max(0, Math.min(cachedPromptTokens, promptTokens));
  const uncached = Math.max(0, promptTokens - cached);
  return (
    (uncached * pricing.inputPerM) / 1_000_000 +
    (cached * pricing.cachedInputPerM) / 1_000_000 +
    (completionTokens * pricing.outputPerM) / 1_000_000
  );
}