'use strict';
const el=id=>document.getElementById(id);
const flows=['GET · IP echo','POST · x402','BSC · Chain ID','BSC · Block','GET · Catalog'];
const pair=r=>r.mix[0]?.ok&&r.mix[1]?.ok&&r.header;
const score=r=>100*Number(r.pass)+20*Number(!!pair(r))+r.mix.filter(f=>f?.ok).length;
const ms=x=>x==null?'—':x.toLocaleString('en-US')+' ms';
const count=fn=>measurements.filter(fn).length;
el('aggregate').textContent=measurements.length+' trials across all configurations  ·  '+count(r=>r.setup!=null)+' tunnels ready  ·  '+count(pair)+' with both GET 200 and valid x402  ·  '+count(r=>r.pass)+' full passes';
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
  text('bypass',r.bypass,r.bypass==='PASS');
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
