// Test Playwright : retouche LOCALE par clic-glisse (le reste du tracé reste identique) + bouton Retour (pile d'états).
// usage : node tools/tests/itineraires-glisser.test.js [région]   (défaut : pde)
const {chromium,devices}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),Z=process.argv[2]||'pde';
const MIME={'.html':'text/html','.js':'application/javascript','.json':'application/json','.geojson':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/json'};
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':'  KO  ')+m);if(!c)fail++};
(async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});await ctx.addInitScript(()=>{try{localStorage.setItem('itin-decl-v1','1');window.__TTOFF=true;document.addEventListener('DOMContentLoaded',()=>{const c=document.getElementById('it-offok');if(c)c.checked=true});localStorage.setItem('champi-tour2','vu')}catch(e){}});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack||e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='loc.test')return r.abort();const f=path.join(ROOT,decodeURIComponent(u.pathname));
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:MIME[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)})});
 await p.goto('https://loc.test/index.html?r='+Z);await p.waitForFunction(()=>window.ITIN&&typeof currentClass!=='undefined'&&currentClass,null,{timeout:90000});await p.evaluate(()=>ITIN.setSeed(20261123));await p.waitForTimeout(2500);
 await p.evaluate(()=>{const m=document.getElementById('menu-close');});
 // prépare un trajet A→B
 const pre=await p.evaluate(async()=>{
  const g=await ITIN.loadGraph(),$=i=>document.getElementById(i),sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const mk=k=>L.latLng(g.lat0+g.SY[k]/g.ky,g.lon0+g.SX[k]/g.kx);
  const inW=k=>{const c=(g.SM[2*k]-meta.x0)/meta.res,r=(meta.y1-g.SM[2*k+1])/meta.res;return c>150&&r>150&&c<meta.cols-150&&r<meta.rows-150};
  const cand=[];for(let i=0;i<g.SX.length;i+=Math.floor(g.SX.length/4000)||1)if(inW(i)&&g.cls[g.SE[i]]>=4)cand.push(i);
  const mid=cand[Math.floor(cand.length/2)],d=(i,j)=>Math.hypot((g.SX[i]-g.SX[j]),(g.SY[i]-g.SY[j]));
  const near=(k,r1,r2)=>{for(const i of cand)if(d(i,k)>r1&&d(i,k)<r2)return i;return -1};
  const A=mid,B=near(A,1500,2500);ITIN.setPt('A',mk(A));ITIN.setPt('B',mk(B));
  $('it-go').click();for(let i=0;i<300;i++){await sleep(100);if($('it-res').innerHTML)break}await sleep(500);
  window.__mk=mk;return {len:ITIN.last.len}});
 await p.waitForTimeout(800);
 // point de départ du glisser : milieu du tracé, en pixels d'écran
 const pick=async()=>p.evaluate(()=>{const ll=ITIN.last.ll,m=ll[Math.floor(ll.length/2)],c=map.latLngToContainerPoint(m),r=map.getContainer().getBoundingClientRect();
   return {x:r.left+c.x,y:r.top+c.y,center:map.getCenter()}});
 const s1=await pick();ok(pre.len>0,'trajet A→B de base ('+Math.round(pre.len)+' m)');
 const snapS=()=>p.evaluate(()=>({ll:ITIN.last.ll.map(l=>[l.lat??l[0],l.lng??l[1]]),len:ITIN.last.len,wp:ITIN.WP.length,undo:!document.getElementById('it-undo').disabled}));
 const q0=await snapS();ok(!q0.undo,'bouton Retour désactivé au départ');
 const pk=async f=>p.evaluate(f=>{const ll=ITIN.last.ll,m=ll[Math.floor(ll.length*f)],c=map.latLngToContainerPoint(m),r=map.getContainer().getBoundingClientRect();return {x:r.left+c.x,y:r.top+c.y}},f);
 const drag=async(f,dx,dy)=>{const s=await pk(f);await p.mouse.move(s.x,s.y);await p.mouse.down();await p.mouse.move(s.x+dx/2,s.y+dy/2,{steps:4});await p.mouse.move(s.x+dx,s.y+dy,{steps:4});await p.mouse.up()};
 const waitWp=n=>p.waitForFunction(n=>ITIN.WP.length===n,n,{timeout:60000}).catch(()=>{}).then(()=>p.waitForTimeout(1200));
 // 1) un glisser au milieu : le début et la fin du tracé restent strictement identiques
 await drag(0.5,25,-70);await waitWp(1);const q1=await snapS();
 ok(q1.wp===1,'1 point ajouté');
 const same=(a,b,n,fromEnd)=>{let c=0;for(let i=0;i<n;i++){const x=fromEnd?a[a.length-1-i]:a[i],y=fromEnd?b[b.length-1-i]:b[i];if(Math.abs(x[0]-y[0])<1e-7&&Math.abs(x[1]-y[1])<1e-7)c++}return c};
 const n=Math.floor(q0.ll.length*0.12);
 ok(same(q0.ll,q1.ll,n,false)===n,'début du tracé inchangé ('+n+' points)');
 ok(same(q0.ll,q1.ll,n,true)===n,'fin du tracé inchangée ('+n+' points)');
 ok(q1.undo,'bouton Retour actif');
 // 2) 2e glisser : le 1er point reste en 1re position, nouveau point inséré dans l'ordre du tronçon touché
 const w1=await p.evaluate(()=>[ITIN.WP[0].ll.lat,ITIN.WP[0].ll.lng]);
 await drag(0.85,-30,40);await waitWp(2);const q2=await snapS();
 const w=await p.evaluate(()=>ITIN.WP.map(x=>[x.ll.lat,x.ll.lng]));
 ok(q2.wp===2&&Math.abs(w[0][0]-w1[0])<1e-9,'le point 1 reste en 1re position (ordre non modifié)');
 ok(same(q1.ll,q2.ll,Math.floor(q1.ll.length*0.1),false)>=Math.floor(q1.ll.length*0.1)-1,'début du tracé toujours identique');
 // 3) déplacement d'un marqueur : seules les étapes voisines changent
 // 4) Retour x2
 await p.evaluate(()=>document.getElementById('it-undo').click());await p.waitForTimeout(500);let r=await snapS();
 ok(r.wp===1&&r.ll.length===q1.ll.length&&Math.abs(r.len-q1.len)<1e-6,'Retour 1 : état avec 1 point rétabli à l\'identique');
 await p.evaluate(()=>document.getElementById('it-undo').click());await p.waitForTimeout(500);r=await snapS();
 ok(r.wp===0&&r.ll.length===q0.ll.length&&Math.abs(r.len-q0.len)<1e-6,'Retour 2 : tracé d\'origine rétabli à l\'identique');
 ok(!r.undo,'bouton Retour désactivé quand la pile est vide');
 ok(errs.length===0,'aucune erreur de script'+(errs.length?' : '+errs[0]:''));
 await p.screenshot({path:'/tmp/glisser-local.png'});
 await b.close();console.log(fail?'ÉCHEC':'OK');process.exit(fail?1:0)})();
