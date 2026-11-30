// Test Playwright : retours de sortie (bredouille, note 0-3 étoiles) : stockage séparé des coins, instantané de la carte, sauvegarde/restauration, envoi chiffré v:2.
// usage : node tools/tests/retours.test.js [région]   (défaut : pde)
const {chromium,devices}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),Z=process.argv[2]||'pde';
const MIME={'.html':'text/html','.js':'application/javascript','.json':'application/json','.geojson':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':'  KO  ')+m);if(!c)fail++};
(async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 await ctx.addInitScript(()=>{try{localStorage.setItem('itin-decl-v1','1');window.__TTOFF=true;localStorage.setItem('champi-tour2','vu')}catch(e){}});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack||e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.hostname==='champi-partage.champi-2026.workers.dev')return r.fulfill({status:200,contentType:'application/json',body:'{"id":"test"}'});
  if(u.hostname!=='loc.test')return r.abort();const f=path.join(ROOT,decodeURIComponent(u.pathname));
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:MIME[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)})});
 await p.goto('https://loc.test/index.html?r='+Z);await p.waitForFunction(()=>typeof currentClass!=='undefined'&&currentClass&&window.retourAdd,null,{timeout:90000});
 // 0) notation refusée si les prévisions sont trop anciennes
 await p.evaluate(()=>{window.__fc=meteo.fc_run;meteo.fc_run=new Date(Date.now()-3*864e5).toISOString()});
 const o0=await p.evaluate(()=>({live:retourLive().ok,n:retourAdd('note',46.5,6.6,3),b:retourBox(L.latLng(46.5,6.6)).includes('data-rtb="3"')}));
 ok(!o0.live&&o0.n===null&&!o0.b,'prévisions de 3 jours : pas de notation en étoiles');
 await p.evaluate(()=>{meteo.fc_run=new Date().toISOString();state.mode='site';state.retours=[]});
 // 1) un point en forêt : bredouille puis note ; pas d'effet sur les coins ni sur la carte
 const a=await p.evaluate(()=>{let i=-1;for(let k=0;k<currentClass.length;k+=97)if(currentClass[k]!==255){i=k;break}
  const ll=L.latLng(meta.y1?0:0,0);const cx=meta.x0+(i%meta.cols+.5)*meta.res,cy=meta.y1-(Math.floor(i/meta.cols)+.5)*meta.res,q=L.Projection.SphericalMercator.unproject(L.point(cx,cy));window.__ll=q;
  const before=currentClass.slice(0,2000).join(),n0=state.coins.length;
  const r1=retourAdd('bredouille',q.lat,q.lng,0),r2=retourAdd('note',q.lat,q.lng,2);
  return {i,r1,r2,coins:state.coins.length===n0,same:before===currentClass.slice(0,2000).join(),ls:JSON.parse(localStorage.getItem('champi-retours')||'[]').length,lc:(localStorage.getItem('pleiades-coins')||'[]')}});
 ok(a.i>=0,'cellule en forêt trouvée');
 ok(a.r1.t==='bredouille'&&a.r2.t==='note'&&a.r2.stars===2,'bredouille et note créées');
 ok(/^\d{4}-\d{2}-\d{2}$/.test(a.r1.date)&&a.r1.sp&&a.r1.mode==='lieu'&&a.r1.pct!=null&&a.r1.cls!=null,'instantané : jour exact, espèce, mode, pct, cls ('+JSON.stringify(a.r1)+')');
 ok(a.coins&&a.ls===2,'stockés sous champi-retours, state.coins inchangé');ok(a.same,'aucun effet sur la carte');
 // 2) boutons de la fiche
 const bx=await p.evaluate(()=>{const h=retourBox(window.__ll);const d=document.createElement('div');d.innerHTML=h;document.body.appendChild(d);retourBind(d);const n0=state.retours.length;
  d.querySelector('[data-rtb="b"]').click();const n1=state.retours.length;d.querySelector('[data-rtu]').click();return {n0,n1,n2:state.retours.length,btn:h.match(/data-rtb/g).length}});
 ok(bx.btn===5&&bx.n1===bx.n0+1&&bx.n2===bx.n0,'fiche : 5 boutons ; enregistrer puis annuler');
 // 3) liste, export CSV, sauvegarde/restauration (fusion sans doublon)
 const c=await p.evaluate(async()=>{renderRetours();const rows=document.querySelectorAll('#rt-list .coin').length;
  const saved=JSON.stringify(state.retours);const m1=retoursMerge(JSON.parse(saved));state.retours=[];const m2=retoursMerge(JSON.parse(saved));return {rows,m1,m2,n:state.retours.length}});
 ok(c.rows===2,'liste : 2 retours');ok(c.m1===0,'fusion : pas de doublon');ok(c.m2===2&&c.n===2,'fusion : 2 retours rechargés');
 // 4) envoi chiffré : enveloppe v:2 avec « retours », jour exact, position floutée, sans id
 const d=await p.evaluate(async()=>{window.__pl=null;seEncrypt=async(pub,o)=>{window.__pl=o;return {v:1,epk:'a',iv:'b',ct:'c'}};
  document.getElementById('se-consent').checked=true;document.getElementById('se-send').click();await new Promise(r=>setTimeout(r,500));return {pl:window.__pl,msg:document.getElementById('se-msg').textContent}});
 const r=d.pl&&d.pl.retours&&d.pl.retours[0];
 ok(d.pl&&d.pl.v===2&&d.pl.retours.length===2&&!d.pl.coins,'enveloppe v:2 avec 2 retours ('+d.msg+')');
 ok(r&&!('id' in r)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.prec==='500m'&&Math.abs(r.lat-a.r1.lat)<.0051,'jour exact, position floutée, sans identifiant');
 const e=await p.evaluate(async()=>{document.getElementById('se-consent').checked=true;document.getElementById('se-send').click();await new Promise(r=>setTimeout(r,300));return document.getElementById('se-msg').textContent});
 ok(/Rien de nouveau/.test(e),'un retour n\'est envoyé qu\'une fois');
 ok(!errs.length,'aucune erreur JS'+(errs.length?' : '+errs[0]:''));
 await b.close();console.log(fail?'ÉCHEC':'OK');process.exit(fail?1:0)})();
