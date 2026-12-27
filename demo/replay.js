'use strict';
const el=id=>document.getElementById(id);
const flows=['GET · IP echo','POST · x402','BSC · Chain ID','BSC · Block','GET · Catalog'];
const pair=r=>r.mix[0]?.ok&&r.mix[1]?.ok&&r.header;
const score=r=>100*Number(r.pass)+20*Number(!!pair(r))+r.mix.filter(f=>f?.ok).length;
const ms=x=>x==null?'—':x.toLocaleString('en-US')+' ms';
function median(values) {
  if (!values.length) return null;
  const nums = [...values].sort((a,b) => a-b);
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : Math.round((nums[mid-1] + nums[mid]) / 2);
}
function pairedTimings(runs,index) {
  const pairs = runs.filter(r => [r.direct[index],r.mix[index]].every(
    f => f?.ok && Number.isFinite(f.ms)
  ));
  return {
    ids: pairs.map(r => r.id),
    direct: median(pairs.map(r => r.direct[index].ms)),
    nym: median(pairs.map(r => r.mix[index].ms))
  };
}
const group = r => r.id.replace(/\d+$/, '');
const finalBatch = measurements.filter(r => group(r) === 'F');
const paired = measurements.filter(r => pair(r) && r.ipChanged);
el('aggregate').textContent = [
  measurements.length+' trials',
  new Set(measurements.map(group)).size+' configurations',
  measurements.filter(r => r.setup != null).length+' tunnels ready',
  paired.length+' GET + x402 with a changed IP',
  'Batch F passed '+finalBatch.filter(r => r.pass).length+'/'+finalBatch.length
].join('  ·  ');
const keys = ['echo','x402','chain','block','catalog'];
for (const [i,label] of flows.entries()) {
  const {ids,direct,nym} = pairedTimings(measurements,i);
  if (i === 0) {
    const via = nym == null ? '—' : (nym / 1000).toFixed(3)+' s';
    el('echo-summary').textContent = 'IP check  ·  '+ids.length+' pairs  ·  '+ms(direct)+' direct  /  '+via+' via Nym';
  }
  const row = document.createElement('tr');
  row.id = 'median-'+keys[i];
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.appendChild(heading);
  for (const value of [ids.length,ms(direct),ms(nym),ids.join(', ') || '—']) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.appendChild(cell);
  }
  el('median-rows').appendChild(row);
}
for(const [i,r] of measurements.entries()){
  const opt=document.createElement('option');
  opt.value=String(i);
  opt.textContent=r.id+'  /  '+(r.pass?'All checks passed':pair(r)?'GET + x402':r.stage==='ready'?'Partial run':'Setup incomplete');
  el('trial').appendChild(opt);
}
function text(id,s,good){el(id).textContent=s;el(id).className=good==null?'':good?'yes':'no'}
function show(r){
  text('time',ms(r.setup),r.setup!=null);
  text('ws',r.opened==null?'Socket observation only':r.opened+' WSS opens on port 9001');
  text('source',r.ipChanged==null?'Unknown':r.ipChanged?'Yes':'No',r.ipChanged);
  text('bypass',r.setup == null ? 'No test' : r.bypass,r.setup == null ? null : r.bypass==='PASS');
  text('verdict',r.pass?'Passed':'Incomplete',r.pass);
  text('clock',r.when?r.when.slice(0,19).replace('T',' ')+' UTC':'No timestamp');
  el('rows').replaceChildren();
  for(const [i,label] of flows.entries()){
    const row=document.createElement('tr');
    const name=document.createElement('td');name.textContent=label;row.appendChild(name);
    for(const f of [r.mix[i],r.direct[i]]){
      const cell=document.createElement('td');
      if(!f)cell.textContent='—';
      else{
        cell.className=f.ok?'yes':'no';
        cell.textContent=f.ok?String(i===2||i===3?f.detail:f.status):f.detail||'Failed';
        const t=document.createElement('span');t.textContent=ms(f.ms);cell.appendChild(t);
      }
      row.appendChild(cell);
    }
    el('rows').appendChild(row);
  }
  const h=r.header;
  text('offer',h?'HTTP 402 · Challenge received':'No valid challenge',!!h);
  text('explain',h?'The service described a price in PAYMENT-REQUIRED. The relay stopped before signing or paying.':'The mixnet request did not produce a verified x402 header. A direct result cannot replace it.');
  text('network',h?'X402 V'+h.version+'  /  '+h.network+'  /  SHA-256':'PAYMENT SENT · NO');
  text('hash',h?h.sha:'Header digest unavailable');
  text('same',h?.same==null?'No digest comparison available.':h.same?'The direct response had the same header digest.':'The two header digests differed.');
  el('raw').href=r.src;
}
el('trial').onchange=()=>show(measurements[Number(el('trial').value)]);
const best=measurements.reduce((a,r)=>score(r)>score(a)?r:a);
el('trial').value=String(measurements.indexOf(best));show(best);
