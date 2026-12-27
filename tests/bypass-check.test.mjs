import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

import { BypassCheck, nodeSupportsBypassCheck } from '../src/bypass-check.mjs';

test('nodeSupportsBypassCheck: 22.17+ / 24.2+ / 25+', () => {
  assert.equal(nodeSupportsBypassCheck('22.16.9'), false);
  assert.equal(nodeSupportsBypassCheck('22.17.0'), true);
  assert.equal(nodeSupportsBypassCheck('24.1.9'), false);
  assert.equal(nodeSupportsBypassCheck('24.2.0'), true);
  assert.equal(nodeSupportsBypassCheck('25.0.0'), true);
  assert.equal(nodeSupportsBypassCheck('20.19.0'), false);
});

function emitSocket(check, host, port) {
  const sock = new EventEmitter();
  check._onSocket({ socket: sock });
  // The channel handler registers lookup before connectionAttempt.
  queueMicrotask(() => {
    sock.emit('lookup', null, '198.51.100.1', 4, host);
    sock.emit('connectionAttempt', '198.51.100.1', port);
  });
}

const tick = () => new Promise((r) => setTimeout(r, 5));

test('bypass check: app connections only to tunnel hosts -> PASS', async () => {
  const check = new BypassCheck().start('setup');
  emitSocket(check, 'validator.nymtech.net', 443);
  emitSocket(check, 'gateway.example.net', 9001);
  check.setPhase('app');
  emitSocket(check, 'validator.nymtech.net', 443); // topology refresh is allowed
  await tick();
  check.stop();
  const s = check.summary();
  assert.equal(s.result, 'PASS');
  assert.deepEqual(s.tunnelHosts.sort(), ['gateway.example.net', 'validator.nymtech.net']);
  assert.deepEqual(s.bypassHosts, []);
});

test('bypass check: an app connection to another host -> FAIL and the host is named', async () => {
  const check = new BypassCheck().start('setup');
  emitSocket(check, 'validator.nymtech.net', 443);
  emitSocket(check, 'gateway.example.net', 9001);
  check.setPhase('app');
  emitSocket(check, 'bsc-dataseed.bnbchain.org', 443); // leaked direct request
  await tick();
  check.stop();
  const s = check.summary();
  assert.equal(s.result, 'FAIL');
  assert.deepEqual(s.bypassHosts, ['bsc-dataseed.bnbchain.org']);
  assert.equal(s.appHosts[0].allowed, false);
});

test('bypass check: baseline-phase connections are ignored', async () => {
  const check = new BypassCheck().start('setup');
  emitSocket(check, 'validator.nymtech.net', 443);
  check.setPhase('baseline');
  emitSocket(check, 'api.ipify.org', 443);
  await tick();
  check.stop();
  const s = check.summary();
  assert.equal(s.result, 'PASS');
  assert.equal(s.byPhase.baseline, 1);
});

test('bypass check: a check that never subscribed FAILs', () => {
  const s = new BypassCheck().summary();
  assert.equal(s.result, 'FAIL');
  assert.equal(s.ranToCompletion, false);
});
