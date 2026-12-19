'use strict';
/* ================= raider figures =================
   Each raider is drawn from above, facing +x in its own frame: feet, cloak, torso, shoulders, arms with a weapon, head.
   Bots borrow the look of one of the two specs for their role, so the raid is not eight identical tokens. */
const LOOKS={tank:['bulwark','wraith'],healer:['mender','tide'],melee:['duelist','reaver'],ranged:['arcanist','longshot']};
const BOT_SPELL={bulwark:'hammer',wraith:'rend',duelist:'slash',reaver:'hew',arcanist:'bolt',longshot:'quick'};
const METAL=[206,212,214],DARK=[20,29,28],WOOD=[138,104,70],SKIN=[226,196,160],INK='#0c1211',WATER=[120,210,255];
const mixc=(a,b,k)=>[Math.round(a[0]+(b[0]-a[0])*k),Math.round(a[1]+(b[1]-a[1])*k),Math.round(a[2]+(b[2]-a[2])*k)];
const easeOut=k=>1-(1-k)*(1-k);
function seg(c,x0,y0,x1,y1,w,col){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=w;c.strokeStyle=col;c.stroke();}
function dot(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill();}
const hand=(c,x,y)=>dot(c,x,y,2.1,rgba(SKIN,1));
function lit(c,fn){c.globalCompositeOperation='lighter';fn();c.globalCompositeOperation='source-over';}

/* a: {sw: swing progress 0..1 or -1, cast: cast progress 0..1 or -1, col, guard, t, u} */
const WEAPON={
  bulwark(c,a){
    const ang=a.sw<0?.2:1.5-2.4*easeOut(a.sw);
    c.save();c.translate(1,8.5);c.rotate(ang);
    seg(c,0,0,13,0,2.4,rgba(WOOD,1));c.fillStyle=rgba(METAL,1);c.fillRect(10.5,-4,5.5,8);c.lineWidth=1;c.strokeStyle=INK;c.strokeRect(10.5,-4,5.5,8);
    hand(c,4,0);c.restore();
    c.save();c.translate(a.guard?11:8.5,a.guard?-1:-6.5);c.rotate(a.guard?0:-.4);
    c.beginPath();c.ellipse(0,0,2.6,a.guard?10:6.6,0,0,TAU);c.fillStyle=rgba(METAL,1);c.fill();c.lineWidth=1.6;c.strokeStyle=rgba(a.col,1);c.stroke();
    dot(c,.4,0,1.6,rgba(a.col,1));c.restore();
  },
  wraith(c,a){
    const ang=a.sw<0?.55:1.5-2.8*easeOut(a.sw);
    c.save();c.translate(2,1);c.rotate(ang);
    seg(c,-9,0,17,0,2.2,rgba(mixc(WOOD,DARK,.4),1));
    c.beginPath();c.moveTo(17,0);c.quadraticCurveTo(20,-9,9,-14);c.quadraticCurveTo(15,-8,14,0);c.closePath();c.fillStyle=rgba(mixc(METAL,COL.hex,.3),1);c.fill();c.lineWidth=1;c.strokeStyle=INK;c.stroke();
    hand(c,0,0);hand(c,7,0);c.restore();
  },
  duelist(c,a){
    for(const s of[1,-1]){
      const k=a.sw<0?-1:clamp(s>0?a.sw*1.4:a.sw*1.4-.4,0,1),ang=k<0?-.15*s:s*(.9-1.8*easeOut(k));
      c.save();c.translate(3,8*s);c.rotate(ang);
      seg(c,2,0,15,0,1.9,rgba(METAL,1));seg(c,3,-2.4,3,2.4,1.6,rgba(a.col,1));hand(c,1,0);c.restore();
    }
  },
  reaver(c,a){
    const ang=a.sw<0?.5:1.7-3*easeOut(a.sw);
    c.save();c.translate(1,2);c.rotate(ang);
    seg(c,-7,0,16,0,2.6,rgba(WOOD,1));
    c.beginPath();c.moveTo(11,0);c.quadraticCurveTo(13,-9,19,-7.5);c.quadraticCurveTo(16,0,19,7.5);c.quadraticCurveTo(13,9,11,0);c.closePath();c.fillStyle=rgba(METAL,1);c.fill();c.lineWidth=1;c.strokeStyle=INK;c.stroke();
    hand(c,-1,0);hand(c,6,0);c.restore();
  },
  arcanist(c,a){
    const busy=a.cast>=0||a.sw>=0,ang=a.cast>=0?-.45:a.sw>=0?-.6+.4*a.sw:-.08,pw=a.cast>=0?a.cast:a.sw>=0?1-a.sw:0;
    c.save();c.translate(2,8.5);c.rotate(ang);
    seg(c,-9,1,12,0,2,rgba(WOOD,1));
    c.beginPath();c.moveTo(16.5,0);c.lineTo(13,-3);c.lineTo(10.5,0);c.lineTo(13,3);c.closePath();c.fillStyle=rgba(mixc(a.col,[255,255,255],.35),1);c.fill();c.lineWidth=1;c.strokeStyle=INK;c.stroke();
    if(busy)lit(c,()=>{glow(c,13.5,0,5+11*pw,a.col,.85);glow(c,13.5,0,2+4*pw,[255,255,255],.9);});
    hand(c,3,0);c.restore();
    hand(c,a.cast>=0?9:5,-7);
  },
  mender(c,a){
    const busy=a.cast>=0||a.sw>=0,ang=a.cast>=0?-.4:a.sw>=0?-.5+.4*a.sw:-.05,pw=a.cast>=0?a.cast:a.sw>=0?1-a.sw:0;
    c.save();c.translate(2,8.5);c.rotate(ang);
    seg(c,-9,1,12,0,2,rgba(WOOD,1));
    c.beginPath();c.arc(13.5,0,3.3,.6,TAU-.6);c.lineWidth=1.8;c.strokeStyle=rgba(COL.call,1);c.stroke();
    dot(c,13.5,0,1.9,rgba(mixc(a.col,[255,255,255],.4),1));
    lit(c,()=>glow(c,13.5,0,6+(busy?10*pw:Math.sin(a.t*3+a.u.id)),a.col,busy?.85:.4));
    hand(c,3,0);c.restore();
    hand(c,5,-7);
  },
  tide(c,a){
    const pw=a.cast>=0?a.cast:a.sw>=0?1-a.sw:0,r=3.2+3*pw,ox=12.5;
    hand(c,7.5,-4.5);hand(c,7.5,4.5);
    dot(c,ox,0,r,rgba(mixc(WATER,DARK,.25),.9));
    lit(c,()=>{glow(c,ox,0,r*2.6,WATER,.55+.3*pw);const q=a.t*4+a.u.id;glow(c,ox+Math.cos(q)*(r+3),Math.sin(q)*(r+3),2.6,[255,255,255],.9);});
  },
  longshot(c,a){
    const ex=7.9,ey=8.7,pull=a.cast>=0?5.5*a.cast:a.sw>=0?-1.6*(1-a.sw):0,nx=ex-pull;
    c.beginPath();c.arc(4,0,9.5,-1.15,1.15);c.lineWidth=2.3;c.strokeStyle=rgba(WOOD,1);c.stroke();
    c.beginPath();c.moveTo(ex,-ey);c.lineTo(nx,0);c.lineTo(ex,ey);c.lineWidth=.8;c.strokeStyle=rgba(COL.chalk,.9);c.stroke();
    if(a.cast>=0){seg(c,nx,0,nx+14,0,1.3,rgba(COL.chalk,1));lit(c,()=>glow(c,nx+14,0,3+5*a.cast,COL.call,.8));}
    hand(c,13.3,0);hand(c,nx,0);
  },
};
const HEAD={
  bulwark(c,a){dot(c,1.8,0,5,rgba(METAL,1));c.lineWidth=1;c.strokeStyle=INK;c.stroke();seg(c,-3,0,6,0,2,rgba(a.col,1));seg(c,5.2,-2.2,5.2,2.2,1.4,INK);},
  wraith(c,a){
    c.beginPath();c.moveTo(-8,0);c.lineTo(0,-4.6);c.lineTo(0,4.6);c.closePath();c.fillStyle=rgba(mixc(a.col,DARK,.72),1);c.fill();
    dot(c,1.8,0,5.2,rgba(mixc(a.col,DARK,.72),1));c.lineWidth=1.4;c.strokeStyle=rgba(a.col,1);c.stroke();
    lit(c,()=>{glow(c,4.6,-1.9,2.4,COL.hex,1);glow(c,4.6,1.9,2.4,COL.hex,1);});
  },
  mender(c,a){dot(c,1.8,0,5,rgba(mixc(a.col,[255,255,255],.55),1));c.lineWidth=1;c.strokeStyle=INK;c.stroke();c.beginPath();c.arc(1.8,0,6.8,0,TAU);c.lineWidth=1.1;c.strokeStyle=rgba(COL.call,.9);c.stroke();},
  tide(c,a){dot(c,1.8,0,4.9,rgba(mixc(WATER,DARK,.35),1));c.lineWidth=1;c.strokeStyle=INK;c.stroke();c.beginPath();c.arc(1.8,0,4.9,Math.PI*.55,Math.PI*1.45);c.lineWidth=2.2;c.strokeStyle=rgba(WATER,1);c.stroke();dot(c,4.2,0,1.2,rgba(COL.chalk,1));},
  duelist(c,a){dot(c,1.8,0,5,rgba(mixc(a.col,DARK,.75),1));c.lineWidth=1;c.strokeStyle=INK;c.stroke();seg(c,3,-4.4,3,4.4,1.8,rgba(a.col,1));c.beginPath();c.moveTo(-1,3);c.quadraticCurveTo(-6,3,-9,7);c.lineWidth=1.6;c.strokeStyle=rgba(COL.chalk,.95);c.stroke();},
  reaver(c,a){
    dot(c,1.8,0,5.1,rgba(mixc(METAL,DARK,.55),1));c.lineWidth=1;c.strokeStyle=INK;c.stroke();
    for(const s of[-1,1]){c.beginPath();c.moveTo(1,s*4.6);c.quadraticCurveTo(4,s*9,8.5,s*7.5);c.lineWidth=2;c.strokeStyle=rgba(COL.chalk,1);c.stroke();}
    seg(c,-2,0,5,0,1.6,rgba(a.col,1));
  },
  arcanist(c,a){dot(c,1.5,0,7.2,rgba(mixc(a.col,DARK,.6),1));c.lineWidth=1.3;c.strokeStyle=rgba(a.col,1);c.stroke();dot(c,.3,0,3.8,rgba(mixc(a.col,DARK,.3),1));dot(c,-2,0,1.5,rgba(COL.call,1));},
  longshot(c,a){
    c.beginPath();c.moveTo(-7.5,0);c.lineTo(0,-4.4);c.lineTo(0,4.4);c.closePath();c.fillStyle=rgba(mixc(a.col,DARK,.6),1);c.fill();
    dot(c,1.8,0,5,rgba(mixc(a.col,DARK,.6),1));c.lineWidth=1.3;c.strokeStyle=rgba(a.col,1);c.stroke();
  },
};
function drawFigure(c,u,t){
  const look=u.look,col=COL[u.role],body=rgba(mixc(col,DARK,.45),1),edge=rgba(col,1);
  const atkDur=u.role==='melee'||u.role==='tank'?.3:.36,since=u.atkAt==null?-1:t-u.atkAt;
  const a={sw:since>=0&&since<atkDur?since/atkDur:-1,cast:u.isPlayer&&g.pcast?clamp((t-g.pcast.start)/(g.pcast.end-g.pcast.start),0,1):-1,col,guard:u.drUntil>t,t,u};
  const step=u.moving&&!REDUCED?Math.sin(t*13+u.id*2):0,breathe=REDUCED?0:Math.sin(t*2.4+u.id)*.35;
  c.lineCap='round';c.lineJoin='round';
  if(u.moving){c.fillStyle=INK;for(const s of[-1,1]){c.beginPath();c.ellipse(s*step*5.5,s*4.2,4.4,2.9,0,0,TAU);c.fill();}}
  if(look==='arcanist'||look==='mender'||look==='tide'){
    c.beginPath();c.ellipse(-3.5-Math.abs(step)*1.3,0,9.5,8.6+breathe,0,0,TAU);c.fillStyle=body;c.fill();c.lineWidth=1.5;c.strokeStyle=edge;c.stroke();
  }else if(look==='wraith'||look==='longshot'||look==='duelist'){
    const d=Math.abs(step)*2.2;
    c.beginPath();c.moveTo(-1,-8);c.quadraticCurveTo(-13-d,-6,-11-d,-1+step*1.5);c.lineTo(-8-d,1);c.lineTo(-12-d,4+step*1.5);c.quadraticCurveTo(-9,7,-1,8);c.closePath();
    c.fillStyle=rgba(mixc(col,DARK,.72),1);c.fill();
    if(look==='longshot'){c.save();c.translate(-5,4);c.rotate(-.5);c.fillStyle=rgba(WOOD,1);c.fillRect(-4,-1.8,8,3.6);c.restore();}
  }
  c.beginPath();c.ellipse(0,0,6.6,9.6+breathe,0,0,TAU);c.fillStyle=body;c.fill();c.lineWidth=1.8;c.strokeStyle=edge;c.stroke();
  const heavy=look==='bulwark'||look==='reaver';
  for(const s of[-1,1]){dot(c,.5,s*(8.8+breathe),heavy?4.4:3,heavy?rgba(METAL,1):edge);if(heavy){c.lineWidth=1;c.strokeStyle=INK;c.stroke();}}
  WEAPON[look](c,a);HEAD[look](c,a);
}
function drawCorpse(c,u,k,sc){
  const grey=mixc(COL[u.role],[70,82,80],.75),e=easeOut(k);
  c.save();c.translate(u.x,u.y);c.rotate((u.df??u.face)+1.1*e);c.scale(sc,sc);c.globalAlpha=1-.45*e;
  c.beginPath();c.ellipse(-2*e,0,6.6+6*e,9.6-4*e,0,0,TAU);c.fillStyle=rgba(mixc(grey,DARK,.5),1);c.fill();c.lineWidth=1.6;c.strokeStyle=rgba(grey,1);c.stroke();
  dot(c,1.8+9*e,0,4.8,rgba(mixc(grey,DARK,.3),1));
  seg(c,-6,11+2*e,9,13+3*e,2,rgba(mixc(WOOD,DARK,.3),1));
  c.restore();
}
function drawUnit(c,u){
  const t=g.t,p=g.player,col=COL[u.role],sc=u.isPlayer?1.32:1.1,r=11*sc;
  if(!u.look)u.look=u.isPlayer?g.spec.id:LOOKS[u.role][u.slot%2];
  if(!u.alive){if(u.deadAt==null)u.deadAt=t;drawCorpse(c,u,clamp((t-u.deadAt)/.45,0,1),sc);return;}
  u.df=u.df==null?u.face:u.df+angDiff(u.face,u.df)*Math.min(1,(g.rdt||.016)*14);
  // bots show that they are fighting
  if(!u.isPlayer&&t>=u.fxAt&&t>=0&&!g.ending){
    u.fxAt=t+rand(1.3,2.3);const b=g.boss,add=g.adds.find(x=>x.alive);
    if(u.role==='ranged'){if(!u.moving)spellFx({id:BOT_SPELL[u.look]},u,add&&u.id%2?add:b,true);}
    else if(u.role!=='healer'&&reach(u,b))spellFx({id:BOT_SPELL[u.look]},u,b,true);
  }
  c.beginPath();c.ellipse(u.x+3,u.y+5,r+1,r-2,0,0,TAU);c.fillStyle='rgba(0,0,0,.42)';c.fill();
  if(u.isPlayer){
    c.beginPath();c.arc(u.x,u.y,24,0,TAU);c.fillStyle=rgba(COL.call,.07);c.fill();c.lineWidth=2.5;c.strokeStyle=rgba(t<g.hitFlash?COL.danger:COL.call,.95);c.stroke();
    if(g.pcast){
      const k=clamp((t-g.pcast.start)/(g.pcast.end-g.pcast.start),0,1);
      c.save();c.translate(u.x,u.y);c.rotate(t*1.6);c.setLineDash([7,6]);c.beginPath();c.arc(0,0,31,0,TAU);c.lineWidth=2;c.strokeStyle=rgba(col,.35+.45*k);c.stroke();c.setLineDash([]);c.restore();
      c.beginPath();c.arc(u.x,u.y,31,-Math.PI/2,-Math.PI/2+TAU*k);c.lineWidth=3.5;c.strokeStyle=rgba(col,.95);c.stroke();
    }
    const aura=t<g.dmgBuff.until?COL.danger:t<g.fleetUntil?COL.ranged:t<g.speedUntil?WATER:null;
    if(aura)lit(c,()=>glow(c,u.x,u.y,34+3*Math.sin(t*9),aura,.4));
    if(g.dash&&t<g.dash.until)burst(u.x,u.y,2,col,40,.3,4);
  }
  if(u.hex)lit(c,()=>glow(c,u.x,u.y,r+14+2*Math.sin(t*6),COL.hex,.6));
  if(u.leech)drawLeech(c,u,r);
  c.save();c.translate(u.x,u.y);c.rotate(u.df);c.scale(sc,sc);drawFigure(c,u,t);c.restore();
  if(u.drUntil>t){
    const gr=c.createRadialGradient(u.x,u.y,r*.6,u.x,u.y,r+12);gr.addColorStop(0,rgba(COL.chalk,0));gr.addColorStop(1,rgba(COL.chalk,.3));
    c.beginPath();c.arc(u.x,u.y,r+12,0,TAU);c.fillStyle=gr;c.fill();c.lineWidth=2;c.strokeStyle=rgba(COL.chalk,.85);c.stroke();
  }
  let hn=0;for(const id in u.hots)hn++;
  if(hn)lit(c,()=>{for(let i=0;i<Math.min(3,hn+1);i++){const q=t*3+u.id+i*TAU/3;glow(c,u.x+Math.cos(q)*(r+4),u.y+Math.sin(q)*(r+4),4,COL.healer,.9);}});
  if(!u.isPlayer){
    c.font='500 11px Figtree,sans-serif';c.textAlign='center';c.fillStyle=rgba(COL.chalk,.72);c.fillText(u.name,u.x,u.y-r-9);
    c.fillStyle='rgba(0,0,0,.6)';c.fillRect(u.x-14,u.y+r+6,28,4);c.fillStyle=rgba(u.hp/u.maxHp<.35?COL.danger:COL.healer,.95);c.fillRect(u.x-14,u.y+r+6,28*u.hp/u.maxHp,4);
  }
  if(u.sunder){c.font='700 12px Figtree,sans-serif';c.textAlign='left';c.fillStyle=rgba(COL.tank,1);c.fillText('\u00d7'+u.sunder,u.x+r+7,u.y+5);}
  if(g.role==='healer'&&u===targetOf()&&!u.isPlayer){c.beginPath();c.arc(u.x,u.y,r+9,0,TAU);c.lineWidth=2;c.setLineDash([4,4]);c.strokeStyle=rgba(COL.call,.95);c.stroke();c.setLineDash([]);}
  if(g.mark&&g.mark.u===u&&t<g.mark.until){c.beginPath();c.moveTo(u.x,u.y-r-24);c.lineTo(u.x-7,u.y-r-36);c.lineTo(u.x+7,u.y-r-36);c.closePath();c.fillStyle=rgba(COL.safe,1);c.fill();}
}
