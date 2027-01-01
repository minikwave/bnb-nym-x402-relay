// Run at the repository root. Only the browser assets and public examples are copied.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import { build, buildJanuary, januaryFile } from '../demo/build-replay.mjs';
const out = 'site';
if (existsSync(out)) throw new Error('Use a fresh checkout or move the existing site directory first.');
const read = file => readFileSync(file, 'utf8');
function emit(path, content) {
  const dest = join(out, path);
  mkdirSync(dirname(dest), {recursive:true});
  writeFileSync(dest, content, {flag:'wx'});
}
function forWeb(file) {
  return read('demo/' + file).replaceAll('../report/', './report/').replaceAll('../evidence/', './evidence/');
}
const {rows:runs, evidence} = build();
const januaryReport = read('report/' + januaryFile);
const january = await buildJanuary(JSON.parse(januaryReport));
for (const [name, variable, expected] of [['measurements', 'measurements', runs], ['follow-up', 'evidence', evidence], ['january', 'january', january]]) {
  const generated = read('demo/' + name + '.js').trim();
  const prefix = 'const ' + variable + ' = ';
  assert.ok(generated.startsWith(prefix) && generated.endsWith(';'));
  assert.deepEqual(JSON.parse(generated.slice(prefix.length, -1)), expected, 'Rebuild with node demo/build-replay.mjs');
}
// Only the reviewed one-line follow-up summary is published. No wildcard log copying.
const log = read(evidence.log.slice(3));
assert.match(log.trim(), /^1 [0-9TZ.:-]+ ready_ms=\d+ wss9001=true GET=200 get_ms=\d+ POST=402 header=true BSC97=\d+ PASS$/);
emit('.nojekyll', '');
let index = forWeb('replay.html');
for (const asset of ['measurements.js', 'follow-up.js', 'january.js', 'replay.js', 'replay.css']) {
  const content = forWeb(asset);
  const version = createHash('sha256').update(content).digest('hex').slice(0, 10);
  index = index.replace('"' + asset + '"', '"' + asset + '?v=' + version + '"');
  emit(asset, content);
}
emit('index.html', index);
emit('report/' + januaryFile, januaryReport);
emit(evidence.log.slice(3), log);
emit(evidence.headers.slice(3), read(evidence.headers.slice(3)));
for (const {src} of [...runs,evidence.repeat]) {
  if (!/^\.\.\/report\/smoke-[0-9TZ-]+\/run-[0-9]+\.json$/.test(src)) throw new Error('Unexpected report path');
  const path = src.slice(3);
  const json = read(path);
  JSON.parse(json);
  emit(path, json);
}

/* The reviewed film and chapter data travel with the source. */
if (existsSync('video/demo.mp4')) {
  for (const name of ['index.html', 'player.js', 'style.css', 'poster.png', 'demo.mp4', 'captions.en.srt']) {
    const path = 'video/' + name;
    const bytes = name === 'index.html'
      ? read(path).replaceAll('../demo/replay.html', '../index.html')
      : readFileSync(path);
    emit(path, bytes);
  }
}
