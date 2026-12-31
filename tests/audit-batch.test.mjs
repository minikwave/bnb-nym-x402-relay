import test from 'node:test';
import assert from 'node:assert/strict';
import { samples, snapshot, verify, recordings, auditChallenges } from '../scripts/audit-batch.mjs';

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
  ['a misleading explorer link', (_, p) => { p.blocks[6].explorer = p.blocks[0].explorer; }],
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

test('the complete x402 audit separates paired, direct-only and unattempted calls', () => {
  const { original, followUp, rawHeaderRetained, recordedOffer } = auditChallenges();
  assert.deepEqual(original.paired, ['A2', 'B2', 'F1', 'F2', 'F3']);
  assert.equal(original.directOnly.length, 11);
  assert.deepEqual(original.setupFailed, ['B1', 'D2']);
  assert.equal(followUp, 'paired');
  assert.equal(rawHeaderRetained, false);
  assert.equal(recordedOffer.network, 'eip155:8453');
  assert.equal(recordedOffer.bytes, 1908);
});

for (const [label, edit] of [
  ['two matching but substituted header digests', a => {
    for (const side of [a.mix, a.direct]) side.x402.paymentRequired.sha256 = '0'.repeat(64);
  }],
  ['two matching offers using a different asset', a => {
    for (const side of [a.mix, a.direct]) side.x402.paymentRequired.asset = '0x' + '0'.repeat(40);
  }],
  ['a BSC label on a Base price', a => { a.mix.x402.paymentRequired.network = 'eip155:97'; }],
  ['a report containing a raw challenge', a => { a.direct.x402.challengeHeader = 'fixture'; }],
  ['a different merchant path on the same host', a => { a.endpoints.x402 = a.endpoints.catalog; }],
  ['a different merchant baseline port', a => {
    for (const c of a.sockets.connections) if (c.phase === 'baseline') c.port = 80;
  }],
  ['an inconsistent socket count', a => { a.sockets.byPhase.setup++; }],
]) {
  test('the original partial trial A2 rejects ' + label, () => {
    const cohort = recordings();
    edit(cohort.original[1].raw);
    assert.throws(() => auditChallenges(cohort), assert.AssertionError);
  });
}

test('a direct challenge alone cannot turn a failed Nym response into a pair', () => {
  const cohort = recordings();
  const { direct, mix } = cohort.original[0].raw;
  mix.x402 = structuredClone(direct.x402);
  assert.throws(() => auditChallenges(cohort), assert.AssertionError);
});

test('a failed setup cannot be used to hide a payment attempt', () => {
  const cohort = recordings();
  cohort.original[3].raw.direct.x402 = {paymentSent:true};
  assert.throws(() => auditChallenges(cohort), assert.AssertionError);
});

test('a trial cannot be counted twice under different filenames', () => {
  const cohort = recordings();
  cohort.original[7].raw = cohort.original[6].raw;
  assert.throws(() => auditChallenges(cohort), assert.AssertionError);
});
