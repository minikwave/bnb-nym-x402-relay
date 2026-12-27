# Two-minute video script

Use the [saved replay](../demo/replay.html), a local terminal and the [routing report](../report/ROUTING_REPORT.md). Pre-run the smoke test before recording. Do not display the SDK console, a wallet, credentials or a real source IP.

| Time | On screen | Narration |
|---|---|---|
| 00:00–00:15 | Show the architecture diagram. Trace the agent and the two destination branches. | “Before a BNB agent pays for a single API call, two services can already see its IP address. We built a local relay to route those requests through Nym and check what changed.” |
| 00:15–00:32 | Show the live-smoke command and switch to the dated recording of the results. Keep a ‘Recorded run’ label visible. | “One command starts three new clients. The SDK downloads its topology and opens a secure WebSocket to a gateway. We time the full setup separately from each HTTP request.” |
| 00:32–00:52 | Open the B2 JSON. Show opened, tunnel, mix.echo and source. | “This run reached ready in about twelve seconds. The echo request returned HTTP 200 in another nine. We repeated that request directly at the end. The two addresses differed, and the report replaces both with examples.” |
| 00:52–01:12 | Show mix.x402.paymentRequired and its direct counterpart. | “Here’s the merchant’s real response. HTTP 402 is the expected price challenge. The decoded offer says version two, exact payment, on Base. Compare the fingerprints of the two headers. We never signed a payment or called a facilitator.” |
| 01:12–01:32 | Show the BSC evidence and the full attempt table. | “Run F1 confirmed chain ninety-seven, then viem returned block 150881549. You can see the direct control alongside the mixnet reading. A gateway can connect even when a later request times out. That’s why the table preserves unsuccessful attempts and labels which calls actually returned.” |
| 01:32–01:50 | Open the detector table and negative-control log side by side. | “We watched new TCP connections during the app phase. To test the detector, we sent a separate direct request. It correctly flagged the echo service. Reused sockets and other threads are outside this check.” |
| 01:50–02:00 | Show the paired latency table and the clickable replay. | “The trade-off is visible here. Compare the delay for each call, inspect the evidence, and rerun it without a wallet.” |

The relay supports read-only calls and never sends a paid retry.
