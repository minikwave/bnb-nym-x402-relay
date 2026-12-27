// Run from demo/ or pass an explicit report directory for an offline rebuild.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=process.argv[2] || fileURLToPath(new URL('../report/',import.meta.url));
const groups=readdirSync(dir).filter(n=>/^smoke-\d{4}[-0-9TZ]+$/.test(n)).sort();
const flows=['echo','x402','chain','block','catalog'];
function select(raw) {
  return flows.map(k=>{
    const v=raw?.[k];
    if(!v || (k==='block' && !v.ok && !v.ms)) return null;
    return {ms:v.ms,ok:!!v.ok,status:v.status||null,detail:v.error||v.id||v.number||v.tools||null};
  });
}
const rows=[];
for(const [i,folder] of groups.entries()){
  for (const f of readdirSync(join(dir,folder)).filter(n=>/^run-\d+\.json$/.test(n)).sort()){
    const r=JSON.parse(readFileSync(join(dir,folder,f),'utf8'));
    if(!r.finishedUTC && !r.failure) continue;
    const h=r.mix?.x402?.paymentRequired, d=r.direct?.x402?.paymentRequired;
    rows.push({id:String.fromCharCode(65+i)+f.slice(4,-5),src:'../report/'+folder+'/'+f,
      when:r.startedUTC??null,pass:r.pass===true,setup:r.tunnel?.readyMs??null,
      stage:r.tunnel?.state??'no data',opened:r.opened?.filter(o=>o.origin.endsWith(':9001')).length??null,
      ipChanged:r.source?.differ??null,bypass:r.sockets?.result??'unknown',
      mix:select(r.mix),direct:select(r.direct),
      header:h?.valid ? {sha:h.sha256,network:h.network,version:h.version,same:d?.valid?h.sha256===d.sha256:null}:null});
  }
}
if(!rows.length) throw Error('No completed measurements');
writeFileSync(new URL('measurements.js',import.meta.url),'const measurements = '+JSON.stringify(rows,null,2)+';\n');
