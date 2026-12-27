// Builds the 4-part Nym Routing Report (Markdown) from a report.json object.
// The four parts follow https://nym.com/docs/developers/routing-report

import { REDACTED_DIRECT_IP, PACKAGE, BNB, X402 } from './config.mjs';

export function median(values) {
  const nums = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : Math.round((nums[mid - 1] + nums[mid]) / 2);
}

export function roundMs(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : null;
}

export function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function fmt(value, fallback = '—') {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}

function statusBanner(report) {
  if (report.mode === 'live') {
    if (report.tunnel?.state === 'ready') {
      return `**Status: LIVE MEASUREMENTS** — run ${report.runId ?? ''} at ${report.generatedAt}`;
    }
    return [
      `**Status: LIVE RUN — BLOCKED (tunnel ${report.tunnel?.state ?? 'not-run'}). No mixnet measurement was taken.**`,
      report.tunnel?.error ? `Tunnel error: \`${report.tunnel.error}\`` : '',
      'Re-run in an environment where the entry gateway WebSocket (port 9001) is reachable.',
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (report.mode === 'dry-run-simulated') {
    return [
      '> **⚠️ DRY-RUN — SIMULATED VALUES. NOT EVIDENCE.**',
      '> This file was produced by `--mode=dry` to validate the report pipeline (schema, tables, verdict logic).',
      '> Every IP, latency and count below is synthetic. A live run (`npm run report -- --mode=live`) replaces it.',
    ].join('\n');
  }
  if (report.mode === 'clearnet-baseline') {
    return [
      '**Status: CLEARNET BASELINE ONLY — mixnet path not measured.**',
      'This run measured the direct (clearnet) baseline flows and checked that every destination is reachable.',
      'Parts 2–4 need the mixnet half, which requires an environment where the entry gateway WebSocket (port 9001) is reachable.',
    ].join('\n');
  }
  return `**Status: ${fmt(report.mode, 'UNKNOWN')}**`;
}

function renderPart1(report) {
  const flows = report.outboundFlows ?? [];
  const lines = [];
  lines.push('## 1. Outbound flows');
  lines.push('');
  lines.push('Every destination this app contacts, including requests made by libraries (viem / JSON-RPC) and by the tunnel itself.');
  lines.push('');
  lines.push('| # | Flow | Destination | Route | Reason for clearnet |');
  lines.push('|---:|---|---|---|---|');
  flows.forEach((f, i) => {
    lines.push(
      `| ${i + 1} | ${escapeCell(f.name)} | \`${escapeCell(f.destination)}\` | ${f.route} | ${escapeCell(f.reason ?? '')} |`,
    );
  });
  lines.push('');
  const clearnet = flows.filter((f) => f.route === 'clearnet' && !/baseline/i.test(f.name));
  lines.push('**Clearnet exceptions (other than tunnel bootstrap):**');
  if (clearnet.length === 0) {
    lines.push('- None. Every app flow is routed through the mixnet; the only clearnet flows are the tunnel bootstrap flows listed above (nym-api topology, entry gateway WebSocket).');
  } else {
    for (const f of clearnet) lines.push(`- **${f.name}** — ${f.reason}`);
  }
  lines.push('');
  lines.push(
    '**Other outbound flows:** none. The relay makes no analytics, telemetry, crash-report or wallet-connector requests, and runs no other SDK with its own network stack.',
  );
  lines.push('');
  return lines.join('\n');
}

function renderPart2(report) {
  const s = report.sourceIp;
  const lines = [];
  lines.push('## 2. Source IP seen by an echo service');
  lines.push('');
  if (!s) {
    lines.push('_Not measured in this run._');
    lines.push('');
    return lines.join('\n');
  }
  lines.push(`Echo service: \`${s.echoUrl ?? s.echoService ?? 'https://api.ipify.org'}\``);
  lines.push('');
  lines.push('| Path | Source IP address |');
  lines.push('|---|---|');
  lines.push(`| Via Nym mixnet (exit gateway) | ${s.mixnetIp ?? '_not measured_'} |`);
  lines.push(
    `| Direct (clearnet) | ${s.directIpMeasured ? `${REDACTED_DIRECT_IP} (redacted; real address kept in memory only)` : '_not measured_'} |`,
  );
  lines.push('');
  if (s.result === 'PASS') {
    lines.push(`**Result: PASS — the two addresses differ (${s.mixnetIp} ≠ ${REDACTED_DIRECT_IP}).**`);
    lines.push('');
    lines.push(
      'The mixnet request therefore did not leave from the address the clearnet requests use. The address shown for the mixnet path is the IPR exit gateway\'s address, not the app host\'s.',
    );
  } else if (s.result === 'FAIL') {
    lines.push(`**Result: FAIL — the two addresses are the same (${s.mixnetIp}).**`);
  } else {
    lines.push(`**Result: ${fmt(s.result, 'NOT MEASURED')}.**`);
  }
  if (s.simulated) lines.push('', '> (SIMULATED value — dry run.)');
  lines.push('');
  return lines.join('\n');
}

function renderPart3(report) {
  const b = report.bypassCheck;
  const lines = [];
  lines.push('## 3. Bypass check');
  lines.push('');
  if (!b || b.result === 'NOT_RUN') {
    lines.push('_Not run in this run._' + (b?.reason ? ` (${b.reason})` : ''));
    lines.push('');
    return lines.join('\n');
  }
  lines.push(`Mechanism: **\`${b.mechanism}\`** (Node.js diagnostics channel — detection only).`);
  lines.push('');
  lines.push(`Node.js ${report.environment?.node ?? '?'}: the channel publishes every TCP client socket (supported since 22.17 / 24.2).`);
  lines.push('');
  lines.push('| Host | Port | Connections | Phase | Status |');
  lines.push('|---|---:|---:|---|---|');
  const hostRows = (b.connections ?? []).filter((c) => c.phase === 'setup');
  const setupByHost = new Map();
  for (const c of hostRows) {
    const key = `${c.host}:${c.port}`;
    if (!setupByHost.has(key)) setupByHost.set(key, { host: c.host, port: c.port, connections: 0 });
    setupByHost.get(key).connections += 1;
  }
  for (const row of setupByHost.values()) {
    lines.push(`| ${escapeCell(row.host)} | ${row.port} | ${row.connections} | setup | allowed (tunnel host) |`);
  }
  for (const row of b.appHosts ?? []) {
    lines.push(
      `| ${escapeCell(row.host)} | ${row.port} | ${row.connections} | app | ${row.allowed ? 'allowed (tunnel host)' : 'BYPASS'} |`,
    );
  }
  if (!setupByHost.size && !(b.appHosts ?? []).length) {
    lines.push('| _no TCP connections recorded_ | | | | |');
  }
  lines.push('');
  if (b.result === 'PASS') {
    lines.push('**Result: PASS — no new TCP connection to a host other than the tunnel hosts opened during the app flows.**');
  } else {
    lines.push(
      `**Result: FAIL — direct connection(s) during the app phase to: ${(b.bypassHosts ?? []).join(', ') || '(check did not complete)'}**`,
    );
  }
  lines.push('');
  lines.push(`Phases: setup=${b.byPhase?.setup ?? 0}, app=${b.byPhase?.app ?? 0}, baseline=${b.byPhase?.baseline ?? 0} (baseline = the direct requests of Parts 2 and 4, made after the app flows and ignored by the check).`);
  lines.push('');
  lines.push('**Limits of this mechanism:**');
  for (const limit of b.limits ?? []) lines.push(`- ${limit}`);
  lines.push('');
  return lines.join('\n');
}

function renderPart4(report) {
  const l = report.latency;
  const lines = [];
  lines.push('## 4. Latency');
  lines.push('');
  if (!l) {
    lines.push('_Not measured in this run._');
    lines.push('');
    return lines.join('\n');
  }
  lines.push(`Tunnel setup: **${l.setupMs === null || l.setupMs === undefined ? '_not measured_' : `${l.setupMs} ms`}** (one-off per process start; a new client identity is registered on every Node.js start).`);
  lines.push('');
  lines.push(`Median of ${l.runs} runs per flow:`);
  lines.push('');
  lines.push('| Flow | Mixnet median ms | Direct median ms | Mixnet runs (ms) | Direct runs (ms) | Status |');
  lines.push('|---|---:|---:|---|---|---|');
  for (const f of l.flows ?? []) {
    const mixRuns = (f.mixnet?.runs ?? []).map((r) => r.ms ?? 'ERR').join(', ');
    const directRuns = (f.direct?.runs ?? []).map((r) => r.ms ?? 'ERR').join(', ');
    const okMix = f.mixnet?.medianMs != null && f.mixnet?.ok;
    const okDirect = f.direct?.medianMs != null && f.direct?.ok;
    let status;
    if (okMix && okDirect) status = 'OK';
    else if (okMix && !okDirect) status = 'mixnet OK / direct error';
    else if (!okMix && okDirect) status = report.mode === 'clearnet-baseline' ? 'direct only (baseline run)' : 'mixnet not measured';
    else status = 'error';
    lines.push(
      `| ${escapeCell(f.name)} | ${fmt(f.mixnet?.medianMs)} | ${fmt(f.direct?.medianMs)} | ${mixRuns || '—'} | ${directRuns || '—'} | ${status} |`,
    );
  }
  lines.push('');
  lines.push('Notes: the first mixnet request to a host after setup pays DNS + TCP + TLS through the tunnel; later requests to the same host are faster. The direct baseline requests run last (phase "baseline") so keep-alive sockets cannot mask a bypass.');
  lines.push('');
  return lines.join('\n');
}

export function renderRoutingReport(report) {
  const lines = [];
  lines.push('# Routing Report — x402 Mixnet Relay (BNB Chain agent)');
  lines.push('');
  lines.push(statusBanner(report));
  lines.push('');
  lines.push('| | |');
  lines.push('|---|---|');
  lines.push(`| Run ID | ${fmt(report.runId)} |`);
  lines.push(`| Generated at | ${fmt(report.generatedAt)} |`);
  lines.push(`| Node.js | ${fmt(report.environment?.node)} (${fmt(report.environment?.platform)}/${fmt(report.environment?.arch)}) |`);
  lines.push(`| Library | @nymproject/mix-fetch ${fmt(report.environment?.mixFetchVersion, PACKAGE.mixFetchVersion)} |`);
  lines.push(`| Bypass check supported | ${fmt(report.environment?.bypassCheckSupported)} |`);
  lines.push(`| Tunnel | ${fmt(report.tunnel?.state)}${report.tunnel?.setupMs != null ? ` (${report.tunnel.setupMs} ms)` : ''}${report.tunnel?.error ? ` — ${escapeCell(report.tunnel.error)}` : ''} |`);
  lines.push('');
  if (report.verdict) {
    lines.push('| Part | Verdict |');
    lines.push('|---|---|');
    lines.push(`| 1. Outbound flows | ${fmt(report.verdict.coverage)} |`);
    lines.push(`| 2. Source IP | ${fmt(report.verdict.sourceIp)} |`);
    lines.push(`| 3. Bypass check | ${fmt(report.verdict.bypass)} |`);
    lines.push(`| 4. Latency | ${fmt(report.verdict.latency)} |`);
    lines.push(`| **Overall** | **${fmt(report.verdict.overall)}** |`);
    lines.push('');
  }
  lines.push(renderPart1(report));
  lines.push(renderPart2(report));
  lines.push(renderPart3(report));
  lines.push(renderPart4(report));

  // End-to-end BNB Chain evidence (25%) + BNB stack (20%)
  if ((report.e2e?.flows ?? []).length) {
    lines.push('## End-to-end functionality on BNB Chain');
    lines.push('');
    lines.push('| Flow | Result | ms | Status |');
    lines.push('|---|---|---:|---|');
    for (const f of report.e2e.flows) {
      lines.push(`| ${escapeCell(f.name)} | ${escapeCell(f.summary ?? '')} | ${fmt(f.ms)} | ${f.ok ? 'OK' : 'ERROR'} |`);
    }
    lines.push('');
  }
  lines.push('## Use of the BNB stack');
  lines.push('');
  lines.push('- BNB Smart Chain mainnet RPC (chainId 56): `https://bsc-dataseed.bnbchain.org` — JSON-RPC (`eth_blockNumber`, `eth_getBalance`).');
  lines.push('- BNB Smart Chain testnet RPC (chainId 97): `https://bsc-testnet-rpc.publicnode.com` — JSON-RPC (`eth_blockNumber`).');
  lines.push('- `viem` public client with `http(url, { fetchFn: mixFetch })` — chain objects `bsc` / `bscTestnet`.');
  lines.push('- BNB Chain RPC docs: https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/ · network info: https://docs.bnbchain.org/newl1/get-started/network-info/');
  lines.push('');

  if ((report.notes ?? []).length) {
    lines.push('### Notes');
    lines.push('');
    for (const note of report.notes) lines.push(`- ${note}`);
    lines.push('');
  }

  // Appendix
  lines.push('## Appendix');
  lines.push('');
  lines.push('### Scope exclusions (Nym track)');
  lines.push('');
  lines.push('This product does not do grid trading, MEV-sensitive swaps, bulk uploads, B402 merchant-to-facilitator traffic, or onchain address privacy. The only x402 flow is an agent (consumer) calling a paid API (merchant); no facilitator traffic is routed.');
  lines.push('');
  lines.push('### Redaction');
  lines.push('');
  lines.push(`The real direct (client) IP address is never written to disk (not even hashed). In the report it is replaced with the documentation address ${REDACTED_DIRECT_IP}. Wallet addresses are not included.`);
  lines.push('');
  lines.push('### Reproduce');
  lines.push('');
  lines.push('```sh');
  lines.push('npm ci');
  lines.push('npm run check:node');
  lines.push('npm run report -- --mode=live      # full mixnet measurement');
  lines.push('npm run report -- --mode=baseline  # clearnet baseline only');
  lines.push('npm run report -- --mode=dry       # pipeline self-test (simulated, no network)');
  lines.push('```');
  lines.push('');
  lines.push('### Destinations');
  lines.push('');
  lines.push(`- BNB Smart Chain mainnet RPC (chainId ${BNB.mainnet.chainId}): ${BNB.mainnet.rpcUrl}`);
  lines.push(`- BNB Smart Chain testnet RPC (chainId ${BNB.testnet.chainId}): ${BNB.testnet.rpcUrl}`);
  lines.push(`- x402 API: ${X402.baseUrl} (${X402.catalogPath}, ${X402.paidCall.path})`);
  lines.push('');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Report-level verdicts
// ---------------------------------------------------------------------------

export function computeVerdict(report) {
  const sourceIp = report.sourceIp?.result ?? 'NOT_MEASURED';
  const bypass = report.bypassCheck?.result ?? 'NOT_RUN';
  const flows = report.latency?.flows ?? [];
  let latencyOk;
  if (report.mode === 'dry-run-simulated') latencyOk = 'SIMULATED';
  else if (flows.length >= 3 && flows.every((f) => f.mixnet?.medianMs != null && f.direct?.medianMs != null)) {
    latencyOk = `MEASURED (${flows.length} flows, median of ${report.latency?.runs ?? '?'})`;
  } else if (report.mode === 'clearnet-baseline') latencyOk = 'BASELINE ONLY (direct)';
  else latencyOk = 'INCOMPLETE';
  const coverage = (report.outboundFlows ?? []).length > 0 ? 'LISTED' : 'MISSING';

  let overall;
  if (report.mode === 'dry-run-simulated') overall = 'DRY_RUN (SIMULATED)';
  else if (report.mode === 'clearnet-baseline') overall = 'BASELINE ONLY';
  else if (report.tunnel?.state !== 'ready') overall = `BLOCKED (tunnel ${report.tunnel?.state ?? 'not-run'})`;
  else if (sourceIp === 'PASS' && bypass === 'PASS' && latencyOk.startsWith('MEASURED')) overall = 'PASS';
  else overall = 'INCOMPLETE';

  return { coverage, sourceIp, bypass, latency: latencyOk, overall };
}
