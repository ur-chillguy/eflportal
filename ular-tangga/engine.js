/* Ular Tangga Arena: mesin game (host-authoritative). Tanpa DOM, bisa dites di Node.
   Waktu selalu dikirim dari luar (ms), jadi mudah disimulasikan. */
(function(g){
'use strict';
const ITEMS={
  rocket1:{n:'Roket Tunggal',ic:'🚀',kind:'weapon',w:14,col:'#ff6a4a',d:'Turunkan 1 lawan acak sejauh 5 petak.'},
  rocket3:{n:'Roket Triple',ic:'🎆',kind:'weapon',w:8,col:'#ff4a7a',d:'Turunkan 3 lawan acak sejauh 5 petak.'},
  sniper:{n:'Sniper',ic:'🎯',kind:'weapon',w:10,col:'#ff8a3a',d:'Turunkan 1 lawan yang sebaris denganmu 5 petak.'},
  mine:{n:'Ranjau',ic:'💣',kind:'weapon',w:12,col:'#e8a13a',d:'Pasang jebakan di petakmu. Lawan yang mendarat turun 5 petak.'},
  cage:{n:'Kandang Kaki',ic:'⛓️',kind:'weapon',w:10,col:'#b48cff',d:'Pasang jebakan di petakmu. Lawan yang mendarat diam 1 giliran.'},
  grab:{n:'Penarik',ic:'🧲',kind:'weapon',w:8,col:'#4ad0ff',d:'Pilih lawan: tarik dirimu ke dia, atau tarik dia ke petakmu.'},
  shoes:{n:'Sepatu Lari',ic:'👟',kind:'instant',w:12,col:'#7fe07a',boost:10,d:'Melaju 10 petak.'},
  jet:{n:'Jetpack',ic:'🔥',kind:'instant',w:3,col:'#ffd84a',boost:15,d:'Melaju 15 petak.'},
  spring:{n:'Pegas',ic:'🌀',kind:'instant',w:14,col:'#5fe0c0',boost:3,d:'Melaju 3 petak.'},
  random:{n:'Kotak Acak',ic:'🎁',kind:'instant',w:6,col:'#ff9ae0',d:'Memunculkan 14 item di papan.'},
  nuke:{n:'Nuklir',ic:'☢️',kind:'instant',w:0,col:'#ADEA04',d:'Semua lawan kembali ke petak 1.'}
};
const HZ={
  rock:{n:'Hujan Batu',ic:'🪨',every:30000,d:'Batu jatuh di 3–8 petak acak, yang tertimpa mundur 3 petak.'},
  quake:{n:'Gempa Bumi',ic:'🌋',every:60000,d:'Semua pemain bergeser 1–2 petak ke kiri atau kanan.'},
  wind:{n:'Angin Kencang',ic:'🌪️',every:90000,d:'Semua pemain terangkat naik 1 lantai.'},
  tsunami:{n:'Tsunami',ic:'🌊',every:180000,d:'Semua pemain tersapu ke lantai dasar, di kolom yang sama.'}
};
const HZ_WARN=4500;
const WT=Object.keys(ITEMS).filter(k=>ITEMS[k].w>0);
const PAL=['#ff5a5f','#ffb400','#7fe07a','#4ad0ff','#b48cff','#ff7ac8','#00c2a8','#ff8a3a','#8aa2ff','#e0e04a','#ff4a7a','#5fe0c0','#c28cff','#ffa07a','#6ad06a','#46a0ff','#f06af0','#d0d0d0','#c2a060','#60e0e0'];
function mulberry(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
const rowOf=t=>Math.floor((t-1)/10);
const crTile=(c,r)=>r*10+(r%2===0?c+1:10-c);
function tileCR(t){ const r=rowOf(t), c0=(t-1)%10; return {c:r%2===0?c0:9-c0,r}; }
function genBoard(seed){
  const R=mulberry(seed), used=new Set([1,100]), lad=[], snk=[], ri=(a,b)=>a+Math.floor(R()*(b-a+1));
  let tries=0;
  while(lad.length<7&&tries++<600){ const s=ri(2,88), dr=ri(1,4), e=Math.min(99,Math.max(s+7,s+dr*10+ri(-4,4)));
    if(e<=s||used.has(s)||used.has(e)||rowOf(e)===rowOf(s)||Math.abs(tileCR(e).c-tileCR(s).c)>2) continue; used.add(s); used.add(e); lad.push([s,e]); }
  tries=0;
  while(snk.length<7&&tries++<600){ const h=ri(14,98), dr=ri(1,5), t=Math.min(h-7,Math.max(2,h-dr*10+ri(-4,4)));
    if(t>=h||t<2||used.has(h)||used.has(t)||rowOf(h)===rowOf(t)||Math.abs(tileCR(h).c-tileCR(t).c)>2) continue; used.add(h); used.add(t); snk.push([h,t]); }
  return {lad,snk};
}
function plan(n,W){ const out=[]; W=Math.max(1,Math.min(5,W||1)); let c=n;
  while(c>5){ const q=Math.ceil(c/2); out.push({n:c,quota:q,final:false}); c=q; }
  out.push({n:c,quota:Math.min(W,c),final:true}); return out; }
function stepPath(from,n){ let p=from,d=1; const path=[]; for(let i=0;i<n;i++){ if(p+d>100) d=-1; p+=d; path.push(p); } return {path,to:p}; }

class Room{
  constructor(cfg,emit,rnd){
    this.cfg=Object.assign({winners:1,capMs:240000,throwMs:5000,type:'room',mode:'big',speed:1,code:''},cfg||{});
    this.emit=emit||(()=>{}); this.R=rnd||Math.random;
    this.players={}; this.stage='lobby'; this.round=0; this.plan=[]; this.items=[]; this.traps=[]; this.pend=[];
    this.board={lad:[],snk:[]}; this.ladM={}; this.snkM={}; this.nid=1; this.phaseN=0; this.paused=false;
    this.finishers=[]; this.finCount=0; this.roundOver=false; this.hostPid=null; this.podium=null; this.qual=[];
  }
  ms(x){ return x*this.cfg.speed; }
  list(){ return Object.values(this.players); }
  active(){ return this.list().filter(p=>p.alive&&!p.spec&&!p.fin); }
  alive(){ return this.list().filter(p=>p.alive&&!p.spec); }
  /* ---------- lobby ---------- */
  hello(info,now){
    let p=this.players[info.pid];
    if(p){ p.name=info.name||p.name; if(info.av) p.av=info.av; p.seen=now; p.conn=true; return p; }
    const taken=new Set(this.list().map(x=>x.col)); let col=0; while(taken.has(col)&&col<PAL.length-1) col++;
    p={pid:info.pid,name:String(info.name||'Pemain').slice(0,14),av:info.av||null,acc:!!info.acc,col,pos:1,alive:true,spec:this.stage!=='lobby',fin:false,rank:0,skip:0,inv:[],rolled:null,rollAt:0,conn:true,seen:now,joined:now,tix:info.tix||null,n:0};
    this.players[p.pid]=p; return p;
  }
  touch(pid,now){ const p=this.players[pid]; if(p){ p.seen=now; p.conn=true; } }
  leave(pid){ const p=this.players[pid]; if(!p) return; if(this.stage==='lobby') delete this.players[pid]; else { p.conn=false; p.seen=-1e12; } }
  kick(pid){ delete this.players[pid]; }
  canStart(){ return this.stage==='lobby'&&this.alive().length>=2; }
  start(now){ if(!this.canStart()) return false; this.plan=plan(this.alive().length,this.cfg.winners); this.round=0; this.beginRound(now); return true; }
  /* ---------- round ---------- */
  beginRound(now){
    this.round++; const pl=this.plan[this.round-1]||this.plan[this.plan.length-1]; this.cur=pl;
    this.board=genBoard((this.R()*1e9)|0); this.ladM={}; this.snkM={}; this.board.lad.forEach(([a,b])=>this.ladM[a]=b); this.board.snk.forEach(([a,b])=>this.snkM[a]=b);
    for(const p of this.list()){ if(p.alive&&!p.spec){ p.pos=1; p.fin=false; p.rank=0; p.skip=0; p.inv=[]; p.rolled=null; p.rollAt=0; } }
    const n=this.alive().length; pl.n=n; if(pl.final) pl.quota=Math.min(this.cfg.winners,n); else pl.quota=Math.ceil(n/2);
    this.items=[]; this.traps=[]; this.pend=[]; this.finishers=[]; this.finCount=0; this.roundOver=false; this.qual=[];
    this.stage='ready'; this.readyUntil=now+this.ms(4200); this.roundStart=now+this.ms(4200); this.nextNuke=this.ms(120000); this.hz={}; for(const k in HZ) this.hz[k]={at:this.ms(HZ[k].every),warned:false,tiles:null};
    this.emit({t:'round',snap:this.snap(now)});
  }
  startThrow(now){
    this.stage='throw'; this.phaseN++; this.deadline=now+this.ms(this.cfg.throwMs); this.minEnd=now+this.ms(1200);
    for(const p of this.list()){ p.rolled=null; p.rollAt=0; }
    this.upkeep(now,true);
    this.emit({t:'snap',snap:this.snap(now)});
    this.emit({t:'phase',n:this.phaseN,ms:this.deadline-now,total:this.ms(this.cfg.throwMs)});
  }
  itemCap(){ return Math.max(14,Math.min(28,Math.round(this.active().length*1.4))); }
  win(){ const a=this.active(); let lo=100,hi=1; for(const p of a){ lo=Math.min(lo,p.pos); hi=Math.max(hi,p.pos); }
    if(!a.length){ lo=1; hi=1; } let wl=Math.max(2,lo), wh=Math.min(98,hi+30); if(wh<wl+8) wh=Math.min(98,wl+20); return [wl,wh]; }
  freeTiles(){ const [wl,wh]=this.win(), occ=new Set(this.items.map(i=>i.tile)), bad=new Set([...Object.keys(this.ladM),...Object.keys(this.snkM)].map(Number)); bad.add(100); bad.add(1);
    const out=[]; for(let t=wl;t<=wh;t++) if(!occ.has(t)&&!bad.has(t)) out.push(t); return out; }
  pickType(){ let s=0; for(const k of WT) s+=ITEMS[k].w; let r=this.R()*s; for(const k of WT){ r-=ITEMS[k].w; if(r<=0) return k; } return 'spring'; }
  spawn(now,type,ttl){ const f=this.freeTiles(); if(!f.length) return null; const tile=f[Math.floor(this.R()*f.length)];
    const it={id:this.nid++,tile,type:type||this.pickType(),exp:now+(ttl||this.ms(15000+this.R()*15000))}; this.items.push(it); return it; }
  itemList(now){ return this.items.map(i=>({id:i.id,tile:i.tile,type:i.type,ttl:Math.max(0,i.exp-now)})); }
  upkeep(now,force){
    if(!['throw','resolve'].includes(this.stage)||now<this.roundStart) return; let ch=!!force;
    this.items=this.items.filter(it=>{ if(now>=it.exp){ ch=true; if(it.type!=='nuke') this.pend.push(now+this.ms(2500)); return false; } return true; });
    const due=this.pend.filter(t=>now>=t); if(due.length){ this.pend=this.pend.filter(t=>now<t); }
    const reg=this.items.filter(i=>i.type!=='nuke').length; let deficit=this.itemCap()-reg-this.pend.length;
    for(let i=0;i<Math.max(0,deficit+due.length*0);i++){ if(this.spawn(now)) ch=true; }
    // item yang sudah jatuh tempo respawn (setelah diambil): isi kembali
    for(const t of due){ if(this.items.filter(i=>i.type!=='nuke').length<this.itemCap()){ if(this.spawn(now)) ch=true; } }
    if(now-this.roundStart>=this.nextNuke){ this.nextNuke+=this.ms(120000); const it=this.spawn(now,'nuke',this.ms(20000+this.R()*10000)); if(it){ ch=true; this.emit({t:'ev',evs:[{k:'nukespawn',tile:it.tile,at:0,d:1500}],n:'nuke',sp:this.cfg.speed}); } }
    if(ch) this.emit({t:'items',items:this.itemList(now)});
    this.hazards(now);
  }
  allRolled(now){ const need=this.active().filter(p=>p.skip===0&&p.conn&&now-p.seen<this.ms(12000)); return need.length>0&&need.every(p=>p.rolled); }
  doRoll(p,now){ p.rolled=[1+Math.floor(this.R()*6),1+Math.floor(this.R()*6)]; p.rollAt=now; return p.rolled; }
  roll(pid,now){ const p=this.players[pid]; if(this.stage!=='throw'||!p||!p.alive||p.spec||p.fin||p.skip>0||p.rolled) return; this.doRoll(p,now);
    this.emit({t:'rolled',pid,a:p.rolled[0],b:p.rolled[1]}); }
  /* ---------- bencana ---------- */
  hazards(now){
    if(!this.hz) return; const el=now-this.roundStart, warn=[];
    for(const k in HZ){ const h=this.hz[k]; if(!h.warned&&el>=h.at-this.ms(HZ_WARN)){ h.warned=true;
      if(k==='rock'){ const [wl,wh]=this.win(), n=3+Math.floor(this.R()*6), set=new Set(); let g=0; while(set.size<n&&g++<200) set.add(wl+Math.floor(this.R()*(wh-wl+1))); h.tiles=[...set]; }
      warn.push({k:'hzwarn',type:k,tiles:h.tiles||null,ms:Math.max(0,h.at-el)}); } }
    if(warn.length){ warn.forEach((w,i)=>{ w.at=i*900; w.d=900; }); this.emit({t:'ev',evs:warn,n:'hzw',sp:this.cfg.speed}); }
    if(this.stage!=='throw') return;
    const evs=[]; let at=0;
    for(const k of ['rock','quake','wind','tsunami']){ const h=this.hz[k]; if(el<h.at) continue;
      const act=this.active(), hits=[];
      if(k==='rock'){ for(const p of act) if(h.tiles.includes(p.pos)){ const from=p.pos; p.pos=Math.max(1,p.pos-3); hits.push({t:p.pid,from,to:p.pos}); } }
      else for(const p of act){ const {c,r}=tileCR(p.pos); let nc=c, nr=r;
        if(k==='quake'){ const s=1+Math.floor(this.R()*2); let dir=this.R()<.5?-1:1; if(c+dir*s<0||c+dir*s>9) dir=-dir; nc=Math.max(0,Math.min(9,c+dir*s)); }
        else if(k==='wind'){ nr=Math.min(9,r+1); }
        else if(k==='tsunami'){ nr=0; }
        let to=crTile(nc,nr); if(to>=100) to=99; if(to!==p.pos){ hits.push({t:p.pid,from:p.pos,to}); p.pos=to; } }
      evs.push({k:'hz',type:k,tiles:h.tiles||null,hits,at,d:k==='tsunami'?2600:k==='rock'?1800:1500}); at+=evs[evs.length-1].d;
      h.at+=this.ms(HZ[k].every); h.warned=false; h.tiles=null; }
    if(evs.length){ this.emit({t:'ev',evs,n:'hz',sp:this.cfg.speed}); this.emit({t:'snap',snap:this.snap(now)}); }
  }
  /* ---------- item dipakai (saat fase lempar) ---------- */
  use(pid,slot,prm,now){
    const p=this.players[pid]; prm=prm||{}; if(this.stage!=='throw'||!p||!p.alive||p.spec||p.fin) return {ok:false,m:'Belum bisa dipakai sekarang.'};
    const type=p.inv[slot]; if(!type) return {ok:false,m:'Slot kosong.'};
    const others=this.active().filter(o=>o.pid!==pid); const evs=[]; let at=0; const push=(e,d)=>{ e.at=at; e.d=d; evs.push(e); };
    const hit=(t,n)=>{ const from=t.pos; t.pos=Math.max(1,t.pos-n); return {t:t.pid,from,to:t.pos}; };
    const shuffle=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(this.R()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
    if(type==='rocket1'||type==='rocket3'){
      let pool=others.filter(o=>o.pos>1); if(!pool.length) pool=others; if(!pool.length) return {ok:false,m:'Tidak ada lawan.'};
      const tg=shuffle(pool).slice(0,type==='rocket1'?1:3); push({k:'rocket',p:pid,type,from:p.pos,hits:tg.map(t=>hit(t,5))},1400);
    } else if(type==='sniper'){
      const pool=others.filter(o=>rowOf(o.pos)===rowOf(p.pos)); if(!pool.length) return {ok:false,m:'Tidak ada lawan sebaris denganmu.'};
      const t=pool[Math.floor(this.R()*pool.length)]; push({k:'sniper',p:pid,from:p.pos,hits:[hit(t,5)]},1300);
    } else if(type==='mine'||type==='cage'){
      if(this.traps.some(t=>t.tile===p.pos)) return {ok:false,m:'Sudah ada jebakan di petak ini.'};
      const tr={id:this.nid++,tile:p.pos,owner:pid,type}; this.traps.push(tr); push({k:'trapset',p:pid,tile:p.pos,type,id:tr.id},700);
    } else if(type==='grab'){
      const t=this.players[prm.target]; if(!t||t.pid===pid||!t.alive||t.spec||t.fin) return {ok:false,m:'Pilih lawan yang valid.'};
      if(prm.mode==='self'){ const from=p.pos; p.pos=t.pos; push({k:'grab',p:pid,t:t.pid,mode:'self',from,to:p.pos},1200); }
      else { const from=t.pos; t.pos=p.pos; push({k:'grab',p:pid,t:t.pid,mode:'other',from,to:t.pos},1200); }
    } else return {ok:false,m:'Item ini terpakai otomatis.'};
    p.inv.splice(slot,1); evs.forEach(e=>e.inv={pid,list:p.inv.slice()});
    this.emit({t:'ev',evs,n:'use',sp:this.cfg.speed}); return {ok:true};
  }
  /* ---------- resolusi satu putaran ---------- */
  resolve(now){
    this.stage='resolve'; const evs=[]; const ctx={end:0,barrier:0};
    const act=this.active().sort((a,b)=>(a.rollAt||1e15)-(b.rollAt||1e15)||a.joined-b.joined);
    let idx=0;
    for(const pl of act){
      if(this.roundOver) break;
      const ch={at:Math.max(idx*130,ctx.barrier)}; idx++;
      const push=(e,d)=>{ e.at=ch.at; e.d=d; evs.push(e); ch.at+=d; ctx.end=Math.max(ctx.end,ch.at); };
      if(pl.skip>0){ pl.skip--; push({k:'skip',p:pl.pid},600); continue; }
      if(!pl.rolled){ push({k:'noroll',p:pl.pid},650); continue; }
      const [a,b]=pl.rolled; pl.rolled=null; pl.rollAt=0;
      push({k:'roll',p:pl.pid,a,b},600);
      const from=pl.pos, sp=stepPath(from,a+b); pl.pos=sp.to; pl.n++;
      push({k:'move',p:pl.pid,from,to:sp.to,path:sp.path},Math.min(1800,Math.max(500,sp.path.length*150)));
      this.settle(pl,0,push,ch,ctx);
    }
    let tail=ctx.end;
    if(!this.roundOver&&now-this.roundStart>=this.ms(this.cfg.capMs)) this.capEnd();
    if(this.roundOver){ const re=this.roundEndEv(); re.at=tail+300; re.d=5200; evs.push(re); tail=re.at+re.d; }
    this.until=now+(tail+500)*this.cfg.speed; this.emit({t:'ev',evs,n:this.phaseN,sp:this.cfg.speed});
    if(this.roundOver) this.finalizeAt=this.until;
  }
  settle(pl,depth,push,ch,ctx){
    if(pl.pos===100) return this.finish(pl,push);
    const l=this.ladM[pl.pos], s=this.snkM[pl.pos];
    if(l){ push({k:'ladder',p:pl.pid,from:pl.pos,to:l},1000); pl.pos=l; }
    else if(s){ push({k:'snake',p:pl.pid,from:pl.pos,to:s},1000); pl.pos=s; }
    const ti=this.traps.findIndex(t=>t.tile===pl.pos&&t.owner!==pl.pid);
    if(ti>=0){ const tr=this.traps.splice(ti,1)[0]; const from=pl.pos;
      if(tr.type==='mine'){ pl.pos=Math.max(1,pl.pos-5); push({k:'trap',p:pl.pid,type:'mine',tile:from,from,to:pl.pos,id:tr.id,owner:tr.owner},1000); if(depth<3&&pl.pos!==from) return this.settle(pl,depth+1,push,ch,ctx); }
      else { pl.skip=1; push({k:'trap',p:pl.pid,type:'cage',tile:from,from,to:from,id:tr.id,owner:tr.owner},1000); }
    }
    const ii=this.items.findIndex(i=>i.tile===pl.pos);
    if(ii>=0){ const it=this.items.splice(ii,1)[0]; if(it.type!=='nuke') this.pend.push(this.lastNow+this.ms(20000));
      const def=ITEMS[it.type];
      if(def.kind==='weapon'){ if(pl.inv.length>=2) pl.inv.shift(); pl.inv.push(it.type); push({k:'pick',p:pl.pid,tile:it.tile,id:it.id,type:it.type,inv:{pid:pl.pid,list:pl.inv.slice()}},700); }
      else {
        push({k:'pick',p:pl.pid,tile:it.tile,id:it.id,type:it.type},600);
        if(def.boost){ const from=pl.pos, to=Math.min(100,pl.pos+def.boost); pl.pos=to; push({k:'boost',p:pl.pid,type:it.type,from,to},1100); if(depth<3) return this.settle(pl,depth+1,push,ch,ctx); }
        else if(it.type==='random'){ const tiles=[], news=[]; for(let i=0;i<14;i++){ const t2=[ 'rocket1','rocket3','sniper','mine','cage','shoes','jet','spring','grab'][0]; const type=this.pickRand(); const n=this.spawn(this.lastNow,type); if(n) news.push(n); }
          push({k:'random',p:pl.pid,items:news.map(n=>({id:n.id,tile:n.tile,type:n.type,ttl:Math.max(0,n.exp-this.lastNow)}))},1100); }
        else if(it.type==='nuke'){ ch.at=Math.max(ch.at,ctx.end); const hits=[]; for(const o of this.active()){ if(o.pid===pl.pid) continue; hits.push({t:o.pid,from:o.pos,to:1}); o.pos=1; }
          push({k:'nuke',p:pl.pid,hits},2500); ctx.barrier=ch.at; }
      }
      this.emit({t:'items',items:this.itemList(this.lastNow)});
    }
    if(pl.pos===100) this.finish(pl,push);
  }
  pickRand(){ const ks=WT.filter(k=>k!=='random'); let s=0; for(const k of ks) s+=ITEMS[k].w; let r=this.R()*s; for(const k of ks){ r-=ITEMS[k].w; if(r<=0) return k; } return 'spring'; }
  finish(pl,push){
    if(pl.fin) return; pl.fin=true; this.finCount++; pl.rank=this.finCount; this.finishers.push(pl.pid);
    push({k:'finish',p:pl.pid,rank:pl.rank},1300);
    const need=this.cur.quota; if(this.finCount>=need||this.active().length===0) this.roundOver=true;
  }
  capEnd(){ const need=this.cur.quota; const rest=this.alive().filter(p=>!p.fin).sort((a,b)=>b.pos-a.pos||a.joined-b.joined);
    for(const p of rest){ if(this.finCount>=need) break; p.fin=true; this.finCount++; p.rank=this.finCount; this.finishers.push(p.pid); p.capped=true; }
    this.roundOver=true; }
  roundEndEv(){
    const need=this.cur.quota; const q=this.finishers.slice(0,need); this.qual=q;
    const out=this.alive().filter(p=>!q.includes(p.pid)).map(p=>p.pid);
    return {k:'roundend',round:this.round,final:!!this.cur.final,qual:q,out};
  }
  finalizeRound(now){
    const q=this.qual; for(const p of this.alive()){ if(!q.includes(p.pid)) p.alive=false; }
    if(this.cur.final){ this.stage='over';
      const rest=this.list().filter(p=>!q.includes(p.pid)&&!p.spec).sort((a,b)=>b.pos-a.pos);
      this.podium=[...q,...rest.map(p=>p.pid)]; this.emit({t:'over',podium:this.podium,winners:q.slice(),snap:this.snap(now)}); }
    else this.beginRound(now);
  }
  endRoundNow(now){ if(!['throw'].includes(this.stage)) return; this.capEnd(); const evs=[]; const re=this.roundEndEv(); re.at=0; re.d=5200; evs.push(re); this.stage='resolve'; this.until=now+5700*this.cfg.speed; this.finalizeAt=this.until; this.emit({t:'ev',evs,n:this.phaseN,sp:this.cfg.speed}); }
  /* ---------- jeda ---------- */
  pause(now){ if(this.paused||this.stage==='lobby'||this.stage==='over') return; this.paused=true; this.pauseAt=now; this.emit({t:'pause',on:true}); }
  resume(now){ if(!this.paused) return; const d=now-this.pauseAt; this.paused=false;
    for(const k of ['deadline','until','readyUntil','roundStart','minEnd']) if(this[k]) this[k]+=d; this.items.forEach(i=>i.exp+=d); this.pend=this.pend.map(x=>x+d); for(const p of this.list()) p.seen+=d;
    this.emit({t:'pause',on:false}); if(this.stage==='throw') this.emit({t:'phase',n:this.phaseN,ms:this.deadline-now,total:this.ms(this.cfg.throwMs)}); }
  /* ---------- loop ---------- */
  tick(now){
    this.lastNow=now; if(this.paused) return;
    for(const p of this.list()){ if(p.conn&&now-p.seen>this.ms(15000)){ p.conn=false; } }
    if(this.stage==='ready'){ if(now>=this.readyUntil) this.startThrow(now); }
    else if(this.stage==='throw'){ this.upkeep(now); if(now>=this.deadline||(this.allRolled(now)&&now>=this.minEnd)) this.resolve(now); }
    else if(this.stage==='resolve'){ this.upkeep(now); if(now>=this.until){ if(this.roundOver) this.finalizeRound(now); else this.startThrow(now); } }
  }
  snap(now){
    const pc=this.cur||{};
    return {stage:this.stage,round:this.round,rounds:this.plan.length||0,quota:pc.quota||0,final:!!pc.final,rn:pc.n||0,code:this.cfg.code,speed:this.cfg.speed,needTix:!!this.cfg.needTix,solo:!!this.cfg.solo,mode:this.cfg.mode,type:this.cfg.type,winners:this.cfg.winners,
      board:this.board,items:this.itemList(now),traps:this.traps.map(t=>({id:t.id,tile:t.tile,owner:t.owner,type:t.type})),
      players:this.list().map(p=>({pid:p.pid,name:p.name,av:p.av,col:p.col,pos:p.pos,alive:p.alive,spec:p.spec,fin:p.fin,rank:p.rank,skip:p.skip,inv:p.inv,conn:p.conn,acc:p.acc,tix:p.tix,rolled:!!p.rolled})),
      ms:this.deadline?Math.max(0,this.deadline-now):0,paused:this.paused,hz:this.hz?Object.keys(HZ).map(k=>({k,in:Math.max(0,this.hz[k].at-(now-(this.roundStart||now)))})):[],nukeIn:Math.max(0,(this.nextNuke||0)-(now-(this.roundStart||now))),elapsed:Math.max(0,now-(this.roundStart||now)),plan:this.plan,podium:this.podium};
  }
}
g.UT=g.UT||{}; Object.assign(g.UT,{HZ,crTile,ITEMS,PAL,Room,genBoard,plan,stepPath,rowOf,tileCR,mulberry});
if(typeof module!=='undefined') module.exports=g.UT;
})(typeof window!=='undefined'?window:globalThis);
