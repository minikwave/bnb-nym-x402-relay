// Check all published x402 attempts and independently look up final BSC heights.
// No SDK, credentials, wallet, subscriptions or state-changing RPC calls.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { X402 } from '../src/config.mjs';

export const batch = 'smoke-2026-12-27T07-50-04-068Z';
const rpc = 'https://bsc-testnet.bnbchain.org';
const load = path => JSON.parse(readFileSync(new URL('../report/' + path, import.meta.url)));
const followUp = 'smoke-2026-12-30T15-47-03-538Z';
export const samples = () => [...[1, 2, 3].map(n => load(batch + '/run-' + n + '.json')),
  load(followUp + '/run-1.json')];
export const snapshot = () => load('bsc-headers.json');
const integer = x => Number.isSafeInteger(x) && x > 0;

// This is a consistency check of the pinned public captures. The raw header is
// intentionally absent, so its digest cannot be regenerated from these files.
const offer = Object.freeze({
  present: true, valid: true, bytes: 1908,
  sha256: 'dcf7cf0933c8bd2dfd3d3b8eff3d358e48c47bc769ee979069053e542482f2dc',
  version: 2, scheme: 'exact', network: 'eip155:8453', amount: '2000',
  asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
});
const groups = [
  'smoke-2026-12-27T07-37-05-643Z', 'smoke-2026-12-27T07-41-00-474Z',
  'smoke-2026-12-27T07-42-41-044Z', 'smoke-2026-12-27T07-44-03-720Z',
  'smoke-2026-12-27T07-47-22-822Z', batch
];

export function recordings(read = load) {
  const trial = (id, file) => ({ id, file, raw: read(file) });
  const original = groups.flatMap((folder, i) => [1, 2, 3].map(n =>
    trial(String.fromCharCode(65 + i) + n, folder + '/run-' + n + '.json')));
  return {original, repeat: trial('Follow-up', followUp + '/run-1.json')};
}

function challengeKind({ endpoints, tunnel, sockets, mix, direct, failure, pass }) {
  assert.equal(endpoints.x402, X402.baseUrl + X402.paidCall.path);
  assert.equal(endpoints.catalog, X402.baseUrl + X402.catalogPath);
  assert.equal(sockets.started, true);
  assert.equal(sockets.ranToCompletion, true);
  const counts = { setup: 0, app: 0, baseline: 0 };
  for (const c of sockets.connections) {
    assert.ok(Object.hasOwn(counts, c.phase));
    counts[c.phase]++;
  }
  assert.deepEqual(counts, sockets.byPhase);
  assert.equal(counts.app, 0);
  if (tunnel.state === 'failed') {
    assert.equal(failure, 'setup');
    assert.equal(counts.baseline, 0);
    assert.deepEqual([mix, direct, pass], [{}, {}, false]);
    return 'setupFailed';
  }
  assert.equal(tunnel.state, 'ready');
  assert.ok(sockets.connections.some(c => c.phase === 'baseline' && c.port === 443 &&
    c.host === new URL(X402.baseUrl).hostname), 'Missing merchant baseline socket');
  for (const [index, response] of [direct.x402, mix.x402].entries()) {
    assert.ok(response && integer(response.ms));
    assert.ok(Object.keys(response).every(key =>
      ['status','ok','ms','paymentRequired','paymentSent','error'].includes(key)),
      'Unexpected field in redacted x402 report');
    assert.ok(response.error === undefined || response.error === 'TIMEOUT');
    assert.equal(response.paymentSent, false);
    if (index === 1 && response.status === 0) {
      assert.equal(response.ok, false);
      assert.equal(response.paymentRequired, null);
      assert.equal(pass, false);
      return 'directOnly';
    }
    assert.equal(response.error, undefined);
    assert.equal(response.status, 402);
    assert.equal(response.ok, true);
    assert.deepEqual(response.paymentRequired, offer, 'Unexpected public offer or digest');
  }
  return 'paired';
}

export function auditChallenges({ original, repeat } = recordings()) {
  assert.equal(original.length, 18);
  const result = { paired: [], directOnly: [], setupFailed: [] };
  const starts = new Set();
  let end = 0;
  for (const [i, {id, raw}] of [...original, repeat].entries()) {
    // Different configurations overlapped. Within one batch, cold starts were sequential.
    const start = Date.parse(raw.startedUTC);
    assert.ok(!starts.has(start) && (i % 3 === 0 || start >= end), 'Duplicate or reordered trial');
    starts.add(start);
    end = Date.parse(raw.finishedUTC);
    assert.ok(end > start);
    assert.equal(raw.startedUTC.slice(0,10), i === 18 ? '2026-12-30' : '2026-12-27');
    assert.equal(raw.endpoints.bsc97, i < 9 ? 'https://bsc-testnet-rpc.publicnode.com'
      : 'https://bsc-testnet-dataseed.bnbchain.org');
    const kind = challengeKind(raw);
    if (i < 18) result[kind].push(id);
    else assert.equal(kind, 'paired');
  }
  assert.deepEqual(result.paired, ['A2', 'B2', 'F1', 'F2', 'F3']);
  assert.deepEqual(result.setupFailed, ['B1', 'D2']);
  return { original: result, followUp: 'paired', recordedOffer: offer, rawHeaderRetained: false };
}

export function inspect(sample) {
  assert.equal(challengeKind(sample), 'paired');
  assert.equal(sample.endpoints.bsc97, 'https://bsc-testnet-dataseed.bnbchain.org');
  const { sockets, tunnel, source, opened, direct, mix } = sample;
  assert.equal(tunnel.state, 'ready');
  assert.ok(integer(tunnel.readyMs));
  assert.ok(opened.some(s => {
    const u = new URL(s.origin);
    return u.protocol === 'wss:' && u.port === '9001' && integer(s.ms) &&
      s.ms <= tunnel.readyMs && sockets.connections.some(c =>
        c.phase === 'setup' && c.host === u.hostname && c.port === 9001);
  }), 'No matching WSS setup event');
  assert.equal(sockets.byPhase.app, 0);
  assert.deepEqual(sockets.bypassHosts, []);
  assert.deepEqual(sockets.appHosts, []);
  assert.ok(!sockets.connections.some(c => c.phase === 'app'), 'Unexpected application socket');
  const controls = sockets.connections.filter(c => c.phase === 'baseline').map(c => c.host);
  for (const url of Object.values(sample.endpoints)) assert.ok(controls.includes(new URL(url).hostname));
  assert.equal(source.differ, true, 'Recorded IP comparison failed');
  for (const side of [direct, mix]) {
    for (const field of ['echo','chain','block','catalog','x402']) {
      assert.equal(side[field].ok, true);
      assert.ok(integer(side[field].ms));
    }
    assert.equal(side.echo.status, 200);
    assert.equal(side.chain.status, 200);
    assert.equal(side.chain.id, 97);
    assert.match(side.block.number, /^[1-9]\d*$/);
    assert.equal(side.catalog.status, 200);
    assert.ok(integer(side.catalog.tools));
  }
  return [Number(mix.block.number), Number(direct.block.number)];
}

export function verify(runs, proof) {
  assert.equal(runs.length, 4);
  assert.equal(proof.batch, batch);
  assert.equal(proof.followUp, followUp);
  assert.equal(proof.rpc, rpc);
  assert.equal(proof.chainId, 97);
  assert.equal(proof.blocks.length, 8);
  assert.equal(new Set(proof.blocks.map(b => b.hash)).size, 8);
  const rows = runs.map((sample, i) => {
    const heights = inspect(sample);
    const blocks = proof.blocks.slice(i*2, i*2+2);
    assert.deepEqual(blocks.map(b => b.height), heights);
    for (const b of blocks) {
      assert.match(b.hash, /^0x[a-f0-9]{64}$/i);
      assert.equal(b.explorer, 'https://testnet.bscscan.com/block/' + b.height);
      const t = Date.parse(b.utc);
      assert.ok(t >= Date.parse(sample.startedUTC) - 5000 &&
        t <= Date.parse(sample.finishedUTC) + 5000, 'Block time outside sample window');
    }
    return { trial: i === 3 ? 'Follow-up' : 'F' + (i+1), mixHeight: heights[0], directHeight: heights[1],
      readyMs: sample.tunnel.readyMs, echoMs: sample.mix.echo.ms, challengeMs: sample.mix.x402.ms,
      headerSha256: sample.mix.x402.paymentRequired.sha256 };
  });
  assert.equal(new Set(rows.flatMap(x => [x.mixHeight, x.directHeight])).size, 8);
  return rows;
}

export async function lookup(heights) {
  const calls = [['eth_chainId', []], ...heights.map(n =>
    ['eth_getBlockByNumber', ['0x' + n.toString(16), false]])];
  const r = await fetch(rpc, {method:'POST', redirect:'error', signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(calls.map(([method,params],id) => ({jsonrpc:'2.0',id,method,params})))});
  assert.ok(r.ok, 'BSC HTTP ' + r.status);
  const replies = await r.json();
  assert.equal(replies.length, calls.length);
  const [chain, ...blocks] = calls.map((_,id) => {
    const row = replies.find(x => x.id === id && x.jsonrpc === '2.0');
    assert.ok(row?.result && !row.error, 'Missing BSC response ' + id);
    return row.result;
  });
  return {batch, followUp, rpc, chainId: Number(chain), observedUTC: new Date().toISOString(),
    blocks: blocks.map(b => ({ height: Number(b.number), hash: b.hash,
      utc: new Date(Number(b.timestamp)*1000).toISOString(),
      explorer: 'https://testnet.bscscan.com/block/' + Number(b.number) }))};
}

async function main() {
  const mode = process.argv[2] || '--offline';
  if (mode === '--challenges') {
    console.log(JSON.stringify(auditChallenges(), null, 2));
    return;
  }
  const runs = samples();
  assert.ok(['--offline','--live','--snapshot'].includes(mode));
  const proof = mode === '--offline' ? snapshot() : await lookup(runs.flatMap(inspect));
  const rows = verify(runs, proof);
  if (mode === '--live') assert.deepEqual(proof.blocks, snapshot().blocks);
  console.log(JSON.stringify(mode === '--snapshot' ? proof : rows, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
