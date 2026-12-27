// Central configuration for the x402 Mixnet Relay routing report.
// Everything an outbound flow in Part 1 of the report points at is listed here.

export const PACKAGE = {
  name: 'x402-mixnet-relay',
  version: '0.1.0',
  mixFetchVersion: '3.1.2', // @nymproject/mix-fetch (pinned exact)
  mixTunnelVersion: '0.3.7',
};

export const BNB = {
  mainnet: {
    name: 'BNB Smart Chain mainnet',
    chainId: 56,
    rpcUrl: 'https://bsc-dataseed.bnbchain.org',
    explorerTx: 'https://bscscan.com/tx/',
  },
  testnet: {
    name: 'BNB Smart Chain testnet',
    chainId: 97,
    // Port 443 endpoint: the docs' data-seed endpoint uses :8545, which is
    // blocked by egress policies that only allow 80/443. Both are interchangeable.
    rpcUrl: 'https://bsc-testnet-rpc.publicnode.com',
    explorerTx: 'https://testnet.bscscan.com/tx/',
  },
};

// DoFarmin x402 API (the x402 "merchant" side of the agent -> API consumer flow).
// All tools are priced in USDC on Base (eip155:8453) at the time of writing;
// the routing report only concerns the HTTP round-trip, not the payment rail.
export const X402 = {
  baseUrl: 'https://dofarmin-x402-production.up.railway.app',
  healthPath: '/health',
  catalogPath: '/catalog',
  // A paid tool called WITHOUT a payment: the server answers HTTP 402 with a
  // PAYMENT-REQUIRED header. That is a real x402 protocol round-trip (request ->
  // 402 challenge) and it costs nothing. No payment is ever sent by this script.
  paidCall: {
    path: '/v1/json-repair',
    method: 'POST',
    body: { input: '{"ok":true,}' },
    expectStatus: 402,
  },
};

// Echo services used for the Part 2 source-IP comparison (docs recommend a list).
export const ECHO_SERVICES = [
  { id: 'ipify', url: 'https://api.ipify.org?format=json', format: 'json' },
  { id: 'icanhazip', url: 'https://icanhazip.com', format: 'text' },
  { id: 'checkip', url: 'https://checkip.amazonaws.com', format: 'text' },
];

// Clearnet flows that belong to the tunnel itself. Every Routing Report has them.
// (Nym docs: Routing Report > Part 1)
export const TUNNEL_CLEARNET_FLOWS = [
  {
    id: 'nym-api',
    name: 'nym-api topology & exit discovery',
    destination: 'https://validator.nymtech.net',
    route: 'clearnet',
    reason:
      'The tunnel itself: the client needs the network topology before it can send a packet into the mixnet.',
  },
  {
    id: 'entry-gateway',
    name: 'Entry gateway WebSocket',
    destination: 'wss://<selected gateway>:9001',
    route: 'clearnet',
    reason:
      'The tunnel itself: carries the mixnet packets. The gateway sees the client IP address but not the destinations of its requests.',
  },
];

// Timeline timeout for one mixnet round-trip (docs: first request after setup
// can take several seconds; later JSON-RPC calls ~0.6-2.6 s).
export const TIMEOUTS = {
  mixnetMs: 90_000,
  directMs: 30_000,
};

// Documentation address used to replace the real direct (client) IP in the
// published report (Nym docs: "Replace it with a documentation address, such as
// 203.0.113.7, before you share the report").
export const REDACTED_DIRECT_IP = '203.0.113.7';

// Number of repetitions per latency flow (median is reported).
export const LATENCY_RUNS = 3;
