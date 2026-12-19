'use strict';
/* ================= telegraph shapes ================= */
function clipArena(c){c.beginPath();c.arc(0,0,ARENA_R,0,TAU);c.clip();}
function drawCircleTele(c,x,y,r,k,col){
  const gr=c.createRadialGradient(x,y,r*.2,x,y,r);gr.addColorStop(0,rgba(col,.05+.1*k));gr.addColorStop(1,rgba(col,.2+.16*k));
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=gr;c.fill();
  c.lineWidth=2.5;c.strokeStyle=rgba(col,.95);c.stroke();
  c.beginPath();c.arc(x,y,r*k,0,TAU);c.fillStyle=rgba(col,.26);c.fill();
}
function drawConeTele(c,ox,oy,ang,half,R,k,col){
  c.save();clipArena(c);
  c.beginPath();c.moveTo(ox,oy);c.arc(ox,oy,R,ang-half,ang+half);c.closePath();c.fillStyle=rgba(col,.1+.12*k);c.fill();
  c.lineWidth=2.5;c.strokeStyle=rgba(col,.95);c.stroke();
  c.beginPath();c.moveTo(ox,oy);c.arc(ox,oy,R*k,ang-half,ang+half);c.closePath();c.fillStyle=rgba(col,.24);c.fill();
  c.restore();
}
function circleFx(o){
  const col=COL[o.col||'danger'];
  const e={end:g.t+T(o.dur),
    pos(){return o.follow?{x:o.follow.x,y:o.follow.y}:{x:o.x,y:o.y};},
    danger(x,y,u){if(u===o.follow||(o.follow&&!o.follow.alive))return false;const p=e.pos();return dist(x,y,p.x,p.y)<o.r+20;},
    draw(c){
      if(o.follow&&!o.follow.alive)return;const p=e.pos(),k=prog(e);drawCircleTele(c,p.x,p.y,o.r,k,col);
      if(o.meteor){const mx=p.x+(1-k)*46,my=p.y-(1-k)*300;lit(c,()=>{seg(c,mx+10,my-64,mx,my,5+5*k,rgba(COL.fire,.35));glow(c,mx,my,12+16*k,COL.fire,.9);glow(c,mx,my,5+6*k,[255,240,200],1);glow(c,p.x,p.y,o.r*.9,COL.fire,.12+.3*k*k);});}
    },
    fire(){
      if(o.follow&&!o.follow.alive)return;
      const p=e.pos();
      for(const u of g.units){
        if(!u.alive||u===o.follow)continue;
        if(dist(u.x,u.y,p.x,p.y)<o.r){hurt(u,o.dmg,o.src,true);if(u.isPlayer&&o.vol)o.vol.hit=true;if(o.onHit)o.onHit(u);}
      }
      if(o.after)o.after();
      burst(p.x,p.y,o.meteor?18:10,o.meteor?COL.fire:col,o.meteor?280:220,.55,3);
      g.spells.push({k:'pop',x:p.x,y:p.y,col:o.meteor?COL.fire:col,t:g.t,dur:.32,r:o.r*.9});if(o.meteor&&dist(p.x,p.y,g.player.x,g.player.y)<260)g.shake=Math.min(10,g.shake+2);
      flash(c=>{c.beginPath();c.arc(p.x,p.y,o.r,0,TAU);c.fillStyle=rgba(col,.55);c.fill();});
    }};
  return e;
}

/* ================= mechanics library ================= */
const CAT={dodge:'--danger',move:'--safe',act:'--call',tank:'--tank',heal:'--heal'};
const MECHS={
  swirls:{name:'Ember Fall',tag:'Dodge',cat:'dodge',
    tips:{all:'A circle lands under you and several others. Step out before it bursts, and move the shortest distance you can.',
      ranged:'A circle lands under you. Sidestep between casts, or use an instant while you move.',
      melee:'A circle lands under you. Step around the boss, not away from it, so you stay in range.'},
    start(){
      const vol={hit:false},p=g.player,k=g.size/10;
      const tg=[...(p.alive?[p]:[]),...shuffle(aliveUnits(u=>!u.isPlayer&&u!==g.aggro)).slice(0,N(Math.round(3*k)))];
      for(const u of tg)addFx(circleFx({x:u.x,y:u.y,r:Z(60),dur:1.8,dmg:36,src:'Ember Fall',vol,meteor:1}));
      for(let i=0;i<2*k;i++){const q=P(rand(90,400),rand(0,360));addFx(circleFx({x:q.x,y:q.y,r:Z(60),dur:1.8,dmg:36,src:'Ember Fall',vol,meteor:1}));}
      if(p.alive)later(T(1.8)+.05,()=>record('swirls',!vol.hit,vol.hit?'Hit by Ember Fall':null));
    }},
  breath:{name:'Sweeping Breath',tag:'Dodge',cat:'dodge',
    tips:{all:'The boss turns toward a ranged player and breathes in a long cone. Walk out of the side of it.',
      tank:'Aimed at the back line, so it should miss you. Hold the boss still.',
      melee:'You are close to the boss, so a few steps sideways clears the cone.'},
    start(){
      bossCast({name:'Sweeping Breath',pose:'breath',dur:2.6,
        onStart(c){
          const p=g.player,b=g.boss,pool=aliveUnits(u=>u.role==='ranged'||u.role==='healer');
          const t=(p.alive&&p.role!=='tank'&&Math.random()<.5)?p:(pick(pool)||g.aggro);
          if(!t){c.skip=true;return;}
          const ox=c.ox=b.x,oy=c.oy=b.y,ang=c.ang=Math.atan2(t.y-oy,t.x-ox),half=c.half=Math.min(1.4,Z(.5)),R=ARENA_R*2.2;b.faceLock=ang;
          c.tested=p.alive&&coneHit(p.x,p.y,ox,oy,ang,half,R);
          addFx({end:c.end,danger:(x,y)=>coneHit(x,y,ox,oy,ang,half+.1,R),draw(cx){drawConeTele(cx,ox,oy,ang,half,R,prog(this),COL.danger);}});
          if(c.tested)callout('Breath','Walk out of the cone','danger');
        },
        onDone(c){
          g.boss.faceLock=null;if(c.skip)return;
          let hitP=false;const R=ARENA_R*2.2;
          for(const u of aliveUnits())if(coneHit(u.x,u.y,c.ox,c.oy,c.ang,c.half,R)){hurt(u,58,'Sweeping Breath',true);if(u.isPlayer)hitP=true;}
          if(c.tested||hitP)record('breath',!hitP,hitP?'Hit by Sweeping Breath':null);
          for(let i=0;i<26;i++){const a=c.ang+rand(-c.half,c.half),d=rand(60,520);burst(c.ox+Math.cos(a)*d,c.oy+Math.sin(a)*d,1,COL.fire,90,.6,4);}
          flash(cx=>{clipArena(cx);cx.beginPath();cx.moveTo(c.ox,c.oy);cx.arc(c.ox,c.oy,R,c.ang-c.half,c.ang+c.half);cx.closePath();cx.fillStyle=rgba(COL.danger,.5);cx.fill();});
        }});
    }},
  ring:{name:'Tidal Ring',tag:'In or out',cat:'move',
    tips:{all:'Read the telegraph. When the outer floor lights up, hug the boss. When the floor around the boss lights up, run out.',
      ranged:'Either way you have to move. Finish the cast you are on first, there is time.',
      melee:'Half of these you can ignore, because the safe spot is where you already stand.'},
    start(){
      bossCast({name:'Tidal Ring',pose:'ring',dur:3,
        onStart(c){
          const b=g.boss,ox=c.ox=b.x,oy=c.oy=b.y,rIn=clamp(Z(170),110,300),rOut=clamp(Z(235),120,380);
          c.mode=Math.random()<.5?'in':'out';
          c.hit=(x,y,pad)=>{const d=dist(x,y,ox,oy);return c.mode==='in'?d>rIn-pad:d<rOut+pad;};
          c.shape=cx=>{cx.beginPath();if(c.mode==='in'){cx.arc(0,0,ARENA_R,0,TAU);cx.arc(ox,oy,rIn,0,TAU,true);}else cx.arc(ox,oy,rOut,0,TAU);};
          addFx({end:c.end,danger:(x,y)=>c.hit(x,y,20),draw(cx){
            const k=prog(this);cx.save();clipArena(cx);
            c.shape(cx);cx.fillStyle=rgba(COL.danger,.1+.18*k);cx.fill('evenodd');
            cx.beginPath();cx.arc(ox,oy,c.mode==='in'?rIn:rOut,0,TAU);cx.lineWidth=2.5;cx.strokeStyle=rgba(COL.danger,.95);cx.stroke();cx.restore();
          }});
          callout(c.mode==='in'?'Get in':'Get out',c.mode==='in'?'Hug the boss':'Run away from the boss','move');
        },
        onDone(c){
          let hitP=false;
          for(const u of aliveUnits())if(c.hit(u.x,u.y,0)){hurt(u,55,'Tidal Ring',true);if(u.isPlayer)hitP=true;}
          if(g.player.alive||hitP)record('ring',!hitP,hitP?('Hit by Tidal Ring. Needed to get '+c.mode):null);
          flash(cx=>{clipArena(cx);c.shape(cx);cx.fillStyle=rgba(COL.safe,.45);cx.fill('evenodd');});
        }});
    }},
  beams:{name:'Lattice Beams',tag:'Dodge',cat:'dodge',
    tips:{all:'Three parallel strips cross the room. Stand in a gap between them.',
      tank:'A strip can run through the boss. Step sideways and step back.'},
    start(){
      const ang=rand(0,Math.PI),nx=-Math.sin(ang),ny=Math.cos(ang),o0=rand(-70,70),half=Math.min(80,Z(44)),nS=clamp(N(3),1,5),offs=Array.from({length:nS},(_,i)=>(i-(nS-1)/2)*175+o0);
      const inStrip=(x,y,pad)=>{const d=x*nx+y*ny;return offs.some(o=>Math.abs(d-o)<half+pad);};
      const strips=(c,a)=>{c.save();clipArena(c);c.rotate(ang);
        for(const o of offs){c.fillStyle=rgba(COL.danger,a);c.fillRect(-ARENA_R,o-half,ARENA_R*2,half*2);c.strokeStyle=rgba(COL.danger,.9);c.lineWidth=2.5;c.strokeRect(-ARENA_R-5,o-half,ARENA_R*2+10,half*2);}
        c.restore();};
      addFx({end:g.t+T(2.4),danger:(x,y)=>inStrip(x,y,20),draw(c){strips(c,.1+.2*prog(this));},
        fire(){
          let hitP=false;
          for(const u of aliveUnits())if(inStrip(u.x,u.y,0)){hurt(u,46,'Lattice Beams',true);if(u.isPlayer)hitP=true;}
          if(g.player.alive||hitP)record('beams',!hitP,hitP?'Hit by Lattice Beams':null);
          flash(c=>strips(c,.55));
          addFx({end:g.t+.45,draw(c){const f=1-prog(this);c.save();clipArena(c);c.rotate(ang);c.globalCompositeOperation='lighter';
            for(const o of offs){c.fillStyle=rgba(COL.danger,.5*f);c.fillRect(-ARENA_R,o-half,ARENA_R*2,half*2);c.fillStyle=rgba([255,225,200],.9*f);c.fillRect(-ARENA_R,o-half*.3*f,ARENA_R*2,half*.6*f);}
            c.restore();}});
        }});
      callout('Beams','Stand in a gap','move');
    }},
  spread:{name:'Volatile Charge',tag:'Spread',cat:'move',
    tips:{all:'Several raiders get a charged circle. If one is yours, carry it clear of everyone. If not, stay out of the circles.',
      tank:'Never lands on tanks. Keep away from charged raiders who run past.',
      melee:'Fan out around the boss instead of running to the wall, so you keep hitting it.'},
    start(){
      const p=g.player,ok=u=>u.role!=='tank',n=N(g.size===20?5:3);
      let marked=shuffle(aliveUnits(u=>ok(u)&&!u.isPlayer)).slice(0,n);
      const mine=p.alive&&ok(p)&&Math.random()<.7;
      if(mine)marked=[p,...marked.slice(0,n-1)];
      if(!marked.length)return;
      const st={clip:false,inOther:false},slots=[P(360,205),P(360,335),P(375,270),P(385,180),P(385,0)];
      marked.forEach(m=>{
        slots.sort((a,b)=>dist(a.x,a.y,m.x,m.y)-dist(b.x,b.y,m.x,m.y));
        const spot=m===p?null:slots.shift();
        if(m===p)p.charged=g.t+T(5);
        const e=circleFx({follow:m,r:Z(95),dur:5,dmg:45,src:'Volatile Charge',
          onHit(u){if(m===p)st.clip=true;if(u===p)st.inOther=true;},after(){hurt(m,14,'Volatile Charge',false);}});
        e.seek=u=>u===m?spot:null;addFx(e);
      });
      if(mine)callout('Spread','Volatile Charge is on you','move');else if(p.alive)callout('Charges out','Stay clear of the circles','info');
      if(p.alive)later(T(5)+.05,()=>record('spread',!(st.clip||st.inOther),st.clip?'Your Volatile Charge hit a raider':st.inOther?'Stood in someone else\'s Volatile Charge':null));
    }},
  stack:{name:'Shared Burden',tag:'Stack',cat:'move',
    tips:{all:'One raider is marked. The hit is split between everyone standing with them, so join the circle before it lands.',
      tank:'Tanks stay on the boss. This one is not yours.',
      melee:'The marked raider walks to the melee camp. Usually you barely move.',
      ranged:'Walk in early, then cast from inside the circle.'},
    start(){
      const p=g.player,b=g.boss,pool=aliveUnits(u=>u.role!=='tank'&&!u.isPlayer);
      const target=(p.alive&&p.role!=='tank'&&(Math.random()<.4||!pool.length))?p:pick(pool);
      if(!target)return;
      const R=Z(74+(g.size===20?16:0)),total=300*g.size/10;
      addFx({end:g.t+T(5.5),
        seek(u){
          if(u.role==='tank'||!target.alive)return null;
          return u===target?{x:b.x+Math.cos(g.back)*150,y:b.y+Math.sin(g.back)*150}:{x:target.x+u.off.x,y:target.y+u.off.y};
        },
        draw(c){
          if(!target.alive)return;const k=prog(this);
          c.beginPath();c.arc(target.x,target.y,R,0,TAU);c.fillStyle=rgba(COL.safe,.14);c.fill();c.lineWidth=3;c.strokeStyle=rgba(COL.safe,.95);c.stroke();
          c.beginPath();c.arc(target.x,target.y,R+7,-Math.PI/2,-Math.PI/2+TAU*(1-k));c.lineWidth=4;c.strokeStyle=rgba(COL.chalk,.8);c.stroke();
          const n=aliveUnits(u=>dist(u.x,u.y,target.x,target.y)<R).length;
          c.fillStyle=rgba(COL.safe,1);c.font='700 15px Figtree,sans-serif';c.textAlign='center';c.fillText('STACK '+n,target.x,target.y-R-14);
        },
        fire(){
          if(!target.alive)return;
          const inside=aliveUnits(u=>dist(u.x,u.y,target.x,target.y)<R),per=Math.min(75,total/Math.max(1,inside.length));
          for(const u of inside)hurt(u,per,'Shared Burden',false);
          for(const u of aliveUnits(u=>u.role!=='tank'&&!inside.includes(u)))hurt(u,40,'Shared Burden',true);
          if(p.role!=='tank'){const pin=inside.includes(p);record('stack',pin,pin?null:'Missed the Shared Burden stack');}
          flash(c=>{c.beginPath();c.arc(target.x,target.y,R,0,TAU);c.fillStyle=rgba(COL.safe,.5);c.fill();});
        }});
      g.mark={u:target,until:g.t+T(5.5)};
      if(p.alive&&p.role!=='tank')callout('Stack',target===p?'On you. Bring it to the melee camp':'On '+target.name,'move');
    }},
  soak:{name:'Rift Pools',tag:'Soak',cat:'move',
    tips:{all:'Pools open around the room. Each needs one raider inside when it bursts, or the whole raid is hit. Yours is marked.',
      tank:'Tanks are exempt. You can cover an empty pool if you do not have the boss.',
      ranged:'Stand on your pool and keep casting. Nothing else to it.',
      melee:'Your pool is the closest one, but it still costs uptime. Go late, come back fast.'},
    start(){
      const p=g.player,b=g.boss,R=Z(56),n=clamp(N(g.size===20?4:3),1,8),a0=rand(0,360),pools=[];
      for(let i=0;i<n;i++){
        let q;for(let k=0;k<8;k++){q=P(rand(170,340),a0+i*360/n+rand(-22,22));if(dist(q.x,q.y,b.x,b.y)>150)break;}
        pools.push({x:q.x,y:q.y,who:null});
      }
      const free=aliveUnits(u=>u.role!=='tank'&&!u.isPlayer);
      if(p.alive&&p.role!=='tank'){pools.sort((a,z)=>dist(a.x,a.y,p.x,p.y)-dist(z.x,z.y,p.x,p.y));pools[0].who=p;}
      for(const pl of pools)if(!pl.who&&free.length){free.sort((a,z)=>dist(a.x,a.y,pl.x,pl.y)-dist(z.x,z.y,pl.x,pl.y));pl.who=free.shift();}
      const mine=pools.find(q=>q.who===p);
      if(mine)g.goal={x:mine.x,y:mine.y,until:g.t+T(6.5),label:'Your pool'};
      addFx({end:g.t+T(6.5),
        seek(u){const pl=pools.find(q=>q.who===u);return pl?{x:pl.x,y:pl.y}:null;},
        draw(c){
          const k=prog(this);
          for(const pl of pools){
            const my=pl.who===p,full=aliveUnits(u=>dist(u.x,u.y,pl.x,pl.y)<R).length>0;
            c.beginPath();c.arc(pl.x,pl.y,R,0,TAU);c.fillStyle=rgba(COL.safe,full?.28:.1);c.fill();
            c.lineWidth=my?4:2.5;c.strokeStyle=rgba(my?COL.call:COL.safe,.95);c.setLineDash(full?[]:[9,7]);c.stroke();c.setLineDash([]);
            c.beginPath();c.arc(pl.x,pl.y,R+8,-Math.PI/2,-Math.PI/2+TAU*(1-k));c.lineWidth=4;c.strokeStyle=rgba(COL.chalk,.75);c.stroke();
            if(my){c.fillStyle=rgba(COL.call,1);c.font='700 15px Figtree,sans-serif';c.textAlign='center';c.fillText('YOUR POOL',pl.x,pl.y-R-16);
              if(p.alive&&!full){c.beginPath();c.moveTo(p.x,p.y);c.lineTo(pl.x,pl.y);c.setLineDash([5,8]);c.lineWidth=2;c.strokeStyle=rgba(COL.call,.6);c.stroke();c.setLineDash([]);}}
          }
        },
        fire(){
          for(const pl of pools){
            const inside=aliveUnits(u=>dist(u.x,u.y,pl.x,pl.y)<R);
            if(inside.length)for(const u of inside)hurt(u,14,'Rift Pool',false);
            else{for(const u of aliveUnits())hurt(u,30,'an empty Rift Pool',true);log('info','A Rift Pool went unsoaked');}
            if(pl.who===p){const ok=inside.includes(p);record('soak',ok,ok?null:'Your Rift Pool went unsoaked');}
            flash(c=>{c.beginPath();c.arc(pl.x,pl.y,R,0,TAU);c.fillStyle=rgba(inside.length?COL.safe:COL.danger,.5);c.fill();});
          }
        }});
      if(mine)callout('Soak','Stand in your pool','move');
    }},
  wisp:{name:'Hungering Wisp',tag:'Kite',cat:'move',
    tips:{all:'A wisp chases one raider for 9 seconds. It is slower than you. Keep your distance until it fades.',
      tank:'Never chases tanks.',
      ranged:'Cast until it gets close, then move. Instants and a mobility cooldown cover the rest.',
      melee:'Circle the boss with it behind you so you never leave melee range.'},
    start(){
      const p=g.player,tgt=(p.alive&&p.role!=='tank')?p:pick(aliveUnits(u=>u.role!=='tank'));
      if(!tgt)return;
      const a=Math.atan2(tgt.y,tgt.x)+Math.PI+rand(-.6,.6),w={x:Math.cos(a)*(ARENA_R-24),y:Math.sin(a)*(ARENA_R-24)};
      if(tgt===p)p.fixated=g.t+9;
      const e=addFx({end:g.t+9,caught:false,
        tick(dt){
          if(!tgt.alive){e.end=g.t;return;}
          const d=dist(w.x,w.y,tgt.x,tgt.y);
          if(d<30){e.caught=true;e.end=g.t;hurt(tgt,45,'Hungering Wisp',true);burst(w.x,w.y,12,COL.hex,200,.5,3);return;}
          const sp=g.diff.wisp*(tgt.isPlayer?1:.8);w.x+=(tgt.x-w.x)/d*sp*dt;w.y+=(tgt.y-w.y)/d*sp*dt;
          if(Math.random()<dt*14)burst(w.x,w.y,1,COL.hex,30,.5,2);
        },
        danger:(x,y,u)=>u!==tgt&&dist(x,y,w.x,w.y)<55,
        seek(u){
          if(u!==tgt||dist(u.x,u.y,w.x,w.y)>190)return null;
          const ua=Math.atan2(u.y,u.x),dir=angDiff(ua,Math.atan2(w.y,w.x))>=0?1:-1;
          return{x:Math.cos(ua+dir*.55)*300,y:Math.sin(ua+dir*.55)*300};
        },
        draw(c){
          const left=1-prog(e);
          c.beginPath();c.moveTo(w.x,w.y);c.lineTo(tgt.x,tgt.y);c.setLineDash([3,7]);c.lineWidth=2;c.strokeStyle=rgba(COL.hex,.55);c.stroke();c.setLineDash([]);
          const gr=c.createRadialGradient(w.x,w.y,2,w.x,w.y,30);gr.addColorStop(0,rgba(COL.chalk,.95));gr.addColorStop(.35,rgba(COL.hex,.9));gr.addColorStop(1,rgba(COL.hex,0));
          c.beginPath();c.arc(w.x,w.y,30,0,TAU);c.fillStyle=gr;c.fill();
          c.beginPath();c.arc(w.x,w.y,22,-Math.PI/2,-Math.PI/2+TAU*left);c.lineWidth=3;c.strokeStyle=rgba(COL.chalk,.8);c.stroke();
        },
        fire(){if(tgt===p){p.fixated=0;if(p.alive||e.caught)record('wisp',!e.caught,e.caught?'Caught by the Hungering Wisp':null);}}});
      if(tgt===p)callout('Kite','A wisp is chasing you','move');
    }},
  chant:{name:'Dark Chant',tag:'Interrupt',cat:'act',
    tips:{all:'Interrupts go in turns. Stop the cast on your turn, and keep your interrupt off cooldown for it.',
      healer:'You have no interrupt. If it goes off the raid takes a hit, so be ready to heal.',
      melee:'Your turn comes every other cast. You must be in melee range of the boss to reach it.',
      ranged:'Your interrupt has a long cooldown. Spend it on someone else\'s turn and you will miss your own.'},
    start(){
      bossCast({name:'Dark Chant',pose:'chant',dur:3.2,interruptible:true,
        onStart(c){
          const p=g.player,bots=aliveUnits(u=>u.role!=='healer'&&!u.isPlayer),canP=p.alive&&p.role!=='healer';
          const who=c.assigned=(canP&&(g.kickTurn++%2===0||!bots.length))?p:(pick(bots)||null);
          if(who===p)callout('Interrupt','Your turn. Stop Dark Chant','act');
          else if(who){c.kickAt=Math.random()<g.pFail*1.5?Infinity:c.start+c.dur*rand(.35,.75);callout('Dark Chant',who.name+' has this interrupt','info');}
        },
        onDone(c){
          for(const u of aliveUnits())hurt(u,30,'Dark Chant',false);
          if(c.assigned===g.player)record('chant',false,'Dark Chant went off on your turn');
          else log('info','Dark Chant went off'+(c.assigned?'. '+c.assigned.name+' missed the interrupt':''));
        }});
    }},
  hex:{name:'Withering Hex',tag:'Dispel',cat:'heal',
    tips:{all:'A few raiders are hexed and lose health until a healer cleanses them. If it lands on you, a defensive helps.',
      healer:'Raiders are hexed. Cleanse the one called out for you straight away. The other healers take the rest.',
      tank:'If it lands on you while you hold the boss, use your mitigation.'},
    start(){
      const p=g.player,tg=shuffle(aliveUnits()).slice(0,N(g.size===20?3:2)),botH=aliveUnits(u=>u.role==='healer'&&!u.isPlayer);
      if(!tg.length)return;
      for(const u of tg)u.hex={tune:g.tune,at:g.t,until:g.t+12,tick:g.t+1,cleanseAt:Infinity,mine:false,judged:false};
      let d=rand(1.4,2.4);const stepD=botH.length>1?rand(1.2,2):rand(2.2,3.2);
      const botTake=u=>{if(botH.length){u.hex.cleanseAt=g.t+d*(Math.random()<g.pFail?3:1);d+=stepD;}};
      if(p.role==='healer'&&p.alive){
        tg[0].hex.mine=true;tg.slice(1).forEach(botTake);
        callout('Cleanse',tg[0].isPlayer?'The hex is on you':tg[0].name+' is hexed','act');
      }else{
        tg.forEach(botTake);
        if(tg.includes(p))callout('Hexed','A healer will cleanse you','info');
      }
    }},
  shatter:{name:'Shatter',tag:'Defensive',cat:'act',
    tips:{all:'Unavoidable raid damage after a short cast. Press your defensive before the cast ends.',
      healer:'Unavoidable raid damage. Top people up before it lands, use your raid heal straight after, and press your own defensive.',
      tank:'Unavoidable. Your mitigation covers it, unless you need it for a Crushing Blow.'},
    start(){
      bossCast({name:'Shatter',pose:'shatter',dur:3,
        onStart(){callout('Defensive','Shatter is being cast','act');},
        onDone(){
          const p=g.player,b=g.boss,had=p.drUntil>g.t,was=p.alive;
          for(const u of aliveUnits()){if(!u.isPlayer&&u.drUntil<=g.t&&Math.random()>g.pFail*3)applyDR(u,.35,1.2);hurt(u,44,'Shatter',false);}
          if(was&&hasGuard())record('shatter',had,had?null:'Took Shatter without a defensive');
          g.shake=Math.min(16,g.shake+8);
          flash(c=>{c.beginPath();c.arc(0,0,ARENA_R,0,TAU);c.fillStyle=rgba(COL.chalk,.25);c.fill();});
          g.ringFx={t:g.t,x:b.x,y:b.y,r:ARENA_R,col:COL.chalk};
        }});
    }},
  blow:{name:'Crushing Blow',tag:'Tank hit',cat:'tank',
    tips:{all:'A heavy hit on whoever holds the boss. Nothing for you to do.',
      tank:'When the boss is on you, have mitigation running as the cast ends. Sunder stacks make it hit harder.',
      healer:'Have a heal landing on the tank as the cast ends.'},
    start(){
      bossCast({name:'Crushing Blow',pose:'blow',dur:2.4,
        onStart(c){
          const p=g.player,t=g.aggro;c.botGuard=Math.random()>g.pFail;if(!t)return;
          if(t===p)callout('Mitigate','Crushing Blow on you','act');
          else if(p.role==='healer')callout('Tank hit','Crushing Blow on '+t.name,'info');
        },
        onDone(c){
          const t=g.aggro;if(!t)return;
          if(t.isPlayer){const had=t.drUntil>g.t;hurt(t,80*amp(t),'Crushing Blow',!had);if(t.role==='tank')record('blow',had,had?null:'Took Crushing Blow with no mitigation');}
          else hurt(t,80*amp(t)*(t.role==='tank'&&c.botGuard?.5:1),'Crushing Blow',false);
          burst(t.x,t.y,10,COL.chalk,200,.4,3);g.shake=Math.min(14,g.shake+4);
        }});
    }},
  sunder:{name:'Sundering Strike',tag:'Tank swap',cat:'tank',
    tips:{all:'Stacks on the tank holding the boss. Nothing for you to do.',
      tank:'Each stack makes the boss hit you harder. Taunt when your co-tank reaches 2 stacks. Never taunt while you still have 2.',
      healer:'A tank with stacks takes far more damage. Watch them until the swap.'},
    start(){
      const t=g.aggro;if(!t)return;
      if(t.role==='tank'){t.sunder++;t.sunderUntil=g.t+18;float(t.x,t.y-38,'Sunder '+t.sunder,'tank');}
      hurt(t,t.role==='tank'?12*amp(t):50,'Sundering Strike',false,true);
    }},
  cleave:{name:'Cleaving Arc',tag:'Boss facing',cat:'tank',
    tips:{all:'A wide arc in front of the boss. It faces the tank, so never stand between them or beside the tank.',
      tank:'The arc goes wherever you stand. Keep yourself on the far side of the boss from the raid. Off the boss, stay out of the front.',
      melee:'Stay behind the boss. If the tanks swap or the boss is dragged and it turns, move with its back.'},
    start(){
      bossCast({name:'Cleaving Arc',pose:'cleave',dur:2.2,
        onStart(c){
          const p=g.player,b=g.boss,t=c.tgt=g.aggro;if(!t){c.skip=true;return;}
          const ox=c.ox=b.x,oy=c.oy=b.y,ang=c.ang=Math.atan2(t.y-oy,t.x-ox),half=c.half=Math.min(1.5,Z(.7)),R=c.R=Z(270);b.faceLock=ang;
          addFx({end:c.end,danger:(x,y,u)=>u!==c.tgt&&coneHit(x,y,ox,oy,ang,half+.12,R+22),draw(cx){drawConeTele(cx,ox,oy,ang,half,R,prog(this),COL.danger);}});
          if(t===p){const n=aliveUnits(u=>u!==t&&coneHit(u.x,u.y,ox,oy,ang,half,R)).length;record('cleave',n<2,n<2?null:'Cleaving Arc was pointed at '+n+' raiders');}
          else{c.tested=p.alive&&coneHit(p.x,p.y,ox,oy,ang,half,R);if(c.tested)callout('Move','You are in front of the boss','danger');}
        },
        onDone(c){
          g.boss.faceLock=null;if(c.skip)return;
          let hitP=false;
          for(const u of aliveUnits())if(coneHit(u.x,u.y,c.ox,c.oy,c.ang,c.half,c.R)){if(u===c.tgt)hurt(u,18,'Cleaving Arc',false);else{hurt(u,62,'Cleaving Arc',true);if(u.isPlayer)hitP=true;}}
          if(c.tgt!==g.player&&(c.tested||hitP))record('cleave',!hitP,hitP?'Hit by Cleaving Arc in front of the boss':null);
          flash(cx=>{cx.beginPath();cx.moveTo(c.ox,c.oy);cx.arc(c.ox,c.oy,c.R,c.ang-c.half,c.ang+c.half);cx.closePath();cx.fillStyle=rgba(COL.danger,.5);cx.fill();});
        }});
    }},
  pool:{name:'Cinder Pool',tag:'Move the boss',cat:'tank',
    tips:{all:'Fire opens under the boss and stays for half a minute. Get out of it and do not go back in.',
      tank:'Fire opens under the boss and stays. While the boss stands in it, it hits 30% harder. Walk the boss out, away from the raid.',
      melee:'Fire opens under the boss, which is where you stand. Step out, wait for the tank to drag the boss clear, then follow it.',
      ranged:'It opens under the boss, not under you. Watch where the boss is dragged so it does not end up on top of you.',
      healer:'The melee take ticks while they move out. Keep them topped up.'},
    start(){
      const b=g.boss,p=g.player,x=b.x,y=b.y,st={ticks:0,bossT:0,judged:false},maxR=Z(88);
      const e=addFx({pool:true,x,y,r:40,end:g.t+34,acc:0,
        danger:(px,py)=>dist(px,py,x,y)<e.r+24,
        tick(dt){
          e.r=Math.min(maxR,e.r+30*dt);e.acc+=dt;
          if(g.aggro===p&&!g.cast&&dist(b.x,b.y,x,y)<e.r+12)st.bossT+=dt;
          if(e.acc>=.5){
            e.acc-=.5;
            for(const u of aliveUnits())if(dist(u.x,u.y,x,y)<e.r){hurt(u,8,'a Cinder Pool',true,true);if(u.isPlayer){st.ticks++;float(u.x,u.y-24,'Fire','danger');}}
          }
          if(Math.random()<dt*10){const q=P(rand(0,e.r),rand(0,360));burst(x+q.x,y+q.y,1,COL.fire,40,.7,3);}
          if(!st.judged&&g.t-e.start>=T(7)){
            st.judged=true;
            if(g.aggro===p){const ok=st.bossT<T(4);record('pool',ok,ok?null:'Left the boss standing in a Cinder Pool');}
            else if(p.alive){const ok=st.ticks<3;record('pool',ok,ok?null:'Stood in a Cinder Pool');}
          }
        },
        draw(c){
          const left=1-prog(e),fade=Math.min(1,left*8);
          const t=g.t,gr=c.createRadialGradient(x,y,e.r*.1,x,y,e.r);gr.addColorStop(0,rgba(COL.call,.42*fade));gr.addColorStop(.6,rgba(COL.fire,.4*fade));gr.addColorStop(1,rgba(COL.danger,.22*fade));
          c.beginPath();c.arc(x,y,e.r,0,TAU);c.fillStyle=rgba([26,8,3],.6*fade);c.fill();c.fillStyle=gr;c.fill();
          c.save();c.clip();c.globalCompositeOperation='lighter';
          for(let i=0;i<16;i++){
            const a=i*2.399,rr=e.r*Math.sqrt((i+.5)/16)*.92,fx=x+Math.cos(a)*rr,fy=y+Math.sin(a)*rr,fl=.6+.4*Math.sin(t*(7+i%4*1.7)+i*1.9),h=(13+6*(i%3))*fl;
            glow(c,fx,fy,20*fl+8,COL.fire,.3*fade);
            c.beginPath();c.moveTo(fx-4.5,fy+3);c.quadraticCurveTo(fx-4+Math.sin(t*9+i)*3,fy-h*.6,fx+Math.sin(t*6+i*2)*4,fy-h);c.quadraticCurveTo(fx+4,fy-h*.5,fx+4.5,fy+3);c.closePath();c.fillStyle=rgba(COL.call,.42*fade);c.fill();
          }
          c.restore();c.beginPath();c.arc(x,y,e.r,0,TAU);
          c.lineWidth=2;c.strokeStyle=rgba(COL.fire,.85*fade);c.setLineDash([10,6]);c.lineDashOffset=-g.t*18;c.stroke();c.setLineDash([]);
        }});
      if(g.aggro===p)callout('Move the boss','A Cinder Pool opened under it','move');
      else if(p.alive&&dist(p.x,p.y,x,y)<130)callout('Fire','Step out of the Cinder Pool','danger');
    }},
  adds:{name:'Shardlings',tag:'Adds',cat:'act',
    tips:{all:'Small adds spawn at the wall and chase the back line. Press Tab to target them and kill them before they burst.',
      tank:'If you are not holding the boss, target an add and Taunt. That pulls every add onto you.',
      healer:'Whoever the adds chase takes steady damage until a tank picks them up.',
      melee:'They run to the back line, so you have to leave the boss to hit them. Go, kill, come straight back.'},
    start(){
      const p=g.player,n=clamp(N(g.size===20?4:2),1,8),bots=aliveUnits(u=>!u.isPlayer&&(u.role==='melee'||u.role==='ranged'));
      const nd=bots.length+(isDps()?1:0),total=Z(Math.max(6,13*.55*bots.length)),hp=total/n,a0=rand(0,360),mine=[];
      for(let i=0;i<n;i++){
        const q=P(ARENA_R-30,a0+i*360/n);
        const a={add:true,name:'Shardling',x:q.x,y:q.y,r:15,hp,maxHp:hp,alive:true,fix:null,taunted:false,swing:0,dot:null,face:0};
        g.adds.push(a);mine.push(a);
      }
      const off=g.units.find(u=>u.role==='tank'&&u.alive&&u!==g.aggro);
      const w=g.wave={t:g.t,mine:0,total,picked:false,need:!!(off&&off.isPlayer),late:false};
      const botAt=off&&!off.isPlayer?g.t+rand(1.5,3):Infinity;
      addFx({end:g.t+22,
        tick(){
          if(!w.picked&&g.t>=botAt&&off.alive){w.picked=true;for(const a of mine)if(a.alive){a.fix=off;a.taunted=true;}}
          if(w.need&&!w.picked&&!w.late&&g.t-w.t>6*g.diff.grace){w.late=true;record('adds',false,'The adds ran loose. Target one and Taunt');}
          if(mine.every(a=>!a.alive))this.end=g.t;
        },
        fire(){
          const left=mine.filter(a=>a.alive);
          for(const a of left){
            a.alive=false;if(g.target===a)g.target=null;
            for(const u of aliveUnits())hurt(u,52/n,'a Shardling burst',false);
            burst(a.x,a.y,20,COL.hex,260,.6,3);
          }
          if(left.length)log('info',left.length+' Shardling'+(left.length>1?'s':'')+' burst');
          if(p.alive&&isDps()){
            const share=w.mine/w.total,ok=share>=.5/nd;
            record('adds',ok,ok?'Did '+Math.round(100*share)+'% of the damage to the adds':'Did not switch to the Shardlings');
          }
          if(g.wave===w)g.wave=null;
        }});
      callout('Adds',g.role==='tank'?(w.need?'Target one and Taunt':'Your co-tank picks them up'):g.role==='healer'?'Watch who they chase':'Tab to target, then kill them','act');
    }},
};
const tipFor=(m,role)=>MECHS[m].tips[role]||MECHS[m].tips.all;
