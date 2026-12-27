# Routing Report — x402 Mixnet Relay (BNB Chain agent)

> **⚠️ DRY-RUN — SIMULATED VALUES. NOT EVIDENCE.**
> This file was produced by `--mode=dry` to validate the report pipeline (schema, tables, verdict logic).
> Every IP, latency and count below is synthetic. A live run (`npm run report -- --mode=live`) replaces it.

| | |
|---|---|
| Run ID | 4f752fb2-edac-40ee-b946-4878b2947660 |
| Generated at | 2026-12-26T07:38:53.290Z |
| Node.js | 24.11.0 (linux/x64) |
| Library | @nymproject/mix-fetch 3.1.2 |
| Bypass check supported | true |
| Tunnel | ready (8200 ms) |

| Part | Verdict |
|---|---|
| 1. Outbound flows | LISTED |
| 2. Source IP | PASS |
| 3. Bypass check | PASS |
| 4. Latency | SIMULATED |
| **Overall** | **DRY_RUN (SIMULATED)** |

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
| 9 | Entry gateway WebSocket | `wss://gateway.example.net:9001` | clearnet | The tunnel itself: carries the mixnet packets. The gateway sees the client IP address but not the destinations of its requests. |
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
| Via Nym mixnet (exit gateway) | 198.51.100.24 |
| Direct (clearnet) | 203.0.113.7 (redacted; real address kept in memory only) |

**Result: PASS — the two addresses differ (198.51.100.24 ≠ 203.0.113.7).**

The mixnet request therefore did not leave from the address the clearnet requests use. The address shown for the mixnet path is the IPR exit gateway's address, not the app host's.

> (SIMULATED value — dry run.)

## 3. Bypass check

Mechanism: **`node:diagnostics_channel net.client.socket`** (Node.js diagnostics channel — detection only).

Node.js 24.11.0: the channel publishes every TCP client socket (supported since 22.17 / 24.2).

| Host | Port | Connections | Phase | Status |
|---|---:|---:|---|---|
| validator.nymtech.net | 443 | 3 | setup | allowed (tunnel host) |
| gateway.example.net | 9001 | 2 | setup | allowed (tunnel host) |

**Result: PASS — no new TCP connection to a host other than the tunnel hosts opened during the app flows.**

Phases: setup=5, app=0, baseline=0 (baseline = the direct requests of Parts 2 and 4, made after the app flows and ignored by the check).

**Limits of this mechanism:**
- It sees new TCP connections only. A leaked request that reuses an idle keep-alive socket to a host the baseline already contacted can go unseen; the direct baseline requests are therefore made after the app flows (phase "baseline", ignored).
- It sees no UDP: QUIC and operating-system DNS lookups do not show. The app has no QUIC or raw-UDP flows.
- It allows the tunnel hosts (the nym-api and the entry gateway) in every phase; a direct app request to those hosts would not be reported.
- It sees one thread: worker threads and child processes have their own channels. The relay runs its network code on the main thread.
- It detects, but does not stop: the request has left when the check records it. Node.js has no in-process equivalent of Content Security Policy. A bypass fails the run.

## 4. Latency

Tunnel setup: **8200 ms** (one-off per process start; a new client identity is registered on every Node.js start).

Median of 3 runs per flow:

| Flow | Mixnet median ms | Direct median ms | Mixnet runs (ms) | Direct runs (ms) | Status |
|---|---:|---:|---|---|---|
| BNB RPC eth_blockNumber | 702 | 108 | 702, 651, 790 | 108, 132, 101 | OK |
| x402 API catalog | 1180 | 264 | 1180, 990, 1310 | 264, 251, 300 | OK |
| x402 paid call (402 payment challenge, no payment sent) | 1540 | 289 | 1540, 1690, 1425 | 289, 301, 276 | OK |

Notes: the first mixnet request to a host after setup pays DNS + TCP + TLS through the tunnel; later requests to the same host are faster. The direct baseline requests run last (phase "baseline") so keep-alive sockets cannot mask a bypass.

## End-to-end functionality on BNB Chain

| Flow | Result | ms | Status |
|---|---|---:|---|
| BNB RPC eth_getBalance (mainnet, burn address 0x…dEaD) | simulated | 800 | OK |
| BNB RPC testnet eth_blockNumber (chainId 97) | simulated | 800 | OK |
| viem getBlockNumber (BSC mainnet, http fetchFn adapter) | simulated | 800 | OK |

## Use of the BNB stack

- BNB Smart Chain mainnet RPC (chainId 56): `https://bsc-dataseed.bnbchain.org` — JSON-RPC (`eth_blockNumber`, `eth_getBalance`).
- BNB Smart Chain testnet RPC (chainId 97): `https://bsc-testnet-rpc.publicnode.com` — JSON-RPC (`eth_blockNumber`).
- `viem` public client with `http(url, { fetchFn: mixFetch })` — chain objects `bsc` / `bscTestnet`.
- BNB Chain RPC docs: https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/ · network info: https://docs.bnbchain.org/newl1/get-started/network-info/

### Notes

- DRY RUN: every IP, latency and count in this report is synthetic; used only to validate the pipeline.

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

