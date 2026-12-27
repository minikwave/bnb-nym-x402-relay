#!/usr/bin/env node
// Environment gate for the Nym bypass check (net.client.socket needs Node
// 22.17.0+ in the 22.x line, 24.2.0+ in the 24.x line, or 25+).

import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nodeSupportsBypassCheck } from '../src/bypass-check.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function version(pkg) {
  const p = resolve(ROOT, 'node_modules', pkg, 'package.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).version : null;
}

const node = process.versions.node;
const supported = nodeSupportsBypassCheck(node);
const mixFetch = version('@nymproject/mix-fetch');
const mixTunnel = version('@nymproject/mix-tunnel');

console.log(JSON.stringify({ node, platform: process.platform, arch: process.arch, bypassCheckSupported: supported, mixFetch, mixTunnel }, null, 2));

if (!supported) {
  console.error(`Node.js ${node}: net.client.socket does not publish every socket. Use 22.17.0+ or 24.2.0+.`);
  process.exit(2);
}
if (!mixFetch) {
  console.error('@nymproject/mix-fetch is not installed. Run: npm ci');
  process.exit(2);
}
console.log('OK: Node.js supports the net.client.socket bypass check and @nymproject/mix-fetch is installed.');
