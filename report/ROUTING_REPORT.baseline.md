# Routing Report — x402 Mixnet Relay (BNB Chain agent)

**Status: CLEARNET BASELINE ONLY — mixnet path not measured.**
This run measured the direct (clearnet) baseline flows and checked that every destination is reachable.
Parts 2–4 need the mixnet half, which requires an environment where the entry gateway WebSocket (port 9001) is reachable.

| | |
|---|---|
| Run ID | b6a07116-9ac5-4ed8-8ee3-6ca213066950 |
| Generated at | 2026-12-26T07:38:38.922Z |
| Node.js | 24.11.0 (linux/x64) |
| Library | @nymproject/mix-fetch 3.1.2 |
| Bypass check supported | true |
| Tunnel | not-run |

| Part | Verdict |
|---|---|
| 1. Outbound flows | LISTED |
| 2. Source IP | NOT_MEASURED |
| 3. Bypass check | NOT_RUN |
| 4. Latency | BASELINE ONLY (direct) |
| **Overall** | **BASELINE ONLY** |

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
| 7 | viem getBlockNumber (BSC mainnet, http fetchFn adapter) | `viem → https://bsc-dataseed.bnbchain.org` | mixnet |  |
| 8 | nym-api topology & exit discovery | `https://validator.nymtech.net` | clearnet | The tunnel itself: the client needs the network topology before it can send a packet into the mixnet. |
| 9 | Entry gateway WebSocket | `wss://<selected gateway>:9001` | clearnet | The tunnel itself: carries the mixnet packets. The gateway sees the client IP address but not the destinations of its requests. |
| 10 | BNB RPC eth_blockNumber — direct baseline | `https://bsc-dataseed.bnbchain.org (chainId 56)` | clearnet | Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline". |
| 11 | x402 API catalog — direct baseline | `https://dofarmin-x402-production.up.railway.app/catalog` | clearnet | Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline". |
| 12 | x402 paid call (402 payment challenge, no payment sent) — direct baseline | `https://dofarmin-x402-production.up.railway.app/v1/json-repair -> HTTP 402 PAYMENT-REQUIRED` | clearnet | Direct baseline for the source-IP comparison (Part 2) and the latency measurement (Part 4); made last, in phase "baseline". |
| 13 | Echo source-IP check — direct baseline | `https://api.ipify.org?format=json` | clearnet | Direct half of the source-IP comparison (Part 2); made in phase "baseline". |

**Clearnet exceptions (other than tunnel bootstrap):**
- **nym-api topology & exit discovery** — The tunnel itself: the client needs the network topology before it can send a packet into the mixnet.
- **Entry gateway WebSocket** — The tunnel itself: carries the mixnet packets. The gateway sees the client IP address but not the destinations of its requests.

**Other outbound flows:** none. The relay makes no analytics, telemetry, crash-report or wallet-connector requests, and runs no other SDK with its own network stack.

## 2. Source IP seen by an echo service

Echo service: `https://api.ipify.org?format=json`

| Path | Source IP address |
|---|---|
| Via Nym mixnet (exit gateway) | _not measured_ |
| Direct (clearnet) | 203.0.113.7 (redacted; real address kept in memory only) |

**Result: NOT_MEASURED.**

## 3. Bypass check

_Not run in this run._ (no tunnel in a clearnet-baseline run)

## 4. Latency

Tunnel setup: **_not measured_** (one-off per process start; a new client identity is registered on every Node.js start).

Median of 3 runs per flow:

| Flow | Mixnet median ms | Direct median ms | Mixnet runs (ms) | Direct runs (ms) | Status |
|---|---:|---:|---|---|---|
| BNB RPC eth_blockNumber | — | 66 | — | 271, 66, 66 | direct only (baseline run) |
| x402 API catalog | — | 217 | — | 282, 212, 217 | direct only (baseline run) |
| x402 paid call (402 payment challenge, no payment sent) | — | 210 | — | 205, 281, 210 | direct only (baseline run) |

Notes: the first mixnet request to a host after setup pays DNS + TCP + TLS through the tunnel; later requests to the same host are faster. The direct baseline requests run last (phase "baseline") so keep-alive sockets cannot mask a bypass.

## End-to-end functionality on BNB Chain

| Flow | Result | ms | Status |
|---|---|---:|---|
| BNB RPC eth_getBalance (mainnet, burn address 0x…dEaD) | wei=0xf037a0641ee141a27d451 | 70 | OK |
| BNB RPC testnet eth_blockNumber (chainId 97) | blockNumber=150688274 | 129 | OK |
| viem getBlockNumber (BSC mainnet, http fetchFn adapter) | viem blockNumber=141561850 chainId=56 | 72 | OK |

## Use of the BNB stack

- BNB Smart Chain mainnet RPC (chainId 56): `https://bsc-dataseed.bnbchain.org` — JSON-RPC (`eth_blockNumber`, `eth_getBalance`).
- BNB Smart Chain testnet RPC (chainId 97): `https://bsc-testnet-rpc.publicnode.com` — JSON-RPC (`eth_blockNumber`).
- `viem` public client with `http(url, { fetchFn: mixFetch })` — chain objects `bsc` / `bscTestnet`.
- BNB Chain RPC docs: https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/ · network info: https://docs.bnbchain.org/newl1/get-started/network-info/

### Notes

- Clearnet baseline only. The mixnet half (Parts 2-4) needs an environment where the entry gateway WebSocket on port 9001 is reachable.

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

