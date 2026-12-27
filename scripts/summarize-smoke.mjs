#!/usr/bin/env node
// Recompute a publishable report from finished smoke folders, with paired timings only.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { median } from '../src/report.mjs';

const root = fileURLToPath(new URL('../report', import.meta.url));
const batches = readdirSync(root).filter(x => /^smoke-\d/.test(x)).sort();
const records = [];
const flows = { echo: 'GET ipify', x402: 'POST json-repair', chain: 'eth_chainId', block: 'viem getBlockNumber', catalog: 'GET catalog' };
const commands = [];
for (const [index, folder] of batches.entries()) {
  const tag = String.fromCharCode(65 + index);
  const runs = readdirSync(join(root,folder)).filter(x => /^run-\d+.json$/.test(x)).sort();
  let first;
  for (const file of runs) {
    const r = JSON.parse(readFileSync(join(root, folder, file)));
    if (!r.finishedUTC && !r.failure) throw Error('Still running: ' + folder + '/' + file);
    first ??= r;
    const paired = r.mix?.echo?.ok && r.mix?.x402?.ok && r.wss9001 && r.source?.differ && r.sockets?.result === 'PASS';
    records.push({ tag: tag + file.match(/\d+/)[0], link: folder + '/' + file, r, paired });
  }
  if (!first) continue;
  const official = first.endpoints.bsc97.includes('bnbchain.org');
  const pinned = first.preferredExit === 3320;
  const profile = !first.opened ? 'Initial SDK defaults. The setup observer recorded port 9001. No explicit WebSocket open event was collected.'
    : 'TLS required. Open events recorded. DNS timeout ' + first.limits.dnsTimeoutMs / 1000 +
      ' s. ' + (first.parallel ? 'Concurrent.' : 'Sequential.') + (first.preferredEntry === 2031 ? ' Preferred entry 2031.' : '');
  commands.push('| [' + tag + '](' + folder + '/live.log) | ' + (pinned ? 'Preferred IPR 3320' : 'Automatic') +
    ' | ' + (official ? 'BNB Chain' : 'PublicNode') + ' | ' + profile + ' |');
}
if (!records.length) throw Error('No smoke results');
const n = records.length;
const paired = records.filter(x => x.paired);
const ready = records.filter(x => x.r.tunnel?.state === 'ready');
const complete = records.filter(x => x.r.pass);
const measured = (v) => v === null || v === undefined ? '—' : v;
const ms = v => v?.ok ? v.ms : v?.error ?? (v?.status ? 'HTTP ' + v.status : '—');
const out = [
  '# Routing report · x402 Mixnet Relay',
  '',
  'The Node SDK reached ready in **' + ready.length + '/' + n + '** attempts. **' + paired.length + '/' + n +
  '** combined a validated GET 200 and x402 challenge through port 9001 with a changed echo address and a clean application socket check. **' + complete.length + '/' + n +
  '** also passed every direct and mixnet check, including BSC testnet and catalog.',
  '',
  '## 1. Outbound flows',
  '',
  '| Route | Destination | Purpose |',
  '|---|---|---|',
  '| Direct during setup | validator.nymtech.net over HTTPS | Network topology and exit selection. |',
  '| Direct during setup | Selected gateway on WSS 9001 | Tunnel transport. Per-run hostnames appear in the socket records. |',
  '| Mixnet | api.ipify.org | GET the JSON echo and validate its source address in memory. |',
  '| Mixnet | dofarmin-x402-production.up.railway.app | Unsigned POST /v1/json-repair and GET /catalog. |',
  '| Mixnet | bsc-testnet-rpc.publicnode.com or bsc-testnet-dataseed.bnbchain.org | Read eth_chainId and, only on chain 97, the latest block through viem. |',
  '| Direct after the application phase | Same echo, merchant and testnet RPC as the measured run | Comparison controls only. No direct response can complete a failed mixnet call. |',
  '',
  'The SDK talks to the exit through the entry. The merchant advertised a Base payment option. We sent no signature or payment. Separate reads of the public [Nym topology](https://validator.nymtech.net/api/v1/nym-nodes/described) matched the A2 echo address to exit node 3320 and the A2 entry hostname to node 2031. These lookups were outside the timed trials.',
  '',
  '| Batch log | Exit | Testnet RPC | Instrumentation |',
  '|---|---|---|---|', ...commands,
  '',
  '## 2. Source IP and per-run evidence',
  '',
  'Each row links to its JSON. The echo service was identical for both paths. Addresses are compared in memory. The published examples 203.0.113.7 and 198.51.100.24 are documentation addresses. A dash indicates a missing or unsuccessful result. The GET and POST columns below are mixnet measurements only.',
  '',
  '| Run | Ready ms | GET 200 ms | HTTP 402 + valid header ms | IP changed | BSC 97 block | All checks |',
  '|---|---:|---:|---:|---|---:|---|',
];
for (const { tag, link, r } of records) {
  out.push('| [' + tag + '](' + link + ') | ' + [measured(r.tunnel?.readyMs), ms(r.mix?.echo), ms(r.mix?.x402),
    r.source?.differ === true ? 'Yes' : r.source?.differ === false ? 'No' : '—', measured(r.mix?.block?.number), r.pass ? 'PASS' : 'Incomplete'].join(' | ') + ' |');
}
out.push('', '## 3. Direct connection check', '',
  'The runner subscribes to net.client.socket before setup. It detects new TCP connections made on the calling thread. Setup hosts are allowed. Direct comparisons run last, in a separate phase. Reused sockets, UDP, OS DNS, other threads and requests to already permitted hosts can escape this check. The check detects a new connection after the attempt has started.',
  '', 'A [negative control](negative-control.txt) injected a real direct GET into the application phase. The detector flagged api.ipify.org as expected. Its two simulated setup hosts are test inputs.',
  '', '| Run | Setup attempts | App attempts | Baseline attempts | Detected extra hosts | WSS open events |',
  '|---|---:|---:|---:|---|---:|');
for (const { tag, r } of records) {
  const s = r.sockets;
  out.push('| ' + tag + ' | ' + [measured(s?.byPhase.setup), r.tunnel?.state === 'ready' ? measured(s?.byPhase.app) : '—',
    measured(s?.byPhase.baseline), r.tunnel?.state === 'ready' ? s?.bypassHosts.join(', ') || 'None' : 'No app phase', measured(r.opened?.length)].join(' | ') + ' |');
}
out.push('', '## 4. Latency', '',
  'Median setup across ready tunnels was **' + measured(median(ready.map(x => x.r.tunnel.readyMs))) + ' ms**. The comparison below includes a pair only if both paths succeeded for that exact flow in the same process. Each tunnel was cold. A first call can include DNS, TCP and TLS. In sequential mode the catalog follows the merchant challenge. In concurrent mode both start together. Separate batches could overlap. These samples cannot establish a service-level guarantee.',
  '', '| Flow | Successful pairs | Mixnet median ms | Direct median ms | Included trials |',
  '|---|---:|---:|---:|---|');
for (const [key, name] of Object.entries(flows)) {
  const matches = records.filter(({r}) => r.mix?.[key]?.ok && r.direct?.[key]?.ok);
  out.push('| ' + name + ' | ' + [matches.length, measured(median(matches.map(x => x.r.mix[key].ms))),
    measured(median(matches.map(x => x.r.direct[key].ms))), matches.map(x => x.tag).join(', ') || '—'].join(' | ') + ' |');
}
out.push('', '## x402 evidence', '',
  'The request contained only the fixed JSON-repair example. HTTP 402 is the expected challenge. The checker requires a base64 JSON PAYMENT-REQUIRED header, version 2 and the expected shape of the first EVM exact offer. Its SHA-256 fingerprint covers the received header string. No signed payment, response cookie or raw client IP is retained.', '',
  '| Run | Header bytes | Network | Atomic amount | Same fingerprint as direct |',
  '|---|---:|---|---:|---|');
for (const { tag, r } of records.filter(x => x.r.mix?.x402?.ok)) {
  const h = r.mix.x402.paymentRequired;
  out.push('| ' + tag + ' | ' + [h.bytes, h.network, h.amount, h.sha256 === r.direct?.x402?.paymentRequired?.sha256 ? 'Yes' : 'No match'].join(' | ') + ' |');
}
out.push('', '[Reproduction instructions](../README.md) · [Nym reporting guide](https://nym.com/docs/developers/routing-report)');
console.log(out.join('\n'));
