import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { inspectChallenge } from '../src/challenge.mjs';
import { createRelay, createStubFetch } from '../src/relay.mjs';
import { X402 } from '../src/config.mjs';

test('reject missing and malformed PAYMENT-REQUIRED, including an incomplete offer', () => {
  for (const value of [undefined, '', 'stub', '%%%====', Buffer.from('{"x402Version":2,"accepts":[{}]}').toString('base64')]) {
    assert.equal(inspectChallenge(value).valid, false);
  }
});

test('a 402 without its header fails even if the response body contains an offer', async () => {
  const fetchFn = async () => new Response(JSON.stringify({ x402Version: 2, accepts: [{ scheme: 'exact' }] }), { status: 402 });
  const result = await createRelay({ fetchFn }).x402Call(X402.paidCall);
  assert.equal(result.status, 402);
  assert.equal(result.ok, false);
  assert.equal(result.hasPaymentRequiredHeader, false);
});

test('the request is unsigned and the public proof excludes the raw challenge and its payee', async () => {
  const stub = createStubFetch();
  const fetchFn = async (url, init) => {
    assert.equal(url, X402.baseUrl + X402.paidCall.path);
    assert.equal(init.method, 'POST');
    assert.deepEqual(Object.keys(init.headers).sort(), ['accept','content-type']);
    return stub(url, init);
  };
  const result = await createRelay({ fetchFn }).x402Call(X402.paidCall);
  assert.equal(result.ok, true);
  assert.equal(result.paymentRequired.sha256, createHash('sha256').update(result.challengeHeader).digest('hex'));
  assert.equal(JSON.stringify(result).includes(result.challengeHeader), false);
  assert.equal('payTo' in result.paymentRequired, false);
});

test('read-only relay rejects broadcast and non-demo merchant routes before contacting the transport', async () => {
  let calls = 0;
  const relay = createRelay({ fetchFn: async () => { calls += 1; } });
  await assert.rejects(relay.bnbRpc({ method: 'eth_sendRawTransaction' }), /read-only/);
  await assert.rejects(relay.x402Call({ path: '/v1/other' }), /Only POST/);
  assert.equal(calls, 0);
});

test('local HTTP agent gets the actual challenge header back, using an offline fixture', {timeout: 15000}, async t => {
  const server = spawn(process.execPath, ['src/relay-server.mjs', '--dry', '--port=0'], { stdio: ['ignore','ignore','pipe'] });
  t.after(() => server.kill());
  let port;
  for await (const chunk of server.stderr) {
    const match = String(chunk).match(/http:\/\/127\.0\.0\.1:(\d+)/);
    if (match) { port = match[1]; break; }
  }
  assert.ok(Number(port) > 0);
  const result = await fetch('http://127.0.0.1:' + port + '/v1/x402/call', { method: 'POST', body: JSON.stringify(X402.paidCall) });
  const data = await result.json();
  assert.equal(data.via, 'stub');
  assert.equal(result.status, 402);
  assert.ok(result.headers.has('payment-required'));
  assert.deepEqual(inspectChallenge(result.headers.get('payment-required')), data.paymentRequired);
});
