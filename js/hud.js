'use strict';
/* ================= HUD ================= */
const H={};
const keyLabel=k=>k==='Space'?'Space':k;
function buildHud(){
  const sp=g.spec;
  $('#bossName').textContent=g.enc.name;
  $('#frames').style.setProperty('--fc',g.size===20?4:2);
  $('#frames').innerHTML=g.units.map(u=>`<div class="rf${u.isPlayer?' me':''}" data-id="${u.id}" style="--rc:var(${ROLEMETA[u.role].css})"><i></i><span>${esc(u.name)}</span><em></em><u>${ROLEMETA[u.role].kind}</u></div>`).join('');
  H.frames=[...document.querySelectorAll('.rf')].map(el=>({el,bar:el.querySelector('i'),tag:el.querySelector('em'),sub:el.querySelector('u'),u:g.units[+el.dataset.id]}));
  for(const f of H.frames){
    f.el.onmouseenter=()=>{g.hover=f.u;};f.el.onmouseleave=()=>{if(g.hover===f.u)g.hover=null;};
    f.el.onclick=()=>{g.sel=f.u;};
  }
  $('#actions').innerHTML=sp.abil.map(a=>`<button class="ab${a.off?' util':''}" type="button" data-id="${a.id}" title="${esc(a.name+': '+a.desc)}"><span class="ic"><canvas data-ic="${sp.id}.${a.id}" width="112" height="112"></canvas><i></i><em></em><kbd>${keyLabel(a.key)}</kbd></span><b>${esc(a.name)}</b></button>`).join('');
  paintIcons($('#actions'));
  H.abs=[...document.querySelectorAll('.ab')].map(el=>({el,ov:el.querySelector('i'),txt:el.querySelector('em'),ab:sp.byId[el.dataset.id]}));
  for(const a of H.abs)a.el.onclick=()=>{tryAbility(a.ab);a.el.blur();};
  H.procNames={};for(const a of sp.abil)if(a.proc)H.procNames[a.proc.id]=a.proc.name;
  H.buffName=(sp.abil.find(a=>a.u==='buff')||{}).name||'Burst';
  H.dotAb=sp.abil.find(a=>a.dot);
  H.ic={dr:(sp.abil.find(a=>a.u==='guard'||a.dr)||{}).id,buff:(sp.abil.find(a=>a.u==='buff')||{}).id,fleet:(sp.abil.find(a=>a.u==='fleet')||{}).id,speed:(sp.abil.find(a=>a.u==='speed')||{}).id};
  const res=$('#meRes');
  res.className='res'+(sp.res.points?' pips':'');res.style.setProperty('--rc',`var(${sp.css})`);
  res.innerHTML=sp.res.points?Array.from({length:sp.res.max},()=>'<i></i>').join(''):'<i></i><b></b>';
  H.pips=sp.res.points?[...res.querySelectorAll('i')]:null;
  $('#timers').style.display=S.timers?'':'none';
  $('#meterTitle').textContent=g.role==='healer'?'Healing per second':'Damage per second';
  $('#feed').textContent='';$('#auras').innerHTML='';$('#logbox').innerHTML='';$('#meterRows').innerHTML='';
  H.auraKey='';H.slowT=0;
}
function hud(){
  const t=g.t,p=g.player,b=g.boss,sp=g.spec;
  $('#bossHp').style.width=(100*b.hp/b.maxHp).toFixed(1)+'%';
  $('#bossHpTxt').textContent=Math.ceil(100*b.hp/b.maxHp)+'%'+(b.shell?' · shell '+Math.ceil(100*clamp(b.shell.hp/b.shell.max,0,1))+'%':'');
  $('#phaseName').textContent='Phase '+(g.phase+1)+' · '+g.enc.phases[g.phase].name;
  const pn=$('#phaseNote'),nt=g.enc.phases[g.phase].note||'';if(pn.textContent!==nt){pn.textContent=nt;pn.hidden=!nt;}
  $('#clock').textContent=mmss(t)+' · enrage '+mmss(g.enrageAt);
  const cw=$('#bossCastWrap'),c=g.cast;
  cw.classList.toggle('on',!!c);cw.classList.toggle('kick',!!(c&&c.interruptible));
  if(c){$('#bossCast').style.width=(100*clamp((t-c.start)/c.dur,0,1)).toFixed(1)+'%';$('#bossCastTxt').textContent=c.name+(c.interruptible?' · interruptible':'')+'  '+Math.max(0,c.end-t).toFixed(1);}
  // target line
  const e=enemy(),tl=$('#targetLine'),addsUp=g.adds.some(a=>a.alive);
  if(addsUp){tl.style.display='';tl.textContent='Target: '+(e.add?e.name+' '+Math.ceil(100*clamp(e.hp/e.maxHp,0,1))+'%'+(warded(e)?' · warded, kill the Warder first':''):g.enc.name)+' · Tab switches';}
  else tl.style.display='none';
  // raid frames
  const tgt=g.role==='healer'?targetOf():null;
  for(const f of H.frames){
    const u=f.u;f.bar.style.width=(100*u.hp/u.maxHp)+'%';
    const hot=Object.keys(u.hots).length>0;
    f.el.className='rf'+(u.isPlayer?' me':'')+(u.alive?'':' dead')+(u.hex?' hexed':'')+(u.leech?' leeched':'')+(tgt===u?' sel':'')+(hot?' hot':'');
    f.tag.textContent=u.sunder?'S'+u.sunder:(g.aggro===u&&u.alive?'boss':'');
    f.sub.textContent=u.hex?'hexed':u.leech?'marked':ROLEMETA[u.role].kind;
  }
  // action bar
  const gcdLeft=Math.max(0,g.gcdUntil-t),sug=S.hints&&p.alive&&!g.ending?suggest():null;
  for(const a of H.abs){
    const ab=a.ab,cd=(g.cds[ab.id]??-99)-t,gl=ab.off?0:gcdLeft;
    if(cd>gl&&cd>0){a.ov.style.height=(100*cd/ab.cd)+'%';a.txt.textContent=cd<10?cd.toFixed(1):Math.ceil(cd);}
    else{a.ov.style.height=gl>0?(100*gl/sp.gcd)+'%':'0';a.txt.textContent='';}
    const lit=ab.lit&&g.procs[ab.id]>t;
    const live=(ab.u==='guard'&&p.drUntil>t&&cd>0)||(ab.u==='fleet'&&g.fleetUntil>t)||(ab.u==='buff'&&g.dmgBuff.until>t)||(ab.u==='speed'&&g.speedUntil>t)||(g.pcast&&g.pcast.ab===ab);
    const no=((ab.cost||0)>g.res+1e-6&&!(lit&&ab.lit.free))||(ab.need&&g.res<ab.need);
    a.el.className='ab'+(ab.off?' util':'')+(lit?' lit':'')+(live?' live':'')+(no?' no':'')+(sug===ab?' hint':'');
  }
  // player frame
  const hpk=p.hp/p.maxHp;
  $('#meHp').style.width=(100*hpk)+'%';$('#meHp').style.background=hpk<.35?'var(--danger)':'var(--heal)';
  $('#meHpTxt').textContent=Math.ceil(p.hp)+' / '+p.maxHp;
  if(H.pips)H.pips.forEach((el,i)=>el.classList.toggle('on',i<Math.round(g.res)));
  else{const r=$('#meRes');r.firstElementChild.style.width=(100*g.res/sp.res.max)+'%';r.lastElementChild.textContent=sp.res.name+' '+Math.floor(g.res);}
  const pc=$('#meCast');
  if(g.pcast){pc.classList.add('on');pc.firstElementChild.style.width=(100*clamp((t-g.pcast.start)/(g.pcast.end-g.pcast.start),0,1))+'%';pc.lastElementChild.textContent=g.pcast.ab.name+(tgt&&g.pcast.target?' → '+(g.pcast.target.isPlayer?'you':g.pcast.target.name):'');}
  else pc.classList.remove('on');
  // buffs and debuffs
  const A=[];
  if(p.drUntil>t)A.push('good|Mitigation '+(p.drUntil-t).toFixed(1)+'|'+(H.ic.dr||''));
  if(g.dmgBuff.until>t)A.push('good|'+H.buffName+' '+(g.dmgBuff.until-t).toFixed(1)+'|'+(H.ic.buff||''));
  if(g.fleetUntil>t)A.push('good|Fleetcast '+(g.fleetUntil-t).toFixed(1)+'|'+(H.ic.fleet||''));
  if(g.speedUntil>t)A.push('good|Slipstream '+(g.speedUntil-t).toFixed(1)+'|'+(H.ic.speed||''));
  for(const id in g.procs)if(g.procs[id]>t)A.push('proc|'+(H.procNames[id]||'Proc')+'!|'+id);
  if(H.dotAb&&t>=0&&p.alive){const left=e.dot?e.dot.until-t:0;A.push((left>0?'dot|'+H.dotAb.name+' '+left.toFixed(0)+'s':'warn|'+H.dotAb.name+' is down')+'|'+H.dotAb.id);}
  if(g.role==='healer')A.push('dim|Target: '+(tgt.isPlayer?'yourself':tgt.name));
  if(g.role==='tank')A.push((g.aggro===p?'dim|Boss is on you':'dim|Boss is on '+(g.aggro?g.aggro.name:'nobody')));
  if(p.hex)A.push('bad|Hexed');
  if(p.leech)A.push('bad|Leech Mark '+Math.ceil(p.leech.left));
  if(p.chained>t)A.push('bad|Chained '+(p.chained-t).toFixed(1));
  if(p.bomb>t)A.push('bad|Unstable Core '+(p.bomb-t).toFixed(1));
  if(p.sunder)A.push('bad|Sunder ×'+p.sunder);
  if(p.charged>t)A.push('bad|Volatile Charge '+(p.charged-t).toFixed(1));
  if(p.fixated>t)A.push('bad|Wisp is on you');
  if(b.stoked&&g.aggro===p)A.push('bad|Boss is standing in fire');
  if(isDps()&&t>1&&!reach(p,e)&&g.role==='melee')A.push('warn|Out of melee range');
  const ak=A.join('~');
  if(ak!==H.auraKey){H.auraKey=ak;const au=$('#auras');au.innerHTML=A.map(s=>{const[k,x,i]=s.split('|');return `<span class="au ${k}">${i?`<canvas data-ic="${sp.id}.${i}" width="40" height="40"></canvas>`:''}${esc(x)}</span>`;}).join('');paintIcons(au);}
  // warnings
  const co=$('#callout'),cl=g.callout;
  if(cl&&t<cl.until){co.style.display='';co.firstElementChild.textContent=cl.text;co.lastElementChild.textContent=cl.sub;
    co.style.setProperty('--cc',{danger:'var(--danger)',move:'var(--safe)',act:'var(--call)',info:'var(--chalk)'}[cl.tone]);}
  else co.style.display='none';
  const fd=$('#feed'),f=g.feed;
  if(f&&t<f.until){fd.textContent=(f.kind==='bad'?'✗ ':f.kind==='note'?'Note: ':'✓ ')+f.text;fd.style.setProperty('--fc',f.kind==='bad'?'var(--danger)':f.kind==='note'?'var(--call)':'var(--safe)');}else fd.textContent='';
  $('#vig').style.opacity=t<g.hitFlash?1:hpk<.3&&p.alive?.45:0;
  // slower panels
  const now=performance.now();
  if(now-H.slowT<200)return;H.slowT=now;
  if(S.timers){
    const bp=100*b.hp/b.maxHp,up=g.sched.filter(s=>s.on).map(s=>({m:MECHS[s.r.mech],nm:s.r.label||MECHS[s.r.mech].name,hp:s.hp,d:s.hp?Math.max(0,bp-s.hp)*.6:s.next-t})).sort((a,z)=>a.d-z.d).slice(0,5);
    $('#timers').innerHTML=up.map(x=>`<div class="tm${x.d<4?' soon':''}" style="--tc:var(${CAT[x.m.cat]})"><b>${esc(x.nm)}</b><span>${x.hp?'at '+x.hp+'%':Math.max(0,x.d).toFixed(0)+'s'}</span><i style="width:${clamp(100*x.d/20,0,100)}%"></i></div>`).join('');
  }
  const el=Math.max(1,t),heal=g.role==='healer';
  const rows=g.units.filter(u=>heal?u.role==='healer':u.role!=='healer').map(u=>({u,v:(heal?u.healDone:u.dmgDone*1000)/el})).sort((a,z)=>z.v-a.v);
  const top=rows.slice(0,5);if(!top.some(r=>r.u===p)){const me=rows.find(r=>r.u===p);if(me)top[4]=me;}
  const mx=Math.max(1,top[0]?top[0].v:1);
  $('#meterRows').innerHTML=top.map(r=>`<div class="mr${r.u===p?' me':''}" style="--rc:var(${ROLEMETA[r.u.role].css})"><i style="width:${100*r.v/mx}%"></i><span>${rows.indexOf(r)+1}. ${esc(r.u.name)}</span><b>${heal?r.v.toFixed(1):Math.round(r.v)}</b></div>`).join('');
  $('#logbox').innerHTML=g.log.slice(-5).map(l=>`<div class="${l.kind}"><time>${mmss(l.t)}</time> ${esc(l.text)}</div>`).join('');
}

/* ================= results and pause ================= */
function finish(kind){
  g.over=true;
  const st=g.stats,ms=Object.entries(st.mech),seen=ms.reduce((a,[,m])=>a+m.seen,0),ok=ms.reduce((a,[,m])=>a+m.ok,0);
  const mp=seen?ok/seen:1,alive=aliveUnits().length,n=g.size,dp=st.pot>1?st.dmg/st.pot:1,act=st.fight>1?st.active/st.fight:1;
  let score=g.role==='healer'?75*mp+25*alive/n:g.role==='tank'?70*mp+15*Math.min(1,dp)+15*alive/n:65*mp+35*Math.min(1,dp);
  if(kind==='death')score-=25;else if(kind==='wipe')score-=15;
  score=clamp(score,0,100);
  const grade=score>=95?'S':score>=85?'A':score>=70?'B':score>=55?'C':'D';
  const bossPct=Math.ceil(100*g.boss.hp/g.boss.maxHp);
  const head={kill:'Boss down in '+mmss(g.killT??g.t),death:'You died at '+mmss(g.t),wipe:'Raid wiped at '+mmss(g.t)}[kind];
  const sub=kind==='death'?'Killed by '+g.deathBy+'. Boss at '+bossPct+'%.':kind==='wipe'?'Too many raiders down to continue. Boss at '+bossPct+'%.':alive+' of '+n+' raiders alive at the end.';
  const third=g.role==='healer'?[Math.round(st.heal),'Healing done']:[Math.round(100*dp)+'%','Damage vs target'];
  const fourth=g.role==='healer'?[Math.round(100*st.over/Math.max(1,st.heal+st.over))+'%','Overhealing']:[Math.round(100*act)+'%','Time spent attacking'];
  const bad=g.log.filter(l=>l.kind!=='info');
  const notes=[];
  if(st.cancels)notes.push(st.cancels+' cast'+(st.cancels>1?'s':'')+' cancelled by moving.');
  if(g.role!=='healer'&&dp<.8)notes.push('Your damage was under target. '+g.spec.guide);
  $('#overlay').innerHTML=`<div class="sheet">
    <div class="sheet-head"><div><p class="eyebrow">${esc(g.enc.name)} · ${g.spec.name} · ${g.diff.label} · ${n} raiders</p><h2>${head}</h2><p class="sub">${esc(sub)}</p></div><div class="grade" title="Score ${Math.round(score)}">${grade}</div></div>
    <div class="tiles">
      <div class="tile"><b>${ok}/${seen}</b><span>Mechanics handled</span></div>
      <div class="tile"><b>${Math.round(st.avoid)}</b><span>Avoidable damage</span></div>
      <div class="tile"><b>${third[0]}</b><span>${third[1]}</span></div>
      <div class="tile"><b>${fourth[0]}</b><span>${fourth[1]}</span></div>
    </div>
    ${notes.length?`<p class="sub">${esc(notes.join(' '))}</p>`:''}
    ${ms.length?`<table class="mt">${ms.map(([id,m])=>`<tr><td>${esc(g.labels[id]||MECHS[id].name)}</td><td style="width:45%"><div class="meter${m.ok<m.seen?' bad':''}"><i style="width:${100*m.ok/m.seen}%"></i></div></td><td>${m.ok}/${m.seen}</td></tr>`).join('')}</table>`:'<p class="sub">No mechanic tested you this pull.</p>'}
    ${bad.length?`<ol class="log">${bad.map(l=>`<li><time>${mmss(l.t)}</time><span class="${l.kind}">${esc(l.text)}</span></li>`).join('')}</ol>`:'<p class="sub" style="color:var(--safe)">Clean pull. Nothing in the mistake log.</p>'}
    <div class="frow"><button class="big" id="again" type="button">Pull again</button><button class="btn" id="back" type="button">Change setup</button></div>
  </div>`;
  $('#overlay').hidden=false;$('#again').onclick=startFight;$('#back').onclick=leave;$('#again').focus({preventScroll:true});$('#overlay').scrollTop=0;
}
function pause(on){
  if(!g||g.over)return;g.paused=on;keys.clear();
  if(on){
    $('#overlay').innerHTML=`<div class="sheet"><p class="eyebrow">${esc(g.enc.name)} · ${mmss(g.t)}</p><h2>Paused</h2>
      <p class="sub">${esc(g.spec.guide)}</p>
      <div class="frow"><button class="big" id="resume" type="button">Resume</button><button class="btn" id="again" type="button">Restart pull</button><button class="btn" id="back" type="button">Change setup</button></div></div>`;
    $('#overlay').hidden=false;$('#resume').onclick=()=>pause(false);$('#again').onclick=startFight;$('#back').onclick=leave;$('#resume').focus({preventScroll:true});
  }else{$('#overlay').hidden=true;lastTs=performance.now();}
}
function leave(){
  cancelAnimationFrame(raf);g=null;$('#game').hidden=true;$('#setup').hidden=false;document.body.classList.remove('playing');renderSetup();
}

/* ================= input ================= */
addEventListener('keydown',e=>{
  if(!g)return;
  if(e.code==='Escape'){e.preventDefault();pause(!g.paused);return;}
  if(g.over||g.paused)return;
  if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  if(e.code==='Tab'){cycleTarget();return;}
  const k=e.code==='Space'?'Space':e.code.startsWith('Digit')?e.code.slice(5):e.code.startsWith('Numpad')?e.code.slice(6):e.code.startsWith('Key')?e.code.slice(3):null;
  const ab=k&&g.spec.abil.find(a=>a.key===k);if(ab)tryAbility(ab);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();if(g&&!g.over&&!g.paused&&g.t>0)pause(true);});
addEventListener('resize',()=>{if(g)resize();});
$('#pauseBtn').onclick=()=>pause(true);
