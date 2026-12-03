/* Ular Tangga Arena: keadaan klien, sutradara animasi, dan renderer kanvas (proyeksi perspektif) */
'use strict';
const HK={}; // kait ke UI (diisi app.js)
const C={snap:null,pl:{},board:{lad:[],snk:[]},vis:{},items:[],traps:[],sched:[],parts:[],texts:[],waves:[],beams:[],shots:[],say:{},rolled:{},phase:null,sp:1,
  stage:'lobby',shake:0,flash:0,flashCol:'#fff',tint:0,tintCol:'#f00',busyUntil:0,pendingSnap:null,round:-1,sheets:{},paused:false,over:null,lastMsg:0,mode:'big',view:'board',zoom:1,cx:0,cy:0,sirenT:0,fin:{},camFollow:true,uz:1,pan:{x:0,y:0},marks:[],rocks:[],sweep:null,gusts:[]};
const nowMs=()=>performance.now();
const busy=()=>nowMs()<C.busyUntil;
const pn=pid=>(C.pl[pid]&&C.pl[pid].name)||'Pemain';
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tileW=t=>{ const o=UT.tileCR(Math.max(1,Math.min(100,t))); return {x:o.c-4.5,y:o.r-4.5}; };
function later(ms,fn){ const t=nowMs()+ms; let i=C.sched.length; while(i>0&&C.sched[i-1].t>t) i--; C.sched.splice(i,0,{t,fn}); C.busyUntil=Math.max(C.busyUntil,t+80); }
/* ---------- pesan masuk ---------- */
function onMsg(m){
  if(!m||!m.t) return; C.lastMsg=nowMs();
  switch(m.t){
    case 'snap': applySnap(m.snap,false); break;
    case 'round': C.stage='ready'; applySnap(m.snap,true); if(HK.round) HK.round(m.snap); break;
    case 'phase': C.stage='throw'; C.phase={end:nowMs()+m.ms,total:m.total,n:m.n}; C.rolled={}; C.say={}; if(HK.phase) HK.phase(m); break;
    case 'rolled': C.rolled[m.pid]=true; if(HK.rolled) HK.rolled(m); break;
    case 'ev': if(typeof m.n==='number') C.stage='resolve'; playEvs(m.evs,m.sp||1); break;
    case 'items': mergeItems(m.items); break;
    case 'pause': C.paused=m.on; if(HK.pause) HK.pause(m.on); break;
    case 'over': C.over=m; applySnap(m.snap,false); if(HK.over) HK.over(m); break;
    case 'ures': if(m.pid===ID.pid&&HK.toast) HK.toast(m.m); break;
    case 'deny': if(m.pid===ID.pid&&HK.deny) HK.deny(m); break;
    case 'react': if(HK.react) HK.react(m); break;
    case 'kick': if(m.pid===ID.pid&&HK.kicked) HK.kicked(); break;
  }
}
function visOf(pid){ let v=C.vis[pid]; if(!v){ const p=C.pl[pid], w=tileW(p?p.pos:1); v=C.vis[pid]={x:w.x,y:w.y,z:0,face:2,mv:false,anim:null,a:1,tile:p?p.pos:1,hurt:0,cheer:0,spawn:nowMs()}; } return v; }
function applySnap(s,force){
  if(!s) return;
  if(force||s.round!==C.round){ C.stage=s.stage; C.round=s.round; C.vis={}; C.marks=[]; C.rocks=[]; C.gusts=[]; C.sweep=null; C.sched=[]; C.parts=[]; C.texts=[]; C.waves=[]; C.beams=[]; C.shots=[]; C.items=[]; C.traps=[]; C.busyUntil=0; C.pendingSnap=null; C.say={}; C.rolled={}; C.fin={}; C.board=s.board; C.pl={}; for(const p of s.players) C.pl[p.pid]=p; C.snap=s; syncItems(s.items); C.traps=s.traps.slice(); for(const p of s.players) if(p.alive&&!p.spec) visOf(p.pid); if(HK.snap) HK.snap(s); return; }
  if(busy()){ C.pendingSnap=s; C.snapSoft=s; C.snap=Object.assign({},s,{players:C.snap?C.snap.players:s.players}); if(HK.snapLive) HK.snapLive(s); return; }
  commitSnap(s);
}
function commitSnap(s){
  C.stage=s.stage; C.snap=s; C.board=s.board; const old=C.pl; C.pl={}; for(const p of s.players){ C.pl[p.pid]=p; }
  for(const p of s.players){ if(p.alive&&!p.spec){ const v=visOf(p.pid); if(!v.anim){ const w=tileW(p.pos); v.x=w.x; v.y=w.y; v.tile=p.pos; } } }
  C.traps=s.traps.slice(); C.sp=s.speed||1; C.pendingSnap=null; if(HK.snap) HK.snap(s);
}
function syncItems(list){ const n=nowMs(); C.items=list.map(i=>({id:i.id,tile:i.tile,type:i.type,born:n,exp:n+i.ttl,tot:Math.max(i.ttl,1)})); }
function mergeItems(list){
  const ids=new Set(list.map(i=>i.id)), n=nowMs();
  for(const it of C.items) if(!ids.has(it.id)) it.gone=true;
  for(const i of list){ let o=C.items.find(x=>x.id===i.id); if(!o){ o={id:i.id,tile:i.tile,type:i.type,born:n,tot:Math.max(i.ttl,1)}; C.items.push(o); } o.exp=n+i.ttl; o.tot=Math.max(o.tot,i.ttl); o.gone=false; }
  if(!busy()) dropGone();
}
function dropGone(){ for(const it of C.items) if(it.gone){ poof(it.tile,UT.ITEMS[it.type].col,10); } C.items=C.items.filter(i=>!i.gone); }
function removeItem(id){ const i=C.items.findIndex(x=>x.id===id); if(i>=0){ C.items.splice(i,1); } }
/* ---------- efek ---------- */
function poof(tile,col,n){ const w=tileW(tile); for(let i=0;i<(n||12);i++){ const a=Math.random()*6.28, s=.5+Math.random()*2; C.parts.push({x:w.x,y:w.y,z:.3,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:1+Math.random()*2,life:0,max:.5+Math.random()*.5,col,sz:.05+Math.random()*.05,g:5}); } }
function burst(x,y,z,col,n,pow){ for(let i=0;i<n;i++){ const a=Math.random()*6.28, e=Math.random()*3.14-1.4, s=(pow||3)*(.4+Math.random()); C.parts.push({x,y,z,vx:Math.cos(a)*Math.cos(e)*s,vy:Math.sin(a)*Math.cos(e)*s,vz:Math.sin(e)*s+1,life:0,max:.6+Math.random()*.8,col:Array.isArray(col)?rnd(col):col,sz:.05+Math.random()*.08,g:4}); } }
function floatText(tile,text,col,dz){ const w=tileW(tile); C.texts.push({x:w.x,y:w.y,z:(dz||1.2),text,col:col||'#fff',t:0,max:1.8}); }
function say(pid,txt){ C.say[pid]={txt,t:nowMs()}; }
function wave(x,y,col,max,w){ C.waves.push({x,y,col,t:0,max:max||1,r:w||6}); }
function shake(v){ C.shake=Math.max(C.shake,v); }
function flash(col,v){ C.flash=v||1; C.flashCol=col||'#fff'; }
function tween(pid,fn,dur,after){ const v=visOf(pid); v.anim={fn,t0:nowMs(),d:Math.max(30,dur),after}; C.busyUntil=Math.max(C.busyUntil,nowMs()+dur+80); }
function faceFor(dx,dy){ return Math.abs(dx)>Math.abs(dy)*.8&&Math.abs(dx)>.2?(dx>0?3:1):(dy>0?0:2); }
function slide(pid,from,to,dur,arc,fin){
  const a=tileW(from), b=tileW(to), v=visOf(pid);
  tween(pid,u=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:Math.sin(u*Math.PI)*(arc||0)+.0,face:faceFor(b.x-a.x,b.y-a.y),mv:true}),dur,()=>{ v.tile=to; if(fin) fin(); });
}
function hurtTo(pid,from,to,dur){ const a=tileW(from), b=tileW(to), v=visOf(pid); v.hurt=nowMs(); tween(pid,u=>({x:a.x+(b.x-a.x)*ease(u),y:a.y+(b.y-a.y)*ease(u),z:Math.sin(u*Math.PI)*.9,face:2,mv:false}),dur,()=>{ v.tile=to; }); }
function removeTrap(id){ C.traps=C.traps.filter(t=>t.id!==id); }
function shoot(from,to,type,dur,done){ C.shots.push({a:from,b:to,t0:nowMs(),d:dur,type,done}); C.busyUntil=Math.max(C.busyUntil,nowMs()+dur+80); }
function invSet(i){ if(!i) return; const p=C.pl[i.pid]; if(p) p.inv=i.list; if(C.snap){ const q=C.snap.players.find(x=>x.pid===i.pid); if(q) q.inv=i.list; } if(HK.inv) HK.inv(i); }
function feed(t){ if(HK.feed) HK.feed(t); }
/* ---------- sutradara ---------- */
function playEvs(evs,sp){ C.sp=sp; const base=nowMs(); for(const e of evs){ const ms=e.at*sp; if(ms<=0) startEv(e,sp); else later(ms,()=>startEv(e,sp)); C.busyUntil=Math.max(C.busyUntil,base+(e.at+e.d)*sp+120); } }
function startEv(e,sp){
  const D=x=>x*sp, nm=pn(e.p), IT=UT.ITEMS;
  switch(e.k){
    case 'roll': say(e.p,'🎲 '+e.a+' + '+e.b+' = '+(e.a+e.b)); SFX.roll(); if(HK.dice) HK.dice(e); break;
    case 'move': { const v=visOf(e.p), path=e.path, step=D(e.d)/path.length; let prev=tileW(e.from); const pts=[prev,...path.map(tileW)];
      tween(e.p,u=>{ const f=u*path.length, i=Math.min(path.length-1,Math.floor(f)), fr=f-i, a=pts[i], b=pts[i+1]; return {x:a.x+(b.x-a.x)*fr,y:a.y+(b.y-a.y)*fr,z:Math.sin(fr*Math.PI)*.38,face:faceFor(b.x-a.x,b.y-a.y),mv:true}; },D(e.d),()=>{ v.tile=e.to; });
      path.forEach((_,i)=>later(step*i+10,()=>SFX.step())); break; }
    case 'ladder': slide(e.p,e.from,e.to,D(e.d),.25); SFX.ladder(); say(e.p,'🪜 Naik!'); feed('🪜 '+nm+' naik tangga '+e.from+' → '+e.to); poof(e.from,'#c8964b',8); break;
    case 'snake': slide(e.p,e.from,e.to,D(e.d),.05); SFX.snake(); say(e.p,'🐍 Aaa!'); feed('🐍 '+nm+' dimakan ular '+e.from+' → '+e.to); poof(e.from,'#e0405a',10); shake(.25); break;
    case 'skip': say(e.p,'⛓️ Tertahan'); break;
    case 'pick': { const it=C.items.find(i=>i.id===e.id); removeItem(e.id); poof(e.tile,IT[e.type].col,14); floatText(e.tile,IT[e.type].n,IT[e.type].col,1.5); SFX.pick(); if(e.inv) invSet(e.inv); if(e.type!=='nuke'||true) feed(IT[e.type].ic+' '+nm+' mendapat '+IT[e.type].n); break; }
    case 'boost': slide(e.p,e.from,e.to,D(e.d),e.type==='jet'?2.4:e.type==='shoes'?1.2:.9); SFX.boost(); say(e.p,IT[e.type].ic+' +'+(e.to-e.from)); { const a=tileW(e.from); burst(a.x,a.y,.3,[IT[e.type].col,'#fff'],18,2); } break;
    case 'random': SFX.pick(); floatText(C.pl[e.p]?C.pl[e.p].pos:1,'🎁 14 item!','#ff9ae0',1.8); flash('#ff9ae0',.35); feed('🎁 '+nm+' membuka Kotak Acak: 14 item baru'); break;
    case 'trapset': { C.traps.push({id:e.id,tile:e.tile,owner:e.p,type:e.type}); poof(e.tile,e.type==='mine'?'#e8a13a':'#b48cff',10); SFX.trap(); say(e.p,(e.type==='mine'?'💣':'⛓️')+' Jebakan dipasang'); feed((e.type==='mine'?'💣':'⛓️')+' '+nm+' memasang '+(e.type==='mine'?'ranjau':'kandang kaki')); if(e.inv) invSet(e.inv); break; }
    case 'trap': { removeTrap(e.id); const w=tileW(e.tile); if(e.type==='mine'){ burst(w.x,w.y,.3,['#ff8a3a','#ffd84a','#fff'],34,4); wave(w.x,w.y,'#ff8a3a',.7,3); shake(.7); SFX.boom(); hurtTo(e.p,e.from,e.to,D(700)); say(e.p,'💥 -5'); feed('💣 '+nm+' menginjak ranjau '+pn(e.owner)+' (-5)'); }
      else { burst(w.x,w.y,.4,['#b48cff','#fff'],22,2.5); SFX.trap(); say(e.p,'⛓️ Terkunci 1 giliran'); feed('⛓️ '+nm+' terjebak kandang '+pn(e.owner)); } break; }
    case 'rocket': { if(e.inv) invSet(e.inv); const sh=C.pl[e.p]?e.from:1; feed((e.type==='rocket3'?'🎆 ':'🚀 ')+nm+' menembakkan '+(e.type==='rocket3'?'roket triple':'roket')+' ke '+e.hits.map(h=>pn(h.t)).join(', '));
      e.hits.forEach((h,i)=>{ const a=tileW(e.from), b=tileW(h.from); later(i*140,()=>{ SFX.rocket(); shoot({x:a.x,y:a.y},{x:b.x,y:b.y},'rocket',D(650),()=>{ burst(b.x,b.y,.4,['#ff6a4a','#ffd84a','#fff'],28,3.5); wave(b.x,b.y,'#ff6a4a',.6,2.5); shake(.45); SFX.boom(); hurtTo(h.t,h.from,h.to,D(650)); say(h.t,'🚀 -5'); }); }); }); break; }
    case 'sniper': { const a=tileW(e.from), h=e.hits[0], b=tileW(h.from); feed('🎯 '+nm+' menembak '+pn(h.t)+' dengan sniper'); SFX.zap(); C.beams.push({a:{x:a.x,y:a.y,z:.7},b:{x:b.x,y:b.y,z:.7},t:0,max:.9,col:'#ff3a3a',w:3}); later(D(450),()=>{ burst(b.x,b.y,.6,['#ff3a3a','#fff'],18,3); SFX.boom(); shake(.3); hurtTo(h.t,h.from,h.to,D(650)); say(h.t,'🎯 -5'); }); if(e.inv) invSet(e.inv); break; }
    case 'grab': { const a=tileW(C.pl[e.p]?C.pl[e.p].pos:e.from), b=tileW(e.mode==='self'?e.to:e.from); feed('🧲 '+nm+(e.mode==='self'?' menarik dirinya ke ':' menarik ')+pn(e.t)+(e.mode==='self'?'':' ke dirinya')); SFX.zap();
      const pa=e.mode==='self'?tileW(e.from):tileW(e.to), pb=e.mode==='self'?tileW(e.to):tileW(e.from);
      C.beams.push({a:{x:pa.x,y:pa.y,z:.7},b:{x:pb.x,y:pb.y,z:.7},t:0,max:1.1,col:'#4ad0ff',w:4}); later(D(350),()=>{ if(e.mode==='self') slide(e.p,e.from,e.to,D(700),1); else slide(e.t,e.from,e.to,D(700),1); SFX.boost(); }); if(e.inv) invSet(e.inv); break; }
    case 'nuke': { feed('☢️ '+nm+' meledakkan NUKLIR! Semua lawan kembali ke petak 1'); SFX.nuke(); flash('#ffffff',1); C.tint=1; C.tintCol='#ADEA04'; shake(1.4); const w=tileW(C.pl[e.p]?e.hits.length?e.hits[0].from:1:1);
      wave(0,0,'#ADEA04',1.8,16); wave(0,0,'#fff',1.4,12);
      e.hits.forEach((h,i)=>later(D(500)+i*70,()=>{ const a=tileW(h.from); burst(a.x,a.y,.5,['#ADEA04','#fff','#ffd84a'],14,3); hurtTo(h.t,h.from,1,D(900)); say(h.t,'☢️ Balik ke 1'); })); say(e.p,'☢️ NUKLIR!'); break; }
    case 'nukespawn': { const w=tileW(e.tile); wave(w.x,w.y,'#ADEA04',1.2,3); flash('#ADEA04',.35); if(HK.banner) HK.banner('☢️ NUKLIR MUNCUL di petak '+e.tile+'!','warn',2200); feed('☢️ Item NUKLIR muncul di petak '+e.tile); SFX.nuke(); break; }
    case 'finish': { C.fin[e.p]=e.rank; const v=visOf(e.p); v.cheer=nowMs(); const w=tileW(100); burst(w.x,w.y,.8,['#ADEA04','#ffd84a','#fff','#ff5a5f','#4ad0ff'],50,4); SFX.win(); say(e.p,'🏁 #'+e.rank); feed('🏁 '+nm+' finis di urutan #'+e.rank); if(HK.finish) HK.finish(e); break; }
    case 'noroll': say(e.p,'😴 Lewat'); feed('😴 '+nm+' tidak mengocok dadu, giliran dilewati'); break;
    case 'hzwarn': { const H=UT.HZ[e.type], s=Math.ceil(e.ms/1000/(sp||1));
      if(HK.banner) HK.banner(H.ic+' '+H.n.toUpperCase()+' dalam '+s+' dtk!','warn',2400); feed('⚠️ '+H.ic+' '+H.n+' sebentar lagi: '+H.d); SFX.siren();
      if(e.tiles){ const until=nowMs()+e.ms+900; e.tiles.forEach(t=>C.marks.push({tile:t,until})); } break; }
    case 'hz': hazardFx(e,sp); break;
    case 'roundend': { if(HK.roundend) HK.roundend(e); break; }
  }
}
function hazardFx(e,sp){
  const D=x=>x*sp, H=UT.HZ[e.type], hitTo=(h,dur,arc)=>{ const v=visOf(h.t); v.hurt=nowMs(); slide(h.t,h.from,h.to,dur,arc); };
  feed(H.ic+' '+H.n+'! '+(e.hits.length?e.hits.length+' pemain terkena':'tidak ada yang terkena'));
  if(e.type==='rock'){ C.marks=C.marks.filter(m=>!e.tiles.includes(m.tile)); e.tiles.forEach((t,i)=>{ const w=tileW(t); C.rocks.push({x:w.x,y:w.y,t0:nowMs()+i*90,d:D(650),s:.7+Math.random()*.5,rot:Math.random()*6}); later(i*90+D(650),()=>{ burst(w.x,w.y,.2,['#8a8f98','#c9ccd2','#5a5f68'],16,2.6); wave(w.x,w.y,'#c9ccd2',.5,1.6); shake(.35); SFX.boom(); }); });
    e.hits.forEach(h=>{ const i=e.tiles.indexOf(h.from); later(Math.max(0,i)*90+D(700),()=>{ hurtTo(h.t,h.from,h.to,D(700)); say(h.t,'🪨 -3'); }); }); return; }
  if(e.type==='quake'){ shake(1.6); SFX.quake(); for(let i=0;i<10;i++){ const x=Math.random()*10-5,y=Math.random()*10-5; later(i*60,()=>burst(x,y,.05,['#a07850','#d0b080'],6,1.5)); }
    e.hits.forEach(h=>later(D(250),()=>{ hitTo(h,D(800),.25); say(h.t,'🌋 Geser!'); })); return; }
  if(e.type==='wind'){ SFX.wind(); for(let i=0;i<70;i++) C.gusts.push({x:Math.random()*10.6-5.3,y:-6-Math.random()*3,z:Math.random()*1.2,sp:7+Math.random()*6,len:.6+Math.random()*.8,t0:nowMs()+Math.random()*D(900),life:D(1500)});
    e.hits.forEach(h=>later(D(300),()=>{ slide(h.t,h.from,h.to,D(900),1.3); say(h.t,'🌪️ Naik!'); })); return; }
  if(e.type==='tsunami'){ SFX.tsunami(); C.sweep={t0:nowMs(),d:D(1800)}; C.tint=.8; C.tintCol='#2a8cff';
    e.hits.forEach(h=>{ const r=UT.tileCR(h.from).r; later(D(1800)*(1-(r+1)/11)+60,()=>{ hurtTo(h.t,h.from,h.to,D(900)); say(h.t,'🌊 Tersapu!'); }); }); return; }
}
/* ---------- proyeksi ---------- */
const V={W:0,H:0,dpr:1,S:40,sin:.82,cos:.57,dist:16,camx:0,camy:0,cx:0,cy:0};
function proj(x,y,z){ const yy=(y-V.camy)*V.sin+(z||0)*V.cos, dd=V.dist+(y-V.camy)*V.cos-(z||0)*V.sin, f=V.dist/dd; return {x:V.cx+(x-V.camx)*f*V.S,y:V.cy-yy*f*V.S,f}; }
const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
let bgc=null;
function fit(){
  const r=cv.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
  if(!r.width||!r.height) return; V.dpr=dpr; V.W=Math.round(r.width*dpr); V.H=Math.round(r.height*dpr);
  if(cv.width!==V.W||cv.height!==V.H){ cv.width=V.W; cv.height=V.H; bgc=null; }
}
function makeBg(){
  bgc=document.createElement('canvas'); bgc.width=V.W; bgc.height=V.H; const g=bgc.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,V.H); gr.addColorStop(0,'#162a52'); gr.addColorStop(.55,'#2d4f86'); gr.addColorStop(1,'#5a7fb0'); g.fillStyle=gr; g.fillRect(0,0,V.W,V.H);
  let s=11; const Rn=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  for(let i=0;i<40;i++){ g.globalAlpha=.2+Rn()*.5; g.fillStyle='#dfe9ff'; g.beginPath(); g.arc(Rn()*V.W,Rn()*V.H*.4,(.5+Rn())*V.dpr,0,6.28); g.fill(); }
  // awan low-poly
  for(let i=0;i<7;i++){ const cx=Rn()*V.W, cy=V.H*(.15+Rn()*.75), w=(60+Rn()*120)*V.dpr, h=w*.35; const pts=[]; for(let k=0;k<8;k++){ const a=k/8*6.28; pts.push([cx+Math.cos(a)*w*(.7+Rn()*.3),cy+Math.sin(a)*h*(a>3.14?(.9+Rn()*.5):.35)]); }
    for(let k=0;k<8;k++){ const p=pts[k],q=pts[(k+1)%8]; g.globalAlpha=.16+.08*Math.sin(k); g.fillStyle=k<4?'#c9d8f2':'#eef3ff'; g.beginPath(); g.moveTo(cx,cy); g.lineTo(p[0],p[1]); g.lineTo(q[0],q[1]); g.closePath(); g.fill(); } }
  g.globalAlpha=1;
}
/* ---------- arena low-poly (pulau melayang) ---------- */
const LIGHT=(()=>{ const l=[-.45,-.35,.82], m=Math.hypot(...l); return l.map(x=>x/m); })();
let ARENA=null;
function hex2rgb(h){ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; }
function triShade(a,b,c,ref,base,jit){
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]; const m=Math.hypot(...n)||1; n=n.map(x=>x/m);
  const cx=(a[0]+b[0]+c[0])/3, cy=(a[1]+b[1]+c[1])/3, cz=(a[2]+b[2]+c[2])/3; if(n[0]*(cx-ref[0])+n[1]*(cy-ref[1])+n[2]*(cz-ref[2])<0) n=n.map(x=>-x);
  const d=Math.max(0,n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2]), k=(.5+.55*d)*(1+(jit||0));
  const col=base.map(x=>Math.max(0,Math.min(255,Math.round(x*k))));
  return {p:[a,b,c],col:'rgb('+col+')',cy,cz};
}
function buildArena(seed){
  const Rn=UT.mulberry(seed), J=v=>(Rn()-.5)*v, under=[], front=[];
  const GR=hex2rgb('#6fae4c'), RK=hex2rgb('#8a6a4c'), RK2=hex2rgb('#6d5240'), ST=hex2rgb('#9aa0a8');
  // garis luar pulau (persegi membulat, jitter)
  const ring=(ex,ey,z,jit,n)=>{ const out=[]; for(let i=0;i<n;i++){ const a=i/n*6.283+.3926, c=Math.cos(a), s=Math.sin(a), k=1/Math.max(Math.abs(c),Math.abs(s));
      const r=Math.pow(k,.82); out.push([c*r*ex+J(jit),s*r*(s>0?ey[1]:ey[0])+J(jit),z+J(jit*.4)]); } return out; };
  const N=28, top=ring(6.5,[6.0,7.0],-.06,.25,N), r1=ring(6.2,[5.7,6.7],-.9,.5,N), r2=ring(4.6,[4.2,5.0],-2.4,.7,N), r3=ring(2.4,[2.2,2.6],-3.8,.6,N), tip=[J(.5),J(.5),-5.2];
  const band=(A,B,base,jit)=>{ for(let i=0;i<N;i++){ const j=(i+1)%N; under.push(triShade(A[i],A[j],B[i],[0,0,(A[i][2]+B[i][2])/2],base,J(jit))); under.push(triShade(A[j],B[j],B[i],[0,0,(A[i][2]+B[i][2])/2],base,J(jit))); } };
  band(top,r1,GR.map(x=>x*.78),.12); band(r1,r2,RK,.14); band(r2,r3,RK2,.14); for(let i=0;i<N;i++) under.push(triShade(r3[i],r3[(i+1)%N],tip,[0,0,-4],RK2,J(.14)));
  // permukaan rumput: kipas dari tepi papan ke tepi pulau
  const E=5.45, edge=[]; for(let i=0;i<N;i++){ const a=i/N*6.283+.3926, c=Math.cos(a), s=Math.sin(a), k=1/Math.max(Math.abs(c),Math.abs(s)); edge.push([c*k*E,s*k*E,-.06]); }
  for(let i=0;i<N;i++){ const j=(i+1)%N; under.push(triShade(edge[i],edge[j],top[i],[0,0,-9],GR,J(.16))); under.push(triShade(edge[j],top[j],top[i],[0,0,-9],GR,J(.16))); }
  // pohon & batu
  const tree=(x,y,h,list)=>{ const T=hex2rgb(Rn()<.5?'#3f8f4a':'#4f9e3c'), B=hex2rgb('#6b4a2e'), n=5, base=[];
    for(let i=0;i<n;i++){ const a=i/n*6.283+Rn(); base.push([x+Math.cos(a)*.08,y+Math.sin(a)*.08]); }
    for(let i=0;i<n;i++){ const j=(i+1)%n; list.push(triShade([base[i][0],base[i][1],0],[base[j][0],base[j][1],0],[base[i][0],base[i][1],h*.35],[x,y,h*.2],B,0)); }
    for(const [z0,rr,hh] of [[h*.3,h*.42,h*.55],[h*.62,h*.3,h*.45]]){ const ps=[]; for(let i=0;i<6;i++){ const a=i/6*6.283+Rn()*.5; ps.push([x+Math.cos(a)*rr*(.85+Rn()*.3),y+Math.sin(a)*rr*(.85+Rn()*.3),z0+J(.06)]); }
      const ap=[x+J(.05),y+J(.05),z0+hh]; for(let i=0;i<6;i++) list.push(triShade(ps[i],ps[(i+1)%6],ap,[x,y,z0+hh*.3],T,J(.1))); } };
  const rock=(x,y,s,list)=>{ const ps=[]; for(let i=0;i<5;i++){ const a=i/5*6.283+Rn(); ps.push([x+Math.cos(a)*s,y+Math.sin(a)*s*.8,0]); } const ap=[x+J(s*.4),y+J(s*.4),s*(.7+Rn()*.5)];
    for(let i=0;i<5;i++) list.push(triShade(ps[i],ps[(i+1)%5],ap,[x,y,0],ST,J(.12))); };
  for(let i=0;i<9;i++) tree(-5.4+i*1.35+J(.4),6.0+Rn()*.6,1.1+Rn()*.7,under);
  for(const sx of[-1,1]) for(let i=0;i<5;i++){ const y=-4+i*2.1+J(.5); if(Rn()<.7) tree(sx*(5.95+Rn()*.35),y,.9+Rn()*.6,under); else rock(sx*(5.9+Rn()*.3),y,.2+Rn()*.15,under); }
  for(let i=0;i<5;i++) rock(-5+i*2.5+J(.8),-5.85-Rn()*.3,.12+Rn()*.12,front);
  return {seed,under,front};
}
function drawTris(list){
  const P=list.map(t=>{ const a=proj(...t.p[0]),b=proj(...t.p[1]),c=proj(...t.p[2]); return {a,b,c,col:t.col,d:V.dist+(t.cy-V.camy)*V.cos-t.cz*V.sin}; });
  P.sort((x,y)=>y.d-x.d);
  for(const q of P){ ctx.fillStyle=q.col; ctx.strokeStyle=q.col; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(q.a.x,q.a.y); ctx.lineTo(q.b.x,q.b.y); ctx.lineTo(q.c.x,q.c.y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
function quad(a,b,c,d){ ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath(); }
const SNK=['#3fc380','#e0405a','#f0a030','#4a90e2','#b06ae0','#18b8a8','#e86a2a'];
function setCam(dt){
  const sn=C.snap; let zoom=1, tx=0, ty=0;
  const fol=C.view==='follow'&&C.camFollow;
  if(fol){ const me=C.vis[ID.pid]; zoom=1.9; if(me){ tx=me.x; ty=me.y; } } else { tx=C.pan.x; ty=C.pan.y; }
  zoom*=C.uz; C.pan.x=clamp(C.pan.x,-5.3,5.3); C.pan.y=clamp(C.pan.y,-5.3,5.3);
  const base=Math.min(V.W*.93/10.4,V.H*.86/(10*V.sin+.6)); const k=1-Math.exp(-dt*5);
  C.zoom+=(zoom-C.zoom)*k; V.S=base*C.zoom;
  const hw=V.W/(2*V.S), hh=V.H/(2*V.S*V.sin);
  const lim=(h,v)=>h>=5.3?0:clamp(v,-5.3+h,5.3-h);
  const gx=lim(hw,tx), gy=lim(hh,ty); C.cx+=(gx-C.cx)*k; C.cy+=(gy-C.cy)*k;
  V.camx=C.cx; V.camy=C.cy; V.cx=V.W/2; V.cy=V.H*(fol?.4:.5);
  if(C.shake>0){ V.cx+=(Math.random()-.5)*C.shake*14*V.dpr; V.cy+=(Math.random()-.5)*C.shake*14*V.dpr; }
}
function drawBoard(t){
  const E=5.32, sd=((C.round||1)*7919+13)|0; if(!ARENA||ARENA.seed!==sd) ARENA=buildArena(sd);
  drawTris(ARENA.under);
  // bingkai batu papan
  const fr=[[-E-.12,-E-.12],[E+.12,-E-.12],[E+.12,E+.12],[-E-.12,E+.12]].map(p=>proj(p[0],p[1],.02)), fz=[[-E-.12,-E-.12],[E+.12,-E-.12]].map(p=>proj(p[0],p[1],-.1));
  ctx.fillStyle='#5b4a3a'; quad(fr[0],fr[1],fz[1],fz[0]); ctx.fill(); ctx.fillStyle='#7d6a55'; quad(fr[0],fr[1],fr[2],fr[3]); ctx.fill();
  const mk=new Set(C.marks.filter(m=>m.until>nowMs()).map(m=>m.tile)), Rn=UT.mulberry(sd+5);
  for(let r=9;r>=0;r--) for(let c=0;c<10;c++){
    const n=UT.crTile(c,r), x0=c-5,x1=c-4,y0=r-5,y1=r-4, g=.035, jt=(Rn()-.5)*.08;
    const a=proj(x0+g,y0+g,.02),b=proj(x1-g,y0+g,.02),cc=proj(x1-g,y1-g,.02),d=proj(x0+g,y1-g,.02);
    const alt=(r+c)%2===0; let base=alt?[226,206,160]:[205,183,136]; if(r%2===1) base=base.map(x=>x*.97);
    if(n===1) base=[120,196,96]; if(n===100) base=[240,196,70];
    const sh=k=>'rgb('+base.map(x=>Math.min(255,Math.round(x*k*(1+jt))))+')';
    ctx.fillStyle=sh(1.04); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(d.x,d.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle=sh(.92); ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(cc.x,cc.y); ctx.lineTo(d.x,d.y); ctx.closePath(); ctx.fill();
    if(mk.has(n)){ const k=.5+.5*Math.sin(t*10); ctx.fillStyle='rgba(230,40,40,'+(.3+.35*k)+')'; quad(a,b,cc,d); ctx.fill(); }
    if(n===100||n===1){ const mc=proj((x0+x1)/2,(y0+y1)/2,.02); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='800 '+(.22*V.S*mc.f)+'px Poppins,system-ui,sans-serif'; ctx.fillStyle='rgba(40,30,10,.85)'; ctx.fillText(n===100?'FINISH':'START',mc.x,mc.y); }
    else { const m=proj(x0+.2,y1-.24,.02); ctx.font='700 '+(.2*V.S*m.f)+'px Poppins,system-ui,sans-serif'; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillStyle='rgba(90,64,30,.55)'; ctx.fillText(n,m.x,m.y); }
  }
  drawTris(ARENA.front);
}
function drawLadder(a,b,t){
  const A=tileW(a),B=tileW(b), dx=B.x-A.x, dy=B.y-A.y, len=Math.hypot(dx,dy), nx=-dy/len*.13, ny=dx/len*.13;
  const rail=(s)=>{ const p=proj(A.x+nx*s,A.y+ny*s,.04),q=proj(B.x+nx*s,B.y+ny*s,.04); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke(); };
  ctx.lineCap='round';
  ctx.strokeStyle='rgba(0,0,0,.28)'; ctx.lineWidth=.07*V.S; const sh=(s)=>{ const p=proj(A.x+nx*s,A.y+ny*s-.03,0),q=proj(B.x+nx*s,B.y+ny*s-.03,0); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke(); }; sh(1); sh(-1);
  const n=Math.max(3,Math.floor(len/.5)); ctx.strokeStyle='#8a5a2b'; ctx.lineWidth=.035*V.S;
  for(let i=1;i<n;i++){ const u=i/n, p=proj(A.x+dx*u+nx,A.y+dy*u+ny,.05), q=proj(A.x+dx*u-nx,A.y+dy*u-ny,.05); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke(); }
  ctx.strokeStyle='#6e4320'; ctx.lineWidth=.055*V.S; rail(1); rail(-1);
  
}
function drawSnake(h,tl,idx,t){
  const A=tileW(h),B=tileW(tl), dx=B.x-A.x, dy=B.y-A.y, len=Math.hypot(dx,dy), ux=dx/len, uy=dy/len, nx=-uy, ny=ux, amp=Math.min(.3,.1+len*.02), col=SNK[idx%SNK.length];
  const N=26, pts=[];
  for(let i=0;i<=N;i++){ const u=i/N, w=Math.sin(u*Math.PI*(1.4+len*.08)+t*.7+idx)*amp*Math.sin(u*Math.PI); pts.push({x:A.x+dx*u+nx*w,y:A.y+dy*u+ny*w,u}); }
  ctx.lineCap='round'; ctx.lineJoin='round'; ctx.globalAlpha=.72;
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<N;i++){ const p=pts[i],q=pts[i+1], wd=(.16-.11*p.u); const a=proj(p.x,p.y,pass===0?0:.08+wd*.4),b=proj(q.x,q.y,pass===0?0:.08+wd*.4);
      ctx.strokeStyle=pass===0?'rgba(0,0,0,.35)':pass===1?col:'rgba(255,255,255,.22)'; ctx.lineWidth=Math.max(1,(pass===0?wd*1.05:pass===1?wd:wd*.3)*V.S*a.f);
      ctx.beginPath(); ctx.moveTo(a.x+(pass===0?3:0),a.y+(pass===0?4:pass===2?-wd*V.S*.12:0)); ctx.lineTo(b.x+(pass===0?3:0),b.y+(pass===0?4:pass===2?-wd*V.S*.12:0)); ctx.stroke(); }
  }
  for(let i=2;i<N-2;i+=3){ const p=pts[i],a=proj(p.x,p.y,.2),wd=(.16-.11*p.u)*V.S*a.f; ctx.fillStyle='rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(a.x,a.y,wd*.18,0,6.28); ctx.fill(); }
  const hp=pts[0], H=proj(hp.x,hp.y,.28), hr=.19*V.S*H.f; ctx.fillStyle=col; ctx.beginPath(); ctx.ellipse(H.x,H.y,hr*1.1,hr,0,0,6.28); ctx.fill();
  ctx.fillStyle='#fff'; for(const s of[-1,1]){ ctx.beginPath(); ctx.arc(H.x+s*hr*.45,H.y-hr*.25,hr*.28,0,6.28); ctx.fill(); }
  ctx.fillStyle='#111'; for(const s of[-1,1]){ ctx.beginPath(); ctx.arc(H.x+s*hr*.45,H.y-hr*.2,hr*.13,0,6.28); ctx.fill(); }
  ctx.globalAlpha=1; if(false){ ctx.strokeStyle='#ff4a6a'; ctx.lineWidth=2*V.dpr; ctx.beginPath(); ctx.moveTo(H.x,H.y+hr*.7); ctx.lineTo(H.x,H.y+hr*1.5); ctx.moveTo(H.x,H.y+hr*1.5); ctx.lineTo(H.x-hr*.25,H.y+hr*1.8); ctx.moveTo(H.x,H.y+hr*1.5); ctx.lineTo(H.x+hr*.25,H.y+hr*1.8); ctx.stroke(); }
}
function drawItem(it,t,n){
  const def=UT.ITEMS[it.type], w=tileW(it.tile), left=it.exp-n, frac=clamp(left/it.tot,0,1), age=(n-it.born)/1000;
  let sc=Math.min(1,age/.45); sc=sc<1?1-Math.pow(1-sc,3)*Math.cos(sc*9):1; if(it.gone) sc=.4; if(left<0) sc=0; if(sc<=0) return;
  const big=it.type==='nuke'?1.5:1, bob=Math.sin(t*3+it.id)*.07, z=.42+bob;
  const g=proj(w.x,w.y,0), p=proj(w.x,w.y,z), R=.34*big*V.S*p.f*sc;
  ctx.fillStyle='rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(g.x,g.y,R*.8,R*.3,0,0,6.28); ctx.fill();
  const gl=ctx.createRadialGradient(p.x,p.y,R*.2,p.x,p.y,R*2); gl.addColorStop(0,def.col+(it.type==='nuke'?'cc':'66')); gl.addColorStop(1,def.col+'00'); ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(p.x,p.y,R*(2+(it.type==='nuke'?.4*Math.sin(t*8):0)),0,6.28); ctx.fill();
  ctx.fillStyle='rgba(7,22,31,.86)'; ctx.beginPath(); ctx.arc(p.x,p.y,R,0,6.28); ctx.fill();
  ctx.lineWidth=Math.max(2,R*.14); ctx.strokeStyle=def.col+'55'; ctx.beginPath(); ctx.arc(p.x,p.y,R,0,6.28); ctx.stroke();
  if(!(left<3500&&Math.floor(t*6)%2===0)){ ctx.strokeStyle=def.col; ctx.beginPath(); ctx.arc(p.x,p.y,R,-1.5708,-1.5708+6.28*frac); ctx.stroke(); }
  ctx.imageSmoothingEnabled=false; ctx.drawImage(ICO[it.type],p.x-R*.82,p.y-R*.82,R*1.64,R*1.64);
}
function drawTrap(tr,t){
  const w=tileW(tr.tile), p=proj(w.x,w.y,.05), R=.3*V.S*p.f, col=tr.type==='mine'?'#ff5a3a':'#b48cff', pl=.5+.5*Math.sin(t*4);
  ctx.strokeStyle=col; ctx.globalAlpha=.4+.4*pl; ctx.lineWidth=2*V.dpr; ctx.beginPath(); ctx.ellipse(p.x,p.y,R*(1+.15*pl),R*.45*(1+.15*pl),0,0,6.28); ctx.stroke(); ctx.globalAlpha=1;
  ctx.imageSmoothingEnabled=false; ctx.drawImage(ICO[tr.type==='mine'?'mine':'cage'],p.x-R*.8,p.y-R*1.3,R*1.6,R*1.6);
}
function sheetOf(pid){ const p=C.pl[pid]; if(!p) return null; let s=C.sheets[pid]; if(!s||s.av!==p.av){ s=C.sheets[pid]={av:p.av,walk:null,hurt:null,cast:null,tries:0}; }
  if(!s.walk||!s.hurt||!s.cast){ if((s.tries++)%8===0){ try{ s.walk=s.walk||lpcSheet(p.av,'walk'); s.hurt=s.hurt||lpcSheet(p.av,'hurt'); s.cast=s.cast||lpcSheet(p.av,'spellcast'); }catch(e){} } } return s; }
function drawToken(pid,t,n,idx){
  const p=C.pl[pid], v=visOf(pid); if(!p) return; const gp=proj(v.x+(idx.o?Math.cos(idx.o)*.2:0),v.y+(idx.o?Math.sin(idx.o)*.12:0),0), tp=proj(v.x+(idx.o?Math.cos(idx.o)*.2:0),v.y+(idx.o?Math.sin(idx.o)*.12:0),v.z), sz=1.25*V.S*tp.f;
  ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(gp.x,gp.y,sz*.26*(1-v.z*.15),sz*.09,0,0,6.28); ctx.fill();
  const me=pid===ID.pid; if(me){ ctx.strokeStyle='#ADEA04'; ctx.lineWidth=3*V.dpr; ctx.beginPath(); ctx.ellipse(gp.x,gp.y,sz*.34,sz*.13,0,0,6.28); ctx.stroke(); }
  ctx.strokeStyle=p.col>=0?UT.PAL[p.col%UT.PAL.length]:'#fff'; ctx.lineWidth=2*V.dpr; ctx.globalAlpha=.9; ctx.beginPath(); ctx.ellipse(gp.x,gp.y,sz*.27,sz*.1,0,0,6.28); ctx.stroke(); ctx.globalAlpha=1;
  const s=sheetOf(pid); let sh=null,col=0,row=v.face; const fin=C.fin[pid];
  if(s){ if(n-v.hurt<650&&s.hurt){ sh=s.hurt; row=0; col=Math.min(5,Math.floor((n-v.hurt)/90)); } else if((fin||(v.cheer&&n-v.cheer<4000))&&s.cast){ sh=s.cast; row=2; col=Math.floor(t*9)%7; } else { sh=s.walk; col=v.mv?1+Math.floor(t*10)%8:0; } }
  const a=v.a*(v.spawn&&n-v.spawn<400?(n-v.spawn)/400:1); ctx.globalAlpha=a;
  const dy=tp.y-sz*.84; if(sh){ ctx.imageSmoothingEnabled=false; ctx.drawImage(sh,col*64,row*64,64,64,tp.x-sz/2,dy,sz,sz); }
  else { ctx.fillStyle=UT.PAL[(p.col||0)%UT.PAL.length]; ctx.beginPath(); ctx.arc(tp.x,tp.y-sz*.4,sz*.22,0,6.28); ctx.fill(); ctx.fillStyle='#07161F'; ctx.font='700 '+(sz*.26)+'px Poppins,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText((p.name||'?')[0].toUpperCase(),tp.x,tp.y-sz*.4); }
  ctx.globalAlpha=1;
  // nama
  const fs=Math.max(8*V.dpr,.17*V.S*tp.f); ctx.font='600 '+fs+'px Poppins,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; const nm=(p.name||'').slice(0,10), tw=ctx.measureText(nm).width+fs*.9;
  const ny=tp.y+fs*.9; ctx.fillStyle='rgba(7,22,31,.78)'; ctx.beginPath(); ctx.roundRect?ctx.roundRect(tp.x-tw/2,ny-fs*.65,tw,fs*1.3,fs*.65):ctx.rect(tp.x-tw/2,ny-fs*.65,tw,fs*1.3); ctx.fill();
  ctx.fillStyle=me?'#ADEA04':'#fff'; ctx.fillText(nm,tp.x,ny+fs*.04);
  { const ic=(p.skip>0?['cage']:[]).concat(p.inv||[]); ctx.imageSmoothingEnabled=false; const s2=fs*1.5; ic.forEach((k,i)=>ctx.drawImage(ICO[k],tp.x-ic.length*s2/2+i*s2,ny+fs*.75,s2,s2)); }
  if(C.rolled[pid]&&C.phase&&n<C.phase.end&&!busy()){ ctx.font=(fs*1.4)+'px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.fillText('✅',tp.x+sz*.28,dy+sz*.1); }
  if(fin){ ctx.font=(fs*1.7)+'px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.fillText(fin===1?'👑':'🏁',tp.x,dy-fs*.2); }
  const sy=C.say[pid]; if(sy&&n-sy.t<2200){ const k=Math.min(1,(n-sy.t)/200), al=n-sy.t>1700?(2200-(n-sy.t))/500:1; ctx.globalAlpha=al; ctx.font='700 '+(fs*1.15)+'px Poppins,sans-serif'; const w2=ctx.measureText(sy.txt).width+fs*1.2, by=dy-fs*(1.2+.6*k)-(fin?fs*1.4:0);
    ctx.fillStyle='#ADEA04'; ctx.beginPath(); ctx.roundRect?ctx.roundRect(tp.x-w2/2,by-fs*.8,w2,fs*1.6,fs*.8):ctx.rect(tp.x-w2/2,by-fs*.8,w2,fs*1.6); ctx.fill(); ctx.fillStyle='#07161F'; ctx.fillText(sy.txt,tp.x,by+fs*.04); ctx.globalAlpha=1; }
}
function drawFx(dt,n,t){
  for(const m of C.marks){ if(m.until<n) continue; const w=tileW(m.tile), g=proj(w.x,w.y,0), R=.36*V.S*g.f, k=.5+.5*Math.sin(t*10); ctx.strokeStyle='rgba(255,90,90,'+(.6+.4*k)+')'; ctx.lineWidth=2*V.dpr; ctx.beginPath(); ctx.ellipse(g.x,g.y,R,R*.45,0,0,6.28); ctx.stroke(); ctx.font=(R*.9)+'px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('⚠️',g.x,g.y-R*.9-k*R*.2); }
  C.marks=C.marks.filter(m=>m.until>=n);
  for(const r of C.rocks){ const k=(n-r.t0)/r.d; if(k<0||k>1.15) continue; const z=Math.max(0,7*(1-k*k)), p=proj(r.x,r.y,z), g=proj(r.x,r.y,0), R=.3*r.s*V.S*p.f;
    ctx.fillStyle='rgba(0,0,0,'+(.15+.3*Math.min(1,k))+')'; ctx.beginPath(); ctx.ellipse(g.x,g.y,R*(.5+.5*k),R*.35*(.5+.5*k),0,0,6.28); ctx.fill();
    if(k<=1){ ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(r.rot+k*4); ctx.fillStyle='#7b808a'; ctx.beginPath(); for(let i=0;i<7;i++){ const a=i/7*6.28, rr=R*(.8+.25*Math.sin(i*2.3+r.rot)); i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr); } ctx.closePath(); ctx.fill(); ctx.fillStyle='rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(-R*.25,-R*.3,R*.3,0,6.28); ctx.fill(); ctx.restore(); } }
  C.rocks=C.rocks.filter(r=>n<r.t0+r.d*1.2);
  if(C.sweep){ const k=(n-C.sweep.t0)/C.sweep.d; if(k>1.1) C.sweep=null; else if(k>=0){ const y=5.4-k*11, a=proj(-5.4,y,0),b=proj(5.4,y,0),c=proj(5.4,y+1.6,0),d=proj(-5.4,y+1.6,0),a2=proj(-5.4,y,.7),b2=proj(5.4,y,.7);
    const gr=ctx.createLinearGradient(0,d.y,0,a.y); gr.addColorStop(0,'rgba(40,140,255,0)'); gr.addColorStop(1,'rgba(40,160,255,.75)'); ctx.fillStyle=gr; quad(a,b,c,d); ctx.fill();
    ctx.fillStyle='rgba(120,200,255,.85)'; quad(a,b,b2,a2); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.9)'; ctx.lineWidth=3*V.dpr; ctx.beginPath(); for(let i=0;i<=30;i++){ const x=-5.4+i*10.8/30, q=proj(x,y,.7+Math.sin(i*1.3+t*12)*.12); i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y); } ctx.stroke();
    if(Math.random()<.6) burst(Math.random()*10-5,y,.6,['#bfe6ff','#fff'],3,2); } }
  for(const g of C.gusts){ const k=(n-g.t0)/g.life; if(k<0||k>1) continue; const y=g.y+k*g.sp*g.life/1000, p=proj(g.x,y,g.z+k*.8), q=proj(g.x,y-g.len,g.z+k*.8); ctx.globalAlpha=Math.sin(k*Math.PI)*.7; ctx.strokeStyle='#dff6ff'; ctx.lineWidth=2*V.dpr; ctx.beginPath(); ctx.moveTo(q.x,q.y); ctx.lineTo(p.x,p.y); ctx.stroke(); } ctx.globalAlpha=1;
  C.gusts=C.gusts.filter(g=>n<g.t0+g.life);
  for(const b of C.beams){ b.t+=dt; const k=b.t/b.max; if(k>=1) continue; const a=proj(b.a.x,b.a.y,b.a.z),c=proj(b.b.x,b.b.y,b.b.z); ctx.globalAlpha=1-k; ctx.strokeStyle=b.col; ctx.shadowColor=b.col; ctx.shadowBlur=14*V.dpr; ctx.lineWidth=b.w*V.dpr*(1-k*.5); ctx.setLineDash([10*V.dpr,6*V.dpr]); ctx.lineDashOffset=-t*80; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(c.x,c.y); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur=0; ctx.globalAlpha=1;
    ctx.strokeStyle=b.col; ctx.beginPath(); ctx.arc(c.x,c.y,(.3+.2*Math.sin(t*20))*V.S*c.f,0,6.28); ctx.stroke(); }
  C.beams=C.beams.filter(b=>b.t<b.max);
  for(const s of C.shots){ const k=clamp((n-s.t0)/s.d,0,1); const p=proj(s.a.x+(s.b.x-s.a.x)*k,s.a.y+(s.b.y-s.a.y)*k,.4+Math.sin(k*Math.PI)*2.2); const q=proj(s.a.x+(s.b.x-s.a.x)*Math.max(0,k-.08),s.a.y+(s.b.y-s.a.y)*Math.max(0,k-.08),.4+Math.sin(Math.max(0,k-.08)*Math.PI)*2.2);
    ctx.strokeStyle='rgba(255,180,80,.8)'; ctx.lineWidth=5*V.dpr; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(q.x,q.y); ctx.lineTo(p.x,p.y); ctx.stroke(); ctx.font=(.55*V.S*p.f)+'px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('🚀',p.x,p.y);
    if(k>=1&&!s.fired){ s.fired=true; if(s.done) s.done(); } }
  C.shots=C.shots.filter(s=>!s.fired);
  for(const w of C.waves){ w.t+=dt; const k=w.t/w.max; if(k>=1) continue; const r=w.r*k; ctx.globalAlpha=(1-k)*.9; ctx.strokeStyle=w.col; ctx.lineWidth=(6-5*k)*V.dpr; ctx.beginPath(); for(let i=0;i<=40;i++){ const a=i/40*6.28, p=proj(w.x+Math.cos(a)*r,w.y+Math.sin(a)*r,.02); i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y); } ctx.stroke(); ctx.globalAlpha=1; }
  C.waves=C.waves.filter(w=>w.t<w.max);
  for(const p of C.parts){ p.life+=dt; p.vz-=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt; if(p.z<0){ p.z=0; p.vz*=-.4; } const k=p.life/p.max; if(k>=1) continue; const q=proj(p.x,p.y,p.z); ctx.globalAlpha=1-k; ctx.fillStyle=p.col; ctx.beginPath(); ctx.arc(q.x,q.y,Math.max(1,p.sz*V.S*q.f*(1-k*.4)),0,6.28); ctx.fill(); } ctx.globalAlpha=1;
  C.parts=C.parts.filter(p=>p.life<p.max); if(C.parts.length>700) C.parts.splice(0,C.parts.length-700);
  for(const x of C.texts){ x.t+=dt; const k=x.t/x.max; if(k>=1) continue; const q=proj(x.x,x.y,x.z+k*1.1); ctx.globalAlpha=k>.7?(1-k)/.3:1; ctx.font='700 '+(.21*V.S*q.f)+'px Poppins,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineWidth=3*V.dpr; ctx.strokeStyle='rgba(7,22,31,.9)'; ctx.strokeText(x.text,q.x,q.y); ctx.fillStyle=x.col; ctx.fillText(x.text,q.x,q.y); ctx.globalAlpha=1; }
  C.texts=C.texts.filter(x=>x.t<x.max);
}
let last=nowMs(), T0=nowMs();
function frame(){
  requestAnimationFrame(frame); const n=nowMs(), dt=Math.min(.05,(n-last)/1000); last=n; const t=(n-T0)/1000;
  while(C.sched.length&&C.sched[0].t<=n){ const s=C.sched.shift(); try{ s.fn(); }catch(e){ console.error(e); } }
  for(const pid in C.vis){ const v=C.vis[pid]; if(v.anim){ const a=v.anim, u=clamp((n-a.t0)/a.d,0,1), r=a.fn(u); v.x=r.x; v.y=r.y; v.z=r.z||0; if(r.face!==undefined) v.face=r.face; v.mv=!!r.mv; if(u>=1){ v.anim=null; v.mv=false; v.z=0; if(a.after) a.after(); } } }
  if(!busy()){ if(C.pendingSnap) commitSnap(C.pendingSnap); if(C.items.some(i=>i.gone)) dropGone(); }
  C.items=C.items.filter(i=>i.exp>n-600);
  C.shake=Math.max(0,C.shake-dt*1.6); C.flash=Math.max(0,C.flash-dt*1.1); C.tint=Math.max(0,C.tint-dt*.5);
  if(C.view==='none') return;
  fit(); if(!V.W) return; if(!bgc) makeBg(); setCam(dt);
  ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(bgc,0,0);
  if(!C.snap) return;
  drawBoard(t); const bd=C.board;
  bd.lad.forEach(([a,b])=>drawLadder(a,b,t)); C.traps.forEach(x=>drawTrap(x,t));
  // item & ular & token diurutkan dari belakang (y besar) ke depan
  const list=[]; bd.snk.forEach(([h,tl],i)=>list.push({y:Math.max(tileW(h).y,tileW(tl).y)+.2,f:()=>drawSnake(h,tl,i,t)}));
  C.items.forEach(it=>list.push({y:tileW(it.tile).y,f:()=>drawItem(it,t,n)}));
  const groups={}; for(const p of C.snap.players){ if(!p.alive||p.spec) continue; const v=C.vis[p.pid]; if(!v) continue; const k=Math.round(v.x*2)+','+Math.round(v.y*2); (groups[k]=groups[k]||[]).push(p.pid); }
  for(const k in groups){ const g=groups[k]; g.forEach((pid,i)=>{ const v=C.vis[pid]; list.push({y:v.y-.01*i+(v.z?.0:0),f:()=>drawToken(pid,t,n,{o:g.length>1?i/g.length*6.28:0})}); }); }
  list.sort((a,b)=>b.y-a.y).forEach(o=>o.f());
  drawFx(dt,n,t);
  if(C.tint>0){ ctx.globalAlpha=C.tint*.28; ctx.fillStyle=C.tintCol; ctx.fillRect(0,0,V.W,V.H); ctx.globalAlpha=1; }
  if(C.flash>0){ ctx.globalAlpha=Math.min(1,C.flash); ctx.fillStyle=C.flashCol; ctx.fillRect(0,0,V.W,V.H); ctx.globalAlpha=1; }
  if(HK.tick) HK.tick(n);
}
window.addEventListener('resize',()=>{ bgc=null; });
requestAnimationFrame(frame);
