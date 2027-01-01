#!/usr/bin/env node
// Run the same small, fixed set of free requests over the Nym SDK, then directly.
// Each child starts with an empty in-memory client and independent TCP pool.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { isIP } from 'node:net';
import { BypassCheck, nodeSupportsBypassCheck } from '../src/bypass-check.mjs';
import { BNB, X402, ECHO_SERVICES, REDACTED_DIRECT_IP } from '../src/config.mjs';
import { createRelay } from '../src/relay.mjs';
import { createBnbPublicClient } from '../src/viem-adapter.mjs';
import { parseEchoIp } from '../src/flows.mjs';
import { assessSmoke } from '../src/smoke-verdict.mjs';
import { median } from '../src/report.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (process.argv.slice(2).every(arg => arg === '--single')) {
  process.argv.push('--official-rpc', '--parallel', '--patient', '--fixed-entry', '--fixed-exit');
}
if (process.argv[2] !== '--child') {
  const supported = new Set(['--official-rpc','--parallel','--patient','--fixed-entry','--fixed-exit','--single','--auto']);
  if (process.argv.includes('--auto') && (process.argv.includes('--fixed-entry') || process.argv.includes('--fixed-exit'))) {
    throw Error('Choose automatic or preferred nodes, not both.');
  }
  for (const arg of process.argv.slice(2)) {
    if (!supported.has(arg)) throw Error('Unknown option. See README.md before running a live comparison.');
  }
}
const officialRpc = process.argv.includes('--official-rpc');
const parallel = process.argv.includes('--parallel');
const patient = process.argv.includes('--patient');
if (officialRpc) BNB.testnet.rpcUrl = 'https://bsc-testnet-dataseed.bnbchain.org';
const write = (path, obj) => writeFileSync(path, JSON.stringify(obj, null, 2) + '\n');
const elapsed = start => Math.round(performance.now() - start);
const endpoints = { echo: ECHO_SERVICES[0].url, x402: X402.baseUrl + X402.paidCall.path, bsc97: BNB.testnet.rpcUrl, catalog: X402.baseUrl + X402.catalogPath };
const version = pkg => JSON.parse(readFileSync(join(root,'node_modules','@nymproject',pkg,'package.json'))).version;
const env = { node: process.versions.node, os: process.platform, mixFetch: version('mix-fetch'), mixTunnel: version('mix-tunnel') };
if (!nodeSupportsBypassCheck()) throw Error('Use Node 22.17+ or 24.2+ with full net.client.socket support');
const limits = { setupMs: 90000, mixMs: patient ? 95000 : 60000, directMs: 12000, dnsTimeoutMs: patient ? 20000 : 12000 };
const fixedEntry = process.argv.includes('--fixed-entry');
const preferredGateway = fixedEntry ? 'DfNMqQRy6pPkU8Z5rBsxRwzDUzAMXHPFwMhjF16ScZqn' : undefined;
// Public Nym topology on 2026-12-27. Node 3320 matched the echo result of
// discovery A2. Pinning trades availability for repeatability.
const pinned = process.argv.includes('--fixed-exit');
const preferredIpr = pinned
  ? 'EuyEd7973RpzDJLrsCSvzHe3gGmdAwVc1t5mSWCGWfXN.EGLuiZ4HPiCRdFh5XVsf1uSMHnjEKJqBcQ6c8zeKy3Fm@FZAYbR7fR2RPR8gD2qVvic8ZXwgjbA6fHBaQn4FCHvLt'
  : undefined;

function category(error) {
  const text = String(error?.message ?? error);
  if (/dns|resolv/i.test(text)) return 'DNS';
  if (/tls|certificate/i.test(text)) return 'TLS';
  if (/timeout|timed out|aborted/i.test(text)) return 'TIMEOUT';
  return 'TRANSPORT';
}

async function measure(fetchFn, timeoutMs, emit) {
  const relay = createRelay({ fetchFn, timeoutMs });
  let ip = null;
  async function echo() {
    let error;
    const start = performance.now();
    let status = null;
    try {
      const res = await fetchFn(endpoints.echo, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
      status = res.status;
      const addr = parseEchoIp('json', await res.text());
      if (status === 200 && isIP(addr)) ip = addr;
    } catch (e) { error = category(e); }
    emit('echo', { ok: !!ip, status, ms: elapsed(start), error });
  }
  async function merchant() {
    const offer = await relay.x402Call({ path: X402.paidCall.path, body: X402.paidCall.body });
    emit('x402', { status: offer.status, ok: offer.ok && !!offer.paymentRequired?.valid, ms: offer.ms,
      paymentRequired: offer.paymentRequired ?? null, paymentSent: false, error: offer.ok ? undefined : category(offer.error) });
  }
  async function bsc() {
    const chain = await relay.bnbRpc({ network: 'testnet', method: 'eth_chainId' });
    const chainOK = chain.ok && chain.status === 200 && Number(chain.result) === 97;
    emit('chain', { status: chain.status, ms: chain.ms, ok: chainOK, id: chainOK ? 97 : null,
      error: chainOK ? undefined : category(chain.error) });
    const t = performance.now();
    let block = null;
    if (chainOK) {
      try {
        const viem = createBnbPublicClient({ network: 'testnet', fetchFn, timeout: timeoutMs, retryCount: 0 });
        block = (await viem.getBlockNumber()).toString();
      } catch { /* no URLs or remote error text in report */ }
    }
    emit('block', { ok: !!block && BigInt(block) > 0n, number: block, ms: chainOK ? elapsed(t) : null });
  }
  async function getCatalog() {
    const catalog = await relay.x402Catalog();
    const tools = Array.isArray(catalog.json?.tools) ? catalog.json.tools.length : null;
    emit('catalog', { ok: catalog.ok && catalog.status === 200 && tools > 0, ms: catalog.ms,
      status: catalog.status, tools, error: catalog.ok ? undefined : category(catalog.error) });
  }
  if (parallel) await Promise.all([echo(), merchant(), bsc(), getCatalog()]);
  else {
    await echo();
    await merchant();
    await bsc();
    await getCatalog();
  }
  return ip;
}

async function once(path) {
  const opened = [];
  // Observe the browser-compatible WebSocket 'open' event. Keep only origin and elapsed time.
  globalThis.WebSocket = class extends globalThis.WebSocket {
    constructor(...args) {
      super(...args);
      this.addEventListener('open', () => opened.push({ origin: new URL(this.url).origin, ms: elapsed(start) }), { once: true });
    }
  };
  const { setupMixTunnel, mixFetch, disconnectMixTunnel, getTunnelState } = await import('@nymproject/mix-fetch');
  const record = { startedUTC: new Date().toISOString(), env, endpoints, limits, tunnel: { state: 'starting' },
    opened, parallel, preferredEntry: fixedEntry ? 2031 : 'automatic',
    preferredExit: pinned ? 3320 : 'automatic', mix: {}, direct: {}, source: null, sockets: null, pass: false };
  const check = new BypassCheck().start('setup');
  const start = performance.now();
  const save = () => { record.sockets = check.summary(); write(path, record); };
  const emit = side => (key, result) => { record[side][key] = result; save(); };
  save();
  let phase = 'setup';
  try {
    await Promise.race([setupMixTunnel({ forceTls: true, preferredIpr, preferredGateway, connectTimeoutMs: limits.setupMs, dnsTimeoutMs: limits.dnsTimeoutMs }),
      new Promise((_, reject) => setTimeout(() => reject(Error('setup timeout')), limits.setupMs))]);
    record.tunnel = { state: 'ready', readyMs: elapsed(start) };
    phase = 'app';
    check.setPhase('app');
    save();
    const mixed = await measure(mixFetch, limits.mixMs, emit('mix'));
    const state = await getTunnelState();
    record.afterApp = { state: state.state, reason: state.reason?.kind, task: state.reason?.task };
    phase = 'baseline';
    check.setPhase('baseline');
    const direct = await measure(fetch, limits.directMs, emit('direct'));
    const differ = direct && mixed ? direct !== mixed : null;
    record.source = { service: endpoints.echo, differ, directRedacted: direct ? REDACTED_DIRECT_IP : null,
      mixRedacted: mixed ? (differ === true ? '198.51.100.24' : '[redacted]') : null };
  } catch (e) {
    record.failure = phase;
    const msg = String(e.message ?? e);
    if (phase === 'setup') record.tunnel = { state: 'failed', elapsedMs: elapsed(start),
      cause: /gateway/i.test(msg) ? 'gateway' : /timeout/i.test(msg) ? 'timeout' : /topology/i.test(msg) ? 'topology' : 'setup_error' };
  } finally {
    check.stop();
    record.sockets = check.summary();
    Object.assign(record, assessSmoke(record));
    record.finishedUTC = new Date().toISOString();
    save();
    try { await disconnectMixTunnel(); } catch { /* process exit clears WASM timers */ }
    process.exit(record.pass ? 0 : 1);
  }
}

if (process.argv[2] === '--child') {
  if (!process.argv[3]?.startsWith(join(root,'report','smoke-')) ||
    !/^smoke-[0-9TZ-]+[\\/]run-[1-3]\.json$/.test(process.argv[3].slice(join(root,'report').length + 1)) ||
    existsSync(process.argv[3])) throw Error('Invalid run output path');
  await once(process.argv[3]);
} else {
  const folder = join(root, 'report', 'smoke-' + new Date().toISOString().replace(/[:.]/g,'-'));
  mkdirSync(folder, { recursive: true });
  const results = [];
  const log = [];
  const count = process.argv.includes('--single') ? 1 : 3;
  for (let i = 1; i <= count; i++) {
    const file = join(folder, 'run-' + i + '.json');
    console.log('Starting fresh tunnel', i, 'of', count);
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child', file,
      ...(pinned ? ['--fixed-exit'] : []), ...(officialRpc ? ['--official-rpc'] : []),
      ...(parallel ? ['--parallel'] : []), ...(patient ? ['--patient'] : []),
      ...(fixedEntry ? ['--fixed-entry'] : [])],
      { stdio: 'ignore', timeout: patient ? 650000 : 480000 });
    let record = {};
    if (existsSync(file)) {
      try { record = JSON.parse(readFileSync(file)); }
      catch { record = { failure: 'incomplete_json' }; }
    }
    if (!record.finishedUTC || child.status !== (record.pass ? 0 : 1)) {
      record.pass = false;
      record.failure = child.error?.code ?? record.failure ?? 'child_failed';
      write(file,record);
    }
    results.push(record);
    const line = [i, record.startedUTC, 'ready_ms=' + (record.tunnel?.readyMs ?? '-'),
      'wss9001=' + !!record.wss9001, 'GET=' + (record.mix?.echo?.status ?? '-'), 'get_ms=' + (record.mix?.echo?.ms ?? '-'),
      'POST=' + (record.mix?.x402?.status ?? '-'), 'header=' + !!record.mix?.x402?.paymentRequired?.valid,
      'paired=' + (record.matchingChallenge === true),
      'failed=' + (record.failed?.join(',') || record.failure || '-'),
      'BSC97=' + (record.mix?.block?.number ?? '-'), record.pass ? 'PASS' : 'INCOMPLETE'].join(' ');
    log.push(line);
    console.log(line);
    writeFileSync(join(folder, 'live.log'), log.join('\n') + '\n');
  }
  const medians = {};
  for (const side of ['mix','direct']) {
    medians[side] = {};
    for (const key of ['echo','x402','chain','block','catalog']) {
      const values = results.map(record => record[side]?.[key]).filter(r => r?.ok).map(r => r.ms);
      medians[side][key] = { n: values.length, ms: median(values) };
    }
  }
  const passes = results.filter(r => r.pass).length;
  write(join(folder,'summary.json'), { attempts: results.length, passes, medians, readyMedianMs: median(results.map(r => r.tunnel?.readyMs)) });
  console.log(folder);
  process.exitCode = passes === results.length ? 0 : 1;
}
