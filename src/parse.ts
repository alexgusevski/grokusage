import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { computeCost } from "./pricing.js";
import { addUsage, emptyUsage, type UsageReport } from "./types.js";

type LogEvent = {
  ts?: string;
  pid?: number;
  msg?: string;
  ctx?: Record<string, unknown>;
};

function parseDay(timestamp: string): string | null {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function asInt(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

export async function parseLog(path: string): Promise<UsageReport> {
  const modelByPid = new Map<number, string>();
  const daily: UsageReport["daily"] = {};
  const allTime = emptyUsage();
  const byModel: UsageReport["byModel"] = {};

  const stream = createReadStream(path, { encoding: "utf8" });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let event: LogEvent;
    try {
      event = JSON.parse(trimmed) as LogEvent;
    } catch {
      continue;
    }

    const msg = event.msg;
    const ctx = event.ctx ?? {};
    const pid = event.pid;

    if (msg === "model catalog: notifying clients" && pid != null) {
      const modelId = ctx.current_model_id;
      if (typeof modelId === "string" && modelId) {
        modelByPid.set(pid, modelId);
      }
      continue;
    }

    if (msg !== "shell.turn.inference_done") continue;

    const timestamp = event.ts;
    if (!timestamp) continue;

    const day = parseDay(timestamp);
    if (!day) continue;

    const promptTokens = asInt(ctx.prompt_tokens);
    const cachedPromptTokens = asInt(ctx.cached_prompt_tokens);
    const completionTokens = asInt(ctx.completion_tokens);
    const modelFromCtx = typeof ctx.model_id === "string" ? ctx.model_id : undefined;
    const modelId = modelFromCtx ?? (pid != null ? modelByPid.get(pid) : undefined) ?? "grok-build";

    if (!daily[day]) {
      daily[day] = { usage: emptyUsage() };
    }

    addUsage(
      daily[day].usage,
      promptTokens,
      cachedPromptTokens,
      completionTokens,
      modelId,
      computeCost,
    );
    addUsage(
      allTime,
      promptTokens,
      cachedPromptTokens,
      completionTokens,
      modelId,
      computeCost,
    );
    if (!byModel[modelId]) {
      byModel[modelId] = emptyUsage();
    }
    addUsage(
      byModel[modelId],
      promptTokens,
      cachedPromptTokens,
      completionTokens,
      modelId,
      computeCost,
    );
  }

  return { daily, allTime, byModel };
}