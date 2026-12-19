'use strict';
/* ================= setup screen ================= */
function planWindow(enc,r){
  if(r.phase<0||!enc.phases[r.phase])return[0,enc.length];   // whole fight (health-triggered rows are placed by the caller)
  return[phaseTime(enc,r.phase),enc.phases[r.phase+1]?phaseTime(enc,r.phase+1):enc.length];
}
function renderSetup(){
  $('#roleList').innerHTML=SPEC_ORDER.map(id=>{const s=SPECS[id];return `<button class="card" type="button" role="radio" aria-checked="${S.spec===id}" data-spec="${id}" style="--rc:var(${s.css})"><small>${s.kind}</small><b>${s.name}</b></button>`;}).join('');
  const sp=SPECS[S.spec];
  $('#specBlurb').textContent=sp.blurb;
  $('#kit').innerHTML=sp.abil.map(a=>`<li><kbd>${a.key}</kbd><canvas data-ic="${sp.id}.${a.id}" width="72" height="72"></canvas><div><b>${a.name}</b> <span>${a.desc}${a.cd>1?' '+a.cd+' s cooldown.':''}</span></div></li>`).join('');
  paintIcons($('#kit'));
  $('#specGuide').innerHTML='<b>Rotation.</b> '+esc(sp.guide)+' Global cooldown '+sp.gcd+' s.';
  $('#encList').innerHTML=allEncs().map(e=>`<button class="card" type="button" role="radio" aria-checked="${S.enc===e.id}" data-enc="${e.id}"><canvas data-boss="${bossLook(e)}" width="132" height="132" aria-hidden="true"></canvas><small>${esc(e.level||'Custom')} · about ${mmss(e.length)}</small><b>${esc(e.name)}</b><span>${esc(e.blurb||new Set(e.rows.map(r=>r.mech)).size+' mechanics, '+e.phases.length+' phase'+(e.phases.length>1?'s':'')+'.')}</span></button>`).join('');
  paintBosses($('#encList'));
  for(const[name,val]of[['diff',S.diff],['skill',S.skill],['size',S.size],['pace',S.pace],['cam',S.cam]]){
    const el=document.querySelector(`input[name=${name}][value="${val}"]`);if(el)el.checked=true;
  }
  $('#diffHint').textContent=(DIFFS[S.diff]||DIFFS.standard).hint;
  $('#optTimers').checked=!!S.timers;$('#optHints').checked=!!S.hints;$('#optSound').checked=!!S.sound;
  renderBrief(false);
}
function renderBrief(keepEditor){
  const enc=currentEnc(),sp=SPECS[S.spec],span=Math.max(30,enc.length);
  $('#briefTitle').textContent='Fight plan: '+enc.name;
  $('#briefMeta').textContent='Kill time about '+mmss(enc.length)+'. Enrage at '+mmss(enc.length*1.3)+'. Phases start on boss health, so the times below are estimates.';
  const mechs=[...new Set(enc.rows.map(r=>r.mech).filter(m=>MECHS[m]))];
  const pct=t=>(100*t/span).toFixed(2)+'%';
  const nameOf=m=>(enc.rows.find(r=>r.mech===m&&r.label)||{}).label||MECHS[m].name;
  const lanes=mechs.map(m=>{
    const ticks=[];
    for(const r of enc.rows)if(r.mech===m){
      if(r.phase===-2){ticks.push(enc.length*(1-clamp(+r.hp||50,1,99)/100));continue;}
      const[a,b]=planWindow(enc,r),list=rowTimes(r);
      if(list){for(const x of list)if(a+x<Math.min(b,span))ticks.push(a+x);continue;}
      let t=a+Math.max(0,+r.first||0),n=0;while(t<Math.min(b,span)&&n++<200){ticks.push(t);if(+r.every>0)t+=+r.every;else break;}
    }
    return `<div class="tl-row"><span>${esc(nameOf(m))}</span><div class="tl-track" style="--tc:var(${CAT[MECHS[m].cat]})">${ticks.map(t=>`<i style="left:${pct(t)}"></i>`).join('')}</div></div>`;
  }).join('');
  const axis=[];for(let t=0;t<=span;t+=30)axis.push(`<em style="left:${pct(t)}">${mmss(t)}</em>`);
  const phs=enc.phases.map((p,i)=>`<div class="tl-ph" style="left:calc(160px + (100% - 160px) * ${phaseTime(enc,i)/span})"><b>P${i+1} ${esc(p.name)} · ${p.hp}%</b></div>`).join('');
  $('#timeline').innerHTML=`<div class="tl-in"><div class="tl-head"></div>${lanes||'<p style="margin:0;color:var(--chalk-dim)">No mechanics yet. Add one below.</p>'}<div class="tl-row tl-axis"><span></span><div class="tl-track">${axis.join('')}</div></div>${phs}</div>`;
  $('#tipsTitle').textContent='Your job as '+sp.name;
  const phNotes=enc.phases.map((p,i)=>p.note?`<li><span class="tag" style="--tc:var(--call)">Phase ${i+1}</span><div><b>${esc(p.name)}</b><p class="mine">${esc(p.note)}</p></div></li>`:'').join('');
  $('#tips').innerHTML=(phNotes+mechs.map(m=>{
    const notes=[...new Set(enc.rows.filter(r=>r.mech===m&&r.note).map(r=>r.note))];
    return `<li><span class="tag" style="--tc:var(${CAT[MECHS[m].cat]})">${MECHS[m].tag}</span><div><b>${esc(nameOf(m))}</b><p>${esc(tipFor(m,sp.role))}</p>${notes.map(n=>`<p class="mine">${esc(n)}</p>`).join('')}</div></li>`;
  }).join(''))||'<li><p>Add mechanics to see what they ask of you.</p></li>';
  if(!keepEditor)renderEditor();
}
const edState={open:new Set(),share:'',text:'',msg:'',msgKind:''};
function renderEditor(){
  const enc=currentEnc(),ed=isCustom(enc),dis=ed?'':' disabled';
  const mopts=sel=>Object.entries(MECHS).map(([id,m])=>`<option value="${id}"${id===sel?' selected':''}>${m.name} (${m.tag})</option>`).join('');
  const popts=sel=>`<option value="-1"${sel===-1?' selected':''}>Whole fight</option>`+enc.phases.map((p,i)=>`<option value="${i}"${i===sel?' selected':''}>Phase ${i+1}</option>`).join('')+`<option value="-2"${sel===-2?' selected':''}>At a boss health %</option>`;
  const num=(i,f,label,val,lo,hi,step,on,ph)=>`<label${on?'':' class="off"'}>${label}<input type="number" id="ed-row-${i}-${f}" data-k="row" data-i="${i}" data-f="${f}" min="${lo}" max="${hi}" step="${step}" value="${val}"${ph?` placeholder="${ph}"`:''}${dis||(on?'':' disabled')}></label>`;
  const rowHtml=(r,i)=>{
    const m=MECHS[r.mech],k=KNOBS[r.mech]||{},list=rowTimes(r),onHp=r.phase===-2;
    const changed=['dmg','size','warn','count','label','note'].some(f=>r[f])||list;
    return `<div class="mrow" style="--tc:var(${CAT[m.cat]})">
      <div class="mmain">
        <label class="grow">Mechanic<select id="ed-row-${i}-mech" data-k="row" data-i="${i}" data-f="mech"${dis}>${mopts(r.mech)}</select></label>
        <label>When<select id="ed-row-${i}-phase" data-k="row" data-i="${i}" data-f="phase"${dis}>${popts(r.phase)}</select></label>
        ${onHp?num(i,'hp','Boss health %',r.hp||50,1,99,1,true)
          :num(i,'first','First at (s)',list?'':r.first,0,600,1,!list,list?'list':'')+num(i,'every','Repeat (s)',list?'':r.every,0,600,1,!list,list?'list':'')}
        ${ed?`<button class="x" type="button" data-act="rmrow" data-i="${i}" aria-label="Remove ${esc(r.label||m.name)}">×</button>`:''}
      </div>
      <details data-i="${i}"${edState.open.has(i)?' open':''}><summary>Tuning, label and note${changed?' · <b>changed</b>':''}</summary>
        <div class="mtune">
          <label>Your label<input type="text" id="ed-row-${i}-label" data-k="row" data-i="${i}" data-f="label" maxlength="28" placeholder="${esc(m.name)}" value="${esc(r.label||'')}"${dis}></label>
          ${num(i,'dmg','Damage %',r.dmg||100,LIMITS.dmg[0],LIMITS.dmg[1],5,!!k.d)}
          ${num(i,'size',(k.s||'Size')+' %',r.size||100,LIMITS.size[0],LIMITS.size[1],5,!!k.s)}
          ${num(i,'warn','Warning time %',r.warn||100,LIMITS.warn[0],LIMITS.warn[1],5,!!k.w)}
          ${num(i,'count',k.c||'Count',r.count||'',1,LIMITS.count[1],1,!!k.c,'default')}
          <label${onHp?' class="off"':''}>Exact times (s)<input type="text" id="ed-row-${i}-times" data-k="row" data-i="${i}" data-f="times" maxlength="120" placeholder="e.g. 8, 21, 40" value="${list?list.join(', '):''}"${dis||(onHp?' disabled':'')}></label>
          <label class="wide">Your note, shown when it starts<input type="text" id="ed-row-${i}-note" data-k="row" data-i="${i}" data-f="note" maxlength="120" value="${esc(r.note||'')}"${dis}></label>
        </div>
      </details>
    </div>`;
  };
  const sh=edState.share;
  $('#editor').innerHTML=`
    <p class="note">${ed?'This fight is yours. Changes save in this browser.':'Built-in fights are locked.'}
      <button class="btn" type="button" data-act="copy">${ed?'Duplicate':'Make an editable copy'}</button>
      ${ed?'<button class="btn warn" type="button" data-act="del">Delete fight</button>':''}</p>
    <div class="frow">
      <label>Fight name<input type="text" id="ed-name" data-k="enc" data-f="name" maxlength="40" value="${esc(enc.name)}"${dis}></label>
      <label>Kill time (s)<input type="number" id="ed-length" data-k="enc" data-f="length" min="30" max="600" step="5" value="${enc.length}"${dis}></label>
      <label>Boss<select id="ed-boss" data-k="enc" data-f="boss"${dis}>${Object.keys(BOSS_LOOKS).map(k=>`<option value="${k}"${k===bossLook(enc)?' selected':''}>${BOSS_LOOKS[k].name}</option>`).join('')}</select></label>
    </div>
    <div>${enc.phases.map((p,i)=>`<div class="phrow">
      <label class="pnote">Phase ${i+1} starts at boss health %<span style="display:flex;gap:4px"><input type="number" id="ed-ph-${i}-hp" data-k="phase" data-i="${i}" data-f="hp" min="1" max="100" step="5" value="${p.hp}"${dis||(i===0?' disabled':'')}><input type="text" id="ed-ph-${i}-name" data-k="phase" data-i="${i}" data-f="name" maxlength="24" style="flex:1;min-width:0" value="${esc(p.name)}"${dis}></span></label>
      <label class="pnote">Your tactic note for this phase<input type="text" id="ed-ph-${i}-note" data-k="phase" data-i="${i}" data-f="note" maxlength="140" value="${esc(p.note||'')}"${dis}></label>
    </div>`).join('')}</div>
    ${ed?`<div class="frow"><button class="btn" type="button" data-act="addph"${enc.phases.length>=LIMITS.phases||enc.phases[enc.phases.length-1].hp<=10?' disabled':''}>+ Phase</button>${enc.phases.length>1?'<button class="btn" type="button" data-act="rmph">Remove last phase</button>':''}</div>`:''}
    <div class="mrows">${enc.rows.filter(r=>MECHS[r.mech]).length?enc.rows.map((r,i)=>MECHS[r.mech]?rowHtml(r,i):'').join(''):'<p class="note">No mechanics yet.</p>'}</div>
    ${ed?`<div class="frow"><button class="btn" type="button" data-act="addrow"${enc.rows.length>=LIMITS.rows?' disabled':''}>+ Mechanic</button></div>
      <p class="note">First at counts from the moment the chosen phase begins. Repeat 0 means it happens once. Exact times replace First at and Repeat with a fixed list. Percentages are relative to the normal value, so 100 changes nothing.</p>`:''}
    <div class="share">
      <h4>Share this fight</h4>
      <div class="frow"><button class="btn" type="button" data-act="export">Export as text</button><button class="btn" type="button" data-act="importshow">Import a fight</button></div>
      ${sh?`<textarea id="shareText" rows="4" spellcheck="false" autocapitalize="off" aria-label="${sh==='export'?'Fight code to copy':'Paste a fight code here'}" placeholder="Paste a fight code here. It starts with DRYPULL1."${sh==='export'?' readonly':''}>${esc(edState.text)}</textarea>
        <div class="frow">${sh==='export'?'<button class="btn" type="button" data-act="copycode">Copy</button>':'<button class="btn" type="button" data-act="import">Import</button>'}<span id="shareMsg" role="status" class="${edState.msgKind}">${esc(edState.msg)}</span></div>`
        :`<span id="shareMsg" role="status" class="${edState.msgKind}">${esc(edState.msg)}</span>`}
    </div>`;
}
function copyEnc(src){
  const e=JSON.parse(JSON.stringify(src));e.id='c'+Date.now().toString(36);e.name=(src.name+' copy').slice(0,40);e.level='Custom';e.boss=bossLook(src);delete e.blurb;
  S.custom.push(e);S.enc=e.id;edState.open.clear();save();renderSetup();
}
$('#roleList').onclick=e=>{const b=e.target.closest('[data-spec]');if(!b)return;S.spec=b.dataset.spec;save();renderSetup();};
$('#encList').onclick=e=>{const b=e.target.closest('[data-enc]');if(!b)return;S.enc=b.dataset.enc;edState.open.clear();edState.share='';edState.msg='';save();renderSetup();};
$('#newEnc').onclick=()=>{
  const e={id:'c'+Date.now().toString(36),name:'My fight',level:'Custom',length:90,boss:'kiln',tint:BOSS_LOOKS.kiln.tint.slice(),phases:[{name:'Opening',hp:100}],rows:[{mech:'swirls',phase:-1,first:6,every:12}]};
  S.custom.push(e);S.enc=e.id;edState.open.clear();edState.share='';edState.msg='';save();renderSetup();$('#editor').scrollIntoView({block:'center'});
};
$('#raidOpts').addEventListener('change',e=>{
  const el=e.target;
  if(el.type==='radio'){S[el.name]=el.value;if(el.name==='diff')$('#diffHint').textContent=DIFFS[S.diff].hint;}
  else if(el.id==='optTimers')S.timers=el.checked;
  else if(el.id==='optHints')S.hints=el.checked;
  else if(el.id==='optSound')S.sound=el.checked;
  save();
});
$('#editor').addEventListener('change',e=>{
  const el=e.target,enc=currentEnc();if(!isCustom(enc)||!el.dataset.k)return;
  const f=el.dataset.f,i=+el.dataset.i,num=v=>Math.max(0,Math.round(+v||0)),txt=n=>el.value.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
  let redraw=false;
  if(el.dataset.k==='enc'){
    if(f==='name')enc.name=txt(40)||'My fight';
    else if(f==='boss'){if(BOSS_LOOKS[el.value]){enc.boss=el.value;enc.tint=BOSS_LOOKS[el.value].tint.slice();}save();renderSetup();return;}
    else{enc.length=clamp(num(el.value),30,600);el.value=enc.length;}
  }else if(el.dataset.k==='phase'){
    const p=enc.phases[i];
    if(f==='name')p.name=txt(24)||'Phase '+(i+1);
    else if(f==='note'){const v=txt(140);if(v)p.note=v;else delete p.note;}
    else if(i>0){const hi=enc.phases[i-1].hp-5,lo=enc.phases[i+1]?enc.phases[i+1].hp+5:1;p.hp=clamp(num(el.value),Math.min(lo,hi),hi);el.value=p.hp;}
  }else{
    const r=enc.rows[i];if(!r)return;
    if(f==='mech'){if(MECHS[el.value])r.mech=el.value;redraw=true;}
    else if(f==='phase'){r.phase=+el.value;if(r.phase===-2){r.hp=r.hp||50;delete r.times;}redraw=true;}
    else if(f==='hp'){r.hp=clamp(num(el.value)||50,1,99);el.value=r.hp;}
    else if(f==='times'){const t=parseTimes(el.value);if(t.length)r.times=t;else delete r.times;redraw=true;}
    else if(f==='label'||f==='note'){const v=txt(f==='label'?28:120);if(v)r[f]=v;else delete r[f];el.value=v;}
    else if(f==='count'){const v=clamp(num(el.value),0,LIMITS.count[1]);if(v)r.count=v;else delete r.count;el.value=v||'';}
    else if(LIMITS[f]){const v=clamp(num(el.value)||100,LIMITS[f][0],LIMITS[f][1]);if(v===100)delete r[f];else r[f]=v;el.value=v;}
    else{r[f]=clamp(num(el.value),0,600);el.value=r[f];}
  }
  save();renderBrief(!redraw);
  if(f==='name'&&el.dataset.k==='enc'){const b=document.querySelector(`[data-enc="${enc.id}"] b`);if(b)b.textContent=enc.name;}
});
$('#editor').addEventListener('toggle',e=>{const d=e.target;if(d.tagName==='DETAILS'&&d.dataset.i){if(d.open)edState.open.add(+d.dataset.i);else edState.open.delete(+d.dataset.i);}},true);
$('#editor').addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const enc=currentEnc(),act=b.dataset.act,say=(msg,kind)=>{edState.msg=msg;edState.msgKind=kind||'';};
  if(act==='copy'){copyEnc(enc);return;}
  if(act==='export'){edState.share='export';edState.text=encodeFight(enc);say('Copy this text and send it. Anyone can paste it under Import a fight.');renderEditor();const t=$('#shareText');t.focus();t.select();return;}
  if(act==='importshow'){edState.share='import';edState.text='';say('');renderEditor();$('#shareText').focus();return;}
  if(act==='copycode'){
    const t=$('#shareText');t.focus();t.select();
    const done=ok=>{const m=$('#shareMsg');say(ok?'Copied.':'Could not copy automatically. The text is selected, so press Ctrl+C.',ok?'ok':'');if(m){m.textContent=edState.msg;m.className=edState.msgKind;}};
    try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t.value).then(()=>done(true),()=>done(document.execCommand('copy')));else done(document.execCommand('copy'));}catch(x){done(false);}
    return;
  }
  if(act==='import'){
    try{
      const f=decodeFight($('#shareText').value);f.id='c'+Date.now().toString(36);
      S.custom.push(f);S.enc=f.id;edState.open.clear();edState.share='';edState.text='';
      say('Imported "'+f.name+'" with '+f.rows.length+' mechanic'+(f.rows.length===1?'':'s')+'. It is now selected.','ok');save();renderSetup();
    }catch(x){edState.text=$('#shareText').value;say(x.message||'That could not be imported.','err');const m=$('#shareMsg');m.textContent=edState.msg;m.className='err';}
    return;
  }
  if(!isCustom(enc))return;
  if(act==='del'){S.custom=S.custom.filter(x=>x!==enc);S.enc=PRESETS[0].id;edState.open.clear();save();renderSetup();return;}
  if(act==='addrow'&&enc.rows.length<LIMITS.rows)enc.rows.push({mech:'swirls',phase:-1,first:10,every:15});
  if(act==='rmrow'){enc.rows.splice(+b.dataset.i,1);edState.open.clear();}
  if(act==='addph'&&enc.phases.length<LIMITS.phases){const last=enc.phases[enc.phases.length-1].hp;enc.phases.push({name:'Phase '+(enc.phases.length+1),hp:Math.max(5,Math.round(last/2/5)*5)});}
  if(act==='rmph'&&enc.phases.length>1){const n=enc.phases.length-1;enc.phases.pop();for(const r of enc.rows)if(r.phase>=n)r.phase=n-1;}
  save();renderBrief(false);
});
$('#pull').onclick=()=>{
  audioInit();
  if(actx&&actx.state==='suspended')actx.resume().catch(()=>{});
  startFight();
};

/* ================= boot ================= */
function boot(d){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem('drypull.v1')||'{}')||{};}catch(e){}
  if(d&&(d.spec||d.role))saved=d;
  Object.assign(S,saved);
  if(!SPECS[S.spec])S.spec=OLD_ROLE_SPEC[S.role]||'duelist';
  delete S.role;
  if(!DIFFS[S.diff])S.diff='standard';
  S.size=String(S.size)==='20'?'20':'10';
  if(S.cam!=='room')S.cam='follow';
  if(!Array.isArray(S.custom))S.custom=[];
  S.custom=S.custom.filter(e=>e&&e.id&&Array.isArray(e.rows)&&Array.isArray(e.phases)&&e.phases.length).map(migrateEnc).map(e=>{try{const c=cleanEnc(e);c.id=String(e.id).slice(0,24);return c;}catch(x){return null;}}).filter(Boolean);
  if(!allEncs().some(e=>e.id===S.enc))S.enc=PRESETS[0].id;
  renderSetup();
}
window.claude?.hot?.snapshot?.(()=>S);
if(window.claude?.hot?.ready)window.claude.hot.ready(boot);else boot(window.claude?.hot?.data??{});
