// Kolomtitels bij tabelcellen op een smal scherm.
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c||1)};
const addD=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const TODAY=ymd(new Date());
const MON=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const DOW=['zo','ma','di','wo','do','vr','za'];
const fmt=s=>{const d=parse(s);return DOW[d.getDay()]+' '+d.getDate()+' '+MON[d.getMonth()].slice(0,3)+(s.slice(0,4)!==TODAY.slice(0,4)?' '+s.slice(0,4):'')};
const PAL=['#2f62c9','#c63d52','#1f8a7e','#c47f12','#7552a8','#3c7d33','#b84d7c','#3f7488','#a35a19','#4d5bb5','#7a6a2e'];
const TYPES={verlof:'Verlof',congres:'Congres',opleiding:'Opleiding',ziekte:'Ziekte',andere:'Andere'};
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=(h+l-7*m+114)%31+1;return ymd(new Date(y,mo-1,da))}
const HC={};
function hols(y){if(HC[y])return HC[y];const e=easter(y),h={};
 [['01-01','Nieuwjaar'],['05-01','Dag van de Arbeid'],['07-21','Nationale feestdag'],['08-15','O.L.V. Hemelvaart'],['11-01','Allerheiligen'],['11-11','Wapenstilstand'],['12-25','Kerstmis']].forEach(([d,n])=>h[y+'-'+d]=n);
 h[addD(e,1)]='Paasmaandag';h[addD(e,39)]='O.L.H. Hemelvaart';h[addD(e,50)]='Pinkstermaandag';return HC[y]=h}
const hol=s=>{const x=(cfg().extra||[]).find(e=>e.date===s);return x?x.name:hols(+s.slice(0,4))[s]};
const isWE=s=>{const g=parse(s).getDay();return g===0||g===6||!!hol(s)};

/* ---------- state + store ---------- */
const S={pref:{},cfg:null,M:{},R:{},abs:[],des:{},swaps:[],ready:0,ym:TODAY.slice(0,7),yr:+TODAY.slice(0,4),ro:false,local:false,stale:false,auth:'laden',user:null,lid:null,leden:[]};
let me='';try{me=localStorage.getItem('wr.me')||''}catch(e){}
const cfg=()=>S.cfg||{doctors:[],extra:[],blok:true,wkblok:true,gap:0};
const docs=()=>cfg().doctors||[];
const act=()=>docs().filter(d=>d.active!==false);
const wd=()=>act().filter(d=>d.wacht!==false);
const dr=id=>docs().find(d=>d.id===id);
const nm=id=>dr(id)?.name||'Onbekend';
// db: verbinding met Firebase (store.js). null = demomodus, alles in deze browser.
let db=null,L={};
const web=()=>!!db;
const isAdmin=()=>!web()||S.lid?.rol==='beheerder';
const locked=()=>web()&&!isAdmin();
const fout=(e,wat)=>{console.error(e);toast(e?.code==='permission-denied'?'Je hebt geen rechten voor deze wijziging':wat+(e?.code?' ('+e.code+')':''))};
function put(p,data){if(db){db.put(p,data).catch(e=>fout(e,'Opslaan mislukt'));return}
 L[p]=data;saveL();feed(p.split('/')[0])}
function del(p){if(db){db.del(p).catch(e=>fout(e,'Verwijderen mislukt'));return}
 delete L[p];saveL();feed(p.split('/')[0])}
function saveL(){try{localStorage.setItem('wr.local',JSON.stringify(L))}catch(e){}}
const H={cfg:r=>{S.cfg=r.find(x=>x.id==='main')||null},
 pref:r=>{S.pref={};r.forEach(x=>S.pref[x.id]=x)},
 months:r=>{S.M={};r.forEach(x=>S.M[x.id]=x.d||{});rebuild()},
 abs:r=>{S.abs=r.sort((a,b)=>a.from<b.from?-1:1)},
 des:r=>{S.des={};r.forEach(x=>S.des[x.id]=new Set(x.dates||[]))},
 swaps:r=>{S.swaps=r.sort((a,b)=>(b.ts||0)-(a.ts||0))}};
function feed(c){H[c](Object.keys(L).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.slice(c.length+1),...L[k]})));S.ready=1;render()}
function rebuild(){S.R={};for(const m in S.M)for(const d in S.M[m])if(S.M[m][d])S.R[m+'-'+d]=S.M[m][d]}
function setMonth(m,o){const oud=S.M[m]||{};S.M[m]=o;rebuild();if(db)db.month(m,oud,o).catch(e=>fout(e,'Opslaan mislukt'));else put('months/'+m,{d:o});render()}
const absent=(id,s)=>S.abs.find(a=>a.dr===id&&a.from<=s&&s<=a.to);
const noWacht=(id,s)=>S.des[id]?.has(s);
const slots=d=>new Set(d?.half||(d?.days||[1,2,3,4,5]).flatMap(g=>[g+'v',g+'n']));
const part=(id,s)=>{const g=parse(s).getDay(),d=dr(id);if(!(g>0&&g<6)||hol(s)||absent(id,s))return '';const z=slots(d),v=z.has(g+'v'),n=z.has(g+'n');return v&&n?'dag':v?'vm':n?'nm':''};
const works=(id,s)=>!!part(id,s);
const presTxt=(l,s)=>l.map(d=>{const p=part(d.id,s);return d.name+(p==='vm'?' (vm)':p==='nm'?' (nm)':'')}).join(', ');

/* ---------- ui helpers ---------- */
function toast(msg,undo){const t=$('#tst');t.innerHTML='<div class="toast"><span></span>'+(undo?'<button class="sm" id="und">Ongedaan maken</button>':'')+'</div>';t.querySelector('span').textContent=msg;
 if(undo)$('#und').onclick=()=>{undo();t.innerHTML=''};clearTimeout(toast.t);toast.t=setTimeout(()=>t.innerHTML='',undo?9000:4000)}
function modal(html){$('#ovl').innerHTML='<div class="ov" id="ov"><div class="dlg" role="dialog" aria-modal="true"><button class="x sm" id="cls">Sluiten</button>'+html+'</div></div>';
 $('#cls').onclick=close;$('#ov').onclick=e=>{if(e.target.id==='ov')close()}}
const close=()=>$('#ovl').innerHTML='';
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
const chip=id=>id?`<span class="chip" style="background:${esc(dr(id)?.color||'#666')}">${esc(nm(id))}</span>`:'<span class="chip none">nog niemand</span>';
const dopt=(sel,blank)=>(blank!=null?`<option value="">${blank}</option>`:'')+act().map(d=>`<option value="${esc(d.id)}"${d.id===sel?' selected':''}>${esc(d.name)}</option>`).join('');
const monthDays=ym=>{const n=new Date(+ym.slice(0,4),+ym.slice(5),0).getDate();return Array.from({length:n},(_,i)=>ym+'-'+pad(i+1))};
const shiftM=(ym,k)=>{const d=parse(ym+'-01');d.setMonth(d.getMonth()+k);return ymd(d).slice(0,7)};
const mLabel=ym=>MON[+ym.slice(5)-1]+' '+ym.slice(0,4);

/* ---------- views ---------- */
const V={};
V.rooster=()=>{const days=monthDays(S.ym),off=(parse(days[0]).getDay()+6)%7;
 const tw=S.R[TODAY],tp=act().filter(d=>works(d.id,TODAY)),ta=act().filter(d=>absent(d.id,TODAY));
 let h=`<div class="today"><div class="tile"><b>Vandaag van wacht · ${esc(fmt(TODAY))}</b>${chip(tw)}</div>
 <div class="tile"><b>Vandaag aanwezig (${tp.length})</b>${tp.length?esc(presTxt(tp,TODAY)):'<span class="muted">niemand ingepland</span>'}</div>
 <div class="tile"><b>Vandaag afwezig</b>${ta.length?ta.map(d=>esc(d.name)+' <span class="muted">('+esc(TYPES[absent(d.id,TODAY).type]||'')+')</span>').join(', '):'<span class="muted">niemand</span>'}</div></div>
 <div class="bar"><button id="pv" aria-label="Vorige maand">‹</button><span class="mname">${mLabel(S.ym)}</span><button id="nx" aria-label="Volgende maand">›</button><button id="tdy">Vandaag</button><span class="grow"></span>
 <button id="cp">Kopieer rooster</button>${isAdmin()?'<button class="pri" id="auto">Automatisch verdelen</button>':''}</div>`;
 const empty=days.filter(d=>!S.R[d]).length;
 if(empty&&isAdmin())h+=`<div class="note">${empty} ${empty===1?'dag heeft':'dagen hebben'} in ${mLabel(S.ym)} nog geen wachtarts. Klik op een dag om iemand aan te duiden, of gebruik <b>Automatisch verdelen</b>.</div>`;
 h+='<div class="cal">'+['ma','di','wo','do','vr','za','zo'].map(x=>`<div class="h">${x}</div>`).join('')+'<div class="day pad"></div>'.repeat(off);
 h+=days.map(s=>{const g=parse(s).getDay(),ab=act().filter(d=>absent(d.id,s)),hn=hol(s);
  return `<button class="day${isWE(s)?' we':''}${s===TODAY?' td':''}" data-d="${s}"><span class="dn">${+s.slice(8)}<small>${DOW[g]}</small></span>${hn?`<span class="hol">${esc(hn)}</span>`:''}${chip(S.R[s])}
  <span class="tags">${ab.map(d=>{const a=absent(d.id,s);return `<span class="tag ${a.type==='congres'?'cong':a.type==='ziekte'?'ziek':''}" title="${esc(TYPES[a.type])}">${esc(d.short||d.name)} · ${esc((TYPES[a.type]||'').toLowerCase())}</span>`}).join('')}</span></button>`}).join('')+'</div>';
 h+='<div class="legend">'+wd().map(d=>`<span><i class="dot" style="background:${esc(d.color)}"></i>${esc(d.name)}</span>`).join('')+'<span>Grijze dagen: weekend of feestdag</span></div>';
 return h};
V.rooster.bind=()=>{$('#pv').onclick=()=>{S.ym=shiftM(S.ym,-1);render()};$('#nx').onclick=()=>{S.ym=shiftM(S.ym,1);render()};$('#tdy').onclick=()=>{S.ym=TODAY.slice(0,7);render()};
 document.querySelectorAll('.day[data-d]').forEach(b=>b.onclick=()=>dayDlg(b.dataset.d));
 $('#cp').onclick=async()=>{const t=mLabel(S.ym)+'\n'+monthDays(S.ym).map(s=>fmt(s)+(isWE(s)?' *':'')+': '+(S.R[s]?nm(S.R[s]):'—')).join('\n');try{await navigator.clipboard.writeText(t);toast('Rooster gekopieerd')}catch(e){toast('Kopiëren lukte niet in deze weergave')}};
 if($('#auto'))$('#auto').onclick=autoDlg};

const wkStart=s=>addD(s,-((parse(s).getDay()+6)%7));
const runOf=(s,id)=>{let a=s,b=s;while(S.R[addD(a,-1)]===id)a=addD(a,-1);while(S.R[addD(b,1)]===id)b=addD(b,1);return a+'|'+b};
const rng=v=>{const[a,b]=v.split('|');return monthDaysRange(a,b||a)};
const fmtR=(a,b)=>!b||a===b?fmt(a):fmt(a)+' – '+fmt(b);
function runs(id){const o=[];let cur=null;Object.keys(S.R).filter(s=>s>=TODAY&&S.R[s]===id).sort().forEach(s=>{if(cur&&addD(cur.b,1)===s)cur.b=s;else o.push(cur={a:s,b:s})});return o}
const runOpts=(id,sel)=>runs(id).map(r=>{const ds=monthDaysRange(r.a,r.b);return(r.a!==r.b?[r.a+'|'+r.b]:[]).concat(ds.length>1?ds.map(s=>s+'|'+s):[r.a+'|'+r.a])}).flat().map(v=>{const[a,b]=v.split('|'),full=runs(id).some(r=>r.a===a&&r.b===b&&a!==b);return `<option value="${v}"${v===sel?' selected':''}>${full?'Volledige blok: ':'  '}${esc(fmtR(a,b))}${a===b&&isWE(a)?' (weekend/feestdag)':''}</option>`}).join('');
function setRange(days,id){const by={};days.forEach(s=>(by[s.slice(0,7)]??=[]).push(s));for(const m in by){const o={...(S.M[m]||{})};by[m].forEach(s=>{id?o[s.slice(8)]=id:delete o[s.slice(8)]});setMonth(m,o)}}
function dayDlg(s){const w=S.R[s],hn=hol(s),ws=wkStart(s);
 const why=id=>[absent(id,s)&&TYPES[absent(id,s).type].toLowerCase(),noWacht(id,s)&&'desideratum',vrij(id,s)&&'vaste vrije dag'].filter(Boolean).join(', ');
 const pres=act().filter(d=>works(d.id,s)),ab=act().filter(d=>absent(d.id,s)),nw=act().filter(d=>noWacht(d.id,s));
 modal(`<h2>${esc(fmt(s))}</h2><p class="muted">${isWE(s)?'Weekend-/feestdagwacht':'Weekwacht'}${hn?' · '+esc(hn):''}</p>
 <h3>Van wacht</h3>${!isAdmin()?chip(w):`<div class="bar"><select id="ws" class="grow"><option value="">— niemand —</option>${wd().map(d=>{const y=why(d.id);return `<option value="${esc(d.id)}"${d.id===w?' selected':''}>${esc(d.name)}${y?' ⚠ '+esc(y):''}</option>`}).join('')}</select></div>
 <form class="f" id="rgf"><div class="row"><label>Van<input type="date" id="wf" value="${s}"></label><label>Tot en met<input type="date" id="wt" value="${s}"></label></div>
 <div class="bar" style="margin:0"><button type="button" class="sm" data-r="${ws}|${addD(ws,4)}">Werkweek ma–vr</button><button type="button" class="sm" data-r="${addD(ws,5)}|${addD(ws,6)}">Weekend za–zo</button><button type="button" class="sm" data-r="${ws}|${addD(ws,6)}">Hele week ma–zo</button><button type="button" class="sm" data-r="${s}|${s}">Enkel deze dag</button></div>
 <p class="small muted" id="rgw"></p><button class="pri">Opslaan</button></form>`}
 ${w&&w===me&&s>=TODAY?'<button id="swp">Wissel aanvragen voor deze wacht</button>':''}
 <h3>Aanwezig op de dienst (${pres.length})</h3><p>${pres.length?esc(presTxt(pres,s))+'<br><span class="small muted">(vm) = enkel voormiddag, (nm) = enkel namiddag</span>':'<span class="muted">Geen werkdag</span>'}</p>
 <h3>Afwezig</h3><p>${ab.length?ab.map(d=>{const a=absent(d.id,s);return esc(d.name)+' — '+esc(TYPES[a.type])+(a.note?' <span class="muted">('+esc(a.note)+')</span>':'')}).join('<br>'):'<span class="muted">Niemand</span>'}</p>
 <h3>Kan niet van wacht (desiderata)</h3><p>${nw.length?esc(nw.map(d=>d.name).join(', ')):'<span class="muted">Niemand</span>'}</p>`);
 if($('#rgf')){const chk=()=>{const v=$('#ws').value,f=$('#wf').value,t=$('#wt').value;if(!v||!f||!t||t<f){$('#rgw').textContent='';return}
   const bad=monthDaysRange(f,t).filter(x=>absent(v,x)||noWacht(v,x)||vrij(v,x));$('#rgw').textContent=(monthDaysRange(f,t).length)+' dag(en)'+(bad.length?' · let op, '+nm(v)+' is afwezig, heeft een desideratum of is standaard vrij op '+bad.map(fmt).join(', '):'')};
  $('#ws').onchange=chk;$('#wf').onchange=chk;$('#wt').onchange=chk;chk();
  document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const[a,z]=b.dataset.r.split('|');$('#wf').value=a;$('#wt').value=z;chk()});
  $('#rgf').onsubmit=e=>{e.preventDefault();const f=$('#wf').value,t=$('#wt').value;if(!f||!t||t<f)return toast('Kies een geldige periode');
   const ds=monthDaysRange(f,t);if(ds.length>62)return toast('Kies een periode van hoogstens twee maanden');
   const pm={};ds.forEach(x=>{const m=x.slice(0,7);pm[m]??={...(S.M[m]||{})}});setRange(ds,$('#ws').value);close();
   toast('Wacht '+fmtR(f,t)+' aangepast',()=>{for(const m in pm)setMonth(m,pm[m])})}}
 if($('#swp'))$('#swp').onclick=()=>{close();pre=runOf(s,me);location.hash='wissels'}}

const BL={week:'Volledige week (ma–zo)',werk:'Werkweek (ma–vr) en weekend apart',kort:'Korte blokken',dag:'Losse dagen, nooit twee na elkaar'};
const VR={mag:'Ja, ook op mijn vaste vrije dagen',heel:'Niet op volledig vrije dagen',half:'Niet op volledig én half vrije dagen'};
const DAG=['','maandag','dinsdag','woensdag','donderdag','vrijdag'];
const pref=id=>{const p=S.pref[id]||{},a=(p.allow||[]).filter(k=>BL[k]);return{allow:a.length?a:['werk'],n:Math.min(6,Math.max(2,+p.n||3)),vrij:VR[p.vrij]?p.vrij:'mag'}};
// Vaste vrije dag waarop deze arts niet van wacht wil zijn. Weekends en feestdagen vallen hier buiten.
const vrij=(id,s)=>{const v=pref(id).vrij;if(v==='mag'||isWE(s))return false;const g=parse(s).getDay(),z=slots(dr(id)),n=z.has(g+'v')+z.has(g+'n');return v==='heel'?n===0:n<2};
const vrijTxt=id=>{const z=slots(dr(id));return [1,2,3,4,5].map(g=>{const v=z.has(g+'v'),n=z.has(g+'n');return v&&n?'':DAG[g]+(v?'namiddag':n?'voormiddag':'')}).filter(Boolean).join(', ')};
const prefTxt=id=>{if(dr(id)?.wacht===false)return '— geen wacht';const p=pref(id);return p.allow.map(k=>k==='kort'?'blokken van max. '+p.n+' dagen':BL[k].toLowerCase()).join(', ')+(p.vrij==='mag'?'':p.vrij==='heel'?'; niet op vrije dagen':'; niet op (half) vrije dagen')};
function autoDlg(){modal(`<h2>Automatisch verdelen</h2><p>Vult de lege wachten van <b>${mLabel(S.ym)}</b> in volgens het wachtpatroon dat elke arts zelf kiest (volledige week, werkweek, korte blokken of losse dagen). Weekends kunnen altijd aan iedereen toegewezen worden, zodat iedereen ongeveer evenveel weekenddagen doet. Er wordt rekening gehouden met afwezigheden, desiderata, vaste vrije dagen (als een arts dat zo koos)${+cfg().gap?', minstens '+(+cfg().gap)+' rustdag(en) tussen twee blokken':''} en de wachtfactor, zodat week- en weekenddagen over het jaar eerlijk verdeeld raken.</p>
 <ul class="small">${wd().map(d=>`<li><b>${esc(d.name)}</b>: ${esc(prefTxt(d.id))}</li>`).join('')}</ul>
 <label class="bar"><input type="checkbox" id="ow"> Bestaande wachten vanaf vandaag opnieuw verdelen</label><button class="pri" id="go">Verdelen</button>`);
 $('#go').onclick=()=>{const prev={...(S.M[S.ym]||{})},r=auto(S.ym,$('#ow').checked);setMonth(S.ym,r.o);close();
  toast(r.n+' wachtdag(en) ingevuld'+(r.miss.length?', geen geschikte arts voor '+r.miss.map(fmt).join(', '):''),()=>setMonth(S.ym,prev))}}

function auto(ym,ow){const R={...S.R},days=monthDays(ym),y=ym.slice(0,4),gap=+cfg().gap||0,docs=wd(),W=2.5;
 if(ow)days.forEach(d=>{if(d>=TODAY)delete R[d]});
 const c={wk:{},we:{}};docs.forEach(d=>{c.wk[d.id]=0;c.we[d.id]=0});
 for(const s in R)if(s.startsWith(y)&&c.wk[R[s]]!=null)c[isWE(s)?'we':'wk'][R[s]]++;
 const free=(id,x)=>!absent(id,x)&&!noWacht(id,x);const mWe=()=>docs.reduce((a,d)=>a+c.we[d.id]/(+d.factor||1),0)/(docs.length||1);
 let n=0;const miss=[];
 // Eén keuze kan later in de week beginnen (bij een vaste vrije dag); daarom herhalen tot dag d zelf ingevuld is.
 for(const d of days)while(!R[d]){
  const run=[d];for(let x=addD(d,1);x.startsWith(ym)&&!R[x]&&wkStart(x)===wkStart(d);x=addD(x,1))run.push(x);
  const we=isWE(d),opts=[];
  for(const doc of docs){const id=doc.id,p=pref(id);
   let i=0;while(i<run.length&&vrij(id,run[i]))i++;
   const r=run.slice(i),s=r[0];if(!s||i&&isWE(s)||!free(id,s))continue;
   let ok=true;for(let k=1;k<=gap;k++)if(R[addD(s,-k)]===id)ok=false;if(!ok)continue;
   const props=[];
   [...p.allow,'we'].forEach(k=>{let b=null;
    if(k==='week')b=r;
    else if(k==='werk'&&!we){b=[];for(const x of r){if(isWE(x))break;b.push(x)}}
    else if(k==='we'&&we){b=[];for(const x of r){if(!isWE(x))break;b.push(x)}}
    else if(k==='kort')b=r.slice(0,p.n);
    else if(k==='dag'&&!i&&R[addD(s,-1)]!==id&&R[addD(s,1)]!==id)b=[s];
    if(!b||!b.length)return;
    // Stoppen aan een vaste vrije dag is normaal voor deze arts en telt niet als ingekort blok.
    const v=b.findIndex(x=>vrij(id,x));if(v>0)b=b.slice(0,v);
    const full=b.length;let t=0;while(t<b.length&&free(id,b[t]))t++;b=b.slice(0,t);
    while(b.length&&[...Array(gap).keys()].some(k=>R[addD(b.at(-1),k+1)]===id))b.pop();
    if(b.length)props.push({b,cut:b.length<full})});
   if(!props.length)continue;
   props.sort((x,z)=>(x.cut-z.cut)||(z.b.length-x.b.length));
   const f=+doc.factor||1,load=(c.wk[id]+W*c.we[id])/f;
   const hw=props[0].b.some(isWE);
   opts.push({id,b:props[0].b,sc:(props[0].cut?1e6:0)+(we?c.we[id]/f*10+load*0.01:c.wk[id]/f+(hw?W*(c.we[id]/f-mWe()):0))+Math.random()*1e-3})}
  if(!opts.length){miss.push(d);break}
  const best=opts.sort((x,z)=>x.sc-z.sc)[0];
  best.b.forEach(x=>{R[x]=best.id;n++;c[isWE(x)?'we':'wk'][best.id]++})}
 const o={};days.forEach(s=>{if(R[s])o[s.slice(8)]=R[s]});return{o,n,miss}}

V.planning=()=>{if(!me)return pickMe();const ym=S.pm||S.ym,days=monthDays(ym),off=(parse(days[0]).getDay()+6)%7,set=S.des[me]||new Set();
 const cnt=days.filter(s=>set.has(s)).length,mine=S.abs.filter(a=>a.to>=TODAY);
 return `<div class="grid2"><section><h2>Mijn desiderata</h2><p class="muted">Tik op de dagen waarop je <b>niet</b> van wacht kan zijn. Ze worden meteen bewaard en gerespecteerd bij het automatisch verdelen. Een kader = je bent al ingepland.</p>
 <div class="bar"><button id="ppv" aria-label="Vorige maand">‹</button><span class="mname">${mLabel(ym)}</span><button id="pnx" aria-label="Volgende maand">›</button></div>
 <div class="mini">${['ma','di','wo','do','vr','za','zo'].map(x=>`<span class="h">${x}</span>`).join('')}${'<span></span>'.repeat(off)}${days.map(s=>`<button data-x="${s}" class="${set.has(s)?'no':''}${isWE(s)?' wk':''}${S.R[s]===me?' mine':''}" ${s<TODAY||S.ro?'disabled':''} aria-pressed="${set.has(s)}">${+s.slice(8)}<small>${set.has(s)?'kan niet':isWE(s)?'WE':''}</small></button>`).join('')}</div>
 <p class="small muted">${cnt} dag(en) aangeduid in ${mLabel(ym)}.</p>
 ${dr(me)?.wacht===false?'<h2 style="margin-top:28px">Mijn wachtpatroon</h2><p class="muted">Je neemt niet deel aan het wachtsysteem.</p>':`<h2 style="margin-top:28px">Mijn wachtpatroon</h2><p class="muted">In welke blokken mag je automatisch ingepland worden? Vink alles aan wat voor jou past; bij het verdelen krijg je bij voorkeur het langste blok dat je toelaat.</p>
 <div class="f" id="pf" style="display:grid;gap:8px">${Object.entries(BL).map(([k,v])=>`<label class="bar" style="margin:0"><input type="checkbox" class="pa" value="${k}"${pref(me).allow.includes(k)?' checked':''}${S.ro?' disabled':''}> ${v}${k==='kort'?` van max. <select id="pn" aria-label="Aantal dagen"${S.ro?' disabled':''}>${[2,3,4,5,6].map(n=>`<option${n===pref(me).n?' selected':''}>${n}</option>`).join('')}</select> dagen`:''}</label>`).join('')}
 <p class="small muted" style="margin:0">Weekends kunnen altijd aan iedereen toegewezen worden, zodat iedereen ongeveer evenveel weekenddagen doet. Korte blokken mogen over het weekend lopen (bv. ma–do en vr–zo). Losse dagen geeft een patroon van om de andere dag.</p>
 <label style="display:grid;gap:4px;margin-top:10px;font-weight:600">Mag je van wacht zijn op je vaste vrije dagen?<select id="pvr"${S.ro?' disabled':''}>${Object.entries(VR).map(([k,v])=>`<option value="${k}"${pref(me).vrij===k?' selected':''}>${v}</option>`).join('')}</select></label>
 <p class="small muted" style="margin:0">Jouw vaste vrije dagen: ${esc(vrijTxt(me)||'geen')}. ${isAdmin()?'Je past ze aan onder Team &amp; instellingen.':'Klopt dat niet, vraag dan een beheerder om ze aan te passen.'} Sla je ze over, dan wordt een volledige week voor jou opgesplitst. Weekends en feestdagen veranderen niet.</p></div>`}</section>
 <section><h2>Afwezigheid melden</h2>${S.ro?'<p class="muted">Alleen-lezen toegang.</p>':`<form class="f" id="af"><label>Arts<select id="adr">${locked()?`<option value="${esc(me)}">${esc(nm(me))}</option>`:dopt(me)}</select></label>
 <div class="row"><label>Soort<select id="aty">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>Opmerking<input id="ant" maxlength="80" placeholder="bv. congres APA, Lissabon"></label></div>
 <div class="row"><label>Van<input type="date" id="afr" required></label><label>Tot en met<input type="date" id="ato" required></label></div><button class="pri">Afwezigheid toevoegen</button></form>`}
 <h3>Komende afwezigheden van de dienst</h3>${mine.length?'<ul class="list">'+mine.map(a=>`<li><span><i class="dot" style="background:${esc(dr(a.dr)?.color)}"></i><b>${esc(nm(a.dr))}</b> · ${esc(TYPES[a.type])}<br><span class="small muted">${esc(fmt(a.from))}${a.to!==a.from?' – '+esc(fmt(a.to)):''}${a.note?' · '+esc(a.note):''}</span></span>${S.ro||(locked()&&a.dr!==me)?'':`<button class="sm" data-ad="${esc(a.id)}">Verwijderen</button>`}</li>`).join('')+'</ul>':'<div class="empty">Geen geplande afwezigheden.</div>'}</section></div>`};
V.planning.bind=()=>{if(!me)return bindMe();
 const sp=()=>{const allow=[...document.querySelectorAll('.pa:checked')].map(i=>i.value);if(!allow.length){toast('Kies minstens één soort blok');render();return}
  const v={allow,n:+$('#pn').value,vrij:$('#pvr').value};S.pref[me]=v;put('pref/'+me,v);toast('Wachtpatroon bewaard');render()};
 document.querySelectorAll('.pa').forEach(i=>i.onchange=sp);if($('#pn'))$('#pn').onchange=sp;if($('#pvr'))$('#pvr').onchange=sp;
 $('#ppv').onclick=()=>{S.pm=shiftM(S.pm||S.ym,-1);render()};$('#pnx').onclick=()=>{S.pm=shiftM(S.pm||S.ym,1);render()};
 document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const s=new Set(S.des[me]||[]),d=b.dataset.x;s.has(d)?s.delete(d):s.add(d);
  const keep=[...s].filter(x=>x>=addD(TODAY,-400)).sort();S.des[me]=new Set(keep);put('des/'+me,{dates:keep});render()});
 if($('#af'))$('#af').onsubmit=e=>{e.preventDefault();const f=$('#afr').value,t=$('#ato').value||f;if(!f)return;if(t<f)return toast('De einddatum ligt vóór de begindatum');
  const id='a'+Date.now().toString(36);put('abs/'+id,{dr:$('#adr').value,type:$('#aty').value,from:f,to:t,note:$('#ant').value.trim(),ts:Date.now()});
  const clash=monthDaysRange(f,t).filter(s=>S.R[s]===$('#adr').value);toast(clash.length?'Toegevoegd — let op: van wacht op '+clash.map(fmt).join(', ')+'. Vraag een wissel aan.':'Afwezigheid toegevoegd')};
 document.querySelectorAll('[data-ad]').forEach(b=>b.onclick=()=>{const a=S.abs.find(x=>x.id===b.dataset.ad);del('abs/'+a.id);const{id,...rest}=a;toast('Afwezigheid verwijderd',()=>put('abs/'+id,rest))})};
const monthDaysRange=(f,t)=>{const o=[];for(let s=f;s<=t&&o.length<400;s=addD(s,1))o.push(s);return o};

const perMaand=ds=>{const o={};ds.forEach(s=>(o[s.slice(0,7)]??=[]).push(s.slice(8)));return o};
let pre='';
V.wissels=()=>{if(!me)return pickMe();
 const myW=runs(me);
 const inc=S.swaps.filter(w=>w.status==='open'&&w.from!==me&&(w.to===me||!w.to));
 const out=S.swaps.filter(w=>w.status==='open'&&w.from===me);
 const hist=S.swaps.filter(w=>w.status!=='open').slice(0,15);
 const line=w=>`<b>${esc(nm(w.from))}</b> geeft wacht van <b>${esc(fmtR(w.date,w.dateEnd))}</b> ${w.to?'aan <b>'+esc(nm(w.to))+'</b>':'aan <b>wie wil</b>'}${w.toDate?' in ruil voor <b>'+esc(fmtR(w.toDate,w.toDateEnd))+'</b>':''}${w.note?'<br><span class="small muted">“'+esc(w.note)+'”</span>':''}`;
 return `<div class="grid2"><section><h2>Wissel aanvragen</h2>${S.ro?'<p class="muted">Alleen-lezen toegang.</p>':myW.length?`<form class="f" id="sf">
 <label>Mijn wacht<select id="sd">${runOpts(me,pre)}</select></label>
 <label>Overdragen aan<select id="st"><option value="">Iedereen (open verzoek)</option>${wd().filter(d=>d.id!==me).map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label>
 <label>In ruil voor een wacht van die collega (optioneel)<select id="sx" disabled><option value="">Geen ruil — gewoon overnemen</option></select></label>
 <label>Bericht<input id="sn" maxlength="120" placeholder="bv. familiefeest, kan jij overnemen?"></label><p class="small muted" id="sw"></p><button class="pri">Verzoek versturen</button></form>`:'<div class="empty">Je hebt geen komende wachten.</div>'}
 <h3>Mijn openstaande verzoeken</h3>${out.length?'<ul class="list">'+out.map(w=>`<li><span>${line(w)}</span><button class="sm" data-c="${esc(w.id)}">Intrekken</button></li>`).join('')+'</ul>':'<p class="muted">Geen.</p>'}</section>
 <section><h2>Verzoeken voor mij</h2>${inc.length?'<ul class="list">'+inc.map(w=>{const wd=monthDaysRange(w.date,w.dateEnd||w.date),warn=[wd.some(x=>absent(me,x))&&'je bent afwezig',wd.some(x=>noWacht(me,x))&&'je desideratum',wd.some(x=>vrij(me,x))&&'je vaste vrije dag'].filter(Boolean);
  return `<li><span>${line(w)}${warn.length?'<br><span class="small pos">Let op: '+esc(warn.join(', '))+'</span>':''}</span>${S.ro?'':`<span class="bar" style="margin:0"><button class="sm pri" data-ok="${esc(w.id)}">Aanvaarden</button>${w.to?`<button class="sm" data-no="${esc(w.id)}">Weigeren</button>`:''}</span>`}</li>`}).join('')+'</ul>':'<div class="empty">Geen openstaande verzoeken.</div>'}
 <h3>Recente wissels</h3>${hist.length?'<ul class="list">'+hist.map(w=>`<li><span class="small">${line(w)}${w.taker&&!w.to?' → '+esc(nm(w.taker)):''}</span><span class="tag">${esc(w.status)}</span></li>`).join('')+'</ul>':'<p class="muted">Nog geen wissels.</p>'}</section></div>`};
V.wissels.bind=()=>{if(!me)return bindMe();
 const upd=()=>{const t=$('#st').value,x=$('#sx');x.disabled=!t;x.innerHTML='<option value="">Geen ruil — gewoon overnemen</option>'+(t?runOpts(t,''):'');
  const d=rng($('#sd').value),w=t?[d.some(x=>absent(t,x))&&'is afwezig',d.some(x=>noWacht(t,x))&&'heeft een desideratum in die periode',d.some(x=>vrij(t,x))&&'is dan standaard vrij'].filter(Boolean):[];$('#sw').textContent=w.length?nm(t)+' '+w.join(' en ')+'.':''};
 if($('#sf')){$('#st').onchange=upd;$('#sd').onchange=upd;upd();
  $('#sf').onsubmit=e=>{e.preventDefault();const id='w'+Date.now().toString(36);const[a,b]=$('#sd').value.split('|'),[c,z]=($('#sx').value||'|').split('|');put('swaps/'+id,{from:me,date:a,dateEnd:b,to:$('#st').value,toDate:c,toDateEnd:z,note:$('#sn').value.trim(),status:'open',ts:Date.now(),dd:perMaand([...monthDaysRange(a,b),...(c?monthDaysRange(c,z):[])])});pre='';toast('Verzoek verstuurd')}}
 const W=id=>S.swaps.find(w=>w.id===id),st=(w,s,x)=>{const{id,...r}=w;put('swaps/'+id,{...r,status:s,...x})};
 document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>st(W(b.dataset.c),'ingetrokken'));
 document.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>st(W(b.dataset.no),'geweigerd'));
 document.querySelectorAll('[data-ok]').forEach(b=>b.onclick=async()=>{const w=W(b.dataset.ok);
  if(db){b.disabled=true;try{toast(await db.accept(w.id,me)?'Wissel doorgevoerd in het rooster':'Het rooster is intussen gewijzigd; dit verzoek is vervallen')}catch(e){b.disabled=false;fout(e,'Wissel niet doorgevoerd')}return}
  const A=monthDaysRange(w.date,w.dateEnd||w.date),B=w.toDate?monthDaysRange(w.toDate,w.toDateEnd||w.toDate):[];
  if(A.some(x=>S.R[x]!==w.from)||B.some(x=>S.R[x]!==me)){st(w,'verlopen');return toast('Het rooster is intussen gewijzigd; dit verzoek is vervallen')}
  setRange(A,me);if(B.length)setRange(B,w.from);st(w,'aanvaard',{taker:me});toast('Wissel doorgevoerd in het rooster')})};

V.verdeling=()=>{const y=String(S.yr),ds=wd(),c={};ds.forEach(d=>c[d.id]={wk:0,we:0,past:0});
 let tw=0,te=0,last='';for(const s in S.R)if(s.startsWith(y)&&c[S.R[s]]){const k=isWE(s)?'we':'wk';c[S.R[s]][k]++;k==='wk'?tw++:te++;if(s<=TODAY)c[S.R[s]].past++;if(s>last)last=s}
 const F=ds.reduce((a,d)=>a+(+d.factor||1),0)||1,mx=Math.max(1,...ds.map(d=>c[d.id].wk+c[d.id].we));
 const dl=v=>`<span class="${v>0.5?'pos':v<-0.5?'neg':''}">${v>0?'+':''}${v.toFixed(1)}</span>`;
 return `<div class="bar"><button id="ypv" aria-label="Vorig jaar">‹</button><span class="mname">${y}</span><button id="ynx" aria-label="Volgend jaar">›</button></div>
 <h2>${tw+te?`${tw} weekdagen en ${te} weekend-/feestdagen van wacht ingepland in ${y}`:'Nog geen wachten ingepland in '+y}</h2>
 <p class="muted">${last?'Rooster ingevuld tot '+esc(fmt(last))+'. ':''}De streefwaarde houdt rekening met de wachtfactor (bv. 0,8 bij deeltijds). Positief = meer dan het eerlijke deel, negatief = minder.</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Arts</th><th class="n">Factor</th><th class="n">Weekdagen</th><th class="n">Streef</th><th class="n">Δ week</th><th class="n">Weekend-/feestdagen</th><th class="n">Streef</th><th class="n">Δ weekend</th><th class="n">Al gedaan</th><th>Totaal</th></tr></thead><tbody>
 ${ds.map(d=>{const x=c[d.id],f=(+d.factor||1)/F,sw=tw*f,se=te*f;return `<tr><td><i class="dot" style="background:${esc(d.color)}"></i>${esc(d.name)}</td><td class="n">${esc(d.factor||1)}</td><td class="n">${x.wk}</td><td class="n muted">${sw.toFixed(1)}</td><td class="n">${dl(x.wk-sw)}</td><td class="n">${x.we}</td><td class="n muted">${se.toFixed(1)}</td><td class="n">${dl(x.we-se)}</td><td class="n">${x.past}</td>
 <td><div class="meter" title="${x.wk} week + ${x.we} weekend"><i style="width:${x.wk/mx*100}%;background:${esc(d.color)};opacity:.55"></i><i style="width:${x.we/mx*100}%;background:${esc(d.color)}"></i></div></td></tr>`}).join('')}</tbody></table></div>
 <p class="small muted">In de balk: licht = weekdagen, vol = weekend-/feestdagen. Er wordt per wachtdag geteld, zodat een opgesplitste week correct meetelt. Feestdagen tellen als weekenddag.</p>`};
V.verdeling.bind=()=>{$('#ypv').onclick=()=>{S.yr--;render()};$('#ynx').onclick=()=>{S.yr++;render()}};

V.team=()=>{const c=cfg(),ds=docs();
 if(!ds.length)return `<h2>Nog geen team</h2><div class="empty"><p>Begin met elf artsen, waarvan acht deelnemen aan de wachten, en pas daarna de namen aan.</p>${S.ro?'':'<button class="pri" id="seed">Elf artsen aanmaken</button>'}</div>${ledenHtml()}${backupHtml()}`;
 return `<h2>Artsen</h2><p class="muted">Werkdagen per halve dag (vm = voormiddag, nm = namiddag) bepalen wie als aanwezig getoond wordt. De wachtfactor bepaalt het eerlijke aandeel (1 = voltijds). Wie geen wachten doet, telt wel mee voor aan- en afwezigheden maar niet voor het rooster en de verdeling.</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Naam</th><th>Kort</th><th>Kleur</th><th>Werkdagen</th><th class="n">Wachtfactor</th><th>Wachtpatroon</th><th>Doet wachten</th><th>Actief</th></tr></thead><tbody>
 ${ds.map(d=>`<tr data-i="${esc(d.id)}"><td><input class="tn" value="${esc(d.name)}" maxlength="40" aria-label="Naam"></td><td><input class="ts" value="${esc(d.short||'')}" maxlength="4" size="4" aria-label="Afkorting"></td><td><input type="color" class="tc" value="${esc(d.color||'#555555')}" aria-label="Kleur"></td>
 <td><div class="hd"><span></span>${['ma','di','wo','do','vr'].map(x=>`<span>${x}</span>`).join('')}${[['v','vm'],['n','nm']].map(([h,l])=>`<span>${l}</span>`+[1,2,3,4,5].map(g=>`<input type="checkbox" class="tw" value="${g}${h}"${slots(d).has(g+h)?' checked':''} aria-label="${['ma','di','wo','do','vr'][g-1]} ${l==='vm'?'voormiddag':'namiddag'}">`).join('')).join('')}</div></td>
 <td class="n"><input type="number" class="tf" min="0.1" max="2" step="0.1" value="${esc(d.factor||1)}" style="width:80px" aria-label="Wachtfactor"></td><td class="small">${esc(prefTxt(d.id))}</td><td><input type="checkbox" class="tq"${d.wacht!==false?' checked':''} aria-label="Doet wachten"></td><td><input type="checkbox" class="ta"${d.active!==false?' checked':''} aria-label="Actief"></td></tr>`).join('')}</tbody></table></div>
 ${S.ro?'':'<div class="bar" style="margin-top:12px"><button id="add">Arts toevoegen</button><button class="pri" id="sv">Team opslaan</button></div>'}
 <div class="grid2" style="margin-top:24px"><section><h2>Regels voor de verdeling</h2><p class="muted small">Elke arts kiest zelf in welke blokken hij of zij ingepland mag worden, onder <a href="#planning">Desiderata &amp; afwezigheid</a>.</p><form class="f" id="rf">
 <label>Minimum rustdagen tussen twee wachtblokken<input type="number" id="rg" min="0" max="6" value="${esc(c.gap??0)}"></label><p class="small muted" style="margin:0">0 = blokken mogen aansluiten, bv. werkweek en daarna het weekend.</p>${S.ro?'':'<button class="pri">Regels opslaan</button>'}</form></section>
 <section><h2>Extra feestdagen</h2><p class="muted small">Belgische wettelijke feestdagen zijn ingebouwd. Voeg hier brugdagen of ziekenhuisfeestdagen toe; ze tellen als weekendwacht.</p>
 <ul class="list">${(c.extra||[]).map((e,i)=>`<li><span>${esc(fmt(e.date))} · ${esc(e.name)}</span>${S.ro?'':`<button class="sm" data-ex="${i}">Verwijderen</button>`}</li>`).join('')||'<li class="muted">Geen extra dagen.</li>'}</ul>
 ${S.ro?'':'<form class="f" id="xf" style="margin-top:10px"><div class="row"><label>Datum<input type="date" id="xd" required></label><label>Naam<input id="xn" maxlength="40" placeholder="bv. brugdag"></label></div><button>Toevoegen</button></form>'}</section></div>${ledenHtml()}${backupHtml()}`};
const saveCfg=n=>{S.cfg={...cfg(),...n};put('cfg/main',S.cfg);render()};
V.team.bind=()=>{bindLeden();bindBackup();if($('#seed'))$('#seed').onclick=()=>saveCfg({doctors:'ABCDEFGHIJK'.split('').map((l,i)=>({id:'d'+(i+1),name:'Dr. '+l,short:l,color:PAL[i],days:[1,2,3,4,5],factor:1,active:true,wacht:i<8})),extra:[],gap:0});
 const read=()=>docs().map(d=>{const r=[...document.querySelectorAll('tr[data-i]')].find(x=>x.dataset.i===d.id);return!r?d:{...d,name:r.querySelector('.tn').value.trim()||d.name,short:r.querySelector('.ts').value.trim(),color:r.querySelector('.tc').value,half:[...r.querySelectorAll('.tw:checked')].map(x=>x.value),days:[...new Set([...r.querySelectorAll('.tw:checked')].map(x=>+x.value[0]))],factor:Math.max(.1,+r.querySelector('.tf').value||1),active:r.querySelector('.ta').checked,wacht:r.querySelector('.tq').checked}});
 if($('#sv'))$('#sv').onclick=()=>{saveCfg({doctors:read()});toast('Team opgeslagen')};
 if($('#add'))$('#add').onclick=()=>{const ds=read(),i=ds.length;saveCfg({doctors:[...ds,{id:'d'+Date.now().toString(36),name:'Nieuwe arts',short:'',color:PAL[i%PAL.length],days:[1,2,3,4,5],factor:1,active:true}]})};
 if($('#rf'))$('#rf').onsubmit=e=>{e.preventDefault();saveCfg({gap:Math.max(0,Math.min(6,+$('#rg').value||0))});toast('Regels opgeslagen')};
 if($('#xf'))$('#xf').onsubmit=e=>{e.preventDefault();const d=$('#xd').value;if(!d)return;saveCfg({extra:[...(cfg().extra||[]).filter(x=>x.date!==d),{date:d,name:$('#xn').value.trim()||'Feestdag'}].sort((a,b)=>a.date<b.date?-1:1)})};
 document.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>saveCfg({extra:(cfg().extra||[]).filter((_,i)=>i!==+b.dataset.ex)}))};

/* ---------- toegang voor collega's (enkel beheerder) ---------- */
const MAIL=/^[^\s\/@]+@[^\s\/@]+\.[^\s\/@]+$/;
const lidTxt=l=>(l.rol==='beheerder'?'Beheerder':'Lid')+' · '+(l.dr?nm(l.dr):l.rol==='beheerder'?'geen arts gekoppeld':'geen arts, kan enkel meekijken');
function ledenHtml(){if(!web())return '';
 return `<div class="grid2" style="margin-top:32px"><section><h2>Toegang voor collega's</h2>
 <p class="muted small">Alleen e-mailadressen in deze lijst kunnen het rooster zien. Voeg iemand toe en stuur de uitnodiging door; die persoon maakt daarna zelf een account aan met dit adres.</p>
 <form class="f" id="lf"><label>E-mailadres<input type="email" id="lm" required autocomplete="off"></label>
 <div class="row"><label>Koppelen aan<select id="ld">${dopt('','Geen arts (bv. secretariaat)')}</select></label><label>Rol<select id="lr"><option value="lid">Lid</option><option value="beheerder">Beheerder</option></select></label></div>
 <label>Toegangscode (enkel als de bevestigingsmail niet aankomt)<input id="lu" maxlength="128" autocomplete="off"></label><p class="small muted" style="margin:0">Vul een code enkel in als je zeker weet dat ze van die collega zelf komt.</p>
 <p class="small muted" style="margin:0">Een lid beheert eigen desiderata, afwezigheden en wissels. Een beheerder past ook het rooster, het team en deze lijst aan.</p>
 <div class="bar" style="margin:0"><button class="pri">Toevoegen of aanpassen</button><button type="button" id="inv">Kopieer uitnodiging</button></div></form></section>
 <section><h3 style="margin-top:4px">Wie heeft toegang (${S.leden.length})</h3><ul class="list">${[...S.leden].sort((a,b)=>a.id<b.id?-1:1).map(l=>`<li><span style="overflow-wrap:anywhere"><b>${esc(l.id)}</b><br><span class="small muted">${esc(lidTxt(l))}</span></span>${l.id===S.user.email.toLowerCase()?'<span class="tag">jij</span>':`<button class="sm" data-lx="${esc(l.id)}">Verwijderen</button>`}</li>`).join('')}</ul></section></div>`}
function bindLeden(){if(!$('#lf'))return;
 $('#lm').onchange=()=>{const l=S.leden.find(x=>x.id===$('#lm').value.trim().toLowerCase());if(l){$('#ld').value=l.dr||'';$('#lr').value=l.rol}};
 $('#lf').onsubmit=e=>{e.preventDefault();const m=$('#lm').value.trim().toLowerCase(),rol=$('#lr').value;if(!MAIL.test(m))return toast('Dat e-mailadres klopt niet');
  if(m===S.user.email.toLowerCase()&&rol!=='beheerder')return toast('Je kan jezelf niet als beheerder verwijderen');
  const uid=$('#lu').value.trim()||S.leden.find(l=>l.id===m)?.uid||'';if(uid&&!/^[\w-]{6,128}$/.test(uid))return toast('Die toegangscode klopt niet');
  put('leden/'+m,{dr:$('#ld').value,rol,...(uid?{uid}:{})});toast(m+' heeft toegang')};
 $('#inv').onclick=async()=>{const u=location.origin+location.pathname;try{await navigator.clipboard.writeText('Dag collega,\n\nOns wachtrooster staat online: '+u+'\n\n1. Open de link en kies "Account aanmaken".\n2. Gebruik het e-mailadres waarop je dit bericht krijgt en kies een wachtwoord.\n3. Klik op de link in de bevestigingsmail. Komt die niet aan? Stuur mij dan de toegangscode die op het scherm staat.\n\nDaarna kan je je desiderata, afwezigheden en wachtwissels zelf ingeven.');toast('Uitnodiging gekopieerd')}catch(e){toast('Kopiëren lukte niet; het adres is '+u)}};
 document.querySelectorAll('[data-lx]').forEach(b=>b.onclick=()=>{const l=S.leden.find(x=>x.id===b.dataset.lx);del('leden/'+l.id);toast(l.id+' heeft geen toegang meer',()=>put('leden/'+l.id,{dr:l.dr||'',rol:l.rol,...(l.uid?{uid:l.uid}:{})}))})}

/* ---------- back-up ---------- */
const backupHtml=()=>`<section style="margin-top:32px"><h2>Back-up</h2><p class="muted small">Bewaar af en toe een kopie van alle gegevens. Terugzetten overschrijft wat er onder dezelfde naam al staat.</p>
 <div class="files"><button id="bx">Back-up downloaden</button><button id="bi">Back-up terugzetten</button><input type="file" id="bf" accept=".json,application/json" hidden></div></section>`;
const PAD=/^(cfg|pref|months|abs|des|swaps)\/[\w.-]+$/;
function bindBackup(){if(!$('#bx'))return;
 $('#bx').onclick=async()=>{try{const data=db?await db.exportAll():L,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'wachtrooster',versie:1,data},null,1)],{type:'application/json'}));a.download='wachtrooster-back-up-'+TODAY+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}catch(e){fout(e,'Back-up mislukt')}};
 $('#bi').onclick=()=>$('#bf').click();
 $('#bf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let o;
  try{o=JSON.parse(await f.text())}catch(x){return toast('Dit bestand kan niet gelezen worden')}
  const data=o?.app==='wachtrooster'&&o.data&&typeof o.data==='object'?o.data:null,ks=Object.keys(data||{});
  if(!ks.length||ks.some(k=>!PAD.test(k)||!data[k]||typeof data[k]!=='object'))return toast('Dit is geen back-up van het wachtrooster');
  modal(`<h2>Back-up terugzetten?</h2><p>Het bestand bevat ${ks.length} onderdelen: ${ks.includes('cfg/main')?'het team en de instellingen, ':''}${ks.filter(k=>k.startsWith('months/')).length} maand(en) rooster en ${ks.filter(k=>k.startsWith('abs/')).length} afwezigheden. Wat er nu onder dezelfde naam staat, wordt overschreven.</p><button class="pri" id="bok">Terugzetten</button>`);
  $('#bok').onclick=async()=>{close();try{if(db)await db.importAll(data);else{Object.assign(L,data);saveL();Object.keys(H).forEach(feed)}toast('Back-up teruggezet')}catch(x){fout(x,'Terugzetten mislukt')}}}}

/* ---------- aanmelden ---------- */
const AF={'auth/invalid-credential':'E-mailadres of wachtwoord klopt niet.','auth/wrong-password':'E-mailadres of wachtwoord klopt niet.','auth/user-not-found':'E-mailadres of wachtwoord klopt niet.','auth/email-already-in-use':'Er bestaat al een account met dit adres. Meld je aan of kies “Wachtwoord vergeten”.','auth/weak-password':'Kies een sterker wachtwoord.','auth/password-does-not-meet-requirements':'Kies een sterker wachtwoord.','auth/invalid-email':'Dat e-mailadres klopt niet.','auth/too-many-requests':'Te veel pogingen. Wacht even en probeer opnieuw.','auth/network-request-failed':'Geen verbinding. Controleer je internet of het ziekenhuisnetwerk.','auth/user-disabled':'Dit account is uitgeschakeld.'};
const af=e=>{console.error(e);return AF[e?.code]||'Er ging iets mis'+(e?.code?' ('+e.code+')':'')+'.'};
const NB={
 regels:()=>'De nieuwste regels zijn nog niet gepubliceerd. Beheerder: plak in Firebase bij Firestore Database → Regels de volledige inhoud van firestore.rules, klik op Publiceren en probeer het na een minuut opnieuw.',
 onbekend:()=>'Het adres '+S.user.email.toLowerCase()+' staat niet in de lijst. Beheerder: controleer de schrijfwijze, en of het document rechtstreeks in de verzameling “leden” staat.',
 code:()=>'Je adres staat in de lijst, maar de toegangscode ontbreekt of is niet dezelfde als de code hieronder. Beheerder: het veld heet “uid”, is van het type string en bevat enkel deze code, zonder aanhalingstekens.'};
let modus='in';
const A={
 laden:()=>S.stale?'<div class="note warn">De server is nog niet bereikbaar. Controleer je verbinding; de app blijft proberen.</div>':'<p class="muted">Rooster laden…</p>',
 fout:()=>'<div class="note warn">De app kon niet volledig laden. Vernieuw de pagina. Blijft dit terugkomen, dan blokkeert het netwerk mogelijk Google Firebase.</div>',
 dicht:()=>'<div class="note warn">De database weigert de toegang. Zijn de regels uit firestore.rules al gepubliceerd? Zie de handleiding, stap 4.</div>',
 uit:()=>{const n=modus==='nieuw',v=modus==='vergeten';return `<div class="login"><h2>${n?'Account aanmaken':v?'Wachtwoord vergeten':'Aanmelden'}</h2>
  ${n?'<p class="muted">Gebruik het e-mailadres waarop je de uitnodiging kreeg.</p>':v?'<p class="muted">Je krijgt een mail met een link om een nieuw wachtwoord te kiezen.</p>':''}
  <form class="f" id="lg"><label>E-mailadres<input type="email" id="gm" required autocomplete="username"></label>
  ${v?'':`<label>Wachtwoord<input type="password" id="gp" required ${n?'minlength="10" autocomplete="new-password"':'autocomplete="current-password"'}></label>${n?'<p class="small muted" style="margin:0">Minstens 10 tekens.</p>':''}<label class="chk"><input type="checkbox" id="gb"> Aangemeld blijven (niet op een gedeelde computer)</label>`}
  <p class="err" id="ge" role="alert"></p><button class="pri">${n?'Account aanmaken':v?'Stuur mij een link':'Aanmelden'}</button></form>
  <div class="bar" style="justify-content:space-between">${modus!=='in'?'<button class="link" data-mo="in">Terug naar aanmelden</button>':'<button class="link" data-mo="nieuw">Account aanmaken</button><button class="link" data-mo="vergeten">Wachtwoord vergeten</button>'}</div></div>`},
 bevestig:()=>`<div class="login"><h2>Bevestig je e-mailadres</h2><p>We stuurden een mail naar <b>${esc(S.user.email)}</b>. Klik op de link in die mail en kom dan hier terug.</p>
  <div class="files"><button class="pri" id="gv">Verder</button><button id="gh">Mail opnieuw sturen</button></div><p class="err" id="ge" role="alert"></p>
  <h3>Geen mail gekregen?</h3><p>Sommige mailboxen houden deze mail tegen. Bezorg dan deze persoonlijke toegangscode aan een beheerder, bijvoorbeeld via een berichtje. Zodra die ingevuld is, klik je op <b>Verder</b>.</p>
  <p class="tile" id="code" style="overflow-wrap:anywhere;user-select:all">${esc(S.user.uid)}</p><button id="gc">Kopieer code</button></div>`,
 geen:()=>`<div class="login"><h2>Nog geen toegang</h2><p>Je bent aangemeld als <b>${esc(S.user.email)}</b>, maar dit adres staat nog niet in de lijst van het wachtrooster. Vraag een beheerder om het toe te voegen. Deze pagina opent vanzelf zodra dat gebeurd is.</p></div>`};
function bindAuth(){
 document.querySelectorAll('[data-mo]').forEach(b=>b.onclick=()=>{const m=$('#gm').value;modus=b.dataset.mo;render();$('#gm').value=m});
 const err=t=>{if($('#ge'))$('#ge').textContent=t};
 if($('#lg'))$('#lg').onsubmit=async e=>{e.preventDefault();const b=$('#lg button'),m=$('#gm').value.trim();b.disabled=true;err('');
  try{if(modus==='vergeten'){await db.resetMail(m);modus='in';render();toast('Als er een account bestaat voor dit adres, is de mail onderweg')}
   else await db[modus==='nieuw'?'signup':'login'](m,$('#gp').value,$('#gb').checked)}
  catch(x){err(af(x));b.disabled=false}};
 if($('#gv'))$('#gv').onclick=async()=>{try{err('Even controleren…');const r=await db.status(S.user.email.toLowerCase());if(r!=='ok')return err(NB[r]());toegang()}catch(x){err(af(x))}};
 if($('#gc'))$('#gc').onclick=async()=>{try{await navigator.clipboard.writeText(S.user.uid);toast('Code gekopieerd')}catch(e){toast('Kopiëren lukte niet; selecteer de code zelf')}};
 if($('#gh'))$('#gh').onclick=async()=>{try{await db.verifyMail();toast('Mail opnieuw verstuurd')}catch(x){err(af(x))}}}

/* ---------- tekenen ---------- */
const pickMe=()=>locked()?'<div class="empty"><h2>Geen arts gekoppeld</h2><p>Je account is niet aan een arts gekoppeld. Je kan het rooster en de verdeling wel bekijken.</p></div>':`<div class="empty"><h2>${web()?'Voor welke arts?':'Wie ben je?'}</h2><p>${web()?'Als beheerder kan je dit voor elke arts invullen.':'Kies je naam om je desiderata en wissels te beheren.'}</p><select id="pm">${dopt('','— kies een naam —')}</select></div>`;
const bindMe=()=>{if($('#pm'))$('#pm').onchange=e=>setMe(e.target.value)};
function setMe(v){me=v;if(!web())try{localStorage.setItem('wr.me',v)}catch(e){}render()}

// Wie midden in een formulier zit, verliest zijn invoer niet als een collega iets wijzigt.
let bezig=false,gemeld=false;
$('#app').addEventListener('input',e=>{if(e.target.closest('form,table'))bezig=true});
$('#app').addEventListener('submit',()=>{bezig=false},true);
function vers(){if(!bezig||!S.ready||S.auth!=='in')return render();if(!gemeld){gemeld=true;toast('Een collega wijzigde iets. Je ziet het zodra je opslaat of van tabblad wisselt.')}}

function render(){bezig=gemeld=false;
 const binnen=S.auth==='in';
 $('#tabs').hidden=!binnen;$('#uit').hidden=!S.user;$('#mel').hidden=!binnen||locked();$('#naam').hidden=!binnen||!locked();
 if(!binnen){$('#app').innerHTML=A[S.auth]();bindAuth();return}
 const h=(location.hash||'#rooster').slice(1),v=Object.hasOwn(V,h)&&(h!=='team'||isAdmin())?h:'rooster';
 const sel=$('#me');$('#met').textContent=web()?'Invullen voor':'Ik ben';sel.innerHTML=dopt(me,'— kies een naam —');sel.value=me;
 $('#naam').textContent=S.lid?.dr?nm(S.lid.dr):S.user?.email||'';
 const inc=S.swaps.filter(w=>me&&w.status==='open'&&w.from!==me&&(w.to===me||(!w.to&&dr(me)?.wacht!==false))).length;
 document.querySelectorAll('#tabs a').forEach(a=>{const k=a.getAttribute('href').slice(1);a.hidden=k==='team'&&!isAdmin();a.removeAttribute('aria-current');if(k===v)a.setAttribute('aria-current','page');a.querySelector('.badge')?.remove();if(k==='wissels'&&inc)a.insertAdjacentHTML('beforeend',`<span class="badge">${inc}</span>`)});
 if(!S.ready){$('#app').innerHTML=A.laden();return}
 let kop='';if(S.local)kop+='<div class="note warn">Demomodus: de database is nog niet gekoppeld. Alles wat je invult, blijft alleen in deze browser.</div>';
 if(S.stale)kop+='<div class="note warn">Geen verbinding met de server; wat je ziet is mogelijk niet het laatste rooster.</div>';
 if(!docs().length&&v!=='team'){$('#app').innerHTML=kop+`<div class="empty"><h2>Welkom</h2><p>${isAdmin()?'Stel eerst het team in, of zet een back-up terug.':'Het team is nog niet ingesteld. Een beheerder doet dat eerst.'}</p>${isAdmin()?'<a href="#team">Naar Team &amp; instellingen</a>':''}</div>`;return}
 const y=scrollY;$('#app').innerHTML=kop+V[v]();V[v].bind?.();scrollTo(0,y)}
$('#me').onchange=e=>setMe(e.target.value);
$('#uit').onclick=async()=>{await db.logout();location.reload()};
addEventListener('hashchange',()=>{scrollTo(0,0);render()});
// Een app die dagen openstaat, moet de juiste "vandaag" tonen.
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(ymd(new Date())!==TODAY&&!bezig)return location.reload();if(S.auth==='bevestig')$('#gv')?.click()});

/* ---------- opstarten ---------- */
let stop=[];
function toegang(){stop.forEach(f=>f());stop=[];S.auth='laden';render();
 const t=setTimeout(()=>{S.stale=true;vers()},10000),zeker=new Set();let gestart=false,ledenAan=false;
 const weg=e=>{console.error(e);toast('Verbinding met het rooster verloren. Vernieuw de pagina.')};
 stop.push(()=>clearTimeout(t),db.onLid(S.user.email.toLowerCase(),lid=>{
  if(!lid){if(gestart)return location.reload();clearTimeout(t);S.stale=false;S.auth='geen';return render()}
  const nieuw=JSON.stringify(lid)!==JSON.stringify(S.lid);S.lid=lid;S.auth='in';
  if(locked()||nieuw&&lid.dr)me=lid.dr||'';S.ro=locked()&&!lid.dr;
  if(!gestart){gestart=true;Object.keys(H).forEach(c=>stop.push(db.onColl(c,(r,ok)=>{H[c](r);if(ok)zeker.add(c);else if(S.ready)zeker.delete(c);
    if(zeker.size===Object.keys(H).length){S.ready=1;S.stale=false;clearTimeout(t)}if(S.ready)vers()},weg)))}
  if(isAdmin()&&!ledenAan){ledenAan=true;stop.push(db.onLeden(r=>{S.leden=r;vers()},weg))}
  if(nieuw)render()},e=>{console.error(e);clearTimeout(t);S.auth='dicht';render()}))}
async function begin(){render();
 let conf;try{conf=(await import('./config.js')).default}catch(e){console.error(e);S.auth='fout';return render()}
 if(!conf.apiKey){S.local=true;S.auth='in';try{L=JSON.parse(localStorage.getItem('wr.local')||'{}')}catch(e){L={}}Object.keys(H).forEach(feed);return}
 me='';
 try{db=(await import('./store.js')).connect(conf)}catch(e){console.error(e);S.auth='fout';return render()}
 db.onUser(async u=>{S.user=u;if(!u){stop.forEach(f=>f());stop=[];S.lid=null;S.auth='uit';return render()}
  let ok=u.emailVerified;if(!ok)try{ok=await db.status(u.email.toLowerCase())==='ok'}catch(e){}
  if(!ok){S.auth='bevestig';return render()}toegang()});
 addEventListener('offline',()=>{S.stale=true;vers()});addEventListener('online',()=>{S.stale=false;vers()})}
begin();
