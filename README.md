# x402 Mixnet Relay

**[Launch interactive demo ↗](https://minikwave.github.io/bnb-nym-x402-relay/)** · [Source for this demo](demo/)

A BNB Chain agent can request a price before deciding whether to pay. That first request already discloses a source address. This relay uses the Nym mixnet for BSC reads and unsigned API calls. It gives reviewers the timings and network checks behind each result.

Select a run to inspect the tunnel time, IP comparison, x402 challenge and BSC RPC. The web demo replays measurements without opening a new tunnel.

**[Evidence replay](demo/replay.html) · [Four-part routing report](report/ROUTING_REPORT.md) · [Two-minute script](docs/DEMO.md)**

## What worked on 27 December 2026

In 18 attempts across six configurations, 16 tunnels reached ready. We recorded 5 paired GET 200 and x402 challenges with a changed source IP. The final configuration passed every check in 3 of 3 runs. In F1, viem read BSC testnet block 150881549 and the catalog listed 53 tools. Earlier runs show intermittent setup and application failures.

**Final batch F** · [Log](report/smoke-2026-12-27T07-50-04-068Z/live.log) · [Summary](report/smoke-2026-12-27T07-50-04-068Z/summary.json)

| Run | First WSS open ms | Tunnel ready ms | GET 200 ms | HTTP 402 ms | IP changed | BSC 97 via mixnet |
|---|---:|---:|---:|---:|---|---|
| [F1](report/smoke-2026-12-27T07-50-04-068Z/run-1.json) | 2,368 | 9,012 | 25,637 | 39,284 | Yes | 150881549 |
| [F2](report/smoke-2026-12-27T07-50-04-068Z/run-2.json) | 2,009 | 7,630 | 11,414 | 20,862 | Yes | 150881805 |
| [F3](report/smoke-2026-12-27T07-50-04-068Z/run-3.json) | 1,866 | 7,365 | 10,883 | 25,369 | Yes | 150881943 |

Earlier runs A2 and B2 also captured a GET 200 and an unsigned 402 response. The testnet RPC did not respond through those tunnels.

Across F1–F3, median setup took **7,630 ms**. The echo GET took **11,414 ms** over Nym and **334 ms** directly. The unsigned x402 request took **25,369 ms** over Nym and **421 ms** directly. This sample uses one preferred entry and exit, longer timeouts, concurrent requests and BNB Chain's official testnet RPC. The measurements cannot isolate the effect of any single change.

Numbers are milliseconds from independent cold starts on Windows x64 using Node 24.22.3, @nymproject/mix-fetch 3.1.2 and @nymproject/mix-tunnel 0.3.7. The first batch used setup socket events. Later batches also recorded WebSocket open events on port 9001. A socket opening alone does not establish a functioning tunnel. The [full attempt table](report/ROUTING_REPORT.md#2-source-ip-and-per-run-evidence) keeps the failures and the direct comparisons.

The merchant's first offer advertised `exact`, `eip155:8453`, and `2000` atomic units. This is a Base quote. The BNB integration uses BSC testnet chain 97 for read-only RPCs. We sent no payment and received no transaction hash. The original 14 tests and five additional checks passed in the [test log](report/tests.txt).

## Architecture

```mermaid
flowchart LR
  agent["Agent on loopback"] --> relay["Read-only relay"]
  relay --> client["Nym mixFetch + viem"]
  runner["Measurement runner"] --> client
  client -. "HTTPS bootstrap" .-> topology["Nym topology API"]
  client -->|"WSS 9001"| entry["Entry gateway"]
  entry --> mixes["Three mix layers"]
  mixes --> exitnode["IP packet router"]
  exitnode -->|"HTTPS"| bsc["BSC testnet"]
  exitnode -->|"HTTPS"| merchant["DoFarmin x402"]
  exitnode -->|"HTTPS"| echo["ipify"]
  runner -. "After measured calls" .-> controls["Direct controls to the same hosts"]
  runner --> observer["TCP observer and redacted JSON"]
```

The entry sees the client IP. The exit sees the destination IP and port. HTTPS protects the request body in transit. The API still sees what the caller supplies. This demo makes no onchain address-privacy claim. See [scope](docs/SCOPE.md) and [prior work](docs/PRIOR_WORK.md).

## Reproduce

For a recording without new requests, open `demo/replay.html` after extracting the whole package. The trial selector covers all 18 runs. The browser uses filtered local measurements and links each row to the captured JSON. Rebuild that view with `node demo/build-replay.mjs` after reviewing any new runs.

Use Node 22.17 or later in the 22.x line, or 24.2 and later. The check relies on `net.client.socket` support. The live command needs outbound TCP 443 and the gateway’s announced WSS port, usually 9001. Run it from an environment that permits those connections.

```sh
npm ci --ignore-scripts
npm run check:node
npm test
bash scripts/live_smoke.sh --official-rpc --parallel --patient --fixed-entry --fixed-exit
```

On Windows, use Git Bash or run `npm run smoke -- --official-rpc --parallel --patient --fixed-entry --fixed-exit` in PowerShell. The example selects the final batch F profile. F1 was followed by two fresh clients with the same settings. Availability of the selected public gateway and exit may change. A default invocation starts three isolated Node clients, records one sample per flow per client, then disconnects. A batch can take several minutes. Results go to a new `report/smoke-<UTC>/` folder. The exit code is 1 if any run misses a check. A failure leaves the evidence available. Rebuild the table separately with `node scripts/summarize-smoke.mjs > report/review.md`.

| Option | Effect |
|---|---|
| No flags | Use the complete final batch F configuration. Supplying any flags selects only the requested options. |
| `--auto` | Use SDK exit discovery and the existing PublicNode BSC testnet RPC. |
| `--official-rpc` | Use [BNB Chain’s testnet endpoint](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) on 443. |
| `--fixed-exit` | Request the [documented preferred IPR](https://nym.com/docs/developers/exit-security) for node 3320, matched against A2. Availability varies. |
| `--parallel` | Run the echo, merchant challenge, catalog and chain reads concurrently on each path. The block read depends on the chain ID. |
| `--patient` | Extend DNS timeout to 20 s and mixnet request timeout to 95 s. |
| `--fixed-entry` | Request gateway 2031, observed in A2. |
| `--single` | Take only one diagnostic sample. |

### Reading the proof

1. A `run-*.json` file lists the exact URLs, tunnel state, setup sockets and elapsed milliseconds. GET 200 counts only with a parseable IP response from ipify.
2. `mix.x402` counts only HTTP 402 with a decoded `PAYMENT-REQUIRED` header. The report includes its SHA-256 fingerprint and selected public offer fields. A status of 0 means the client received no HTTP response. The smoke runner calls the relay module. The separate loopback test verifies that the server forwards the challenge header back to the agent.
3. The testnet check reads `eth_chainId`. Only chain 97 enables the subsequent viem `eth_blockNumber` call. No signer or private key is needed.
4. For measurements only, the runner repeats the calls directly after the app phase. These controls expose the host's IP to the services. The report compares IPs in memory and uses documentation addresses in the published files. The relay has no automatic direct fallback.
5. Inspect the [negative control](report/negative-control.txt) or run `node scripts/self-test-bypass.mjs`. It intentionally contacts ipify directly and expects the detector to flag it. The check observes new TCP sockets on one thread. It cannot inspect reused connections or operating system DNS.

### Local agent demo

```sh
npm run relay -- --dry
# Use another terminal
curl -s http://127.0.0.1:8787/health
curl -i http://127.0.0.1:8787/v1/x402/call -H 'Content-Type: application/json' -d '{"path":"/v1/json-repair","body":{"input":"{}"}}'
```

Dry mode is a labelled offline fixture. For a live agent, omit `--dry`. The server binds only to loopback and permits four read-only RPC methods. The original `npm run report` generator remains available for comparison with earlier snapshots and includes free mainnet reads. The testnet-only evidence above comes from `live_smoke.sh`.

## Sources

The [Nym playground](https://nym.com/docs/developers/playground) shows the equivalent browser transport. These results came from the Node SDK. The instrumentation follows the [Nym reporting guide](https://nym.com/docs/developers/routing-report) and [HackQuest track brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).

[Apache License 2.0](LICENSE)

## Rebuild the hosted demo

From a fresh checkout, run `node scripts/build-pages.mjs` and serve `site/` as static files over HTTPS or localhost. The published `gh-pages` branch contains this output. No API keys, backend or wallet are required.
