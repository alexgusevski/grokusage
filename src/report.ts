import { totalTokens, type TokenUsage, type UsageReport } from "./types.js";

function fmtTokens(n: number): string {
  return n.toLocaleString("en-US");
}

function fmtCost(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function periodRange(days: number): { start: string; end: string } {
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - (days - 1));

  const fmt = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  return { start: fmt(startDate), end: fmt(endDate) };
}

function sumUsage(usages: TokenUsage[]): TokenUsage {
  const total = {
    inputTokens: 0,
    outputTokens: 0,
    cacheRead: 0,
    calls: 0,
    costUsd: 0,
  };
  for (const usage of usages) {
    total.inputTokens += usage.inputTokens;
    total.outputTokens += usage.outputTokens;
    total.cacheRead += usage.cacheRead;
    total.calls += usage.calls;
    total.costUsd += usage.costUsd;
  }
  return total;
}

function row(date: string, usage: TokenUsage, showCost: boolean): string {
  const base = [
    date.padEnd(12),
    fmtTokens(usage.inputTokens).padStart(14),
    fmtTokens(usage.outputTokens).padStart(14),
    fmtTokens(usage.cacheRead).padStart(14),
    fmtTokens(totalTokens(usage)).padStart(16),
  ].join(" ");
  return showCost ? `${base} ${fmtCost(usage.costUsd).padStart(12)}` : base;
}

function header(showCost: boolean): { columns: string; rule: string } {
  const columns = [
    "Date".padEnd(12),
    "Input".padStart(14),
    "Output".padStart(14),
    "Cache Read".padStart(14),
    "Total Tokens".padStart(16),
  ].join(" ");
  const withCost = showCost ? `${columns} ${"Cost (USD)".padStart(12)}` : columns;
  return { columns: withCost, rule: "─".repeat(withCost.length) };
}

export function renderReport(report: UsageReport, days: number, showCost = true): string {
  const { start, end } = periodRange(days);
  const { columns, rule } = header(showCost);
  const lines: string[] = [
    "Grok Build Usage Report - Daily",
    `Period: ${start} to ${end} (last ${days} days)`,
    "",
    columns,
    rule,
  ];

  const periodUsages: TokenUsage[] = [];
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - (days - 1));

  let hasRows = false;
  for (let cursor = new Date(startDate); cursor <= endDate; cursor.setDate(cursor.getDate() + 1)) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    const key = `${year}-${month}-${day}`;
    const record = report.daily[key];
    if (record?.usage.calls) {
      hasRows = true;
      lines.push(row(key, record.usage, showCost));
      periodUsages.push(record.usage);
    }
  }

  if (!hasRows) {
    lines.push("  (no usage in this period)");
  }

  lines.push(rule);
  lines.push(row("Period total", sumUsage(periodUsages), showCost));
  lines.push(row("All time", report.allTime, showCost));

  const modelRows = Object.entries(report.byModel)
    .filter(([, usage]) => usage.calls > 0)
    .sort((a, b) => totalTokens(b[1]) - totalTokens(a[1]))
    .slice(0, 8);

  if (modelRows.length > 0) {
    lines.push("");
    lines.push("By model (all time)");
    const modelCol = "Model".padEnd(24);
    const tokensCol = "Total Tokens".padStart(14);
    const costCol = showCost ? ` ${"Cost (USD)".padStart(12)}` : "";
    const modelHeader = `${modelCol}${tokensCol}${costCol}`;
    lines.push(modelHeader);
    lines.push("─".repeat(modelHeader.length));
    for (const [modelId, usage] of modelRows) {
      const label = modelId.replace(/^grok-/, "").padEnd(24);
      const tokens = fmtTokens(totalTokens(usage)).padStart(14);
      const cost = showCost ? ` ${fmtCost(usage.costUsd).padStart(12)}` : "";
      lines.push(`${label}${tokens}${cost}`);
    }
  }

  lines.push("");
  lines.push(
    "Note: unofficial pricing from Cursor blog (Composer 2.5) and xAI docs. Not official billing.",
  );

  return lines.join("\n");
}

export function renderJson(report: UsageReport, days: number, logPath: string) {
  const { start, end } = periodRange(days);
  const daily: Array<Record<string, unknown>> = [];
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - (days - 1));

  let periodCalls = 0;
  for (let cursor = new Date(startDate); cursor <= endDate; cursor.setDate(cursor.getDate() + 1)) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    const key = `${year}-${month}-${day}`;
    const record = report.daily[key];
    if (record?.usage.calls) {
      daily.push({
        date: key,
        input: record.usage.inputTokens,
        output: record.usage.outputTokens,
        cache_read: record.usage.cacheRead,
        total_tokens: totalTokens(record.usage),
        calls: record.usage.calls,
        cost_usd: Number(record.usage.costUsd.toFixed(4)),
      });
      periodCalls += record.usage.calls;
    }
  }

  return {
    log_path: logPath,
    period_days: days,
    period_start: start,
    period_end: end,
    daily,
    period_total: {
      input: daily.reduce((sum, row) => sum + (row.input as number), 0),
      output: daily.reduce((sum, row) => sum + (row.output as number), 0),
      cache_read: daily.reduce((sum, row) => sum + (row.cache_read as number), 0),
      total_tokens: daily.reduce((sum, row) => sum + (row.total_tokens as number), 0),
      calls: periodCalls,
      cost_usd: Number(daily.reduce((sum, row) => sum + (row.cost_usd as number), 0).toFixed(4)),
    },
    all_time: {
      input: report.allTime.inputTokens,
      output: report.allTime.outputTokens,
      cache_read: report.allTime.cacheRead,
      total_tokens: totalTokens(report.allTime),
      calls: report.allTime.calls,
      cost_usd: Number(report.allTime.costUsd.toFixed(4)),
    },
    by_model: Object.fromEntries(
      Object.entries(report.byModel)
        .filter(([, usage]) => usage.calls > 0)
        .sort((a, b) => totalTokens(b[1]) - totalTokens(a[1]))
        .map(([modelId, usage]) => [
          modelId,
          {
            input: usage.inputTokens,
            output: usage.outputTokens,
            cache_read: usage.cacheRead,
            total_tokens: totalTokens(usage),
            calls: usage.calls,
            cost_usd: Number(usage.costUsd.toFixed(4)),
          },
        ]),
    ),
  };
}