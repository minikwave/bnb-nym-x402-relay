# Routing Report — x402 Mixnet Relay (BNB Chain agent)

**Status: LIVE RUN — BLOCKED (tunnel failed). No mixnet measurement was taken.**
Tunnel error: `tunnel error: gateway selection error: experienced an issue with internal client components: gateway client error (HQ6ppDFwJD5tyKzGwKv79pzeYajmyKgAtGnLft5hZyMY): There was a network error: Connection closed normally`
Re-run in an environment where the entry gateway WebSocket (port 9001) is reachable.

| | |
|---|---|
| Run ID | 89332596-8917-4e8c-a8de-b6491a9df0fb |
| Generated at | 2026-12-26T07:37:05.383Z |
| Node.js | 24.11.0 (linux/x64) |
| Library | @nymproject/mix-fetch 3.1.2 |
| Bypass check supported | true |
| Tunnel | failed (1271 ms) — tunnel error: gateway selection error: experienced an issue with internal client components: gateway client error (HQ6ppDFwJD5tyKzGwKv79pzeYajmyKgAtGnLft5hZyMY): There was a network error: Connection closed normally |

| Part | Verdict |
|---|---|
| 1. Outbound flows | LISTED |
| 2. Source IP | NOT_MEASURED |
| 3. Bypass check | NOT_RUN |
| 4. Latency | INCOMPLETE |
| **Overall** | **BLOCKED (tunnel failed)** |

## 1. Outbound flows

Every destination this app contacts, including requests made by libraries (viem / JSON-RPC) and by the tunnel itself.

| # | Flow | Destination | Route | Reason for clearnet |
|---:|---|---|---|---|
| 1 | BNB RPC eth_blockNumber | `https://bsc-dataseed.bnbchain.org (chainId 56)` | mixnet |  |
| 2 | x402 API catalog | `https://dofarmin-x402-production.up.railway.app/catalog` | mixnet |  |
| 3 | x402 paid call (402 payment challenge, no payment sent) | `https://dofarmin-x402-production.up.railway.app/v1/json-repair -> HTTP 402 PAYMENT-REQUIRED` | mixnet |  |
| 4 | Echo source-IP check (Part 2) | `https://api.ipify.org?format=json` | mixnet |  |
| 5 | BNB RPC eth_getBalance (mainnet, burn address 0x…dEaD) | `https://bsc-dataseed.bnbchain.org eth_getBalance` | mixnet |  |
| 6 | BNB RPC testnet eth_blockNumber (chainId 97) | `https://bsc-testnet-rpc.publicnode.com eth_blockNumber` | mixnet |  |
| 7 | nym-api topology & exit discovery | `https://validator.nymtech.net` | clearnet | The tunnel itself: the client needs the network topology before it can send a packet into the mixnet. |
| 8 | Entry gateway WebSocket | `wss://stake-16.turquoiselab.io:9001` | clearnet | The tunnel itself: carries the mixnet packets. The gateway sees the client IP address but not the destinations of its requests. |
| 9 | BNB RPC eth_blockNumber — direct baseline | `https://bsc-dataseed.bnbchain.org (chainId 56)` | clearnet | Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline". |
| 10 | x402 API catalog — direct baseline | `https://dofarmin-x402-production.up.railway.app/catalog` | clearnet | Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline". |
| 11 | x402 paid call (402 payment challenge, no payment sent) — direct baseline | `https://dofarmin-x402-production.up.railway.app/v1/json-repair -> HTTP 402 PAYMENT-REQUIRED` | clearnet | Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline". |
| 12 | Echo source-IP check — direct baseline | `https://api.ipify.org?format=json` | clearnet | Direct half of the source-IP comparison (Part 2); made in phase "baseline". |

**Clearnet exceptions (other than tunnel bootstrap):**
- **nym-api topology & exit discovery** — The tunnel itself: the client needs the network topology before it can send a packet into the mixnet.
- **Entry gateway WebSocket** — The tunnel itself: carries the mixnet packets. The gateway sees the client IP address but not the destinations of its requests.

**Other outbound flows:** none. The relay makes no analytics, telemetry, crash-report or wallet-connector requests, and runs no other SDK with its own network stack.

## 2. Source IP seen by an echo service

_Not measured in this run._

## 3. Bypass check

_Not run in this run._ (tunnel setup failed before the app phase)

## 4. Latency

_Not measured in this run._

## Use of the BNB stack

- BNB Smart Chain mainnet RPC (chainId 56): `https://bsc-dataseed.bnbchain.org` — JSON-RPC (`eth_blockNumber`, `eth_getBalance`).
- BNB Smart Chain testnet RPC (chainId 97): `https://bsc-testnet-rpc.publicnode.com` — JSON-RPC (`eth_blockNumber`).
- `viem` public client with `http(url, { fetchFn: mixFetch })` — chain objects `bsc` / `bscTestnet`.
- BNB Chain RPC docs: https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/ · network info: https://docs.bnbchain.org/newl1/get-started/network-info/

### Notes

- Tunnel setup failed; no mixnet measurement was taken. Run again where the entry gateway WebSocket (port 9001) is reachable.

## Appendix

### Scope exclusions (Nym track)

This product does not do grid trading, MEV-sensitive swaps, bulk uploads, B402 merchant-to-facilitator traffic, or onchain address privacy. The only x402 flow is an agent (consumer) calling a paid API (merchant); no facilitator traffic is routed.

### Redaction

The real direct (client) IP address is never written to disk (not even hashed). In the report it is replaced with the documentation address 203.0.113.7. Wallet addresses are not included.

### Reproduce

```sh
npm ci
npm run check:node
npm run report -- --mode=live      # full mixnet measurement
npm run report -- --mode=baseline  # clearnet baseline only
npm run report -- --mode=dry       # pipeline self-test (simulated, no network)
```

### Destinations

- BNB Smart Chain mainnet RPC (chainId 56): https://bsc-dataseed.bnbchain.org
- BNB Smart Chain testnet RPC (chainId 97): https://bsc-testnet-rpc.publicnode.com
- x402 API: https://dofarmin-x402-production.up.railway.app (/catalog, /v1/json-repair)

