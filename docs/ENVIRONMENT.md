# Measurement environment

The initial run on 26 December 2026 could reach the topology service over HTTPS but could not open the Nym gateway WebSocket on TCP 9001. A separate [playground](https://nym.com/docs/developers/playground) observation reached tunnel readiness in 33.9 seconds and returned HTTP 200 for an IP echo in 17,141 ms.

The [routing report](../report/ROUTING_REPORT.md) documents the later Node runs on 27 December. The final three attempts each observed a gateway WebSocket, a changed IP, a successful GET, a decoded HTTP 402 offer and BSC testnet RPC responses.

## Reproduction

Use a Node version that supports the socket diagnostics channel, such as Node 24.22. Install the locked dependencies with `npm ci --ignore-scripts`. The live test uses outbound TLS to the published services and the WebSocket port announced by the selected gateway. A network that disallows the gateway connection will fail during setup. For measurements, commands and limitations, see the [README](../README.md).

Only the BSC reads target BNB Chain. The unsigned merchant challenge advertises Base USDC. The test stops before payment and records a redacted IP comparison.
