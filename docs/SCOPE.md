# Scope — what this product is and is not

Track: **Nym — Network Privacy for Wallets, Apps and Agents** (BNB Privacy Hackathon).

## What it is

An agent-side relay that sends its BNB Smart Chain RPC calls and x402 API calls through the
Nym mixnet with `@nymproject/mix-fetch`, plus a generator that produces the 4-part Nym
**Routing Report** proving the routing works.

- Agent (consumer) → x402 paid API (merchant): the paid-call round trip (HTTP 402 payment
  challenge, `PAYMENT-REQUIRED`) is routed through the mixnet.
- Agent → BNB Smart Chain RPC (`eth_blockNumber`, `eth_getBalance`, …): routed through the mixnet.
- Everything else the app contacts is listed in Part 1 of the Routing Report, with a reason
  for every clearnet flow.

## Nym track scope exclusions (declared)

This product does **not** do any of the following:

| Excluded area | Status here |
|---|---|
| Grid trading | Not implemented. |
| MEV-sensitive swaps | Not implemented. No swap or signing flow at all. |
| Bulk uploads | Not implemented. Only small JSON-RPC / JSON API calls. |
| B402 merchant-to-facilitator traffic | Not implemented. The only x402 flow is **agent (consumer) → API (merchant)**; no facilitator is contacted. |
| Onchain address privacy | Not claimed. This product protects network metadata (IP + destinations), not onchain addresses. |

## What stays on the clearnet (and why)

Two flows belong to the tunnel itself and cannot be routed:

1. **nym-api** (`https://validator.nymtech.net`) — topology and exit discovery. The client
   needs the network topology before it can send a packet into the mixnet.
2. **Entry gateway WebSocket** (`wss://<gateway>:9001`) — carries the mixnet packets. The
   gateway sees the client IP address but not the destinations of the requests.

The measurement runner adds a **direct baseline** for the source-IP and latency comparisons.
The negative control is a separate process with one intentional direct request to ipify.
The command-line smoke test uses ipify exclusively. The optional local relay also supports
icanhazip.com and checkip.amazonaws.com as alternate echo services through the same transport.

## What is private, and what is not

| Item | Visible to the destination? | Visible to the exit gateway (IPR)? | Visible to the entry gateway? |
|---|---|---|---|
| Destination IP and port | Yes | Yes | No |
| Request payload (HTTPS) | Yes | No (TLS end-to-end inside the WASM tunnel) | No |
| Client's original IP address | Sees the exit's source IP | Sees mixnet traffic | Sees the client's IP |
| Call timing / volume | Partly | Partly | Partly |

`mixFetch` has no cookies, no HTTP cache, no credential sharing, and is HTTPS-only in
practice (the IPR reads plain HTTP in full). Do not route `http://` URLs.

## Limits

- The first request to a host can include DNS, TCP and TLS. See the [recorded timings](../report/ROUTING_REPORT.md)
  before considering this transport for latency-sensitive work.
- `mixFetch`'s abort `signal` only stops waiting for the response; it does not cancel the
  request inside the tunnel.
