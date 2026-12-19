'use strict';
/* ================= more mechanics =================
   Six further raid patterns: a tether to break, a knockback, a core to carry out, a shielded burn phase, kill-order adds and a heal absorb. */
const LEECH=[224,80,110];
const warded=e=>!!(e&&e.ward&&e.ward.alive);
Object.assign(MECHS,{
  tether:{name:'Severing Chain',tag:'Break',cat:'move',
    tips:{all:'Two raiders are chained together and both take damage until the chain snaps. If you are one of them, run directly away from your partner.',
      tank:'Never lands on tanks.',
      melee:'Run around the boss away from your partner, not out to the wall, so you keep hitting it.',
      ranged:'Only finish your cast if it is nearly done. The chain ticks until it breaks.',
      healer:'The chained pair take steady damage until they separate. If it is you, move first and heal after.'},
    start(){
      const p=g.player,pool=aliveUnits(u=>u.role!=='tank'&&!u.isPlayer);
      if(!pool.length)return;
      let u1,u2;const near=u=>pool.filter(v=>v!==u).sort((x,y)=>dist(x.x,x.y,u.x,u.y)-dist(y.x,y.y,u.x,u.y))[0];
      if(p.alive&&p.role!=='tank'&&Math.random()<.6){u1=p;u2=near(p);}
      else{u1=pick(pool);u2=near(u1);}
      if(!u2)return;
      const LEN=clamp(Z(320),180,520),dur=T(7),mine=u1===p,home=new Map([[u1,{x:u1.x,y:u1.y}],[u2,{x:u2.x,y:u2.y}]]);
      // a bot chained to the player only goes part of the way, so the player has to run too
      const reach=mine?clamp(LEN-dist(u1.x,u1.y,u2.x,u2.y)-100,0,200):200;
      if(mine)p.chained=g.t+dur;
      const e=addFx({end:g.t+dur,acc:0,broke:false,gone:false,
        seek(u){
          if(u!==u1&&u!==u2)return null;
          const o=u===u1?u2:u1,h=home.get(u);let dx=u.x-o.x,dy=u.y-o.y,d=Math.hypot(dx,dy);
          if(d<1){dx=u.steer;dy=.3;d=Math.hypot(dx,dy);}
          const far=u.isPlayer?200:reach;let x=h.x+dx/d*far,y=h.y+dy/d*far;const r=Math.hypot(x,y);if(r>ARENA_R-40){x*=(ARENA_R-40)/r;y*=(ARENA_R-40)/r;}
          return{x,y};
        },
        tick(dt){
          if(!u1.alive||!u2.alive){e.gone=true;e.end=g.t;return;}
          if(dist(u1.x,u1.y,u2.x,u2.y)>=LEN){e.broke=true;e.end=g.t;return;}
          e.acc+=dt;if(e.acc>=1){e.acc-=1;hurt(u1,8,'Severing Chain',true,true);hurt(u2,8,'Severing Chain',true,true);}
        },
        draw(c){
          if(!u1.alive||!u2.alive)return;
          const d=dist(u1.x,u1.y,u2.x,u2.y)||1,k=clamp(d/LEN,0,1),col=mixc(COL.danger,COL.call,k*k),n=Math.max(4,Math.round(d/15)),nx=-(u2.y-u1.y)/d,ny=(u2.x-u1.x)/d;
          if(mine){c.beginPath();c.arc(u2.x,u2.y,LEN,0,TAU);c.setLineDash([8,10]);c.lineWidth=2;c.strokeStyle=rgba(COL.call,.4);c.stroke();c.setLineDash([]);}
          c.beginPath();
          for(let i=0;i<=n;i++){const f=i/n,w=Math.sin(f*Math.PI)*(1-k)*12*Math.sin(g.t*5+f*9)+(i%2?1:-1)*3.5*(1-k);c[i?'lineTo':'moveTo'](u1.x+(u2.x-u1.x)*f+nx*w,u1.y+(u2.y-u1.y)*f+ny*w);}
          c.lineJoin='round';c.lineCap='round';c.lineWidth=6;c.strokeStyle='rgba(10,15,14,.8)';c.stroke();c.lineWidth=2.8;c.strokeStyle=rgba(col,.95);c.stroke();
          lit(c,()=>{glow(c,u1.x,u1.y,22,col,.5);glow(c,u2.x,u2.y,22,col,.5);});
          if(mine){c.fillStyle=rgba(COL.call,1);c.font='700 14px Figtree,sans-serif';c.textAlign='center';c.fillText('CHAIN '+Math.round(100*k)+'%',(u1.x+u2.x)/2,(u1.y+u2.y)/2-14);}
        },
        fire(){
          if(mine)p.chained=0;
          const mx=(u1.x+u2.x)/2,my=(u1.y+u2.y)/2;
          if(e.broke){burst(mx,my,16,COL.call,220,.5,3);float(mx,my-20,'Chain broken','call');if(mine)record('tether',true,'Broke the chain in '+(g.t-e.start).toFixed(1)+' s');}
          else if(!e.gone){
            hurt(u1,48,'Severing Chain',true);hurt(u2,48,'Severing Chain',true);burst(mx,my,14,COL.danger,200,.5,3);
            if(mine)record('tether',false,'Severing Chain was never broken. Run away from your partner');else log('info','A Severing Chain was not broken');
          }
        }});
      if(mine)callout('Chained','Run away from '+u2.name,'move');
    }},
  knock:{name:'Gale Burst',tag:'Knockback',cat:'move',
    tips:{all:'The boss throws everyone straight back, and the wall is live while it does. Stand inside the dashed line near the boss, so the push leaves you short of the wall.',
      tank:'You are already close. Check that your back is not to the nearest wall.',
      melee:'You are already close. Shift toward the middle of the room if the boss is near a wall.',
      ranged:'Walk in toward the boss during the cast, then walk back out after the push.',
      healer:'Walk in with the ranged. Anyone thrown into the wall needs a big heal.'},
    start(){
      bossCast({name:'Gale Burst',pose:'ring',dur:3.2,
        onStart(c){
          const b=g.boss,p=g.player,ox=c.ox=b.x,oy=c.oy=b.y,D=175,RIM=c.RIM=ARENA_R-66;
          c.land=(x,y)=>{const dx=x-ox,dy=y-oy,d=Math.hypot(dx,dy)||1;return{x:x+dx/d*D,y:y+dy/d*D};};
          c.bad=(x,y,pad)=>{const q=c.land(x,y);return Math.hypot(q.x,q.y)>RIM-pad;};
          const edge=[];
          for(let i=0;i<64;i++){const a=i*TAU/64,ux=Math.cos(a),uy=Math.sin(a),bd=ox*ux+oy*uy,s=-bd+Math.sqrt(Math.max(0,bd*bd-(ox*ox+oy*oy-RIM*RIM))),r=Math.max(0,s-D);edge.push([ox+ux*r,oy+uy*r]);}
          c.tested=p.alive;
          addFx({end:c.end,danger:(x,y)=>c.bad(x,y,26),draw(cx){
            const k=prog(this),t=g.t;cx.save();clipArena(cx);
            cx.beginPath();cx.arc(0,0,ARENA_R,0,TAU);cx.arc(0,0,RIM,0,TAU,true);cx.fillStyle=rgba(COL.danger,.14+.22*k+.05*Math.sin(t*14));cx.fill('evenodd');
            cx.beginPath();cx.arc(0,0,RIM,0,TAU);cx.lineWidth=2.5;cx.strokeStyle=rgba(COL.danger,.95);cx.stroke();
            cx.beginPath();edge.forEach((q,i)=>cx[i?'lineTo':'moveTo'](q[0],q[1]));cx.closePath();
            cx.fillStyle=rgba(COL.safe,.06+.05*k);cx.fill();cx.setLineDash([10,7]);cx.lineWidth=2.5;cx.strokeStyle=rgba(COL.safe,.9);cx.stroke();cx.setLineDash([]);
            for(let i=0;i<10;i++){
              const a=i*TAU/10,r=BOSS_R+28+((t*90+i*23)%120),x=ox+Math.cos(a)*r,y=oy+Math.sin(a)*r;
              cx.save();cx.translate(x,y);cx.rotate(a);cx.beginPath();cx.moveTo(-6,-7);cx.lineTo(3,0);cx.lineTo(-6,7);cx.lineWidth=2.5;cx.strokeStyle=rgba(COL.chalk,.2+.35*k);cx.stroke();cx.restore();
            }
            if(p.alive){
              const q=c.land(p.x,p.y),qr=Math.hypot(q.x,q.y),bad=qr>RIM,col=bad?COL.danger:COL.safe;
              if(qr>ARENA_R-16){q.x*=(ARENA_R-16)/qr;q.y*=(ARENA_R-16)/qr;}
              cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(q.x,q.y);cx.setLineDash([5,7]);cx.lineWidth=2;cx.strokeStyle=rgba(col,.8);cx.stroke();cx.setLineDash([]);
              cx.beginPath();cx.arc(q.x,q.y,13,0,TAU);cx.fillStyle=rgba(col,.25);cx.fill();cx.lineWidth=2.5;cx.strokeStyle=rgba(col,.95);cx.stroke();
            }
            cx.restore();
          }});
          callout('Knockback',c.bad(p.x,p.y,0)?'Move in. You would hit the wall':'You are safe here. Stay inside the line','move');
        },
        onDone(c){
          const moved=aliveUnits().map(u=>{const q=c.land(u.x,u.y);return{u,vx:(q.x-u.x)/.3,vy:(q.y-u.y)/.3};}),ox=c.ox,oy=c.oy;
          if(g.pcast){g.pcast=null;float(g.player.x,g.player.y-38,'Cast cancelled','dim');}
          g.shake=Math.min(12,g.shake+7);burst(ox,oy,30,COL.chalk,360,.5,3);
          addFx({end:g.t+.3,
            tick(dt){for(const m of moved)if(m.u.alive){m.u.x+=m.vx*dt;m.u.y+=m.vy*dt;clampArena(m.u);}},
            draw(cx){const k=prog(this);cx.save();cx.globalCompositeOperation='lighter';cx.beginPath();cx.arc(ox,oy,BOSS_R+20+230*k,0,TAU);cx.lineWidth=14*(1-k)+1;cx.strokeStyle=rgba(COL.chalk,.6*(1-k));cx.stroke();cx.restore();},
            fire(){
              let hitP=false;
              for(const m of moved){const u=m.u;if(u.alive&&Math.hypot(u.x,u.y)>c.RIM){hurt(u,58,'the wall during Gale Burst',true);burst(u.x,u.y,10,COL.danger,180,.4,3);if(u.isPlayer)hitP=true;}}
              if(c.tested)record('knock',!hitP,hitP?'Thrown into the wall by Gale Burst':null);
            }});
        }});
    }},
  bomb:{name:'Unstable Core',tag:'Carry out',cat:'move',
    tips:{all:'One raider carries a core that blows up in a wide circle and leaves a burning patch behind. If it is yours, take it to the wall, away from everyone. If not, keep clear of the carrier.',
      tank:'Never lands on tanks. Keep the boss away from the patch it leaves.',
      melee:'If it is yours, leave early. It is a long way from the boss to the wall.',
      ranged:'If it is yours, go to the wall behind you, not across the room.',
      healer:'The carrier takes a hit when it goes off. Top them up as they run.'},
    start(){
      const p=g.player,b=g.boss,ok=u=>u.role!=='tank',pool=aliveUnits(u=>ok(u)&&!u.isPlayer);
      const m=(p.alive&&ok(p)&&(Math.random()<.45||!pool.length))?p:pick(pool);if(!m)return;
      const R=Z(140),st={hit:0,pin:false};let spot=null,bs=1e9;
      for(let i=0;i<24;i++){
        const q=P(ARENA_R-50,i*15);if(dist(q.x,q.y,b.x,b.y)<R+80)continue;
        const s=dist(q.x,q.y,m.x,m.y)+260*aliveUnits(u=>u!==m&&dist(u.x,u.y,q.x,q.y)<R).length;if(s<bs){bs=s;spot=q;}
      }
      if(m===p)p.bomb=g.t+T(6);
      const e=circleFx({follow:m,r:R,dur:6,dmg:50,src:'Unstable Core',
        onHit(u){st.hit++;if(u===p)st.pin=true;},
        after(){
          const x=m.x,y=m.y;hurt(m,18,'Unstable Core',false);g.shake=Math.min(12,g.shake+4);
          const patch=addFx({x,y,r:R*.6,end:g.t+14,acc:0,
            danger:(px,py)=>dist(px,py,x,y)<patch.r+22,
            tick(dt){
              patch.acc+=dt;if(patch.acc<.5)return;patch.acc-=.5;
              for(const u of aliveUnits())if(dist(u.x,u.y,x,y)<patch.r){hurt(u,7,'the patch left by an Unstable Core',true,true);if(u.isPlayer)float(u.x,u.y-24,'Burning','danger');}
            },
            draw(c){
              const fade=Math.min(1,(1-prog(patch))*6),t=g.t;
              const gr=c.createRadialGradient(x,y,6,x,y,patch.r);gr.addColorStop(0,rgba(COL.hex,.4*fade));gr.addColorStop(1,rgba(COL.danger,.16*fade));
              c.beginPath();c.arc(x,y,patch.r,0,TAU);c.fillStyle=rgba([20,8,24],.55*fade);c.fill();c.fillStyle=gr;c.fill();
              c.lineWidth=2;c.setLineDash([6,6]);c.lineDashOffset=t*14;c.strokeStyle=rgba(COL.hex,.85*fade);c.stroke();c.setLineDash([]);
              lit(c,()=>{for(let i=0;i<7;i++){const a=i*2.399+t*.4,rr=patch.r*(.25+.6*((i*.37)%1));glow(c,x+Math.cos(a)*rr,y+Math.sin(a)*rr,12+5*Math.sin(t*5+i),COL.hex,.35*fade);}});
            }});
          if(m===p){
            const nearBoss=dist(x,y,b.x,b.y)<200,inRoom=Math.hypot(x,y)<ARENA_R-120,good=!st.hit&&!nearBoss&&!inRoom;
            record('bomb',good,st.hit?'Your Unstable Core hit '+st.hit+' raider'+(st.hit>1?'s':''):nearBoss?'Dropped the Unstable Core next to the boss':inRoom?'Dropped the Unstable Core in the middle of the room. Take it to the wall':null);
          }else if(p.alive)record('bomb',!st.pin,st.pin?'Stood next to the Unstable Core':null);
        }});
      e.seek=u=>u===m?spot:null;
      const d0=e.draw;
      e.draw=c=>{
        d0(c);if(!m.alive)return;
        const k=prog(e),left=(e.end-g.t);
        lit(c,()=>{glow(c,m.x,m.y-30,10+8*k+3*Math.sin(g.t*(8+10*k)),COL.hex,.9);glow(c,m.x,m.y-30,5,WHITE,.9);});
        c.fillStyle=rgba(COL.chalk,1);c.font='700 14px Figtree,sans-serif';c.textAlign='center';c.fillText((m===p?'YOUR CORE ':'CORE ')+Math.max(0,left).toFixed(1),m.x,m.y-48);
        if(m===p&&spot){c.beginPath();c.moveTo(p.x,p.y);c.lineTo(spot.x,spot.y);c.setLineDash([5,8]);c.lineWidth=2;c.strokeStyle=rgba(COL.call,.45);c.stroke();c.setLineDash([]);}
      };
      addFx(e);
      if(m===p){callout('Carry it out','Unstable Core is on you. Take it to the wall','move');if(spot)g.goal={x:spot.x,y:spot.y,until:g.t+T(6),label:'Drop here'};}
      else if(p.alive)callout('Core out','Stay clear of '+m.name,'info');
    }},
  shell:{name:'Warding Shell',tag:'Burn',cat:'act',
    tips:{all:'The boss wraps itself in a shell and pulses damage through the raid until the shell is broken. Everything you have goes into the boss, now.',
      tank:'Keep the boss still so the melee lose no time, and keep attacking. Your damage counts too.',
      healer:'The raid takes a pulse every two seconds until the shell breaks. This is where your raid heal goes.',
      melee:'Use your burst cooldown as the shell goes up. Stay on the boss.',
      ranged:'Use your burst cooldown as the shell goes up, and do not move unless you must.'},
    start(){
      const b=g.boss,p=g.player;if(b.shell)return;
      const win=14*g.diff.grace*(g.tune?g.tune.warn:1),max=Z(g.rate*6.2),st=g.stats,d0=st.dmg,p0=st.pot,n0=aliveUnits().length;
      const sh=b.shell={hp:max,max,start:g.t,until:g.t+win};
      const e=addFx({end:g.t+win,acc:0,broke:false,
        tick(dt){
          if(b.shell!==sh){e.end=g.t;return;}
          if(sh.hp<=0){e.broke=true;e.end=g.t;return;}
          e.acc+=dt;if(e.acc<2)return;e.acc-=2;
          for(const u of aliveUnits())hurt(u,6,'Warding Shell',false,true);
          g.spells.push({k:'pop',x:b.x,y:b.y,col:COL.call,t:g.t,dur:.4,r:150});
        },
        fire(){
          if(b.shell!==sh)return;b.shell=null;
          if(e.broke){b.stagAt=g.t;burst(b.x,b.y,30,COL.call,300,.7,4);float(b.x,b.y-BOSS_R-34,'Shell broken','call');sfx('kick');log('info','Warding Shell broken in '+(g.t-e.start).toFixed(1)+' s');}
          else{for(const u of aliveUnits())hurt(u,45,'Warding Shell',false);g.shake=Math.min(12,g.shake+8);burst(b.x,b.y,30,COL.danger,320,.7,4);log('info','Warding Shell was not broken in time');}
          if(!p.alive)return;
          if(g.role==='healer'){const lost=n0-aliveUnits().length;record('shell',!lost,lost?lost+' raider'+(lost>1?'s':'')+' died during Warding Shell':null);}
          else{const dp=(st.dmg-d0)/Math.max(.01,st.pot-p0),good=dp>=.7;record('shell',good,(good?'Did ':'Only did ')+Math.round(100*dp)+'% of your damage target into the shell');}
        }});
      callout('Burn the shell',g.role==='healer'?'Raid damage until it breaks':'Everything into the boss','act');
    }},
  pair:{name:'Bound Pair',tag:'Kill order',cat:'act',
    tips:{all:'Two adds arrive together. The Warder shields the Husk, so nothing hurts the Husk until the Warder is dead. Press Tab until the Warder is your target, and kill it first.',
      tank:'If you are not holding the boss, target one and Taunt. That pulls both onto you.',
      healer:'Whoever they chase takes steady damage. Any of them still up at the end bursts on the raid.',
      melee:'Check your target before you spend a finisher. Damage into a warded Husk is thrown away.',
      ranged:'Check your target. The Warder is the gold one with the beam coming out of it.'},
    start(){
      const p=g.player,bots=aliveUnits(u=>!u.isPlayer&&(u.role==='melee'||u.role==='ranged'));
      const nd=bots.length+(isDps()?1:0),total=Z(Math.max(6,13*.55*bots.length)),a0=rand(0,360),q1=P(ARENA_R-30,a0),q2=P(ARENA_R-30,a0+26);
      const mk=(q,kind,name,hp,r)=>({add:true,kind,name,x:q.x,y:q.y,r,hp,maxHp:hp,alive:true,fix:null,taunted:false,swing:0,dot:null,face:0});
      const husk=mk(q2,'husk','Husk',total*.58,19),warder=mk(q1,'warder','Warder',total*.42,17),mine=[warder,husk];
      husk.ward=warder;warder.side=-34;husk.side=34;g.adds.push(warder,husk);
      const off=g.units.find(u=>u.role==='tank'&&u.alive&&u!==g.aggro);
      const w=g.wave={t:g.t,mine:0,wasted:0,total,picked:false,need:!!(off&&off.isPlayer),late:false};
      const botAt=off&&!off.isPlayer?g.t+rand(1.5,3):Infinity;
      addFx({end:g.t+24,said:false,
        tick(){
          if(!w.picked&&g.t>=botAt&&off.alive){w.picked=true;for(const a of mine)if(a.alive){a.fix=off;a.taunted=true;}}
          if(w.need&&!w.picked&&!w.late&&g.t-w.t>6*g.diff.grace){w.late=true;record('pair',false,'The Bound Pair ran loose. Target one and Taunt');}
          if(!warder.alive&&husk.alive&&!this.said){this.said=true;float(husk.x,husk.y-40,'Ward down','call');}
          if(mine.every(a=>!a.alive))this.end=g.t;
        },
        fire(){
          const left=mine.filter(a=>a.alive);
          for(const a of left){
            a.alive=false;if(g.target===a)g.target=null;
            for(const u of aliveUnits())hurt(u,26,'the '+a.name+' bursting',false);
            burst(a.x,a.y,20,COL.hex,260,.6,3);
          }
          if(left.length)log('info','The '+left.map(a=>a.name).join(' and ')+' burst');
          if(p.alive&&isDps()){
            const share=w.mine/w.total,waste=w.wasted/Math.max(.01,w.wasted+w.mine),wrong=waste>=.35,good=share>=.5/nd&&!wrong;
            record('pair',good,wrong?'Hit the Husk while it was warded. Kill the Warder first':good?'Did '+Math.round(100*share)+'% of the damage to the Bound Pair':'Did not switch to the Bound Pair');
          }
          if(g.wave===w)g.wave=null;
        }});
      callout('Kill order',g.role==='tank'?(w.need?'Target one and Taunt':'Your co-tank picks them up'):g.role==='healer'?'Watch who they chase':'Warder first, then the Husk','act');
    }},
  absorb:{name:'Leech Mark',tag:'Heal through',cat:'heal',
    tips:{all:'A few raiders are marked. The mark swallows healing and drains them until enough healing has gone in. If it is on you, a self-heal or a defensive helps.',
      healer:'The mark swallows your healing until it is used up. Pour heals into the raider called out for you until it clears. The other healers take the rest.',
      tank:'If it lands on you while you hold the boss, use your mitigation. Healing will not reach you until the mark is gone.'},
    start(){
      const p=g.player,tg=shuffle(aliveUnits()).slice(0,N(g.size===20?3:2)),botH=aliveUnits(u=>u.role==='healer'&&!u.isPlayer),isH=p.role==='healer'&&p.alive;
      if(!tg.length)return;
      let d=rand(3,4.5);
      tg.forEach((u,i)=>{
        const mine=isH&&i===0;
        const amt=Z(mine?46:40);
        u.leech={tune:g.tune,left:amt,max:amt,at:g.t,until:g.t+11*g.diff.grace,tick:g.t+1,mine,clearAt:Infinity};
        if(!mine&&botH.length){u.leech.clearAt=g.t+d*(Math.random()<g.pFail?3:1);d+=botH.length>1?rand(1.2,2):rand(2.5,3.5);}
      });
      if(isH)callout('Heal through',tg[0].isPlayer?'Leech Mark is on you':tg[0].name+' has Leech Mark','act');
      else if(tg.includes(p))callout('Marked','Healing will not reach you until it clears','info');
    }},
});
Object.assign(UPTIME_COST,{tether:.3,knock:1.2,bomb:.9,shell:8,pair:8});

/* per-unit upkeep for Leech Mark, called from the engine's unit loop */
function leechUpdate(u,t){
  const L=u.leech;if(!L)return;
  if(t>=L.clearAt){u.leech=null;float(u.x,u.y-38,'Mark cleared','healer');burst(u.x,u.y,6,COL.healer,70,.5,2);return;}
  if(t>=L.until){
    u.leech=null;hurt(u,34,'Leech Mark',false);
    if(L.mine)record('absorb',false,'Leech Mark on '+(u.isPlayer?'you':u.name)+' was never healed through');
  }else if(t>=L.tick){L.tick+=1;hurt(u,4,'Leech Mark',false,true);}
}
/* how much of a heal the mark swallows; returns the part that gets through, or -1 if the heal does nothing at all */
function leechEat(u,amt,src){
  const L=u.leech;if(!L)return{pass:amt,eat:0};
  if(L.mine&&!(src&&src.isPlayer))return{pass:0,eat:0};
  const eat=Math.min(amt,L.left);L.left-=eat;
  if(L.left<=.01){
    u.leech=null;float(u.x,u.y-38,'Mark cleared','healer');
    if(L.mine)record('absorb',true,'Healed through Leech Mark in '+(g.t-L.at).toFixed(1)+' s');
  }
  return{pass:amt-eat,eat};
}
function drawLeech(c,u,r){
  const L=u.leech,k=clamp(L.left/L.max,0,1),t=g.t;
  c.beginPath();c.arc(u.x,u.y,r+11,0,TAU);c.lineWidth=5;c.strokeStyle='rgba(10,15,14,.75)';c.stroke();
  c.beginPath();c.arc(u.x,u.y,r+11,-Math.PI/2,-Math.PI/2+TAU*k);c.lineWidth=3;c.strokeStyle=rgba(LEECH,.95);c.stroke();
  lit(c,()=>{glow(c,u.x,u.y,r+16+2*Math.sin(t*5),LEECH,.4);for(let i=0;i<3;i++){const ph=(t*.9+i/3)%1,a=i*2.1+t;glow(c,u.x+Math.cos(a)*(r+12)*(1-ph),u.y+Math.sin(a)*(r+12)*(1-ph)-ph*18,4,LEECH,.8*(1-ph));}});
}
/* the Warder and the Husk */
function drawPairAdd(c,a){
  const t=g.t,ward=a.kind==='warder',imm=warded(a);
  if(ward){
    const h=g.adds.find(x=>x.ward===a&&x.alive);
    if(h)lit(c,()=>{
      const d=dist(a.x,a.y,h.x,h.y)||1,nx=-(h.y-a.y)/d,ny=(h.x-a.x)/d;
      c.beginPath();for(let i=0;i<=10;i++){const f=i/10,w=Math.sin(f*Math.PI)*5*Math.sin(t*9+f*12);c[i?'lineTo':'moveTo'](a.x+(h.x-a.x)*f+nx*w,a.y+(h.y-a.y)*f+ny*w);}
      c.lineWidth=5;c.strokeStyle=rgba(COL.call,.3);c.stroke();c.lineWidth=2;c.strokeStyle=rgba(COL.call,.9);c.stroke();
    });
  }
  c.beginPath();c.ellipse(a.x+3,a.y+5,a.r+2,a.r-3,0,0,TAU);c.fillStyle='rgba(0,0,0,.45)';c.fill();
  c.save();c.translate(a.x,a.y);c.rotate(a.face);
  c.beginPath();
  if(ward){for(let k=0;k<6;k++){const q=k*TAU/6;c[k?'lineTo':'moveTo'](Math.cos(q)*(a.r+2),Math.sin(q)*(a.r+2));}}
  else for(let k=0;k<12;k++){const r=k%2?10:a.r+4,q=k*TAU/12;c[k?'lineTo':'moveTo'](Math.cos(q)*r,Math.sin(q)*r);}
  c.closePath();c.fillStyle=ward?'#6b5320':a.taunted?'#4a3a66':'#5a2a78';c.fill();c.lineWidth=2.5;c.lineJoin='round';c.strokeStyle=rgba(ward?COL.call:COL.hex,1);c.stroke();
  if(ward){c.beginPath();c.moveTo(9,0);c.lineTo(0,-7);c.lineTo(-9,0);c.lineTo(0,7);c.closePath();c.fillStyle=rgba(COL.call,.9);c.fill();}
  c.beginPath();c.arc(ward?12:8,0,3,0,TAU);c.fillStyle=rgba(COL.chalk,1);c.fill();
  c.restore();
  if(imm){
    c.beginPath();c.arc(a.x,a.y,a.r+11,0,TAU);c.fillStyle=rgba(COL.call,.1+.05*Math.sin(t*6));c.fill();c.lineWidth=2.5;c.setLineDash([7,5]);c.lineDashOffset=-t*20;c.strokeStyle=rgba(COL.call,.9);c.stroke();c.setLineDash([]);
  }
  if(g.t-(a.hitAt??-9)<.1)lit(c,()=>glow(c,a.x,a.y,a.r+8,WHITE,.4));
  const top=a.y-a.r-(imm?24:16);
  c.fillStyle='rgba(0,0,0,.65)';c.fillRect(a.x-20,top,40,5);c.fillStyle=rgba(ward?COL.call:COL.danger,1);c.fillRect(a.x-20,top,40*clamp(a.hp/a.maxHp,0,1),5);
  c.font='700 11px Figtree,sans-serif';c.textAlign='center';c.fillStyle=rgba(imm?COL.call:COL.chalk,.95);c.fillText(imm?'Husk · warded':a.name,a.x,top-5);
  if(g.target===a)targetRing(c,a);
}
