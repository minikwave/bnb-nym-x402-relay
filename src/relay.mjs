// The lightweight relay: routes BNB Smart Chain RPC and x402 API calls through
// a supplied fetch (in production: @nymproject/mix-fetch's mixFetch, after
// setupMixTunnel()). Keeping the transport injectable makes the relay testable
// offline with a stub fetch.

import { BNB, X402, TIMEOUTS } from './config.mjs';
import { bnbRpcCall, x402GetJson, x402PaymentChallenge, firstAnsweringEcho } from './flows.mjs';

export function createRelay({ fetchFn, timeoutMs = TIMEOUTS.mixnetMs } = {}) {
  if (typeof fetchFn !== 'function') {
    throw new Error('createRelay requires a fetchFn (mixFetch in production, or a stub in tests)');
  }

  return {
    fetchFn,
    timeoutMs,

    /** BNB Smart Chain JSON-RPC (eth_blockNumber, eth_getBalance, eth_call, ...). */
    async bnbRpc({ network = 'testnet', method, params = [] }) {
      const net = Object.hasOwn(BNB, network) && BNB[network];
      if (!net) throw new Error(`unknown network: ${network}`);
      if (!['eth_chainId', 'eth_blockNumber', 'eth_getBalance', 'eth_call'].includes(method)) {
        throw new Error('This relay accepts only read-only BSC methods');
      }
      return bnbRpcCall(fetchFn, { rpcUrl: net.rpcUrl, method, params, timeoutMs });
    },

    async x402Health() {
      return x402GetJson(fetchFn, `${X402.baseUrl}${X402.healthPath}`, timeoutMs);
    },

    async x402Catalog() {
      return x402GetJson(fetchFn, `${X402.baseUrl}${X402.catalogPath}`, timeoutMs);
    },

    /**
     * Call an x402 API path. Without an x402 payment a paid path answers
     * HTTP 402 + PAYMENT-REQUIRED; this relay never signs or sends payments.
     */
    async x402Call({ path, method = 'POST', body } = {}) {
      if (path !== X402.paidCall.path || method !== 'POST') throw new Error('Only POST /v1/json-repair is enabled');
      return x402PaymentChallenge(fetchFn, { url: `${X402.baseUrl}${path}`, body, timeoutMs });
    },

    /** Echo service: returns the source IP the destination sees. */
    async sourceIp() {
      return firstAnsweringEcho(fetchFn, undefined, timeoutMs);
    },
  };
}

/**
 * Deterministic offline transport for tests and `relay-server.mjs --dry`.
 * Nothing leaves the process; responses are labelled stub:true.
 */
export function createStubFetch() {
  return async function stubFetch(url, init = {}) {
    const u = typeof url === 'string' ? url : url.url;
    const method = (init.method ?? 'GET').toUpperCase();
    const json = (obj, status = 200, headers = {}) =>
      new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', ...headers } });

    if (u.includes('bsc-dataseed.bnbchain.org') || u.includes('bsc-testnet-rpc.publicnode.com')) {
      const req = JSON.parse(init.body);
      let result = '0x0';
      if (req.method === 'eth_blockNumber') result = u.includes('testnet') ? '0x8fb4d68' : '0x8700b4f';
      else if (req.method === 'eth_getBalance') result = '0x0';
      else if (req.method === 'eth_chainId') result = u.includes('testnet') ? '0x61' : '0x38';
      return json({ jsonrpc: '2.0', id: req.id ?? 1, result, stub: true });
    }
    if (u.endsWith(X402.catalogPath)) {
      return json({ title: 'DoFarmin', tools: Array.from({ length: 52 }, (_, i) => ({ name: `stub tool ${i}` })), stub: true });
    }
    if (u.endsWith(X402.healthPath)) return json({ status: 'up', payments: true, tools: 52, stub: true });
    if (u.includes('/v1/')) {
      const zero = '0x' + '0'.repeat(40);
      const stub = { x402Version: 2, stub: true,
        accepts: [{ scheme: 'exact', network: 'eip155:8453', amount: '2000', asset: zero, payTo: zero }] };
      return json(stub, 402, { 'payment-required': Buffer.from(JSON.stringify(stub)).toString('base64') });
    }
    if (u.includes('api.ipify.org')) return json({ ip: '198.51.100.24', stub: true });
    if (u.includes('icanhazip.com') || u.includes('checkip.amazonaws.com')) {
      return new Response('198.51.100.24', { status: 200, headers: { 'content-type': 'text/plain' } });
    }
    return new Response(`stub: unknown URL ${method} ${u}`, { status: 404 });
  };
}
