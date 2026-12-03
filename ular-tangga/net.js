/* Ular Tangga Arena: identitas, avatar, transport (Supabase Realtime Broadcast / BroadcastChannel), host */
'use strict';
const SB_URL='https://ppxcfvfdqffbfjqakcqe.supabase.co', SB_KEY='sb_publishable_BMOmhMYnjnugjsG4OxouAA_WpjTfrLP';
const QS=new URLSearchParams(location.search);
const LOCAL=QS.has('local'), FAST=QS.has('fast'), BOT=QS.has('bot');
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const lsg=(k,d)=>{ try{ const v=localStorage.getItem(k); return v===null?d:v; }catch(e){ return d; } };
const lss=(k,v)=>{ try{ localStorage.setItem(k,v); }catch(e){} };
const ID={pid:lsg('ut-pid',''),name:lsg('ut-name',''),av:null,acc:false};
if(!ID.pid){ ID.pid='p'+Math.random().toString(36).slice(2,10); lss('ut-pid',ID.pid); }
if(QS.get('pid')) ID.pid=QS.get('pid');   // untuk pengujian beberapa tab
function codeGen(){ const A='ABCDEFGHJKMNPQRSTUVWXYZ'; let s=''; for(let i=0;i<4;i++) s+=A[Math.floor(Math.random()*A.length)]; return s; }
/* ---------- avatar ---------- */
function randAv(){
  const g=Math.random()<.5?'L':'P', o=avDefault(g), S=a=>a.filter(x=>typeof x==='string');
  o.skin=rnd(AVC.skin); o.hairc=rnd(S(AVC.hairc)); o.hijabc=rnd(AVC.hijab); o.topc=rnd(AVC.kain); o.bottomc=rnd(AVC.kain); o.shoesc=rnd(AVC.kain);
  const ids=k=>AVO[k].map(z=>z.id);
  o.hair=g==='P'?rnd(['panjang','hijab','hijab',...ids('hair').filter(x=>/panjang|kuncir|bob|poni/.test(x))]):rnd(ids('hair').filter(x=>x!=='hijab'&&x!=='panjang'));
  o.top=rnd(ids('top')); o.bottom=g==='P'?rnd(ids('bottom')):rnd(ids('bottom').filter(x=>x!=='rok')); o.shoes=rnd(ids('shoes'));
  o.hacc=Math.random()<.3?rnd(ids('hacc')):'none'; o.facial='none'; o.weapon='none'; o.back='none'; o.aura='none'; o.faura='none';
  return avNorm(o)||avDefault(g);
}
async function detectAuth(){
  try{
    const raw=localStorage.getItem('efl-portal-auth'); if(!raw) return null; const j=JSON.parse(raw);
    const s=j.currentSession||j, tok=s.access_token, uid=s.user&&s.user.id; if(!tok||!uid) return null;
    if(s.expires_at&&s.expires_at*1000<Date.now()) return null;
    const r=await fetch(SB_URL+'/rest/v1/profiles?id=eq.'+uid+'&select=*',{headers:{apikey:SB_KEY,Authorization:'Bearer '+tok}});
    if(!r.ok) return null; const rows=await r.json(); const p=rows&&rows[0]; if(!p) return null;
    let av=p.avatar; if(typeof av==='string'){ try{ av=JSON.parse(av); }catch(e){ av=null; } }
    return {uid,name:p.display_name||p.username||'',av:av&&typeof av==='object'?avNorm(av):null};
  }catch(e){ return null; }
}
/* ---------- tiket juara ---------- */
function fnv(s){ let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h.toString(16).toUpperCase().padStart(8,'0').slice(0,5); }
const tixMake=(code,name)=>code+'-'+String(name).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)+'-'+fnv(code+'|'+String(name).toLowerCase()+'|efl-ut-final');
function tixOk(t){ if(!t) return false; const m=/^([A-Z]{4})-([A-Z0-9]{0,8})-([0-9A-F]{5})$/.exec(String(t).trim().toUpperCase()); if(!m) return false; return true; }
function tixCheck(t,name){ if(!tixOk(t)) return false; const p=t.trim().toUpperCase().split('-'); return p[1]===String(name).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)&&fnv(p[0]+'|'+String(name).toLowerCase()+'|efl-ut-final')===p[2]; }
/* ---------- transport ---------- */
class Net{
  constructor(code){ this.code=code; this.h=()=>{}; this.st=()=>{}; this.ok=false; }
  open(){
    const topic='ular-'+this.code;
    if(LOCAL||!window.supabase){ this.bc=new BroadcastChannel(topic); this.bc.onmessage=e=>this.h(e.data); this.ok=true; setTimeout(()=>this.st('ok'),0); return; }
    try{
      this.sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:40}}});
      this.ch=this.sb.channel(topic,{config:{broadcast:{self:false,ack:false}}});
      this.ch.on('broadcast',{event:'m'},({payload})=>this.h(payload));
      this.ch.subscribe(s=>{ if(s==='SUBSCRIBED'){ this.ok=true; this.st('ok'); } else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT'){ this.ok=false; this.st('err'); } else if(s==='CLOSED'){ this.ok=false; this.st('closed'); } });
    }catch(e){ this.st('err'); }
  }
  send(o){ if(this.bc) this.bc.postMessage(o); else if(this.ch&&this.ok) this.ch.send({type:'broadcast',event:'m',payload:o}); }
  close(){ try{ if(this.bc) this.bc.close(); if(this.ch) this.sb.removeChannel(this.ch); }catch(e){} }
}
/* transport kosong untuk mode solo (tanpa jaringan) */
class NullNet{ constructor(code){ this.code=code; this.h=()=>{}; this.st=()=>{}; this.ok=true; } open(){ setTimeout(()=>this.st('ok'),0); } send(){} close(){} }
const BOT_NAMES=['Bima','Sari','Joko','Dewi','Raka','Nina','Tono','Lala','Dodi','Maya'];
/* ---------- host ---------- */
class Host{
  constructor(cfg,net,local){
    this.cfg=cfg; this.net=net; this.local=local;
    this.room=new UT.Room(cfg,m=>this.out(m)); this.last=0; this.tmr=null;
  }
  out(m){ this.net.send(m); this.local(m); }
  hello(m){
    const r=this.room, now=Date.now();
    if(r.cfg.type==='final'&&r.cfg.needTix&&!r.players[m.pid]&&!tixCheck(m.tix,m.name)){ this.out({t:'deny',pid:m.pid,why:'Room Grand Final ini butuh tiket juara yang sah atas namamu.'}); return; }
    const taken=Object.values(r.players).some(p=>p.pid!==m.pid&&p.name.toLowerCase()===String(m.name||'').toLowerCase());
    const p=r.hello({pid:m.pid,name:taken?String(m.name).slice(0,11)+Math.floor(Math.random()*90+10):m.name,av:m.av,acc:m.acc,tix:m.tix},now);
    this.out({t:'snap',snap:r.snap(now)}); return p;
  }
  onNet(m){
    if(!m||!m.t) return; const r=this.room, now=Date.now();
    switch(m.t){
      case 'hello': this.hello(m); break;
      case 'hb': r.touch(m.pid,now); break;
      case 'roll': r.touch(m.pid,now); r.roll(m.pid,now); break;
      case 'use': { r.touch(m.pid,now); const x=r.use(m.pid,m.slot,m.prm,now); if(!x.ok) this.out({t:'ures',pid:m.pid,ok:false,m:x.m}); break; }
      case 'leave': r.leave(m.pid); this.out({t:'snap',snap:r.snap(now)}); break;
    }
  }
  addBots(k){
    const r=this.room, now=Date.now(), names=BOT_NAMES.slice().sort(()=>Math.random()-.5);
    for(let i=0;i<k;i++){ const pid='bot'+(i+1), p=r.hello({pid,name:'Bot '+names[i%names.length],av:randAv(),acc:false},now); p.bot=true; }
  }
  botTick(now){
    const r=this.room; if(!this.cfg.solo) return;
    for(const p of r.list()){ if(!p.bot) continue; r.touch(p.pid,now);
      if(r.paused||r.stage!=='throw') continue;
      if(p._ph!==r.phaseN){ p._ph=r.phaseN; p._at=now+r.ms(700+Math.random()*3000); p._u=0; }
      if(!p.alive||p.spec||p.fin||p.skip>0||p.rolled||now<p._at) continue;
      if(!p._u&&p.inv.length&&Math.random()<.65){ p._u=1; this.botUse(p,now); }
      r.roll(p.pid,now); }
  }
  botUse(p,now){
    const r=this.room, others=r.active().filter(o=>o.pid!==p.pid); if(!others.length) return;
    for(let slot=0;slot<p.inv.length;slot++){ const t=p.inv[slot]; let prm={};
      if(t==='grab'){ const lead=others.slice().sort((a,b)=>b.pos-a.pos)[0]; if(lead.pos<p.pos+8) continue; prm={target:lead.pid,mode:'self'}; }
      const x=r.use(p.pid,slot,prm,now); if(x&&x.ok) return; }
  }
  start(){ this.tmr=setInterval(()=>this.tick(),100); this.tick(); }
  tick(){
    const r=this.room, now=Date.now(); this.botTick(now); r.tick(now);
    if(now-this.last>2500){ this.last=now; this.out({t:'snap',snap:r.snap(now),hb:1}); this.save(); }
  }
  save(){ try{ const o=JSON.parse(JSON.stringify(this.room,(k,v)=>k==='emit'||k==='R'?undefined:v)); lss('ut-host',JSON.stringify({code:this.cfg.code,t:Date.now(),room:o,cfg:this.cfg})); }catch(e){} }
  stop(){ clearInterval(this.tmr); this.net.close(); }
  static resume(saved,net,local){ const h=new Host(saved.cfg,net,local); Object.assign(h.room,saved.room); h.room.emit=m=>h.out(m); h.room.R=Math.random; const now=Date.now(), d=now-saved.t;
    for(const k of ['deadline','until','readyUntil','roundStart','minEnd','pauseAt']) if(h.room[k]) h.room[k]+=d; h.room.items.forEach(i=>i.exp+=d); h.room.pend=(h.room.pend||[]).map(x=>x+d); for(const p of h.room.list()){ p.seen=now; p.conn=false; }
    if(h.room.stage!=='lobby'&&h.room.stage!=='over') h.room.paused=true, h.room.pauseAt=now; return h; }
}
/* ---------- audio ---------- */
const AU={ctx:null,on:lsg('ut-snd','1')!=='0'};
function auInit(){ if(AU.ctx||!AU.on) return; try{ AU.ctx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
function tone(f,d,type,vol,slide,when){ if(!AU.on||!AU.ctx) return; const c=AU.ctx, t=c.currentTime+(when||0), o=c.createOscillator(), g=c.createGain(); o.type=type||'sine'; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+d);
  g.gain.setValueAtTime(vol||.12,t); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+d+.02); }
function noise(d,vol,hp){ if(!AU.on||!AU.ctx) return; const c=AU.ctx, n=Math.floor(c.sampleRate*d), b=c.createBuffer(1,n,c.sampleRate), a=b.getChannelData(0); for(let i=0;i<n;i++) a[i]=(Math.random()*2-1)*(1-i/n); const s=c.createBufferSource(), g=c.createGain(), f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=hp||1800; s.buffer=b; g.gain.value=vol||.25; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); }
const SFX={
  roll(){ for(let i=0;i<5;i++) tone(300+Math.random()*300,.05,'square',.05,1,i*.045); },
  step(){ tone(520,.06,'triangle',.07,1.2); },
  ladder(){ [440,550,660,880].forEach((f,i)=>tone(f,.12,'triangle',.1,1,i*.07)); },
  snake(){ [520,420,330,220].forEach((f,i)=>tone(f,.14,'sawtooth',.08,.9,i*.08)); },
  pick(){ tone(660,.1,'square',.08); tone(990,.14,'square',.08,1,.09); },
  boost(){ tone(300,.5,'sawtooth',.08,4); },
  rocket(){ noise(.5,.18,900); tone(200,.5,'sawtooth',.06,3); },
  boom(){ noise(.7,.4,1400); tone(90,.5,'sine',.3,.4); },
  nuke(){ noise(1.8,.5,700); tone(60,1.6,'sine',.4,.3); tone(900,1.2,'sawtooth',.05,.2); },
  trap(){ tone(180,.25,'square',.12,.5); },
  zap(){ tone(1400,.12,'sawtooth',.08,.3); },
  win(){ [523,659,784,1047,1319].forEach((f,i)=>tone(f,.25,'triangle',.12,1,i*.12)); },
  tick(){ tone(880,.05,'square',.05); },
  out(){ [400,300,200].forEach((f,i)=>tone(f,.2,'sawtooth',.09,1,i*.12)); },
  siren(){ [880,660,880,660].forEach((f,i)=>tone(f,.18,'square',.06,1,i*.2)); },
  quake(){ noise(1.4,.35,200); tone(45,1.3,'sine',.35,.6); },
  wind(){ noise(1.6,.18,2500); },
  tsunami(){ noise(2.2,.35,500); tone(70,2,'sine',.25,.5); },
  go(){ tone(660,.12,'square',.08); tone(880,.2,'square',.08,1,.12); }
};
