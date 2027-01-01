// The January rerun has a different sample size and a different exit policy.
// A fresh Nym trial is a separate operation, never part of this audit.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { assessSmoke } from '../src/smoke-verdict.mjs';
import { auditChallenges, lookup } from './audit-batch.mjs';

export const readRecheck = () => JSON.parse(readFileSync(
  new URL('../report/recheck-2027-01-01.json', import.meta.url), 'utf8'));

export async function checkRecheck(record, readBlocks) {
  const { captures, blocks, chainId, rpc } = record;
  const { recordedOffer } = auditChallenges();
  assert.equal(chainId, 97);
  assert.equal(rpc, 'https://bsc-testnet.bnbchain.org');
  assert.deepEqual(captures.map(r => r.preferredExit), [3320, 'automatic']);
  assert.deepEqual(blocks.map(b => b.height), [151805073, 151805862, 151805866]);
  assert.ok(Date.parse(captures[0].finishedUTC) < Date.parse(captures[1].startedUTC));
  let i = 0;
  const attempts = captures.map((row, index) => {
    const checked = assessSmoke(row);
    assert.equal(row.preferredEntry, 2031);
    assert.equal(row.parallel, true);
    assert.equal(row.tunnel.state, 'ready');
    assert.ok(checked.wss9001);
    assert.equal(checked.pass, index === 1);
    assert.equal(row.pass, checked.pass);
    assert.equal(checked.matchingChallenge, checked.pass);
    assert.deepEqual(checked.failed, index ? [] : ['echo', 'matchingChallenge', 'testnet', 'catalog']);
    for (const side of [row.mix, row.direct]) {
      assert.equal(side.x402.paymentSent, false);
      if (!index && side === row.mix) {
        assert.equal(side.x402.status, 0);
        assert.equal(side.x402.error, 'TIMEOUT');
        assert.equal(side.x402.paymentRequired, null);
        assert.equal(side.block.number, null);
        continue;
      }
      assert.equal(side.x402.status, 402);
      assert.equal(side.x402.ok, true);
      assert.deepEqual(side.x402.paymentRequired, recordedOffer);
      assert.equal(side.chain.id, 97);
      const block = blocks[i++];
      assert.equal(block.height, Number(side.block.number));
      assert.match(block.hash, /^0x[a-f0-9]{64}$/);
      assert.equal(block.explorer, 'https://testnet.bscscan.com/block/' + block.height);
      assert.ok(Date.parse(block.utc) >= Date.parse(row.startedUTC) - 5000 &&
        Date.parse(block.utc) <= Date.parse(row.finishedUTC) + 5000);
    }
    return { preferredExit: row.preferredExit, ...checked };
  });
  assert.equal(i, blocks.length);
  if (readBlocks) {
    const live = await readBlocks(blocks.map(b => b.height));
    assert.equal(live.chainId, chainId);
    assert.equal(live.rpc, rpc);
    assert.deepEqual(live.blocks, blocks);
  }
  return { attempts, checkedBlocks: i, source: readBlocks ? 'BSC testnet RPC' : 'saved headers' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const flags = process.argv.slice(2);
  if (flags.length > 1 || (flags.length && flags[0] !== '--live')) {
    throw Error('Usage: node scripts/audit-recheck.mjs [--live]');
  }
  const result = await checkRecheck(readRecheck(), flags.length ? lookup : undefined);
  console.log(JSON.stringify(result, null, 2));
}
