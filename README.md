# grokusage

> Analyze Grok Build token usage and costs from local logs.

Inspired by [ccusage](https://github.com/ccusage/ccusage).

I made this entirely with Grok Build and in just a few prompts so use at your own risk.

## Quick Start

```bash
npx grokusage@latest
```

## Installation

```bash
npx grokusage@latest
bunx grokusage
pnpm dlx grokusage

# global
npm install -g grokusage
grokusage
gusage
```

## Usage

```bash
npx grokusage
npx grokusage daily
npx grokusage daily --days 7
npx grokusage daily --json
npx grokusage daily --no-cost
```

## Development

```bash
npm install
npm test
node dist/cli.js
```

## Publish

```bash
npm login
npm publish
```

## License

MIT
