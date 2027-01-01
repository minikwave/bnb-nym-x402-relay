import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {buildJanuary, januaryFile} from '../demo/build-replay.mjs';
import {readRecheck} from '../scripts/audit-recheck.mjs';

const read = file => readFileSync(new URL('../demo/'+file, import.meta.url), 'utf8');
const html = read('replay.html');

// Load the scripts from the playback page in their real order, without a server.
function replay(hash = '#january') {
  const createElement = () => ({
    children: [],
    setAttribute(name, value) { this[name] = value; },
    appendChild(child) { this.children.push(child); },
    replaceChildren() { this.children = []; }
  });
  const elements = new Map(Array.from(html.matchAll(/ id="([^"]+)"/g), ([,id]) => [id,createElement()]));
  const el = id => elements.get(id);
  const window = {location:{hash}, addEventListener(name, handler) { this[name] = handler; }};
  const scripts = Array.from(html.matchAll(/<script defer src="([^"]+)"/g), ([,file]) => read(file));
  runInNewContext(scripts.join('\n'), {window, document:{createElement,getElementById:el}});
  return {el, navigate(hash) { window.location.hash = hash; window.hashchange(); }};
}

test('the published January data comes from the checked pair of recordings', async () => {
  const built = await buildJanuary(readRecheck());
  assert.equal(built.src, '../report/'+januaryFile);
  assert.equal(read('january.js'), 'const january = '+JSON.stringify(built,null,2)+';\n');
  const changed = readRecheck();
  changed.captures[1].mix.x402.paymentSent = true;
  await assert.rejects(buildJanuary(changed), assert.AssertionError);
  const missingTime = readRecheck();
  missingTime.captures[0].mix.echo.ms = null;
  await assert.rejects(buildJanuary(missingTime), assert.AssertionError);
});

test('the January deep link shows the failed route alongside the successful one', () => {
  const {el} = replay();
  assert.match(html, /href="#january"/);
  assert.equal(el('nav-january')['aria-current'], 'true');
  assert.equal(el('january-panel').hidden, false);
  assert.ok(el('chooser').hidden && el('runs').hidden && el('block-panel').hidden);
  assert.equal(el('january-pinned-verdict').textContent, 'TIMEOUT');
  assert.equal(el('january-auto-verdict').textContent, 'PASS');
  const rows = el('january-rows').children;
  const pair = index => rows[index].children.slice(1).map(cell => cell.textContent);
  assert.deepEqual(pair(0), ['1,914 ms','1,985 ms']);
  assert.deepEqual(pair(1), ['9,815 ms','11,900 ms']);
  assert.deepEqual(pair(2), ['Unknown','Changed']);
  assert.deepEqual(pair(3), [0,0]);
  assert.deepEqual(pair(4), ['TIMEOUT',200]);
  assert.deepEqual(pair(5), ['TIMEOUT',402]);
  assert.equal(rows[5].children[1].children[0].textContent, '95,002 ms');
  assert.equal(rows[5].children[2].children[0].textContent, '17,291 ms');
  assert.deepEqual(pair(6), ['TIMEOUT',97]);
  assert.equal(rows[7].children[1].textContent, 'Skipped');
  assert.deepEqual(pair(8), ['TIMEOUT','69 tools']);
});

test('the Base quote and BSC explorer links point to the right evidence', () => {
  const {el} = replay();
  const {captures, blocks} = readRecheck();
  assert.equal(el('january-raw').href, '../report/'+januaryFile);
  assert.match(el('january-network').textContent, /BASE.*eip155:8453/);
  assert.match(el('january-offer').textContent, /2,000 atomic units.*No payment was signed or sent/);
  assert.equal(el('january-digest').textContent, captures[1].mix.x402.paymentRequired.sha256);
  const [preferred, auto] = el('january-controls').children;
  assert.equal(preferred.children[1].textContent, '399 ms');
  assert.equal(auto.children[1].textContent, '364 ms');
  const mix = el('january-rows').children[7];
  for (const [index,row] of [preferred,mix,auto].entries()) {
    const link = row.children[2].children[0];
    assert.equal(link.href, blocks[index].explorer);
    assert.equal(link.textContent, blocks[index].height+' ↗');
  }
});

test('switching between cohorts preserves the December selection, medians and headers', () => {
  const {el,navigate} = replay('');
  assert.equal(el('january-panel').hidden, true);
  const median = el('echo-summary').textContent;
  el('trial').value = '3';
  el('trial').onchange();
  const selected = el('raw').href;
  navigate('#january');
  navigate('#blocks');
  assert.equal(el('header-rows').children.length, 8);
  navigate('#follow-up');
  assert.equal(el('time').textContent, '8,912 ms');
  navigate('#january');
  assert.equal(el('january-rows').children.length, 9);
  assert.equal(el('january-controls').children.length, 2);
  navigate('#original');
  assert.equal(el('january-panel').hidden, true);
  assert.equal(el('trial').children.length, 18);
  assert.equal(el('raw').href, selected);
  assert.equal(el('echo-summary').textContent, median);
});
