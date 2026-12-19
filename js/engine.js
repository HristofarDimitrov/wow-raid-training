'use strict';
/* ================= game state ================= */
let g=null,raf=0,lastTs=0;
const keys=new Set();
const aliveUnits=f=>g.units.filter(u=>u.alive&&(!f||f(u)));
const amp=u=>(1+.35*(u.sunder||0))*(g.boss.stoked?1.3:1);
const prog=e=>clamp((g.t-e.start)/Math.max(.001,e.end-e.start),0,1);
const T=s=>s*g.diff.tele*(g.tune?g.tune.warn:1);
/* Tuning from the fight builder. The row a mechanic came from travels with every effect and cast it creates,
   so its damage, size, warning time, count and label apply wherever that mechanic's code runs. */
function tuneOf(r){return{mech:r.mech,dmg:(+r.dmg||100)/100,size:(+r.size||100)/100,warn:(+r.warn||100)/100,count:+r.count>0?Math.round(+r.count):0,label:r.label||''};}
function tuned(tn,fn){const prev=g.tune;g.tune=tn||null;try{return fn();}finally{g.tune=prev;}}
const Z=r=>r*(g.tune?g.tune.size:1);
const N=n=>g.tune&&g.tune.count?g.tune.count:n;
/* Fights can rename mechanics. Text that mentions a mechanic by its built-in name is rewritten on the way out. */
const MECH_ALIAS={adds:['Shardling'],soak:['Rift Pool']};
function buildLabels(enc){
  const labels={},pairs=[];
  for(const r of enc.rows)if(r.label&&MECHS[r.mech]&&!labels[r.mech])labels[r.mech]=r.label;
  g.labels=labels;g.relab=null;
  if(!enc.rows.some(r=>r.label))return;
  for(const id in MECHS)for(const nm of[MECHS[id].name,...(MECH_ALIAS[id]||[])])pairs.push([nm,id]);
  pairs.sort((a,b)=>b[0].length-a[0].length);
  g.relab={re:new RegExp('\\b('+pairs.map(p=>p[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b','g'),ids:Object.fromEntries(pairs)};
}
function mechName(id){const tn=g.tune;return tn&&tn.mech===id&&tn.label?tn.label:(g.labels&&g.labels[id])||MECHS[id].name;}
function relabel(s){return g.relab&&s?String(s).replace(g.relab.re,m=>mechName(g.relab.ids[m])):s;}
/* Exact times for a row, if it has a list instead of a repeat timer. */
function rowTimes(r){return Array.isArray(r.times)&&r.times.length?r.times.map(Number).filter(Number.isFinite).sort((a,b)=>a-b):null;}
const enemy=()=>g.target&&g.target.alive?g.target:g.boss;
const reach=(u,e)=>dist(u.x,u.y,e.x,e.y)<=e.r+REACH;
const hasGuard=()=>g.spec.abil.some(a=>a.u==='guard'||a.dr);
const isDps=()=>g.role==='melee'||g.role==='ranged';

function addFx(e){
  e.start=g.t;e.oops=new Set();e.tune=g.tune;
  for(const u of g.units)if(!u.isPlayer&&Math.random()<g.pFail)e.oops.add(u);
  g.fx.push(e);return e;
}
function later(delay,fn){g.fx.push({start:g.t,end:g.t+delay,oops:new Set(),tune:g.tune,fire:fn});}
function flash(drawFn){g.fx.push({start:g.t,end:g.t+.25,oops:new Set(),draw(c){c.save();c.globalAlpha=1-prog(this);drawFn(c);c.restore();}});}
function float(x,y,text,col){g.floats.push({x,y,text,col:col||'chalk',t:g.t});}
function log(kind,text){text=relabel(text);g.log.push({t:Math.max(0,g.t),kind,text});if(kind!=='info')g.feed={text,kind,until:g.t+3.2};}
function record(mech,ok,note){
  const m=g.stats.mech[mech]||(g.stats.mech[mech]={seen:0,ok:0});
  m.seen++;if(ok)m.ok++;
  if(!ok)log('bad',note||('Failed '+mechName(mech)));else if(note)log('good',note);
}
function callout(text,sub,tone){g.callout={text:relabel(text),sub:relabel(sub||''),tone:tone||'info',until:g.t+2.6};sfx(tone||'info');}
function applyDR(u,amt,dur){
  const t=g.t;
  if(u.drUntil>t){u.drAmt=Math.max(u.drAmt,amt);u.drUntil=Math.max(u.drUntil,t+dur);}else{u.drAmt=amt;u.drUntil=t+dur;}
}
function hurt(u,amt,src,avoidable,quiet){
  if(!u.alive||(g.ending&&g.ending.kind==='kill'))return;
  if(u.drUntil>g.t)amt*=1-u.drAmt;
  if(g.tune)amt*=g.tune.dmg;
  amt=Math.round(amt*g.diff.dmg);u.hp-=amt;
  if(u.isPlayer){
    g.stats.taken+=amt;if(avoidable)g.stats.avoid+=amt;
    if(!quiet||amt>=20){g.hitFlash=g.t+.3;g.shake=Math.min(14,g.shake+amt*.18);sfx('ouch');}
  }
  if(!quiet&&(u.isPlayer||amt>=25))float(u.x,u.y-24,'-'+amt,u.isPlayer?'danger':'dim');
  if(u.hp<=0){
    u.hp=0;u.alive=false;u.hex=null;u.leech=null;u.hots={};
    log(u.isPlayer?'bad':'info',(u.isPlayer?'You':u.name)+' died to '+src);
    burst(u.x,u.y,12,COL[u.role],140,.6,3);
    if(u.isPlayer){g.deathBy=relabel(src);sfx('death');}
    if(g.aggro===u)pickAggro();
  }
}
function heal(u,amt,src,quiet){
  if(!u.alive)return;
  // a Leech Mark swallows healing first; what it swallows still counts as healing done
  const le=leechEat(u,amt,src);amt=le.pass;
  const eff=Math.min(amt,u.maxHp-u.hp);u.hp+=eff;
  if(!src)return;
  src.healDone+=eff+le.eat;
  if(src.isPlayer){g.stats.heal+=eff+le.eat;g.stats.over+=amt-eff;if(!quiet&&eff+le.eat>=1)float(u.x,u.y-24,(le.eat&&!eff?'absorbed ':'+')+Math.round(eff+le.eat),le.eat&&!eff?'dim':'healer');}
}
function setAggro(u){
  const b=g.boss,old=g.aggro;
  if(u&&!u.isPlayer&&u.role==='tank'){
    const src=old&&old.alive?old:u,ang=Math.atan2(src.y-b.y,src.x-b.x);
    g.tankSpot={x:b.x+Math.cos(ang)*84,y:b.y+Math.sin(ang)*84};
  }
  g.aggro=u;
}
function pickAggro(){setAggro(g.units.find(u=>u.alive&&u.role==='tank')||pick(aliveUnits())||null);}
function clampArena(u){
  const d=Math.hypot(u.x,u.y);
  if(d>ARENA_R-14){u.x*=(ARENA_R-14)/d;u.y*=(ARENA_R-14)/d;}
  const b=g.boss,bd=dist(u.x,u.y,b.x,b.y),min=BOSS_R+16;
  if(bd<min){
    if(bd<1){u.y+=min;}else{u.x=b.x+(u.x-b.x)/bd*min;u.y=b.y+(u.y-b.y)/bd*min;}
  }
}
function bossCast(c){c.dur=T(c.dur);c.tune=g.tune;c.name=relabel(c.name);g.castQueue.push(c);}
function raidCentroid(){
  let x=0,y=0,n=0;for(const u of g.units)if(u.alive&&u.role!=='tank'){x+=u.x;y+=u.y;n++;}
  return n?{x:x/n,y:y/n}:{x:0,y:0};
}

/* ================= start ================= */
function armPhase(idx,base){
  for(const s of g.sched){
    const r=s.r,first=s.list?s.list[0]:Math.max(0,+r.first||0);
    if(r.phase===-2){if(idx===0){s.hp=clamp(+r.hp||50,1,99);s.next=Infinity;s.on=true;}continue;}   // fires once, on boss health
    const mine=r.phase<0?idx===0:r.phase===idx;
    if(mine){s.base=base;s.i=0;s.next=base+first;s.on=true;}
    else if(r.phase>=0)s.on=false;
  }
}
function fireRow(s){
  tuned(s.tune,()=>{MECHS[s.r.mech].start();});bossGesture(s.r.mech);
  if(s.r.note)g.feed={text:s.r.note,kind:'note',until:g.t+4.5};
}
/* Share of the fight the bot raid spends hitting the boss, so "kill time" stays honest for any mix of mechanics.
   Costs are seconds of raid damage lost per occurrence, measured from simulated pulls. */
const UPTIME_COST={swirls:.5,breath:.1,ring:1.3,beams:.4,spread:1.1,stack:2.3,soak:.9,wisp:.7,pool:2,adds:6};
function raidUptime(enc){
  let loss=0;const ph=enc.phases;
  for(const r of enc.rows){
    const c=UPTIME_COST[r.mech];if(!c)continue;
    const share=r.phase<0?1:ph[r.phase]?(ph[r.phase].hp-(ph[r.phase+1]?ph[r.phase+1].hp:0))/100:0,list=rowTimes(r);
    if(r.phase===-2)loss+=c/enc.length;
    else if(list)loss+=share?c*list.length/enc.length:0;
    else loss+=+r.every>0?c*share/Math.max(2,+r.every):(share?c/enc.length:0);
  }
  return clamp(1-loss,.45,1);
}
function startFight(){
  const enc=currentEnc(),spec=SPECS[S.spec]||SPECS.duelist,size=+S.size===20?20:10,c=raidComp(size);
  g={t:-3,enc,spec,role:spec.role,size,units:[],fx:[],floats:[],parts:[],shots:[],swings:[],beams:[],spells:[],log:[],cast:null,castQueue:[],castGap:0,adds:[],target:null,wave:null,
    stats:{mech:{},taken:0,avoid:0,dmg:0,pot:0,heal:0,over:0,active:0,fight:0,cancels:0},
    cds:{},procs:{},res:spec.res.start||0,gcdUntil:-9,pcast:null,queued:null,fleetUntil:-9,speedUntil:-9,dmgBuff:{until:-9,mult:1},dash:null,slash:null,
    sel:null,hover:null,kickTurn:0,phase:0,swing:0,over:false,paused:false,ending:null,deathBy:'',lastCount:9,
    diff:DIFFS[S.diff]||DIFFS.standard,pFail:{learning:.1,steady:.03,flawless:0}[S.skill]??.03,pace:+S.pace||1,
    callout:null,feed:null,swapReq:null,hitFlash:-9,shake:0,hudT:0,back:Math.PI/2,tankSpot:{x:0,y:-84},spotT:0,nMelee:c.melee,cam:null,bossSwing:-9};
  g.boss={boss:true,name:enc.name,x:0,y:0,r:BOSS_R,alive:true,face:-Math.PI/2,faceLock:null,hp:1,maxHp:1,dot:null,stoked:false,moving:false,gestAt:-99,gestKind:null,gestCol:null,relAt:-99,relKind:null,stagAt:-99,swingN:0,deadAt:null,blown:false,shell:null};
  const names=shuffle(NAMES);let id=0,placed=false,rate=0;
  for(const role of ['tank','healer','melee','ranged'])for(let i=0;i<c[role];i++){
    const isP=!placed&&role===spec.role;if(isP)placed=true;
    const hp=isP?spec.hp:ROLEMETA[role].hp;
    const u={id,name:isP?'You':names[id],role,isPlayer:isP,x:0,y:0,slot:i,anchor:role==='ranged'||role==='healer'?anchorFor(role,i,c[role]):null,
      maxHp:hp,hp,alive:true,moving:false,react:rand(.25,.7),skill:rand(.88,1.08),drUntil:-9,drAmt:0,sunder:0,sunderUntil:0,hex:null,hots:{},
      off:{x:rand(-26,26),y:rand(-26,26)},healAt:rand(0,1.3),dir:{x:0,y:-1},face:-Math.PI/2,dmgDone:0,healDone:0,fxAt:rand(0,2),steer:id%2?1:-1,esc:null};
    id++;g.units.push(u);if(isP)g.player=u;
    if(!isP)rate+=role==='tank'?.4*u.skill:role==='healer'?0:u.skill;
  }
  rate+=spec.role==='tank'?.4:spec.role==='healer'?0:1;
  g.rate=rate;g.tune=null;
  g.boss.maxHp=g.boss.hp=enc.length*rate*raidUptime(enc);
  g.enrageAt=enc.length*1.3;
  g.aggro=spec.role==='tank'?g.player:g.units.find(u=>u.role==='tank');
  for(const u of g.units){const h=homeOf(u);u.x=h.x;u.y=h.y;}
  g.cam={x:g.player.x,y:g.player.y};
  g.sched=enc.rows.filter(r=>MECHS[r.mech]).map(r=>({r,next:Infinity,on:false,tune:tuneOf(r),list:rowTimes(r),i:0,base:0,hp:0}));
  buildLabels(enc);
  armPhase(0,0);
  buildFloor(enc);buildHud();
  $('#setup').hidden=true;$('#game').hidden=false;document.body.classList.add('playing');$('#overlay').hidden=true;
  keys.clear();resize();lastTs=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
}
function frame(ts){
  raf=requestAnimationFrame(frame);
  const dt=clamp((ts-lastTs)/1000,0,.05);lastTs=ts;
  if(g&&!g.paused&&!g.over)update(dt*g.pace);
  if(g){render(dt);hud();}
}

/* ================= positions ================= */
function homeOf(u){
  const b=g.boss;
  if(u.role==='tank'){
    const a=g.aggro;
    if(a===u||!a)return g.tankSpot;
    const ang=Math.atan2(a.y-b.y,a.x-b.x)+1.45;
    return{x:b.x+Math.cos(ang)*122,y:b.y+Math.sin(ang)*122};
  }
  if(u.role==='melee'){
    const n=g.nMelee,span=Math.min(2,.34*(n-1)),ang=g.back+(n>1?(u.slot/(n-1)-.5)*span:0);
    return{x:b.x+Math.cos(ang)*110,y:b.y+Math.sin(ang)*110};
  }
  const h=u.anchor,d=dist(h.x,h.y,b.x,b.y),min=u.role==='ranged'?230:190;
  if(d>=min&&d<=340)return h;
  // too close, or the boss has been dragged away: keep within casting distance of it
  const ang=d>1?Math.atan2(h.y-b.y,h.x-b.x):g.back,want=d<min?min:330;
  let x=b.x+Math.cos(ang)*want,y=b.y+Math.sin(ang)*want;const r=Math.hypot(x,y);
  if(r>ARENA_R-30){x*=(ARENA_R-30)/r;y*=(ARENA_R-30)/r;}
  return{x,y};
}
/* A bot tank holding the boss drags it out of fire by choosing a new place to stand. */
function updateTankSpot(){
  const b=g.boss,pools=g.fx.filter(e=>e.pool);
  if(!pools.length)return;
  const bad=(x,y,m)=>pools.some(e=>dist(x,y,e.x,e.y)<88+m);
  if(!bad(b.x,b.y,20)&&!bad(g.tankSpot.x,g.tankSpot.y,24))return;
  const rc=raidCentroid();let best=null,bs=1e9;
  for(let k=0;k<16;k++)for(const r of[150,220,290]){
    const a=k*TAU/16,qx=b.x+Math.cos(a)*r,qy=b.y+Math.sin(a)*r;
    if(Math.hypot(qx,qy)>ARENA_R-150||bad(qx,qy,34))continue;
    const tx=qx+Math.cos(a)*84,ty=qy+Math.sin(a)*84;
    if(bad(tx,ty,26))continue;
    const s=r-.25*dist(tx,ty,rc.x,rc.y);
    if(s<bs){bs=s;best={x:tx,y:ty};}
  }
  if(best)g.tankSpot=best;
}

/* ================= update ================= */
function update(dt){
  g.t+=dt;const t=g.t,p=g.player,b=g.boss;
  if(t<0){
    const n=Math.ceil(-t);g.callout={text:'Pull in '+n,sub:'Get to your position',tone:'info',until:t+.2};
    if(n!==g.lastCount){g.lastCount=n;sfx('tick');}
  }else{
    if(g.lastCount){g.lastCount=0;sfx('pull');}
    const ph=g.enc.phases,pct=100*b.hp/b.maxHp;
    while(ph[g.phase+1]&&pct<=ph[g.phase+1].hp){g.phase++;armPhase(g.phase,t);callout(ph[g.phase].name,'Phase '+(g.phase+1),'info');}
    if(!(g.ending&&g.ending.kind==='kill'))for(const s of g.sched){
      if(s.hp){if(s.on&&pct<=s.hp){s.on=false;fireRow(s);}continue;}
      while(s.on&&t>=s.next){
        fireRow(s);
        if(s.list){s.i++;if(s.i<s.list.length)s.next=s.base+s.list[s.i];else s.on=false;}
        else if(+s.r.every>0)s.next+=+s.r.every;else s.on=false;
      }
    }
    bossUpdate(dt);addsUpdate(dt);
  }
  playerUpdate(dt);
  for(const u of g.units)if(!u.isPlayer)botUpdate(u,dt);
  for(const u of g.units){
    if(!u.alive)continue;
    if(u.sunder&&t>=u.sunderUntil)u.sunder=0;
    for(const id in u.hots){const h=u.hots[id];if(t>=h.until)delete u.hots[id];else heal(u,h.hps*dt,p,true);}
    if(u.leech)tuned(u.leech.tune,()=>leechUpdate(u,t));if(!u.alive)continue;
    const h=u.hex;if(!h)continue;
    if(t>=h.cleanseAt){u.hex=null;float(u.x,u.y-38,'Cleansed','healer');}
    else if(t>=h.until){if(h.mine&&!h.judged)record('hex',false,'Withering Hex on '+u.name+' was never cleansed');u.hex=null;}
    else{
      if(h.mine&&!h.judged&&t-h.at>5*g.diff.grace){h.judged=true;record('hex',false,'Slow cleanse. '+u.name+' sat hexed for '+(5*g.diff.grace).toFixed(1)+' s');}
      if(t>=h.tick){h.tick+=1;tuned(h.tune,()=>hurt(u,5,'Withering Hex',false,true));}
    }
  }
  if(p.alive&&!g.ending){
    const m=g.spec.scale*(t<g.dmgBuff.until?g.dmgBuff.mult:1);
    for(const e of[b,...g.adds])if(e.alive&&e.dot&&t<e.dot.until)dealTo(e,e.dot.dps*dt*m);
  }
  for(const e of g.fx)if(e.tick)tuned(e.tune,()=>e.tick(dt));
  const due=g.fx.filter(e=>t>=e.end);g.fx=g.fx.filter(e=>t<e.end);
  for(const e of due)if(e.fire)tuned(e.tune,()=>e.fire());
  g.floats=g.floats.filter(f=>t-f.t<1);
  g.shake*=Math.pow(.01,dt);
  if(!g.ending){
    if(!p.alive)g.ending={at:t+1.3,kind:'death'};
    else if(b.hp<=0){
      // the boss dies over a couple of seconds: everything it had going stops, then it comes apart
      b.hp=0;g.ending={at:t+3,kind:'kill'};g.killT=t;b.deadAt=t;b.faceLock=null;g.cast=null;g.castQueue.length=0;g.fx=[];g.shake=7;b.shell=null;
      for(const a of g.adds)if(a.alive){a.alive=false;burst(a.x,a.y,14,COL.hex,170,.5,3);}
      if(g.target&&g.target!==b)g.target=null;
      sfx('bossdie');callout('Boss down',g.enc.name,'info');
    }
    else if(aliveUnits().length<=g.size*.4)g.ending={at:t+1,kind:'wipe'};
  }else{
    if(g.ending.kind==='kill'&&!b.blown&&t>=b.deadAt+1.5){b.blown=true;bossBlow();}
    if(t>=g.ending.at)finish(g.ending.kind);
  }
}
function bossUpdate(dt){
  const b=g.boss,t=g.t,p=g.player;
  if(g.ending&&g.ending.kind==='kill')return;
  if(!g.aggro||!g.aggro.alive)pickAggro();
  const a=g.aggro;
  b.moving=false;
  if(a){
    const da=dist(a.x,a.y,b.x,b.y),toA=Math.atan2(a.y-b.y,a.x-b.x);
    // the melee camp sits behind the boss, shifted sideways if fire is in the way
    let want=toA+Math.PI;const pools=g.fx.filter(e=>e.pool);
    if(pools.length){
      const clear=q=>[110,150].every(r=>{const x=b.x+Math.cos(q)*r,y=b.y+Math.sin(q)*r;return Math.hypot(x,y)<ARENA_R-30&&!pools.some(e=>dist(x,y,e.x,e.y)<e.r+34);});
      for(const d of[0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6,2,-2])if(clear(want+d)){want+=d;break;}
    }
    g.back+=angDiff(want,g.back)*Math.min(1,dt*1.5);
    if(!g.cast&&da>92){
      const st=Math.min(da-84,105*dt);b.x+=Math.cos(toA)*st;b.y+=Math.sin(toA)*st;b.moving=true;
      const r=Math.hypot(b.x,b.y),mx=ARENA_R-140;if(r>mx){b.x*=mx/r;b.y*=mx/r;}
    }
    b.face+=angDiff(b.faceLock??toA,b.face)*Math.min(1,dt*10);
    if(t>=g.swing&&da<150){g.swing=t+1.6;g.bossSwing=t;b.swingN++;hurt(a,a.role==='tank'?10*amp(a):45,'the boss\'s melee hits',false,true);}
  }
  b.stoked=g.fx.some(e=>e.pool&&dist(b.x,b.y,e.x,e.y)<e.r+12);
  if(a&&!a.isPlayer&&a.role==='tank'&&t>=g.spotT){g.spotT=t+.4;updateTankSpot();}
  // casts
  if(!g.cast&&g.castQueue.length&&t>=g.castGap){const c=g.castQueue.shift();c.start=t;c.end=t+c.dur;g.cast=c;if(c.onStart)tuned(c.tune,()=>c.onStart(c));sfx('bosscast');}
  const c=g.cast;
  if(c){
    if(c.kickAt&&t>=c.kickAt){g.cast=null;g.castGap=t+.5;b.stagAt=t;float(b.x,b.y-BOSS_R-16,'Interrupted','call');sfx('kick');log('info',c.assigned.name+' interrupted '+c.name);}
    else if(t>=c.end){g.cast=null;g.castGap=t+.5;if(!c.skip){b.relAt=t;b.relKind=c.pose;}if(c.onDone)tuned(c.tune,()=>c.onDone(c));}
  }
  // tank swap
  const off=a&&a.role==='tank'?g.units.find(u=>u.role==='tank'&&u!==a&&u.alive):null;
  if(a&&off&&a.sunder>=2&&off.sunder<2){
    if(!g.swapReq||g.swapReq.by!==off){
      g.swapReq={t,by:off,failed:false,at:t+(Math.random()<g.pFail*2?5:rand(.8,1.6))};
      if(off.isPlayer)callout('Taunt',a.name+' has '+a.sunder+' Sunder stacks','act');
    }
    const r=g.swapReq;
    if(!off.isPlayer&&t>=r.at){setAggro(off);log('info',off.name+' taunted the boss');if(a.isPlayer)callout('Swapped',off.name+' has the boss. Step out of the front','info');g.swapReq=null;}
    else if(off.isPlayer&&!r.failed&&t-r.t>4*g.diff.grace){r.failed=true;record('sunder',false,'Late taunt. '+a.name+' is tanking with '+a.sunder+' Sunder stacks');}
  }else g.swapReq=null;
  // raid damage: bots split onto adds while any are up
  const adds=g.adds.filter(x=>x.alive);let onAdds=0;
  for(const u of g.units){
    if(!u.alive||u.isPlayer)continue;
    let r=0;const inM=reach(u,b);
    if(u.role==='melee'&&inM)r=1;else if(u.role==='ranged'&&!u.moving)r=1;else if(u.role==='tank'&&inM)r=.4;
    r*=u.skill*dt;if(!r)continue;
    u.dmgDone+=r;
    if(adds.length&&u.role!=='tank'){onAdds+=r*.55;bossTake(r*.45);}else bossTake(r);
  }
  if(onAdds)(adds.find(a=>!warded(a))||adds[0]).hp-=onAdds;
  // bot healers
  for(const u of g.units){
    if(u.isPlayer||!u.alive||u.role!=='healer'||t<u.healAt)continue;
    u.healAt=t+1.3;let best=null,br=.93;
    for(const v of g.units)if(v.alive&&!(v.leech&&v.leech.mine)){const r=v.hp/v.maxHp;if(r<br){br=r;best=v;}}
    if(best){heal(best,24*g.diff.heal,u);spellFx({id:u.slot%2?'ripple':'mend'},u,best,true);}
  }
  if(t>=g.enrageAt&&!g.ending){callout('Enrage','The raid ran out of time','danger');for(const u of g.units)hurt(u,999,'the enrage',false);}
}
function addsUpdate(dt){
  const t=g.t;if(!g.adds.length)return;
  for(const a of g.adds){
    if(!a.alive)continue;
    if(a.hp<=0){a.alive=false;burst(a.x,a.y,14,COL.hex,170,.5,3);if(g.target===a)g.target=null;continue;}
    if(!a.fix||!a.fix.alive){a.taunted=false;a.fix=pick(aliveUnits(u=>u.role!=='tank'))||pick(aliveUnits());if(!a.fix)continue;}
    // each add stands on its own side of whoever it chases, so a pair never sits on top of itself
    const f=a.fix,sx=f.x+(a.side||0),d=dist(a.x,a.y,sx,f.y);
    if(d>34){const st=Math.min(d-30,120*dt);a.x+=(sx-a.x)/d*st;a.y+=(f.y-a.y)/d*st;}
    else if(t>=a.swing){a.swing=t+1.6;hurt(f,a.taunted?5:13,'a '+a.name,false,true);}
    a.face=Math.atan2(f.y-a.y,f.x-a.x);
  }
  if(g.adds.every(a=>!a.alive))g.adds=[];
}
function playerUpdate(dt){
  const p=g.player,t=g.t,sp=g.spec;
  if(!p.alive){g.pcast=null;g.queued=null;return;}
  let mx=0,my=0;
  if(keys.has('KeyW')||keys.has('ArrowUp'))my--;if(keys.has('KeyS')||keys.has('ArrowDown'))my++;
  if(keys.has('KeyA')||keys.has('ArrowLeft'))mx--;if(keys.has('KeyD')||keys.has('ArrowRight'))mx++;
  const dashing=g.dash&&t<g.dash.until,spd=200*(t<g.speedUntil?1.6:1);
  if(mx||my){const l=Math.hypot(mx,my);p.dir={x:mx/l,y:my/l};}
  if(dashing){p.x+=g.dash.vx*dt;p.y+=g.dash.vy*dt;}
  else if(mx||my){p.x+=p.dir.x*spd*dt;p.y+=p.dir.y*spd*dt;}
  p.moving=!!(mx||my)||!!dashing;clampArena(p);
  const e=enemy();
  p.face=p.moving?Math.atan2(p.dir.y,p.dir.x):Math.atan2(e.y-p.y,e.x-p.x);
  if(g.pcast){
    if(p.moving&&t>=g.fleetUntil){g.pcast=null;g.stats.cancels++;float(p.x,p.y-38,'Cast cancelled','dim');}
    else if(t>=g.pcast.end){const c=g.pcast;g.pcast=null;resolve(c.ab,c.lit,c.target);}
  }
  if(g.queued){
    if(t>g.queued.until)g.queued=null;
    else if(!blocked(g.queued.ab)){const a=g.queued.ab;g.queued=null;fireAbility(a);}
  }
  if(sp.res.regen)g.res=Math.min(sp.res.max,g.res+sp.res.regen*dt);
  if(t<0||g.ending)return;
  g.stats.fight+=dt;if(g.pcast||t<g.gcdUntil)g.stats.active+=dt;
  if(g.role!=='healer')g.stats.pot+=dt*(g.role==='tank'?.4:1);
}
function botUpdate(u,dt){
  if(!u.alive){u.moving=false;return;}
  const t=g.t,b=g.boss,seen=e=>t>=e.start+u.react&&!e.oops.has(u);
  let target=homeOf(u);
  for(const e of g.fx)if(e.seek&&seen(e)){const s=e.seek(u);if(s)target=s;}
  const dangerAt=(x,y)=>{for(const e of g.fx)if(e.danger&&seen(e)&&e.danger(x,y,u))return true;return false;};
  let goal=target;
  const here=dangerAt(u.x,u.y);
  if(!here&&!dangerAt(target.x,target.y))u.esc=null;
  else if(u.esc&&!dangerAt(u.esc.x,u.esc.y))goal=u.esc;
  else{
    let best=null,bs=1e9;
    for(let r=30;r<=390;r+=30)for(let k=0;k<16;k++){
      const a=k*TAU/16,x=u.x+Math.cos(a)*r,y=u.y+Math.sin(a)*r;
      if(Math.hypot(x,y)>ARENA_R-18||dist(x,y,b.x,b.y)<BOSS_R+20||dangerAt(x,y))continue;
      const s=r+.3*dist(x,y,target.x,target.y);if(s<bs){bs=s;best={x,y};}
    }
    if(best)goal=u.esc=best;else if(!here)goal={x:u.x,y:u.y};
  }
  const dx=goal.x-u.x,dy=goal.y-u.y,d=Math.hypot(dx,dy);
  u.moving=false;
  if(d>4){
    const step=Math.min(d,188*dt),base=Math.atan2(dy,dx);
    for(const da of[0,.7,-.7,1.3,-1.3]){
      const a=base+da*u.steer,nx=u.x+Math.cos(a)*step,ny=u.y+Math.sin(a)*step;
      if(here||!dangerAt(nx,ny)){u.x=nx;u.y=ny;u.moving=true;u.face=a;clampArena(u);break;}
    }
  }
  if(!u.moving)u.face=Math.atan2(b.y-u.y,b.x-u.x);
}

/* ================= player abilities ================= */
function targetOf(){const u=g.hover||g.sel;return u&&u.alive?u:g.player;}
function cycleTarget(){
  const list=[g.boss,...g.adds.filter(a=>a.alive)],i=list.indexOf(enemy());
  const n=list[(i+1)%list.length];g.target=n===g.boss?null:n;
}
/* the boss's shell soaks damage before its health does */
function bossTake(d){const b=g.boss;if(b.shell&&b.shell.hp>0)b.shell.hp-=d;else b.hp-=d;}
/* returns false when the target is warded and the damage was thrown away */
function dealTo(e,d){
  if(warded(e)){if(g.wave)g.wave.wasted=(g.wave.wasted||0)+d;return false;}
  if(e===g.boss)bossTake(d);else e.hp-=d;
  g.stats.dmg+=d;g.player.dmgDone+=d;
  if(e.add&&g.wave)g.wave.mine+=d;
  return true;
}
/* Why an ability cannot be used right now, or '' if it can. soft: ignore the global cooldown, casts and range (for hints). */
function blocked(ab,soft){
  const p=g.player,t=g.t,sp=g.spec;
  const cdLeft=(g.cds[ab.id]??-99)-t,busy=Math.max(0,g.gcdUntil-t,g.pcast?g.pcast.end-t:0);
  if(soft){if(cdLeft>(ab.off?0:busy))return'cd';}
  else{
    if(cdLeft>0)return'cd';
    if(!ab.off){if(g.pcast)return'casting';if(t<g.gcdUntil)return'gcd';}
  }
  const lit=ab.lit&&g.procs[ab.id]>t;
  if(!(lit&&ab.lit.free)&&(ab.cost||0)>g.res+1e-6)return'Not enough '+sp.res.name;
  if(ab.need&&g.res<ab.need)return'Need '+sp.res.name;
  if(soft)return'';
  if((ab.dmg||ab.dmgPer)&&t<0)return'cd';
  if(ab.melee&&!reach(p,ab.u==='kick'?g.boss:enemy()))return'Out of range';
  if(ab.range&&dist(p.x,p.y,g.boss.x,g.boss.y)>ab.range+BOSS_R)return'Out of range';
  if(ab.cast&&!(lit&&ab.lit.instant)&&p.moving&&t>=g.fleetUntil)return'Cannot cast while moving';
  return'';
}
function tryAbility(ab){
  if(!g||g.over||g.paused||!g.player.alive)return;
  const w=blocked(ab);
  if(!w){fireAbility(ab);return;}
  if(w==='gcd'||w==='casting'){
    const wait=Math.max(g.gcdUntil,g.pcast?g.pcast.end:0)-g.t;
    if(wait<.4)g.queued={ab,until:g.t+wait+.25};
    return;
  }
  if(w!=='cd'){float(g.player.x,g.player.y-38,w,'dim');sfx('deny');}
}
function fireAbility(ab){
  const t=g.t,lit=!!(ab.lit&&g.procs[ab.id]>t),cast=lit&&ab.lit.instant?0:(ab.cast||0),tg=g.role==='healer'?targetOf():null;
  if(!ab.off)g.gcdUntil=t+g.spec.gcd;
  if(cast>0){g.pcast={ab,start:t,end:t+cast,lit,target:tg};sfx('cast');return;}
  resolve(ab,lit,tg);
}
function resolve(ab,lit,tg){
  const p=g.player,t=g.t,sp=g.spec,gate=ab.u==='kick'||ab.u==='cleanse'||ab.u==='taunt';
  if(gate&&util(ab,tg)===false)return;
  if(lit)delete g.procs[ab.id];
  let spent=0;
  if(ab.spend==='all'){spent=g.res;g.res=0;}
  else if(ab.cost&&!(lit&&ab.lit.free)){if(g.res<ab.cost-1e-6){float(p.x,p.y-38,'Not enough '+sp.res.name,'dim');return;}g.res-=ab.cost;}
  if(ab.gain)g.res=Math.min(sp.res.max,g.res+ab.gain);
  if(ab.cd)g.cds[ab.id]=t+ab.cd;
  if(ab.u&&!gate)util(ab,tg);
  if(ab.dmg||ab.dmgPer){
    let d=ab.dmg||0;
    if(ab.dmgPer){d+=ab.dmgPer*spent;if(ab.maxBonus&&spent>=sp.res.max)d*=ab.maxBonus;}
    if(lit&&ab.lit.mult)d*=ab.lit.mult;
    strike(d,ab);
  }
  if(ab.dot){const e=enemy();e.dot={until:t+ab.dot.dur,dps:ab.dot.dps,name:ab.name};}
  if(g.role==='healer'){if(ab.heal||ab.hot)castHeal(ab,tg);}
  else if(ab.heal)heal(p,ab.heal,p);
  if(ab.dr)applyDR(p,ab.dr.amt,ab.dr.dur);
  if(ab.proc&&Math.random()<ab.proc.chance){g.procs[ab.proc.id]=t+ab.proc.dur;float(p.x,p.y-54,ab.proc.name,'call');sfx('proc');}
}
function strike(d,ab){
  const p=g.player,e=enemy(),t=g.t;
  d*=g.spec.scale*(t<g.dmgBuff.until?g.dmgBuff.mult:1);
  if(dealTo(e,d))float(e.x+rand(-22,22),e.y-e.r-12,String(Math.round(d*100)),'chalk');
  else float(e.x,e.y-e.r-30,'Immune','dim');
  spellFx(ab,p,e);sfx('hit');
}
function castHeal(ab,tg){
  const p=g.player,t=g.t;if(!tg||!tg.alive)tg=p;
  spellFx(ab,p,tg);
  const hot=u=>{if(ab.hot)u.hots[ab.hot.id]={until:t+ab.hot.dur,hps:ab.hot.hps};};
  if(ab.all){for(const u of aliveUnits()){if(ab.heal)heal(u,ab.heal,p);hot(u);}}
  else if(ab.aoe){for(const u of aliveUnits(u=>dist(u.x,u.y,tg.x,tg.y)<=ab.aoe)){heal(u,ab.heal,p);hot(u);}g.ringFx={t,x:tg.x,y:tg.y,r:ab.aoe};}
  else{
    let h=ab.heal||0;
    if(ab.bonusIf&&tg.hots[ab.bonusIf])h+=ab.bonus;
    if(h)heal(tg,h,p);hot(tg);
  }
  burst(tg.x,tg.y,6,COL.healer,70,.5,2);sfx('heal');
}
function util(ab,tg){
  const p=g.player,t=g.t,b=g.boss;
  switch(ab.u){
    case 'guard':applyDR(p,ab.amt,ab.dur);sfx('guard');break;
    case 'fleet':g.fleetUntil=t+5;break;
    case 'speed':g.speedUntil=t+3;break;
    case 'buff':g.dmgBuff={until:t+ab.buff.dur,mult:ab.buff.mult};sfx('proc');break;
    case 'dash':g.dash={until:t+(ab.far?.26:.16),vx:p.dir.x*900,vy:p.dir.y*900};break;
    case 'blink':burst(p.x,p.y,10,COL[g.role],120,.4,2);p.x+=p.dir.x*190;p.y+=p.dir.y*190;clampArena(p);g.blinkFx=t;break;
    case 'taunt':{
      if(t<0)return false;
      const e=enemy();
      if(e.add){
        for(const a of g.adds)if(a.alive){a.fix=p;a.taunted=true;}
        const w=g.wave;
        if(w&&!w.picked){w.picked=true;if(w.need&&!w.late)record('adds',true,'Picked up the adds '+(t-w.t).toFixed(1)+' s after they spawned');}
        float(p.x,p.y-38,'Taunt','tank');break;
      }
      const r=g.swapReq;
      if(p.sunder>=2)record('sunder',false,'Taunted while you still had '+p.sunder+' Sunder stacks');
      else if(r&&r.by===p){if(!r.failed)record('sunder',true,'Taunted '+(t-r.t).toFixed(1)+' s after the call');}
      else if(g.aggro!==p)log('info','Taunted with no swap needed');
      setAggro(p);g.swapReq=null;float(p.x,p.y-38,'Taunt','tank');break;}
    case 'kick':{
      const c=g.cast;
      if(c&&c.interruptible){
        g.cast=null;g.castGap=t+.5;b.stagAt=t;float(b.x,b.y-BOSS_R-16,'Interrupted','call');sfx('kick');spellFx({id:ab.melee?'kickhit':'kickray'},p,b);
        const pct=Math.round((t-c.start)/c.dur*100);
        if(c.assigned===p)record('chant',true,'Interrupted Dark Chant at '+pct+'%');
        else if(c.kickAt===Infinity)log('good','Covered the interrupt '+c.assigned.name+' missed');
        else record('chant',false,'Interrupted on '+(c.assigned?c.assigned.name:'someone else')+'\'s turn');
      }else{float(p.x,p.y-38,'Nothing to interrupt','dim');log('info','Interrupt used with nothing to stop');}
      break;}
    case 'cleanse':{
      if(!tg||!tg.alive)tg=p;const h=tg.hex;
      if(!h){float(p.x,p.y-38,'Nothing to cleanse','dim');return false;}
      if(h.mine&&!h.judged)record('hex',true,'Cleansed '+(tg.isPlayer?'yourself':tg.name)+' in '+(t-h.at).toFixed(1)+' s');
      else if(!h.mine)log('good','Cleansed '+tg.name+' ahead of the other healer');
      tg.hex=null;float(tg.x,tg.y-38,'Cleansed','healer');sfx('heal');break;}
  }
}
/* The next ability a sensible rotation would press. Drives the rotation hint and the test pilot. */
function suggest(){
  const sp=g.spec;if(!sp.prio||g.t<0)return null;
  const e=enemy(),s={res:g.res,dotLeft:e.dot?e.dot.until-g.t:0,hpPct:g.player.hp/g.player.maxHp};
  for(const pr of sp.prio){
    const ab=sp.byId[pr.id];
    if(pr.when&&!pr.when(s))continue;
    if(!blocked(ab,true))return ab;
  }
  return null;
}
