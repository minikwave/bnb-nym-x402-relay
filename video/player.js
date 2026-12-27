const captions = [[0.0, 4.42, "How much time does an agent trade for IP privacy?"], [4.5, 9.52, "x402 Mixnet Relay routes BSC testnet reads and price requests through Nym."], [9.6, 14.82, "We tried six configurations across 18 runs. The final three passed every check."], [14.9, 18.02, "Open the table to compare five kinds of requests."], [18.1, 22.22, "A pair counts only when both routes worked in the same trial."], [22.3, 26.92, "Five IP checks had a median of 332 ms directly and 11.414 seconds via Nym."], [27.0, 31.52, "The median wait for a price challenge through Nym was 22 seconds."], [31.6, 37.12, "For block reads, the median was about a second. These timings exclude tunnel setup."], [37.2, 40.42, "Why keep the failed trials? Look at B1."], [40.5, 44.82, "Setup failed before the tunnel was ready."], [44.9, 48.92, "B2 opened a tunnel in just under 12 seconds."], [49.0, 55.12, "The merchant responded, but the chain check timed out. A working tunnel alone was not enough."], [55.2, 59.12, "For F, we chose preferred nodes and the official RPC."], [59.2, 64.92, "We also ran requests in parallel and allowed more time for DNS. F1 was ready in nine seconds."], [65.0, 70.22, "The echo service saw a different source IP. We withheld both addresses."], [70.3, 75.22, "The relay checked for new direct connections during the application phase."], [75.3, 79.92, "The IP check returned HTTP 200 on both routes."], [80.0, 84.92, "HTTP 402 was the price challenge we wanted. The merchant offered payment on Base."], [85.0, 89.92, "Both headers had the same fingerprint. The relay stopped before signing or paying."], [90.0, 95.72, "The separate BSC testnet read returned block 150,881,549 on chain 97."], [95.8, 98.42, "Could we repeat the result?"], [98.5, 103.52000000000001, "F2 passed all five checks."], [103.6, 109.92, "So did F3. All three runs in the final group passed. Earlier trials show where the relay can fail."], [110.0, 115.32, "Each run links to its own evidence. Inspect the timing and the redacted IP comparison."], [115.4, 119.92, "Compare all 18 trials without a wallet."]];
'use strict';
const video = document.querySelector('video');
const launch = document.querySelector('.launch');
const chapters = [...document.querySelectorAll('[data-start]')];
const nav = document.querySelector('.outline');
const reading = document.querySelector('.reading');
function update() {
  const line = captions.find(([a,b]) => video.currentTime >= a && video.currentTime < b);
  reading.hidden = video.currentTime === 0 || video.ended;
  if (line && reading.textContent !== line[2]) reading.textContent = line[2];
  const playing = chapters.filter(b => Number(b.dataset.start) <= video.currentTime).at(-1);
  for (const b of chapters) {
    if (playing === b) b.setAttribute('aria-current','time');
    else b.removeAttribute('aria-current');
  }
}
function start(time) {
  if (typeof time === 'number') video.currentTime = time;
  video.play().catch(() => { launch.hidden = true; });
}
launch.addEventListener('click', () => {
  start(video.ended ? 0 : undefined);
  video.focus({preventScroll:true});
});
video.addEventListener('play', () => { launch.hidden = true; });
video.addEventListener('ended', () => { launch.hidden = false; });
video.addEventListener('error', () => { launch.hidden = true; });
for (const button of chapters) button.addEventListener('click', () => {
  start(Number(button.dataset.start));
  if (video.getBoundingClientRect().top < 0) video.scrollIntoView({block:'center'});
});
video.addEventListener('timeupdate', update);
video.addEventListener('seeked', update);
update();
nav.hidden = false;
launch.hidden = !!video.error || !video.paused;
