import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { samples } from '../scripts/audit-batch.mjs';
import { assessSmoke } from '../src/smoke-verdict.mjs';

test('the final three runs and the separate follow-up satisfy the live checks', () => {
  for (const run of samples()) {
    run.pass = false;
    assert.deepEqual(assessSmoke(run), { wss9001: true, matchingChallenge: true, failed: [], pass: true });
  }
});

for (const [label, check, edit] of [
  ['a different header fingerprint', 'matchingChallenge', r => { r.direct.x402.paymentRequired.sha256 = '0'.repeat(64); }],
  ['a different decoded amount', 'matchingChallenge', r => { r.mix.x402.paymentRequired.amount = '1999'; }],
  ['a payment submission', 'matchingChallenge', r => { r.mix.x402.paymentSent = true; }],
  ['a direct-only challenge', 'matchingChallenge', r => { r.mix.x402 = { ok: false, status: 0 }; }],
  ['a socket opened after readiness', 'wss9001', r => { r.tunnel.readyMs = 1; }],
  ['an application connection even to a permitted setup host', 'observer', r => {
    r.sockets.connections.push({ ...r.sockets.connections[0], phase: 'app' });
  }],
  ['a missing baseline', 'controls', r => { r.sockets.connections = r.sockets.connections.filter(c => c.phase !== 'baseline'); }],
  ['a different chain', 'testnet', r => { r.direct.chain.id = 56; }],
  ['a lost tunnel', 'stillReady', r => { r.afterApp.state = 'closed'; }],
  ['an unchanged source', 'echo', r => { r.source.differ = false; }],
]) {
  test('an otherwise complete run fails on ' + label, () => {
    const run = samples()[3];
    edit(run);
    const verdict = assessSmoke(run);
    assert.equal(verdict.pass, false);
    assert.ok(verdict.failed.includes(check));
  });
}

test('setup failure produces a diagnostic without accessing absent flow data', () => {
  const failed = JSON.parse(readFileSync(new URL('../report/smoke-2026-12-27T07-41-00-474Z/run-1.json', import.meta.url)));
  assert.equal(assessSmoke(failed).pass, false);
});

test('the original report excludes the follow-up and later smoke folders', () => {
  const cwd = new URL('../', import.meta.url);
  const out = execFileSync(process.execPath, ['scripts/summarize-smoke.mjs'], { cwd, encoding: 'utf8' });
  assert.equal(out.trimEnd(), readFileSync(new URL('report/ROUTING_REPORT.md', cwd), 'utf8').trimEnd());
});
