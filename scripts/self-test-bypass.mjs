#!/usr/bin/env node
// Negative control for the bypass check: run a REAL clearnet request during the
// app phase (no tunnel) and confirm the net.client.socket check catches it (FAIL).
// This proves the detection logic works on real sockets; it does not use mixnet.

import { BypassCheck, nodeSupportsBypassCheck } from '../src/bypass-check.mjs';

if (!nodeSupportsBypassCheck()) {
  console.error(`Node.js ${process.versions.node} does not support the net.client.socket check (need 22.17+ / 24.2+).`);
  process.exit(2);
}

const check = new BypassCheck().start('setup');
// Pretend the tunnel brought up: record the two tunnel hosts as setup-phase connections.
check._onSocket({ socket: makeFakeSocket('validator.nymtech.net', 443) });
check._onSocket({ socket: makeFakeSocket('gateway.example.net', 9001) });
check.setPhase('app');

// The "leak": a direct clearnet request to a host that is not a tunnel host.
const res = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(20_000) });
await res.text();
check.stop();

const summary = check.summary();
console.log(JSON.stringify({ byPhase: summary.byPhase, tunnelHosts: summary.tunnelHosts, appHosts: summary.appHosts, bypassHosts: summary.bypassHosts, result: summary.result }, null, 2));

function makeFakeSocket(host, port) {
  const listeners = {};
  return {
    once(event, cb) {
      listeners[event] = cb;
      if (event === 'lookup') {
        // emit asynchronously so the connectionAttempt handler is registered first
        queueMicrotask(() => cb(null, '198.51.100.1', 4, host));
      }
      return this;
    },
    on(event, cb) {
      listeners[event] = cb;
      if (event === 'connectionAttempt') {
        queueMicrotask(() => cb('198.51.100.1', port));
      }
      return this;
    },
  };
}

// Give the microtasks a turn to flush, then read the summary again.
await new Promise((r) => setTimeout(r, 10));
const finalSummary = check.summary();
const caught = finalSummary.bypassHosts.includes('api.ipify.org') && finalSummary.result === 'FAIL';
console.log(caught ? 'PASS: the bypass check caught the direct request (result FAIL as expected)' : 'FAIL: the bypass check did not catch the direct request');
process.exit(caught ? 0 : 1);
