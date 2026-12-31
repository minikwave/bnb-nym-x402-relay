# x402 Mixnet Relay

**[Compare recorded trials](https://minikwave.github.io/bnb-nym-x402-relay/)** · **[Watch the two-minute demo](https://minikwave.github.io/bnb-nym-x402-relay/video/)** · [Four-part routing report](report/ROUTING_REPORT.md)

A BNB Chain agent reveals its IP address when it requests a price. This read-only relay sends BSC testnet queries and an unsigned x402 request through Nym. The merchant returns a price challenge. The agent stops before payment.

## Recheck the relay offline

Open [demo/replay.html](demo/replay.html) in a local checkout. Choose **Original 18**, **Dec 30 follow-up** or **8 BSC headers**. The first view keeps all six configurations and the original denominators. The second shows a new client with the final configuration. The last pairs the four successful Nym block reads with the four direct reads and links each row to its capture. It does not open a tunnel.

- `node scripts/audit-batch.mjs --challenges` accounts for every published attempt with no installation or network access. The replay builder applies the same checks.
- `node scripts/audit-batch.mjs` checks the saved routing measurements and block times. Add `--live` to compare the block hashes with a second BSC endpoint.
- `node demo/build-replay.mjs` regenerates the reviewed browser data. The site builder checks the files against the recorded inputs.
- [Focused offline audit, replay and socket tests · 32 passed](report/challenge-tests.txt) · [Earlier full suite · 34 passed](report/review-tests.txt). The [follow-up](https://minikwave.github.io/bnb-nym-x402-relay/#follow-up) and [eight headers](https://minikwave.github.io/bnb-nym-x402-relay/#blocks) have separate views in the hosted replay. [46 offline tests](report/release-31.txt) passed and the live comparison matched all eight recorded block hashes.

**Five paired IP checks showed a different source address via Nym.** The median echo took **332 ms directly** and **11.414 s through Nym**. Only the final configuration passed every check, in **3 of 3** attempts. Across the original six configurations, **3 of 18** attempts passed.

### Where did the other x402 attempts go?

Of the 18 original trials, **5 returned matching challenges** on both paths (A2, B2, F1–F3), **11 returned a challenge only on the direct path**, and **2 failed during setup** (B1, D2). Only the five paired trials contribute to the x402 medians. The follow-up is a separate matched pair. Some configurations ran concurrently, so timings may reflect shared network load.

The offline audit checks the recorded digest, byte count, price, network and token address against a fixed public offer. It also checks the merchant path, socket counts and absence of payment attempts. The raw header and payee were intentionally omitted. A reviewer can check consistency across these files but cannot recompute the digest from the public fields or authenticate the original merchant response.

## Independent follow-up · 30 December 2026 UTC

[Local test run · 31/31 passed](report/integration-tests.txt) with Node.js 24.22.3.

A fresh client using the same profile passed all five flows. The [follow-up JSON](report/smoke-2026-12-30T15-47-03-538Z/run-1.json) and [log](report/smoke-2026-12-30T15-47-03-538Z/live.log) are separate from the original 18 trials and replay.

| WSS 9001 | Tunnel ready | IP echo 200 | x402 challenge 402 | BSC testnet via Nym | Catalog |
|---:|---:|---:|---:|---|---:|
| 2,196 ms | 8,912 ms | 9,338 ms | 14,400 ms | [151519800](https://testnet.bscscan.com/block/151519800) | 69 tools |

The two paths returned identical payment header digests. The recorded IP comparison changed, and the observer recorded zero new application-phase TCP connections. We stopped at the unsigned challenge. The offer was on Base. The block reads were on BSC testnet.

Run `node scripts/audit-batch.mjs` offline to compare WSS events, socket phases, the recorded IP result, HTTP statuses, price fields and all eight block heights for F1–F3 plus the follow-up. Add `--live` to check the [saved hashes and timestamps](report/bsc-headers.json) again through a [second BSC endpoint](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/). Each block time must fall within its trial window with five seconds of clock tolerance. The second endpoint corroborates historical blocks only. It cannot attest to the network path, recover redacted addresses or authenticate the local logs. The observer has the [limits described in the routing report](report/ROUTING_REPORT.md).

## Compare five flows · 27 December 2026

Each row includes only trials where the same request succeeded both directly and through Nym. The two columns are medians for that row’s matched trials. Setup is timed separately. A valid HTTP 402 is the intended result of an unsigned price check.

| Request | Pairs | Direct median | Nym median | Trials |
|---|---:|---:|---:|---|
| IP echo | 5 | 332 ms | 11,414 ms | A2, B2, F1–F3 |
| x402 challenge | 5 | 384 ms | 22,002 ms | A2, B2, F1–F3 |
| BSC chain ID | 3 | 342 ms | 37,189 ms | F1–F3 |
| BSC block number | 3 | 87 ms | 1,035 ms | F1–F3 |
| Merchant catalog | 4 | 397 ms | 43,169 ms | A2, F1–F3 |

Open **Compare medians** in the [browser replay](demo/replay.html). The table spans all six configurations. Select **B1**, **B2** and **F1** to compare the underlying trials. Each selection links to its redacted JSON. The replay uses saved measurements and opens no new tunnel.

## What changed between trials

- **B1 · setup failed.** Two WebSockets opened, but the tunnel never became ready. Across all configurations, 16 of 18 tunnels reached the application phase.
- **B2 · partial success.** The echo and x402 challenge worked. The BSC chain check timed out, so the relay skipped the block read. Only five trials returned both an echo and a verified price challenge.
- **F1–F3 · full passes.** We requested entry 2031 and exit 3320, used the official testnet RPC, ran independent requests concurrently and extended the DNS timeout to 20 seconds. In F1, viem read BSC testnet block 150881549 and the merchant catalog listed 53 tools. Several settings changed together, so the experiment cannot attribute success to one change.

**Final batch F** · [Log](report/smoke-2026-12-27T07-50-04-068Z/live.log) · [Summary](report/smoke-2026-12-27T07-50-04-068Z/summary.json)

| Run | First WSS open ms | Tunnel ready ms | GET 200 ms | HTTP 402 ms | IP changed | BSC 97 via mixnet |
|---|---:|---:|---:|---:|---|---|
| [F1](report/smoke-2026-12-27T07-50-04-068Z/run-1.json) | 2,368 | 9,012 | 25,637 | 39,284 | Yes | 150881549 |
| [F2](report/smoke-2026-12-27T07-50-04-068Z/run-2.json) | 2,009 | 7,630 | 11,414 | 20,862 | Yes | 150881805 |
| [F3](report/smoke-2026-12-27T07-50-04-068Z/run-3.json) | 1,866 | 7,365 | 10,883 | 25,369 | Yes | 150881943 |

Median setup time was **7,630 ms** for F1–F3 and **10,193 ms** for all 16 ready tunnels. The first request can include DNS, TCP and TLS setup. The paired timings describe a small sample and do not predict future availability.

Numbers are milliseconds from independent cold starts on Windows x64 using Node 24.22.3, @nymproject/mix-fetch 3.1.2 and @nymproject/mix-tunnel 0.3.7. The first batch used setup socket events. Later batches also recorded WebSocket open events on port 9001. A socket opening alone does not establish a functioning tunnel. The [full attempt table](report/ROUTING_REPORT.md#2-source-ip-and-per-run-evidence) keeps the failures and the direct comparisons.

The merchant's first offer advertised `exact`, `eip155:8453`, and `2000` atomic units. This is a Base quote. The BNB integration uses BSC testnet chain 97 for read-only RPCs. We sent no payment and received no transaction hash. The [release suite](report/release.tap) passed all 22 tests. The [initial test log](report/tests.txt) covers 19 checks. The [three replay tests](tests/replay.test.mjs) also verify matched medians against raw trial data, reject incomplete pairs and exercise the trial selector.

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
