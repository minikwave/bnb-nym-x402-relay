const captions = [[0, 5.92, "Can a BNB Chain agent check a price through Nym and get the same offer as a direct request?"], [6, 11.92, "We tried six configurations. Three of the first 18 attempts passed all five checks."], [12, 15.92, "Compare only the requests that worked on both routes."], [16, 21.92, "Five IP checks matched by trial. The median was 332 ms direct and 11.414 s via Nym."], [22, 27.92, "For five paired price checks, the median went from 384 ms direct to 22 seconds through Nym."], [28, 29.92, "Now look at the failures."], [30, 31.92, "Select B1."], [32, 37.92, "Two WebSockets opened. The tunnel never became ready."], [38, 39.92, "Select B2."], [40, 45.92, "The price arrived, but the chain check timed out. The relay skipped the block read."], [46, 47.92, "Return to F1."], [48, 52.92, "The tunnel was ready in 9.012 seconds. The IP echo changed."], [53, 57.92, "HTTP 402 is the expected result. The merchant offered a price on Base."], [58, 61.92, "The block read used BSC testnet, chain 97."], [62, 64.92, "Open the December 30 follow-up."], [65, 70.92, "A fresh client passed all five checks. We kept this run separate from the original 18."], [71, 73.92, "Inspect the block headers."], [74, 79.92, "Eight block hashes matched a second RPC. The headers alone cannot prove which route was used."], [80, 84.92, "On January 1, we tried two more clients."], [85, 91.92, "Both requested entry 2031. With preferred exit 3320, the tunnel came up but the mixnet requests timed out."], [92, 97.92, "Next, the Nym SDK selected the exit. The tunnel was ready in 11.900 seconds."], [98, 103.92, "The IP echo changed. The GET returned 200 in 6.273 seconds."], [104, 109.92, "The unsigned request returned HTTP 402 in 17.291 seconds. The direct control took 364 milliseconds."], [110, 114.92, "Both payment headers had the same SHA-256 fingerprint."], [115, 119.92, "The BSC testnet read passed. No payment was signed or sent."]];
'use strict';
const video = document.querySelector('video');
const launch = document.querySelector('.launch');
const chapters = [...document.querySelectorAll('[data-start]')];
const nav = document.querySelector('.outline');
const reading = document.querySelector('.reading');
function update() {
  const line = captions.find(([a,b]) => video.currentTime >= a && video.currentTime < b);
  reading.hidden = video.currentTime === 0 || video.ended;
  const text = line ? line[2] : '';
  if (reading.textContent !== text) reading.textContent = text;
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

// A shared chapter link seeks to the comparison without starting playback.
function cueJanuary() {
  if (location.hash !== '#january' || video.readyState < 1) return;
  video.currentTime = Number(document.querySelector('[data-chapter="january"]').dataset.start);
  update();
}
video.addEventListener('loadedmetadata', cueJanuary, {once:true});
window.addEventListener('hashchange', cueJanuary);
cueJanuary();
