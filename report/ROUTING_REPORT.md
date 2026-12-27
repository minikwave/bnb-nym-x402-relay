# Routing report · x402 Mixnet Relay

The Node SDK reached ready in **16/18** attempts. **5/18** combined a validated GET 200 and x402 challenge through port 9001 with a changed echo address and a clean application socket check. **3/18** also passed every direct and mixnet check, including BSC testnet and catalog.

## 1. Outbound flows

| Route | Destination | Purpose |
|---|---|---|
| Direct during setup | validator.nymtech.net over HTTPS | Network topology and exit selection. |
| Direct during setup | Selected gateway on WSS 9001 | Tunnel transport. Per-run hostnames appear in the socket records. |
| Mixnet | api.ipify.org | GET the JSON echo and validate its source address in memory. |
| Mixnet | dofarmin-x402-production.up.railway.app | Unsigned POST /v1/json-repair and GET /catalog. |
| Mixnet | bsc-testnet-rpc.publicnode.com or bsc-testnet-dataseed.bnbchain.org | Read eth_chainId and, only on chain 97, the latest block through viem. |
| Direct after the application phase | Same echo, merchant and testnet RPC as the measured run | Comparison controls only. No direct response can complete a failed mixnet call. |

The SDK talks to the exit through the entry. The merchant advertised a Base payment option. We sent no signature or payment. Separate reads of the public [Nym topology](https://validator.nymtech.net/api/v1/nym-nodes/described) matched the A2 echo address to exit node 3320 and the A2 entry hostname to node 2031. These lookups were outside the timed trials.

| Batch log | Exit | Testnet RPC | Instrumentation |
|---|---|---|---|
| [A](smoke-2026-12-27T07-37-05-643Z/live.log) | Automatic | PublicNode | Initial SDK defaults. The setup observer recorded port 9001. No explicit WebSocket open event was collected. |
| [B](smoke-2026-12-27T07-41-00-474Z/live.log) | Automatic | PublicNode | TLS required. Open events recorded. DNS timeout 12 s. Sequential. |
| [C](smoke-2026-12-27T07-42-41-044Z/live.log) | Preferred IPR 3320 | PublicNode | TLS required. Open events recorded. DNS timeout 12 s. Sequential. |
| [D](smoke-2026-12-27T07-44-03-720Z/live.log) | Automatic | BNB Chain | TLS required. Open events recorded. DNS timeout 12 s. Sequential. |
| [E](smoke-2026-12-27T07-47-22-822Z/live.log) | Automatic | BNB Chain | TLS required. Open events recorded. DNS timeout 12 s. Concurrent. |
| [F](smoke-2026-12-27T07-50-04-068Z/live.log) | Preferred IPR 3320 | BNB Chain | TLS required. Open events recorded. DNS timeout 20 s. Concurrent. Preferred entry 2031. |

## 2. Source IP and per-run evidence

Each row links to its JSON. The echo service was identical for both paths. Addresses are compared in memory. The published examples 203.0.113.7 and 198.51.100.24 are documentation addresses. A dash indicates a missing or unsuccessful result. The GET and POST columns below are mixnet measurements only.

| Run | Ready ms | GET 200 ms | HTTP 402 + valid header ms | IP changed | BSC 97 block | All checks |
|---|---:|---:|---:|---|---:|---|
| [A1](smoke-2026-12-27T07-37-05-643Z/run-1.json) | 14892 | — | — | — | — | Incomplete |
| [A2](smoke-2026-12-27T07-37-05-643Z/run-2.json) | 10588 | 14081 | 8571 | Yes | — | Incomplete |
| [A3](smoke-2026-12-27T07-37-05-643Z/run-3.json) | 11525 | — | — | — | — | Incomplete |
| [B1](smoke-2026-12-27T07-41-00-474Z/run-1.json) | — | — | — | — | — | Incomplete |
| [B2](smoke-2026-12-27T07-41-00-474Z/run-2.json) | 11976 | 8992 | 22002 | Yes | — | Incomplete |
| [B3](smoke-2026-12-27T07-41-00-474Z/run-3.json) | 11322 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [C1](smoke-2026-12-27T07-42-41-044Z/run-1.json) | 8165 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [C2](smoke-2026-12-27T07-42-41-044Z/run-2.json) | 8510 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [C3](smoke-2026-12-27T07-42-41-044Z/run-3.json) | 13782 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [D1](smoke-2026-12-27T07-44-03-720Z/run-1.json) | 20542 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [D2](smoke-2026-12-27T07-44-03-720Z/run-2.json) | — | — | — | — | — | Incomplete |
| [D3](smoke-2026-12-27T07-44-03-720Z/run-3.json) | 9337 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [E1](smoke-2026-12-27T07-47-22-822Z/run-1.json) | 8291 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [E2](smoke-2026-12-27T07-47-22-822Z/run-2.json) | 14139 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [E3](smoke-2026-12-27T07-47-22-822Z/run-3.json) | 9798 | TIMEOUT | TIMEOUT | — | — | Incomplete |
| [F1](smoke-2026-12-27T07-50-04-068Z/run-1.json) | 9012 | 25637 | 39284 | Yes | 150881549 | PASS |
| [F2](smoke-2026-12-27T07-50-04-068Z/run-2.json) | 7630 | 11414 | 20862 | Yes | 150881805 | PASS |
| [F3](smoke-2026-12-27T07-50-04-068Z/run-3.json) | 7365 | 10883 | 25369 | Yes | 150881943 | PASS |

## 3. Direct connection check

The runner subscribes to net.client.socket before setup. It detects new TCP connections made on the calling thread. Setup hosts are allowed. Direct comparisons run last, in a separate phase. Reused sockets, UDP, OS DNS, other threads and requests to already permitted hosts can escape this check. The check detects a new connection after the attempt has started.

A [negative control](negative-control.txt) injected a real direct GET into the application phase. The detector flagged api.ipify.org as expected. Its two simulated setup hosts are test inputs.

| Run | Setup attempts | App attempts | Baseline attempts | Detected extra hosts | WSS open events |
|---|---:|---:|---:|---|---:|
| A1 | 5 | 0 | 4 | None | — |
| A2 | 5 | 0 | 4 | None | — |
| A3 | 5 | 0 | 4 | None | — |
| B1 | 5 | — | 0 | No app phase | 2 |
| B2 | 5 | 0 | 4 | None | 2 |
| B3 | 5 | 0 | 4 | None | 2 |
| C1 | 5 | 0 | 4 | None | 2 |
| C2 | 5 | 0 | 4 | None | 2 |
| C3 | 5 | 0 | 4 | None | 2 |
| D1 | 5 | 0 | 3 | None | 2 |
| D2 | 5 | — | 0 | No app phase | 2 |
| D3 | 5 | 0 | 3 | None | 2 |
| E1 | 5 | 0 | 4 | None | 2 |
| E2 | 5 | 0 | 4 | None | 2 |
| E3 | 5 | 0 | 4 | None | 2 |
| F1 | 5 | 0 | 4 | None | 2 |
| F2 | 5 | 0 | 4 | None | 2 |
| F3 | 5 | 0 | 4 | None | 2 |

## 4. Latency

Median setup across ready tunnels was **10193 ms**. The comparison below includes a pair only if both paths succeeded for that exact flow in the same process. Each tunnel was cold. A first call can include DNS, TCP and TLS. In sequential mode the catalog follows the merchant challenge. In concurrent mode both start together. Separate batches could overlap. These samples cannot establish a service-level guarantee.

| Flow | Successful pairs | Mixnet median ms | Direct median ms | Included trials |
|---|---:|---:|---:|---|
| GET ipify | 5 | 11414 | 332 | A2, B2, F1, F2, F3 |
| POST json-repair | 5 | 22002 | 384 | A2, B2, F1, F2, F3 |
| eth_chainId | 3 | 37189 | 342 | F1, F2, F3 |
| viem getBlockNumber | 3 | 1035 | 87 | F1, F2, F3 |
| GET catalog | 4 | 43169 | 397 | A2, F1, F2, F3 |

## x402 evidence

The request contained only the fixed JSON-repair example. HTTP 402 is the expected challenge. The checker requires a base64 JSON PAYMENT-REQUIRED header, version 2 and the expected shape of the first EVM exact offer. Its SHA-256 fingerprint covers the received header string. No signed payment, response cookie or raw client IP is retained.

| Run | Header bytes | Network | Atomic amount | Same fingerprint as direct |
|---|---:|---|---:|---|
| A2 | 1908 | eip155:8453 | 2000 | Yes |
| B2 | 1908 | eip155:8453 | 2000 | Yes |
| F1 | 1908 | eip155:8453 | 2000 | Yes |
| F2 | 1908 | eip155:8453 | 2000 | Yes |
| F3 | 1908 | eip155:8453 | 2000 | Yes |

[Reproduction instructions](../README.md) · [Nym reporting guide](https://nym.com/docs/developers/routing-report)
