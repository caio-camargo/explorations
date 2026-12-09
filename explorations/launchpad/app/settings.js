// app/settings.js — the Settings overlay (flow session, QUEUE Q42). Part of index.html's script (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// Opened from the Esc menu. Sound (on/off; Q35's volume slider goes in #setSound), graphics quality, the performance
// readout, the gauges, the era look, the saved program as a file (export, import), and leaving tester mode. Each setting is kept per browser. Loaded last: a quality
// preset sets aerofx's effect flags (gl.js) and the resolution cap adaptRes keeps to (render.js).
const QUAL={
  high:{l:'High',rs:1.5,d:'everything on; drawn finer than the screen (up to 150 %) when the graphics card has room',fx:{CLOUD_VOL:1,BLOOM:1,PLUME_LIGHT:1,IMPACT_FX:1,VAPOR_FX:1,SHIP_SHADOW:1,HAZE_FX:1}},
  low:{l:'Low',rs:.6,d:'for integrated graphics: flat clouds; no bloom, plume light, ground glow, vapor cones, heat haze or shadows of the ship on itself; resolution up to 60 %',fx:{CLOUD_VOL:0,BLOOM:0,PLUME_LIGHT:0,IMPACT_FX:0,VAPOR_FX:0}}};
// Two settings (ROADMAP § "Graphics budget"; BEAUTY Q312). Medium is gone: on the Intel iGPU it missed the 30 fps floor
// even at the 35 % resolution floor (the Heavy's vapor, view 54: 37.7 ms; Low 21.5 ms), so a saved 'medium' becomes Low
const QUAL_OLD={medium:'low'};
const setGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},setPut=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
let quality=(q=>QUAL[q]?q:QUAL_OLD[q]||'high')(setGet('launchpad-quality','high'));
function applyQuality(q){const Q=QUAL[q]||QUAL.high,f=Q.fx;quality=QUAL[q]?q:'high';
  CLOUD_VOL=!!f.CLOUD_VOL;BLOOM=!!f.BLOOM;PLUME_LIGHT=!!f.PLUME_LIGHT;IMPACT_FX=!!f.IMPACT_FX;VAPOR_FX=!!f.VAPOR_FX;HAZE_FX=!!f.HAZE_FX;SHIP_SHADOW=!!f.SHIP_SHADOW;   // (the re-entry plasma stays: it tells you something)
  RS_MAX=Q.rs;RS=Math.min(RS,RS_MAX)}
applyQuality(quality);
GAUGES=setGet('launchpad-gauges','1')!=='0';ICE_FX=setGet('launchpad-ice','0')==='1';   // (Q639) ice and vapor off the tanks; off unless switched on (Q640: tabled, Caio 2026-11-27)
SHAKE_LV=Math.min(2,Math.max(0,+setGet('launchpad-shake','1')||0));SHAKE_FX=SHAKE_LV>0;   // (Q360, Q402) the camera shake: 0 off, 1 gentle, 2 full
function renderSettings(){const el=$('settings');if(!el)return;const ck=(id,on,l,t='')=>`<label title="${t}"><input type="checkbox" id="${id}"${on?' checked':''}> ${l}</label>`;
  el.innerHTML=`<span class="x" data-ov="settings">✕</span><h2>Settings</h2>`
    +`<h3>Sound</h3>${ck('setSnd',AUD.on,'sound  [F4]')}<div id="setSound"></div>`
    +`<h3>Graphics</h3><div>${Object.entries(QUAL).map(([k,v])=>`<button data-qual="${k}"${k===quality?' class="on"':''}>${v.l}</button>`).join('')}</div>`
    +`<div class="sub">${QUAL[quality].d}. The resolution also drops by itself while frames are slow.</div>`
    +ck('setPerf',perfOn,'performance readout')
    +`<h3>Screens</h3>${ck('setGauges',GAUGES,'flight gauges under Readout + (altitude, air, q, Mach, heat)')}<div>camera shake (max-q, Mach 1, staging, re-entry): ${['Off','Gentle','Full'].map((l,k)=>`<button data-shake="${k}"${k===SHAKE_LV?' class="on"':''}>${l}</button>`).join('')}</div>${ck('setModern',modernUI(),'modern look for the logbook and the map','instead of the era\'s notebook or terminal')}${ck('setIce',ICE_FX,'ice and vapor off the tanks at launch','flakes of frost falling at liftoff, a wisp from the tanks on the pad')}`
    +`<h3>Difficulty</h3><div>${Object.entries(LEVELS).map(([k,v])=>`<button data-lvl="${k}"${k===lvlKey()?' class="on"':''}${mode==='flight'?' disabled':''}>${v.name}</button>`).join('')}</div>`
    +`<div class="sub">${lvl().d}.${mode==='flight'?' Changes between flights.':' Records and autopilots keep the level they were flown on.'}</div>`
    +saveHTML()
    +`<h3>Tester</h3>`+(TEST.on?`<button data-test-act="leave">Leave tester mode</button><div class="sub">Back to your own career (the sandbox is kept).</div>`
      :`<div class="sub">Off. Add <code>?tester</code> to the address for the tester menu and its sandbox career.</div>`);
  if(typeof sndSettings==='function')sndSettings($('setSound'))}   // the volume slider (sound, Q35)
// Saved program (R9's follow-up): the program as a .json file (fault.js's exportSave), and a file back into this slot
// (state.js's importSave). Import replaces the program, so it asks twice, and it waits for the end of a flight or drive: the
// page reloads after it, and a flight in progress doesn't survive a reload. Imports go to the slot the page has open (the
// career, a chapter start, or the tester's sandbox). What the import said is told again after the reload.
let impArm=false;
const impBlocked=()=>mode==='flight'||mode==='drive',slotName=()=>TEST.on?'the tester’s sandbox':PROG_SLOT?'this chapter start':'your career';
function saveHTML(){const blk=impBlocked();if(blk)impArm=false;
  return`<h3>Saved program</h3><div><button data-save-act="export">Export save</button>`
    +`<button data-save-act="import"${blk?' disabled':''}${impArm?' class="arm"':''}>${impArm?'Click again: choose the file':'Import save…'}</button>`
    +(hasBadSave()?`<button data-save-act="bad">Export the unloadable save</button>`:'')+`</div>`
    +`<div class="sub">${impArm?`The file replaces ${slotName()}; export it first if you want to keep it. (The one it replaces is also kept in browser storage as "${PROG_PREV}", when there is room.)`
      :blk?'A .json file to keep or share. Import waits for the end of this '+(mode==='drive'?'drive':'flight')+'.'
      :`A .json file to keep or share. Import replaces ${slotName()}.`}</div>`}
function importPick(){const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
  inp.onchange=async()=>{const f=inp.files&&inp.files[0];if(!f)return;let text='';try{text=await f.text()}catch(e){HOOK.msg(`Could not read ${f.name}`);return}
    if(impBlocked()){HOOK.msg('Import waits for the end of the flight');return}
    const r=importSave(text);
    if(!r.ok){const t=`${f.name} can't be imported: ${r.why}. Your program is as it was`;HOOK.msg(t);HOOK.news(t,'bad');return}
    const t=[`Imported ${f.name}: ${fmtDate(r.day)}`,r.newer?'it was saved by a newer version of the game, so some of it may not load right':'',
      r.rep.length?`damaged parts reset: ${r.rep.join(', ')}`:'',r.kept?'':'there was no room to keep the program it replaced'].filter(Boolean).join('; ');
    try{sessionStorage.setItem('launchpad-import-said',JSON.stringify([t,r.rep.length||r.newer||!r.kept?'warn':'ok']))}catch(e){}
    location.reload()};
  inp.click()}
try{const m=JSON.parse(sessionStorage.getItem('launchpad-import-said')||'null');sessionStorage.removeItem('launchpad-import-said');if(m)bootSay(m[0],m[1])}catch(e){}
// the level (Q476): PROG.lvl, saved with the career; off a flight only, since a flight flies the physics it lifted off with
function setLevel(k){if(!LEVELS[k]||k===lvlKey()||mode==='flight')return;const was=lvlKey();if(k==='normal')delete PROG.lvl;else PROG.lvl=k;
  if(PROG.flights)HOOK.news(`Difficulty: ${LEVELS[k].name} (was ${LEVELS[was].name}). Records and autopilots keep the level they were flown on`,'ok');HOOK.save();editorChanged()}
document.addEventListener('click',e=>{const sv=e.target.dataset&&e.target.dataset.saveAct;
  if(sv){if(sv==='export')exportSave();else if(sv==='bad')exportBadSave();else if(sv==='import'&&!impBlocked()){if(!impArm){impArm=true;renderSettings();return}impArm=false;importPick()}renderSettings();return}
  const lv=e.target.closest&&e.target.closest('#settings [data-lvl]');if(lv){setLevel(lv.dataset.lvl);renderSettings();return}
  const sk=e.target.dataset&&e.target.dataset.shake;if(sk!=null){SHAKE_LV=+sk;SHAKE_FX=SHAKE_LV>0;setPut('launchpad-shake',sk);renderSettings();return}   // (Q402)
  const q=e.target.dataset&&e.target.dataset.qual;if(!q)return;applyQuality(q);setPut('launchpad-quality',quality);renderSettings()});
document.addEventListener('change',e=>{const id=e.target.id,on=e.target.checked;
  if(id==='setSnd'){AUD.on=on;setPut('launchpad-sound',on?'1':'0');if(on)sndWake()}
  else if(id==='setPerf'){perfOn=on;document.body.classList.toggle('noperf',!perfOn);setPut('launchpad-perf',on?'1':'0')}
  else if(id==='setGauges'){GAUGES=on;setPut('launchpad-gauges',on?'1':'0')}
  else if(id==='setIce'){ICE_FX=on;setPut('launchpad-ice',on?'1':'0')}
  else if(id==='setModern'){setPut('launchpad-modern-ui',on?'1':'0');if(!$('logbook').classList.contains('hidden'))renderLog()}});
