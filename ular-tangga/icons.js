/* Ikon item bergaya pixel art 16x16 (digambar sendiri, tanpa lisensi pihak ketiga) */
'use strict';
const ICO={};
(function(){
  const K='#1a1020', PAL={k:K,w:'#f4f6fb',g:'#aab4c4',G:'#5c6676',r:'#e8432f',R:'#9c2418',o:'#ff9a2e',y:'#ffd84a',b:'#3b8be8',B:'#1f4f99',c:'#5fe0e0',l:'#7fe07a',L:'#3a9a4a',p:'#ff7ac8',P:'#8a5ad8',n:'#8a5a2b',N:'#5a3a1a'};
  const mkc=()=>{ const c=document.createElement('canvas'); c.width=c.height=16; return c; };
  function outline(c){ const x=c.getContext('2d'), d=x.getImageData(0,0,16,16), o=new Uint8ClampedArray(d.data); const A=(i,j)=>(i<0||j<0||i>15||j>15)?0:d.data[(j*16+i)*4+3];
    for(let j=0;j<16;j++) for(let i=0;i<16;i++) if(!A(i,j)&&(A(i-1,j)||A(i+1,j)||A(i,j-1)||A(i,j+1))){ const q=(j*16+i)*4; o[q]=26;o[q+1]=16;o[q+2]=32;o[q+3]=255; } x.putImageData(new ImageData(o,16,16),0,0); }
  function rows(c,r,ox,oy){ const x=c.getContext('2d'); r.forEach((s,j)=>{ for(let i=0;i<s.length;i++){ const ch=s[i]; if(ch!=='.'&&PAL[ch]){ x.fillStyle=PAL[ch]; x.fillRect((ox||0)+i,(oy||0)+j,1,1); } } }); }
  const px=(c,i,j,col)=>{ const x=c.getContext('2d'); x.fillStyle=PAL[col]||col; x.fillRect(i,j,1,1); };
  const rect=(c,i,j,w,h,col)=>{ const x=c.getContext('2d'); x.fillStyle=PAL[col]||col; x.fillRect(i,j,w,h); };
  const rk=['.rr.','rwwr','rwwr','rbbr','gggg','.oy.','..y.'];
  ICO.rocket1=(()=>{ const c=mkc(); rows(c,['.......rr.......','......rwwr......','.....rwwwwr.....','.....rwbbwr.....','.....rwbbwr.....','.....rwwwwr.....','.....rwwwwr.....','....grrrrrrg....','...ggrr..rrgg...','...gg.gooog.gg..','......gooog.....','.......oyo......','.......yy.......'],0,1); outline(c); return c; })();
  ICO.rocket3=(()=>{ const c=mkc(); const s=['.rr.','rwwr','rwwr','rbbr','gggg','.oy.','..y.']; rows(c,s,6,1); rows(c,s,1,5); rows(c,s,11,5); outline(c); return c; })();
  ICO.sniper=(()=>{ const c=mkc(); for(let j=0;j<16;j++) for(let i=0;i<16;i++){ const d=Math.hypot(i-7.5,j-7.5); if(d>4.6&&d<6.4) px(c,i,j,'r'); }
    for(let t=0;t<16;t++){ if(t<4||t>11){ px(c,7,t,'r'); px(c,8,t,'r'); px(c,t,7,'r'); px(c,t,8,'r'); } } rect(c,7,7,2,2,'y'); outline(c); return c; })();
  ICO.mine=(()=>{ const c=mkc(); for(let j=0;j<16;j++) for(let i=0;i<16;i++){ const d=Math.hypot(i-7.5,j-8.5); if(d<5) px(c,i,j,d<3?'G':'k'); }
    [[7,2],[8,2],[7,14],[8,14],[2,8],[2,9],[13,8],[13,9],[3,4],[12,4],[3,13],[12,13]].forEach(a=>px(c,a[0],a[1],'g')); rect(c,7,6,2,2,'r'); px(c,5,7,'w'); px(c,6,6,'w'); rect(c,8,1,1,2,'n'); px(c,9,0,'y'); px(c,10,0,'o'); outline(c); return c; })();
  ICO.cage=(()=>{ const c=mkc(); rect(c,2,2,12,2,'P'); rect(c,2,12,12,2,'P'); for(const x of [3,6,9,12]) rect(c,x,4,2,8,'g'); for(const x of [4,7,10,13]) rect(c,x,4,1,8,'G'); rect(c,2,2,12,1,'g'); outline(c); return c; })();
  ICO.grab=(()=>{ const c=mkc(); for(let j=0;j<16;j++) for(let i=0;i<16;i++){ const d=Math.hypot(i-7.5,j-8.5); if(j>=8&&d>2.6&&d<6.6) px(c,i,j,'r'); }
    rect(c,1,3,4,6,'r'); rect(c,11,3,4,6,'r'); rect(c,1,3,4,3,'g'); rect(c,11,3,4,3,'g'); rect(c,1,6,4,1,'w'); rect(c,11,6,4,1,'w'); outline(c); return c; })();
  ICO.shoes=(()=>{ const c=mkc(); rows(c,['....wwww........','....wwwww.......','....wwwww.......','....wwwwwww.....','....wrwwwwwww...','...wwrrwwwwwww..','..wwwwwrrwwwwww.','.wwwwwwwwrrwwww.','.wwwwwwwwwwwwww.','.gggggggggggggg.','.GGGGGGGGGGGGGG.'],0,3); rect(c,0,6,2,1,'y'); rect(c,0,9,3,1,'y'); outline(c); return c; })();
  ICO.jet=(()=>{ const c=mkc(); rect(c,2,2,5,9,'g'); rect(c,9,2,5,9,'g'); rect(c,2,2,2,9,'w'); rect(c,9,2,2,9,'w'); rect(c,5,2,2,9,'G'); rect(c,12,2,2,9,'G'); rect(c,2,2,5,2,'r'); rect(c,9,2,5,2,'r'); rect(c,7,5,2,2,'n');
    rect(c,3,11,3,2,'o'); rect(c,10,11,3,2,'o'); rect(c,4,13,1,2,'y'); rect(c,11,13,1,2,'y'); outline(c); return c; })();
  ICO.spring=(()=>{ const c=mkc(); rect(c,3,1,10,2,'g'); rect(c,3,13,10,2,'g'); for(let i=0;i<4;i++){ const y=3+i*3; rect(c,3,y,10,2,'c'); rect(c,3,y+1,10,1,'B'); rect(c,i%2?3:11,y,2,2,'c'); } outline(c); return c; })();
  ICO.random=(()=>{ const c=mkc(); rect(c,2,6,12,8,'p'); rect(c,1,4,14,3,'P'); rect(c,7,4,2,10,'y'); rect(c,1,5,14,1,'p'); rect(c,5,1,3,3,'y'); rect(c,8,1,3,3,'y'); rect(c,7,3,2,1,'o'); rect(c,2,12,12,2,'P'); outline(c); return c; })();
  ICO.nuke=(()=>{ const c=mkc(); for(let j=0;j<16;j++) for(let i=0;i<16;i++){ const dx=i-7.5, dy=j-7.5, d=Math.hypot(dx,dy); if(d<7){ let col='y'; let a=Math.atan2(dy,dx)*180/Math.PI; for(const s of [-90,30,150]){ const df=Math.abs(((a-s+540)%360)-180); if(df<30&&d>2.4&&d<6.4) col='k'; } if(d<1.9) col='k'; px(c,i,j,col); } } outline(c); return c; })();
  window.icoURL=t=>ICO[t].toDataURL();
})();
