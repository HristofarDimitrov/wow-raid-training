'use strict';
/* ================= bosses =================
   Three original bosses drawn in code, facing +x in their own frame: a furnace golem, a floating glass choir and a tide colossus.
   Each reads one pose record (wind-up, release, gesture, swing, stagger, death) so its body shows what the mechanic is about to do. */
const BOSS_LOOKS={kiln:{name:'Furnace golem',tint:[176,84,42]},choir:{name:'Glass choir',tint:[86,124,190]},tide:{name:'Tide colossus',tint:[44,140,130]}};
function bossLook(enc){
  if(enc.boss&&BOSS_LOOKS[enc.boss])return enc.boss;
  if(BOSS_LOOKS[enc.id])return enc.id;
  return Object.keys(BOSS_LOOKS).find(k=>String(BOSS_LOOKS[k].tint)===String(enc.tint))||'kiln';
}
const BOSS_GEST={sunder:'strike',swirls:'call',pool:'call',adds:'call',spread:'call',stack:'call',soak:'call',wisp:'call',beams:'call',hex:'call',tether:'call',bomb:'call',pair:'call',absorb:'call'};
function bossGesture(m){
  const k=BOSS_GEST[m],b=g.boss;if(!k||!b||g.cast)return;
  b.gestAt=g.t;b.gestKind=k;b.gestCol=m==='hex'?COL.hex:m==='stack'||m==='soak'?COL.call:COL.danger;
}
const BOSS_ST0={t:0,still:true,pose:null,k:0,rel:0,relKind:null,gest:-1,gk:null,gcol:COL.danger,swing:-1,side:1,n:0,stag:-1,rage:0,dead:-1,castCol:null};
function bossState(){
  const b=g.boss,t=g.t,c=g.cast,n=g.enc.phases.length,st=Object.assign({},BOSS_ST0,{t,still:REDUCED,rage:n>1?g.phase/(n-1):0});
  if(b.deadAt!=null){st.dead=t-b.deadAt;return st;}
  if(c&&c.pose&&!c.skip){st.pose=c.pose;st.k=clamp((t-c.start)/c.dur,0,1);st.castCol=c.interruptible?COL.hex:COL.call;return st;}
  if(b.shell){st.pose='chant';st.k=.75;st.castCol=COL.call;return st;}
  let d=t-b.relAt;if(d>=0&&d<.45&&b.relKind){st.rel=1-d/.45;st.relKind=b.relKind;}
  d=t-b.stagAt;if(d>=0&&d<.6)st.stag=d/.6;
  d=t-b.gestAt;if(d>=0&&d<.7){st.gest=d/.7;st.gk=b.gestKind;st.gcol=b.gestCol;}
  d=t-g.bossSwing;if(d>=0&&d<.4&&st.gest<0&&st.rel<=0&&st.stag<0){st.swing=d/.4;st.side=b.swingN%2?1:-1;st.n=b.swingN;}
  return st;
}

const INKB='#0a0f0e',bsLerp=(a,b,k)=>a+(b-a)*k;
function bsPoly(c,p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();}
function bsInk(c,col,w){c.fillStyle=rgba(col,1);c.fill();c.lineWidth=w||2.5;c.lineJoin='round';c.strokeStyle=INKB;c.stroke();}
function bsCirc(c,x,y,r,col,w){c.beginPath();c.arc(x,y,r,0,TAU);bsInk(c,col,w);}
function bsSeg(c,x0,y0,x1,y1,w,col){c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=w+5;c.strokeStyle=INKB;c.stroke();c.lineWidth=w;c.strokeStyle=rgba(col,1);c.stroke();}
function bsLine(c,x0,y0,x1,y1,w,col,a){c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=w;c.strokeStyle=rgba(col,a??1);c.stroke();}
function bsRing(c,x,y,r,w,col,a){if(r<=0||a<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);c.lineWidth=w;c.strokeStyle=rgba(col,a);c.stroke();}
function bsCracks(c,n,r0,r1,seed,col,a,w){
  for(let i=0;i<n;i++){
    const q=seed+i*2.399,m=q+Math.sin(i*5.1+seed)*.35;
    c.beginPath();c.moveTo(Math.cos(q)*r0,Math.sin(q)*r0);c.lineTo(Math.cos(m)*(r0+r1)*.55,Math.sin(m)*(r0+r1)*.55);c.lineTo(Math.cos(q+.12)*r1,Math.sin(q+.12)*r1);
    c.lineWidth=w||2;c.lineJoin='round';c.strokeStyle=rgba(col,a);c.stroke();
  }
}

/* ---- two-armed rig shared by the golem and the colossus: hands are [x,y,size], size above 1.12 means raised overhead ---- */
function armRig(st){
  const t=st.t,br=st.still?0:Math.sin(t*2.2)*1.5,L=[24,-44-br,1],R=[24,44+br,1],o={L,R,lean:0,twist:0,head:0,open:0,charge:0};
  const mix=(a,b,k)=>{a[0]+=(b[0]-a[0])*k;a[1]+=(b[1]-a[1])*k;a[2]+=(b[2]-a[2])*k;};
  if(st.dead>=0){
    const d=st.dead,e=easeOut(clamp((d-1.5)/.5,0,1));
    mix(L,[16,-20,1],1);mix(R,[16,20,1],1);mix(L,[4,-56,.94],e);mix(R,[4,56,.94],e);
    o.twist=d<1.5?Math.sin(t*9)*.13*(1-d/1.5):0;o.head=6*e;return o;
  }
  const k=st.k,e=easeOut(k),sh=k>.7?Math.sin(t*50)*1.6*(k-.7)/.3:0;
  switch(st.pose){
    case'blow':mix(L,[-4+sh,-24,1.42],e);mix(R,[-4-sh,24,1.42],e);o.lean=-6*e;o.charge=k;break;
    case'cleave':mix(R,[-26,54+sh,1.3],e);mix(L,[36,-28,1],e);o.twist=.3*e;o.charge=k*.6;break;
    case'breath':mix(L,[10,-56,1],e);mix(R,[10,56,1],e);o.head=-9*e;o.lean=-4*e;o.open=k;o.charge=k;break;
    case'ring':mix(L,[-2,-64+sh,1.36],e);mix(R,[-2,64-sh,1.36],e);o.charge=k;break;
    case'chant':{const w=Math.sin(t*6)*3;mix(L,[46,-13+w,1.08],e);mix(R,[46,13-w,1.08],e);o.open=.5+.4*Math.sin(t*9);o.charge=k;break;}
    case'shatter':mix(L,[22,-9+sh,1],e);mix(R,[22,9-sh,1],e);o.lean=-3*e;o.charge=k;break;
  }
  if(st.rel>0){
    const r=st.rel,f=Math.min(1,r*3);
    switch(st.relKind){
      case'blow':mix(L,[66,-13,1.15],f);mix(R,[66,13,1.15],f);o.lean=10*r;break;
      case'cleave':{const q=1.9-3.4*easeOut(1-r);mix(R,[Math.cos(q)*66,Math.sin(q)*66,1.28],f);o.twist=-.3*r;break;}
      case'breath':mix(L,[10,-56,1],f);mix(R,[10,56,1],f);o.lean=9*r;o.head=6*r;o.open=r;break;
      case'ring':mix(L,[18,-54,1.2],f);mix(R,[18,54,1.2],f);break;
      case'chant':mix(L,[26,-54,1.2],f);mix(R,[26,54,1.2],f);o.open=r;break;
      case'shatter':mix(L,[2,-68,1.2],f);mix(R,[2,68,1.2],f);o.lean=4*r;break;
    }
  }
  if(st.stag>=0){const r=1-st.stag;mix(L,[-10,-60,1],r);mix(R,[-10,60,1],r);o.head=-10*r;o.lean=-8*r;o.twist=Math.sin(t*40)*.06*r;}
  if(st.gest>=0){
    const u=st.gest;
    if(st.gk==='strike'){const v=u<.15?u/.15:1-(u-.15)/.85;mix(R,[72,10,1.3],v);o.twist-=.16*v;o.lean+=5*v;}
    else mix(L,[14,-50,1.4],Math.sin(Math.PI*u));
  }
  if(st.swing>=0){const s=Math.sin(Math.PI*st.swing);mix(st.side>0?R:L,[70,st.side*12,1.1],s);o.twist-=st.side*.12*s;o.lean+=4*s;}
  return o;
}
function drawArms(c,rig,raised,fist){
  for(const side of[-1,1]){
    const A=side<0?rig.L:rig.R;if((A[2]>1.12)!==raised)continue;
    const sx=2,sy=side*36,ex=(sx+A[0])/2-7,ey=(sy+A[1])/2+side*9;
    fist(sx,sy,ex,ey,A[0],A[1],A[2],side);
  }
}
/* light that belongs to the mechanic, not the body: orb in a raised hand, shock rings on release, runes while chanting */
function bossAuraFx(c,st,rig,col){
  lit(c,()=>{
    if(st.gest>=0&&st.gk==='call'&&rig){const e=Math.sin(Math.PI*st.gest);glow(c,rig.L[0],rig.L[1],26,st.gcol,.9*e);glow(c,rig.L[0],rig.L[1],9,WHITE,.8*e);}
    if(st.gest>=0&&st.gk==='strike'&&st.gest<.5){const u=st.gest/.5;bsRing(c,74,8,8+30*u,4*(1-u)+1,WHITE,.7*(1-u));}
    if(st.rel>0){
      const u=1-st.rel,a=st.rel;
      if(st.relKind==='blow'){bsRing(c,68,0,10+46*u,7*a+1,col,.8*a);glow(c,68,0,40,WHITE,.5*a);}
      else if(st.relKind==='ring'){for(const s of[-1,1])bsRing(c,18,s*54,8+40*u,5*a+1,col,.7*a);}
      else if(st.relKind==='shatter'){bsRing(c,0,0,50+90*u,9*a+1,col,.8*a);glow(c,0,0,90,WHITE,.35*a);}
      else if(st.relKind==='breath'){glow(c,62,0,46,col,.7*a);}
      else if(st.relKind==='cleave'){c.beginPath();c.arc(0,0,74,-1.5+3.4*(1-easeOut(u)),1.9-3.4*easeOut(u)+.5);c.lineWidth=9*a;c.strokeStyle=rgba(WHITE,.5*a);c.stroke();}
    }
    if(st.stag>=0){const a=1-st.stag;bsRing(c,24,0,20+50*st.stag,5*a+1,COL.call,.8*a);}
  });
}
function bossRunes(c,st){
  if(st.pose!=='chant')return;
  const col=st.castCol||COL.hex;
  lit(c,()=>{
    for(let i=0;i<6;i++){
      const q=st.t*1.8+i*TAU/6,x=Math.cos(q)*68,y=Math.sin(q)*68;
      c.save();c.translate(x,y);c.rotate(q);bsPoly(c,[7,0,0,-4,-7,0,0,4]);c.fillStyle=rgba(col,.85*st.k);c.fill();c.restore();
    }
    for(let i=0;i<3;i++){const ph=(st.t*1.5+i/3)%1;c.beginPath();c.arc(40,0,14+ph*44,-.8,.8);c.lineWidth=3;c.strokeStyle=rgba(col,(1-ph)*.8*st.k);c.stroke();}
  });
}

/* ---- The furnace golem ---- */
function bossKiln(c,st){
  const t=st.t,d=st.dead,dead=d>=0,gone=dead&&d>=1.5,cool=gone?clamp((d-1.5)/1.2,0,1):0,rig=armRig(st);
  const pulse=st.still?.5:.5+.5*Math.sin(t*3);
  let heat=clamp(.42+.2*pulse+.28*st.rage+.5*rig.charge,0,1.3);
  if(dead)heat=gone?.6*(1-cool):.7+d*.5;
  const ash=[30,30,34],iron=mixc([70,60,58],ash,cool*.65),plate=mixc([126,106,92],[50,50,54],cool*.7),dark=[28,24,24];
  const hot=st.castCol&&!dead?mixc(COL.fire,st.castCol,.75*rig.charge):dead&&!gone?mixc(COL.fire,WHITE,clamp(d/1.4,0,1)):COL.fire;
  const fist=(sx,sy,ex,ey,hx,hy,s)=>{
    bsSeg(c,sx,sy,ex,ey,15,iron);bsSeg(c,ex,ey,hx,hy,13*s,plate);
    c.save();c.translate(hx,hy);c.rotate(Math.atan2(hy-ey,hx-ex));c.scale(s,s);
    c.beginPath();c.moveTo(-6,-12);c.arcTo(13,-12,13,12,6);c.arcTo(13,12,-11,12,6);c.arcTo(-11,12,-11,-12,5);c.arcTo(-11,-12,13,-12,5);c.closePath();bsInk(c,plate);
    for(const y of[-5,0,5])bsLine(c,5,y,11,y,1.6,dark,.7);
    lit(c,()=>glow(c,-4,0,11,hot,.5*heat));
    c.restore();
  };
  c.save();
  if(dead&&!gone)c.translate(Math.sin(t*47)*(1+d*1.5),Math.cos(t*53)*(1+d*1.5));
  c.rotate(rig.twist);c.translate(rig.lean,0);
  if(gone)c.scale(1-.06*cool,1-.06*cool);
  drawArms(c,rig,false,fist);
  for(const s of[-1,1]){bsCirc(c,-27,s*23,12,plate);bsCirc(c,-27,s*23,6.5,dark,1.5);lit(c,()=>glow(c,-27,s*23,10,hot,.8*heat));}
  let gr=c.createRadialGradient(-10,-12,6,0,0,46);gr.addColorStop(0,rgba(plate,1));gr.addColorStop(1,rgba(iron,1));
  c.beginPath();c.arc(0,0,44,0,TAU);c.fillStyle=gr;c.fill();c.lineWidth=3;c.strokeStyle=INKB;c.stroke();
  bsRing(c,0,0,35,3,dark,.45);
  for(let i=0;i<12;i++){const q=i*TAU/12+.26;c.beginPath();c.arc(Math.cos(q)*39.5,Math.sin(q)*39.5,1.7,0,TAU);c.fillStyle=rgba(dark,.8);c.fill();}
  for(const s of[-1,1]){bsCirc(c,3,s*36,16,plate);bsCirc(c,3,s*36,5,iron,1.5);}
  // furnace hatch
  bsCirc(c,-5,0,19,dark);
  gr=c.createRadialGradient(-5,0,1,-5,0,18);gr.addColorStop(0,rgba(mixc(hot,WHITE,.55),Math.min(1,heat)));gr.addColorStop(.6,rgba(hot,Math.min(1,heat*.9)));gr.addColorStop(1,rgba(hot,.08));
  c.beginPath();c.arc(-5,0,17,0,TAU);c.fillStyle=gr;c.fill();
  for(const y of[-9,0,9]){const w=Math.sqrt(17*17-y*y);bsLine(c,-5-w,y,-5+w,y,3.2,dark,1);}
  lit(c,()=>glow(c,-5,0,30+26*heat,hot,.34*heat));
  if(dead&&!gone)lit(c,()=>bsCracks(c,9,12,44*clamp(d/1.1,.2,1),1.3,mixc(hot,WHITE,.6),.95,2.6));
  if(gone)bsCracks(c,9,12,44,1.3,dark,.8,2.2);
  else if(st.pose==='shatter')lit(c,()=>bsCracks(c,7,16,16+28*st.k,.4,hot,.9*st.k,2.4));
  // head
  c.save();c.translate(32+rig.head,0);
  for(const s of[-1,1]){bsPoly(c,[-9,s*11,-21,s*22,-3,s*13]);bsInk(c,dark,2);}
  bsPoly(c,[-13,-13,6,-11,17,0,6,11,-13,13,-17,0]);bsInk(c,plate);
  bsLine(c,-15,0,14,0,2,dark,.6);
  const eye=gone?[70,58,54]:st.castCol||COL.danger;
  for(const s of[-1,1]){c.beginPath();c.moveTo(3,s*3.5);c.lineTo(10,s*8);c.lineWidth=3.4;c.lineCap='round';c.strokeStyle=rgba(eye,1);if(!gone){c.shadowColor=rgba(eye,1);c.shadowBlur=12;}c.stroke();c.shadowBlur=0;}
  if(rig.open>0&&!dead)lit(c,()=>{glow(c,19,0,8+16*rig.open,hot,.9*rig.open);glow(c,19,0,4+5*rig.open,WHITE,.8*rig.open);});
  c.restore();
  drawArms(c,rig,true,fist);
  bossRunes(c,st);bossAuraFx(c,st,rig,COL.fire);
  c.restore();
}

/* ---- The glass choir: a faceted core with six shards that do the work arms would ---- */
function shardRig(st){
  const t=st.still?0:st.dead>=0?st.t-st.dead:st.t,out=[],spin=st.still?.5:t*(.5+.4*st.rage),e=easeOut(st.k),rel=st.rel;
  for(let i=0;i<6;i++){
    const a=spin+i*TAU/6,r=60+(st.still?0:3*Math.sin(st.t*1.7+i*2)),s={x:Math.cos(a)*r,y:Math.sin(a)*r,rot:a,z:1},sgn=i<3?-1:1,j=i%3;
    const to=(x,y,rot,k)=>{s.x+=(x-s.x)*k;s.y+=(y-s.y)*k;s.rot+=angDiff(rot,s.rot)*k;};
    if(st.dead>=0){
      const d=st.dead,u=easeOut(clamp((d-1.5)/.6,0,1)),sh=d<1.5?Math.sin(st.t*44+i)*2*d:0;
      to(Math.cos(a)*46+sh,Math.sin(a)*46-sh,a,Math.min(1,d));to(Math.cos(a)*88,Math.sin(a)*88,a+1.3+i,u);out.push(s);continue;
    }
    switch(st.pose){
      case'blow':to(60+j*11-24*st.k,sgn*(5+j*2.5),0,e);break;
      case'cleave':{const q=1.25+(i-2.5)*.16;to(Math.cos(q)*70,Math.sin(q)*70,q,e);break;}
      case'breath':{const q=i*TAU/6+st.t*3;to(56+Math.cos(q)*7,Math.sin(q)*22,0,e);break;}
      case'ring':{const q=a+st.k*st.k*5;to(Math.cos(q)*94,Math.sin(q)*94,q,e);s.z=1+.2*e;break;}
      case'chant':to(-16+j*22,sgn*(56+Math.sin(st.t*38+i)*1.7),sgn*Math.PI/2,e);break;
      case'shatter':{const rr=34+Math.sin(st.t*45+i)*1.6*st.k;to(Math.cos(a)*rr,Math.sin(a)*rr,a+Math.PI,e);break;}
    }
    if(rel>0){
      const u=easeOut(1-rel),f=Math.min(1,rel*3);
      switch(st.relKind){
        case'blow':to(88+j*9,sgn*(5+j*2.5),0,f);break;
        case'cleave':{const q=1.25-2.5*u+(i-2.5)*.16;to(Math.cos(q)*72,Math.sin(q)*72,q,f);break;}
        case'breath':to(66,sgn*(10+j*9),0,f);break;
        case'ring':to(Math.cos(a)*42,Math.sin(a)*42,a,f);break;
        case'chant':to(Math.cos(a)*76,Math.sin(a)*76,a,f);break;
        case'shatter':to(Math.cos(a)*(40+76*u),Math.sin(a)*(40+76*u),a,f);s.z=1+.3*f;break;
      }
    }
    if(st.stag>=0){const q=1-st.stag;s.x+=Math.sin(i*5.3)*24*q;s.y+=Math.cos(i*3.1)*24*q;s.rot+=Math.sin(i*7+st.t*20)*1.3*q;}
    if(st.gest>=0){
      const u=st.gest;
      if(st.gk==='strike'){if(i===0){const v=u<.15?u/.15:1-(u-.15)/.85;to(80,0,0,v);s.z=1+.45*v;}}
      else{const v=Math.sin(Math.PI*u);s.x*=1+.3*v;s.y*=1+.3*v;s.z=1+.25*v;}
    }
    if(st.swing>=0&&i===st.n%6){const v=Math.sin(Math.PI*st.swing);to(76,0,0,v);s.z=1+.2*v;}
    out.push(s);
  }
  return out;
}
function bossChoir(c,st){
  const t=st.t,d=st.dead,dead=d>=0,gone=dead&&d>=1.5,cool=gone?clamp((d-1.5)/1.2,0,1):0,sh=shardRig(st);
  const pulse=st.still?.5:.5+.5*Math.sin(t*2.4),charge=st.pose?st.k:0;
  const glass=mixc([156,200,255],[84,92,104],cool),deep=mixc([36,58,124],[34,38,46],cool),pale=mixc([226,238,255],[120,126,136],cool);
  const col=st.castCol||[150,200,255];
  c.save();
  if(dead&&!gone)c.translate(Math.sin(t*51)*(1+d),Math.cos(t*43)*(1+d));
  if(!gone)lit(c,()=>glow(c,0,0,74+10*pulse,col,.16+.08*pulse+.2*charge));
  const shard=s=>{
    c.save();c.translate(s.x,s.y);c.rotate(s.rot);c.scale(s.z*1.25,s.z*1.25);
    bsPoly(c,[17,0,0,-6,-10,0,0,6]);bsInk(c,glass,2);
    bsPoly(c,[17,0,0,6,-10,0]);c.fillStyle=rgba(deep,.55);c.fill();
    bsLine(c,-8,0,15,0,1,pale,.9);
    if(!gone)lit(c,()=>glow(c,3,0,12,col,.3+.4*charge));
    c.restore();
  };
  sh.forEach(shard);
  if(gone){
    const u=easeOut(clamp((d-1.5)/.7,0,1));
    for(let i=0;i<16;i++){
      const q=i*2.399,r=10+(34+(i*37%52))*u,sz=6+(i%4)*2.4;
      c.save();c.translate(Math.cos(q)*r,Math.sin(q)*r);c.rotate(i*1.7+u*3);
      bsPoly(c,[sz,0,-sz*.6,-sz*.6,-sz*.3,sz*.7]);bsInk(c,i%3?glass:pale,1.6);c.restore();
    }
    bsPoly(c,[13,0,6,-10,-8,-9,-13,2,-5,11,7,9]);bsInk(c,deep,2);
    c.restore();return;
  }
  // core: a six-sided gem with a lighter table facet and a slit that faces the target
  const bob=st.still?1:1+.025*Math.sin(t*2);c.save();c.scale(bob,bob);
  const V=[];for(let i=0;i<6;i++){const q=i*TAU/6;V.push(Math.cos(q)*39,Math.sin(q)*32);}
  const shade=[.8,.5,.22,.12,.3,.62];
  for(let i=0;i<6;i++){const k=(i+1)%6;bsPoly(c,[0,0,V[i*2],V[i*2+1],V[k*2],V[k*2+1]]);c.fillStyle=rgba(mixc(deep,glass,shade[i]),1);c.fill();}
  bsPoly(c,V);c.lineWidth=3;c.lineJoin='round';c.strokeStyle=INKB;c.stroke();
  bsPoly(c,V.map(v=>v*.52));c.fillStyle=rgba(pale,.42);c.fill();c.lineWidth=1.4;c.strokeStyle=rgba(WHITE,.55);c.stroke();
  for(let i=0;i<6;i++)bsLine(c,V[i*2]*.52,V[i*2+1]*.52,V[i*2],V[i*2+1],1.1,WHITE,.28);
  lit(c,()=>{glow(c,0,0,40,col,.25+.6*charge);glow(c,-12,-10,16,WHITE,.3);});
  const eye=st.castCol||COL.danger;
  bsPoly(c,[11,0,21,-6.5,32,0,21,6.5]);c.fillStyle=rgba(eye,1);c.shadowColor=rgba(eye,1);c.shadowBlur=14;c.fill();c.shadowBlur=0;c.lineWidth=1.6;c.strokeStyle=INKB;c.stroke();
  const nc=dead?12:Math.round(st.rage*5)+(st.pose==='shatter'?Math.round(st.k*5):0);
  if(nc)lit(c,()=>bsCracks(c,nc,dead?4:10,dead?36*clamp(d/1.1,.2,1):30,2.1,WHITE,dead?.95:.6,dead?2.2:1.5));
  c.restore();
  if(st.pose==='breath')lit(c,()=>{glow(c,56,0,10+22*st.k,col,.8*st.k);glow(c,56,0,5+6*st.k,WHITE,.7*st.k);});
  bossRunes(c,st);bossAuraFx(c,st,null,[170,210,255]);
  if(st.gest>=0&&st.gk==='call')lit(c,()=>{const v=Math.sin(Math.PI*st.gest);bsRing(c,0,0,52+34*st.gest,4,st.gcol,.7*v);});
  c.restore();
}

/* ---- The tide colossus ---- */
function bossTide(c,st){
  const t=st.t,d=st.dead,dead=d>=0,gone=dead&&d>=1.5,fall=gone?easeOut(clamp((d-1.5)/.5,0,1)):0,cool=gone?clamp((d-1.5)/1.2,0,1):0,rig=armRig(st);
  const TEAL=[80,222,204],stone=mixc([104,116,110],[58,64,64],cool*.7),stoneD=mixc([58,70,68],[36,40,42],cool*.7),stoneL=mixc([150,160,150],[84,88,88],cool*.7);
  const coral=mixc([232,122,104],[110,84,80],cool),kelp=mixc([42,120,84],[40,62,54],cool),shellA=mixc([196,186,150],[96,96,90],cool),shellB=mixc([54,120,116],[44,62,62],cool);
  const col=st.castCol||TEAL,charge=rig.charge;
  // water around its feet: the ripples speed up and widen as the fight goes on
  {
    c.beginPath();c.arc(0,0,58+38*cool,0,TAU);c.fillStyle=rgba(TEAL,.1+.08*cool);c.fill();
    if(!gone)for(let i=0;i<3;i++){const ph=st.still?(i+.4)/3:((t*(.35+.3*st.rage)+i/3)%1);bsRing(c,0,0,50+ph*(30+26*st.rage+20*charge),2.5,TEAL,(1-ph)*.4);}
    else{const u=clamp((d-1.5)/1,0,1);lit(c,()=>bsRing(c,0,0,60+150*easeOut(u),8*(1-u)+1,TEAL,.7*(1-u)));}
  }
  const fist=(sx,sy,ex,ey,hx,hy,s,side)=>{
    const big=side>0?1.2:1;
    bsSeg(c,sx,sy,ex,ey,17,stoneD);bsSeg(c,ex,ey,hx,hy,15*s,stone);
    c.save();c.translate(hx,hy);c.rotate(Math.atan2(hy-ey,hx-ex));c.scale(s*big,s*big);
    bsPoly(c,[13,-3,9,-11,-3,-13,-12,-6,-12,7,-3,13,9,10,13,3]);bsInk(c,stoneL);
    bsLine(c,-6,-8,2,0,1.5,stoneD,.8);bsLine(c,2,0,-2,9,1.5,stoneD,.8);
    c.beginPath();c.arc(5,-4,2.6,0,TAU);c.fillStyle=rgba(shellA,1);c.fill();c.lineWidth=1;c.strokeStyle=INKB;c.stroke();
    c.restore();
  };
  c.save();
  if(dead&&!gone)c.translate(Math.sin(t*8)*3*(1-d/1.5),0);
  c.rotate(rig.twist);c.translate(rig.lean+12*fall,0);
  if(gone){mixArms(rig,fall);c.scale(1+.06*fall,1+.05*fall);}
  drawArms(c,rig,false,fist);
  // body and the spiral shell on its back
  let gr=c.createRadialGradient(-6,-14,6,0,0,50);gr.addColorStop(0,rgba(stoneL,1));gr.addColorStop(1,rgba(stoneD,1));
  c.beginPath();c.ellipse(0,0,39,47,0,0,TAU);c.fillStyle=gr;c.fill();c.lineWidth=3;c.strokeStyle=INKB;c.stroke();
  gr=c.createRadialGradient(-16,-8,3,-11,0,32);gr.addColorStop(0,rgba(shellA,1));gr.addColorStop(1,rgba(shellB,1));
  c.beginPath();c.arc(-11,0,30,0,TAU);c.fillStyle=gr;c.fill();c.lineWidth=2.5;c.strokeStyle=INKB;c.stroke();
  c.beginPath();for(let i=0;i<=70;i++){const q=i/70*TAU*2.8,r=28*(1-i/74);c[i?'lineTo':'moveTo'](-11+Math.cos(q)*r,Math.sin(q)*r);}
  c.lineWidth=2.4;c.lineCap='round';c.strokeStyle='rgba(10,15,14,.6)';c.stroke();
  for(let i=0;i<9;i++){const q=i*TAU/9+.2;bsLine(c,-11+Math.cos(q)*23,Math.sin(q)*23,-11+Math.cos(q)*29,Math.sin(q)*29,1.6,WHITE,.22);}
  if(dead)bsCracks(c,gone?7:Math.ceil(d*4),6,28,.7,[10,15,14],.85,2.2);
  for(const s of[-1,1]){
    bsCirc(c,6,s*40,9,coral,2);bsCirc(c,-3,s*45,6.5,coral,2);bsCirc(c,13,s*46,5,coral,2);
    c.beginPath();c.arc(6,s*40,3,0,TAU);c.fillStyle='rgba(10,15,14,.3)';c.fill();
  }
  for(const[x,y]of[[22,-24],[26,17],[15,32],[20,-36]]){c.beginPath();c.arc(x,y,3.2,0,TAU);c.fillStyle=rgba(shellA,1);c.fill();c.lineWidth=1.2;c.strokeStyle=INKB;c.stroke();c.beginPath();c.arc(x,y,1.1,0,TAU);c.fillStyle=INKB;c.fill();}
  // kelp trailing back from the head
  for(const y of[-9,0,9]){
    c.beginPath();c.moveTo(24+rig.head,y);
    for(let i=1;i<=5;i++){const w=st.still?0:Math.sin(t*2.6+i*1.1+y)*3*(1-cool);c.lineTo(24+rig.head-i*9,y*(1+i*.16)+w);}
    c.lineWidth=5.5;c.lineCap='round';c.lineJoin='round';c.strokeStyle=INKB;c.stroke();c.lineWidth=3;c.strokeStyle=rgba(kelp,1);c.stroke();
  }
  // head: one eye
  c.save();c.translate(31+rig.head+6*fall,0);
  bsCirc(c,0,0,15,stoneL);
  c.beginPath();c.arc(-2,0,15,-1.1,1.1);c.lineWidth=4;c.strokeStyle=rgba(stoneD,.9);c.stroke();
  bsCirc(c,5,0,6.5,[14,22,22],1.5);
  if(!gone){
    const eye=st.castCol||TEAL,blink=dead?(Math.sin(t*30)>0?1:.25):1;
    c.beginPath();c.arc(6,0,3.6,0,TAU);c.fillStyle=rgba(eye,blink);c.shadowColor=rgba(eye,1);c.shadowBlur=14;c.fill();c.shadowBlur=0;
    lit(c,()=>glow(c,6,0,14+12*charge,eye,(.35+.5*charge+.2*st.rage)*blink));
  }
  if(rig.open>0&&!dead)lit(c,()=>{glow(c,18,0,8+16*rig.open,col,.9*rig.open);glow(c,18,0,4+5*rig.open,WHITE,.8*rig.open);});
  c.restore();
  drawArms(c,rig,true,fist);
  if(st.pose==='ring')lit(c,()=>{for(const s of[-1,1])glow(c,rig.L[0],s*Math.abs(rig.L[1]),20+14*st.k,col,.6*st.k);});
  if(st.pose==='shatter')lit(c,()=>bsCracks(c,7,14,14+30*st.k,.4,col,.9*st.k,2.4));
  bossRunes(c,st);bossAuraFx(c,st,rig,TEAL);
  c.restore();
}
function mixArms(rig,k){for(const[A,s]of[[rig.L,-1],[rig.R,1]]){A[0]+=(48-A[0])*k;A[1]+=(s*34-A[1])*k;A[2]+=(1-A[2])*k;}}

const BOSS_DRAW={kiln:bossKiln,choir:bossChoir,tide:bossTide};
function drawBossLook(c,look,st){(BOSS_DRAW[look]||bossKiln)(c,st);}

function drawBoss(c){
  const b=g.boss,t=g.t,cast=g.cast,st=bossState(),look=g.look||(g.look=bossLook(g.enc)),dead=st.dead>=0,hov=look==='choir'&&st.dead<1.5;
  c.save();c.translate(b.x,b.y);
  c.beginPath();if(hov)c.ellipse(14,20,BOSS_R,BOSS_R-8,0,0,TAU);else c.ellipse(8,12,BOSS_R+12,BOSS_R+6,0,0,TAU);
  c.fillStyle=hov?'rgba(0,0,0,.3)':'rgba(0,0,0,.45)';c.fill();
  if(b.stoked&&!dead)bsRing(c,0,0,BOSS_R+14,5,COL.fire,.5+.3*Math.sin(t*9));
  c.rotate(b.face);
  drawBossLook(c,look,st);
  c.restore();
  if(cast){
    const k=clamp((t-cast.start)/cast.dur,0,1);
    c.beginPath();c.arc(b.x,b.y,BOSS_R+22,-Math.PI/2,-Math.PI/2+TAU*k);c.lineWidth=4;c.lineCap='butt';c.strokeStyle=rgba(cast.interruptible?COL.hex:COL.call,.9);c.stroke();
  }
  if(dead)return;
  if(b.shell){
    // the shell: plates fall away as it takes damage, the outer ring is the time left to break it
    const sh=b.shell,k=clamp(sh.hp/sh.max,0,1),left=clamp((sh.until-t)/(sh.until-sh.start),0,1),R=BOSS_R+32;
    lit(c,()=>glow(c,b.x,b.y,R+22,COL.call,.2));
    c.beginPath();c.arc(b.x,b.y,R,0,TAU);c.fillStyle=rgba(COL.call,.09+.05*Math.sin(t*5));c.fill();
    c.lineCap='butt';
    for(let i=0;i<14;i++){if(i/14>=k)continue;const a0=i*TAU/14+t*.35;c.beginPath();c.arc(b.x,b.y,R,a0+.05,a0+TAU/14-.05);c.lineWidth=7;c.strokeStyle=rgba(COL.call,.92);c.stroke();}
    c.beginPath();c.arc(b.x,b.y,R+11,-Math.PI/2,-Math.PI/2+TAU*left);c.lineWidth=3;c.strokeStyle=rgba(COL.chalk,.85);c.stroke();
    c.fillStyle=rgba(COL.call,1);c.font='700 15px Figtree,sans-serif';c.textAlign='center';c.fillText('SHELL '+Math.ceil(100*k)+'%',b.x,b.y-R-20);
  }
  if(look==='kiln'&&!REDUCED&&!g.paused&&Math.random()<(g.rdt||.016)*(4+8*st.rage)){
    const s=Math.random()<.5?-1:1,cs=Math.cos(b.face),sn=Math.sin(b.face);
    burst(b.x-27*cs-s*23*sn,b.y-27*sn+s*23*cs,1,COL.fire,40,.7,2.2);
  }
  if(t-(b.hitAt??-9)<.1)lit(c,()=>glow(c,b.x,b.y,BOSS_R+10,WHITE,.28));
  if(g.adds.some(a=>a.alive)&&enemy()===b)targetRing(c,b);
}
/* the moment the dying boss actually comes apart */
function bossBlow(){
  const b=g.boss,look=g.look||bossLook(g.enc),col=look==='kiln'?COL.fire:look==='choir'?[190,220,255]:[90,220,205],t0=g.t;
  burst(b.x,b.y,70,col,330,1.1,4);burst(b.x,b.y,30,WHITE,190,.6,3);g.shake=14;
  g.fx.push({start:t0,end:t0+.9,oops:new Set(),draw(c){
    const k=clamp((g.t-t0)/.9,0,1);c.globalCompositeOperation='lighter';
    bsRing(c,b.x,b.y,40+270*easeOut(k),10*(1-k)+1,col,.8*(1-k));glow(c,b.x,b.y,150,WHITE,.5*(1-k)*(1-k));
    c.globalCompositeOperation='source-over';
  }});
  sfx('bossfall');sfx('win');
}
/* portraits for the setup screen: <canvas data-boss="kiln"> */
function paintBosses(root){
  for(const el of root.querySelectorAll('canvas[data-boss]')){
    const c=el.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,el.width,el.height);
    c.translate(el.width/2,el.height*.47);c.scale(el.width/184,el.width/184);c.rotate(Math.PI/2);
    drawBossLook(c,el.dataset.boss,BOSS_ST0);
  }
}
