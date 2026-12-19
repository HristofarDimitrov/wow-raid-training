'use strict';
/* ================= ability icons =================
   One drawn icon per ability, 56 in all. Each is a framed tile on a 48-unit grid with the glyph centred on (0,0).
   Icons are painted onto <canvas data-ic="spec.ability"> elements, so no image files are needed. */
const IK='rgba(6,10,10,.9)',IF=[242,238,226];
const I_GOLD=[242,193,78],I_RED=[232,74,70],I_BLUE=[134,183,255],I_LEAF=[150,225,120],I_WATER=[130,214,255],I_LILAC=[214,196,255],I_WOOD=[158,118,78],I_STEEL=[196,204,210],I_FIRE=[255,150,60],I_SKIN=[232,200,165];
const B_STEEL=[52,82,128],B_NIGHT=[74,52,118],B_GREEN=[38,102,74],B_TEAL=[26,98,116],B_ROSE=[126,46,74],B_BLOOD=[122,44,34],B_VIOLET=[84,60,146],B_FOREST=[56,90,46],
  B_AMBER=[142,102,28],B_GREY=[70,84,92],B_SLATE=[42,60,70],B_WAR=[128,50,38];
const ic=col=>rgba(col,1);
function iLn(c,x0,y0,x1,y1,w,col){c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=w+2.2;c.strokeStyle=IK;c.stroke();c.lineWidth=w;c.strokeStyle=ic(col);c.stroke();}
function iInk(c,col){c.fillStyle=ic(col);c.fill();c.lineWidth=1.4;c.lineJoin='round';c.strokeStyle=IK;c.stroke();}
function iPoly(c,p,col){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();iInk(c,col);}
function iPath(c,fn,col){c.beginPath();fn();c.closePath();iInk(c,col);}
function iCirc(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,TAU);iInk(c,col);}
function iArc(c,x,y,r,a0,a1,w,col){c.lineCap='round';c.beginPath();c.arc(x,y,r,a0,a1);c.lineWidth=w+2.2;c.strokeStyle=IK;c.stroke();c.lineWidth=w;c.strokeStyle=ic(col);c.stroke();}
function iQ(c,x0,y0,cx,cy,x1,y1,w,col){c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(cx,cy,x1,y1);c.lineWidth=w+2.2;c.strokeStyle=IK;c.stroke();c.lineWidth=w;c.strokeStyle=ic(col);c.stroke();}
function iWave(c,y,w,col){c.lineCap='round';c.beginPath();c.moveTo(-13,y);c.bezierCurveTo(-5,y-9,5,y+9,13,y);c.lineWidth=w+2.2;c.strokeStyle=IK;c.stroke();c.lineWidth=w;c.strokeStyle=ic(col);c.stroke();}
function iRRp(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function iRR(c,x,y,w,h,r,col){iRRp(c,x,y,w,h,r);iInk(c,col);}
function iGlow(c,x,y,r,col,a){c.globalCompositeOperation='lighter';glow(c,x,y,r,col,a);c.globalCompositeOperation='source-over';}
function iStar(c,x,y,r,n,k,col){const p=[];for(let i=0;i<n*2;i++){const q=i*Math.PI/n-Math.PI/2,rr=i%2?r*k:r;p.push(x+Math.cos(q)*rr,y+Math.sin(q)*rr);}iPoly(c,p,col);}
function iPlus(c,x,y,r,w,col){iPoly(c,[x-w,y-r,x+w,y-r,x+w,y-w,x+r,y-w,x+r,y+w,x+w,y+w,x+w,y+r,x-w,y+r,x-w,y+w,x-r,y+w,x-r,y-w,x-w,y-w],col);}
function iDrop(c,x,y,s,col){iPath(c,()=>{c.moveTo(x,y-9*s);c.bezierCurveTo(x+9*s,y+2*s,x+6*s,y+9*s,x,y+9*s);c.bezierCurveTo(x-6*s,y+9*s,x-9*s,y+2*s,x,y-9*s);},col);}
function iSword(c,x0,y0,x1,y1,f,a){
  const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,gx=x0+ux*l*.26,gy=y0+uy*l*.26;
  iLn(c,gx,gy,x1,y1,3.4,f);iLn(c,x0,y0,gx,gy,2.6,a);iLn(c,gx-uy*5,gy+ux*5,gx+uy*5,gy-ux*5,2.4,a);
}
function iArrow(c,x0,y0,x1,y1,f,a){
  const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l;
  for(const k of[0,4])for(const s of[-1,1])iLn(c,x0+ux*(k+3.5),y0+uy*(k+3.5),x0+ux*k-s*uy*3.6,y0+uy*k+s*ux*3.6,1.3,a);
  iLn(c,x0,y0,x1-ux*4,y1-uy*4,1.8,f);
  iPoly(c,[x1,y1,x1-ux*8.5-uy*4.6,y1-uy*8.5+ux*4.6,x1-ux*8.5+uy*4.6,y1-uy*8.5-ux*4.6],f);
}
function iShield(c,x,y,s,f,a){
  iPath(c,()=>{c.moveTo(x-10*s,y-12*s);c.lineTo(x+10*s,y-12*s);c.lineTo(x+10*s,y+s);c.quadraticCurveTo(x+9*s,y+11*s,x,y+15*s);c.quadraticCurveTo(x-9*s,y+11*s,x-10*s,y+s);},f);
  if(a){c.beginPath();c.moveTo(x,y-11*s);c.lineTo(x,y+13*s);c.moveTo(x-9*s,y-3*s);c.lineTo(x+9*s,y-3*s);c.lineWidth=2.4*s;c.strokeStyle=ic(a);c.stroke();}
}
function iAxe(c,x0,y0,x1,y1,f,a,dbl){
  const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,hx=x1-ux*6,hy=y1-uy*6;
  iLn(c,x0,y0,x1,y1,2.8,a);
  for(const s of dbl?[1,-1]:[1]){
    const nx=-uy*s,ny=ux*s;
    iPath(c,()=>{c.moveTo(hx-ux*4,hy-uy*4);c.quadraticCurveTo(hx-ux*8+nx*7,hy-uy*8+ny*7,hx-ux*6+nx*12,hy-uy*6+ny*12);c.quadraticCurveTo(hx+ux+nx*9,hy+uy+ny*9,hx+ux*8+nx*11,hy+uy*8+ny*11);c.quadraticCurveTo(hx+ux*7+nx*5,hy+uy*7+ny*5,hx+ux*4,hy+uy*4);},f);
  }
}
function iSpeed(c,x,y,col){for(let i=-1;i<=1;i++)iLn(c,x,y+i*6,x-(9-Math.abs(i)*3),y+i*6,1.5,col);}
function iFlame(c,x,y,s,f,a){
  iPath(c,()=>{c.moveTo(x,y-14*s);c.bezierCurveTo(x+3*s,y-6*s,x+11*s,y-3*s,x+9*s,y+6*s);c.bezierCurveTo(x+8*s,y+13*s,x-8*s,y+13*s,x-9*s,y+6*s);c.bezierCurveTo(x-10*s,y+s,x-5*s,y-2*s,x-5*s,y-7*s);c.bezierCurveTo(x-2*s,y-5*s,x-s,y-9*s,x,y-14*s);},f);
  c.beginPath();c.moveTo(x,y-3*s);c.bezierCurveTo(x+5*s,y+2*s,x+5*s,y+10*s,x,y+10*s);c.bezierCurveTo(x-5*s,y+10*s,x-4*s,y+3*s,x,y-3*s);c.fillStyle=ic(a);c.fill();
}
const iHead=(c,ex,ey,tx,ty,col)=>iPoly(c,[ex+tx*6.5,ey+ty*6.5,ex+ty*4.6,ey-tx*4.6,ex-ty*4.6,ey+tx*4.6],col);
const iDark=bg=>mixc(bg,[0,0,0],.5);

const ICONS={
  /* ---- Bulwark ---- */
  'bulwark.hammer':{bg:B_STEEL,d(c){iLn(c,-11,13,3,-1,3,I_WOOD);c.save();c.translate(6,-6);c.rotate(-Math.PI/4);iRR(c,-10,-6,20,12,2,I_STEEL);c.restore();}},
  'bulwark.slam':{bg:[44,66,118],d(c){iShield(c,-3,0,.95,I_STEEL,I_BLUE);iStar(c,11,-10,8,4,.32,I_GOLD);}},
  'bulwark.guard':{bg:B_GREY,d(c){iShield(c,0,-1,1.12,I_BLUE,IF);}},
  'bulwark.bastion':{bg:B_AMBER,d(c){iPoly(c,[-10,14,-10,-6,-13,-6,-13,-14,-8,-14,-8,-10,-3,-10,-3,-14,3,-14,3,-10,8,-10,8,-14,13,-14,13,-6,10,-6,10,14],I_STEEL);iPlus(c,0,4,6,2.1,I_LEAF);}},
  'bulwark.kick':{bg:B_AMBER,d(c){iSpeed(c,-8,0,IF);c.save();c.translate(5,0);c.rotate(.28);iShield(c,0,-1,.9,I_STEEL,I_BLUE);c.restore();}},
  'bulwark.taunt':{bg:B_WAR,d(c){iPoly(c,[-14,-3.5,-14,3.5,-6,3.5,2,10,2,-10,-6,-3.5],IF);iArc(c,3,0,7,-.9,.9,2,I_GOLD);iArc(c,3,0,12.5,-.9,.9,2,I_GOLD);}},
  'bulwark.dash':{bg:B_SLATE,d(c){[-12,-4,4].forEach((x,i)=>iPoly(c,[x,-10,x+5,-10,x+11,0,x+5,10,x,10,x+6,0],i===2?I_GOLD:IF));}},
  /* ---- Wraithguard ---- */
  'wraith.rend':{bg:B_NIGHT,d(c){for(const x of[-12,-4,4])iQ(c,x,-13,x+8,-2,x+3,13,3.2,I_LILAC);}},
  'wraith.reap':{bg:[58,40,104],d(c){iLn(c,-9,14,7,-9,2.6,I_WOOD);iPath(c,()=>{c.moveTo(8,-11);c.quadraticCurveTo(-5,-19,-15,-5);c.quadraticCurveTo(-4,-11,5,-4);},I_STEEL);}},
  'wraith.siphon':{bg:[36,88,66],d(c){iGlow(c,0,0,20,I_LEAF,.35);iPath(c,()=>{c.moveTo(0,13);c.bezierCurveTo(-18,0,-10,-15,0,-5);c.bezierCurveTo(10,-15,18,0,0,13);},I_RED);iPlus(c,10,-10,4.6,1.6,I_LEAF);}},
  'wraith.veil':{bg:[60,56,98],d(c,bg){iCirc(c,-2,1,12.5,IF);c.beginPath();c.arc(4.5,-3,10.5,0,TAU);c.fillStyle=ic(iDark(bg));c.fill();iStar(c,10,9,3.4,4,.4,I_GOLD);iStar(c,13,-11,2.4,4,.4,I_GOLD);}},
  'wraith.kick':{bg:B_AMBER,d(c){iPath(c,()=>c.ellipse(0,3,12,6,0,0,TAU),[224,96,116]);iLn(c,-11,3,11,3,1,[120,40,56]);iLn(c,0,-14,0,11,3.6,IF);}},
  'wraith.taunt':{bg:B_WAR,d(c){iPath(c,()=>{c.moveTo(-15,0);c.quadraticCurveTo(0,-14,15,0);c.quadraticCurveTo(0,14,-15,0);},IF);iCirc(c,0,0,6,COL.hex);iCirc(c,0,0,2.4,[10,14,14]);}},
  'wraith.dash':{bg:[40,40,72],d(c){c.globalAlpha=.4;iPoly(c,[-8,-6,-1,4,-8,14,-15,4],I_LILAC);c.globalAlpha=.7;iPoly(c,[-1,-10,6,0,-1,10,-8,0],I_LILAC);c.globalAlpha=1;iPoly(c,[7,-14,14,-4,7,6,0,-4],IF);}},
  /* ---- Mender ---- */
  'mender.mend':{bg:B_GREEN,d(c){iGlow(c,0,0,21,I_LEAF,.5);iPlus(c,0,0,12.5,4.4,IF);}},
  'mender.surge':{bg:[28,118,88],d(c){iGlow(c,0,0,20,IF,.3);iStar(c,0,0,15,8,.45,IF);iCirc(c,0,0,3.8,I_GOLD);}},
  'mender.bloom':{bg:[34,92,58],d(c){for(let i=0;i<5;i++){const q=i*TAU/5-Math.PI/2;iCirc(c,Math.cos(q)*8.5,Math.sin(q)*8.5,5.8,[244,172,204]);}iCirc(c,0,0,4.4,I_GOLD);}},
  'mender.rally':{bg:B_AMBER,d(c){iLn(c,-10,14,-10,-14,2.4,I_WOOD);iPoly(c,[-10,-13,13,-13,7,-6,13,1,-10,1],IF);iPlus(c,-1,-6,4.2,1.5,B_GREEN);}},
  'mender.ward':{bg:B_GREY,d(c){iPoly(c,[0,-14,12.1,-7,12.1,7,0,14,-12.1,7,-12.1,-7],[204,224,238]);iCirc(c,0,0,4.6,COL.healer);}},
  'mender.cleanse':{bg:[56,116,128],d(c){iStar(c,-3,2,12,4,.28,IF);iStar(c,9,-9,6,4,.28,I_GOLD);iStar(c,9,10,4,4,.28,IF);}},
  'mender.dash':{bg:B_SLATE,d(c){iPath(c,()=>{c.moveTo(-13,13);c.quadraticCurveTo(-11,-9,11,-14);c.quadraticCurveTo(8,7,-13,13);},IF);c.beginPath();c.moveTo(-13,13);c.lineTo(6,-9);c.lineWidth=1.2;c.strokeStyle=IK;c.stroke();}},
  /* ---- Tidecaller ---- */
  'tide.ripple':{bg:B_TEAL,d(c){iArc(c,0,0,14,0,TAU,1.6,I_WATER);iArc(c,0,0,8.5,0,TAU,2,I_WATER);iCirc(c,0,0,3.4,IF);}},
  'tide.swell':{bg:[24,80,128],d(c){iPath(c,()=>{c.moveTo(-15,11);c.quadraticCurveTo(-13,-13,4,-12);c.quadraticCurveTo(14,-10,12,0);c.quadraticCurveTo(8,-6,2,-3);c.quadraticCurveTo(-3,1,3,11);},I_WATER);iCirc(c,10,2,2.6,IF);iLn(c,-15,14,13,14,1.6,IF);}},
  'tide.well':{bg:[28,106,100],d(c){iQ(c,0,6,-2,-14,-10,-2,2,I_WATER);iQ(c,0,6,2,-14,10,-2,2,I_WATER);iLn(c,0,6,0,-13,2,I_WATER);iPath(c,()=>{c.moveTo(-13,6);c.lineTo(13,6);c.quadraticCurveTo(10,14,0,14);c.quadraticCurveTo(-10,14,-13,6);},I_STEEL);}},
  'tide.downpour':{bg:[40,68,112],d(c){for(const x of[-7,0,7])iLn(c,x,5,x-3,14,1.8,I_WATER);iCirc(c,-7,-4,6,IF);iCirc(c,8,-3,5.4,IF);iCirc(c,1,-8,7.4,IF);c.fillStyle=ic(IF);c.fillRect(-8,-6,17,7);}},
  'tide.ward':{bg:[58,88,100],d(c){iWave(c,-9,2.4,IF);iWave(c,0,2.4,I_WATER);iWave(c,9,2.4,IF);}},
  'tide.cleanse':{bg:[46,116,138],d(c){for(const[x,y,r]of[[-4,3,8.5],[8,-7,5.2],[8,9,3.6]]){iCirc(c,x,y,r,I_WATER);c.beginPath();c.arc(x,y,r*.55,Math.PI,Math.PI*1.5);c.lineWidth=1.5;c.strokeStyle=ic(IF);c.stroke();}}},
  'tide.dash':{bg:B_SLATE,d(c){iArc(c,0,0,10.5,-2.7,1.2,2.6,I_WATER);iHead(c,3.8,9.8,-.93,.36,I_WATER);iLn(c,-15,-2,-8,-2,1.5,IF);iLn(c,-14,4,-9,4,1.5,IF);}},
  /* ---- Duelist ---- */
  'duelist.slash':{bg:B_ROSE,d(c){iQ(c,-12,-6,2,-12,13,2,1.6,[244,172,204]);iSword(c,-11,12,12,-12,IF,I_GOLD);}},
  'duelist.twin':{bg:[108,40,92],d(c){iSword(c,-11,12,11,-12,IF,I_GOLD);iSword(c,11,12,-11,-12,IF,I_GOLD);}},
  'duelist.coup':{bg:[148,58,38],d(c){iStar(c,0,10,8,4,.34,I_GOLD);iSword(c,0,-15,0,9,IF,I_GOLD);}},
  'duelist.frenzy':{bg:[150,38,50],d(c){for(let i=0;i<3;i++){c.save();c.rotate(i*TAU/3);iPath(c,()=>{c.moveTo(0,0);c.quadraticCurveTo(13,-4,10,-16);c.quadraticCurveTo(4,-8,0,0);},IF);c.restore();}iCirc(c,0,0,3,I_GOLD);}},
  'duelist.kick':{bg:B_AMBER,d(c){iSpeed(c,-9,0,IF);iRR(c,-6,-8,17,15,4.5,I_SKIN);iRR(c,-8,0,10,7.5,3.4,I_SKIN);for(const x of[-1,3.5,8]){c.beginPath();c.moveTo(x,-8);c.lineTo(x,-3);c.lineWidth=1.1;c.strokeStyle=IK;c.stroke();}}},
  'duelist.guard':{bg:B_GREY,d(c){iLn(c,15,-14,4,-3,1.6,I_RED);iLn(c,4,-3,15,6,1.6,I_RED);iSword(c,-11,13,9,-11,IF,I_GOLD);iStar(c,4,-3,6,4,.3,I_GOLD);}},
  'duelist.dash':{bg:B_SLATE,d(c){iSpeed(c,-8,6,IF);iSword(c,-8,5,15,-7,IF,I_GOLD);}},
  /* ---- Reaver ---- */
  'reaver.hew':{bg:B_BLOOD,d(c){iAxe(c,-9,14,7,-10,I_STEEL,I_WOOD,false);}},
  'reaver.crush':{bg:[100,50,30],d(c){iLn(c,0,-2,0,-15,3,I_WOOD);iRR(c,-11,-3,22,12,2.5,I_STEEL);iLn(c,-14,15,-7,12,1.4,I_GOLD);iLn(c,14,15,7,12,1.4,I_GOLD);iLn(c,0,16,0,12.5,1.4,I_GOLD);}},
  'reaver.rampage':{bg:[150,34,30],d(c){iAxe(c,-11,13,8,-9,I_STEEL,I_WOOD,true);iAxe(c,11,13,-8,-9,I_STEEL,I_WOOD,true);}},
  'reaver.frenzy':{bg:[138,28,40],d(c){iDrop(c,0,0,1.5,I_RED);c.beginPath();c.moveTo(-7,4);c.lineTo(-3,4);c.lineTo(-1,-2);c.lineTo(2,9);c.lineTo(4,4);c.lineTo(7,4);c.lineWidth=1.7;c.lineJoin='round';c.strokeStyle=ic(IF);c.stroke();}},
  'reaver.kick':{bg:B_AMBER,d(c){iQ(c,-9,-3,-17,-5,-14,-14,2.8,IF);iQ(c,9,-3,17,-5,14,-14,2.8,IF);iPath(c,()=>{c.moveTo(-9,10);c.lineTo(-9,0);c.quadraticCurveTo(-9,-10,0,-10);c.quadraticCurveTo(9,-10,9,0);c.lineTo(9,10);c.lineTo(3,10);c.lineTo(3,2);c.lineTo(-3,2);c.lineTo(-3,10);},I_STEEL);}},
  'reaver.guard':{bg:B_GREY,d(c){iRR(c,-9.5,-14,19,28,3.5,I_STEEL);iLn(c,-9,0,9,0,2,I_RED);for(const[x,y]of[[-6,-10],[6,-10],[-6,10],[6,10]]){c.beginPath();c.arc(x,y,1.3,0,TAU);c.fillStyle=IK;c.fill();}}},
  'reaver.dash':{bg:B_SLATE,d(c){iLn(c,4,15,17,15,1.6,I_GOLD);iQ(c,-13,11,0,-19,11,6,2.4,IF);iHead(c,11,6,.42,.91,IF);}},
  /* ---- Arcanist ---- */
  'arcanist.bolt':{bg:B_VIOLET,d(c){iGlow(c,6,-6,16,COL.ranged,.6);iPoly(c,[-14,14,0,-10,10,0],[176,146,240]);iCirc(c,6,-6,7.4,[232,220,255]);}},
  'arcanist.ignite':{bg:[150,70,22],d(c){iGlow(c,0,4,20,I_FIRE,.45);iFlame(c,0,1,1.05,I_FIRE,[255,228,120]);}},
  'arcanist.lance':{bg:[58,48,150],d(c){iGlow(c,0,0,20,I_LILAC,.45);iPoly(c,[5,-15,-8,2,-1,2,-5,15,9,-3,2,-3,9,-15],[240,228,255]);}},
  'arcanist.fleet':{bg:[48,88,130],d(c){iPath(c,()=>{c.moveTo(-13,9);c.quadraticCurveTo(-13,-10,11,-14);c.quadraticCurveTo(6,-8,11,-7);c.quadraticCurveTo(3,-4,8,-1);c.quadraticCurveTo(0,0,4,5);c.quadraticCurveTo(-4,5,-13,9);},IF);iLn(c,-13,14,-4,14,1.5,I_LILAC);iLn(c,-10,10.5,-3,10.5,1.2,I_LILAC);}},
  'arcanist.kick':{bg:B_AMBER,d(c){iPoly(c,[-6,4,-10,14,2,5],IF);iRR(c,-13,-12,26,18,5.5,IF);iLn(c,-5,-8,5,2,2.3,I_RED);iLn(c,5,-8,-5,2,2.3,I_RED);}},
  'arcanist.guard':{bg:[68,68,112],d(c){iGlow(c,0,8,20,I_LILAC,.4);iPath(c,()=>{c.moveTo(-14,11);c.arc(0,11,14,Math.PI,0);},[196,178,250]);c.beginPath();c.arc(0,11,8,Math.PI,0);c.moveTo(0,-3);c.lineTo(0,11);c.moveTo(-10,1);c.lineTo(-4,11);c.moveTo(10,1);c.lineTo(4,11);c.lineWidth=1.1;c.strokeStyle='rgba(6,10,10,.55)';c.stroke();}},
  'arcanist.dash':{bg:[44,44,86],d(c){iCirc(c,-13,13,1.7,I_LILAC);iCirc(c,-8,8,2.5,I_LILAC);iGlow(c,4,-4,16,I_LILAC,.5);iStar(c,4,-4,13,4,.26,IF);}},
  /* ---- Longshot ---- */
  'longshot.quick':{bg:B_FOREST,d(c){iArrow(c,-12,12,13,-13,IF,I_GOLD);}},
  'longshot.barbed':{bg:[110,48,40],d(c){iArrow(c,-12,12,13,-13,IF,I_RED);iLn(c,1,-1,6,1,1.3,IF);iLn(c,1,-1,-1,-6,1.3,IF);iDrop(c,9,10,.52,I_RED);iDrop(c,-9,-8,.38,I_RED);}},
  'longshot.aimed':{bg:[46,82,70],d(c){iArc(c,0,0,10.5,0,TAU,2,IF);for(let i=0;i<4;i++){const q=i*Math.PI/2;iLn(c,Math.cos(q)*7,Math.sin(q)*7,Math.cos(q)*15,Math.sin(q)*15,2,IF);}iCirc(c,0,0,2.8,I_RED);}},
  'longshot.volley':{bg:[72,100,38],d(c){for(const o of[-9,0,9])iArrow(c,o-4,-13,o+4,13,IF,I_GOLD);}},
  'longshot.kick':{bg:B_AMBER,d(c){iArc(c,4,-4,8.5,0,TAU,2,[224,184,120]);iArrow(c,-13,13,11,-11,IF,I_RED);}},
  'longshot.guard':{bg:B_GREY,d(c){iLn(c,15,-15,7,-7,1.8,I_RED);iArc(c,-2,3,11.5,-2.5,.2,2.4,I_BLUE);iHead(c,9.3,5.3,-.2,.98,I_BLUE);iCirc(c,-2,3,4.6,IF);}},
  'longshot.dash':{bg:B_SLATE,d(c){iArc(c,0,1,10.5,-.3,4.2,2.6,IF);iHead(c,-5.1,-8.2,.87,-.49,IF);}},
  _:{bg:B_SLATE,d(c){iCirc(c,0,0,8,IF);}},
};
const iconCache={};
function drawIconTile(c,key,px){
  const d=ICONS[key]||ICONS._,bg=d.bg,s=px/48;
  c.save();c.scale(s,s);
  iRRp(c,1,1,46,46,7);
  let gr=c.createLinearGradient(0,0,48,48);gr.addColorStop(0,ic(mixc(bg,[255,255,255],.22)));gr.addColorStop(.55,ic(bg));gr.addColorStop(1,ic(mixc(bg,[0,0,0],.55)));
  c.fillStyle=gr;c.fill();
  c.save();c.clip();
  iGlow(c,14,10,30,[255,255,255],.16);
  gr=c.createRadialGradient(24,24,12,24,24,35);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=gr;c.fillRect(0,0,48,48);
  c.translate(24,24);d.d(c,bg);
  c.restore();
  iRRp(c,1,1,46,46,7);c.lineWidth=2;c.strokeStyle='rgba(6,10,10,.95)';c.stroke();
  iRRp(c,2.7,2.7,42.6,42.6,5.6);c.lineWidth=1;c.strokeStyle='rgba(255,255,255,.2)';c.stroke();
  c.restore();
}
function iconCanvas(key){
  if(!iconCache[key]){const cvs=document.createElement('canvas');cvs.width=cvs.height=112;drawIconTile(cvs.getContext('2d'),key,112);iconCache[key]=cvs;}
  return iconCache[key];
}
/* Paint every <canvas data-ic="spec.ability"> under root. */
function paintIcons(root){
  for(const el of root.querySelectorAll('canvas[data-ic]')){
    const c=el.getContext('2d');c.clearRect(0,0,el.width,el.height);c.imageSmoothingQuality='high';c.drawImage(iconCanvas(el.dataset.ic),0,0,el.width,el.height);
  }
}
