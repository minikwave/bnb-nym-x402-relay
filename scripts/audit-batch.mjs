// Verify the saved final batch and independently look up its BSC heights.
// No SDK, credentials, wallet, subscriptions or state-changing RPC calls.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const batch = 'smoke-2026-12-27T07-50-04-068Z';
const rpc = 'https://bsc-testnet.bnbchain.org';
const load = path => JSON.parse(readFileSync(new URL('../report/' + path, import.meta.url)));
const followUp = 'smoke-2026-12-30T15-47-03-538Z';
export const samples = () => [...[1, 2, 3].map(n => load(batch + '/run-' + n + '.json')),
  load(followUp + '/run-1.json')];
export const snapshot = () => load('bsc-headers.json');
const integer = x => Number.isSafeInteger(x) && x > 0;

export function inspect(sample) {
  const { sockets, tunnel, source, opened, direct, mix } = sample;
  assert.equal(tunnel.state, 'ready');
  assert.ok(integer(tunnel.readyMs));
  assert.ok(opened.some(s => {
    const u = new URL(s.origin);
    return u.protocol === 'wss:' && u.port === '9001' && integer(s.ms) &&
      s.ms <= tunnel.readyMs && sockets.connections.some(c =>
        c.phase === 'setup' && c.host === u.hostname && c.port === 9001);
  }), 'No matching WSS setup event');
  assert.equal(sockets.ranToCompletion, true);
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
    assert.equal(side.x402.status, 402);
    assert.equal(side.x402.paymentSent, false);
    const h = side.x402.paymentRequired;
    assert.ok(h.present === true && h.valid === true && integer(h.bytes));
    assert.match(h.sha256, /^[a-f0-9]{64}$/);
    assert.deepEqual([h.version, h.scheme, h.network, h.amount], [2, 'exact', 'eip155:8453', '2000']);
  }
  assert.deepEqual(mix.x402.paymentRequired, direct.x402.paymentRequired, 'Different x402 headers');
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = samples();
  const mode = process.argv[2] || '--offline';
  assert.ok(['--offline','--live','--snapshot'].includes(mode));
  const proof = mode === '--offline' ? snapshot() : await lookup(runs.flatMap(inspect));
  const rows = verify(runs, proof);
  if (mode === '--live') assert.deepEqual(proof.blocks, snapshot().blocks);
  console.log(JSON.stringify(mode === '--snapshot' ? proof : rows, null, 2));
}
