# Prior work & independence from the other BNB Privacy Hackathon submissions

## Prior work (pre-existing assets reused)

| Asset | Owner | What it is | How it is used here |
|---|---|---|---|
| `DoFarmin x402` API (`https://dofarmin-x402-production.up.railway.app`) | DoFarmin | A live x402-priced API catalog (53 tools at the latest snapshot, `/catalog`, `/health`, `/v1/*`). | As the **destination** (the x402 merchant) of the agent → API flows. No code from it is included in this repo. |
| BNB Smart Chain public RPC endpoints | Public | `https://bsc-dataseed.bnbchain.org` (chainId 56), `https://bsc-testnet-rpc.publicnode.com` (chainId 97) | As the **destination** of the BNB RPC flows. |
| `@nymproject/mix-fetch` 3.1.2 (npm) | Nym Technologies | `setupMixTunnel()` + `mixFetch()` — fetch over the Nym mixnet. | The routing transport. |
| `viem` 2.x (npm) | viem | BNB Chain client; `http(url, { fetchFn: mixFetch })` accepts a custom fetch. | Optional typed BNB RPC transport (see `src/viem-adapter.mjs`). |

## What is new (built for this hackathon, 2026-12-26)

- `src/relay.mjs` + `src/relay-server.mjs` — the lightweight relay (BNB RPC + x402 API calls over mixFetch).
- `src/bypass-check.mjs` — `net.client.socket` diagnostics-channel bypass check with `setup` / `app` / `baseline` phases.
- `src/flows.mjs` — the concrete flows used by the Routing Report (BNB RPC, x402 catalog, x402 402 challenge, echo IP).
- `src/report.mjs` + `scripts/run-routing-report.mjs` — the 4-part Routing Report generator and renderer.
- `report/ROUTING_REPORT.md` — the completed four-part report, assembled from redacted JSON by `scripts/summarize-smoke.mjs`.

## Independence from `#1 Quote to Payout` (Zama track)

This is a **separate product**: its own repository (`bnb-nym-x402-relay`), its own demo, and
its own narrative ("agent network-metadata privacy over the Nym mixnet"). It shares no
contracts, deployments, code or data with `Quote to Payout` (the Zama confidential payout
project). The only common thread is the same HackQuest account submitting two distinct
projects; there is no code or asset reuse between them.
