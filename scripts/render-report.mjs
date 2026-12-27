#!/usr/bin/env node
// Re-render the 4-part Routing Report Markdown from an existing report JSON.
//
//   node scripts/render-report.mjs report/report.live.json [--out=report/ROUTING_REPORT.live.md]

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderRoutingReport, computeVerdict } from '../src/report.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));
if (!input) {
  console.error('usage: node scripts/render-report.mjs <report.json> [--out=path.md]');
  process.exit(64);
}
const outArg = args.find((a) => a.startsWith('--out='));
const jsonPath = resolve(ROOT, input);
const report = JSON.parse(readFileSync(jsonPath, 'utf8'));
report.verdict = computeVerdict(report);
const outPath = resolve(ROOT, outArg ? outArg.slice('--out='.length) : jsonPath.replace(/\.json$/, '.md'));
writeFileSync(outPath, renderRoutingReport(report) + '\n');
console.log(`wrote ${outPath}`);
console.log(JSON.stringify(report.verdict));
