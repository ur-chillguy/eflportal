/* Ular Tangga Arena: UI, alur room, dadu swipe */
'use strict';
const A={role:'home',code:'',net:null,host:null,cfg:null,inSnap:false,helloT:null,lastRolled:false,diceBusy:false,sw:null,botT:null};
const show=(id,on)=>{ const e=$(id); if(e) e.classList[on===false?'remove':'add']('on'); };
let myAv=null, authInfo=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(t,ms){ const e=$('#toast'); e.textContent=t; e.style.display='block'; clearTimeout(toast.t); toast.t=setTimeout(()=>e.style.display='none',ms||2600); }
/* ---------- avatar ---------- */
function drawFace(cvs,av,anim){
  const c=cvs.getContext('2d'); let tries=0;
  const go=()=>{ const sh=lpcSheet(av,anim||'walk'); if(sh){ c.clearRect(0,0,64,64); c.imageSmoothingEnabled=false; c.drawImage(sh,0,128,64,64,0,0,64,64); } else if(tries++<40) setTimeout(go,150); };
  go();
}
function pvDraw(){ drawFace($('#pv'),myAv); }
async function initIdentity(){
  if(QS.get('n')) ID.name=QS.get('n'); $('#nm').value=ID.name; $('#tx').value=lsg('ut-tix','');
  const q=QS.get('r')||QS.get('join'); if(q) $('#cd').value=q.toUpperCase().slice(0,4);
  authInfo=await detectAuth();
  if(authInfo&&authInfo.av){ myAv=authInfo.av; ID.acc=true; if(!ID.name||QS.has('useprofile')){ ID.name=(authInfo.name||'').slice(0,14); $('#nm').value=ID.name; }
    $('#who').innerHTML='Masuk sebagai <b>'+esc(authInfo.name||'mahasiswa EFL')+'</b> · avatar EFL World dipakai'; $('#shuf').style.display='none'; }
  else { let a=null; try{ a=JSON.parse(lsg('ut-av','null')); }catch(e){} myAv=a&&avNorm(a)||randAv(); ID.acc=false; $('#who').innerHTML=authInfo?'Avatar EFL World belum dibuat · memakai avatar acak':'Belum login · memakai avatar acak'; $('#shuf').style.display='inline-block'; }
  pvDraw();
  const sv=JSON.parse(lsg('ut-host','null')||'null'); if(sv&&Date.now()-sv.t<20*60000&&sv.room&&sv.room.stage!=='over'&&sv.room.stage!=='lobby'){ $('#resumeRow').style.display='flex'; $('#bResume').textContent='Lanjutkan room '+sv.code+' (tuan rumah)'; $('#bResume').onclick=()=>resumeHost(sv); }
  if(QS.get('create')) { $('#nm').value=$('#nm').value||'Host'; setTimeout(()=>openHost({mode:QS.get('create'),type:QS.get('type')||'room',winners:+(QS.get('w')||1)}),300); }
  else if(QS.has('autojoin')&&$('#cd').value.length===4) setTimeout(()=>doJoin(),400);
}
$('#shuf').onclick=()=>{ myAv=randAv(); lss('ut-av',JSON.stringify(myAv)); pvDraw(); };
function getName(){ let n=$('#nm').value.trim().slice(0,14); if(!n) n='Pemain'+Math.floor(Math.random()*90+10); ID.name=n; lss('ut-name',n); return n; }
/* ---------- buat / gabung ---------- */
$('#bCreate').onclick=()=>{ auInit(); show('#mCreate'); };
$('#cCancel').onclick=()=>show('#mCreate',false);
$('#cGo').onclick=()=>{ auInit(); const f=n=>{ const e=document.querySelector('input[name='+n+']:checked'); return e&&e.value; }; show('#mCreate',false); openHost({mode:f('mode'),type:f('type'),winners:+f('w')}); };
function newNet(code,solo){ const n=solo?new NullNet(code):new Net(code); n.st=s=>{ const c=$('#conn'); if(s==='ok'){ c.style.display='none'; } else { c.textContent=s==='err'?'Koneksi realtime gagal. Cek internet / pengaturan Realtime Supabase.':'Koneksi terputus…'; c.style.display='block'; } }; return n; }
function openHost(o){
  const name=getName(); const code=codeGen();
  const cfg={code,mode:o.mode,type:o.type,winners:Math.max(1,Math.min(5,o.winners||1)),needTix:o.type==='final',speed:FAST?.3:1,capMs:FAST?60000:240000};
  A.cfg=cfg; A.role='host'; A.code=code; A.net=newNet(code);
  A.host=new Host(cfg,A.net,onMsg); A.net.h=m=>{ A.host.onNet(m); if(m.t==='react') onMsg(m); };
  A.net.open(); afterHostOpen(name);
}
function resumeHost(sv){
  const name=getName(); A.cfg=sv.cfg; A.role='host'; A.code=sv.code; A.net=newNet(sv.code,!!sv.cfg.solo); A.host=Host.resume(sv,A.net,onMsg); A.net.h=m=>{ A.host.onNet(m); if(m.t==='react') onMsg(m); };
  A.net.open(); afterHostOpen(name,true);
}
function afterHostOpen(name,resumed){
  const h=A.host, r=h.room, now=Date.now();
  if(r.cfg.mode==='phone'&&!resumed){ r.hello({pid:ID.pid,name,av:myAv,acc:ID.acc,tix:lsg('ut-tix','')},now); }
  h.start(); applySnap(r.snap(now),true); A.inSnap=true; enterRoom();
  if(resumed) setTimeout(()=>{ toast('Game dijeda. Tekan "Lanjut" kalau semua pemain sudah kembali.',4000); onMsg({t:'pause',on:true}); },300);
}
$('#bSolo').onclick=()=>{ auInit(); show('#mSolo'); };
$('#sCancel').onclick=()=>show('#mSolo',false);
$('#sGo').onclick=()=>{ auInit(); const e=document.querySelector('input[name=nb]:checked'); show('#mSolo',false); openSolo(+(e&&e.value||3)); };
function openSolo(nb){
  const name=getName(); const code=codeGen();
  const cfg={code,mode:'phone',type:'room',winners:1,needTix:false,solo:true,speed:FAST?.3:1,capMs:FAST?60000:240000};
  A.cfg=cfg; A.role='host'; A.code=code; A.net=newNet(code,true);
  A.host=new Host(cfg,A.net,onMsg); A.net.h=()=>{}; A.net.open(); afterHostOpen(name);
  A.host.addBots(nb); applySnap(A.host.room.snap(Date.now()),true);
  A.host.room.start(Date.now());
}
/* ---------- kamera ---------- */
$('#cFol').onclick=()=>{ C.camFollow=!C.camFollow; if(C.camFollow) C.uz=1; else { C.pan.x=C.cx; C.pan.y=C.cy; } updateScreens(); };
$('#cIn').onclick=()=>{ C.uz=Math.min(3,C.uz*1.3); };
$('#cOut').onclick=()=>{ C.uz=Math.max(.75,C.uz/1.3); };
(function(){ const cv=$('#cv'); let d=null;
  cv.addEventListener('pointerdown',e=>{ d={x:e.clientX,y:e.clientY,px:C.pan.x,py:C.pan.y,m:false}; });
  cv.addEventListener('pointermove',e=>{ if(!d) return; const dx=e.clientX-d.x, dy=e.clientY-d.y; if(!d.m&&Math.hypot(dx,dy)<8) return;
    if(!d.m){ d.m=true; if(C.camFollow){ C.camFollow=false; d.px=C.pan.x=C.cx; d.py=C.pan.y=C.cy; updateScreens(); } }
    const s=(V.S||40)/V.dpr; C.pan.x=d.px-dx/s; C.pan.y=d.py+dy/(s*V.sin); });
  const up=()=>{ d=null; }; cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{ e.preventDefault(); C.uz=Math.max(.75,Math.min(3,C.uz*(e.deltaY<0?1.12:1/1.12))); },{passive:false});
})();
$('#bJoin').onclick=()=>{ auInit(); doJoin(); };
function doJoin(){
  const code=$('#cd').value.trim().toUpperCase(); if(code.length!==4){ $('#hmsg').textContent='Kode room itu 4 huruf.'; return; }
  const name=getName(); lss('ut-tix',$('#tx').value.trim().toUpperCase()); A.code=code; A.role='player'; A.inSnap=false;
  $('#hmsg').textContent='Menghubungkan ke room '+code+'…'; A.net=newNet(code); A.net.h=m=>{ if(m&&m.t==='snap'&&!A.inSnap){ const me=m.snap.players.find(p=>p.pid===ID.pid); if(me){ A.inSnap=true; onMsg(m); enterRoom(); return; } } if(A.inSnap||m.t==='deny') onMsg(m); };
  A.net.st=s=>{ if(s==='ok') sendHello(); if(s==='err') $('#hmsg').textContent='Koneksi realtime gagal. Coba lagi.'; };
  A.net.open(); let tries=0;
  A.helloT=setInterval(()=>{ if(!A.inSnap){ if(++tries>7){ clearInterval(A.helloT); $('#hmsg').textContent='Room '+code+' tidak ditemukan atau tuan rumah belum online.'; A.net.close(); A.role='home'; } else sendHello(); } else { A.net.send({t:'hb',pid:ID.pid}); if(!C.pl[ID.pid]) sendHello(); if(nowMs()-C.lastMsg>14000) showConn('Tuan rumah tidak terdengar… menunggu'); else showConn(null); } },3500);
}
function showConn(t){ const c=$('#conn'); if(t){ c.textContent=t; c.style.display='block'; } else if(A.net&&A.net.ok) c.style.display='none'; }
function sendHello(){ A.net.send({t:'hello',pid:ID.pid,name:ID.name,av:myAv,acc:ID.acc,tix:lsg('ut-tix','')}); }
HK.deny=m=>{ clearInterval(A.helloT); $('#hmsg').textContent=m.why; A.net.close(); A.role='home'; };
HK.kicked=()=>{ alert('Kamu dikeluarkan dari room.'); location.href=location.pathname; };
/* ---------- masuk room ---------- */
function enterRoom(){
  show('#home',false); show('#mCreate',false); updateScreens();
  if(BOT) setInterval(botStep,500);
}
function me(){ return C.pl[ID.pid]||null; }
function isPlayer(){ const p=me(); return !!(p&&p.alive&&!p.spec); }
function updateScreens(){
  const s=C.snap; if(!s) return; const lob=s.stage==='lobby', over=s.stage==='over';
  show('#lobby',lob); show('#hud',!lob&&!over||(over&&false));
  if(over){ show('#hud',false); }
  const p=me(), player=isPlayer();
  const ctrl=s.mode==='big'&&A.role!=='host'&&player&&!over;
  document.body.classList.toggle('ctrl',ctrl);
  C.view=lob||over?'none':ctrl?'none':(s.mode==='phone'&&player&&!(p&&p.fin))?'follow':'board';
  show('#cam',C.view!=='none'); $('#cFol').classList.toggle('act',C.view==='follow'&&C.camFollow);
  show('#hc',A.role==='host'&&!lob&&!over); $('#hSnd').textContent=AU.on?'🔊':'🔇';
  show('#react',!lob&&!over&&!player);
  const bottom=(player&&!lob)?(s.mode==='big'&&A.role!=='host'?210:190):0; document.documentElement.style.setProperty('--invb',(player?bottom:0)+'px');
  if(lob) renderLobby(s); else renderHud();
}
/* ---------- lobby ---------- */
let qrFor='';
function drawQR(url){
  if(qrFor===url) return; qrFor=url; const q=qrcode(0,'M'); q.addData(url); q.make(); const n=q.getModuleCount(), c=$('#qr'), g=c.getContext('2d'), sz=c.width, pad=10, cell=(sz-pad*2)/n;
  g.fillStyle='#fff'; g.fillRect(0,0,sz,sz); g.fillStyle='#07161F'; for(let r=0;r<n;r++) for(let k=0;k<n;k++) if(q.isDark(r,k)) g.fillRect(pad+k*cell,pad+r*cell,Math.ceil(cell),Math.ceil(cell));
}
const faceCache={};
function renderLobby(s){
  $('#lcode').textContent=s.code; const url=location.origin+location.pathname+'?r='+s.code; drawQR(url); $('#lurl').textContent=url.replace(/^https?:\/\//,'');
  $('#lmode').textContent=(s.type==='final'?'🏆 Grand Final · ':'')+(s.mode==='big'?'layar besar':'semua di HP');
  const pl=s.players.filter(p=>!p.spec); $('#lcount').textContent=pl.length;
  const g=$('#pgrid'); const sig=pl.map(p=>p.pid+p.name+p.conn).join('|')+A.role; if(g.dataset.sig!==sig){ g.dataset.sig=sig; g.innerHTML='';
    for(const p of pl){ const d=document.createElement('div'); d.className='pc'+(p.pid===ID.pid?' me':''); d.innerHTML='<i class="dot" style="background:'+UT.PAL[p.col%UT.PAL.length]+'"></i><canvas width="64" height="64"></canvas>'+esc(p.name)+(p.conn?'':'<span class="tag">terputus</span>')+(p.acc?'<span class="tag">akun EFL</span>':'');
      if(A.role==='host'&&p.pid!==ID.pid){ const x=document.createElement('button'); x.className='x'; x.textContent='✕'; x.onclick=()=>{ A.host.room.kick(p.pid); A.net.send({t:'kick',pid:p.pid}); A.host.out({t:'snap',snap:A.host.room.snap(Date.now())}); }; d.appendChild(x); }
      g.appendChild(d); drawFace(d.querySelector('canvas'),p.av); } }
  const host=A.role==='host'; $('#lhost').style.display=host?'flex':'none'; const n=pl.length;
  if(host){ const pl2=UT.plan(Math.max(2,n),s.winners||1); $('#bStart').disabled=n<2; $('#bStart').textContent=n<2?'Menunggu min. 2 pemain':'Mulai game ('+n+' pemain)'; $('#lplan').textContent=n>=2?pl2.length+' ronde: '+pl2.map(x=>x.n+'→'+x.quota).join('  ·  '):''; }
  $('#lwait').textContent=host?(s.mode==='big'?'Layar ini jadi papan utama':'Kamu ikut bermain'):'Menunggu tuan rumah memulai…';
}
$('#bStart').onclick=()=>{ auInit(); A.host.room.start(Date.now()); };
$('#bLeave').onclick=()=>{ try{ if(A.role==='player') A.net.send({t:'leave',pid:ID.pid}); if(A.host) A.host.stop(); else if(A.net) A.net.close(); }catch(e){} location.href=location.pathname; };
/* ---------- HUD ---------- */
function rankList(s){
  const act=s.players.filter(p=>p.alive&&!p.spec); act.sort((a,b)=>(b.fin-a.fin)||(a.fin&&b.fin?a.rank-b.rank:0)||b.pos-a.pos); return act; }
function renderHud(){
  const s=C.snap; if(!s) return; const act=rankList(s), p=me();
  $('#tInfo').innerHTML='<b>'+s.code+'</b> · '+(s.final?'FINAL':'Ronde '+s.round+'/'+s.rounds)+' · lolos <b>'+s.quota+'</b> dari '+act.length;
  const box=$('#rank'); const small=window.innerWidth<700||document.body.classList.contains('ctrl'); const maxn=window.innerWidth<700?(document.body.classList.contains('ctrl')?6:4):12; let list=act.slice(0,maxn); if(p&&p.alive&&!list.some(x=>x.pid===p.pid)&&p.pid){ list=list.slice(0,maxn-1).concat([p]); }
  box.innerHTML=list.map(x=>'<div class="r'+(x.pid===ID.pid?' me':'')+'"><i style="background:'+UT.PAL[x.col%UT.PAL.length]+'"></i><b>'+esc(x.name)+'</b><span>'+(x.fin?'🏁'+x.rank:x.pos)+'</span></div>').join('');
  // ctrl
  if(document.body.classList.contains('ctrl')&&p){ $('#cName').textContent=p.name; $('#cTile').textContent=p.pos; const rk=act.findIndex(x=>x.pid===p.pid)+1; $('#cSt').textContent=p.fin?'🏁 Finis #'+p.rank+'! Tunggu ronde selesai':'Peringkat '+rk+' dari '+act.length; $('#cSub').textContent=p.skip>0?'⛓️ Kamu tertahan giliran ini':'Petak saat ini'; if(!$('#cpv').dataset.d){ $('#cpv').dataset.d=1; drawFace($('#cpv'),p.av); } }
  renderInv(); renderDiceZone();
}
function renderInv(){
  const p=me(), on=isPlayer()&&C.snap&&C.snap.stage!=='lobby'&&!(p&&p.fin); show('#inv',on); if(!on) return;
  $$('#inv .slot').forEach((b,i)=>{ const k=p.inv&&p.inv[i]; if(k){ const d=UT.ITEMS[k]; b.innerHTML='<img src="'+icoURL(k)+'"><small>'+d.n+'</small>'; b.className='slot f'; } else { b.innerHTML='<small>kosong</small>'; b.className='slot e'; } });
}
$$('#inv .slot').forEach(b=>b.onclick=()=>{ const p=me(), i=+b.dataset.i, k=p&&p.inv&&p.inv[i]; if(!k) return; auInit(); if(!C.snap||C.stage!=='throw'||busy()){ toast('Senjata dipakai saat fase lempar dadu.'); return; }
  if(k==='grab'){ openPick(i); return; } sendUse(i,{}); });
function sendUse(slot,prm){ const m={t:'use',pid:ID.pid,slot,prm}; if(A.role==='host') A.host.onNet(m); else A.net.send(m); }
function openPick(slot){
  const s=C.snap, tg=s.players.filter(x=>x.pid!==ID.pid&&x.alive&&!x.spec&&!x.fin); if(!tg.length){ toast('Tidak ada lawan.'); return; }
  $('#pickList').innerHTML=tg.sort((a,b)=>b.pos-a.pos).map(x=>'<div style="display:flex;align-items:center;gap:8px;margin:6px 0;font-size:13px"><b style="flex:1">'+esc(x.name)+' <span style="color:var(--lime)">#'+x.pos+'</span></b><button class="btn sec sm" data-t="'+x.pid+'" data-m="self">Aku ke dia</button><button class="btn sm" data-t="'+x.pid+'" data-m="other">Dia ke aku</button></div>').join('');
  $$('#pickList button').forEach(b=>b.onclick=()=>{ show('#mPick',false); sendUse(slot,{target:b.dataset.t,mode:b.dataset.m}); }); show('#mPick');
}
$('#pkX').onclick=()=>show('#mPick',false);
/* ---------- dadu ---------- */
const FACE={1:[4],2:[2,6],3:[2,4,6],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const ROT={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]};
function buildCube(el){ el.innerHTML=''; for(let f=1;f<=6;f++){ const d=document.createElement('div'); d.className='f'; for(let i=0;i<9;i++){ const p=document.createElement('i'); if(FACE[f].includes(i)) p.className='o'; d.appendChild(p); } el.appendChild(d); } }
buildCube($('#d1')); buildCube($('#d2'));
const CUBE_ROT={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]};
function setCube(el,v,spin){ const r=CUBE_ROT[v]; el.classList.remove('sh'); el.style.transform='rotateX('+(r[0]+(spin?720:0))+'deg) rotateY('+(r[1]+(spin?720:0))+'deg)'; }
function renderDiceZone(){
  const s=C.snap, p=me(); const on=isPlayer()&&s&&C.stage==='throw'&&p&&!p.fin&&p.skip===0&&!C.rolled[ID.pid]&&!A.diceBusy&&!busy();
  const zone=$('#diceZone'), isThrowTime=isPlayer()&&s&&C.stage==='throw'&&p&&!p.fin;
  zone.classList.toggle('on',!!(isThrowTime&&(on||A.diceBusy||A.diceShow)));
  if(isThrowTime&&p.skip>0){ zone.classList.add('on'); $('#dlab').textContent='⛓️ Kamu tertahan giliran ini'; $('#dtot').textContent=''; }
  else if(on&&!A.diceShow){ $('#dlab').textContent='Usap lalu lepas! Tidak mengocok = giliran dilewati'; $('#dtot').textContent=''; setCube($('#d1'),1); setCube($('#d2'),1); }
}
HK.phase=()=>{ A.diceBusy=false; A.diceShow=false; A.sw=null; if(isPlayer()) { SFX.go(); } renderDiceZone(); renderHud(); };
HK.rolled=m=>{ if(m.pid===ID.pid) settleDice(m.a,m.b); };
HK.dice=e=>{ if(e.p===ID.pid) settleDice(e.a,e.b); };
function settleDice(a,b){ A.diceShow=true; A.diceBusy=false; setCube($('#d1'),a,true); setCube($('#d2'),b,true); $('#dtot').textContent=a+' + '+b+' = '+(a+b); $('#dlab').textContent='Dadu terlempar!'; $('#diceZone').classList.add('on'); }
(function(){
  const z=$('#diceZone'), d1=$('#d1'), d2=$('#d2'); let rx=0,ry=0,lx=0,ly=0,lt=0;
  z.addEventListener('pointerdown',e=>{ if(A.diceBusy||A.diceShow) return; auInit(); z.setPointerCapture(e.pointerId); A.sw={dist:0}; lx=e.clientX; ly=e.clientY; lt=performance.now(); d1.classList.add('sh'); d2.classList.add('sh'); });
  z.addEventListener('pointermove',e=>{ if(!A.sw) return; const dx=e.clientX-lx, dy=e.clientY-ly, d=Math.hypot(dx,dy); lx=e.clientX; ly=e.clientY; A.sw.dist+=d; rx+=dy*1.6; ry+=dx*1.6;
    const j=Math.min(12,d*.4); d1.style.transform='translate('+(Math.random()-.5)*j+'px,'+(Math.random()-.5)*j+'px) rotateX('+rx+'deg) rotateY('+ry+'deg)'; d2.style.transform='translate('+(Math.random()-.5)*j+'px,'+(Math.random()-.5)*j+'px) rotateX('+(-rx*1.1)+'deg) rotateY('+(ry*.9)+'deg)';
    if(d>6&&performance.now()-lt>70){ lt=performance.now(); tone(220+Math.random()*260,.04,'square',.04); } });
  const up=e=>{ if(!A.sw) return; const dist=A.sw.dist; A.sw=null;
    if(dist<70){ d1.classList.remove('sh'); d2.classList.remove('sh'); $('#dlab').textContent='Usap lebih kencang, baru lepas!'; return; }
    A.diceBusy=true; d1.classList.remove('sh'); d2.classList.remove('sh'); d1.style.transform='rotateX('+(rx+900)+'deg) rotateY('+(ry+900)+'deg)'; d2.style.transform='rotateX('+(900-rx)+'deg) rotateY('+(ry+700)+'deg)'; SFX.roll(); $('#dlab').textContent='Melempar…'; sendRoll(); };
  z.addEventListener('pointerup',up); z.addEventListener('pointercancel',up);
  z.addEventListener('dblclick',()=>{ if(!A.diceBusy&&!A.diceShow){ A.diceBusy=true; SFX.roll(); sendRoll(); } });
})();
function sendRoll(){ const m={t:'roll',pid:ID.pid}; if(A.role==='host') A.host.onNet(m); else A.net.send(m); }
/* ---------- kait HUD lain ---------- */
HK.snap=s=>{ updateScreens(); };
HK.snapLive=s=>{ if(s.stage==='lobby'||s.stage==='over') updateScreens(); };
HK.round=s=>{ A.diceShow=false; A.diceBusy=false; const p=s.players.filter(x=>x.alive&&!x.spec).length; banner(s.final?'🏁 RONDE FINAL':'RONDE '+s.round+' / '+s.rounds,'',2200); feed(s.final?'🏁 Ronde final: '+p+' pemain, '+s.quota+' juara':'🔔 Ronde '+s.round+': '+p+' pemain, '+s.quota+' lolos'); updateScreens(); };
HK.feed=t=>{ const f=$('#feed'); const d=document.createElement('div'); d.textContent=t; f.appendChild(d); while(f.children.length>3) f.removeChild(f.firstChild); setTimeout(()=>{ if(d.parentNode) d.remove(); },6000); };
function banner(txt,cls,ms){ const b=$('#ban'); b.className=cls||''; b.firstElementChild.textContent=txt; b.style.display='block'; const sp=b.firstElementChild; sp.style.animation='none'; void sp.offsetWidth; sp.style.animation=''; clearTimeout(banner.t); banner.t=setTimeout(()=>b.style.display='none',ms||2000); }
HK.banner=banner; HK.toast=toast;
HK.pause=on=>{ show('#pause',on); const b=$('#hPause'); if(b){ b.textContent=on?'▶':'⏸'; b.title=on?'Lanjut':'Jeda'; } };
HK.inv=()=>{ renderInv(); };
HK.finish=e=>{ updateScreens(); };
HK.roundend=e=>{
  const nm=x=>esc(pn(x)), ok=e.qual.map(x=>'<span class="pill ok">'+(x===ID.pid?'⭐ ':'')+nm(x)+'</span>').join(''), no=e.out.map(x=>'<span class="pill no">'+nm(x)+'</span>').join('');
  const mine=e.qual.includes(ID.pid), mineOut=e.out.includes(ID.pid), inPlay=!!C.pl[ID.pid]&&C.pl[ID.pid].alive&&!C.pl[ID.pid].spec;
  const head=e.final?'🏆 Pemenang!':'Ronde '+e.round+' selesai';
  $('#rend .box').innerHTML='<h2>'+head+'</h2><div style="font-size:13px;color:var(--mut);margin-bottom:8px">'+(mine?'Kamu <b style="color:var(--lime)">LOLOS</b>! 🎉':mineOut&&inPlay?'Kamu gugur di ronde ini. Tetap tonton dan beri semangat!':'')+'</div><div class="fl">'+(e.final?'Juara':'Lolos ke ronde berikutnya')+'</div><div>'+ok+'</div>'+(e.out.length?'<div class="fl">Gugur</div><div>'+no+'</div>':'');
  show('#rend'); setTimeout(()=>show('#rend',false),4800); if(mine) SFX.win(); else if(mineOut&&inPlay) SFX.out();
};
HK.react=m=>{ const e=document.createElement('div'); e.className='fly'; e.textContent=m.e; e.style.left=(10+Math.random()*80)+'vw'; document.body.appendChild(e); setTimeout(()=>e.remove(),2700); };
$$('#react button').forEach(b=>b.onclick=()=>{ auInit(); const m={t:'react',pid:ID.pid,e:b.textContent}; A.net&&A.net.send(m); HK.react(m); });
$('#hPause').onclick=()=>{ const r=A.host.room; if(r.paused) r.resume(Date.now()); else r.pause(Date.now()); };
$('#hEnd').onclick=()=>{ if(confirm('Akhiri ronde sekarang? Yang terdepan lolos.')) A.host.room.endRoundNow(Date.now()); };
$('#hSnd').onclick=()=>{ AU.on=!AU.on; lss('ut-snd',AU.on?'1':'0'); if(AU.on) auInit(); $('#hSnd').textContent=AU.on?'🔊':'🔇'; };
/* ---------- timer ---------- */
let lastSec=-1;
HK.tick=n=>{
  const ph=C.phase, s=C.snap; if(!s||!$('#hud').classList.contains('on')) return;
  const bar=$('#tmbar'), L=$('#tmL'), R=$('#tmR');
  if(C.stage==='throw'&&ph){ const left=Math.max(0,ph.end-n), f=left/ph.total; bar.firstElementChild.style.width=(f*100)+'%'; bar.classList.toggle('low',f<.35); L.textContent='Lempar dadu!'; const sc=Math.ceil(left/1000/(s.speed||1)); R.textContent=sc+' dtk';
    if(isPlayer()&&sc<=3&&sc!==lastSec&&!C.rolled[ID.pid]){ lastSec=sc; SFX.tick(); } }
  else if(C.stage==='ready'){ L.textContent='Bersiap…'; R.textContent=''; bar.firstElementChild.style.width='100%'; bar.classList.remove('low'); }
  else { L.textContent=C.stage==='resolve'?'Giliran berjalan…':''; R.textContent=''; bar.firstElementChild.style.width='0%'; }
  if(C.stage==='ready'||C.stage==='throw'||C.stage==='resolve'){ renderDiceZone(); }
};
/* ---------- selesai ---------- */
HK.over=m=>{
  updateScreens(); show('#rend',false); const s=m.snap, pl=pid=>s.players.find(p=>p.pid===pid)||{name:'?',av:null,col:0};
  const w=m.winners, im=w.includes(ID.pid), final=s.type==='final'; const medal=['🥇','🥈','🥉'];
  const pod=w.slice(0,3).map((pid,i)=>'<div style="order:'+(i===0?2:i===1?1:3)+';height:'+(i===0?150:i===1?120:100)+'px">'+medal[i]+'<br><canvas width="64" height="64" data-pid="'+pid+'"></canvas><br>'+esc(pl(pid).name)+'</div>').join('');
  let tix=''; if(im&&!final&&!s.solo){ const t=tixMake(s.code,pl(ID.pid).name); lss('ut-tix',t); tix='<div class="hint" style="margin-top:14px">🏆 Kamu juara room ini! Tiket Grand Final-mu (sudah tersimpan di perangkat ini):</div><div class="tix">'+t+'</div><button class="btn sec sm" id="cpTix">Salin tiket</button>'; }
  const others=w.length>3?'<div style="margin:8px 0">'+w.slice(3).map(p=>'<span class="pill ok">'+esc(pl(p).name)+'</span>').join('')+'</div>':'';
  $('#over .in').innerHTML='<div class="sub" style="color:var(--lime);letter-spacing:.2em;font-weight:700">'+(final?'GRAND FINAL':'ROOM '+esc(s.code))+'</div><div class="logo">'+(final?'Sang <b>Juara</b>':w.length>1?'Para <b>Juara</b>':'Sang <b>Juara</b>')+'</div><div class="pod">'+pod+'</div>'+others+(im?'<div class="serif" style="font-size:30px;color:var(--lime)">Selamat, '+esc(pl(ID.pid).name)+'! 🎉</div>':'')+tix+'<div class="row" style="margin-top:22px"><button class="btn" id="bAgain">Kembali ke beranda</button></div>';
  $$('#over canvas[data-pid]').forEach(c=>drawFace(c,pl(c.dataset.pid).av)); const ct=$('#cpTix'); if(ct) ct.onclick=()=>{ navigator.clipboard&&navigator.clipboard.writeText(lsg('ut-tix','')); toast('Tiket disalin'); };
  $('#bAgain').onclick=()=>{ try{ if(A.host) A.host.stop(); lss('ut-host','null'); }catch(e){} location.href=location.pathname; };
  show('#over'); SFX.win(); lss('ut-host','null');
};
/* ---------- bot untuk pengujian ---------- */
function botStep(){ const s=C.snap, p=me(); if(!s||!p||C.stage!=='throw'||!p.alive||p.fin||p.skip>0||C.rolled[ID.pid]||busy()) return; if(Math.random()<.35){ if(p.inv&&p.inv[0]&&Math.random()<.6){ const t=s.players.find(x=>x.pid!==ID.pid&&x.alive&&!x.spec&&!x.fin); sendUse(0,{target:t&&t.pid,mode:'self'}); } A.diceBusy=true; sendRoll(); } }
window.UTA={A,C,botStep};
initIdentity();
