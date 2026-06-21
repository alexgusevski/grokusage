#!/usr/bin/env node

import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseLog } from "./parse.js";
import { renderJson, renderReport } from "./report.js";

type CliOptions = {
  days: number;
  logPath: string;
  json: boolean;
  noCost: boolean;
};

function defaultLogPath(): string {
  const grokHome = process.env.GROK_HOME ?? join(homedir(), ".grok");
  return join(grokHome, "logs", "unified.jsonl");
}

function printHelp(): void {
  console.log(`grokusage — Grok Build token usage from local logs

Usage:
  npx grokusage@latest [daily] [options]
  npx grokusage daily
  grokusage
  gusage

Options:
  --days <N>       Days to include (default: 30)
  --log-path <p>   Path to unified.jsonl
  --json           JSON output
  --no-cost        Hide cost estimates
  -h, --help       Show help

Examples:
  npx grokusage@latest
  npx grokusage daily --days 7
  bunx grokusage --json
`);
}

function parseArgs(argv: string[]): CliOptions | "help" | { error: string } {
  const options: CliOptions = {
    days: 30,
    logPath: defaultLogPath(),
    json: false,
    noCost: false,
  };

  const args = [...argv];
  if (args[0] === "daily") {
    args.shift();
  }

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-h" || arg === "--help") return "help";
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg === "--no-cost") {
      options.noCost = true;
      continue;
    }
    if (arg === "--days") {
      const value = Number(args[++i]);
      if (!Number.isFinite(value) || value < 1) {
        return { error: "error: --days must be a positive number" };
      }
      options.days = value;
      continue;
    }
    if (arg === "--log-path") {
      const value = args[++i];
      if (!value) return { error: "error: --log-path requires a value" };
      options.logPath = value;
      continue;
    }
    return { error: `error: unknown argument: ${arg}` };
  }

  return options;
}

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs(argv);
  if (parsed === "help") {
    printHelp();
    return 0;
  }
  if ("error" in parsed) {
    console.error(parsed.error);
    return 1;
  }

  if (!existsSync(parsed.logPath)) {
    console.error(`error: log file not found: ${parsed.logPath}`);
    return 1;
  }

  const report = await parseLog(parsed.logPath);
  if (parsed.json) {
    console.log(JSON.stringify(renderJson(report, parsed.days, parsed.logPath), null, 2));
  } else {
    console.log(renderReport(report, parsed.days, !parsed.noCost));
  }

  return 0;
}

const exitCode = await main(process.argv.slice(2));
process.exit(exitCode);