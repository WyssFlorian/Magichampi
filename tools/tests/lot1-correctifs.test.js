// Test du lot 1 de la revue du 23 déc. 2026 : cantons des communes, hachures en tirets, fiches de russules, retours floutés, suppression.
// usage : node tools/tests/lot1-correctifs.test.js [région]   (défaut : ple)
const {chromium,devices}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),Z=process.argv[2]||'ple';
const MIME={'.html':'text/html','.js':'application/javascript','.json':'application/json','.geojson':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':'  KO  ')+m);if(!c)fail++};
const src=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
// 1) toute commune hors du canton de Vaud (limites/communes.geojson) présente dans une région est dans CANTON_OF
{const co=JSON.parse('{'+/const CANTON_OF=\{([\s\S]*?)\};/.exec(src)[1]+'}');
 const vd=new Set(JSON.parse(fs.readFileSync(path.join(ROOT,'limites/communes.geojson'),'utf8')).features.map(f=>f.properties.NAME));
 const miss=new Set();
 for(const d of fs.readdirSync(ROOT)){const f=path.join(ROOT,d,'data.json');if(!fs.existsSync(f))continue;const j=JSON.parse(fs.readFileSync(f,'utf8'));
  for(const n of (j.meta||j).zcl||[])if(n&&!vd.has(n)&&!co[n])miss.add(d+':'+n)}
 ok(!miss.size,'communes hors Vaud toutes rattachées à un canton'+(miss.size?' ; manquent : '+[...miss].slice(0,10).join(', '):''))}
// 2) fiches de russules : aucun conseil de goûter cru
ok(!/recracher|goûter un minuscule/.test(src),'aucune fiche ne conseille de goûter un morceau cru');
// 3) retours floutés : pas d'id de zone envoyé
ok(/if\(blur\)delete q\.zone/.test(src),'retours floutés : zone retirée du paquet');
(async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 await ctx.addInitScript(()=>{try{localStorage.setItem('itin-decl-v1','1');window.__TTOFF=true;localStorage.setItem('champi-tour2','vu')}catch(e){}});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack||e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='loc.test')return r.abort();const f=path.join(ROOT,decodeURIComponent(u.pathname));
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:MIME[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)})});
 await p.goto('https://loc.test/index.html?r='+Z);await p.waitForFunction(()=>typeof currentClass!=='undefined'&&currentClass&&typeof huntBuild==='function',null,{timeout:90000});
 // 4) un jour où seule la chasse individuelle est ouverte : tirets oui, battues non
 const r=await p.evaluate(()=>{
  let day=null;for(let d=new Date(Date.UTC(2026,8,1));d<new Date(Date.UTC(2027,1,1));d=new Date(d.getTime()+864e5)){const ds=d.toISOString().slice(0,10);
   if(["VD","FR"].some(c=>huntOn(c,ds).length)&&["VD","FR"].every(c=>!huntColl(c,ds).length)){day=ds;break}}
  if(!day)return {none:true};
  const old=seasonDate;seasonDate=()=>day;huntKey="";huntBuild();
  const o={day,coll:huntMask.any,ind:huntMaskI.any,arr:huntArr.some(v=>v)};seasonDate=old;return o});
 if(r.none)console.log('  --  aucun jour « individuelle seule » dans HUNT : test des tirets ignoré');
 else{ok(r.ind&&!r.coll&&!r.arr,'jour '+r.day+' : tirets affichés, pas de battues ('+JSON.stringify(r)+')')}
 // 5) suppression : « effacé » seulement si le serveur confirme
 const msgs=await p.evaluate(async()=>{const out=[];const orig=window.fetch;
  for(const resp of [{deleted:true},{deleted:false},{error:"stockage"}]){window.fetch=async()=>({ok:!resp.error,status:resp.error?502:200,json:async()=>resp});
   const o={secret:"a".repeat(32),sent:{},subs:[{i:"0".repeat(32),m:"2026-12"}]};localStorage.setItem("champi-partage",JSON.stringify(o));
   seSetup();document.getElementById("se-del").click();await new Promise(r=>setTimeout(r,200));out.push(document.getElementById("se-msg").textContent)}
  window.fetch=orig;return out});
 ok(/1 envoi effacé\./.test(msgs[0]),'suppression confirmée : « effacé » ('+msgs[0]+')');
 ok(/déjà absent/.test(msgs[1])&&!/1 envoi effacé/.test(msgs[1]),'serveur « déjà absent » : message distinct ('+msgs[1]+')');
 ok(/Échec/.test(msgs[2]),'erreur serveur : échec annoncé ('+msgs[2]+')');
 ok(!errs.length,'aucune erreur JS '+errs.slice(0,2).join('|'));
 await b.close();console.log(fail?fail+' échec(s)':'tout est bon');process.exit(fail?1:0)})();
