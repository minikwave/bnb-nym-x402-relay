// Run from demo/ or pass an explicit report directory for an offline rebuild.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {recordings, auditChallenges, verify} from '../scripts/audit-batch.mjs';
import {checkRecheck} from '../scripts/audit-recheck.mjs';

const flows=['echo','x402','chain','block','catalog'];
const reports = fileURLToPath(new URL('../report/', import.meta.url));
export const januaryFile = 'recheck-2027-01-01.json';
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

export function build(dir = reports) {
  const load = file => JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const cohort = recordings(load);
  auditChallenges(cohort);
  const rows = cohort.original.map(({raw,id,file}) => summarize(raw,id,file));
  const {raw:repeat, file} = cohort.repeat;
  const proof = load('bsc-headers.json');
  verify([...cohort.original.slice(-3).map(r => r.raw), repeat], proof);
  const evidence = {
    repeat:summarize(repeat, 'Follow-up', file),
    firstWssMs:Math.min(...repeat.opened.filter(o=>o.origin.endsWith(':9001')).map(o=>o.ms)),
    log:'../report/'+file.replace('run-1.json','live.log'),
    headers:'../report/bsc-headers.json',
    verifiedAt:proof.observedUTC,
    blocks:proof.blocks.map(({height,hash,utc})=>({height,hash,utc}))
  };
  return {rows,evidence};
}

// Keep this two-run comparison out of the original medians and December headers.
export async function buildJanuary(record) {
  const {attempts} = await checkRecheck(record);
  const [pinned, auto] = record.captures;
  assert.equal(pinned.source.differ, null);
  for (const key of ['echo','x402','chain','catalog']) {
    assert.equal(pinned.mix[key].error, 'TIMEOUT');
    assert.equal(pinned.mix[key].ok, false);
  }
  assert.equal(pinned.mix.block.ms, null);
  const runs = record.captures.map((run, index) => {
    const opens = run.opened.filter(o => o.origin.startsWith('wss://') && o.origin.endsWith(':9001'));
    const firstWssMs = Math.min(...opens.map(o => o.ms));
    const mix = select(run.mix);
    for (const ms of [firstWssMs, run.direct.x402.ms, ...mix.filter(Boolean).map(f => f.ms)]) {
      assert.ok(Number.isSafeInteger(ms) && ms > 0);
    }
    return {
      exit:run.preferredExit, pass:attempts[index].pass, firstWssMs,
      readyMs:run.tunnel.readyMs, ipChanged:run.source.differ, appSockets:run.sockets.byPhase.app,
      mix, directMs:run.direct.x402.ms, directBlock:run.direct.block.number
    };
  });
  const {version, network, amount, sha256} = auto.mix.x402.paymentRequired;
  return {src:'../report/'+januaryFile, entry:auto.preferredEntry, runs,
    offer:{version, network, amount, sha256}};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {rows, evidence} = build(process.argv[2]);
  const january = await buildJanuary(JSON.parse(readFileSync(join(process.argv[2] ?? reports, januaryFile), 'utf8')));
  writeFileSync(new URL('measurements.js',import.meta.url),'const measurements = '+JSON.stringify(rows,null,2)+';\n');
  writeFileSync(new URL('follow-up.js',import.meta.url),'const evidence = '+JSON.stringify(evidence,null,2)+';\n');
  writeFileSync(new URL('january.js',import.meta.url),'const january = '+JSON.stringify(january,null,2)+';\n');
}
