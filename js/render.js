'use strict';
/* ================= sound ================= */
let actx=null,noiseBuf=null;const lastSfx={};
function audioInit(){
  if(actx||!S.sound)return;
  try{
    actx=new(window.AudioContext||window.webkitAudioContext)();
    const n=Math.floor(actx.sampleRate*.5);noiseBuf=actx.createBuffer(1,n,actx.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  }catch(e){actx=null;}
}
function tone(f,dur,type,vol,slide,delay){
  const n=actx.currentTime+(delay||0),o=actx.createOscillator(),ga=actx.createGain();
  o.type=type;o.frequency.setValueAtTime(f,n);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,n+dur);
  ga.gain.setValueAtTime(.0001,n);ga.gain.exponentialRampToValueAtTime(vol,n+.012);ga.gain.exponentialRampToValueAtTime(.0001,n+dur);
  o.connect(ga);ga.connect(actx.destination);o.start(n);o.stop(n+dur+.03);
}
function noise(dur,vol,freq,q){
  const n=actx.currentTime,s=actx.createBufferSource(),f=actx.createBiquadFilter(),ga=actx.createGain();
  s.buffer=noiseBuf;f.type='bandpass';f.frequency.value=freq;f.Q.value=q||1;
  ga.gain.setValueAtTime(vol,n);ga.gain.exponentialRampToValueAtTime(.0001,n+dur);
  s.connect(f);f.connect(ga);ga.connect(actx.destination);s.start(n);s.stop(n+dur+.02);
}
const SFX={
  info:()=>tone(520,.2,'triangle',.07),
  move:()=>{tone(440,.14,'triangle',.08);tone(660,.2,'triangle',.08,0,.12);},
  act:()=>{tone(700,.1,'square',.045);tone(940,.18,'square',.045,0,.1);},
  danger:()=>{tone(300,.2,'sawtooth',.06);tone(300,.2,'sawtooth',.06,0,.24);},
  tick:()=>tone(440,.07,'square',.04),
  pull:()=>{tone(220,.5,'sawtooth',.07,.5);noise(.5,.12,200,.7);},
  cast:()=>tone(360,.25,'sine',.035,1.6),
  bosscast:()=>{tone(110,.5,'sawtooth',.05,1.3);noise(.3,.05,400,.8);},
  hit:()=>noise(.09,.1,1400,.9),
  ouch:()=>{noise(.16,.2,260,.8);tone(150,.18,'sawtooth',.07,.6);},
  kick:()=>{noise(.06,.2,2600,2);tone(900,.08,'square',.05,.7);},
  heal:()=>{tone(880,.22,'sine',.04);tone(1320,.26,'sine',.03,0,.07);},
  guard:()=>{noise(.12,.12,700,3);tone(240,.15,'triangle',.06);},
  proc:()=>{tone(990,.1,'sine',.06);tone(1480,.2,'sine',.05,0,.08);},
  deny:()=>tone(150,.08,'square',.035),
  death:()=>{tone(220,.7,'sawtooth',.08,.35);noise(.5,.1,180,.6);},
  bossdie:()=>{tone(92,1.5,'sawtooth',.07,.45);noise(1.4,.08,240,.7);tone(46,1.5,'sine',.09,.7);},
  bossfall:()=>{noise(.8,.17,130,.5);tone(58,.7,'sine',.13,.5);},
  win:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,.35,'triangle',.07,0,i*.12));},
};
function sfx(name){
  if(!S.sound||!actx||!SFX[name])return;
  const now=performance.now();if(now-(lastSfx[name]||0)<70)return;lastSfx[name]=now;
  try{SFX[name]();}catch(e){}
}

/* ================= particles ================= */
function burst(x,y,n,col,spd,life,size){
  if(!g||g.parts.length>500)return;
  for(let i=0;i<n;i++){
    const a=rand(0,TAU),v=rand(.3,1)*spd;
    g.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:g.t,life:life*rand(.6,1),col,size:size*rand(.6,1.2)});
  }
}

/* ================= arena floor (drawn once per fight) ================= */
let floorCv=null;const FLOOR_PAD=64;
function seeded(str){let h=1779033703;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
  return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;};}
function buildFloor(enc){
  const R=ARENA_R,size=(R+FLOOR_PAD)*2,rnd=seeded(enc.id||enc.name),tint=enc.tint||[112,128,112];
  floorCv=document.createElement('canvas');floorCv.width=floorCv.height=size;
  const c=floorCv.getContext('2d');c.translate(size/2,size/2);
  const mix=(k,a)=>`rgba(${Math.round(18+tint[0]*k)},${Math.round(22+tint[1]*k)},${Math.round(22+tint[2]*k)},${a??1})`;
  // wall
  let gr=c.createRadialGradient(0,0,R,0,0,R+FLOOR_PAD);gr.addColorStop(0,'#1c2221');gr.addColorStop(.35,'#2b3331');gr.addColorStop(1,'#080c0c');
  c.beginPath();c.arc(0,0,R+FLOOR_PAD,0,TAU);c.fillStyle=gr;c.fill();
  // base
  gr=c.createRadialGradient(0,0,40,0,0,R);gr.addColorStop(0,mix(.34));gr.addColorStop(.6,mix(.2));gr.addColorStop(1,mix(.08));
  c.beginPath();c.arc(0,0,R,0,TAU);c.fillStyle=gr;c.fill();
  // flagstones in rings
  const rings=[0,58,124,190,256,322,388,R];
  for(let i=0;i<rings.length-1;i++){
    const r0=rings[i],r1=rings[i+1],n=i===0?1:Math.round(TAU*((r0+r1)/2)/78),a0=rnd()*TAU;
    for(let k=0;k<n;k++){
      const a=a0+k*TAU/n,b=a+TAU/n,sh=rnd();
      c.beginPath();c.arc(0,0,r1,a,b);c.arc(0,0,r0,b,a,true);c.closePath();
      c.fillStyle=sh<.5?`rgba(0,0,0,${(.5-sh)*.3})`:`rgba(255,255,255,${(sh-.5)*.1})`;c.fill();
      c.lineWidth=2;c.strokeStyle='rgba(0,0,0,.38)';c.stroke();
      c.lineWidth=1;c.strokeStyle='rgba(255,255,255,.035)';c.stroke();
    }
  }
  // cracks
  for(let i=0;i<18;i++){
    let a=rnd()*TAU,r=rnd()*R*.9,x=Math.cos(a)*r,y=Math.sin(a)*r,d=rnd()*TAU;
    c.beginPath();c.moveTo(x,y);
    for(let k=0;k<6;k++){d+=(rnd()-.5)*1.4;x+=Math.cos(d)*(10+rnd()*22);y+=Math.sin(d)*(10+rnd()*22);if(Math.hypot(x,y)>R-6)break;c.lineTo(x,y);}
    c.lineWidth=1.2;c.strokeStyle='rgba(0,0,0,.45)';c.stroke();
  }
  // inlaid rune circle and centre sigil
  c.lineWidth=3;c.strokeStyle=mix(.75,.28);c.setLineDash([26,14]);c.beginPath();c.arc(0,0,235,0,TAU);c.stroke();c.setLineDash([]);
  c.lineWidth=1.5;c.strokeStyle=mix(.75,.2);c.beginPath();c.arc(0,0,246,0,TAU);c.stroke();
  c.beginPath();for(let k=0;k<=8;k++){const q=P(52,k*135-90);k?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);}c.strokeStyle=mix(.8,.3);c.lineWidth=2;c.stroke();
  for(let k=0;k<12;k++){const q=P(235,k*30),a=(k*30+90)*Math.PI/180;c.save();c.translate(q.x,q.y);c.rotate(a);c.fillStyle=mix(.8,.3);c.fillRect(-5,-11,10,22);c.restore();}
  // edge shading and braziers
  gr=c.createRadialGradient(0,0,R*.55,0,0,R);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.5)');
  c.beginPath();c.arc(0,0,R,0,TAU);c.fillStyle=gr;c.fill();
  c.lineWidth=5;c.strokeStyle='rgba(0,0,0,.7)';c.beginPath();c.arc(0,0,R+1,0,TAU);c.stroke();
  c.lineWidth=2;c.strokeStyle='rgba(236,231,214,.22)';c.beginPath();c.arc(0,0,R+5,0,TAU);c.stroke();
  for(let k=0;k<12;k++){
    const q=P(R+26,k*30+15);
    gr=c.createRadialGradient(q.x,q.y,2,q.x,q.y,70);gr.addColorStop(0,`rgba(${tint[0]+60},${tint[1]+50},${tint[2]+30},.5)`);gr.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=gr;c.beginPath();c.arc(q.x,q.y,70,0,TAU);c.fill();
    c.beginPath();c.arc(q.x,q.y,9,0,TAU);c.fillStyle='#0c0f0f';c.fill();c.lineWidth=2;c.strokeStyle=`rgba(${tint[0]+70},${tint[1]+60},${tint[2]+40},.9)`;c.stroke();
  }
}

/* ================= spell effects =================
   Every ability has its own look. Effects are additive light, drawn over the units. */
function glow(c,x,y,r,col,a){
  if(r<=0||a<=0)return;
  const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,rgba(col,a));gr.addColorStop(1,rgba(col,0));
  c.fillStyle=gr;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
const WHITE=[255,255,255],BLEED=[224,74,74],SHADE=[176,124,255],LEAF=[150,225,120];
const SPELL={
  bolt:{k:'orb',col:COL.ranged,sz:7,spd:640},
  ignite:{k:'orb',col:COL.fire,sz:5.5,spd:720,ember:1},
  lance:{k:'ray',col:[214,190,255],w:9,big:1},
  quick:{k:'arrow',col:COL.chalk,spd:1000},
  barbed:{k:'arrow',col:BLEED,spd:1000},
  aimed:{k:'arrow',col:COL.call,spd:1400,big:1},
  volley:{k:'arrow',col:COL.chalk,spd:950,n:3},
  slash:{k:'arc',col:COL.chalk,span:1.5,w:5},
  twin:{k:'arc',col:COL.chalk,span:1.6,w:5,n:2},
  coup:{k:'stab',col:COL.call,big:1},
  hew:{k:'arc',col:COL.chalk,span:2.3,w:7},
  crush:{k:'smash',col:COL.melee},
  rampage:{k:'arc',col:COL.danger,span:2.6,w:9,n:3,big:1},
  hammer:{k:'smash',col:COL.tank,small:1},
  slam:{k:'smash',col:COL.chalk},
  rend:{k:'arc',col:SHADE,span:1.9,w:6},
  reap:{k:'arc',col:SHADE,span:2.8,w:8,big:1},
  siphon:{k:'drain',col:LEAF},
  kickhit:{k:'smash',col:COL.call,small:1},
  kickray:{k:'ray',col:COL.call,w:4},
  mend:{k:'hbeam',col:COL.healer},surge:{k:'hflash',col:COL.healer},bloom:{k:'hflash',col:LEAF,petal:1},rally:{k:'hwave',col:COL.healer},
  ripple:{k:'hbeam',col:[120,210,255]},swell:{k:'hflash',col:[120,210,255]},well:{k:'hflash',col:[120,210,255],petal:1},downpour:{k:'hwave',col:[120,210,255]},
};
const SPELL_DUR={ray:.3,arc:.24,stab:.26,smash:.38,drain:.6,hbeam:.45,hflash:.55,hwave:.75,pop:.24};
function spellFx(ab,src,tg,bot){
  if(!g||!tg||!src)return;
  src.atkAt=g.t;
  const d=SPELL[ab.id];if(!d)return;
  if(g.spells.length>160)g.spells.splice(0,60);
  const t=g.t,n=bot?1:d.n||1,ang=Math.atan2(tg.y-src.y,tg.x-src.x);
  for(let i=0;i<n;i++){
    const o={k:d.k,d,src,tg,t:t+i*(d.k==='arc'?.1:.07),i,n,bot:!!bot,ang,sx:src.x+Math.cos(ang)*16,sy:src.y+Math.sin(ang)*16,seed:Math.random(),flip:Math.random()<.5?1:-1};
    o.dur=d.k==='orb'||d.k==='arrow'?clamp(dist(o.sx,o.sy,tg.x,tg.y)/d.spd,.09,.6):SPELL_DUR[d.k];
    g.spells.push(o);
  }
  if(d.k==='smash'&&!bot&&!d.small)g.shake=Math.min(9,g.shake+3);
}
function contact(o){const r=o.tg.r||9;return{x:o.tg.x-Math.cos(o.ang)*r*.85,y:o.tg.y-Math.sin(o.ang)*r*.85};}
function impact(o,x,y){
  o.hit=1;o.tg.hitAt=g.t;
  g.spells.push({k:'pop',x,y,col:o.d.col,t:g.t,dur:SPELL_DUR.pop,r:(o.bot?11:20)*(o.d.big?1.6:1)});
  if(!o.bot)burst(x,y,o.d.big?9:5,o.d.col,160,.32,2.2);
}
const SPELL_DRAW={
  orb(c,o,k){
    const d=o.d,sz=d.sz*(o.bot?.7:1),ex=o.tg.x,ey=o.tg.y;
    for(let j=5;j>=1;j--){const kk=Math.max(0,k-j*.06);glow(c,o.sx+(ex-o.sx)*kk,o.sy+(ey-o.sy)*kk,sz*(2-j*.25),d.col,.4-j*.06);}
    const x=o.sx+(ex-o.sx)*k,y=o.sy+(ey-o.sy)*k;glow(c,x,y,sz*2.8,d.col,.9);glow(c,x,y,sz*1.1,WHITE,.95);
    if(d.ember&&!o.bot&&Math.random()<.4)burst(x,y,1,d.col,40,.3,2);
  },
  arrow(c,o,k){
    const d=o.d,ex=o.tg.x,ey=o.tg.y,a=Math.atan2(ey-o.sy,ex-o.sx),cs=Math.cos(a),sn=Math.sin(a),off=(o.i-(o.n-1)/2)*11*(1-k);
    const x=o.sx+(ex-o.sx)*k-sn*off,y=o.sy+(ey-o.sy)*k+cs*off,L=(d.big?28:18)*(o.bot?.8:1);
    if(d.big)seg(c,x-cs*80,y-sn*80,x,y,6,rgba(d.col,.3));
    seg(c,x-cs*L,y-sn*L,x,y,d.big?2.8:1.8,rgba(d.col,.95));
    c.beginPath();c.moveTo(x+cs*5,y+sn*5);c.lineTo(x-cs*3-sn*3,y-sn*3+cs*3);c.lineTo(x-cs*3+sn*3,y-sn*3-cs*3);c.closePath();c.fillStyle=rgba(WHITE,.95);c.fill();
    if(d.big)glow(c,x,y,13,d.col,.8);
  },
  ray(c,o,k){
    const d=o.d,f=1-k,q=contact(o);if(!o.hit)impact(o,q.x,q.y);
    const x0=o.src.x+Math.cos(o.ang)*16,y0=o.src.y+Math.sin(o.ang)*16;
    seg(c,x0,y0,q.x,q.y,d.w*2.4*f,rgba(d.col,.35*f));seg(c,x0,y0,q.x,q.y,d.w*f,rgba(d.col,.9*f));seg(c,x0,y0,q.x,q.y,d.w*.35*f,rgba(WHITE,f));
    c.beginPath();c.moveTo(x0,y0);for(let j=1;j<6;j++){const kk=j/6;c.lineTo(x0+(q.x-x0)*kk+rand(-9,9),y0+(q.y-y0)*kk+rand(-9,9));}c.lineTo(q.x,q.y);c.lineWidth=1.4;c.strokeStyle=rgba(WHITE,.7*f);c.stroke();
    glow(c,q.x,q.y,26*f+8,d.col,.8*f);
  },
  arc(c,o,k){
    const d=o.d,q=contact(o);if(!o.hit)impact(o,q.x,q.y);
    const R=(d.span>2?36:27)*(o.bot?.7:1),dir=o.flip*(o.i%2?-1:1),cx=q.x-Math.cos(o.ang)*R*.55,cy=q.y-Math.sin(o.ang)*R*.55;
    const head=o.ang+dir*(-d.span/2+d.span*easeOut(k)),f=1-k,w=d.w*(o.bot?.6:1),tail=d.span*.6;
    for(let j=0;j<6;j++){
      const a0=head-dir*tail*(1-j/6),a1=head-dir*tail*(1-(j+1)/6);
      c.beginPath();c.arc(cx,cy,R,Math.min(a0,a1),Math.max(a0,a1)+.02);c.lineWidth=w*(j+1)/6*(1+f);c.strokeStyle=rgba(d.col,(.25+.12*j)*f);c.stroke();
    }
    glow(c,cx+Math.cos(head)*R,cy+Math.sin(head)*R,w*2.2,WHITE,.8*f);
  },
  stab(c,o,k){
    const d=o.d,q=contact(o),f=1-k,cs=Math.cos(o.ang),sn=Math.sin(o.ang);if(!o.hit)impact(o,q.x,q.y);
    seg(c,o.src.x+cs*14,o.src.y+sn*14,q.x+cs*12,q.y+sn*12,7*f,rgba(d.col,.6*f));seg(c,o.src.x+cs*14,o.src.y+sn*14,q.x+cs*12,q.y+sn*12,2.2*f,rgba(WHITE,f));
    for(let j=0;j<4;j++){const a=o.ang+Math.PI/4+j*Math.PI/2,L=34*easeOut(k);seg(c,q.x,q.y,q.x+Math.cos(a)*L,q.y+Math.sin(a)*L,3.2*f,rgba(d.col,.9*f));}
    glow(c,q.x,q.y,26*f+6,d.col,.8*f);
  },
  smash(c,o,k){
    const d=o.d,q=contact(o),f=1-k;if(!o.hit)impact(o,q.x,q.y);
    const R=(d.small?30:50)*(o.bot?.6:1)*easeOut(k);
    c.beginPath();c.arc(q.x,q.y,R,0,TAU);c.lineWidth=5*f+1;c.strokeStyle=rgba(d.col,.8*f);c.stroke();
    for(let j=0;j<7;j++){const a=o.seed*TAU+j*TAU/7;seg(c,q.x+Math.cos(a)*R*.3,q.y+Math.sin(a)*R*.3,q.x+Math.cos(a)*R*1.15,q.y+Math.sin(a)*R*1.15,2*f,rgba(WHITE,.6*f));}
    glow(c,q.x,q.y,R*.9+6,d.col,.5*f);
  },
  drain(c,o,k){
    const r=o.tg.r||9,x1=o.src.x,y1=o.src.y;o.tg.hitAt=o.tg.hitAt||0;
    for(let j=0;j<7;j++){
      const kk=k*1.5-j*.07;if(kk<=0||kk>=1)continue;
      const a=o.seed*TAU+j*2.4,x0=o.tg.x+Math.cos(a)*r*.6,y0=o.tg.y+Math.sin(a)*r*.6,bend=((j%3)-1)*36;
      const mx=(x0+x1)/2-Math.sin(o.ang)*bend,my=(y0+y1)/2+Math.cos(o.ang)*bend,u=1-kk;
      const x=u*u*x0+2*u*kk*mx+kk*kk*x1,y=u*u*y0+2*u*kk*my+kk*kk*y1;glow(c,x,y,7,o.d.col,.9);glow(c,x,y,2.6,WHITE,.9);
    }
  },
  hbeam(c,o,k){
    const col=o.d.col,f=1-k,a=Math.atan2(o.tg.y-o.src.y,o.tg.x-o.src.x),x0=o.src.x+Math.cos(a)*14,y0=o.src.y+Math.sin(a)*14,x1=o.tg.x,y1=o.tg.y,b=o.bot;
    if(o.src!==o.tg){
      seg(c,x0,y0,x1,y1,(b?4:8)*f,rgba(col,.35*f));seg(c,x0,y0,x1,y1,(b?1.2:2.2)*f+.3,rgba(WHITE,.8*f));
      glow(c,x0+(x1-x0)*k,y0+(y1-y0)*k,b?5:9,col,.9*f);
    }
    glow(c,x1,y1,b?16:28,col,.5*f);
    c.beginPath();c.arc(x1,y1,10+18*k,0,TAU);c.lineWidth=2*f+.2;c.strokeStyle=rgba(col,.7*f);c.stroke();
  },
  hflash(c,o,k){
    const col=o.d.col,f=1-k,x=o.tg.x,y=o.tg.y;
    glow(c,x,y,18+24*k,col,.6*f);
    c.beginPath();c.arc(x,y,8+24*easeOut(k),0,TAU);c.lineWidth=2.5*f+.2;c.strokeStyle=rgba(col,.8*f);c.stroke();
    for(let j=0;j<4;j++){const px=x+(j-1.5)*9,py=y-8-28*k-(j%2)*6;seg(c,px-3,py,px+3,py,1.6,rgba(WHITE,.9*f));seg(c,px,py-3,px,py+3,1.6,rgba(WHITE,.9*f));}
    if(o.d.petal)for(let j=0;j<5;j++){const a=o.seed*TAU+j*TAU/5+k*2.4;glow(c,x+Math.cos(a)*(8+18*k),y+Math.sin(a)*(8+18*k),5,col,.9*f);}
  },
  hwave(c,o,k){
    const col=o.d.col,f=1-k,R=30+440*easeOut(k);
    c.beginPath();c.arc(o.src.x,o.src.y,R,0,TAU);c.lineWidth=9*f+1;c.strokeStyle=rgba(col,.5*f);c.stroke();
    for(const u of g.units)if(u.alive)glow(c,u.x,u.y,22,col,.45*f);
  },
  pop(c,o,k){glow(c,o.x,o.y,o.r*(.5+.8*k),o.col,.8*(1-k));glow(c,o.x,o.y,o.r*.4*(1-k)+2,WHITE,.9*(1-k));},
};
function drawSpells(c){
  const t=g.t,list=g.spells;g.spells=[];
  c.lineCap='round';c.globalCompositeOperation='lighter';
  for(const o of list){
    if(t<o.t){g.spells.push(o);continue;}
    const k=(t-o.t)/o.dur;
    if(k>=1){if((o.k==='orb'||o.k==='arrow')&&!o.hit){const r=o.tg.r||8;impact(o,o.tg.x+(o.seed-.5)*r,o.tg.y+(.5-o.seed)*r);}continue;}
    g.spells.push(o);SPELL_DRAW[o.k](c,o,k,t);
  }
  c.globalCompositeOperation='source-over';
}
/* A damage-over-time effect burns or bleeds on the enemy it was put on. */
function drawDot(c,e,t){
  if(!e.alive||!e.dot||t>=e.dot.until)return;
  const fire=g.spec.id==='arcanist',col=fire?COL.fire:BLEED;
  lit(c,()=>{for(let i=0;i<3;i++){const a=i*2.1+1,rr=e.r*.55,fl=.6+.4*Math.sin(t*(9+i*2)+i);glow(c,e.x+Math.cos(a)*rr,e.y+Math.sin(a)*rr,(fire?12:7)*fl+3,col,.75);}});
  if(Math.random()<(g.rdt||.016)*6)burst(e.x+rand(-e.r,e.r)*.5,e.y+rand(-e.r,e.r)*.5,1,col,fire?50:30,.5,2);
}

/* ================= drawing ================= */
const cv=$('#cv'),ctx=cv.getContext('2d'),view={s:1,ox:0,oy:0};
const REDUCED=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function resize(){
  const r=cv.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=Math.max(50,Math.round(r.width*dpr));cv.height=Math.max(50,Math.round(r.height*dpr));
}
function targetRing(c,e){
  c.save();c.translate(e.x,e.y);c.rotate(g.t*1.2);c.lineWidth=3;c.strokeStyle=rgba(COL.call,.95);
  for(let k=0;k<4;k++){c.beginPath();c.arc(0,0,e.r+12,k*Math.PI/2+.25,k*Math.PI/2+1.3);c.stroke();}
  c.restore();
}
function drawAdd(c,a){
  if(a.kind){drawPairAdd(c,a);return;}
  c.beginPath();c.ellipse(a.x+3,a.y+5,16,12,0,0,TAU);c.fillStyle='rgba(0,0,0,.45)';c.fill();
  c.save();c.translate(a.x,a.y);c.rotate(a.face);
  c.beginPath();for(let k=0;k<10;k++){const r=k%2?8:a.r+3,q=k*TAU/10;k?c.lineTo(Math.cos(q)*r,Math.sin(q)*r):c.moveTo(Math.cos(q)*r,Math.sin(q)*r);}
  c.closePath();c.fillStyle=a.taunted?'#4a3a66':'#6a2f86';c.fill();c.lineWidth=2;c.strokeStyle=rgba(COL.hex,1);c.stroke();
  c.beginPath();c.arc(5,0,3,0,TAU);c.fillStyle=rgba(COL.chalk,1);c.fill();
  c.restore();
  if(g.t-(a.hitAt??-9)<.1)lit(c,()=>glow(c,a.x,a.y,a.r+8,WHITE,.4));
  c.fillStyle='rgba(0,0,0,.65)';c.fillRect(a.x-17,a.y-27,34,5);c.fillStyle=rgba(COL.danger,1);c.fillRect(a.x-17,a.y-27,34*clamp(a.hp/a.maxHp,0,1),5);
  if(g.target===a)targetRing(c,a);
}
function edgeArrow(c,wx,wy,col,label){
  const w=cv.width,h=cv.height,dpr=w/cv.clientWidth,sx=wx*view.s+view.ox,sy=wy*view.s+view.oy,m=54*dpr,top=120*dpr,bot=170*dpr;
  if(sx>m&&sx<w-m&&sy>top&&sy<h-bot)return;
  const x=clamp(sx,m,w-m),y=clamp(sy,top,h-bot),a=Math.atan2(sy-y,sx-x);
  c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(16*dpr,0);c.lineTo(-8*dpr,-10*dpr);c.lineTo(-8*dpr,10*dpr);c.closePath();c.fillStyle=rgba(col,.95);c.fill();c.restore();
  c.font=`700 ${12*dpr}px Figtree,sans-serif`;c.textAlign='center';c.fillStyle=rgba(col,1);c.fillText(label,x,y-16*dpr);
}
function render(rdt){
  const w=cv.width,h=cv.height,c=ctx,t=g.t,p=g.player,b=g.boss;
  const follow=S.cam==='follow',viewR=follow?clamp(+S.zoom||340,220,520):ARENA_R+FLOOR_PAD;
  g.rdt=rdt||.016;
  if(follow){const k=Math.min(1,(rdt||.016)*6);g.cam.x+=(p.x-g.cam.x)*k;g.cam.y+=(p.y-g.cam.y)*k;}else{g.cam.x=0;g.cam.y=0;}
  const s=Math.min(w,h)/(2*viewR),sh=REDUCED?0:g.shake*(w/cv.clientWidth);
  view.s=s;view.ox=w/2-g.cam.x*s+rand(-sh,sh);view.oy=h/2-g.cam.y*s+rand(-sh,sh);
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#050909';c.fillRect(0,0,w,h);
  c.setTransform(s,0,0,s,view.ox,view.oy);
  if(floorCv)c.drawImage(floorCv,-floorCv.width/2,-floorCv.height/2);
  // ground effects
  for(const e of g.fx)if(e.draw){c.save();e.draw(c);c.restore();}
  if(g.ringFx&&t-g.ringFx.t<.5){const k=(t-g.ringFx.t)/.5,f=g.ringFx;c.beginPath();c.arc(f.x,f.y,f.r*k,0,TAU);c.lineWidth=5;c.strokeStyle=rgba(f.col||COL.healer,1-k);c.stroke();}
  drawBoss(c);
  for(const a of g.adds)if(a.alive)drawAdd(c,a);
  drawDot(c,b,t);for(const a of g.adds)drawDot(c,a,t);
  c.textAlign='center';
  for(const u of g.units)if(!u.isPlayer)drawUnit(c,u);
  drawUnit(c,p);
  if(g.blinkFx&&t-g.blinkFx<.25){const k=(t-g.blinkFx)/.25;c.beginPath();c.arc(p.x,p.y,23+60*k,0,TAU);c.lineWidth=2;c.strokeStyle=rgba(COL[g.role],1-k);c.stroke();}
  drawSpells(c);
  // particles
  g.parts=g.parts.filter(q=>t-q.t<q.life&&t>=q.t);
  c.globalCompositeOperation='lighter';
  for(const q of g.parts){const a=t-q.t,k=a/q.life,d=a*(1-k*.5);c.beginPath();c.arc(q.x+q.vx*d,q.y+q.vy*d,q.size*(1-k*.6),0,TAU);c.fillStyle=rgba(q.col,1-k);c.fill();}
  c.globalCompositeOperation='source-over';
  // floating text
  c.textAlign='center';
  for(const f of g.floats){const k=(t-f.t)/1;c.font='700 15px Figtree,sans-serif';c.lineWidth=3;c.strokeStyle=`rgba(0,0,0,${.7*(1-k)})`;c.strokeText(f.text,f.x,f.y-30*k);c.fillStyle=rgba(COL[f.col]||COL.chalk,1-k);c.fillText(f.text,f.x,f.y-30*k);}
  // off-screen pointers
  c.setTransform(1,0,0,1,0,0);
  if(follow){
    edgeArrow(c,b.x,b.y,COL.danger,'Boss');
    if(g.goal&&t<g.goal.until)edgeArrow(c,g.goal.x,g.goal.y,COL.call,g.goal.label);
    if(g.mark&&t<g.mark.until&&g.mark.u.alive&&g.mark.u!==p)edgeArrow(c,g.mark.u.x,g.mark.u.y,COL.safe,'Stack');
    for(const a of g.adds)if(a.alive)edgeArrow(c,a.x,a.y,COL.hex,'Add');
  }
}
/* click the floor to target an enemy, or a raider if you heal */
cv.addEventListener('pointerdown',ev=>{
  if(!g||g.over||g.paused)return;
  const r=cv.getBoundingClientRect(),dpr=cv.width/r.width,wx=((ev.clientX-r.left)*dpr-view.ox)/view.s,wy=((ev.clientY-r.top)*dpr-view.oy)/view.s;
  for(const e of[...g.adds.filter(a=>a.alive),g.boss])if(dist(wx,wy,e.x,e.y)<e.r+22){g.target=e===g.boss?null:e;return;}
  if(g.role==='healer'){let best=null,bd=30;for(const u of aliveUnits()){const d=dist(wx,wy,u.x,u.y);if(d<bd){bd=d;best=u;}}if(best)g.sel=best;}
});
cv.addEventListener('wheel',ev=>{
  if(!g||S.cam!=='follow')return;ev.preventDefault();
  S.zoom=clamp((+S.zoom||340)+Math.sign(ev.deltaY)*30,220,520);save();
},{passive:false});
