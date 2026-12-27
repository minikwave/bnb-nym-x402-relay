const captions = [[0.0, 4.42, "A BNB Chain agent checks a price through the Nym mixnet."], [4.5, 8.92, "An API can see an agent’s IP address before the agent pays for anything."], [9.0, 13.42, "We recorded 18 trials with BSC reads and unsigned price requests."], [13.5, 20.32, "Start with B1. Setup failed before the tunnel was ready."], [20.4, 25.52, "In B2, the tunnel opened in 11.976 seconds. Did the requests get through?"], [25.6, 30.82, "The IP check returned HTTP 200. The price request also reached the merchant."], [30.9, 36.12, "But the BSC chain check timed out. An open tunnel alone tells us very little."], [36.2, 39.12, "Now try F1, our final configuration."], [39.2, 43.92, "Two secure WebSockets opened on port 9001. The tunnel was ready in 9.012 seconds."], [44.0, 48.92, "The echo service saw a different IP address. The report withholds both addresses."], [49.0, 54.72, "The trade-off is time. The echo took 25.6 seconds through Nym and 444 milliseconds directly."], [54.8, 59.92, "The next call returned HTTP 402 on both routes. That’s the price challenge we wanted."], [60.0, 64.32, "The merchant sent a payment request. Our relay stopped before signing."], [64.4, 68.92, "The two response headers had the same SHA-256 digest."], [69.0, 72.52, "Let’s open the saved JSON for this trial."], [72.6, 76.92, "The merchant asked for an exact payment on Base."], [77.0, 81.72, "The paymentSent field is false. No money changed hands."], [81.8, 86.92, "We checked BNB Smart Chain separately. The RPC returned testnet chain ID 97."], [87.0, 91.72, "The relay then read block 150,881,549. The direct check ran later."], [91.8, 95.02000000000001, "Could we repeat the full run?"], [95.1, 99.72, "F2 passed all five checks with the same settings."], [99.8, 104.62, "So did F3. Its tunnel opened in 7.365 seconds."], [104.7, 109.92, "The direct request was still faster. You can compare each call side by side."], [110.0, 115.32, "Three complete passes out of 18 attempts. Every trial is available for inspection."], [115.4, 119.92, "Explore the recorded trials without a wallet."]];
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
