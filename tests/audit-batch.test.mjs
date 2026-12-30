import test from 'node:test';
import assert from 'node:assert/strict';
import { samples, snapshot, verify } from '../scripts/audit-batch.mjs';

test('three recorded F trials plus a separate follow-up match all eight BSC heights', () => {
  const rows = verify(samples(), snapshot());
  assert.deepEqual(rows.map(r => r.mixHeight), [150881549, 150881805, 150881943, 151519800]);
});
for (const [label, corrupt] of [
  ['a missing WSS handshake', r => { r.opened = []; }],
  ['an extra socket in the application phase', r => { r.sockets.connections.push({phase:'app'}); }],
  ['a mismatched price challenge', r => { r.mix.x402.paymentRequired.sha256 = 'f'.repeat(64); }],
  ['a payment attempt', r => { r.direct.x402.paymentSent = true; }],
  ['a wrong chain ID', r => { r.mix.chain.id = 56; }],
  ['a mismatched block', (_, p) => { p.blocks[6].height++; }],
  ['a block from outside the sample window', (_, p) => { p.blocks[6].utc = p.blocks[0].utc; }],
  ['an unchanged source', r => { r.source.differ = false; }]
]) {
  test('reject ' + label + ' even when the recorded pass flag is true', () => {
    const runs = samples();
    const proof = snapshot();
    corrupt(runs[3], proof);
    assert.throws(() => verify(runs, proof), assert.AssertionError);
  });
}
