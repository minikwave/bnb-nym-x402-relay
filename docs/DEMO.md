# Nym x402 Mixnet Relay

[Watch the two-minute demo](https://minikwave.github.io/bnb-nym-x402-relay/video/) · [Compare trials](https://minikwave.github.io/bnb-nym-x402-relay/#original) · [English subtitles](../video/captions.en.srt)

How much longer does a BNB Chain agent wait for an unsigned price challenge through Nym? This silent recording shows the [local replay](../demo/replay.html) with English captions. It uses saved measurements and opens no network connections.

## Follow along

| Start | Chapter | Action |
| --- | --- | --- |
| 00:00 | Original 18 | Start on F1. Compare the original 18 attempts with the three attempts in batch F. |
| 00:12 | Paired timings | Open Compare medians. Inspect the IP echo, price challenge and block rows. |
| 00:33 | Two failures | Choose B1 and B2 in Recorded trial. Check setup and the chain ID response. |
| 00:47 | F1 to F3 | Return to F1. Compare the unpaid Base offer with the BSC testnet read. Select F2 and F3. |
| 01:23 | One follow-up | Choose Dec 30 follow-up. Check the separate run and compare HTTP 402 timings. |
| 01:42 | Eight BSC headers | Choose 8 BSC headers. Match both routes to the original trial JSON and the corresponding block. |

## What the replay establishes

Only 3 of 18 attempts passed all five checks, all in batch F. Of the 18, five returned matching challenges on both routes, eleven returned a challenge only on the direct route and two stopped during setup. The [routing report](../report/ROUTING_REPORT.md) explains which trials contribute to each median. The sample is small and several settings changed together.

The [separate repeat](https://minikwave.github.io/bnb-nym-x402-relay/#follow-up) used a new client on December 30. Its [run record](../report/smoke-2026-12-30T15-47-03-538Z/run-1.json) confirms the recorded digests matched. The public files omit the raw merchant header and IP addresses. There was no signature or payment.

The [eight headers](https://minikwave.github.io/bnb-nym-x402-relay/#blocks) cover four trials with two BSC testnet reads each. The [saved comparison](../report/bsc-headers.json) checks historical blocks. It cannot authenticate the route or the merchant response.

## English transcript

**00:00 · Original 18**

Can a BNB Chain agent check a price through Nym? How long does it take? We tested six configurations. Only three of the 18 original attempts passed all five checks.

**00:12 · Paired timings**

Open Compare medians. Five IP checks worked on both routes. The medians were 332 ms direct and 11.414 s via Nym. For five matched price challenges, the median rose from 384 ms to 22 seconds through Nym. Block reads took about a second via Nym. These times exclude tunnel setup. Close the table.

**00:33 · Two failures**

Choose B1. Two WebSockets opened, but the tunnel never came up. Now check B2. The merchant returned a price. The BSC chain check timed out, so the relay skipped the block read.

**00:47 · F1 to F3**

Switch to F1. We changed several settings together. The F1 tunnel was ready in nine seconds. The echo service saw a different IP address. Both addresses are withheld. HTTP 402 was the expected price challenge. The merchant quoted Base. The relay never paid. The separate BSC testnet query returned chain 97 and block 150,881,549 through Nym. Check F2. All five checks passed. Try F3. F3 passed too. That makes three out of three for the final configuration.

**01:23 · One follow-up**

Open the follow-up. On December 30 we repeated F once. This run stays outside the original 18 and their medians. The new tunnel took 8.912 seconds to open. All five checks passed. Both routes returned HTTP 402 with matching digests. Nym took 14.4 seconds. Direct took 336 ms.

**01:42 · Eight BSC headers**

Open 8 BSC headers. Four trials each have two block reads, one through Nym and one direct. The repeat read block 151,519,800 through Nym. The direct read was two blocks ahead. A second endpoint confirmed all eight blocks. It cannot verify which route the agent used.
