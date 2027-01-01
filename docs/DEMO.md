# Nym x402 Mixnet Relay

[Two-minute recording](https://minikwave.github.io/bnb-nym-x402-relay/video/) · [January comparison](https://minikwave.github.io/bnb-nym-x402-relay/#january) · [Jump to 01:20](https://minikwave.github.io/bnb-nym-x402-relay/video/#january) · [English captions](../video/captions.en.srt)

Can an agent check a price over Nym and still get the same response? This silent walkthrough uses the interactive replay with timed highlights and English captions. The network observations were captured before recording. The replay makes no payment or live network request.

## Follow along

| Start | Chapter | Action |
| --- | --- | --- |
| 00:00 | Original 18 | Compare 18 recorded attempts across six client configurations. |
| 00:12 | Paired timings | Open the paired latency table and compare the same requests on both routes. |
| 00:30 | Setup and routing | Switch between B1 and B2. Distinguish gateway setup from successful application requests. |
| 00:46 | Batch F | Select F1. Compare the Base challenge with a read from BSC testnet. |
| 01:02 | December follow-up | Open the December 30 repeat and inspect the eight BSC testnet block headers. |
| 01:20 | January · Auto exit | Compare both January trials. Inspect the automatic exit result and the matching unsigned challenge. |

## What the measurements establish

The [original routing report](../report/ROUTING_REPORT.md) retains all 18 attempts. Three passed every check. Five paired trials contribute to the x402 medians. The [December 30 follow-up](../report/smoke-2026-12-30T15-47-03-538Z/run-1.json) and [eight December headers](../report/bsc-headers.json) remain separate from the [January recheck](../report/recheck-2027-01-01.json).

Both January trials requested entry 2031. The trial requesting exit 3320 reached tunnel readiness, then timed out on the mixnet. The next client let the SDK choose the exit and passed all five flows. Two observations do not establish the cause. The direct control exposes the test client's IP to the services. The observer checks new TCP sockets on one thread. The two routes returned matching payment header fingerprints. The raw header and client IP were not retained.

The price was offered on Base. The [Nym read](https://testnet.bscscan.com/block/151805862) and [direct read](https://testnet.bscscan.com/block/151805866) used BSC testnet. The second RPC can confirm block data. Only the client recorded the route. Neither a payment nor a contract deployment was required.

## English transcript

**00:00 · Original 18**

Can a BNB Chain agent check a price through Nym and get the same offer as a direct request? We tried six configurations. Three of the first 18 attempts passed all five checks.

**00:12 · Paired timings**

Compare only the requests that worked on both routes. Five IP checks matched by trial. The median was 332 ms direct and 11.414 s via Nym. For five paired price checks, the median went from 384 ms direct to 22 seconds through Nym. Now look at the failures.

**00:30 · Setup and routing**

Select B1. Two WebSockets opened. The tunnel never became ready. Select B2. The price arrived, but the chain check timed out. The relay skipped the block read.

**00:46 · Batch F**

Return to F1. The tunnel was ready in 9.012 seconds. The IP echo changed. HTTP 402 is the expected result. The merchant offered a price on Base. The block read used BSC testnet, chain 97.

**01:02 · December follow-up**

Open the December 30 follow-up. A fresh client passed all five checks. We kept this run separate from the original 18. Inspect the block headers. Eight block hashes matched a second RPC. The headers alone cannot prove which route was used.

**01:20 · January · Auto exit**

On January 1, we tried two more clients. Both requested entry 2031. With preferred exit 3320, the tunnel came up but the mixnet requests timed out. Next, the Nym SDK selected the exit. The tunnel was ready in 11.900 seconds. The IP echo changed. The GET returned 200 in 6.273 seconds. The unsigned request returned HTTP 402 in 17.291 seconds. The direct control took 364 milliseconds. Both payment headers had the same SHA-256 fingerprint. The BSC testnet read passed. No payment was signed or sent.
