import { test } from 'node:test';
import assert from 'node:assert/strict';

import { median, computeVerdict, renderRoutingReport, escapeCell } from '../src/report.mjs';
import { parseEchoIp, isIpAddress } from '../src/flows.mjs';

test('median: odd and even counts', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 3);
  assert.equal(median([]), null);
  assert.equal(median([10, null, 20, undefined, 30]), 20);
});

test('parseEchoIp: json and text echo formats, rejects non-IP bodies', () => {
  assert.equal(parseEchoIp('json', '{"ip":"198.51.100.24"}'), '198.51.100.24');
  assert.equal(parseEchoIp('text', ' 203.0.113.7\n'), '203.0.113.7');
  assert.equal(parseEchoIp('text', '2001:db8::1'), '2001:db8::1');
  assert.throws(() => parseEchoIp('text', '<html>error</html>'));
  assert.throws(() => parseEchoIp('json', '{"ip":"not-an-ip"}'));
  assert.equal(isIpAddress('1.2.3.4'), true);
  assert.equal(isIpAddress('999.1.1.1'), true); // shape check only; numeric range is not validated
  assert.equal(isIpAddress('example.com'), false);
});

test('escapeCell escapes pipes and newlines', () => {
  assert.equal(escapeCell('a|b\nc'), 'a\\|b c');
});

function baseReport(overrides = {}) {
  return {
    schemaVersion: '1.0',
    runId: 'test-run',
    generatedAt: '2026-12-26T00:00:00.000Z',
    mode: 'live',
    environment: { node: '24.11.0', platform: 'linux', arch: 'x64', mixFetchVersion: '3.1.2', bypassCheckSupported: true },
    tunnel: { state: 'ready', setupMs: 8200, error: null },
    outboundFlows: [
      { id: 'bnb-rpc-eth_blockNumber', name: 'BNB RPC eth_blockNumber', destination: 'https://bsc-dataseed.bnbchain.org', route: 'mixnet', reason: '' },
      { id: 'nym-api', name: 'nym-api topology & exit discovery', destination: 'https://validator.nymtech.net', route: 'clearnet', reason: 'tunnel itself' },
    ],
    sourceIp: { echoService: 'ipify', echoUrl: 'https://api.ipify.org?format=json', mixnetIp: '198.51.100.24', directIpMeasured: true, differ: true, result: 'PASS' },
    bypassCheck: {
      mechanism: 'node:diagnostics_channel net.client.socket',
      started: true,
      subscribed: false,
      ranToCompletion: true,
      byPhase: { setup: 2, app: 0, baseline: 1 },
      connections: [
        { phase: 'setup', host: 'validator.nymtech.net', port: 443 },
        { phase: 'setup', host: 'gateway.example.net', port: 9001 },
      ],
      tunnelHosts: ['validator.nymtech.net', 'gateway.example.net'],
      appHosts: [],
      bypassHosts: [],
      result: 'PASS',
      limits: ['limit 1'],
    },
    latency: {
      runs: 3,
      setupMs: 8200,
      flows: [
        { id: 'a', name: 'A', mixnet: { medianMs: 700, ok: true, runs: [{ ms: 700, ok: true }] }, direct: { medianMs: 110, ok: true, runs: [{ ms: 110, ok: true }] } },
        { id: 'b', name: 'B', mixnet: { medianMs: 1100, ok: true, runs: [{ ms: 1100, ok: true }] }, direct: { medianMs: 250, ok: true, runs: [{ ms: 250, ok: true }] } },
        { id: 'c', name: 'C', mixnet: { medianMs: 1500, ok: true, runs: [{ ms: 1500, ok: true }] }, direct: { medianMs: 280, ok: true, runs: [{ ms: 280, ok: true }] } },
      ],
    },
    ...overrides,
  };
}

test('computeVerdict: live PASS report', () => {
  const v = computeVerdict(baseReport());
  assert.equal(v.sourceIp, 'PASS');
  assert.equal(v.bypass, 'PASS');
  assert.match(v.latency, /MEASURED/);
  assert.equal(v.overall, 'PASS');
});

test('computeVerdict: dry run is never PASS', () => {
  const v = computeVerdict(baseReport({ mode: 'dry-run-simulated' }));
  assert.equal(v.overall, 'DRY_RUN (SIMULATED)');
  assert.equal(v.latency, 'SIMULATED');
});

test('computeVerdict: failed tunnel is BLOCKED', () => {
  const v = computeVerdict(baseReport({ tunnel: { state: 'failed', setupMs: 1100, error: 'gateway closed' } }));
  assert.equal(v.overall, 'BLOCKED (tunnel failed)');
});

test('computeVerdict: baseline-only is BASELINE ONLY', () => {
  const r = baseReport({ mode: 'clearnet-baseline' });
  r.latency.flows = r.latency.flows.map((f) => ({ ...f, mixnet: { medianMs: null, ok: false, runs: [] } }));
  assert.equal(computeVerdict(r).overall, 'BASELINE ONLY');
});

test('renderRoutingReport contains the four required parts and the redacted direct IP', () => {
  const md = renderRoutingReport(baseReport());
  assert.match(md, /## 1\. Outbound flows/);
  assert.match(md, /## 2\. Source IP seen by an echo service/);
  assert.match(md, /## 3\. Bypass check/);
  assert.match(md, /## 4\. Latency/);
  assert.match(md, /203\.0\.113\.7/);
  assert.ok(!md.includes('198.51.100.24 ' + '203.0.113.7'), 'mixnet and direct must not be merged');
  assert.match(md, /Result: PASS/);
});

test('renderRoutingReport shows the dry-run warning banner', () => {
  const md = renderRoutingReport(baseReport({ mode: 'dry-run-simulated' }));
  assert.match(md, /DRY-RUN — SIMULATED VALUES/);
});
