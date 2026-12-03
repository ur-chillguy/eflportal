/* Ular Tangga Arena: keadaan klien, sutradara animasi, dan renderer kanvas (proyeksi perspektif) */
'use strict';
const HK={}; // kait ke UI (diisi app.js)
const C={snap:null,pl:{},board:{lad:[],snk:[]},vis:{},items:[],traps:[],sched:[],parts:[],texts:[],waves:[],beams:[],shots:[],say:{},rolled:{},phase:null,sp:1,
  stage:'lobby',shake:0,flash:0,flashCol:'#fff',tint:0,tintCol:'#f00',busyUntil:0,pendingSnap:null,round:-1,sheets:{},paused:false,over:null,lastMsg:0,mode:'big',view:'board',zoom:1,cx:0,cy:0,sirenT:0,fin:{}};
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
  if(force||s.round!==C.round){ C.stage=s.stage; C.round=s.round; C.vis={}; C.sched=[]; C.parts=[]; C.texts=[]; C.waves=[]; C.beams=[]; C.shots=[]; C.items=[]; C.traps=[]; C.busyUntil=0; C.pendingSnap=null; C.say={}; C.rolled={}; C.fin={}; C.board=s.board; C.pl={}; for(const p of s.players) C.pl[p.pid]=p; C.snap=s; syncItems(s.items); C.traps=s.traps.slice(); for(const p of s.players) if(p.alive&&!p.spec) visOf(p.pid); if(HK.snap) HK.snap(s); return; }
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
    case 'pick': { const it=C.items.find(i=>i.id===e.id); removeItem(e.id); poof(e.tile,IT[e.type].col,14); floatText(e.tile,IT[e.type].ic+' '+IT[e.type].n,IT[e.type].col,1.5); SFX.pick(); if(e.inv) invSet(e.inv); if(e.type!=='nuke'||true) feed(IT[e.type].ic+' '+nm+' mendapat '+IT[e.type].n); break; }
    case 'boost': slide(e.p,e.from,e.to,D(e.d),e.type==='jet'?2.4:e.type==='shoes'?1.2:.9); SFX.boost(); say(e.p,IT[e.type].ic+' +'+(e.to-e.from)); { const a=tileW(e.from); burst(a.x,a.y,.3,[IT[e.type].col,'#fff'],18,2); } break;
    case 'random': SFX.pick(); floatText(C.pl[e.p]?C.pl[e.p].pos:1,'🎁 10 item!','#ff9ae0',1.8); flash('#ff9ae0',.35); feed('🎁 '+nm+' membuka Kotak Acak: 10 item baru'); break;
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
    case 'roundend': { if(HK.roundend) HK.roundend(e); break; }
  }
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
  const gr=g.createRadialGradient(V.W/2,V.H*.45,10,V.W/2,V.H*.5,Math.max(V.W,V.H)*.75); gr.addColorStop(0,'#10315a'); gr.addColorStop(.55,'#0b1f3a'); gr.addColorStop(1,'#050d18'); g.fillStyle=gr; g.fillRect(0,0,V.W,V.H);
  let s=7; const R=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  for(let i=0;i<130;i++){ g.globalAlpha=.15+R()*.6; g.fillStyle=R()<.15?'#ADEA04':'#cfe3ff'; const r=(.4+R()*1.4)*V.dpr; g.beginPath(); g.arc(R()*V.W,R()*V.H,r,0,6.28); g.fill(); }
  g.globalAlpha=1;
}
function quad(a,b,c,d){ ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath(); }
const SNK=['#3fc380','#e0405a','#f0a030','#4a90e2','#b06ae0','#18b8a8','#e86a2a'];
function setCam(dt){
  const sn=C.snap; let zoom=1, tx=0, ty=0;
  if(C.view==='follow'){ const me=C.vis[ID.pid]; zoom=1.9; if(me){ tx=me.x; ty=me.y; } }
  const base=Math.min(V.W*.93/10.4,V.H*.9/(10*V.sin+.6)); const k=1-Math.exp(-dt*5);
  C.zoom+=(zoom-C.zoom)*k; V.S=base*C.zoom;
  const hw=V.W/(2*V.S), hh=V.H/(2*V.S*V.sin);
  const lim=(h,v)=>h>=5.3?0:clamp(v,-5.3+h,5.3-h);
  const gx=lim(hw,tx), gy=lim(hh,ty); C.cx+=(gx-C.cx)*k; C.cy+=(gy-C.cy)*k;
  V.camx=C.cx; V.camy=C.cy; V.cx=V.W/2; V.cy=V.H*(C.view==='follow'?.4:.5);
  if(C.shake>0){ V.cx+=(Math.random()-.5)*C.shake*14*V.dpr; V.cy+=(Math.random()-.5)*C.shake*14*V.dpr; }
}
function drawBoard(t){
  const hue=((C.round||1)*47+200)%360, bd=C.board||{lad:[],snk:[]};
  // alas papan bercahaya
  const P0=proj(-5.35,-5.35,0),P1=proj(5.35,-5.35,0),P2=proj(5.35,5.35,0),P3=proj(-5.35,5.35,0);
  ctx.save(); ctx.shadowColor='hsla('+hue+',90%,55%,.55)'; ctx.shadowBlur=40*V.dpr; ctx.fillStyle='#0a1830'; quad(P0,P1,P2,P3); ctx.fill(); ctx.restore();
  const Z0=proj(-5.35,-5.35,-.25),Z1=proj(5.35,-5.35,-.25); ctx.fillStyle='#050c18'; quad(P0,P1,Z1,Z0); ctx.fill();
  const lock=new Set([...bd.lad.map(x=>x[0]),...bd.snk.map(x=>x[0])]);
  for(let r=9;r>=0;r--) for(let c=0;c<10;c++){
    const n=r*10+(r%2===0?c+1:10-c), x0=c-5,x1=c-4,y0=r-5,y1=r-4, g=.035;
    const a=proj(x0+g,y0+g,0),b=proj(x1-g,y0+g,0),cc=proj(x1-g,y1-g,0),d=proj(x0+g,y1-g,0);
    const alt=(r+c)%2===0, L=alt?30:24;
    const sp=n===100?'#ffd84a':n===1?'#7fe07a':null;
    // sisi depan tebal
    const a2=proj(x0+g,y0+g,-.14),b2=proj(x1-g,y0+g,-.14); ctx.fillStyle='hsl('+hue+',45%,'+(L-14)+'%)'; quad(a,b,b2,a2); ctx.fill();
    ctx.fillStyle=sp||'hsl('+hue+',55%,'+L+'%)'; quad(a,b,cc,d); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.07)'; ctx.lineWidth=1; ctx.stroke();
    const m=proj((x0+x1)/2,(y0+y1)/2,0), fs=.3*V.S*m.f;
    ctx.fillStyle=sp?'#07161F':'rgba(255,255,255,'+(alt?.5:.38)+')'; ctx.font='600 '+fs+'px Poppins,system-ui,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(n===100?'FINISH':n===1?'START':n,m.x,m.y+(n===100||n===1?0:fs*.02));
  }
}
function drawLadder(a,b,t){
  const A=tileW(a),B=tileW(b), dx=B.x-A.x, dy=B.y-A.y, len=Math.hypot(dx,dy), nx=-dy/len*.17, ny=dx/len*.17;
  const rail=(s)=>{ const p=proj(A.x+nx*s,A.y+ny*s,.04),q=proj(B.x+nx*s,B.y+ny*s,.04); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke(); };
  ctx.lineCap='round';
  ctx.strokeStyle='rgba(0,0,0,.35)'; ctx.lineWidth=.1*V.S*1.1; const sh=(s)=>{ const p=proj(A.x+nx*s,A.y+ny*s-.03,0),q=proj(B.x+nx*s,B.y+ny*s-.03,0); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke(); }; sh(1); sh(-1);
  const n=Math.max(3,Math.floor(len/.42)); ctx.strokeStyle='#a8742f'; ctx.lineWidth=.05*V.S*1.1;
  for(let i=1;i<n;i++){ const u=i/n, p=proj(A.x+dx*u+nx,A.y+dy*u+ny,.05), q=proj(A.x+dx*u-nx,A.y+dy*u-ny,.05); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke(); }
  ctx.strokeStyle='#e0b060'; ctx.lineWidth=.085*V.S*1.1; rail(1); rail(-1);
  const e=proj(B.x,B.y,.1); ctx.fillStyle='#ffe8a0'; ctx.beginPath(); ctx.arc(e.x,e.y,.1*V.S*e.f,0,6.28); ctx.fill();
}
function drawSnake(h,tl,idx,t){
  const A=tileW(h),B=tileW(tl), dx=B.x-A.x, dy=B.y-A.y, len=Math.hypot(dx,dy), ux=dx/len, uy=dy/len, nx=-uy, ny=ux, amp=Math.min(.9,.35+len*.06), col=SNK[idx%SNK.length];
  const N=26, pts=[];
  for(let i=0;i<=N;i++){ const u=i/N, w=Math.sin(u*Math.PI*(2+len*.18)+t*3+idx)*amp*Math.sin(u*Math.PI)*.9; pts.push({x:A.x+dx*u+nx*w,y:A.y+dy*u+ny*w,u}); }
  ctx.lineCap='round'; ctx.lineJoin='round';
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<N;i++){ const p=pts[i],q=pts[i+1], wd=(.3-.22*p.u); const a=proj(p.x,p.y,pass===0?0:.08+wd*.4),b=proj(q.x,q.y,pass===0?0:.08+wd*.4);
      ctx.strokeStyle=pass===0?'rgba(0,0,0,.35)':pass===1?col:'rgba(255,255,255,.22)'; ctx.lineWidth=Math.max(1,(pass===0?wd*1.05:pass===1?wd:wd*.3)*V.S*a.f);
      ctx.beginPath(); ctx.moveTo(a.x+(pass===0?3:0),a.y+(pass===0?4:pass===2?-wd*V.S*.12:0)); ctx.lineTo(b.x+(pass===0?3:0),b.y+(pass===0?4:pass===2?-wd*V.S*.12:0)); ctx.stroke(); }
  }
  for(let i=2;i<N-2;i+=3){ const p=pts[i],a=proj(p.x,p.y,.2),wd=(.3-.22*p.u)*V.S*a.f; ctx.fillStyle='rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(a.x,a.y,wd*.18,0,6.28); ctx.fill(); }
  const hp=pts[0], H=proj(hp.x,hp.y,.28), hr=.27*V.S*H.f; ctx.fillStyle=col; ctx.beginPath(); ctx.ellipse(H.x,H.y,hr*1.1,hr,0,0,6.28); ctx.fill();
  ctx.fillStyle='#fff'; for(const s of[-1,1]){ ctx.beginPath(); ctx.arc(H.x+s*hr*.45,H.y-hr*.25,hr*.28,0,6.28); ctx.fill(); }
  ctx.fillStyle='#111'; for(const s of[-1,1]){ ctx.beginPath(); ctx.arc(H.x+s*hr*.45,H.y-hr*.2,hr*.13,0,6.28); ctx.fill(); }
  if(Math.sin(t*6+idx)>.3){ ctx.strokeStyle='#ff4a6a'; ctx.lineWidth=2*V.dpr; ctx.beginPath(); ctx.moveTo(H.x,H.y+hr*.7); ctx.lineTo(H.x,H.y+hr*1.5); ctx.moveTo(H.x,H.y+hr*1.5); ctx.lineTo(H.x-hr*.25,H.y+hr*1.8); ctx.moveTo(H.x,H.y+hr*1.5); ctx.lineTo(H.x+hr*.25,H.y+hr*1.8); ctx.stroke(); }
}
function drawItem(it,t,n){
  const def=UT.ITEMS[it.type], w=tileW(it.tile), left=it.exp-n, frac=clamp(left/it.tot,0,1), age=(n-it.born)/1000;
  let sc=Math.min(1,age/.45); sc=sc<1?1-Math.pow(1-sc,3)*Math.cos(sc*9):1; if(it.gone) sc=.4; if(left<0) sc=0; if(sc<=0) return;
  const big=it.type==='nuke'?1.5:1, bob=Math.sin(t*3+it.id)*.07, z=.42+bob;
  const g=proj(w.x,w.y,0), p=proj(w.x,w.y,z), R=.42*big*V.S*p.f*sc;
  ctx.fillStyle='rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(g.x,g.y,R*.8,R*.3,0,0,6.28); ctx.fill();
  const gl=ctx.createRadialGradient(p.x,p.y,R*.2,p.x,p.y,R*2); gl.addColorStop(0,def.col+(it.type==='nuke'?'cc':'66')); gl.addColorStop(1,def.col+'00'); ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(p.x,p.y,R*(2+(it.type==='nuke'?.4*Math.sin(t*8):0)),0,6.28); ctx.fill();
  ctx.fillStyle='rgba(7,22,31,.86)'; ctx.beginPath(); ctx.arc(p.x,p.y,R,0,6.28); ctx.fill();
  ctx.lineWidth=Math.max(2,R*.14); ctx.strokeStyle=def.col+'55'; ctx.beginPath(); ctx.arc(p.x,p.y,R,0,6.28); ctx.stroke();
  if(!(left<3500&&Math.floor(t*6)%2===0)){ ctx.strokeStyle=def.col; ctx.beginPath(); ctx.arc(p.x,p.y,R,-1.5708,-1.5708+6.28*frac); ctx.stroke(); }
  ctx.font=(R*1.15)+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#fff'; ctx.fillText(def.ic,p.x,p.y+R*.06);
}
function drawTrap(tr,t){
  const w=tileW(tr.tile), p=proj(w.x,w.y,.05), R=.3*V.S*p.f, col=tr.type==='mine'?'#ff5a3a':'#b48cff', pl=.5+.5*Math.sin(t*4);
  ctx.strokeStyle=col; ctx.globalAlpha=.4+.4*pl; ctx.lineWidth=2*V.dpr; ctx.beginPath(); ctx.ellipse(p.x,p.y,R*(1+.15*pl),R*.45*(1+.15*pl),0,0,6.28); ctx.stroke(); ctx.globalAlpha=1;
  ctx.font=(R*1.2)+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(tr.type==='mine'?'💣':'⛓️',p.x,p.y-R*.15);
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
  if(p.skip>0||(p.inv&&p.inv.length)){ ctx.font=(fs*1.1)+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText((p.skip>0?'⛓️':'')+(p.inv||[]).map(k=>UT.ITEMS[k].ic).join(''),tp.x,ny+fs*1.55); }
  if(C.rolled[pid]&&C.phase&&n<C.phase.end&&!busy()){ ctx.font=(fs*1.4)+'px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.fillText('✅',tp.x+sz*.28,dy+sz*.1); }
  if(fin){ ctx.font=(fs*1.7)+'px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; ctx.fillText(fin===1?'👑':'🏁',tp.x,dy-fs*.2); }
  const sy=C.say[pid]; if(sy&&n-sy.t<2200){ const k=Math.min(1,(n-sy.t)/200), al=n-sy.t>1700?(2200-(n-sy.t))/500:1; ctx.globalAlpha=al; ctx.font='700 '+(fs*1.15)+'px Poppins,sans-serif'; const w2=ctx.measureText(sy.txt).width+fs*1.2, by=dy-fs*(1.2+.6*k)-(fin?fs*1.4:0);
    ctx.fillStyle='#ADEA04'; ctx.beginPath(); ctx.roundRect?ctx.roundRect(tp.x-w2/2,by-fs*.8,w2,fs*1.6,fs*.8):ctx.rect(tp.x-w2/2,by-fs*.8,w2,fs*1.6); ctx.fill(); ctx.fillStyle='#07161F'; ctx.fillText(sy.txt,tp.x,by+fs*.04); ctx.globalAlpha=1; }
}
function drawFx(dt,n,t){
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
