import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { median } from '../src/report.mjs';
import { build } from '../demo/build-replay.mjs';

const read = name => readFileSync(new URL('../demo/' + name, import.meta.url), 'utf8');
const captures = JSON.parse(read('measurements.js').replace(/^const measurements = /, '').trim().replace(/;$/, ''));
const evidence = JSON.parse(read('follow-up.js').replace(/^const evidence = /, '').trim().replace(/;$/, ''));
// Pin the published cohorts so additional smoke runs can be explored locally.
const published = captures.filter(r => /^[A-F][1-3]$/.test(r.id));
const getRaw = r => JSON.parse(read(r.src));
const samples = published.map(r => ({id:r.id, ...getRaw(r)}));

function replay() {
  const elements = new Map();
  const createElement = () => ({
    children: [],
    setAttribute(name,value) { this[name] = value; },
    appendChild(child) { this.children.push(child); },
    replaceChildren() { this.children = []; }
  });
  function getElementById(id) {
    if (!elements.has(id)) elements.set(id, createElement());
    return elements.get(id);
  }
  const window = { location:{ hash:'' }, addEventListener(name,handler) { this[name]=handler; } };
  const compare = runInNewContext(read('replay.js') + '\npairedTimings', {
    measurements:published, evidence, window, document:{ createElement, getElementById }
  });
  return { compare, el:getElementById, navigate(hash) { window.location.hash=hash; window.hashchange(); } };
}

test('The five latency rows use exactly the same trial pairs as the routing report', () => {
  const { compare, el } = replay();
  const rows = el('median-rows').children;
  assert.equal(rows.length, 5);
  for (const [index,key] of ['echo','x402','chain','block','catalog'].entries()) {
    const pairs = samples.filter(r => r.mix?.[key]?.ok && r.direct?.[key]?.ok);
    const actual = compare(published, index);
    assert.equal(rows[index].id, 'median-' + key);
    assert.deepEqual(Array.from(actual.ids), pairs.map(r => r.id));
    assert.equal(actual.direct, median(pairs.map(r => r.direct[key].ms)));
    assert.equal(actual.nym, median(pairs.map(r => r.mix[key].ms)));
  }
  assert.deepEqual(Array.from(rows[0].children, c => c.textContent),
    ['GET · IP echo',5,'332 ms','11,414 ms','A2, B2, F1, F2, F3']);
  assert.match(el('echo-summary').textContent,/332 ms direct.*11\.414 s via Nym/);
});

test('Pairing drops both timings when a route fails or has no measured duration', () => {
  const { compare } = replay();
  const synthetic = (id,direct,nym,ok = true) => ({
    id, direct:[{ok:true,ms:direct}], mix:[{ok,ms:nym}]
  });
  const incomplete = [synthetic('a',1,90000,false),synthetic('b',null,7)];
  const empty = compare(incomplete,0);
  assert.equal(empty.nym,null);
  assert.equal(empty.direct,null);
  const paired = compare([...incomplete,synthetic('c',5,16),synthetic('d',10,14)],0);
  assert.deepEqual(Array.from(paired.ids),['c','d']);
  assert.equal(paired.direct,8);
  assert.equal(paired.nym,15);
});

test('Trial navigation distinguishes setup failure, partial success and a full pass', () => {
  const { el } = replay();
  assert.equal(el('trial').children.length,18);
  assert.equal(published[Number(el('trial').value)].id,'F1');
  assert.match(el('aggregate').textContent,/18 trials.*6 configurations.*16 tunnels.*5 GET.*Batch F passed 3\/3/);
  const before = el('echo-summary').textContent;
  for (const [id,tested,bsc,verdict] of [
    ['B1','No test','—','Incomplete'],
    ['B2','PASS','TIMEOUT','Incomplete'],
    ['F1','PASS','97','Passed']
  ]) {
    el('trial').value = String(published.findIndex(r => r.id === id));
    el('trial').onchange();
    assert.equal(el('bypass').textContent,tested);
    assert.equal(el('rows').children[2].children[1].textContent,bsc);
    assert.equal(el('verdict').textContent,verdict);
    assert.equal(el('echo-summary').textContent,before);
  }
});

test('Published cohorts and the follow-up are rebuilt independently from the saved runs', () => {
  assert.equal(captures.length, 18);
  assert.equal(evidence.repeat.id, 'Follow-up');
  assert.ok(!captures.some(r=>r.src===evidence.repeat.src));
  assert.deepEqual(build(), {rows:captures,evidence});
  assert.match(read(evidence.log), /ready_ms=8912 .* BSC97=151519800 PASS/);
});

test('Follow-up navigation preserves the original selection and paired medians', () => {
  const {el,navigate}=replay();
  const before=el('echo-summary').textContent;
  el('trial').value=String(published.findIndex(r=>r.id==='B1'));
  el('trial').onchange();
  navigate('#follow-up');
  assert.equal(el('nav-follow-up')['aria-current'],'true');
  assert.ok(el('chooser').hidden && el('original-summary').hidden);
  assert.equal(el('repeat-summary').hidden,false);
  assert.equal(el('raw').href,evidence.repeat.src);
  assert.equal(el('live-log').href,evidence.log);
  assert.match(el('ws').textContent,/2,196 ms/);
  assert.equal(el('time').textContent,'8,912 ms');
  assert.equal(el('verdict').textContent,'Passed');
  assert.equal(el('rows').children[0].children[1].children[0].textContent,'9,338 ms');
  assert.equal(el('rows').children[1].children[1].children[0].textContent,'14,400 ms');
  navigate('#original');
  assert.equal(el('verdict').textContent,'Incomplete');
  assert.equal(el('echo-summary').textContent,before);
  assert.equal(el('raw').href,published.find(r=>r.id==='B1').src);
});

test('Each of the eight block headers links to its original trial and matching BscScan height',()=>{
  const {el,navigate}=replay();
  navigate('#blocks');
  assert.ok(el('runs').hidden && !el('block-panel').hidden);
  assert.equal(el('header-log').href,evidence.headers);
  const rows=el('header-rows').children;
  const headers=JSON.parse(read(evidence.headers));
  assert.equal(rows.length,8);
  for (const [index,row] of rows.entries()) {
    const block=headers.blocks[index];
    const run=[...published.slice(-3),evidence.repeat][Math.floor(index/2)];
    const cells=row.children;
    assert.equal(cells[0].children[0].href,run.src);
    assert.equal(cells[1].textContent,index%2?'Direct':'Nym');
    assert.equal(cells[2].children[0].href,block.explorer);
    assert.equal(cells[3].textContent,block.utc.slice(5,19).replace('T',' '));
    assert.equal(cells[4].textContent,block.hash);
    assert.equal(getRaw(run)[index%2?'direct':'mix'].block.number,String(block.height));
  }
});
