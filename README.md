# x402 Mixnet Relay

**[Compare recorded trials](https://minikwave.github.io/bnb-nym-x402-relay/)** · **[Watch the two-minute demo](https://minikwave.github.io/bnb-nym-x402-relay/video/)** · [Four-part routing report](report/ROUTING_REPORT.md)

A BNB Chain agent can ask for a price through Nym before deciding whether to pay. This demo compares unsigned x402 challenges and read-only BSC testnet calls over the mixnet and a direct connection.

**January 1, 2027** · [Compare both exits](https://minikwave.github.io/bnb-nym-x402-relay/#january) · [Watch from 01:20](https://minikwave.github.io/bnb-nym-x402-relay/video/#january) · [Inspect the JSON](report/recheck-2027-01-01.json)

## Reproduce with one checkout

Use Node.js 24 LTS and npm. The commands work in PowerShell and POSIX shells. No wallet, API key, environment file or branch switch is required.

```sh
git clone --depth 1 --single-branch https://github.com/minikwave/bnb-nym-x402-relay.git
cd bnb-nym-x402-relay
node scripts/build-local.mjs
node scripts/audit-batch.mjs --challenges
node scripts/audit-batch.mjs
node scripts/audit-recheck.mjs
```

**Offline replay.** Open `site/index.html`. Choose **Original 18**, **Dec 30 follow-up**, **8 BSC headers** and **Jan 1 recheck**. **Watch 2 min** plays the included MP4 with English captions. The December follow-up starts at 01:02. The January comparison starts at 01:20. You can also open [the replay](demo/replay.html) and [the film](video/index.html) separately. The [chapter guide](docs/DEMO.md) describes each step.

| Check | What to look for |
| --- | --- |
| Original 18 | Five paired HTTP 402 responses, eleven direct-only challenges and two setup failures. Three runs passed all five flows. Only successful pairs contribute to each latency row. |
| [Dec 30 follow-up](report/smoke-2026-12-30T15-47-03-538Z/run-1.json) | New client, separate sample. WSS opened at 2,196 ms. The tunnel was ready at 8,912 ms. GET 200 took 9,338 ms and HTTP 402 took 14,400 ms. [One-line log](report/smoke-2026-12-30T15-47-03-538Z/live.log) |
| [Eight block headers](report/bsc-headers.json) | Two BSC testnet reads each for F1–F3 and the separate follow-up. The audit checks block times against trial windows. |
| [Jan 1 recheck](report/recheck-2027-01-01.json) | Preferred exit 3320 timed out after setup. A second client let the SDK select the exit and passed all five checks. |

The x402 merchant offered `2000` atomic units on Base (`eip155:8453`). BSC testnet, chain 97, supplied the block reads. The public records contain a SHA-256 fingerprint and selected fields. The raw payment header and payee were omitted, so the offline audit cannot regenerate the original digest or authenticate the merchant. [Review the checks](scripts/audit-batch.mjs).

**Independent block check.** Run `node scripts/audit-batch.mjs --live` to compare all eight stored hashes and timestamps with a second BSC testnet RPC. This command only checks block history. It does not open a Nym tunnel or measure routing.

**New Nym measurement.** A live trial contacts the public services through Nym and then directly as a control. The direct requests expose your IP to those services. The runner sends a fixed unsigned request, stops at HTTP 402 and reads only BSC testnet. It uses no funds. Install the locked dependencies and run one cold client with preferred entry 2031 and an SDK-selected exit.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check:node
npm test
npm run smoke:auto
```

- The smoke check requires a WSS 9001 open event during setup, a ready tunnel through the application phase, a changed echo IP, zero new observed application TCP connections, two matching unsigned x402 challenges, two chain 97 block reads and valid catalogs.
- Read `report/smoke-<UTC>/run-1.json` and `live.log`. `matchingChallenge` compares the redacted offers and header fingerprints from the two routes. `failed` lists missed checks. Any incomplete attempt returns a nonzero exit code. A ready tunnel or direct HTTP 402 alone cannot pass.
- To request the December F settings instead, run `npm run smoke:one`. It selects preferred entry 2031 and preferred exit 3320. A new measurement can take several minutes. Gateway availability, routing and latency can change.

## January 1 recheck · video at 01:20

[Redacted measurements and three block headers](report/recheck-2027-01-01.json) · [Verification code](scripts/audit-recheck.mjs)

| Preferred exit | First WSS 9001 | Tunnel ready | Mixnet GET | Mixnet x402 | Direct x402 | Result |
| --- | ---: | ---: | --- | --- | --- | --- |
| 3320 | 1,914 ms | 9,815 ms | Timeout | Timeout | 402 in 399 ms | Incomplete |
| SDK selection | 1,985 ms | 11,900 ms | 200 in 6,273 ms | 402 in 17,291 ms | 402 in 364 ms | Passed |

The second client observed a different echo IP and zero new application TCP connections. Both 1,908-byte challenge headers had the same SHA-256 fingerprint. The mixnet read [block 151805862](https://testnet.bscscan.com/block/151805862) and the direct client read [151805866](https://testnet.bscscan.com/block/151805866). The earlier timeout still has a [direct control](https://testnet.bscscan.com/block/151805073). Two observations cannot establish why the preferred route timed out.

`node scripts/audit-recheck.mjs` checks that **one incomplete attempt and one pass** agree with their evidence. Add `--live` to compare the three January block hashes and times with a second BSC testnet RPC. A successful audit means the records agree, including the timeout. Use the smoke commands for new Nym measurements. Both measurements ran on Windows with Node 24.22.1. No payment was signed or sent.

## Original measurements · 27 December 2026

A BNB Chain agent reveals its IP address when it requests a price. This read-only relay sends BSC testnet queries and an unsigned x402 request through Nym. The merchant returns a price challenge. The agent stops before payment.

**Five paired IP checks showed a different source address via Nym.** The median echo took **332 ms directly** and **11.414 s through Nym**. Only the final configuration passed every check, in **3 of 3** attempts. Across the entire experiment, **3 of 18** attempts passed.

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

The merchant's first offer advertised `exact`, `eip155:8453`, and `2000` atomic units. This is a Base quote. The BNB integration uses BSC testnet chain 97 for read-only RPCs. We sent no payment and received no transaction hash. The [replay tests](tests/replay.test.mjs) exercise the trial selector and paired medians. The [live verdict tests](tests/smoke-verdict.test.mjs) check failures offline, including changed headers and unexpected sockets.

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

## Additional measurement options

The socket observer needs Node 22.17+ in the 22.x line or Node 24.2+. Allow outbound TLS on 443 and WSS on 9001. The scripts use the Node SDK.

`npm run smoke` or `bash scripts/live_smoke.sh` starts three independent clients using the F profile. Each client disconnects before the next starts. This can take several minutes. Local smoke folders stay out of Git. `node scripts/summarize-smoke.mjs` reproduces the original A–F report even after additional runs.

| Option | Effect |
|---|---|
| No flags | Use the complete final batch F configuration. The same profile applies with `--single` alone. Other combinations select only the requested options. |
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

From a fresh checkout run `node scripts/build-pages.mjs` to produce the published Pages files. `node scripts/build-local.mjs` uses the same builder and changes navigation links in the two HTML pages for local viewing. Both write to `site/` and refuse to replace an existing directory. Use one builder per checkout. The browser data builder `node demo/build-replay.mjs` uses the 18 original attempts, the December 30 follow-up and the two January 1 runs. Each set stays separate.
