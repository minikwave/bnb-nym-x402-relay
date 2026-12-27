# Nym x402 Mixnet Relay · two-minute walkthrough

[Watch the recording](https://minikwave.github.io/bnb-nym-x402-relay/video/) · [Open the demo](https://minikwave.github.io/bnb-nym-x402-relay/) · [English subtitles](../video/captions.en.srt)

Five matched IP checks and 18 attempts. The browser replays captured measurements. Opening a row never starts a tunnel or pays a merchant.

## Recording plan

| Start | Chapter | On screen |
| --- | --- | --- |
| 00:00 | The question | Start on F1. Point to the overall count and the final three trials. |
| 00:15 | Paired timings | Open the comparison. Read the IP, price challenge and block rows. Exclude tunnel setup. |
| 00:38 | Partial runs | Close the comparison. Select B1 and B2. Scroll down to the failed chain check. |
| 00:58 | Final settings | Select F1. Show readiness, the redacted IP comparison and the scope of the socket check. |
| 01:20 | Price challenge | Show the Base offer and header comparison, then the separate BSC testnet block read. |
| 01:37 | Three full passes | Select F2 and F3. End on the raw evidence link. |

## English transcript

The captions are embedded in the video. Each timestamp below marks the start of a caption, rounded down to the nearest second.

**00:00** How much time does an agent trade for IP privacy?

**00:04** x402 Mixnet Relay routes BSC testnet reads and price requests through Nym.

**00:09** We tried six configurations across 18 runs. The final three passed every check.

**00:14** Open the table to compare five kinds of requests.

**00:18** A pair counts only when both routes worked in the same trial.

**00:22** Five IP checks had a median of 332 ms directly and 11.414 seconds via Nym.

**00:27** The median wait for a price challenge through Nym was 22 seconds.

**00:31** For block reads, the median was about a second. These timings exclude tunnel setup.

**00:37** Why keep the failed trials? Look at B1.

**00:40** Setup failed before the tunnel was ready.

**00:44** B2 opened a tunnel in just under 12 seconds.

**00:49** The merchant responded, but the chain check timed out. A working tunnel alone was not enough.

**00:55** For F, we chose preferred nodes and the official RPC.

**00:59** We also ran requests in parallel and allowed more time for DNS. F1 was ready in nine seconds.

**01:05** The echo service saw a different source IP. We withheld both addresses.

**01:10** The relay checked for new direct connections during the application phase.

**01:15** The IP check returned HTTP 200 on both routes.

**01:20** HTTP 402 was the price challenge we wanted. The merchant offered payment on Base.

**01:25** Both headers had the same fingerprint. The relay stopped before signing or paying.

**01:30** The separate BSC testnet read returned block 150,881,549 on chain 97.

**01:35** Could we repeat the result?

**01:38** F2 passed all five checks.

**01:43** So did F3. All three runs in the final group passed. Earlier trials show where the relay can fail.

**01:50** Each run links to its own evidence. Inspect the timing and the redacted IP comparison.

**01:55** Compare all 18 trials without a wallet.
