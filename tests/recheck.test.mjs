import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecheck, readRecheck } from '../scripts/audit-recheck.mjs';

test('the two January runs remain distinct from the December sample', async () => {
  const result = await checkRecheck(readRecheck());
  assert.deepEqual(result.attempts.map(a => a.pass), [false, true]);
  assert.equal(result.checkedBlocks, 3);
  assert.equal(result.source, 'saved headers');
});

test('no direct result can turn the preferred-exit timeout into a mixnet success', async () => {
  const record = readRecheck();
  record.captures[0].mix = structuredClone(record.captures[0].direct);
  await assert.rejects(checkRecheck(record), assert.AssertionError);
});

test('the saved result cannot pass in place of a failed or mismatched live RPC', async () => {
  const record = readRecheck();
  await assert.rejects(checkRecheck(record, async () => { throw Error('offline'); }), /offline/);
  const bad = structuredClone(record);
  bad.blocks[1].hash = '0x' + '0'.repeat(64);
  await assert.rejects(checkRecheck(record, async () => bad), assert.AssertionError);
});
