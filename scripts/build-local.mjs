// Keep the release build byte-for-byte reproducible. For local playback, the
// film, evidence and report should also work on a disconnected computer.
import './build-pages.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const repo = 'https://github.com/minikwave/bnb-nym-x402-relay';
const pages = 'https://minikwave.github.io/bnb-nym-x402-relay/video/';
for (const [path, report] of [['site/index.html', '../report/ROUTING_REPORT.md'],
  ['site/video/index.html', '../../report/ROUTING_REPORT.md']]) {
  const html = readFileSync(path, 'utf8')
    .replace('href="' + pages + '" id="video"', 'href="./video/index.html" id="video"')
    .replace(repo + '/tree/evidence/20261231-integration', repo)
    .replace(/https:\/\/github\.com\/minikwave\/bnb-nym-x402-relay\/blob\/[a-f0-9]{40}\/report\/ROUTING_REPORT\.md/, report);
  assert.ok(html.includes('href="' + report + '"'), 'Local report link missing');
  if (path === 'site/index.html') assert.ok(html.includes('href="./video/index.html" id="video"'));
  writeFileSync(path, html);
}
console.log('Open site/index.html for local playback. Select Watch 2 min to play the bundled film.');
