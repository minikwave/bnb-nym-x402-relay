const captions = [[0, 5.92, "Can a BNB Chain agent check a price through Nym? How long does it take?"], [6, 11.92, "We tested six configurations. Only three of the 18 original attempts passed all five checks."], [12, 13.92, "Open Compare medians."], [14, 19.92, "Five IP checks worked on both routes. The medians were 332 ms direct and 11.414 s via Nym."], [20, 25.92, "For five matched price challenges, the median rose from 384 ms to 22 seconds through Nym."], [26, 30.92, "Block reads took about a second via Nym. These times exclude tunnel setup."], [31, 32.92, "Close the table."], [33, 34.92, "Choose B1."], [35, 38.92, "Two WebSockets opened, but the tunnel never came up."], [39, 40.92, "Now check B2."], [41, 46.92, "The merchant returned a price. The BSC chain check timed out, so the relay skipped the block read."], [47, 48.92, "Switch to F1."], [49, 53.92, "We changed several settings together. The F1 tunnel was ready in nine seconds."], [54, 58.92, "The echo service saw a different IP address. Both addresses are withheld."], [59, 64.92, "HTTP 402 was the expected price challenge. The merchant quoted Base. The relay never paid."], [65, 70.92, "The separate BSC testnet query returned chain 97 and block 150,881,549 through Nym."], [71, 72.92, "Check F2."], [73, 75.92, "All five checks passed."], [76, 77.92, "Try F3."], [78, 82.92, "F3 passed too. That makes three out of three for the final configuration."], [83, 84.92, "Open the follow-up."], [85, 90.92, "On December 30 we repeated F once. This run stays outside the original 18 and their medians."], [91, 95.92, "The new tunnel took 8.912 seconds to open. All five checks passed."], [96, 101.92, "Both routes returned HTTP 402 with matching digests. Nym took 14.4 seconds. Direct took 336 ms."], [102, 103.92, "Open 8 BSC headers."], [104, 108.92, "Four trials each have two block reads, one through Nym and one direct."], [109, 113.92, "The repeat read block 151,519,800 through Nym. The direct read was two blocks ahead."], [114, 119.92, "A second endpoint confirmed all eight blocks. It cannot verify which route the agent used."]];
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
