#!/usr/bin/env node
// Local relay server: an agent (or any local process) sends requests to
// 127.0.0.1:8787 and the relay forwards them through the Nym mixnet.
//
//   node src/relay-server.mjs          # live: brings up the mixnet tunnel first
//   node src/relay-server.mjs --dry    # offline stub (no tunnel, no network)
//
// Endpoints
//   GET  /health                 -> { ok, via }
//   POST /v1/bnb-rpc             -> { network, method, params }      BNB Smart Chain JSON-RPC
//   GET  /v1/x402/catalog        -> x402 API catalog
//   GET  /v1/x402/health         -> x402 API health
//   POST /v1/x402/call           -> { path, method, body }           x402 API call (no payment sent)
//   GET  /v1/source-ip           -> echo service source IP
//
// Every response carries `via: "mixnet"` (or `via: "stub"` in --dry mode).

import http from 'node:http';
import { createRelay, createStubFetch } from './relay.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const portArg = args.find((a) => a.startsWith('--port='));
const port = portArg ? Number(portArg.slice('--port='.length)) : Number(process.env.PORT || 8787);
const host = '127.0.0.1';

function parseArgs() {
  const connectArg = args.find((a) => a.startsWith('--connect-timeout-ms='));
  return { connectTimeoutMs: connectArg ? Number(connectArg.split('=')[1]) : 30_000 };
}

let fetchFn;
let disconnect = async () => {};

if (dry) {
  fetchFn = createStubFetch();
  console.error('[relay] --dry: using the offline stub transport (no mixnet, no network)');
} else {
  const { setupMixTunnel, mixFetch, disconnectMixTunnel } = await import('@nymproject/mix-fetch');
  const { connectTimeoutMs } = parseArgs();
  console.error('[relay] bringing up the Nym mixnet tunnel ...');
  const t0 = performance.now();
  await setupMixTunnel({ connectTimeoutMs });
  console.error(`[relay] tunnel ready after ${Math.round(performance.now() - t0)} ms`);
  fetchFn = mixFetch;
  disconnect = disconnectMixTunnel;
}

const relay = createRelay({ fetchFn });
const via = dry ? 'stub' : 'mixnet';

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

function readBody(req, maxBytes = 1_000_000) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new Error('request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolveBody({});
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('request body is not valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${host}:${port}`);
    if (req.method === 'GET' && url.pathname === '/health') {
      return send(res, 200, { ok: true, via, endpoints: ['/v1/bnb-rpc', '/v1/x402/catalog', '/v1/x402/health', '/v1/x402/call', '/v1/source-ip'] });
    }
    if (req.method === 'POST' && url.pathname === '/v1/bnb-rpc') {
      const { network, method, params } = await readBody(req);
      const r = await relay.bnbRpc({ network, method, params });
      return send(res, r.ok ? 200 : 502, { via, ...r });
    }
    if (req.method === 'GET' && url.pathname === '/v1/x402/catalog') {
      const r = await relay.x402Catalog();
      return send(res, r.ok ? 200 : 502, { via, status: r.status, ms: r.ms, tools: r.json?.tools?.length ?? null, json: r.json ?? null, error: r.error });
    }
    if (req.method === 'GET' && url.pathname === '/v1/x402/health') {
      const r = await relay.x402Health();
      return send(res, r.ok ? 200 : 502, { via, status: r.status, ms: r.ms, json: r.json ?? null, error: r.error });
    }
    if (req.method === 'POST' && url.pathname === '/v1/x402/call') {
      const { path, method, body } = await readBody(req);
      const r = await relay.x402Call({ path, method, body });
      if (r.ok) res.setHeader('PAYMENT-REQUIRED', r.challengeHeader);
      return send(res, r.ok ? 402 : 502, { via, ...r });
    }
    if (req.method === 'GET' && url.pathname === '/v1/source-ip') {
      const r = await relay.sourceIp();
      return send(res, 200, { via, ip: r.ip, ms: r.ms, serviceId: r.serviceId });
    }
    send(res, 404, { error: 'not found' });
  } catch (err) {
    send(res, 400, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(port, host, () => {
  console.error(`[relay] listening on http://${host}:${server.address().port} (via=${via})`);
});

async function shutdown() {
  server.close();
  try {
    await disconnect();
  } catch {
    /* ignore */
  }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
