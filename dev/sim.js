/* test pilot: not part of the page */
(function(){
const origHome=homeOf;let over=null;
homeOf=function(u){return u.isPlayer&&over?over:origHome(u);};
const ab=f=>g.spec.abil.find(f);
function pilot(dt,o){
  const p=g.player,t=g.t;if(!p.alive||g.over)return;
  over=null;
  const adds=g.adds.filter(a=>a.alive);
  if(o.afk){p.moving=false;return;}
  if(isDps()&&adds.length&&!o.noadds){
    const live=adds.filter(a=>!(a.ward&&a.ward.alive));let n=live[0]||adds[0];for(const a of live)if(dist(a.x,a.y,p.x,p.y)<dist(n.x,n.y,p.x,p.y))n=a;
    g.target=n;
    if(g.role==='melee'){const d=dist(n.x,n.y,p.x,p.y)||1;over={x:n.x+(p.x-n.x)/d*40,y:n.y+(p.y-n.y)/d*40};}
  }else if(isDps())g.target=null;
  if(!o.still){
    if(g.aggro===p&&t>=(g._spot||0)){g._spot=t+.4;updateTankSpot();}
    const sx=p.x,sy=p.y;botUpdate(p,dt);
    // player speed is 200, bots 188: close enough
    if(p.moving){p.dir={x:(p.x-sx)/(Math.hypot(p.x-sx,p.y-sy)||1),y:(p.y-sy)/(Math.hypot(p.x-sx,p.y-sy)||1)};
      if(g.pcast&&t>=g.fleetUntil){g.pcast=null;g.stats.cancels++;}}
  }else p.moving=false;
  if(t<0)return;
  const c=g.cast;
  if(c&&c.interruptible&&c.assigned===p&&(t-c.start)/c.dur>.3){const k=ab(a=>a.u==='kick');if(k)tryAbility(k);}
  if(g.role==='tank'){
    const tn=ab(a=>a.u==='taunt'),r=g.swapReq,w=g.wave;
    if(r&&r.by===p&&t-r.t>.8&&p.sunder<2){g.target=null;tryAbility(tn);}
    else if(w&&w.need&&!w.picked&&adds.length&&t-w.t>1){g.target=adds[0];tryAbility(tn);g.target=null;}
    const gd=g.spec.abil.filter(a=>a.u==='guard'||a.dr);
    const need=(c&&c.pose==='blow'&&g.aggro===p&&c.end-t<1.2)||p.hp/p.maxHp<.45;
    if(need&&p.drUntil<=t)for(const a of gd){if(!blocked(a)){tryAbility(a);break;}}
  }else{
    const gd=ab(a=>a.u==='guard');
    if(gd&&p.hp/p.maxHp<.5&&p.drUntil<=t)tryAbility(gd);
  }
  if(g.role==='healer'){
    const cl=ab(a=>a.u==='cleanse'),hx=g.units.find(u=>u.alive&&u.hex&&u.hex.mine&&t-u.hex.at>.8);
    g.hover=null;
    if(hx&&!blocked(cl)){g.sel=hx;tryAbility(cl);}
    if(g.pcast||t<g.gcdUntil)return;
    const lm=!o.noleech&&g.units.find(u=>u.alive&&u.leech&&u.leech.mine);
    if(lm){g.sel=lm;for(const id of['surge','mend','swell','ripple']){const a=g.spec.byId[id];if(a&&!blocked(a)){tryAbility(a);return;}}return;}
    const al=aliveUnits().sort((a,z)=>a.hp/a.maxHp-z.hp/z.maxHp),low=al[0],lr=low.hp/low.maxHp,hurtN=al.filter(u=>u.hp/u.maxHp<.75).length;
    const A=g.spec.byId;g.sel=low;
    const tryv=a=>{if(a&&!blocked(a)){tryAbility(a);return true;}return false;};
    if(hurtN>=g.size*.5&&(tryv(A.rally)||tryv(A.downpour)))return;
    if(lr>.92)return;
    if(g.spec.id==='mender'){
      if(lr<.55&&tryv(A.surge))return;
      if(!low.hots.bloom&&lr<.85&&tryv(A.bloom))return;
      if(lr<.8&&tryv(A.mend))return;
    }else{
      if(!low.hots.ripple&&tryv(A.ripple))return;
      if(lr<.7&&tryv(A.swell))return;
      if(hurtN>=3&&tryv(A.well))return;
      if(lr<.8)tryv(A.ripple);
    }
    return;
  }
  const s=o.spam?g.spec.abil[0]:suggest();if(s)tryAbility(s);
}
window.sim=function(o){
  o=Object.assign({spec:'duelist',enc:'kiln',diff:'standard',size:'10',skill:'steady'},o);
  const keep=JSON.stringify(S),ls=localStorage.getItem('drypull.v1');
  Object.assign(S,{spec:o.spec,enc:o.enc,diff:o.diff,size:o.size,skill:o.skill,sound:false,pace:'1'});
  if(o.enc==='cal'&&!S.custom.some(e=>e.id==='cal'))S.custom.push({id:'cal',name:'Cal',level:'Custom',length:120,phases:[{name:'x',hp:100}],rows:[]});
  let err=null,res;
  try{
    startFight();let n=0;const dt=1/30;
    while(!g.over&&n++<30*400){pilot(dt,o);update(dt);if(o.draw&&n%30===0){render(dt);hud();}}
    const st=g.stats,ms=Object.entries(st.mech);
    res={kind:g.ending?g.ending.kind:'none',t:+g.t.toFixed(0),boss:Math.round(100*g.boss.hp/g.boss.maxHp),alive:aliveUnits().length,
      dp:st.pot?+(st.dmg/st.pot).toFixed(2):null,act:+(st.active/Math.max(1,st.fight)).toFixed(2),heal:Math.round(st.heal),
      mech:ms.map(([k,m])=>k+' '+m.ok+'/'+m.seen).join(', '),by:g.deathBy,grade:(document.querySelector('.grade')||{}).textContent,
      bad:g.log.filter(l=>l.kind==='bad').map(l=>l.text)};
  }catch(e){err=e.stack||String(e);}
  try{leave();}catch(e){err=(err||'')+' leave:'+e.message;}
  Object.assign(S,JSON.parse(keep));if(ls===null)localStorage.removeItem('drypull.v1');else localStorage.setItem('drypull.v1',ls);
  return err?{err}:res;
};
})();
