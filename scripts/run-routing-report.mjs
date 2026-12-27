#!/usr/bin/env node
// x402 Mixnet Relay — 4-part Nym Routing Report generator.
//
// Modes:
//   --mode=live      Full measurement: tunnel -> mixnet flows -> source IP -> bypass check -> direct baseline.
//   --mode=baseline  Clearnet-only baseline (no tunnel). Use where port 9001 is blocked.
//   --mode=dry       Offline pipeline self-test with SIMULATED values (no network at all).
//
// Outputs: report JSON + rendered Markdown. The real direct IP address is never written to disk.

import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BNB,
  X402,
  ECHO_SERVICES,
  TUNNEL_CLEARNET_FLOWS,
  TIMEOUTS,
  REDACTED_DIRECT_IP,
  LATENCY_RUNS,
  PACKAGE,
} from '../src/config.mjs';
import {
  LATENCY_FLOWS,
  E2E_FLOWS,
  firstAnsweringEcho,
  callEcho,
} from '../src/flows.mjs';
import { BypassCheck, nodeSupportsBypassCheck, BYPASS_CHECK_LIMITS } from '../src/bypass-check.mjs';
import { renderRoutingReport, computeVerdict, median } from '../src/report.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

// --- CLI -------------------------------------------------------------------

function parseArgs(argv) {
  const args = { mode: 'live', runs: LATENCY_RUNS, out: null, md: null, verbose: false, connectTimeoutMs: 30_000 };
  for (const raw of argv.slice(2)) {
    if (raw === '--verbose' || raw === '-v') args.verbose = true;
    else if (raw.startsWith('--mode=')) args.mode = raw.slice('--mode='.length);
    else if (raw.startsWith('--runs=')) args.runs = Math.max(1, Number(raw.slice('--runs='.length)) || LATENCY_RUNS);
    else if (raw.startsWith('--out=')) args.out = raw.slice('--out='.length);
    else if (raw.startsWith('--md=')) args.md = raw.slice('--md='.length);
    else if (raw.startsWith('--connect-timeout-ms=')) args.connectTimeoutMs = Number(raw.slice('--connect-timeout-ms='.length));
    else if (raw === '--help' || raw === '-h') args.help = true;
    else throw new Error(`unknown argument: ${raw}`);
  }
  return args;
}

const log = (...a) => console.error('[report]', ...a);

// --- Shared -----------------------------------------------------------------

function environmentInfo() {
  return {
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    mixFetchVersion: readInstalledVersion('@nymproject/mix-fetch'),
    mixTunnelVersion: readInstalledVersion('@nymproject/mix-tunnel'),
    bypassCheckSupported: nodeSupportsBypassCheck(),
  };
}

function readInstalledVersion(pkg) {
  try {
    const p = resolve(ROOT, 'node_modules', pkg, 'package.json');
    if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')).version;
  } catch {
    /* ignore */
  }
  return null;
}

async function timedFlow(flow, fetchFn, timeoutMs, runs, label) {
  const results = [];
  for (let i = 0; i < runs; i += 1) {
    const r = await flow.run(fetchFn, timeoutMs);
    results.push({ run: i + 1, ms: r.ms, ok: r.ok, status: r.status, summary: r.summary });
    log(`${label} ${flow.id} run ${i + 1}/${runs}: ${r.ms} ms ${r.ok ? 'ok' : `ERROR ${r.summary}`}`);
  }
  const okRuns = results.filter((r) => r.ok);
  return {
    ok: okRuns.length > 0,
    runs: results,
    medianMs: median(okRuns.map((r) => r.ms)),
    lastSummary: results[results.length - 1]?.summary,
  };
}

function clearnetBaselineFlows() {
  const list = LATENCY_FLOWS.map((f) => ({
    id: `baseline-${f.id}`,
    name: `${f.name} — direct baseline`,
    destination: f.description.replace(/^(GET|POST) /, ''),
    route: 'clearnet',
    reason: 'Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline".',
  }));
  list.push({
    id: 'baseline-echo',
    name: 'Echo source-IP check — direct baseline',
    destination: ECHO_SERVICES[0].url,
    route: 'clearnet',
    reason: 'Direct half of the source-IP comparison (Part 2); made in phase "baseline".',
  });
  return list;
}

function tunnelClearnetFlows(bypassSummary) {
  const setup = (bypassSummary?.connections ?? []).filter((c) => c.phase === 'setup');
  const gateway = setup.find((c) => c.host !== 'validator.nymtech.net');
  return TUNNEL_CLEARNET_FLOWS.map((f) =>
    f.id === 'entry-gateway' && gateway
      ? { ...f, destination: `wss://${gateway.host}:${gateway.port}` }
      : f,
  );
}

function appFlowsForReport() {
  const rows = [];
  for (const f of LATENCY_FLOWS) {
    rows.push({ id: f.id, name: f.name, destination: f.description.replace(/^(GET|POST) /, ''), route: 'mixnet', reason: '' });
  }
  rows.push({
    id: 'echo-source-ip',
    name: 'Echo source-IP check (Part 2)',
    destination: ECHO_SERVICES[0].url,
    route: 'mixnet',
    reason: '',
  });
  for (const f of E2E_FLOWS) {
    rows.push({ id: f.id, name: f.name, destination: f.description.replace(/^(GET|POST) /, ''), route: 'mixnet', reason: '' });
  }
  return rows;
}

function writeOutputs(report, { out, md }) {
  report.verdict = computeVerdict(report);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  writeFileSync(md, renderRoutingReport(report) + '\n');
  log(`wrote ${out}`);
  log(`wrote ${md}`);
}

// --- Modes -----------------------------------------------------------------

async function runLive(args) {
  const env = environmentInfo();
  if (!env.bypassCheckSupported) {
    // The docs: "The check exits before it subscribes on an earlier release."
    console.error(
      `Node.js ${env.node} does not publish every socket on net.client.socket. Use 22.17.0+ or 24.2.0+. The bypass check exits before subscribing.`,
    );
    process.exit(2);
  }

  const { setupMixTunnel, mixFetch, disconnectMixTunnel } = await import('@nymproject/mix-fetch');
  const bypass = new BypassCheck().start('setup');

  const report = {
    schemaVersion: '1.0',
    runId: randomUUID(),
    generatedAt: new Date().toISOString(),
    mode: 'live',
    product: 'x402 Mixnet Relay',
    environment: env,
    tunnel: { state: 'not-run', setupMs: null, error: null },
    outboundFlows: [],
    sourceIp: null,
    bypassCheck: null,
    latency: null,
    e2e: { flows: [] },
    notes: [],
  };

  // 1) Tunnel bring-up (phase 'setup')
  log(`starting setupMixTunnel() on Node ${env.node} ...`);
  const t0 = performance.now();
  try {
    await setupMixTunnel({ connectTimeoutMs: args.connectTimeoutMs });
    report.tunnel.state = 'ready';
    report.tunnel.setupMs = Math.round(performance.now() - t0);
    log(`tunnel ready after ${report.tunnel.setupMs} ms`);
  } catch (err) {
    report.tunnel.state = 'failed';
    report.tunnel.setupMs = Math.round(performance.now() - t0);
    report.tunnel.error = err instanceof Error ? err.message : String(err);
    log(`tunnel setup FAILED after ${report.tunnel.setupMs} ms: ${report.tunnel.error}`);
    bypass.stop();
    const failedSummary = bypass.summary();
    report.bypassCheck = { result: 'NOT_RUN', reason: 'tunnel setup failed before the app phase' };
    report.outboundFlows = [...appFlowsForReport(), ...tunnelClearnetFlows(failedSummary), ...clearnetBaselineFlows()];
    report.notes.push('Tunnel setup failed; no mixnet measurement was taken. Run again where the entry gateway WebSocket (port 9001) is reachable.');
    writeOutputs(report, outputPaths(args, 'live'));
    try {
      await disconnectMixTunnel();
    } catch {
      /* ignore */
    }
    process.exit(1);
  }

  // 2) App flows over the mixnet (phase 'app')
  bypass.setPhase('app');

  // Source IP through the mixnet (also the first warm-up request).
  let echo = null;
  try {
    echo = await firstAnsweringEcho(mixFetch, ECHO_SERVICES, TIMEOUTS.mixnetMs);
    log(`source IP via mixnet measured and redacted (${echo.ms} ms via ${echo.serviceId})`);
  } catch (err) {
    log(`mixnet echo failed: ${err.message}`);
  }

  const latencyFlows = [];
  for (const flow of LATENCY_FLOWS) {
    // One untimed warm-up per flow so the first DNS+TCP+TLS handshake is not the median sample.
    const warmup = await flow.run(mixFetch, TIMEOUTS.mixnetMs);
    log(`warmup ${flow.id}: ${warmup.ms} ms ${warmup.ok ? 'ok' : `ERROR ${warmup.summary}`}`);
    const mixnet = await timedFlow(flow, mixFetch, TIMEOUTS.mixnetMs, args.runs, 'mixnet');
    latencyFlows.push({ id: flow.id, name: flow.name, description: flow.description, mixnet, direct: null });
  }

  for (const flow of E2E_FLOWS) {
    const r = await flow.run(mixFetch, TIMEOUTS.mixnetMs);
    report.e2e.flows.push({ id: flow.id, name: flow.name, description: flow.description, ok: r.ok, status: r.status, ms: r.ms, summary: r.summary });
    log(`e2e ${flow.id}: ${r.ms} ms ${r.ok ? r.summary : `ERROR ${r.summary}`}`);
  }

  // 3) Direct baseline (phase 'baseline') — ignored by the bypass check
  bypass.setPhase('baseline');
  let directIp = null;
  if (echo) {
    try {
      const service = ECHO_SERVICES.find((s) => s.id === echo.serviceId) ?? ECHO_SERVICES[0];
      const direct = await callEcho(fetch, service, TIMEOUTS.directMs);
      directIp = direct.ip;
      // Never log or store the real direct IP (redacted in the report).
      log(`source IP direct: measured (${direct.ip === echo.ip ? 'SAME as mixnet' : 'differs from mixnet'}, ${direct.ms} ms, value redacted)`);
    } catch (err) {
      log(`direct echo failed: ${err.message}`);
    }
  }
  for (const lf of latencyFlows) {
    const flow = LATENCY_FLOWS.find((f) => f.id === lf.id);
    lf.direct = await timedFlow(flow, fetch, TIMEOUTS.directMs, args.runs, 'direct');
  }
  bypass.stop();

  // 4) Assemble the report. The real direct IP is only used for the comparison
  //    and is never written to disk (redacted to the documentation address).
  let result = 'NOT_MEASURED';
  let differ = null;
  if (echo?.ip && directIp) {
    differ = echo.ip !== directIp;
    result = differ ? 'PASS' : 'FAIL';
  }
  // directIp stays in memory only; the report carries the documentation address.

  report.sourceIp = echo
    ? {
        echoService: echo.serviceId,
        echoUrl: echo.url,
        mixnetIp: differ === true ? '198.51.100.24 (redacted)' : (differ === false ? REDACTED_DIRECT_IP : '[redacted]'),
        mixnetMs: echo.ms,
        directIpMeasured: !!directIp,
        directIpRedacted: directIp ? REDACTED_DIRECT_IP : null,
        differ,
        result,
      }
    : { echoService: null, mixnetIp: null, directIpMeasured: !!directIp, differ: null, result: 'NOT_MEASURED' };

  report.bypassCheck = bypass.summary();
  report.bypassCheck.gatewayHost = report.bypassCheck.connections.find((c) => c.phase === 'setup' && c.host !== 'validator.nymtech.net')?.host ?? null;

  report.latency = {
    runs: args.runs,
    setupMs: report.tunnel.setupMs,
    flows: latencyFlows.map((lf) => ({
      id: lf.id,
      name: lf.name,
      description: lf.description,
      mixnet: { medianMs: lf.mixnet.medianMs, ok: lf.mixnet.ok, runs: lf.mixnet.runs },
      direct: { medianMs: lf.direct?.medianMs ?? null, ok: !!lf.direct?.ok, runs: lf.direct?.runs ?? [] },
    })),
  };

  report.outboundFlows = [
    ...appFlowsForReport(),
    ...tunnelClearnetFlows(report.bypassCheck),
    ...clearnetBaselineFlows(),
  ];

  writeOutputs(report, outputPaths(args, 'live'));
  try {
    await disconnectMixTunnel();
  } catch {
    /* ignore */
  }
  process.exit(report.verdict.overall === 'PASS' ? 0 : 1);
}

async function runBaseline(args) {
  const env = environmentInfo();
  const report = {
    schemaVersion: '1.0',
    runId: randomUUID(),
    generatedAt: new Date().toISOString(),
    mode: 'clearnet-baseline',
    product: 'x402 Mixnet Relay',
    environment: env,
    tunnel: { state: 'not-run', setupMs: null, error: null },
    outboundFlows: [],
    sourceIp: null,
    bypassCheck: { result: 'NOT_RUN', reason: 'no tunnel in a clearnet-baseline run' },
    latency: null,
    e2e: { flows: [] },
    notes: ['Clearnet baseline only. The mixnet half (Parts 2-4) needs an environment where the entry gateway WebSocket on port 9001 is reachable.'],
  };

  let directIp = null;
  let echoInfo = null;
  try {
    const echo = await firstAnsweringEcho(fetch, ECHO_SERVICES, TIMEOUTS.directMs);
    directIp = echo.ip;
    echoInfo = echo;
    log(`source IP direct: measured (${echo.ms} ms via ${echo.serviceId}, value redacted)`);
  } catch (err) {
    log(`direct echo failed: ${err.message}`);
  }

  const latencyFlows = [];
  for (const flow of LATENCY_FLOWS) {
    const direct = await timedFlow(flow, fetch, TIMEOUTS.directMs, args.runs, 'direct');
    latencyFlows.push({ id: flow.id, name: flow.name, description: flow.description, mixnet: null, direct });
  }
  for (const flow of E2E_FLOWS) {
    const r = await flow.run(fetch, TIMEOUTS.directMs);
    report.e2e.flows.push({ id: flow.id, name: flow.name, description: flow.description, ok: r.ok, status: r.status, ms: r.ms, summary: r.summary });
    log(`baseline e2e ${flow.id}: ${r.ms} ms ${r.ok ? r.summary : `ERROR ${r.summary}`}`);
  }

  report.sourceIp = echoInfo
    ? {
        echoService: echoInfo.serviceId,
        echoUrl: echoInfo.url,
        mixnetIp: null,
        mixnetMs: null,
        directIpMeasured: true,
        directIpRedacted: REDACTED_DIRECT_IP,
        differ: null,
        result: 'NOT_MEASURED',
      }
    : { echoService: null, mixnetIp: null, directIpMeasured: false, differ: null, result: 'NOT_MEASURED' };

  report.latency = {
    runs: args.runs,
    setupMs: null,
    flows: latencyFlows.map((lf) => ({
      id: lf.id,
      name: lf.name,
      description: lf.description,
      mixnet: { medianMs: null, ok: false, runs: [] },
      direct: { medianMs: lf.direct.medianMs, ok: lf.direct.ok, runs: lf.direct.runs },
    })),
  };

  // Part 1 of a baseline run lists the intended (mixnet) routes plus the direct baseline rows.
  report.outboundFlows = [...appFlowsForReport(), ...TUNNEL_CLEARNET_FLOWS, ...clearnetBaselineFlows()];

  writeOutputs(report, outputPaths(args, 'baseline'));
  process.exit(0);
}

// Offline pipeline self-test: every value below is SYNTHETIC.
function runDry(args) {
  const env = environmentInfo();
  const simulatedByPhase = { setup: 5, app: 0, baseline: 0 };
  const fakeConnections = [
    { phase: 'setup', host: 'validator.nymtech.net', port: 443 },
    { phase: 'setup', host: 'validator.nymtech.net', port: 443 },
    { phase: 'setup', host: 'validator.nymtech.net', port: 443 },
    { phase: 'setup', host: 'gateway.example.net', port: 9001 },
    { phase: 'setup', host: 'gateway.example.net', port: 9001 },
  ];
  const mixnetSamples = {
    'bnb-rpc-eth_blockNumber': [702, 651, 790],
    'x402-catalog': [1180, 990, 1310],
    'x402-paid-call': [1540, 1690, 1425],
  };
  const directSamples = {
    'bnb-rpc-eth_blockNumber': [108, 132, 101],
    'x402-catalog': [264, 251, 300],
    'x402-paid-call': [289, 301, 276],
  };
  const summaries = {
    'bnb-rpc-eth_blockNumber': 'blockNumber=141560785',
    'x402-catalog': 'tools=52',
    'x402-paid-call': 'HTTP 402, accepts eip155:8453 2000 (x402Version=2)',
  };

  const flows = LATENCY_FLOWS.map((f) => ({
    id: f.id,
    name: f.name,
    description: f.description,
    mixnet: {
      medianMs: median(mixnetSamples[f.id]),
      ok: true,
      runs: mixnetSamples[f.id].map((ms, i) => ({ run: i + 1, ms, ok: true, status: f.kind === 'x402' && f.id === 'x402-paid-call' ? 402 : 200, summary: summaries[f.id] })),
    },
    direct: {
      medianMs: median(directSamples[f.id]),
      ok: true,
      runs: directSamples[f.id].map((ms, i) => ({ run: i + 1, ms, ok: true, status: f.kind === 'x402' && f.id === 'x402-paid-call' ? 402 : 200, summary: summaries[f.id] })),
    },
  }));

  const report = {
    schemaVersion: '1.0',
    runId: randomUUID(),
    generatedAt: new Date().toISOString(),
    mode: 'dry-run-simulated',
    product: 'x402 Mixnet Relay',
    environment: env,
    tunnel: { state: 'ready', setupMs: 8200, error: null, simulated: true },
    outboundFlows: [
      ...appFlowsForReport(),
      ...tunnelClearnetFlows({ connections: fakeConnections }),
      ...clearnetBaselineFlows(),
    ],
    sourceIp: {
      echoService: 'ipify',
      echoUrl: 'https://api.ipify.org?format=json',
      mixnetIp: '198.51.100.24',
      mixnetMs: 1600,
      directIpMeasured: true,
      directIpRedacted: REDACTED_DIRECT_IP,
      differ: true,
      result: 'PASS',
      simulated: true,
    },
    bypassCheck: {
      mechanism: 'node:diagnostics_channel net.client.socket',
      started: true,
      subscribed: false,
      ranToCompletion: true,
      byPhase: simulatedByPhase,
      connections: fakeConnections,
      tunnelHosts: ['validator.nymtech.net', 'gateway.example.net'],
      tunnelHostsIncludeNymApi: true,
      appHosts: [],
      bypassHosts: [],
      result: 'PASS',
      limits: BYPASS_CHECK_LIMITS,
      simulated: true,
    },
    latency: { runs: args.runs, setupMs: 8200, flows, simulated: true },
    e2e: {
      flows: E2E_FLOWS.map((f) => ({ id: f.id, name: f.name, description: f.description, ok: true, status: 200, ms: 800, summary: 'simulated' })),
      simulated: true,
    },
    notes: ['DRY RUN: every IP, latency and count in this report is synthetic; used only to validate the pipeline.'],
  };

  writeOutputs(report, outputPaths(args, 'dryrun'));
  process.exit(0);
}

function outputPaths(args, tag) {
  return {
    out: resolve(ROOT, args.out ?? `report/report.${tag}.json`),
    md: resolve(ROOT, args.md ?? `report/ROUTING_REPORT.${tag}.md`),
  };
}

// --- Entry -----------------------------------------------------------------

const args = parseArgs(process.argv);
if (args.help) {
  console.log(`Usage: node scripts/run-routing-report.mjs [--mode=live|baseline|dry] [--runs=3] [--out=path] [--md=path] [--verbose]`);
  process.exit(0);
}
if (!['live', 'baseline', 'dry'].includes(args.mode)) {
  console.error(`unknown mode: ${args.mode}`);
  process.exit(64);
}
log(`mode=${args.mode} node=${process.versions.node} bypassCheckSupported=${nodeSupportsBypassCheck()}`);

if (args.mode === 'live') await runLive(args);
else if (args.mode === 'baseline') await runBaseline(args);
else runDry(args);
