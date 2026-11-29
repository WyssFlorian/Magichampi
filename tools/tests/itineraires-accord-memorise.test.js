// Test Playwright : « Mémoriser mon choix » de l'avertissement hors chemin (mode sportif). usage : node tools/tests/itineraires-accord-memorise.test.js [région]
const {chromium,devices}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),Z=process.argv[2]||'pde';
const MIME={'.html':'text/html','.js':'application/javascript','.json':'application/json','.geojson':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/json'};
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':'  KO  ')+m);if(!c)fail++};
(async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack||e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='loc.test')return r.abort();const f=path.join(ROOT,decodeURIComponent(u.pathname));
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:MIME[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)})});
 const load=async()=>{await p.goto('https://loc.test/index.html?r='+Z);await p.waitForFunction(()=>window.ITIN&&document.getElementById('it-offmem'),null,{timeout:90000})};
 await load();
 const st=()=>p.evaluate(()=>{const $=i=>document.getElementById(i),vis=e=>e.offsetParent!==null||getComputedStyle(e).display!=='none';
  return{ok:$('it-offok').checked,mem:$('it-offmem').checked,ls:localStorage.getItem('itin-offok-v1'),lab:$('it-offbox').style.display}});
 await p.evaluate(()=>{const $=i=>document.getElementById(i);$('it-offbox').hidden=false;$('it-offmem').checked=true;$('it-offmem').onchange()});
 let s=await st();ok(s.ok&&s.mem&&s.ls==='1'&&s.lab==='none','mémorisation : accord coché, avertissement replié');
 await load();await p.evaluate(()=>document.getElementById('it-max').dispatchEvent(new Event('change')));
 s=await st();ok(s.ok&&s.mem&&s.lab==='none','après rechargement : toujours coché et replié');
 s=await p.evaluate(()=>{const $=i=>document.getElementById(i);return{pc:$('o-offmem').checked,box:$('it-offbox').style.display}});ok(s.pc&&s.box==='none','case des préférences cochée automatiquement');
 await p.evaluate(()=>document.getElementById('o-offmem').click());
 s=await st();ok(!s.ok&&!s.mem&&s.ls===null,'décocher la case des préférences : oublie le choix');
 s=await p.evaluate(()=>document.getElementById('it-offbox').style.display);ok(s==='','avertissement de nouveau visible si besoin');
 ok(errs.length===0,'aucune erreur de script '+errs.join('|').slice(0,200));
 await b.close();process.exit(fail?1:0)})();
