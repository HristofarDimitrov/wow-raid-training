'use strict';
/* ================= helpers ================= */
const TAU=Math.PI*2, ARENA_R=460, BOSS_R=46, REACH=82;
const $=s=>document.querySelector(s);
const rand=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(ax,ay,bx,by)=>Math.hypot(ax-bx,ay-by);
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mmss=t=>{t=Math.max(0,Math.floor(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
const COL={danger:[255,90,60],safe:[95,212,196],call:[242,193,78],hex:[216,107,255],chalk:[236,231,214],dim:[155,178,173],
  tank:[134,183,255],healer:[143,227,176],melee:[240,143,180],ranged:[197,163,255],fire:[255,150,60]};
const rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
const P=(r,deg)=>({x:r*Math.cos(deg*Math.PI/180),y:r*Math.sin(deg*Math.PI/180)});
const coneHit=(x,y,ox,oy,ang,half,R)=>{const dx=x-ox,dy=y-oy;return Math.hypot(dx,dy)<=R&&Math.abs(angDiff(Math.atan2(dy,dx),ang))<=half;};

/* ================= roles and specs ================= */
const ROLEMETA={
  tank:{kind:'Tank',css:'--tank',hp:165},
  healer:{kind:'Healer',css:'--heal',hp:100},
  melee:{kind:'Melee',css:'--melee',hp:100},
  ranged:{kind:'Ranged',css:'--ranged',hp:100},
};
/* Ability fields: dmg, dmgPer (per resource spent), cast, cd, cost, gain, need, spend:'all', melee, off (off the global cooldown),
   dot{dur,dps}, proc{id,chance,dur,name}, lit{instant,mult,free}, heal, hot{id,dur,hps}, all, aoe, dr{amt,dur}, u (utility type). */
const SPECS={
  bulwark:{role:'tank',name:'Bulwark',kind:'Shield tank',hp:170,gcd:1.5,scale:.58,res:{name:'Resolve',max:100,start:40},
    blurb:'Guard is paid for with Resolve, so you only have mitigation if you keep hitting the boss.',
    guide:'Shield Slam on cooldown, Hammer to fill. Keep 40 Resolve banked for Guard before each Crushing Blow.',
    abil:[
      {key:'1',id:'hammer',name:'Hammer',dmg:1,gain:20,melee:1,desc:'Builds 20 Resolve.'},
      {key:'2',id:'slam',name:'Shield Slam',dmg:2,gain:30,cd:6,melee:1,desc:'Builds 30 Resolve.'},
      {key:'3',id:'guard',name:'Guard',u:'guard',cost:40,dur:4,amt:.5,cd:1,off:1,desc:'Spend 40 Resolve to halve damage taken for 4 s.'},
      {key:'4',id:'bastion',name:'Bastion',u:'guard',dur:8,amt:.35,cd:60,off:1,heal:50,desc:'Heal yourself and take 35% less damage for 8 s.'},
      {key:'Q',id:'kick',name:'Shield Bash',u:'kick',cd:12,melee:1,off:1,desc:'Interrupt a cast. Melee range.'},
      {key:'R',id:'taunt',name:'Taunt',u:'taunt',cd:8,off:1,desc:'Your target attacks you. Used on an add, it grabs every add.'},
      {key:'Space',id:'dash',name:'Charge',u:'dash',cd:10,off:1,desc:'Rush in the direction you are moving.'}],
    prio:[{id:'slam'},{id:'hammer'}]},
  wraith:{role:'tank',name:'Wraithguard',kind:'Self-healing tank',hp:150,gcd:1.5,scale:.52,res:{name:'Essence',max:100,start:30},
    blurb:'Takes the hits and heals them back. Every Siphon is also a short shield, so its timing is your mitigation.',
    guide:'Reap on cooldown, Rend to fill, Siphon when hurt or near full Essence. Hold one Siphon for Crushing Blow.',
    abil:[
      {key:'1',id:'rend',name:'Rend',dmg:1.1,gain:20,melee:1,desc:'Builds 20 Essence.'},
      {key:'2',id:'reap',name:'Reap',dmg:1.9,gain:25,cd:6,melee:1,desc:'Builds 25 Essence.'},
      {key:'3',id:'siphon',name:'Siphon',dmg:1.5,cost:45,melee:1,heal:28,dr:{amt:.35,dur:4},desc:'Spend 45 Essence: heal yourself and take 35% less damage for 4 s.'},
      {key:'4',id:'veil',name:'Dusk Veil',u:'guard',dur:5,amt:.45,cd:25,off:1,desc:'Take 45% less damage for 5 s.'},
      {key:'Q',id:'kick',name:'Hush',u:'kick',cd:15,range:260,off:1,desc:'Interrupt a cast from mid range.'},
      {key:'R',id:'taunt',name:'Taunt',u:'taunt',cd:8,off:1,desc:'Your target attacks you. Used on an add, it grabs every add.'},
      {key:'Space',id:'dash',name:'Shadowstep',u:'blink',cd:12,off:1,desc:'Teleport in the direction you are moving.'}],
    prio:[{id:'siphon',when:s=>s.res>=90||s.hpPct<.6},{id:'reap'},{id:'rend'}]},
  mender:{role:'healer',name:'Mender',kind:'Cast healer',hp:100,gcd:1.5,scale:1,res:{name:'Mana',max:100,start:100,regen:1.5},
    blurb:'The biggest single heals in the raid, but they are casts. Every step you take is a heal that did not land.',
    guide:'Bloom on anyone taking steady damage, Mend to fill, Surge for emergencies. Save Rally for raid-wide hits.',
    abil:[
      {key:'1',id:'mend',name:'Mend',cast:1.5,cost:4,heal:38,desc:'1.5 s cast. Large heal.'},
      {key:'2',id:'surge',name:'Surge',cd:6,cost:7,heal:26,desc:'Instant heal.'},
      {key:'3',id:'bloom',name:'Bloom',cost:5,hot:{id:'bloom',dur:12,hps:3},desc:'Heals your target over 12 s.'},
      {key:'4',id:'rally',name:'Rally',cd:45,cost:15,heal:24,all:1,desc:'Heal the whole raid.'},
      {key:'E',id:'ward',name:'Ward',u:'guard',dur:5,amt:.4,cd:30,off:1,desc:'Take 40% less damage for 5 s.'},
      {key:'R',id:'cleanse',name:'Cleanse',u:'cleanse',cd:6,cost:3,off:1,desc:'Remove a hex from your target.'},
      {key:'Space',id:'dash',name:'Glide',u:'dash',cd:12,off:1,desc:'Rush in the direction you are moving.'}]},
  tide:{role:'healer',name:'Tidecaller',kind:'Mobile healer',hp:100,gcd:1.5,scale:1,res:{name:'Mana',max:100,start:100,regen:1.5},
    blurb:'Almost everything is instant, so you heal on the move. Smaller heals that need to be layered ahead of the damage.',
    guide:'Keep Ripple rolling on the tanks and on whoever is marked. Swell a target that already has Ripple. Wellspring a group.',
    abil:[
      {key:'1',id:'ripple',name:'Ripple',cost:4,heal:12,hot:{id:'ripple',dur:8,hps:2.5},desc:'Instant small heal, then more over 8 s.'},
      {key:'2',id:'swell',name:'Swell',cd:8,cost:8,heal:20,bonusIf:'ripple',bonus:18,desc:'Instant heal. Much stronger on a target with Ripple.'},
      {key:'3',id:'well',name:'Wellspring',cast:1.3,cost:10,heal:20,aoe:120,desc:'1.3 s cast. Heals everyone near your target.'},
      {key:'4',id:'downpour',name:'Downpour',cd:40,cost:15,all:1,hot:{id:'downpour',dur:10,hps:2.5},desc:'Heals the whole raid over 10 s.'},
      {key:'E',id:'ward',name:'Mistform',u:'guard',dur:4,amt:.4,cd:30,off:1,desc:'Take 40% less damage for 4 s.'},
      {key:'R',id:'cleanse',name:'Cleanse',u:'cleanse',cd:8,cost:3,off:1,desc:'Remove a hex from your target.'},
      {key:'Space',id:'dash',name:'Slipstream',u:'speed',cd:15,off:1,desc:'Move 60% faster for 3 s.'}]},
  duelist:{role:'melee',name:'Duelist',kind:'Combo melee',hp:100,gcd:1,scale:.6,res:{name:'Combo',max:5,start:0,points:1},
    blurb:'Fast one-second global cooldown. Builds combo points and cashes them in. Light on defence, quick on its feet.',
    guide:'Twin Strike on cooldown, Slash to build, Coup at 5 combo. An Opening proc makes the next Coup hit 40% harder.',
    abil:[
      {key:'1',id:'slash',name:'Slash',dmg:1,gain:1,melee:1,proc:{id:'coup',chance:.25,dur:8,name:'Opening'},desc:'Builds 1 combo. Can proc Opening.'},
      {key:'2',id:'twin',name:'Twin Strike',dmg:1.6,gain:2,cd:8,melee:1,desc:'Builds 2 combo.'},
      {key:'3',id:'coup',name:'Coup',dmgPer:.9,spend:'all',need:1,melee:1,lit:{mult:1.4},desc:'Finisher. Spends all combo, stronger per point.'},
      {key:'4',id:'frenzy',name:'Frenzy',u:'buff',buff:{mult:1.3,dur:8},cd:40,off:1,desc:'Deal 30% more damage for 8 s.'},
      {key:'Q',id:'kick',name:'Jab',u:'kick',cd:10,melee:1,off:1,desc:'Interrupt a cast. Melee range.'},
      {key:'E',id:'guard',name:'Deflect',u:'guard',dur:3,amt:.6,cd:20,off:1,desc:'Take 60% less damage for 3 s.'},
      {key:'Space',id:'dash',name:'Lunge',u:'dash',cd:7,off:1,desc:'Rush in the direction you are moving.'}],
    prio:[{id:'frenzy'},{id:'coup',when:s=>s.res>=5},{id:'twin',when:s=>s.res<=3},{id:'slash'}]},
  reaver:{role:'melee',name:'Reaver',kind:'Heavy melee',hp:115,gcd:1.5,scale:.74,res:{name:'Fury',max:100,start:0},
    blurb:'Slow, heavy swings and a long burst window. Tough, but its interrupt and its leap are both on long cooldowns.',
    guide:'Crush on cooldown, Rampage at 60 Fury, Hew to fill. Line Bloodrush up with a quiet stretch of the fight.',
    abil:[
      {key:'1',id:'hew',name:'Hew',dmg:1.3,gain:20,melee:1,desc:'Builds 20 Fury.'},
      {key:'2',id:'crush',name:'Crush',dmg:2.6,gain:25,cd:7.5,melee:1,desc:'Heavy hit. Builds 25 Fury.'},
      {key:'3',id:'rampage',name:'Rampage',dmg:4,cost:60,melee:1,desc:'Spend 60 Fury on a huge hit.'},
      {key:'4',id:'frenzy',name:'Bloodrush',u:'buff',buff:{mult:1.35,dur:10},cd:45,off:1,desc:'Deal 35% more damage for 10 s.'},
      {key:'Q',id:'kick',name:'Headbutt',u:'kick',cd:14,melee:1,off:1,desc:'Interrupt a cast. Melee range.'},
      {key:'E',id:'guard',name:'Brace',u:'guard',dur:6,amt:.4,cd:30,off:1,desc:'Take 40% less damage for 6 s.'},
      {key:'Space',id:'dash',name:'Leap',u:'dash',far:1,cd:14,off:1,desc:'A long rush in the direction you are moving.'}],
    prio:[{id:'frenzy'},{id:'rampage'},{id:'crush'},{id:'hew'}]},
  arcanist:{role:'ranged',name:'Arcanist',kind:'Turret caster',hp:100,gcd:1.5,scale:.75,res:{name:'Charge',max:4,start:0,points:1},
    blurb:'The hardest hitter standing still and the weakest on the move. Planning where you stand is the whole spec.',
    guide:'Keep Ignite burning, cast Bolt to build Charge, Arc Lance at 4. A Flashfire proc makes the next Bolt instant.',
    abil:[
      {key:'1',id:'bolt',name:'Bolt',cast:2,dmg:2.3,gain:1,proc:{id:'bolt',chance:.2,dur:10,name:'Flashfire'},lit:{instant:1},desc:'2 s cast. Builds 1 Charge.'},
      {key:'2',id:'ignite',name:'Ignite',dmg:.3,dot:{dur:15,dps:.25},desc:'Instant. Burns the target for 15 s.'},
      {key:'3',id:'lance',name:'Arc Lance',dmgPer:1,maxBonus:1.3,spend:'all',need:1,desc:'Instant. Spends all Charge, strongest at 4.'},
      {key:'4',id:'fleet',name:'Fleetcast',u:'fleet',cd:30,off:1,desc:'Cast while moving for 5 s.'},
      {key:'Q',id:'kick',name:'Silence',u:'kick',cd:20,off:1,desc:'Interrupt a cast from any range.'},
      {key:'E',id:'guard',name:'Barrier',u:'guard',dur:4,amt:.6,cd:24,off:1,desc:'Take 60% less damage for 4 s.'},
      {key:'Space',id:'dash',name:'Blink',u:'blink',cd:14,off:1,desc:'Teleport in the direction you are moving.'}],
    prio:[{id:'ignite',when:s=>s.dotLeft<2},{id:'lance',when:s=>s.res>=4},{id:'bolt'}]},
  longshot:{role:'ranged',name:'Longshot',kind:'Mobile archer',hp:100,gcd:1.5,scale:.91,res:{name:'Focus',max:100,start:60,regen:5},
    blurb:'Nearly everything fires on the move, so mechanics cost little. In return there is a Focus bar to manage.',
    guide:'Keep Barbed Shot up, Aimed Shot and Volley on cooldown, Quick Shot when Focus is low. Aimed Shot is your only cast.',
    abil:[
      {key:'1',id:'quick',name:'Quick Shot',dmg:1,gain:10,proc:{id:'aimed',chance:.2,dur:10,name:'Steady Hand'},desc:'Instant. Builds 10 Focus.'},
      {key:'2',id:'barbed',name:'Barbed Shot',dmg:.4,cost:20,dot:{dur:12,dps:.3},desc:'Instant. Bleeds the target for 12 s.'},
      {key:'3',id:'aimed',name:'Aimed Shot',cast:1.8,dmg:3.6,cost:35,cd:6,lit:{instant:1},desc:'1.8 s cast. Your big hit.'},
      {key:'4',id:'volley',name:'Volley',dmg:2.6,cost:30,cd:14,desc:'Instant heavy hit.'},
      {key:'Q',id:'kick',name:'Snare Shot',u:'kick',cd:16,off:1,desc:'Interrupt a cast from any range.'},
      {key:'E',id:'guard',name:'Evade',u:'guard',dur:4,amt:.5,cd:25,off:1,desc:'Take 50% less damage for 4 s.'},
      {key:'Space',id:'dash',name:'Tumble',u:'dash',cd:9,off:1,desc:'Rush in the direction you are moving.'}],
    prio:[{id:'barbed',when:s=>s.dotLeft<2},{id:'aimed'},{id:'volley'},{id:'quick'}]},
};
for(const id in SPECS){const s=SPECS[id];s.id=id;s.css=ROLEMETA[s.role].css;s.byId={};for(const a of s.abil)s.byId[a.id]=a;}
const SPEC_ORDER=['bulwark','wraith','mender','tide','duelist','reaver','arcanist','longshot'];
const OLD_ROLE_SPEC={tank:'bulwark',healer:'mender',melee:'duelist',ranged:'arcanist'};

const NAMES=['Rook','Vesper','Ash','Brindle','Quill','Tamsin','Orrin','Wren','Fenn','Marlow','Sable','Corwin','Thessaly','Jory','Lark','Odalys','Pike','Hollis','Emrys','Juno'];
const raidComp=size=>size===20?{tank:2,healer:4,melee:7,ranged:7}:{tank:2,healer:2,melee:3,ranged:3};
function anchorFor(role,i,n){
  const[a0,a1,r]=role==='ranged'?[28,152,300]:[55,125,222];
  return P(r,n>1?a0+(a1-a0)*i/(n-1):90);
}

/* ================= difficulty ================= */
const DIFFS={
  forgiving:{label:'Forgiving',tele:1.3,dmg:.65,grace:1.5,wisp:125,heal:1.15,hint:'Warnings last 30% longer, hits do 35% less and timing windows are wider.'},
  standard:{label:'Standard',tele:1,dmg:1,grace:1,wisp:150,heal:1,hint:'The baseline. A missed mechanic hurts but rarely kills on its own.'},
  punishing:{label:'Punishing',tele:.8,dmg:1.3,grace:.75,wisp:162,heal:1,hint:'Warnings are 20% shorter, hits do 30% more and timing windows are tighter.'}};

/* ================= encounters ================= */
const PRESETS=[
  {id:'kiln',name:'The Kiln Warden',level:'Starter',length:130,tint:[176,84,42],blurb:'Dodging, one stack, an interrupt rotation, a tank swap, fire to drag the boss out of and a chain to break.',
    phases:[{name:'Stoking',hp:100},{name:'White heat',hp:50}],
    rows:[{mech:'sunder',phase:-1,first:4,every:10},{mech:'swirls',phase:-1,first:6,every:13},{mech:'chant',phase:-1,first:11,every:19},{mech:'pool',phase:-1,first:15,every:32},
      {mech:'blow',phase:0,first:16,every:22},{mech:'stack',phase:0,first:24,every:28},
      {mech:'breath',phase:1,first:6,every:17},{mech:'blow',phase:1,first:12,every:20},{mech:'tether',phase:1,first:16,every:26},{mech:'shatter',phase:1,first:22,every:30}]},
  {id:'choir',name:'Choir of Glass',level:'Coordination',length:140,tint:[86,124,190],blurb:'Spreads, soaks, dispels and a heal absorb, then a shell to burn and a kill order in the last phase.',
    phases:[{name:'Verse',hp:100},{name:'Refrain',hp:65},{name:'Crescendo',hp:30}],
    rows:[{mech:'sunder',phase:-1,first:5,every:10},{mech:'hex',phase:-1,first:9,every:21},{mech:'absorb',phase:-1,first:17,every:27},
      {mech:'spread',phase:0,first:14,every:22},{mech:'beams',phase:0,first:24,every:22},
      {mech:'adds',phase:1,first:4,every:32},{mech:'soak',phase:1,first:10,every:20},{mech:'chant',phase:1,first:14,every:16},{mech:'blow',phase:1,first:18,every:20},
      {mech:'shell',phase:2,first:1,every:0},{mech:'spread',phase:2,first:10,every:18},{mech:'beams',phase:2,first:14,every:18},{mech:'soak',phase:2,first:18,every:18},{mech:'shatter',phase:2,first:25,every:25},{mech:'pair',phase:2,first:30,every:40}]},
  {id:'tide',name:'Tidebound Colossus',level:'Movement',length:150,tint:[44,140,130],blurb:'Constant repositioning, a knockback and a core to carry out. Hard on uptime, harder on tanks.',
    phases:[{name:'Low tide',hp:100},{name:'Surge',hp:65},{name:'Flood',hp:30}],
    rows:[{mech:'sunder',phase:-1,first:5,every:10},{mech:'cleave',phase:-1,first:9,every:15},{mech:'pool',phase:-1,first:12,every:28},
      {mech:'swirls',phase:0,first:7,every:12},{mech:'ring',phase:0,first:14,every:18},
      {mech:'wisp',phase:1,first:4,every:24},{mech:'knock',phase:1,first:7,every:27},{mech:'blow',phase:1,first:9,every:21},{mech:'ring',phase:1,first:13,every:16},{mech:'adds',phase:1,first:17,every:34},{mech:'stack',phase:1,first:21,every:26},
      {mech:'wisp',phase:2,first:3,every:16},{mech:'bomb',phase:2,first:11,every:24},{mech:'swirls',phase:2,first:5,every:9},{mech:'beams',phase:2,first:8,every:13},{mech:'ring',phase:2,first:15,every:15},{mech:'shatter',phase:2,first:21,every:24}]},
];

/* ================= saved settings ================= */
const S={spec:'duelist',enc:'kiln',diff:'standard',skill:'steady',size:'10',pace:'1',cam:'follow',zoom:340,timers:true,hints:true,sound:true,custom:[]};
const allEncs=()=>[...PRESETS,...S.custom];
const currentEnc=()=>allEncs().find(e=>e.id===S.enc)||PRESETS[0];
const isCustom=e=>S.custom.includes(e);
function save(){try{localStorage.setItem('drypull.v1',JSON.stringify(S));}catch(e){}}
/* Estimated start time of a phase, for the plan preview only. In a fight, phases start on boss health. */
const phaseTime=(enc,i)=>enc.length*(1-enc.phases[i].hp/100);
function migrateEnc(e){
  e.phases.forEach((p,i)=>{
    if(typeof p.hp!=='number')p.hp=i===0?100:clamp(Math.round(100*(1-(+p.at||0)/Math.max(30,+e.length||120))),1,99);
    delete p.at;
  });
  e.phases[0].hp=100;
  return e;
}

/* ================= fight builder: limits, validation, sharing ================= */
/* Which tuning knobs each mechanic has, and what "size" and "count" mean for it. d: damage, w: warning time. */
const KNOBS={
  swirls:{d:1,w:1,s:'Circle size',c:'Circles on raiders'},breath:{d:1,w:1,s:'Cone width'},ring:{d:1,w:1,s:'Ring size'},beams:{d:1,w:1,s:'Strip width',c:'Strips'},
  spread:{d:1,w:1,s:'Circle size',c:'Raiders marked'},stack:{d:1,w:1,s:'Circle size'},soak:{d:1,w:1,s:'Pool size',c:'Pools'},wisp:{d:1},chant:{d:1,w:1},
  hex:{d:1,c:'Raiders hexed'},shatter:{d:1,w:1},blow:{d:1,w:1},sunder:{d:1},cleave:{d:1,w:1,s:'Arc size'},pool:{d:1,s:'Pool size'},adds:{d:1,s:'Add health',c:'Adds'},
  tether:{d:1,w:1,s:'Chain length'},knock:{d:1,w:1},bomb:{d:1,w:1,s:'Blast size'},shell:{d:1,w:1,s:'Shell strength'},pair:{d:1,s:'Add health'},absorb:{d:1,s:'Mark strength',c:'Raiders marked'}};
const LIMITS={dmg:[25,300],size:[50,200],warn:[50,300],count:[0,10],rows:40,phases:4,times:20};
function parseTimes(v){
  const list=(Array.isArray(v)?v:String(v||'').split(/[\s,;]+/)).map(Number).filter(n=>Number.isFinite(n)&&n>=0&&n<=600).map(n=>Math.round(n*10)/10);
  return[...new Set(list)].sort((a,b)=>a-b).slice(0,LIMITS.times);
}
/* Returns a safe, normalised copy of a fight. Everything from outside (saved data, imported text) goes through here. */
function cleanEnc(raw){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.rows)||!Array.isArray(raw.phases))throw new Error('That is not a fight.');
  const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
  const num=(v,lo,hi,dflt)=>{v=Number(v);return Number.isFinite(v)?clamp(Math.round(v),lo,hi):dflt;};
  const boss=BOSS_LOOKS[raw.boss]?raw.boss:bossLook(raw),phases=[];
  for(const p of raw.phases.slice(0,LIMITS.phases)){
    const prev=phases.length?phases[phases.length-1].hp:null;
    if(prev!==null&&prev-5<1)break;
    const ph={name:str(p&&p.name,24)||'Phase '+(phases.length+1),hp:prev===null?100:num(p&&p.hp,1,prev-5,Math.max(1,prev-25))},note=str(p&&p.note,140);
    if(note)ph.note=note;phases.push(ph);
  }
  if(!phases.length)phases.push({name:'Opening',hp:100});
  const rows=[];
  for(const r of raw.rows.slice(0,LIMITS.rows)){
    if(!r||!MECHS[r.mech])continue;
    const ph=Number(r.phase),row={mech:r.mech,phase:ph===-2?-2:ph>=0&&ph<phases.length?Math.round(ph):-1,first:num(r.first,0,600,0),every:num(r.every,0,600,0)};
    if(row.phase===-2)row.hp=num(r.hp,1,99,50);
    else{const t=parseTimes(r.times);if(t.length)row.times=t;}
    for(const k of['dmg','size','warn']){const v=num(r[k],LIMITS[k][0],LIMITS[k][1],100);if(v!==100)row[k]=v;}
    const c=num(r.count,0,LIMITS.count[1],0);if(c)row.count=c;
    const label=str(r.label,28),note=str(r.note,120);if(label)row.label=label;if(note)row.note=note;
    rows.push(row);
  }
  return{id:str(raw.id,24)||'',name:str(raw.name,40)||'My fight',level:'Custom',length:num(raw.length,30,600,120),boss,tint:BOSS_LOOKS[boss].tint.slice(),phases,rows};
}
/* A fight as one line of text, safe to paste into chat. */
function encodeFight(enc){
  const o=cleanEnc(enc);delete o.id;delete o.level;delete o.tint;
  let s='';for(const b of new TextEncoder().encode(JSON.stringify(o)))s+=String.fromCharCode(b);
  return'DRYPULL1.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decodeFight(text){
  text=String(text||'').trim();
  if(!text)throw new Error('Paste a fight code first.');
  if(text.length>40000)throw new Error('That text is too long to be a fight code.');
  let raw;
  if(text[0]==='{'){try{raw=JSON.parse(text);}catch(e){throw new Error('That text is not a complete fight code.');}}
  else{
    const m=text.replace(/\s+/g,'').match(/DRYPULL1\.([A-Za-z0-9_-]+)/);
    if(!m)throw new Error('That does not look like a fight code. A code starts with DRYPULL1.');
    try{raw=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),ch=>ch.charCodeAt(0))));}
    catch(e){throw new Error('The fight code is damaged or cut short. Copy the whole code and try again.');}
  }
  return cleanEnc(raw);
}
