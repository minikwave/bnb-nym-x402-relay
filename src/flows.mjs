// Flow definitions: the real outbound calls the relay makes.
// Every flow takes a `fetchFn` (mixFetch for the mixnet path, global fetch for
// the direct baseline) and returns a small, JSON-serialisable result.

import { BNB, X402, ECHO_SERVICES, TIMEOUTS } from './config.mjs';
import { createBnbPublicClient } from './viem-adapter.mjs';
import { inspectChallenge } from './challenge.mjs';

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6 = /^[0-9a-f]*:[0-9a-f:.]+$/i;

export function isIpAddress(value) {
  return typeof value === 'string' && (IPV4.test(value) || IPV6.test(value));
}

export function parseEchoIp(format, body) {
  let ip;
  if (format === 'json') {
    try {
      ip = JSON.parse(body)?.ip;
    } catch {
      ip = undefined;
    }
  } else {
    ip = body.trim();
  }
  if (!isIpAddress(ip)) {
    throw new Error(`not an IP address: ${String(ip).slice(0, 80)}`);
  }
  return ip;
}

function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}

// --- BNB Smart Chain JSON-RPC over the given fetch -------------------------

export async function bnbRpcCall(fetchFn, { rpcUrl, method, params = [], timeoutMs = TIMEOUTS.mixnetMs }) {
  const started = performance.now();
  try {
    const response = await fetchFn(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    const ms = Math.round(performance.now() - started);
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    const ok = response.ok && !!json && json.result !== undefined && json.error === undefined;
    return {
      ok,
      status: response.status,
      ms,
      result: json?.result,
      error: json?.error ?? (ok ? undefined : text.slice(0, 200)),
    };
  } catch (err) {
    return { ok: false, status: 0, ms: Math.round(performance.now() - started), error: errorMessage(err) };
  }
}

// --- x402 API calls ---------------------------------------------------------

export async function x402GetJson(fetchFn, url, timeoutMs = TIMEOUTS.mixnetMs) {
  const started = performance.now();
  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    const ms = Math.round(performance.now() - started);
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    return { ok: response.ok && !!json, status: response.status, ms, json, textPreview: text.slice(0, 200) };
  } catch (err) {
    return { ok: false, status: 0, ms: Math.round(performance.now() - started), error: errorMessage(err) };
  }
}

// A paid x402 tool called without payment -> HTTP 402 + PAYMENT-REQUIRED.
// This IS the x402 protocol handshake that precedes a payment; nothing is paid.
export async function x402PaymentChallenge(fetchFn, { url, body, timeoutMs = TIMEOUTS.mixnetMs }) {
  const started = performance.now();
  try {
    const response = await fetchFn(url, {
      method: X402.paidCall.method,
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    const ms = Math.round(performance.now() - started);
    const header = response.headers.get('payment-required');
    const paymentRequired = inspectChallenge(header);
    let challenge;
    try {
      challenge = JSON.parse(text);
    } catch {
      challenge = undefined;
    }
    let requirement;
    if (challenge?.accepts?.length) {
      const a = challenge.accepts[0];
      requirement = { scheme: a.scheme, network: a.network, amount: a.amount, asset: a.asset, payTo: a.payTo };
    } else if (header) {
      requirement = { headerPresent: true };
    }
    const result = {
      ok: response.status === X402.paidCall.expectStatus && paymentRequired.valid,
      paymentRequired,
      status: response.status,
      ms,
      hasPaymentRequiredHeader: !!header,
      x402Version: paymentRequired.version ?? challenge?.x402Version,
      requirement,
      error: response.status !== X402.paidCall.expectStatus ? 'Unexpected HTTP status'
        : paymentRequired.valid ? undefined : 'Missing or invalid PAYMENT-REQUIRED',
    };
    if (result.ok) Object.defineProperty(result, 'challengeHeader', { value: header });
    return result;
  } catch (err) {
    return { ok: false, status: 0, ms: Math.round(performance.now() - started), error: errorMessage(err) };
  }
}

// --- Echo service (source IP) ----------------------------------------------

export async function callEcho(fetchFn, service, timeoutMs = TIMEOUTS.mixnetMs) {
  const started = performance.now();
  const response = await fetchFn(service.url, {
    headers: { accept: service.format === 'json' ? 'application/json' : 'text/plain' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`echo service returned HTTP ${response.status}`);
  const body = await response.text();
  const ms = Math.round(performance.now() - started);
  return { ip: parseEchoIp(service.format, body), ms, serviceId: service.id, url: service.url };
}

// Try the echo services in order; the first one that answers is used for both
// the mixnet and the direct path (docs: "use the first one that answers through
// the mixnet for both paths").
export async function firstAnsweringEcho(fetchFn, services = ECHO_SERVICES, timeoutMs = TIMEOUTS.mixnetMs) {
  const errors = [];
  for (const service of services) {
    try {
      const result = await callEcho(fetchFn, service, timeoutMs);
      return { ...result, tried: errors.length + 1 };
    } catch (err) {
      errors.push({ serviceId: service.id, url: service.url, error: errorMessage(err) });
    }
  }
  const err = new Error(`all echo services failed: ${errors.map((e) => `${e.serviceId}: ${e.error}`).join(' | ')}`);
  err.echoErrors = errors;
  throw err;
}

// --- Flow definitions used by the routing report ----------------------------

// The three timed flows required by Part 4 ("at least three real flows").
export const LATENCY_FLOWS = [
  {
    id: 'bnb-rpc-eth_blockNumber',
    name: 'BNB RPC eth_blockNumber',
    kind: 'bnb-rpc',
    description: `POST ${BNB.mainnet.rpcUrl} (chainId 56)`,
    async run(fetchFn, timeoutMs) {
      const r = await bnbRpcCall(fetchFn, {
        rpcUrl: BNB.mainnet.rpcUrl,
        method: 'eth_blockNumber',
        params: [],
        timeoutMs,
      });
      return {
        ok: r.ok,
        status: r.status,
        ms: r.ms,
        summary: r.ok ? `blockNumber=${typeof r.result === 'string' ? parseInt(r.result, 16) : r.result}` : r.error,
      };
    },
  },
  {
    id: 'x402-catalog',
    name: 'x402 API catalog',
    kind: 'x402',
    description: `GET ${X402.baseUrl}${X402.catalogPath}`,
    async run(fetchFn, timeoutMs) {
      const r = await x402GetJson(fetchFn, `${X402.baseUrl}${X402.catalogPath}`, timeoutMs);
      return {
        ok: r.ok,
        status: r.status,
        ms: r.ms,
        summary: r.ok ? `tools=${r.json?.tools?.length ?? '?'}` : r.error ?? r.textPreview,
      };
    },
  },
  {
    id: 'x402-paid-call',
    name: 'x402 paid call (402 payment challenge, no payment sent)',
    kind: 'x402',
    description: `POST ${X402.baseUrl}${X402.paidCall.path} -> HTTP 402 PAYMENT-REQUIRED`,
    async run(fetchFn, timeoutMs) {
      const r = await x402PaymentChallenge(fetchFn, {
        url: `${X402.baseUrl}${X402.paidCall.path}`,
        body: X402.paidCall.body,
        timeoutMs,
      });
      return {
        ok: r.ok,
        status: r.status,
        ms: r.ms,
        summary: r.ok
          ? `HTTP 402, accepts ${r.requirement?.network ?? '?'} ${r.requirement?.amount ?? '?'} (x402Version=${r.x402Version ?? '?'})`
          : r.error,
      };
    },
  },
];

// Extra flows used for the BNB Chain end-to-end section (Part 1 + E2E evidence).
export const E2E_FLOWS = [
  {
    id: 'bnb-mainnet-eth_getBalance',
    name: 'BNB RPC eth_getBalance (mainnet, burn address 0x…dEaD)',
    kind: 'bnb-rpc',
    description: `POST ${BNB.mainnet.rpcUrl} eth_getBalance`,
    async run(fetchFn, timeoutMs) {
      const r = await bnbRpcCall(fetchFn, {
        rpcUrl: BNB.mainnet.rpcUrl,
        method: 'eth_getBalance',
        params: ['0x000000000000000000000000000000000000dEaD', 'latest'],
        timeoutMs,
      });
      return {
        ok: r.ok,
        status: r.status,
        ms: r.ms,
        summary: r.ok ? `wei=${r.result}` : r.error,
      };
    },
  },
  {
    id: 'bnb-testnet-eth_blockNumber',
    name: 'BNB RPC testnet eth_blockNumber (chainId 97)',
    kind: 'bnb-rpc',
    description: `POST ${BNB.testnet.rpcUrl} eth_blockNumber`,
    async run(fetchFn, timeoutMs) {
      const r = await bnbRpcCall(fetchFn, {
        rpcUrl: BNB.testnet.rpcUrl,
        method: 'eth_blockNumber',
        params: [],
        timeoutMs,
      });
      return {
        ok: r.ok,
        status: r.status,
        ms: r.ms,
        summary: r.ok ? `blockNumber=${typeof r.result === 'string' ? parseInt(r.result, 16) : r.result}` : r.error,
      };
    },
  },
  {
    id: 'viem-bnb-getBlockNumber',
    name: 'viem getBlockNumber (BSC mainnet, http fetchFn adapter)',
    kind: 'viem',
    description: `viem → ${BNB.mainnet.rpcUrl}`,
    async run(fetchFn, timeoutMs) {
      const started = performance.now();
      try {
        const client = createBnbPublicClient({ fetchFn, network: 'mainnet', retryCount: 0, timeout: timeoutMs });
        const blockNumber = await client.getBlockNumber();
        return {
          ok: true,
          status: 200,
          ms: Math.round(performance.now() - started),
          summary: `viem blockNumber=${blockNumber} chainId=${client.chain.id}`,
        };
      } catch (err) {
        return { ok: false, status: 0, ms: Math.round(performance.now() - started), summary: errorMessage(err) };
      }
    },
  },
];
