// Run from demo/ or pass an explicit report directory for an offline rebuild.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {batch, verify} from '../scripts/audit-batch.mjs';

// Pin the published sample. A fresh smoke run must never silently change the medians.
const groups = [
  'smoke-2026-12-27T07-37-05-643Z', 'smoke-2026-12-27T07-41-00-474Z',
  'smoke-2026-12-27T07-42-41-044Z', 'smoke-2026-12-27T07-44-03-720Z',
  'smoke-2026-12-27T07-47-22-822Z', batch,
];
const followUp='smoke-2026-12-30T15-47-03-538Z';
const flows=['echo','x402','chain','block','catalog'];
function select(raw) {
  return flows.map(k=>{
    const v=raw?.[k];
    if(!v || (k==='block' && !v.ok && !v.ms)) return null;
    return {ms:v.ms,ok:!!v.ok,status:v.status||null,detail:v.error||v.id||v.number||v.tools||null};
  });
}
function summarize(r, id, file) {
  if (!r.finishedUTC && !r.failure) throw Error('Incomplete recording: '+id);
  const h=r.mix?.x402?.paymentRequired, d=r.direct?.x402?.paymentRequired;
  return {id,src:'../report/'+file,
    when:r.startedUTC??null,pass:r.pass===true,setup:r.tunnel?.readyMs??null,
    stage:r.tunnel?.state??'no data',opened:r.opened?.filter(o=>o.origin.endsWith(':9001')).length??null,
    ipChanged:r.source?.differ??null,bypass:r.sockets?.result??'unknown',
    mix:select(r.mix),direct:select(r.direct),
    header:h?.valid ? {sha:h.sha256,network:h.network,version:h.version,same:d?.valid?h.sha256===d.sha256:null}:null};
}

export function build(dir = fileURLToPath(new URL('../report/', import.meta.url))) {
  const load = file => JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const rows = groups.flatMap((folder, i) => [1,2,3].map(n => {
    const file = folder+'/run-'+n+'.json';
    return summarize(load(file), String.fromCharCode(65+i)+n, file);
  }));
  const file = followUp+'/run-1.json';
  const repeat = load(file);
  const proof = load('bsc-headers.json');
  verify([...[1,2,3].map(n=>load(batch+'/run-'+n+'.json')), repeat], proof);
  const evidence = {
    repeat:summarize(repeat, 'Follow-up', file),
    firstWssMs:Math.min(...repeat.opened.filter(o=>o.origin.endsWith(':9001')).map(o=>o.ms)),
    log:'../report/'+followUp+'/live.log',
    headers:'../report/bsc-headers.json',
    verifiedAt:proof.observedUTC,
    blocks:proof.blocks.map(({height,hash,utc})=>({height,hash,utc}))
  };
  return {rows,evidence};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {rows, evidence} = build(process.argv[2]);
  writeFileSync(new URL('measurements.js',import.meta.url),'const measurements = '+JSON.stringify(rows,null,2)+';\n');
  writeFileSync(new URL('follow-up.js',import.meta.url),'const evidence = '+JSON.stringify(evidence,null,2)+';\n');
}
