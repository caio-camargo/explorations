// sim/vessel.js — parts, design trees, resources, the vessel, avionics, wheels, aero, structure, gimbal, heat. Part of index.html's script, split 2026-10-08 (launchpad NOTES § "The file split"):
// a classic script sharing one global scope with the others; index.html loads them in order. 'use strict';
'use strict';
// ---- parts. Masses in tonnes, thrust in kN (vacuum), Isp in s. Engines: gim = gimbal range (°), gimR = its slew rate (°/s).
// Joint ratings (the weaker side of a joint governs): C compression, T tension, S shear (kN), B bending (kN·m).
// prof = outer shape as [radius, height] bottom→top; it is both the aero surface and (with colour) the mesh.
const R0=0.625;   // the 1.25 m class radius; every part carries its own radius d.r
const PARTS={
  cone:{name:'Nose cone',kind:'cone',m:0.12,h:1.6,cm:.35,C:600,T:400,B:150,prof:[[.625,0],[.6,.3],[.5,.75],[.3,1.25],[0,1.6]]},
  chute:{name:'Parachute',kind:'chute',m:0.1,h:0.42,C:300,T:400,B:150,prof:[[.3,0],[.3,.22],[.16,.38],[0,.42]]},
  pod:{name:'Command pod',kind:'pod',float:1.0,m:0.84,h:1.2,cm:.25,torque:10000,hmax:100000,C:900,T:600,B:200,prof:[[.625,0],[.625,.06],[.34,1.0],[.3,1.06],[.3,1.2]]},
  // crew (bodies session, epoch 4): a pod with two people and 10 days of life support; an escape tower (solid motor, 150 kN
  // for 3 s) that pulls it off a failing rocket. Until the tower is qualified (the max-q abort), the capsule flies dummies.
  // ins: the crew cabin lags the skin by an hour (insulated and cooled), where the animal capsule lags it by 10 min: on the
  // way up the bare capsule's skin reaches ~520 K, which would cook a 10-min cabin (387 K) but warms this one by ~20 K.
  crew:{name:'Crew capsule',kind:'pod',float:1.0,crew:2,ins:3600,m:1.4,h:1.2,cm:.25,torque:10000,hmax:100000,C:900,T:600,B:200,prof:[[.625,0],[.625,.06],[.34,1.0],[.3,1.06],[.3,1.2]]},
  les:{name:'Escape tower',kind:'les',m:0.6,h:2.1,cm:.6,thrust:150,burn:3,C:900,T:500,B:200,prof:[[.18,0],[.18,1.3],[.26,1.42],[.26,1.6],[.1,1.9],[0,2.1]]},
  t1:{name:'Tank 1 t',kind:'tank',wet:1,dry:0.11,h:1.1},
  t2:{name:'Tank 2 t',kind:'tank',wet:2,dry:0.22,h:2.0},
  t4:{name:'Tank 4 t',kind:'tank',wet:4,dry:0.45,h:3.8},
  t8:{name:'Tank 8 t',kind:'tank',wet:8,dry:0.9,h:7.4},
  // heat shield: wider than the stack so everything behind it rides in its shadow; ablator boils off to soak up heat
  shield:{name:'Heat shield',kind:'shield',m:0.1,h:0.2,cm:.4,r:.66,Tmax:1700,res0:{ablator:0.04},C:2500,T:1200,B:450,prof:[[.66,0],[.66,.1],[.625,.2]]},
  dec:{name:'Decoupler',kind:'dec',m:0.05,h:0.25,C:1200,T:500,B:220},
  // interstage: a decoupler whose shell encloses the engine above it — smooth aero, and the load path skips the engine
  istage:{name:'Interstage decoupler',kind:'dec',istage:true,m:0.08,h:0.25,C:2500,T:1200,B:450},
  // payload fairing (vehicle, Q337; PROBES § 3.5): a base ring whose shell, nd.fl metres long (steps fls, fl0 by default),
  // encloses whatever stands on it within its outline: no air and no heating inside until a stage drops the shell, in two
  // halves. The shell weighs fm tonnes a metre and goes with it. It bulges wider than the stack it sits on (r against the
  // ring's foot rb), so parts as wide as the stack fit inside.
  fair:{name:'Payload fairing',kind:'fair',m:0.04,h:0.2,r:0.8,rb:0.625,fm:0.035,fls:[2,3,4,5,6],fl0:3,C:2500,T:1200,B:450,prof:[[.625,0],[.8,.2]]},
  // octagonal frame (vehicle, Caio's testing 2026-10-12): a narrow bus, 0.8 m across, to build a satellite round; side parts
  // sit on its faces, and what stacks on it rests on a joint of its radius
  oct:{name:'Octagonal frame',kind:'frame',m:0.04,h:0.5,r:0.4,C:1500,T:800,B:250},
  octl:{name:'Octagonal frame, long',kind:'frame',m:0.07,h:1.0,r:0.4,C:1500,T:800,B:250},
  // the frame the player shapes (vehicle, Q617, D47 point 1: notes/vehicle.md § "Plan: the bench as its own builder"): its node
  // carries fr {n sides, w across the corners, h, top: the top's width as a share of the bottom's}; frameDef sizes it at layout
  frame:{name:'Frame',kind:'frame',sized:true,m:0.058,h:0.8,r:0.45,C:1500,T:800,B:250},
  // a payload's adapter (vehicle, Q416, D24): the ring a payload designed on the bench stands on inside the rocket; never in the
  // parts list, it comes with a payload block
  // the payload adapter is its separation ring too (Q422): a decoupler, so a payload's own propellant never feeds the stage
  // under it, and releasing it drops that stage
  padapt:{name:'Payload adapter',kind:'dec',payOnly:true,m:0.03,h:0.15,r:0.625,C:1200,T:500,B:250,prof:[[.625,0],[.625,.05],[.5,.15]]},
  // propulsion on the payload bench (vehicle, QUEUE Q422, PROBES § 6.3; Caio: "for very light satellites, to get them into high
  // orbit (and the correct orbit)"). Kick motors: solids with their own propellant (res fuel on the motor, no other tank feeds
  // it or is fed by it, flowGroups), lit by the first throttle-up after their stage is lit, then full thrust to burnout:
  // no throttle, no shutdown (Q252's rule). Hydrazine thrusters and the bipropellant apogee engine burn from the propellant
  // spheres like any engine from its tanks, restartable (fuel and oxidiser aren't told apart)
  // a balance weight (Caio's round-2 note on the bench, Q416): a side mass whose kilograms the node carries (wk), sized at layout
  bwt:{name:'Balance weight',kind:'bwt',surf:true,noAero:true,m:0.005,h:0.2,r:0.06,off:0.06,C:900,T:600,S:300,B:150},
  kick30:{name:'Kick motor, small (solid)',kind:'engine',solid:true,m:0.004,res0:{fuel:0.027},h:0.35,r:0.15,cm:.5,thrust:6,gim:0,gimR:10,ispA:255,ispV:285,exit:0.1,C:900,T:600,B:200,prof:[[.1,0],[.04,.08],[.13,.14],[.15,.22],[.13,.3],[.06,.35]]},
  kick80:{name:'Kick motor, medium (solid)',kind:'engine',solid:true,m:0.009,res0:{fuel:0.071},h:0.5,r:0.22,cm:.5,thrust:12,gim:0,gimR:10,ispA:255,ispV:285,exit:0.14,C:900,T:600,B:200,prof:[[.14,0],[.06,.11],[.19,.2],[.22,.32],[.19,.43],[.09,.5]]},
  kick200:{name:'Kick motor, large (solid)',kind:'engine',solid:true,m:0.02,res0:{fuel:0.18},h:0.75,r:0.32,cm:.5,thrust:25,gim:0,gimR:10,ispA:255,ispV:285,exit:0.2,C:1200,T:700,B:250,prof:[[.2,0],[.08,.16],[.28,.3],[.32,.48],[.28,.64],[.13,.75]]},
  hthr:{name:'Hydrazine thrusters (4 × 22 N)',kind:'engine',m:0.006,h:0.12,r:0.2,cm:.5,thrust:0.088,gim:0,gimR:10,ispA:150,ispV:220,exit:0.04,C:900,T:600,B:200,prof:[[.2,0],[.2,.12]]},
  apogee:{name:'Apogee engine (biprop, 440 N)',kind:'engine',m:0.005,h:0.35,r:0.12,cm:.6,thrust:0.44,gim:0,gimR:10,ispA:120,ispV:312,exit:0.1,C:900,T:600,B:200,prof:[[.1,0],[.04,.18],[.08,.25],[.12,.35]]},
  sph4:{name:'Propellant sphere 0.4 m',kind:'tank',wet:0.035,dry:0.004,h:0.4,r:0.2,prof:[[.06,0],[.15,.05],[.2,.2],[.15,.35],[.06,.4]]},
  sph7:{name:'Propellant sphere 0.7 m',kind:'tank',wet:0.17,dry:0.015,h:0.7,r:0.35,prof:[[.1,0],[.26,.09],[.35,.35],[.26,.61],[.1,.7]]},
  adapt:{name:'Adapter 2.5 → 1.25 m',kind:'adapt',m:0.4,h:1.5,r:1.25,C:2500,T:1200,B:450,prof:[[1.25,0],[1.25,.15],[.625,1.35],[.625,1.5]]},
  // radial decoupler: rated as if it were the usual pair of attach points, so it carries a booster's thrust and moment
  rdec:{name:'Radial decoupler',kind:'rdec',m:0.08,h:0.4,C:800,T:500,S:500,B:500,noAero:true,radialOnly:true},
  fins:{name:'Fin ring',kind:'fins',m:0.25,h:0.9,C:2500,T:1200,B:450,span:0.9,chord:0.9},
  // radial fin: one plate, surface-attached (surf) to any part's side — no stack line of its own, nothing attaches to it.
  // Same plate as one of the ring's four, so four of these on a 1.25 m body fly like the ring. Its root carries the plate's
  // normal force as shear and bending at the joint.
  // RCS (sats session): a cold-gas quad on the skin (nozzles up and down the axis and both ways round it, 0.15 kN each,
  // Isp 70 s) and the bottle that feeds it (15 kg of nitrogen). off: how far the body stands out from the skin.
  rcs:{name:'RCS quad (cold gas)',kind:'rcs',surf:true,noAero:true,m:0.02,h:0.2,r:0.07,off:0.06,C:900,T:600,B:200,rcsF:0.15,isp:70},
  gas:{name:'Gas bottle',kind:'gas',surf:true,noAero:true,m:0.03,h:0.6,r:0.17,off:0.19,res0:{gas:0.015},C:900,T:600,B:200},
  // base beacon (sats session): what makes a landing site a base; everything landed within 500 m of it belongs to it
  beacon:{name:'Base beacon',kind:'beacon',m:0.05,h:0.6,r:0.3,C:900,T:600,B:200},
  // rover mounts (sats session, rovers R2): a rover folded flat on a lander's side, or a deck with ramps it drives down;
  // the rover packed on it (its node's rvd) adds its own mass
  rvfold:{name:'Rover, folded (side mount)',kind:'rover',surf:true,noAero:true,m:0.03,h:1.8,r:0.6,off:0.2,C:900,T:600,B:200},
  rvdeck:{name:'Rover deck with ramps',kind:'rover',m:0.15,h:1.9,r:1.6,prof:[[1.6,0],[1.6,.3],[1.2,1.9]],C:900,T:600,B:200},
  // robotic arm (sats session): a base on the side of anything; two 5 m booms (drawn per frame); a weak grip
  arm:{name:'Robotic arm',kind:'arm',surf:true,noAero:true,m:0.4,h:0.6,r:0.25,off:0.2,jF:3e3,jM:4e3,C:900,T:600,B:200},
  // radial docking port (sats session): mounts on the side of anything, its face depth out from the skin, facing outward
  rport:{name:'Radial docking port',kind:'port',radial:true,surf:true,noAero:true,m:0.12,h:1.0,r:0.5,depth:0.3,C:900,T:600,B:200,jF:30e3,jM:20e3},
  // station modules (sats session): a habitat (berths for three, 300 kg of supplies: 60 crew-days) and a laboratory
  hab:{name:'Habitat module',kind:'hab',m:2.0,h:3.2,berths:3,res0:{sup:0.3},C:2500,T:1200,B:450},
  lab:{name:'Laboratory module',kind:'lab',lab:1,m:2.4,h:3.2,C:2500,T:1200,B:450},
  // cargo bay (sats session): floor (h), walls bayL tall (inner radius bayIn), a clamshell roof roofH high; cm 8.4 × h ≈ 2.1 m up
  bay:{name:'Cargo bay',kind:'bay',m:0.6,h:0.25,r:0.8,cm:8.4,bayL:4,bayIn:0.7,roofH:0.6,C:2500,T:1200,B:450,prof:[[.8,0],[.8,4.25],[.62,4.6],[0,4.85]],profOpen:[[.8,0],[.8,4.25]]},
  // probe core (sats session): a command part without crew, so a separated module is a vessel you can fly
  // reaction wheel unit (control session): an inline drum of wheels, more torque and storage than a pod's own
  rwheel:{name:'Reaction wheel',kind:'rwheel',m:0.12,h:0.3,torque:15000,hmax:150000,C:900,T:600,B:200},
  // spin-up motors (control session): a ring of small solids firing round the axis, spinJ N·m·s in burn s, when the stage
  // they sit on lights (or, on a stage without engines, when it is released). A spun stage holds its axis like a top
  // (Explorer 1, Vanguard, the Delta and PAM kick stages): ~2 rev/s on a 1.25 m kick stage.
  spin:{name:'Spin-up motors',kind:'spin',m:0.03,h:0.2,spinJ:4000,burn:1,C:1200,T:500,B:220},
  core:{name:'Probe core',kind:'core',m:0.08,h:0.25,torque:2000,hmax:20000,C:900,T:600,B:200},
  // docking port (sats session): 1.25 m, its face on top; two capture when they meet slowly and nearly aligned
  port:{name:'Docking port',kind:'port',m:0.1,h:0.3,C:900,T:600,B:200,prof:[[.625,0],[.625,.14],[.5,.2],[.5,.3]],jF:30e3,jM:20e3},
  // the claw (sats session): its jaws grab whatever they touch slowly enough, wherever and however it is; a weaker hold
  claw:{name:'Claw',kind:'claw',m:0.15,h:0.55,C:900,T:600,B:200,prof:[[.35,0],[.35,.25],[.3,.32],[.18,.55]],jF:15e3,jM:8e3},
  // landing leg (vehicle session, Q31): on the side of anything, folded flat for launch; deployed (Y), its foot stands reach
  // out from the skin and drop below the leg's bottom, and becomes the vessel's contact point there (footPoints). Its root
  // carries the landing load, so a hard landing snaps a leg rather than needing a rule of its own.
  leg:{name:'Landing leg',kind:'leg',surf:true,noAero:true,m:0.05,h:1.0,r:0.08,off:0.08,reach:1.5,drop:1.0,C:900,T:600,S:240,B:80},
  // power (vehicle session, Q34a; sim/power.js): an onboard computer (needed for the guidance computer's SAS modes on a craft
  // without crew, from the onboard-computer era: era), a battery, solar cells on the skin (fixed; Wp in full sun, a share of it
  // on average) and a solar wing that unfolds (P), tracks the sun about its own arm, and tears off deployed above qMax Pa
  ocomp:{name:'Onboard computer',kind:'comp',m:0.03,h:0.2,W:50,era:2,C:900,T:600,B:200},
  batt:{name:'Battery 1 kWh',kind:'batt',m:0.02,h:0.15,kWh:1,C:900,T:600,B:200},
  bpanel:{name:'Solar cells (body)',kind:'solar',body:true,surf:true,noAero:true,m:0.01,h:0.8,r:0.02,off:0.02,Wp:40,C:300,T:200,S:150,B:60},
  wpanel:{name:'Solar wing',kind:'solar',wing:true,surf:true,noAero:true,m:0.03,h:0.6,r:0.06,off:0.06,Wp:300,span:2.4,qMax:1000,C:300,T:200,S:150,B:60},
  // an RTG (vehicle session, Q131): steady power, sun or shadow, as on the rovers (SNAP-era: 60 W, 35 kg); dear; opens with onboard computers (era 2, Q190)
  rtg:{name:'RTG',kind:'rtg',era:2,surf:true,noAero:true,m:0.035,h:0.6,r:0.18,off:0.18,Wg:60,C:900,T:600,S:300,B:150},
  rfin:{name:'Radial fin',kind:'rfin',surf:true,noAero:true,m:0.06,h:0.9,r:0.05,C:300,T:200,S:150,B:60,span:0.9,chord:0.9},
  // steerable fins (control session): the same plates, all-moving, turned about their span up to ctl degrees at ctlR °/s
  cfin:{name:'Steerable fin',kind:'rfin',surf:true,noAero:true,m:0.09,h:0.9,r:0.05,C:300,T:200,S:150,B:60,span:0.9,chord:0.9,ctl:20,ctlR:40},
  cfins:{name:'Steerable fin ring',kind:'fins',m:0.37,h:0.9,C:2500,T:1200,B:450,span:0.9,chord:0.9,ctl:20,ctlR:40},
  wren:{name:'Wren lander',kind:'engine',m:0.15,h:0.55,cm:.7,thrust:18,gim:6,gimR:20,ispA:240,ispV:300,exit:0.25,C:500,T:300,B:150,prof:[[.25,0],[.1,.25],[.35,.35],[.625,.5],[.625,.55]]},
  // a small sea-level engine: sounding rockets and early hops (a Kestrel empties a 1 t tank in 12 s and leaves a tail-heavy, tumbling hull)
  sparrow:{name:'Sparrow sounding',kind:'engine',m:0.3,h:0.8,cm:.6,thrust:60,gim:3,gimR:15,ispA:250,ispV:280,exit:0.3,C:900,T:400,B:200,prof:[[.3,0],[.12,.45],[.3,.55],[.625,.72],[.625,.8]]},
  petrel:{name:'Petrel vacuum',kind:'engine',m:0.5,h:1.0,cm:.7,thrust:65,gim:3,gimR:10,ispA:90,ispV:345,exit:0.6,C:1200,T:500,B:250,prof:[[.6,0],[.15,.7],[.3,.8],[.625,.9],[.625,1]]},
  kestrel:{name:'Kestrel booster',kind:'engine',m:1.3,h:1.3,cm:.65,thrust:230,gim:5,gimR:10,ispA:285,ispV:315,exit:0.55,C:2000,T:800,B:300,prof:[[.55,0],[.22,.75],[.4,.9],[.625,1.15],[.625,1.3]]},
  // program payloads: instruments telemeter loads live and bring air samples home; a biocapsule carries a passenger with
  // limits of its own (g, cabin heat, air); a mass simulator is a boilerplate block for lift benchmarks
  sci:{name:'Instrument package',kind:'sci',m:0.08,h:0.45,C:900,T:600,B:200},
  bio:{name:'Biocapsule',kind:'bio',m:0.45,h:1.0,cm:.4,C:900,T:600,B:200,prof:[[.625,0],[.625,.08],[.42,.85],[.3,.88],[.3,1.0]]},
  ballast:{name:'Mass simulator 0.5 t',kind:'ballast',m:0.5,h:0.5,C:2500,T:1200,B:450},
  // satellite kit: a camera (≈10 µrad, so ~2 m from 200 km) and an antenna to send pictures down. Left in orbit, they keep working.
  cam:{name:'Imaging camera',kind:'cam',m:0.12,h:0.3,C:900,T:600,B:200},
  ant:{name:'Cone antenna (early whip)',kind:'ant',m:0.04,h:0.3,C:900,T:600,B:200,prof:[[.625,0],[.625,.12],[.3,.3]]},
  // antennas on the side (vehicle, Q337; PROBES § 3.2): the whip survives the air at whip gain; the boom antenna rides
  // folded (fold: P unfolds it with the solar wings), gives `gain` × the whip once out, and tears off above qMax while out
  // side forms of the small boxes (vehicle, Q337; PROBES § 3.1): the same numbers as the stack slices, on the skin: they
  // save stack height and move the centre of mass. kin: the part whose know-how, certification and production line they share.
  // off + r (how far they stand out) stays within a payload fairing's bulge over a 1.25 m stack; w: half their width round it
  scam:{kin:'cam',name:'Imaging camera (side)',kind:'cam',surf:true,noAero:true,m:0.12,h:0.45,r:0.07,off:0.07,w:0.13,C:900,T:600,B:200},
  ssci:{kin:'sci',name:'Instrument package (side)',kind:'sci',surf:true,noAero:true,m:0.08,h:0.4,r:0.07,off:0.07,w:0.15,C:900,T:600,B:200},
  sbatt:{kin:'batt',name:'Battery 1 kWh (side)',kind:'batt',surf:true,noAero:true,m:0.02,h:0.3,r:0.05,off:0.05,w:0.1,kWh:1,C:900,T:600,B:200},
  scomp:{kin:'ocomp',name:'Onboard computer (side)',kind:'comp',surf:true,noAero:true,m:0.03,h:0.3,r:0.06,off:0.06,w:0.1,W:50,era:2,C:900,T:600,B:200},
  whip:{kin:'ant',name:'Whip antenna',kind:'ant',surf:true,noAero:true,m:0.01,h:0.5,r:0.03,off:0.03,C:900,T:600,B:200},
  bant:{name:'Boom antenna',kind:'ant',fold:true,tiS:[-6,-3,0,3,6],surf:true,noAero:true,m:0.03,h:0.6,r:0.07,off:0.07,gain:5,span:3,qMax:1500,C:900,T:600,S:150,B:60},
  condor:{name:'Condor heavy',kind:'engine',m:3.0,h:1.9,cm:.65,thrust:650,gim:4,gimR:8,ispA:280,ispV:305,exit:0.62,C:4000,T:1500,B:600,prof:[[.62,0],[.28,1.1],[.45,1.3],[.625,1.65],[.625,1.9]]},
};
for(const k in PARTS){const d=PARTS[k];d.key=k;if(d.kind==='tank'){d.m=d.wet;Object.assign(d,{C:2500,T:1200,B:450})}
  if(d.Tmax==null)d.Tmax={pod:1250,bio:1250,chute:1000,engine:1500,cone:1400,fins:1400}[d.kind]||1300;if(d.kind==='tank')d.res0={fuel:d.wet-d.dry};
  if(d.kind==='engine'){if(d.gim==null)d.gim=4;if(d.gimR==null)d.gimR=10}
  if(d.r==null)d.r=R0;if(!d.prof)d.prof=[[d.r,0],[d.r,d.h]];if(d.cm==null)d.cm=.5;if(d.S==null)d.S=d.C*0.5}
// 2.5 m class: the 1.25 m shapes scaled ×2. Tanks hold 8× (volume); compression/tension/shear ratings ×4 (wall area),
// bending ×8 (section modulus ∝ r²·wall, wall ∝ r) — which is why fat rockets shrug off loads that snap thin ones.
const big=(key,base,o)=>{const b=PARTS[base];PARTS[key]={...b,key,base,sc:2,h:b.h*2,r:b.r*2,prof:b.prof.map(([r,y])=>[r*2,y*2]),
  C:b.C*4,T:b.T*4,S:b.S*4,B:b.B*8,...o};const d=PARTS[key];if(d.kind==='tank')d.res0={fuel:d.wet-d.dry}};
big('T16','t2',{name:'Tank 16 t (2.5 m)',wet:16,dry:1.76,m:16});
big('T32','t4',{name:'Tank 32 t (2.5 m)',wet:32,dry:3.6,m:32});
big('dec25','dec',{name:'Decoupler 2.5 m',m:0.2});
big('fins25','fins',{name:'Fin ring 2.5 m',m:1.0,span:1.8,chord:1.8});
big('cfins25','cfins',{name:'Steerable fin ring 2.5 m',m:1.4,span:1.8,chord:1.8});
big('cone25','cone',{name:'Nose cone 2.5 m',m:0.45});
big('fair25','fair',{name:'Payload fairing 2.5 m',m:0.12,rb:1.25,fm:0.11,fls:[4,6,8,10,12],fl0:6});
big('albatross','kestrel',{name:'Albatross (2.5 m)',m:6,thrust:1100,gim:4,gimR:8,ispA:285,ispV:310,exit:1.1});
// small satellite stacks (vehicle session, Q505, PLAYTEST #138: "satellites still seem to require some full-sized cylindrical
// elements"): the probe core, the battery and the reaction wheel at 0.6 m and 0.3 m, the 1.25 m part drawn smaller (sc, as
// big's). What a part holds or makes goes with its face (sc²): mass, torque, momentum, charge; strength as big's
const small=(key,base,sc,o)=>{const b=PARTS[base],a=sc*sc,f=x=>x==null?x:+(x*a).toPrecision(3);
  PARTS[key]={...b,key,base,sc,h:b.h*sc,r:b.r*sc,prof:b.prof.map(([r,y])=>[r*sc,y*sc]),m:f(b.m),torque:f(b.torque),hmax:f(b.hmax),kWh:f(b.kWh),
    C:b.C*a,T:b.T*a,S:b.S*a,B:b.B*a*sc,...o}};
for(const[sz,sc]of[['0.6',0.48],['0.3',0.24]]){const s=sz==='0.6'?'6':'3';
  small('core'+s,'core',sc,{name:`Probe core ${sz} m`});small('batt'+s,'batt',sc,{name:`Battery ${+(sc*sc).toPrecision(2)} kWh (${sz} m)`});small('rwheel'+s,'rwheel',sc,{name:`Reaction wheel ${sz} m`})}
small('octl6','octl',0.75,{name:'Octagonal frame, long, 0.6 m'});
// A sized frame (Q617): one cached definition per shape, as finDef's fins and wtDef's weights (same key, so price, know-how and
// production follow the part). Mass goes with its skin, 18 kg a square metre (the octagonal frames' figure); strength with its
// width as `small` scales it. nodeDef(nd) is a design node's definition: PARTS[nd.k], sized when the node says how.
const FR_N=[[3,'triangle'],[4,'square'],[6,'hexagon'],[8,'octagon']],FR0={n:6,w:0.9,h:0.8,top:1},FR_C={},FR_KG=18;
function frOf(fr){fr=fr||FR0;const q=(x,lo,hi,st,d)=>{x=+x;if(!(x===x))x=d;return+(Math.round(clamp(x,lo,hi)/st)*st).toFixed(2)};
  return{n:FR_N.some(z=>z[0]===fr.n)?fr.n:FR0.n,w:q(fr.w,0.3,3,0.1,FR0.w),h:q(fr.h,0.2,3,0.1,FR0.h),top:q(fr.top,0.3,1,0.05,FR0.top)}}
function frameDef(d,fr){if(!d||!d.sized)return d;const f=frOf(fr),id=[f.n,f.w,f.h,f.top].join(':');if(FR_C[id])return FR_C[id];
  const r=f.w/2,rt=r*f.top,sn=Math.sin(Math.PI/f.n),ap=Math.cos(Math.PI/f.n),side=f.n*(r+rt)*sn*Math.hypot(f.h,(r-rt)*ap),end=x=>f.n/2*x*x*Math.sin(2*Math.PI/f.n),
    area=side+end(r)+end(rt),k=r/0.4,b=PARTS.frame,a0=b.area||area;
  return FR_C[id]=Object.assign(id===FR0_ID?d:{...b},{fr:f,rt,area,h:f.h,r,m:+(area*FR_KG/1000).toFixed(4),prof:[[r,0],[rt,f.h]],C:1500*k*k,T:800*k*k,S:750*k*k,B:250*k*k*k,pk:area/a0,
    name:id===FR0_ID?'Frame':`Frame, ${FR_N.find(z=>z[0]===f.n)[1]} ${f.w.toFixed(1)} × ${f.h.toFixed(1)} m${f.top<1?', tapered':''}`})}
const FR0_ID=[FR0.n,FR0.w,FR0.h,FR0.top].join(':');frameDef(PARTS.frame,FR0);   // the part in the palette is the default shape
const nodeDef=nd=>adaptDef(frameDef(PARTS[nd.k],nd.fr),nd.ah),shDef=o=>adaptDef(frameDef(PARTS[o.k],o.fr),o.ah);   // shDef: a registered craft's shape entry   // the bus a 0.6 m stack hangs its wings on
// ---- mounts on a frame (Q618, bench slice 2; D47 point 1; notes/vehicle.md § "Plan: the bench as its own builder" § 1). A
// part on a sized frame's face, edge or corner: at {f:'s2', s, t} (side face k: across 0 → 1 from corner k to k+1, up 0 → 1),
// {f:'top'|'bot', s, t} (x and z from the centre, −1 → 1 of that end's corner radius), {e:'v3'|'t3'|'b3', t} (a side edge
// up, or face k's top or bottom edge from corner k to k+1), {c:'cb3'|'ct3'}; n copies round the long axis. Corner k stands
// at 2πk/N round the axis, as the frame is drawn. Upright, the only pose before slice 3's tilt: a stack part stands on its
// base along the outward normal; a surface part lies on it as it lies on a hull, its outer side along the normal and its
// length up the face. A mounted part is a leaf (nothing hangs on it) and pushes nothing (mountOK; thrust is slice 5's).
const mountAt=at=>!!at&&typeof at==='object'&&(at.f!=null||at.e!=null||at.c!=null);
const MOUNT_NO=new Set(['engine','rcs','spin','chute','shield','frame','bwt','leg','dec','rdec','fair','pod','port','claw','arm','rover','fins','rfin']);
const mountOK=d=>!!d&&!d.body&&!d.radialOnly&&!d.payOnly&&!MOUNT_NO.has(d.kind);
// a whip is a surface part whose rod runs up its length: on a mount it stands along the normal, as a stack part does
const MOUNT_UP=new Set(['whip']),FR_GEO=new Map();
// (Q619, bench slice 3) a mounted part's tilt, ti: [a, b, r] in whole 15° steps: across and along (each within ±90°), and a
// turn about the way out (0 to 23). A part may allow only some steps across and along (tiS): a boom's are D21's 0°, 45°, 90°
const TI_STEP=Math.PI/12,TI_MAX=6;
function mountTilt(ti,d){if(!Array.isArray(ti))return[0,0,0];const S=d&&d.tiS,fit=x=>{x=clamp(Math.round(+x||0),-TI_MAX,TI_MAX);return S?S.reduce((b,s)=>Math.abs(s-x)<Math.abs(b-x)?s:b,S[0]):x};
  return[fit(ti[0]),fit(ti[1]),((Math.round(+ti[2]||0)%24)+24)%24]}
// one press of a tilt key: axis i (0 across, 1 along, 2 the turn) one allowed step in direction dir; null when untilted
function mountTiltStep(ti,d,i,dir){const t=mountTilt(ti,d),S=d&&d.tiS;
  if(i===2)t[2]=(t[2]+dir+24)%24;else if(S){const nx=S.filter(s=>dir>0?s>t[i]:s<t[i]).sort((x,y)=>dir>0?x-y:y-x)[0];if(nx!=null)t[i]=nx}else t[i]=clamp(t[i]+dir,-TI_MAX,TI_MAX);
  return t[0]||t[1]||t[2]?t:null}
// in words, for the card and the line by the pointer (right and up as seen from outside a side face)
const mountTiltName=(ti,d)=>{const t=mountTilt(ti,d),D=x=>Math.round(x*15)+'°';return!t[0]&&!t[1]&&!t[2]?'straight':[t[0]&&`${D(Math.abs(t[0]))} ${t[0]>0?'right':'left'}`,t[1]&&`${D(Math.abs(t[1]))} ${t[1]>0?'up':'down'}`,t[2]&&`turned ${D(t[2])}`].filter(Boolean).join(', ')};
// a frame's corners, faces (outward normals), edges and corners as named places, in its own coordinates (its bottom's centre at 0)
function frameGeo(d){let G=FR_GEO.get(d);if(G)return G;const f=d.fr,N=f.n,r=d.r,rt=d.rt,h=d.h,m=k=>((k%N)+N)%N,B=[],T=[],F={},E={},C={};
  for(let k=0;k<N;k++){const a=2*Math.PI*k/N;B.push([r*Math.cos(a),0,r*Math.sin(a)]);T.push([rt*Math.cos(a),h,rt*Math.sin(a)])}
  for(let k=0;k<N;k++){const k1=m(k+1);F['s'+k]={k,n:norm(cross(sub(T[k],B[k]),sub(B[k1],B[k]))),c:['cb'+k,'cb'+k1,'ct'+k1,'ct'+k],e:['v'+k,'v'+k1,'t'+k,'b'+k]}}
  F.top={n:[0,1,0],c:T.map((_,k)=>'ct'+k),e:T.map((_,k)=>'t'+k)};F.bot={n:[0,-1,0],c:B.map((_,k)=>'cb'+k),e:B.map((_,k)=>'b'+k)};
  for(let k=0;k<N;k++){const k1=m(k+1);E['v'+k]={a:B[k],b:T[k],f:['s'+m(k-1),'s'+k]};E['t'+k]={a:T[k],b:T[k1],f:['s'+k,'top']};E['b'+k]={a:B[k],b:B[k1],f:['s'+k,'bot']};
    C['cb'+k]={p:B[k],f:['s'+m(k-1),'s'+k,'bot']};C['ct'+k]={p:T[k],f:['s'+m(k-1),'s'+k,'top']}}
  G={N,r,rt,h,B,T,F,E,C};FR_GEO.set(d,G);return G}
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
// a place on the frame → {p, n, u}: the foot, the way out, a direction along the surface (frame coordinates). null if no such place
function mountPlace(G,at){if(!G||!mountAt(at))return null;const sumN=fs=>norm(fs.reduce((a,x)=>add(a,G.F[x].n),[0,0,0])),t=clamp(+at.t||0,0,1);let p,n,u;
  if(at.c!=null){const c=G.C[at.c];if(!c)return null;p=c.p.slice();n=sumN(c.f);u=cross([0,1,0],n)}
  else if(at.e!=null){const e=G.E[at.e];if(!e)return null;p=lerp3(e.a,e.b,t);n=sumN(e.f);u=sub(e.b,e.a)}
  else if(at.f==='top'||at.f==='bot'){const R=at.f==='top'?G.rt:G.r;p=[(+at.s||0)*R,at.f==='top'?G.h:0,(+at.t||0)*R];n=G.F[at.f].n.slice();u=[1,0,0]}
  else{const F=G.F[at.f];if(!F)return null;const k=F.k,k1=(k+1)%G.N,s=clamp(+at.s||0,0,1);p=lerp3(lerp3(G.B[k],G.T[k],t),lerp3(G.B[k1],G.T[k1],t),s);n=F.n.slice();u=sub(G.B[k1],G.B[k])}
  u=sub(u,mul(n,dot(u,n)));if(len(u)<1e-6){u=sub([1,0,0],mul(n,n[0]));if(len(u)<1e-6)u=[0,0,1]}return{p,n,u:norm(u)}}
// the frame was reshaped: keep a place as far as the new frame has one (names wrap round the sides; a spot on an end stays
// inside it). Returns a new at; copies keep n only where they land on the same kind of place (n divides the sides)
function mountFix(G,at){const N=G.N,re=x=>x.replace(/\d+$/,d=>String(+d%N)),o={...at};
  if(o.c!=null)o.c=re(o.c);else if(o.e!=null){o.e=re(o.e);o.t=clamp(+o.t||0,0,1)}
  else if(o.f==='top'||o.f==='bot'){let s=+o.s||0,t=+o.t||0;const ph=Math.atan2(t,s),st=2*Math.PI/N,dl=ph-(Math.floor(ph/st)+.5)*st,mx=Math.cos(Math.PI/N)/Math.cos(dl),r=Math.hypot(s,t);
    if(r>mx){s*=mx/r;t*=mx/r}o.s=+s.toFixed(4);o.t=+t.toFixed(4)}
  else{o.f=re(o.f);o.s=clamp(+o.s||0,0,1);o.t=clamp(+o.t||0,0,1)}
  if(o.n>1&&N%o.n)o.n=1;return o}
// a ray (frame coordinates) against the frame's prism: where it enters, on which face; null if it misses or starts inside
function frameRay(G,o,d){let t0=-Infinity,t1=Infinity,fid=null;
  const pl=[...Object.entries(G.F).map(([id,F])=>[id,F.n,id==='top'?[0,G.h,0]:id==='bot'?[0,0,0]:G.B[F.k]])];
  for(const[id,n,P]of pl){const dn=dot(d,n),s=dot(n,sub(P,o));if(Math.abs(dn)<1e-12){if(s<0)return null;continue}const t=s/dn;
    if(dn<0){if(t>t0){t0=t;fid=id}}else if(t<t1)t1=t}
  if(!(t0<=t1)||t0<0||fid==null)return null;return{t:t0,f:fid,p:add(o,mul(d,t0))}}
// a point on face fid (frame coordinates) → a place: near a corner or an edge it snaps there, and to the middle of a face
// or an edge, unless snap is off (the mock-up's rule, its distances scaled by the frame's size)
function mountSnap(G,fid,P,snap=true){const F=G.F[fid];if(!F)return null;const sn=clamp(.11*Math.min(2*G.r*Math.min(1,G.rt/G.r+.3),G.h),.035,.09);
  if(snap){let bc=null,bd=sn*1.3;for(const c of F.c){const x=len(sub(G.C[c].p,P));if(x<bd){bd=x;bc=c}}if(bc)return{c:bc};
    let be=null,bt=0;bd=sn;for(const e of F.e){const E=G.E[e],ab=sub(E.b,E.a),t=clamp(dot(sub(P,E.a),ab)/dot(ab,ab),0,1),x=len(sub(lerp3(E.a,E.b,t),P));if(x<bd){bd=x;be=e;bt=t}}
    if(be){if(Math.abs(bt-.5)<.07)bt=.5;return{e:be,t:+bt.toFixed(4)}}}
  if(fid==='top'||fid==='bot'){const R=fid==='top'?G.rt:G.r;let s=P[0]/R,t=P[2]/R;if(snap&&Math.hypot(s,t)*R<sn)s=t=0;return mountFix(G,{f:fid,s:+s.toFixed(4),t:+t.toFixed(4)})}
  const k=F.k,k1=(k+1)%G.N,t0=clamp(P[1]/G.h,0,1),A=lerp3(G.B[k],G.T[k],t0),B=lerp3(G.B[k1],G.T[k1],t0),ab=sub(B,A);
  let s=clamp(dot(sub(P,A),ab)/dot(ab,ab),0,1),t=t0;if(snap){if(Math.abs(s-.5)*len(ab)<sn*.6)s=.5;if(Math.abs(t-.5)*G.h<sn*.6)t=.5}
  return{f:fid,s:+s.toFixed(4),t:+t.toFixed(4)}}
// a place in words, for the builder's line by the pointer and the part's card
function mountName(at){if(!mountAt(at))return'';const x=at.n>1?` ×${at.n}`:'';
  if(at.c!=null)return(at.c[1]==='t'?'top corner':'bottom corner')+x;
  if(at.e!=null)return(at.e[0]==='v'?'side edge':at.e[0]==='t'?'top edge':'bottom edge')+(at.t===.5?', middle':'')+x;
  if(at.f==='top'||at.f==='bot')return(at.f==='top'?'top':'bottom')+(at.s===0&&at.t===0?', centre':'')+x;
  return`side ${+at.f.slice(1)+1}`+(at.s===.5&&at.t===.5?', middle':'')+x}
// the pose of copy j of m of a part mounted at `at` on frame instance P (its bottom centre at P.x, P.y0, P.z): the foot f,
// the rotation q from the part's own drawing frame (stack part: its axis +Y; surface part: its outer side +X, its length +Y),
// sf (a surface part), n the way out. Vessel (layout) coordinates
function mountPose(P,at,d,j=0,m=1,ti=null){const pl=mountPlace(frameGeo(P.d),at);if(!pl)return null;const a=2*Math.PI*j/m,R=v=>rotY(v,-a);
  const p=R(pl.p),n=R(pl.n),u=R(pl.u),f=[P.x+p[0],P.y0+p[1],P.z+p[2]],sf=!!d.surf&&!MOUNT_UP.has(d.key);let q;
  if(sf){let v=sub([0,1,0],mul(n,n[1]));v=len(v)<1e-6?u:norm(v);q=qFromBasis(n,v,cross(n,v))}else q=qFromBasis(u,n,cross(u,n));
  const t=mountTilt(ti,d);if(!t[0]&&!t[1]&&!t[2])return{f,q,sf,n};
  // (Q619) tilted: turned about its foot in the place's own axes (u across, n out, u×n), as the mock-up turns it; it stands
  // on a bracket along n just tall enough that its bounding cylinder clears the surface's plane (massless: tilt costs nothing)
  const W=qFromBasis(u,n,cross(u,n)),T=qmul(qmul(qaxis([0,1,0],t[2]*TI_STEP),qaxis([1,0,0],t[1]*TI_STEP)),qaxis([0,0,1],t[0]*TI_STEP)),
    q1=qnorm(qmul(qmul(qmul(W,T),qconj(W)),q)),lift=Math.max(0,poseSink(q1,d,sf,n)-poseSink(q,d,sf,n));
  return{f:add(f,mul(n,lift)),q:q1,sf,n,bk:mul(n,lift)}}
// how far a posed part's bounding cylinder dips below the plane through its foot normal to n (0 if it doesn't)
function poseSink(q,d,sf,n){const r=d.r||0.05,A=qrot(q,[0,1,0]),c=dot(A,n),C=sf?dot(n,qrot(q,[d.off||0,0,0])):0,w=r*Math.sqrt(Math.max(0,1-c*c));
  return Math.max(0,...(sf?[-d.h/2,d.h/2]:[0,d.h]).map(y=>w-C-y*c))}
// a posed part's bounding cylinder in its own frame: the rim of each end, 8 points (a surface part's centred on its outer side)
function poseRim(d,sf){const r=d.r||0.05,h=d.h,o=sf?(d.off||0):0,y=sf?[-h/2,h/2]:[0,h],out=[];
  for(const yy of y)for(let k=0;k<8;k++){const a=k*Math.PI/4;out.push([o+r*Math.cos(a),yy,r*Math.sin(a)])}return out}
// its lowest and highest point and its farthest reach from an axis (x, z): from the rim points through its pose; an upright
// part (no pose) as before, from y0, h and its distance plus radius (and a surface part's standoff)
function partBox(p,ax=[0,0]){if(!p.pose)return{lo:p.y0,hi:p.y0+p.h,reach:Math.hypot(p.pos[0]-ax[0],p.pos[2]-ax[1])+(p.d.off||0)+p.d.r};
  let lo=Infinity,hi=-Infinity,reach=0;for(const v of poseRim(p.d,p.pose.sf)){const w=add(p.pose.f,qrot(p.pose.q,v));lo=Math.min(lo,w[1]);hi=Math.max(hi,w[1]);reach=Math.max(reach,Math.hypot(w[0]-ax[0],w[2]-ax[1]))}
  return{lo,hi,reach}}
// the way a part points (its boresight for Q338, its thrust line for slice 5): a posed part's own axis (a surface part's
// outer side); an upright surface part's outward side; every other upright part straight up the stack
function partAxis(p){if(p.pose)return qrot(p.pose.q,p.pose.sf?[1,0,0]:[0,1,0]);const s=p.inst?p.inst.surf:p.d&&p.d.surf;
  return s&&p.phi!=null?[Math.cos(p.phi),0,Math.sin(p.phi)]:[0,1,0]}
// a payload's envelope (D47, plan § 2): for each band of height, the farthest any of its parts reaches from the stack's axis,
// heights from the bottom of what stands on the adapter (negative: hanging below it). [{y0, y1, r}] bottom to top, dy apart
function payEnvelope(pd,dy=0.05){const L=layoutDesign(pd);if(!L.inst.length)return[];const B=L.inst.filter(q=>q.line===0).reduce((a,q)=>q.y0<a.y0?q:a);   // what stands on the adapter: the root line's lowest part
  const bx=L.inst.map(q=>q.pose?partBox({pose:q.pose,d:q.d}):{lo:q.y0,hi:q.y0+q.d.h,reach:Math.hypot(q.x,q.z)+(q.surf?(q.d.off||0):0)+q.d.r}),
    lo=Math.min(...bx.map(b=>b.lo)),hi=Math.max(...bx.map(b=>b.hi)),n=Math.max(1,Math.ceil((hi-lo)/dy-1e-9)),out=[];
  for(let i=0;i<n;i++){const a=lo+i*dy,b=Math.min(hi,a+dy);let r=0;for(const x of bx)if(x.lo<b-1e-9&&x.hi>a+1e-9)r=Math.max(r,x.reach);out.push({y0:+(a-B.y0).toFixed(4),y1:+(b-B.y0).toFixed(4),r})}
  return out}
// the payload adapter for a small payload: the 1.25 m ring narrowing to the payload's own size (payAdapter picks it)
PARTS.padapt6={...PARTS.padapt,key:'padapt6',name:'Payload adapter 0.6 m',h:0.2,prof:[[.625,0],[.625,.05],[.3,.2]]};
PARTS.padapt3={...PARTS.padapt,key:'padapt3',name:'Payload adapter 0.3 m',h:0.25,prof:[[.625,0],[.625,.05],[.15,.25]]};
const isAdapter=d=>!!(d&&d.payOnly&&d.kind==='dec');
// (Q618) the adapter ring is hollow: a part hanging under the bottom of what stands on it fits inside if the ring is deep
// enough (its bottom flange, RING_LIP, kept clear); otherwise the ring is made taller by ah, heavier in proportion, its slope
// stretched (payExpand sets ah on the ring's node)
const RING_LIP=0.05,AD_C={};
function adaptDef(d,ah){if(!d||!(ah>0)||!isAdapter(d))return d;ah=+(+ah).toFixed(3);const id=d.key+':'+ah;if(AD_C[id])return AD_C[id];const H=d.h+ah,k=(H-RING_LIP)/(d.h-RING_LIP);
  return AD_C[id]={...d,ah,h:H,m:d.m*H/d.h,prof:d.prof.map(([r,y])=>[r,y<=RING_LIP?y:RING_LIP+(y-RING_LIP)*k]),name:`${d.name}, ${H.toFixed(2)} m tall`}}
// what the payload bench lists (vehicle session, Q506, PLAYTEST #139: "the payload section of the builder seems to include all
// parts"): a satellite's parts, and chutes and heat shields for a capsule that comes home; tanks and engines only up to 0.7 m
// (the spheres, kick motors, thrusters, the apogee engine). Not pods, the escape tower, nose cones, fairings, fins,
// decouplers, the 2.5 m adapter, the mass simulator, station modules, rovers
const BENCH_NO=new Set(['pod','les','cone','fair','fins','rfin','dec','adapt','ballast','hab','lab','bay','port','claw','arm','rover']);
const benchPart=d=>!!d&&!BENCH_NO.has(d.kind)&&(!['tank','engine'].includes(d.kind)||d.r<=0.35);
const payAdapter=r=>r<=0.2?'padapt3':r<=0.35?'padapt6':'padapt';
// joint reinforcement: strength multiplier and added mass (t) at a 1.25 m joint, scaled by (joint radius / 0.625)²
const JR=[{name:'standard',k:1,m:0},{name:'reinforced',k:2,m:0.06},{name:'heavy',k:4,m:0.18}];
// A design is the core stack top→bottom; an entry is a part key, or {k, rad:{n, dec, stack}} for a part with a
// radial group beside it: n copies of a side stack (top→bottom), bottoms level with that part's bottom.
const PRESETS={
  // two fin rings on the Hopper and the Beeper (Q202, PLAYTEST #36): with one, both rolled out ⚠ unstable, −0.05 calibers
  // supersonic; with two, Hopper +0.26, Beeper +1.39 (1.5M dearer, ~100 m/s less Δv), as the Passenger Orbiter's second ring
  Hopper:['chute','pod','t2','fins','fins','kestrel'],
  // the Orbiter's upper stage carries a Tank 1 t besides its Tank 2 t (vehicle, PLAYTEST #121, 2026-10-30): flown by hand it
  // ran dry for Caio, the ◇ followed; a scripted ascent now leaves ~794 m/s in orbit, not ~425 (study_pilot.mjs), 57.5M not 55.8M
  Orbiter:['chute','pod','t2','t1','petrel','dec','t8','fins','kestrel'],
  // the first orbit missions on presets (vehicle session, Q74 / PLAYTEST #24): the Orbiter's launcher with the payload in the
  // pod's place and a reaction wheel to steer it, lighter than the pod. Beeper: an instrument package in orbit (1,550 m/s
  // to spare there). Passenger Orbiter: a biocapsule round the world and home on the upper stage, as the Orbiter's pod comes
  // home. A nose cone over its chute (Q201, PLAYTEST #35): the bare capsule's shoulder took the ascent's heat (skin ~500 K,
  // so its 10-min cabin passed 330 K by T+212 s); under the cone the skin stays ~320 K and the cabin ~300 K. The cone moves the
  // centre of pressure forward (+0.94 → −0.67 calibers), so a second fin ring puts it back (+0.91; measured: 580 m/s spare in orbit)
  Beeper:['cone','sci','rwheel','t2','petrel','dec','t8','fins','fins','kestrel'],
  'Passenger Orbiter':['cone','chute','bio','rwheel','t2','petrel','dec','t8','fins','fins','kestrel'],
  Satellite:null,   // set below, after toV2 (side parts on its frame)
  'TV Satellite':null,   // set below, after the bench's starters (a payload block)
  Heavy:['chute','pod','t2','petrel','dec','t8','fins',{k:'kestrel',rad:{n:2,dec:true,stack:['cone','t4','fins','kestrel']}}],
  // two crossfed booster pairs: the upper pair drains first and drops, then the lower pair, then the core — whose tanks are still full
  // Crossfeed (was Asparagus, a KSP community word: D15.6, Q284)
  Crossfeed:['chute','pod','t2','petrel','dec',{k:'t8',rad:{n:2,dec:true,x:true,stack:['cone','t4','kestrel']}},'fins',{k:'kestrel',rad:{n:2,dec:true,x:true,stack:['cone','t4','fins','kestrel']}}],
  // resized for the bigger planet (orbit ~4,300 m/s; a Selene landing and return ~3,900 more): a 2.5 m first stage
  Lunar:['chute','pod','t1','wren','dec','t4','t4','petrel','istage','adapt','T32','T16','fins25','albatross'],
  // with a heat shield under the pod: drop the lander stage before re-entry and come home shield-first from Selene
  Sounding:['chute','sci','t1','fins','sparrow'],
  Passenger:['chute','bio','dec','t4','fins','sparrow'],   // a 4 t tank since the rescale: space is 100 km up now
  'Big Lunar':['chute','pod','shield','dec','t1','wren','dec','t4','t4','petrel','istage','adapt','T32','T16',{k:'fins25',rad:{n:2,dec:true,stack:['cone','t8','fins','kestrel']}},'albatross'],
  // crew to Selene and back (bodies session): Big Lunar with a crew capsule (+0.56 t) under an escape tower, a 2 t return
  // tank, a 12 t lander, a stretched core and four boosters. Flown to orbit with a tuned turn (vertical to 200 m, flat by
  // 38 km) it arrives with ~2,800 m/s in the lander (transfer 1,321 + landing ~1,250) and ~1,830 to come home (~1,250).
  // uncrewed (bodies session): a probe with a camera, an antenna and instruments on a Lunar-class launcher, ~1,900 m/s
  // spare past orbit, a transfer, a capture and a landing (the far side, impactor, soft landing, and all four Nyx missions);
  // and Big Lunar with an instrument package in its capsule, to bring a sample back from Selene
  Probe:null,   // set below, after toV2 (Q164: body cells on its tank)
  'Sample Return':['chute','pod','sci','shield','dec','t2','wren','dec','t4','t4','t2','petrel','istage','adapt','T32','T16',{k:'fins25',rad:{n:2,dec:true,stack:['cone','t8','fins','kestrel']}},'albatross'],
  'Crewed Lunar':['les','chute','crew','shield','dec','t2','wren','dec','t8','t4','petrel','istage','adapt','T32','T32',{k:'fins25',rad:{n:4,dec:true,stack:['cone','t8','fins','kestrel']}},'albatross'],
};
const entryKey=e=>typeof e==='string'?e:e.k;
// the vessel is its command pod, else the capsule or the instruments, else its top part: losing the root ends the flight
function rootIdx(stack){for(const k of['crew','pod','bio','sci']){const i=stack.findIndex(e=>entryKey(e)===k);if(i>=0)return i}return 0}
// ---- design format v2: a tree of part nodes, what the construction screen builds. node = {k, at, j, x, c:[nodes]}.
// `at` says how a node hangs on its parent: 'u' on the parent's top, 'd' under its bottom, or radial {y, a, n, cy, dec, x}:
// against the parent's side at height y above the parent's bottom and angle a (radians, in the parent's frame), n
// symmetric copies around the parent's axis, the child's own attach point cy above its bottom (default: mid-height);
// dec = through a radial decoupler, x = that decoupler crossfeeds. j = the reinforcement of the joint to the parent;
// x on a stack decoupler = crossfeed. Parts never tilt: a radial child starts a new vertical stack line beside its
// parent, so the physics (stack lines, joint frames) is the same one the old format had. The old format — core stack
// top→bottom with {k, rad:{n, dec, x, j, stack}} entries — converts losslessly (toV2), so presets stay in it.
const RGAP=0.25;   // clearance between side-by-side stack lines; a radial decoupler fills it
const isV2=st=>!!st&&!Array.isArray(st)&&st.v===2;
function toV2(stack){
  if(isV2(stack))return stack;
  const core=stack.map(e=>typeof e==='string'?{k:e}:e),n=core.length;if(!n)return{v:2,root:null};
  const r=rootIdx(stack),nodes=core.map(e=>{const o={k:e.k,c:[]};if(e.j)o.j=e.j;if(e.x)o.x=true;return o});
  for(let i=r-1;i>=0;i--){nodes[i].at='u';nodes[i+1].c.push(nodes[i])}
  for(let i=r+1;i<n;i++){nodes[i].at='d';nodes[i-1].c.push(nodes[i])}
  const y0=new Array(n);let y=0;for(let i=n-1;i>=0;i--){y0[i]=y;y+=PARTS[core[i].k].h}
  let g=0;
  core.forEach((e,i)=>{if(!e.rad||!e.rad.stack.length)return;g++;
    // side stack bottoms level with this part's bottom, hung at its mid-height on whichever core part is there
    const st=e.rad.stack,H=st.reduce((h,k)=>h+PARTS[k].h,0),yc=y0[i]+H/2;
    let hi=core.findIndex((c,q)=>yc>=y0[q]&&yc<=y0[q]+PARTS[c.k].h);if(hi<0)hi=i;
    const sy=[];let yy=y0[i];for(let j=st.length-1;j>=0;j--){sy[j]=yy;yy+=PARTS[st[j]].h}
    let s=st.findIndex((k,j)=>yc>=sy[j]&&yc<=sy[j]+PARTS[k].h);if(s<0)s=0;
    const side=st.map(k=>({k,c:[]}));
    for(let j=s-1;j>=0;j--){side[j].at='u';side[j+1].c.push(side[j])}
    for(let j=s+1;j<st.length;j++){side[j].at='d';side[j-1].c.push(side[j])}
    const at={y:yc-y0[hi],a:(g-1)*Math.PI/e.rad.n,n:e.rad.n,cy:yc-sy[s]};if(e.rad.dec)at.dec=true;if(e.rad.x)at.x=true;
    side[s].at=at;if(e.rad.j)side[s].j=e.rad.j;nodes[hi].c.push(side[s])});
  return{v:2,root:nodes[r]}}
// A stack line through an entry node: its members (reached over u/d links) with bottoms relative to the entry's bottom.
function lineOf(nd){const mem=[{nd,y:0,up:null}];
  const walk=m=>{for(const c of m.nd.c||[]){if(c.at!=='u'&&c.at!=='d')continue;
    const q={nd:c,y:c.at==='u'?m.y+nodeDef(m.nd).h:m.y-nodeDef(c).h,up:m};mem.push(q);walk(q)}};
  walk(mem[0]);return mem}
const radAt=at=>at&&typeof at==='object';
// a part's outer radius at height y above its bottom (its profile, interpolated): where a surface part sits
function profR(d,y){const pr=d.prof;if(y<=pr[0][1])return pr[0][0];
  for(let i=0;i<pr.length-1;i++){const[r0,y0]=pr[i],[r1,y1]=pr[i+1];if(y<=y1)return y1-y0<1e-9?Math.max(r0,r1):r0+(r1-r0)*(y-y0)/(y1-y0)}return pr[pr.length-1][0]}
// Every part instance of a v2 design (symmetric copies included) and the joints between them. y up, the root's bottom at
// 0 (assemble shifts the lowest part to 0). An instance: {nd, d, x, z, y0, rot, phi, line, rdec?}: rot is the frame
// angle its own radial children are measured in, phi the outward angle of the radial attachment that placed its line.
// ---- payloads (vehicle, QUEUE Q416, D24, PROBES § 6.1): a satellite is designed on the payload bench, apart from the rocket,
// and rides it as one block: a design node {k:'pay', pid, pd, name} carrying its own copy of the payload's design (pd, a v2
// design), so a saved rocket, its procedure and a registered satellite stay whole if the bench's copy changes or goes. At
// layout the block becomes a payload adapter with the payload standing on it (payExpand): the physics, aero, power and
// deploying see ordinary parts. The adapter and the payload's parts are copies, each with payOf → the block's node, so the
// builder treats them as one piece; every other node is laid out as itself. Payload designs live in PROG.payloads [{id, name,
// d}]; a rocket's blocks follow the bench when it's opened in the Assembly (paySync).
const isPay=n=>!!n&&n.k==='pay';
function payHas(n){return!!n&&(isPay(n)||(n.c||[]).some(payHas))}
// the payload's own tree re-hung from the bottom of its root's stack line, so it stands on the adapter by that part's bottom
function payStandOn(root){const chain=[root];for(let n=root;;){const d=(n.c||[]).find(c=>c.at==='d');if(!d)break;chain.push(d);n=d}
  const cp=chain.map(n=>({...n,c:(n.c||[]).filter(c=>!chain.includes(c))}));
  for(let i=cp.length-1;i>0;i--){cp[i].c.push(cp[i-1]);cp[i-1].at='u'}const B=cp[cp.length-1];delete B.at;return B}
// how far the parts mounted on the bottom of what stands on the adapter hang below it (Q618), 0 if none do
function payHang(top,b){if(!b||!b.fr)return 0;let g=0;const P={d:b,x:0,y0:0,z:0};
  for(const c of top.c||[]){if(!mountAt(c.at))continue;const d=nodeDef(c),m=Math.max(1,c.at.n|0);if(!mountOK(d))continue;
    for(let j=0;j<m;j++){const ps=mountPose(P,c.at,d,j,m,c.ti);if(ps)g=Math.max(g,-partBox({pose:ps,d}).lo)}}return g}
// Q658. The adapter represents the block itself. Bench IDs are local to one payload,
// so give expanded nodes a staging-only key scoped to this copy of the block.
const PAY_STAGE_ID=Symbol('payload stage');
function payExpand(des){if(!payHas(des.root))return des;
  const mark=(n,blk,path='root',seen=new Set())=>{
    // Prefer the bench ID across edits. Older trees can omit or repeat it.
    const key=Number.isSafeInteger(n.id)&&!seen.has(n.id)?n.id:path;
    seen.add(key);
    const c={...n,c:(n.c||[]).map((x,i)=>mark(x,blk,path+'.'+i,seen))};
    delete c.id;
    if(blk.id!=null)c[PAY_STAGE_ID]='payload:'+blk.id+':'+key;
    Object.defineProperty(c,'payOf',{value:blk});return c};
  const walk=n=>{if(isPay(n)){const pr=n.pd&&n.pd.root,ad={k:'padapt',id:n.id,at:n.at,c:(n.c||[]).map(walk)};if(n.j)ad.j=n.j;Object.defineProperty(ad,'payOf',{value:n});
      if(pr){const top=mark(payStandOn(pr),n);top.at='u';ad.c.push(top);const b=nodeDef(top);ad.k=payAdapter(b?b.r:R0);const g=payHang(top,b)-(PARTS[ad.k].h-RING_LIP);if(g>1e-6)ad.ah=+g.toFixed(3)}return ad}   // the ring narrows to what stands on it (Q505)
    const c={...n,c:(n.c||[]).map(walk)};Object.defineProperty(c,'src',{value:n});return c};
  return{...des,root:walk(des.root)}}
const payDesigns=()=>{if(typeof PROG==='undefined')return[];if(!Array.isArray(PROG.payloads))PROG.payloads=[];return PROG.payloads};
const payById=id=>payDesigns().find(x=>x.id===id)||null;
function payNew(name,d){const L=payDesigns(),id=1+L.reduce((m,x)=>Math.max(m,x.id||0),0),e={id,name:name||`Payload ${id}`,d:JSON.parse(JSON.stringify(d||{v:2,root:null}))};L.push(e);return e}
// a rocket design's block for a payload entry
const payNode=e=>({k:'pay',pid:e.id,name:e.name,pd:JSON.parse(JSON.stringify(e.d)),c:[]});
// bring every block in a design up to its bench copy (renamed or rebuilt there); returns how many changed. A block whose entry
// is gone keeps its own copy
function paySync(des){if(!isV2(des)||!des.root)return 0;let n=0;const walk=x=>{if(isPay(x)){const e=payById(x.pid);if(e){const j=JSON.stringify(e.d);
    if(JSON.stringify(x.pd)!==j||x.name!==e.name){x.pd=JSON.parse(j);x.name=e.name;n++}}}(x.c||[]).forEach(walk)};walk(des.root);return n}
function layoutDesign(des){
  const inst=[],joints=[];des=toV2(des);if(!des||!des.root)return{inst,joints};des=payExpand(des);
  let lineN=0;
  const place=(mem,x,z,yS,rot,phi,path)=>{const id=lineN++,byM=new Map();
    for(const m of [...mem].sort((a,b)=>a.y-b.y)){const d=nodeDef(m.nd),q={nd:m.nd,d,x,z,y0:yS+m.y,rot,phi,line:id,path};inst.push(q);byM.set(m,q)}
    for(const m of mem)if(m.up){const c=byM.get(m),p=byM.get(m.up),u=m.nd.at==='u';
      joints.push({a:p,b:c,axis:[0,u?1:-1,0],P:[x,u?c.y0:c.y0+c.d.h,z],j:m.nd.j||0})}
    return{byM,lo:Math.min(...mem.map(m=>yS+m.y)),hi:Math.max(...mem.map(m=>yS+m.y+nodeDef(m.nd).h))}};
  const rMax=(qs,lo,hi)=>{let r=0;for(const q of qs)if(q.y0<hi-1e-6&&q.y0+q.d.h>lo+1e-6)r=Math.max(r,q.d.r);return r};
  const queue=[];const m0=lineOf(des.root),L0=place(m0,0,0,0,0,null,'');queue.push({mem:m0,L:L0});
  while(queue.length){const{mem,L}=queue.shift(),lineQ=[...L.byM.values()];
    for(const m of [...mem].sort((a,b)=>b.y-a.y))for(const c of m.nd.c||[]){if(!radAt(c.at))continue;
      if(mountAt(c.at)){ // on a frame's face, edge or corner (Q618): a pose; x, z, y0 its upright bounding cylinder's for readers that know no pose
        const P=L.byM.get(m),d=nodeDef(c),n=Math.max(1,c.at.n|0);if(!P.d.fr||!mountOK(d))continue;
        for(let k=0;k<n;k++){const ps=mountPose(P,c.at,d,k,n,c.ti);if(!ps)break;const B=partBox({pose:ps,d}),ph=Math.atan2(ps.n[2],ps.n[0]),
            cx=ps.sf?ps.f:add(ps.f,qrot(ps.q,[0,d.h/2,0])),q={nd:c,d,x:cx[0],z:cx[2],y0:ps.sf?ps.f[1]-d.h/2:(B.lo+B.hi)/2-d.h/2,lo:B.lo,hi:B.hi,rot:ph,phi:ph,line:-1,surf:!!d.surf,mount:true,pose:ps,path:P.path+'/m'+k};
          inst.push(q);joints.push({a:P,b:q,axis:ps.n,P:ps.bk?sub(ps.f,ps.bk):ps.f.slice(),j:c.j||0})}
        continue}
      if(PARTS[c.k].surf){ // a surface part sits on the host's skin at that height; no line, no children
        const P=L.byM.get(m),at=c.at,d=wtDef(finDef(PARTS[c.k],c.fz),c.wk),n=Math.max(1,at.n|0),rp=profR(P.d,clamp(at.y,0,P.d.h)),yc=P.y0+at.y;   // finDef: a sized fin (Q348)
        for(let k=0;k<n;k++){const ph=P.rot+at.a+2*Math.PI*k/n,nx=Math.cos(ph),nz=Math.sin(ph),
          q={nd:c,d,x:P.x+rp*nx,z:P.z+rp*nz,y0:yc-(at.cy??d.h/2),rot:ph,phi:ph,line:-1,surf:true,path:P.path+'/'+k};inst.push(q);
          joints.push({a:P,b:q,axis:[nx,0,nz],P:[q.x,yc,q.z],j:c.j||0})}
        continue}
      const P=L.byM.get(m),at=c.at,cm=lineOf(c),n=Math.max(1,at.n|0),cy=at.cy??nodeDef(c).h/2,yb=P.y0+at.y-cy;
      const lo=yb+Math.min(...cm.map(q=>q.y)),hi=yb+Math.max(...cm.map(q=>q.y+nodeDef(q.nd).h)),rs=Math.max(...cm.map(q=>nodeDef(q.nd).r));
      const D=Math.max(rMax(lineQ,lo,hi),P.d.r)+RGAP+rs,rp=P.d.r,yc=P.y0+at.y;
      for(let k=0;k<n;k++){const ph=P.rot+at.a+2*Math.PI*k/n,nx=Math.cos(ph),nz=Math.sin(ph),N=[nx,0,nz],x=P.x+D*nx,z=P.z+D*nz,path=P.path+'/'+k;
        const CL=place(cm,x,z,yb,ph,ph,path),E=CL.byM.get(cm[0]);
        if(at.dec){const rd=PARTS.rdec,rr=(rp+D-rs)/2,q={nd:c,d:rd,x:P.x+rr*nx,z:P.z+rr*nz,y0:yc-rd.h/2,rot:ph,phi:ph,line:-1,rdec:true,xfeed:!!at.x,path};inst.push(q);
          joints.push({a:P,b:q,axis:N,P:[P.x+rp*nx,yc,P.z+rp*nz],j:c.j||0},{a:q,b:E,axis:N,P:[P.x+(D-rs)*nx,yc,P.z+(D-rs)*nz],j:c.j||0})}
        else joints.push({a:P,b:E,axis:N,P:[P.x+rp*nx,yc,P.z+rp*nz],j:c.j||0});
        queue.push({mem:cm,L:CL})}}}
  for(const q of inst)if(q.nd.src)q.nd=q.nd.src;   // back to the design's own nodes (payExpand's copies of them)
  return{inst,joints}}
// Design → a tree of parts rooted at the vessel's root (pod, capsule, instruments, else the design's root), in vessel
// coordinates (y up from the lowest part's bottom). Each part knows its joint to its parent: the point jP and the axis jA
// (parent → child). Segments (stages) are cut by decouplers, a decoupler belonging to its far side; events say which
// segments drop and which ignite when.
function assemble(stack){
  const des=toV2(stack),L=layoutDesign(des),parts=[];
  let ymin=Infinity,ymax=-Infinity;for(const q of L.inst){ymin=Math.min(ymin,q.lo??q.y0);ymax=Math.max(ymax,q.hi??q.y0+q.d.h)}if(!L.inst.length)ymin=ymax=0;
  for(const q of L.inst){const p={i:parts.length,d:q.d,pos:[q.x,0,q.z],y0:q.y0-ymin,h:q.d.h,parent:null,children:[],on:true,
    res:{...(q.d.res0||{})},cap:{...(q.d.res0||{})},T:290,Q:0,load:0,F:[0,0,0],L:[0,0,0],jA:[0,1,0],jP:[0,0,0],dn:q.nd,inst:q};
    if(q.pose){p.pose={f:[q.pose.f[0],q.pose.f[1]-ymin,q.pose.f[2]],q:q.pose.q,sf:q.pose.sf};if(q.pose.bk)p.pose.bk=q.pose.bk}   // mounted on a frame (Q618)
    if(q.line===0)p.core=true;if(q.phi!=null)p.phi=q.phi;if(q.d.kind==='engine'&&q.nd.cant&&q.phi!=null)p.tdir=cantDir(q.nd.cant,q.phi);p.xfeed=q.rdec?q.xfeed:!!q.nd.x;
    if(q.d.kind==='fair'&&!q.rdec){p.fl=fairLen(q.nd,q.d);p.fll=p.fl/(q.d.sc||1);p.xm=q.d.fm*p.fl;p.profF=fairProf(q.d,p.fl)}   // the shell on (Q337)
    if(q.nd.dep&&!q.rdec){if(q.d.kind==='leg'||unfolds(q.d))p.dep=true;else if(q.d.kind==='bay')p.open=true}   // deployed in the Assembly: it rolls out that way (Q328)
    q.p=p;parts.push(p)}
  // root: a pod, else a biocapsule, else instruments (on the root line first, then the highest), else the design's root
  let root=null;for(const k of['pod','core','bio','sci']){const c=parts.filter(p=>p.d.kind===k);if(c.length){root=c.sort((a,b)=>(b.core?1:0)-(a.core?1:0)||b.y0-a.y0)[0];break}}
  if(!root)root=parts.find(p=>p.dn===des.root&&p.core)||parts[0];
  const adj=new Map(parts.map(p=>[p,[]]));for(const J of L.joints){adj.get(J.a.p).push([J,1]);adj.get(J.b.p).push([J,-1])}
  if(root){const seen=new Set([root]),st=[root];
    while(st.length){const p=st.shift();for(const[J,s]of adj.get(p)){const c=s>0?J.b.p:J.a.p;if(seen.has(c))continue;seen.add(c);
      c.parent=p;p.children.push(c);c.jA=s>0?J.axis.slice():J.axis.map(v=>-v);c.jP=[J.P[0],J.P[1]-ymin,J.P[2]];c.jr=J.j||0;st.push(c)}}}
  // reinforcement mass sits on the child side of the joint, scaled by the joint's size
  for(const p of parts)if(p.parent&&p.jr){const rj=Math.min(p.d.r,p.parent.d.r);p.jm=JR[p.jr].m*(rj/R0)**2}
  for(const p of parts)if(p.d.kind==='rover'&&p.dn.rvd)p.xm=rvGeom(p.dn.rvd).m/1000;   // a packed rover's own mass
  // an interstage's shell reaches up around the part right above it on its line (an engine): that part is enclosed
  for(const p of parts)if(p.d.istage){const a=parts.find(q=>q!==p&&!q.inst.rdec&&!q.inst.surf&&q.inst.line===p.inst.line&&Math.abs(q.y0-(p.y0+p.h))<1e-6);
    if(a){p.shell=a.h;p.xm=0.1*a.h;a.encBy=p}}
  // a cargo bay encloses whatever sits on its floor within its walls and under its roof (shielded while its doors are shut)
  for(const b of parts)if(b.d.kind==='bay'){const fl=b.y0+b.h,top=fl+b.d.bayL;
    for(const q of parts)if(q!==b&&q.y0>=fl-1e-6&&q.y0+q.h<=top+1e-6&&Math.hypot(q.pos[0]-b.pos[0],q.pos[2]-b.pos[2])+(q.d.off||0)+q.d.r<=b.d.bayIn+1e-6)q.inBay=b}
  // a payload fairing encloses what stands within its outline, above its ring and under its nose (Q337): out of the air until it drops
  for(const f of parts)if(f.d.kind==='fair'&&f.profF)for(const q of parts)if(q!==f&&!q.inFair&&fairFits(f,q))q.inFair=f;
  // radial groups: one per radial placement (all its symmetric copies)
  const groups=[],gOf=new Map();
  for(const q of L.inst){if(!radAt(q.nd.at)||q.rdec||q.line<0)continue;const nd=q.nd;if(gOf.has(nd))continue;
    const sub=x=>[x.k,...(x.c||[]).flatMap(sub)];
    const g={nd,dec:!!nd.at.dec,label:`${sub(nd).some(k=>PARTS[k].kind==='engine')?'boosters':'side tanks'} ×${nd.at.n}`,joins:[],parts:[]};gOf.set(nd,g);groups.push(g)}
  for(const p of parts)if(p.inst.rdec)gOf.get(p.dn).joins.push(p);
  if(groups.length>1)groups.forEach((g,i)=>{g.label=g.label.replace(' ×',' '+'ABCDEFGH'[i%8]+' ×')});
  // segments: the nearest decoupler at or above a part (towards the root) names its segment
  const segKey=p=>{for(let q=p;q;q=q.parent)if(q.d.kind==='dec'||q.d.kind==='rdec')return q;return null};
  const keys=[],segs=[],idx=k=>{let i=keys.indexOf(k);if(i<0){i=keys.length;keys.push(k);segs.push({ignited:false,flamed:false,label:''})}return i};
  for(const p of parts)if(p.core)idx(segKey(p));for(const p of parts)p.seg=idx(segKey(p));
  for(const g of groups){g.segs=g.dec?[...new Set(g.joins.map(rd=>rd.seg))]:[];g.parts=parts.filter(p=>g.segs.includes(p.seg));for(const k of g.segs)segs[k].label=g.label}
  // the segment tree: a segment's parent holds its decoupler. The chain runs from the root's segment down through stack
  // decouplers below it (the one nearest the axis, if several); everything else hangs off a chain segment, burns with it
  // and drops before it does — deepest first, then the highest first (so crossfed pairs go top-down).
  const sPar=keys.map(k=>k&&k.parent?k.parent.seg:-1),depth=k=>{let n=0;for(let s=k;sPar[s]>=0;s=sPar[s])n++;return n};
  const below=k=>keys[k]&&keys[k].d.kind==='dec'&&keys[k].jA[1]<-0.5;
  const chain=[root?root.seg:0];
  for(;;){const cur=chain[chain.length-1],ax=keys[cur]||root,cs=keys.map((k,i)=>i).filter(i=>sPar[i]===cur&&below(i));if(!cs.length)break;
    const dd=i=>Math.hypot(keys[i].pos[0]-ax.pos[0],keys[i].pos[2]-ax.pos[2]);cs.sort((a,b)=>dd(a)-dd(b));chain.push(cs[0])}
  chain.slice().reverse().forEach((k,j,a)=>{if(!segs[k].label)segs[k].label=j===a.length-1?'upper':`core ${j+1}`});
  const owner=k=>{for(let s=k;s>=0;s=sPar[s])if(chain.includes(s))return s;return chain[0]};
  const hasEng=k=>parts.some(p=>p.seg===k&&p.d.kind==='engine'),events=[];
  const att=X=>keys.map((k,i)=>i).filter(i=>!chain.includes(i)&&owner(i)===X);
  const burn=X=>[X,...att(X)].filter(hasEng);
  const ig0=burn(chain[chain.length-1]);if(ig0.length)events.push({decouple:[],ignite:ig0});
  for(let j=chain.length-1;j>=0;j--){const X=chain[j],by=new Map();
    for(const i of att(X)){const id=keys[i].dn;if(!by.has(id))by.set(id,{segs:[],d:0,y:-Infinity,rad:false,o:by.size});const G=by.get(id);
      G.segs.push(i);G.d=Math.max(G.d,depth(i));G.y=Math.max(G.y,keys[i].y0);G.rad=G.rad||keys[i].d.kind==='rdec'}
    for(const G of [...by.values()].sort((a,b)=>b.d-a.d||b.y-a.y||a.o-b.o))events.push(G.rad?{decouple:G.segs,ignite:[],radial:true}:{decouple:G.segs,ignite:[]});
    for(const k of att(X))if(!segs[k].label)segs[k].label='jettison';
    if(j>0)events.push({decouple:[X],ignite:burn(chain[j-1])})}
  // the fairing drops with the first stage separation's next press (out of the thick air by then), or last, before the chute
  {const F=parts.filter(p=>p.profF).map(p=>p.i);if(F.length){const i=events.findIndex(e=>e.decouple.length&&!e.radial);events.splice(i<0?events.length:i+1,0,{decouple:[],ignite:[],fair:F})}}
  if(parts.some(p=>p.d.kind==='chute'))events.push({decouple:[],ignite:[],chute:true});
  const ag=agList(des,parts),st=stageAtoms(events,keys,sPar,segs,parts,des.stg,ag);
  return{parts,segs,events:st.events,root,height:ymax-ymin,groups,layout:L,shift:-ymin,stages:st.stages,custom:st.custom,ag}}
// Staging. The automatic events split into atoms: one per decoupling placement (all its symmetric copies), one per ignited
// segment group, and the chute. An atom is named by its decoupler's design-node id ('d:7', 'i:7', 'i:root', 'c'), so a
// design can carry its own order: stg = [[atom ids fired together], …] in firing order. Atoms it doesn't mention yet (parts
// added since) keep their automatic place relative to the rest. In a custom order a drop takes everything hanging from the
// segment with it — the core can go before its boosters, and the boosters must not stay behind as orphans.
function stageAtoms(auto,keys,sPar,segs,parts,stg,ag=[]){
  // a design that was never edited has no node ids yet: name its atoms by segment so they stay distinct (display only —
  // a custom order needs real ids, and the builder assigns them on the first edit)
  const tmp=new Map(),nn=n=>{
    const id=n[PAY_STAGE_ID]??n.id;
    if(id!=null)return id;
    if(!tmp.has(n))tmp.set(n,'#'+tmp.size);
    return tmp.get(n)},nid=k=>keys[k]?nn(keys[k].dn):'root';
  const atoms=[],byId=new Map();
  const add=(id,i,f)=>{let a=byId.get(id);if(!a){a={id,i,d:[],g:[],c:false,radial:false};byId.set(id,a);atoms.push(a)}f(a)};
  auto.forEach((e,i)=>{if(e.decouple.length)add('d:'+nid(e.decouple[0]),i,a=>{a.d.push(...e.decouple);a.radial=!!e.radial});
    for(const k of e.ignite)add('i:'+nid(k),i,a=>a.g.push(k));if(e.chute)add('c',i,a=>{a.c=true});
    for(const pi of e.fair||[])add('f:'+nn(parts[pi].dn),i,a=>{(a.f=a.f||[]).push(pi)})});
  for(const g of ag)add('g:'+g.id,Infinity,a=>{a.ag=g.id;a.gname=g.name});   // action groups (Q329): in a stage only where the order puts one
  const eng=ks=>{const nm={};for(const p of parts)if(ks.includes(p.seg)&&p.d.kind==='engine'){const n=p.d.name.split(' ')[0];nm[n]=(nm[n]||0)+1}
    return Object.entries(nm).map(([n,c])=>c>1?`${n}×${c}`:n).join(' + ')};
  for(const a of atoms){a.label=a.ag?a.gname:a.c?'chute':a.f?'fairing':a.d.length?'drop '+segs[a.d[0]].label.split(' (')[0]:'ignite '+(eng(a.g)||'—');a.kind=a.ag?'g':a.c?'c':a.f?'f':a.d.length?'d':'i'}
  // Old payload saves can contain an edit that never fired. Keep it automatic
  // until the player edits again, instead of applying just the surviving rows.
  const ok=Array.isArray(stg)&&atoms.every(a=>!a.id.includes('#'))&&
    !(parts.some(p=>p.dn.payOf)&&stg.some(row=>Array.isArray(row)&&row.some(id=>/^[idf]:#\d+$/.test(id))));
  let out;
  if(!ok)out=auto.map((e,i)=>atoms.filter(a=>a.i===i));
  else{const used=new Set();out=[];
    for(const s of stg){const g=(s||[]).map(id=>byId.get(id)).filter(a=>a&&!used.has(a.id));g.forEach(a=>used.add(a.id));if(g.length)out.push(g)}
    const miss=atoms.filter(a=>!used.has(a.id)&&!a.ag),ev=[...new Set(miss.map(a=>a.i))].sort((x,y)=>x-y);
    for(const i of ev){const g=miss.filter(a=>a.i===i),at=out.findIndex(s=>s.some(a=>a.i>i));at<0?out.push(g):out.splice(at,0,g)}}
  const desc=k=>{const r=[k];for(let s=0;s<sPar.length;s++){let q=s;while(q>=0&&q!==k)q=sPar[q];if(q===k&&s!==k)r.push(s)}return r};
  const gone=new Set();   // segments already dropped by an earlier stage aren't dropped again
  const events=!ok?auto:out.map(g=>{const dd=[...new Set(g.flatMap(a=>a.d.flatMap(desc)))].filter(k=>!gone.has(k));dd.forEach(k=>gone.add(k));
    const e={decouple:dd,ignite:g.flatMap(a=>a.g)};
    // "Booster separation" only when every drop in the stage is radial; core + boosters together is a stage separation
    const drops=g.filter(a=>a.d.length);if(drops.length&&drops.every(a=>a.radial))e.radial=true;if(g.some(a=>a.c))e.chute=true;const f=g.flatMap(a=>a.f||[]);if(f.length)e.fair=f;const gs=g.filter(a=>a.ag).map(a=>a.ag);if(gs.length)e.ag=gs;return e});
  return{events,custom:ok,stages:out.map(g=>g.map(a=>({id:a.id,label:a.label,kind:a.kind,segs:a.kind==='d'?a.d:a.kind==='f'||a.kind==='g'?[]:a.g})))}}
function engineMdot(d){return d.thrust/(d.ispV*G0*lvl().isp)}   // t/s at full throttle (Easy's Isp: the same thrust on less flow)
// a debris-damaged part (v1.210 p.dmg, Q440): an engine keeps 1−dmg of its flow and thrust (same Isp), and from GIM_JAM
// its gimbal is stuck where it was; a reaction wheel (or a pod's) keeps 1−dmg of its torque and storage; a crew cabin
// leaks its air (AIR_LEAK, in the mission's air checks)
const GIM_JAM=0.3,AIR_LEAK=10,engK=p=>1-(p.dmg||0),gimOK=p=>!((p.dmg||0)>=GIM_JAM);
// ---- resources: each part holds res {name: amount} up to cap; mass = dry + Σ amount × density. Only propellant exists
// today (tonnes, so density 1); power or life support would be new entries here plus producers/consumers with rates.
const RES={fuel:{density:1,unit:'t'},ablator:{density:1,unit:'t'},gas:{density:1,unit:'t'},sup:{density:1,unit:'t'}};
function dryMass(p){return(p.d.kind==='tank'?p.d.dry:p.d.m)+(p.jm||0)+(p.xm||0)}
// ---- the payload fairing (Q337). Its outline in the part's frame: the ring, a straight shell for most of its length, then
// an ogive to a point. A part is inside if all of it is under that outline (its corners against the radius there, less
// the wall); a deployed leg or wing never is.
const fairLen=(nd,d)=>{const L=nd&&nd.fl;return d.fls.includes(L)?L:d.fl0};
// fin sizes (vehicle, QUEUE Q348 / PLAYTEST #85): a radial or steerable fin's node may carry fz, a step up in size. The plate
// scales by k (span, chord, height); its mass, shear and axial ratings and its price by the area (k²); its root's bending
// rating by k³, as its own air load times its lever grows, so a bigger fin is no weaker for its size. A sized fin gets its own
// definition (same key), cached, so everything that reads p.d (aero, steering, loads, drawing) sees the bigger plate.
const FIN_SZ=[{k:1,n:'0.9 m'},{k:1.5,n:'1.35 m'},{k:2.2,n:'2 m'}],FIN_C={};
const WT_C={};function wtDef(d,kg){if(d.kind!=='bwt'||!(kg>0))return d;kg=Math.round(kg);const id='bwt:'+kg;return WT_C[id]||(WT_C[id]={...d,m:kg/1000,name:`Balance weight, ${kg} kg`})}
function finDef(d,fz){if(d.kind!=='rfin'||!fz||!FIN_SZ[fz])return d;const id=d.key+':'+fz;if(FIN_C[id])return FIN_C[id];const k=FIN_SZ[fz].k,a=k*k;
  return FIN_C[id]={...d,fz,span:d.span*k,chord:d.chord*k,h:d.h*k,m:d.m*a,C:d.C*a,T:d.T*a,S:d.S*a,B:d.B*a*k,pk:a,name:`${d.name} ${FIN_SZ[fz].n}`}}
function fairProf(d,L){const r=d.r,h=d.h;return[[d.rb||r,0],[r,h],[r,h+.6*L],[.86*r,h+.78*L],[.56*r,h+.9*L],[.2*r,h+.98*L],[0,h+L]]}
function fairFits(f,q){if(q.dep||q.open)return false;const B=partBox(q,[f.pos[0],f.pos[2]]),pr=f.profF,y0=B.lo-f.y0,y1=B.hi-f.y0,rq=B.reach,   // a mounted part by its box (Q618)
    at=y=>{for(let i=0;i<pr.length-1;i++){const[r0,a]=pr[i],[r1,b]=pr[i+1];if(y<=b)return b-a<1e-9?Math.min(r0,r1):r0+(r1-r0)*(y-a)/(b-a)}return 0};
  return y0>=f.h-1e-6&&y1<=pr[pr.length-1][1]+1e-6&&rq<=Math.min(at(y0),at(y1))-.03*f.d.r+1e-6}
// the shell drops in two halves, pushed apart; what it enclosed meets the air from now on
function fairJettison(s,idx){const F=idx.map(i=>s.parts[i]).filter(p=>p&&p.on&&p.profF&&!p.fj);if(!F.length)return;geom(s);const c0=s.cm.slice();
  for(const f of F){const m=f.xm,yc=f.y0+f.h+f.fl/2;f.fj=true;f.xm=0;
    for(const sd of[1,-1]){const half={...f,half:sd,on:true,i:-1,profF:null},off=qrot(s.q,sub([f.pos[0],yc,f.pos[2]],c0));
      HOOK.debris({body:s.body,r:add(s.r,off),v:add(add(s.v,cross(s.w,off)),qrot(s.q,[sd*3,0.5,0])),q:s.q.slice(),w:add(s.w,qrot(s.q,[0,0,-sd*0.8])),parts:[half],cm:[f.pos[0],yc,f.pos[2]],mass:m*500,t:0})}}
  geom(s);rebuildShape(s);HOOK.msg(F.length>1?'Fairings jettisoned':'Fairing jettisoned');HOOK.rebuild()}
function partMass(p){let m=dryMass(p);for(const k in p.res)m+=p.res[k]*RES[k].density;return m}
// Fuel flow follows the part tree: it crosses every joint except a decoupler's own (decoupler ↔ the part it holds on to),
// unless that decoupler is set to crossfeed. Engines draw on every tank in their flow group, the tanks whose segment will
// be dropped soonest first (proportionally within that tier) — so crossfed boosters run dry before the core is touched.
function flowGroups(s,on){const g=new Array(s.parts.length).fill(-1),cut=p=>(p.d.kind==='dec'||p.d.kind==='rdec')&&!p.xfeed||p.d.solid||p.parent&&p.parent.d.solid;let n=0;   // a solid motor shares its propellant with nothing (Q422)
  for(const p0 of s.parts){if(!on[p0.i]||g[p0.i]>=0)continue;g[p0.i]=n;const st=[p0];
    while(st.length){const p=st.pop(),nb=p.children.filter(c=>!cut(c));if(p.parent&&!cut(p))nb.push(p.parent);
      for(const q of nb)if(on[q.i]&&g[q.i]<0){g[q.i]=n;st.push(q)}}n++}
  return g}
function dropRank(s,ev0){const NEVER=1e9,r=s.segs.map(()=>NEVER);for(let e=ev0;e<s.events.length;e++)for(const k of s.events[e].decouple)if(r[k]===NEVER)r[k]=e;return r}   // segments never dropped drain last (finite, so they still drain)
function drawFuel(s,on,fuel,grp,rank,gid,amt){let got=0;
  for(let guard=0;guard<50&&amt-got>1e-12;guard++){let r=Infinity,tot=0;
    for(const p of s.parts){const i=p.i;if(on[i]&&grp[i]===gid&&fuel[i]>1e-12&&rank[p.seg]<r)r=rank[p.seg]}
    if(r===Infinity)break;for(const p of s.parts){const i=p.i;if(on[i]&&grp[i]===gid&&fuel[i]>1e-12&&rank[p.seg]===r)tot+=fuel[i]}
    const take=Math.min(tot,amt-got),k=Math.max(0,1-take/tot);
    for(const p of s.parts){const i=p.i;if(on[i]&&grp[i]===gid&&fuel[i]>1e-12&&rank[p.seg]===r)fuel[i]=k<1e-12?0:fuel[i]*k}got+=take}
  return got}
const fuelArr=s=>s.parts.map(p=>p.res.fuel||0),onArr=s=>s.parts.map(p=>p.on);
function groupFuel(s,gid){let f=0;for(const p of s.parts)if(p.on&&s.grp[p.i]===gid)f+=p.res.fuel||0;return f}
function segFuel(s,k){let f=0;for(const p of s.parts)if(p.on&&p.seg===k)f+=p.res.fuel||0;return f}
function partC(p){if(p.profF&&!p.fj&&p.xm){const m0=p.d.m,y=(m0*(p.y0+p.h*p.d.cm)+p.xm*(p.y0+p.h+p.fl/2))/(m0+p.xm);return[p.pos[0],y,p.pos[2]]}   // a fairing with its shell on (Q337)
  if(p.pose)return add(p.pose.f,qrot(p.pose.q,p.pose.sf?[p.d.off||0,p.h*(p.d.cm-.5),0]:[0,p.h*p.d.cm,0]));   // mounted (Q618): along its own axis from its foot
  return[p.pos[0],p.y0+p.h*p.d.cm,p.pos[2]]}
function thrustPt(p){return[p.pos[0],p.y0+p.h*.8,p.pos[2]]}   // engines push on their mount
// Canted engines (v1.22): an engine on a radial line may tilt its nozzle outward by cant degrees, in its own radial plane, so
// its thrust leans in toward the axis: d = cosθ·ŷ − sinθ·n̂ (n̂ outward at the line's angle φ). Uncanted engines have no tdir
// and every thrust path below reduces to exactly the old axial code.
const Y_AX=[0,1,0],tdirOf=p=>p.tdir||Y_AX;
function cantDir(deg,phi){const t=deg*Math.PI/180;return[-Math.sin(t)*Math.cos(phi),Math.cos(t),-Math.sin(t)*Math.sin(phi)]}

// Δv plan: play the event list forward, burning every ignited segment together (boosters and core in parallel)
// and staging each time the segments the next event drops have run dry. pr = pressure ratio (0 vac, 1 sea level).
// ev counts completed presses, as in s.evIdx. eventIndex names the initiating s.events entry.
// A live plan can start between presses. ev=0 is the initial state, with no initiating event.
function dvPlan(s,pr,minDv=0.5){
  const on=onArr(s),fuel=fuelArr(s),ign=s.segs.map(g=>g.ignited),out=[];let ev=s.evIdx,grp=flowGroups(s,on),rank=dropRank(s,ev);
  const other=p=>{let m=0;for(const k in p.res)if(k!=='fuel')m+=p.res[k]*RES[k].density;return m};   // ablator etc. ride along
  const dryMasses=s.parts.map(dryMass);
  const mass=()=>s.parts.reduce((m,p,i)=>on[i]?m+dryMasses[i]+fuel[i]+other(p):m,0);
  const gF=g=>{let f=0;for(let i=0;i<fuel.length;i++)if(on[i]&&grp[i]===g)f+=fuel[i];return f};
  const engs=()=>s.parts.filter((p,i)=>on[i]&&p.d.kind==='engine'&&ign[p.seg]&&gF(grp[i])>1e-9);
  const fire=()=>{const e=s.events[ev++];
    for(const k of e.decouple)s.parts.forEach((p,i)=>{if(p.seg===k)on[i]=false});
    for(const k of e.ignite)ign[k]=true;
    // A custom order can shed the shell before a burn. The ring stays on board.
    for(const i of e.fair||[])if(on[i]&&s.parts[i].profF&&!s.parts[i].fj)dryMasses[i]-=s.parts[i].xm||0;
    grp=flowGroups(s,on);rank=dropRank(s,ev)};
  // a segment is ready to drop once its own tanks are empty (with crossfeed its engines would run on, on others' fuel)
  const segDry=k=>{const T=s.parts.filter((p,i)=>on[i]&&p.seg===k&&p.cap.fuel);return T.length?T.every(p=>fuel[p.i]<=1e-9):!s.parts.some((p,i)=>on[i]&&p.seg===k&&p.d.kind==='engine'&&ign[k]&&gF(grp[i])>1e-9)};
  if(s.evIdx===0&&!engs().length&&s.events[ev]&&s.events[ev].ignite.length&&!s.events[ev].decouple.length)fire();
  const start=()=>{const E=engs(),T=[0,0,0],m0=mass();
    for(const p of E){const d=tdirOf(p),f=engineMdot(p.d)*p.d.ispA*lvl().isp*G0;T[0]+=f*d[0];T[1]+=f*d[1];T[2]+=f*d[2]}
    const twrSeaLevel=len(T)/(m0*G0);
    return{dv:0,burn:0,m0,twr:twrSeaLevel,twrSeaLevel,ev,eventIndex:ev?ev-1:null,engines:E.map(p=>p.i)}};
  let st=start(),guard=0,first=true;
  while(guard++<400){
    const E=engs(),next=s.events[ev],dry=next&&next.decouple.length&&next.decouple.every(segDry);
    if(!E.length||dry){if(!next||next.chute)break;
      if(st.dv>minDv||first){st.m1=mass();out.push(st)}first=false;fire();st=start();continue}
    // each flow group burns its lowest-rank tier of tanks; the step ends when the first tier empties (proportional draining
    // empties a whole tier at once), so the plan is exact piecewise — no time step
    const md={},Tv=[0,0,0];let M=0;for(const p of E){const g=grp[p.i],m=engineMdot(p.d),d=tdirOf(p),f=m*(p.d.ispV+(p.d.ispA-p.d.ispV)*pr)*lvl().isp*G0;md[g]=(md[g]||0)+m;M+=m;Tv[0]+=f*d[0];Tv[1]+=f*d[1];Tv[2]+=f*d[2]}
    const T=len(Tv);
    let dt=Infinity;for(const g in md){let r=Infinity,tf=0;for(const p of s.parts){const i=p.i;if(on[i]&&grp[i]==g&&fuel[i]>1e-9&&rank[p.seg]<r)r=rank[p.seg]}
      for(const p of s.parts){const i=p.i;if(on[i]&&grp[i]==g&&fuel[i]>1e-9&&rank[p.seg]===r)tf+=fuel[i]}dt=Math.min(dt,tf/md[g])}
    const m0=mass();for(const g in md)drawFuel(s,on,fuel,grp,rank,+g,md[g]*dt);
    st.dv+=T/M*Math.log(m0/mass());st.burn+=dt}
  if(st.dv>minDv||first){st.m1=mass();out.push(st)}
  return out}
// A burn just above the vacuum cutoff can fall below it in air. Keep its sea-level
// reading and match by press even when the plans omit different rows (Q661).
function burnPlan(s){
  const air=new Map(dvPlan(s,1,0).map(x=>[x.ev,x.dv]));
  return dvPlan(s,0).filter(x=>x.dv>0.5).map(x=>({...x,dvA:air.get(x.ev)??0}))}
// Assembly preview, one entry per Space press, including steps with no burn.
// All arrays address s.parts by p.i. As in stage(), drop before looking for targets.
function stageSteps(s){
  const on=onArr(s),lit=s.segs.map(g=>g.ignited);
  return s.events.map((e,eventIndex)=>{
    const drop=[],ignite=[],chute=[],fair=[],group=[];
    for(const p of s.parts)if(on[p.i]){
      if(e.decouple.includes(p.seg)){drop.push(p.i);on[p.i]=false;continue}
      if(p.d.kind==='engine'&&!lit[p.seg]&&e.ignite.includes(p.seg))ignite.push(p.i);
      if(e.chute&&p.d.kind==='chute')chute.push(p.i);
      if(e.fair?.includes(p.i)&&p.profF&&!p.fj)fair.push(p.i)}
    for(const k of e.ignite)lit[k]=true;
    for(const g of s.ag)if(e.ag?.includes(g.id))for(const p of agParts(s,g))if(on[p.i]&&!group.includes(p.i))group.push(p.i);
    return{ev:eventIndex+1,eventIndex,drop,ignite,chute,fair,group}})}
function stageStats(stack){const s=newShip(stack);
  const stages=burnPlan(s).map(x=>({ev:x.ev,eventIndex:x.eventIndex,engines:x.engines,
    dvV:x.dv,dvA:x.dvA,twr:x.twr,twrSeaLevel:x.twrSeaLevel,burn:x.burn,m0:x.m0,mf:x.m1}));
  return{stages,steps:stageSteps(s),mass:s.mass/1000}}

// ---- launch warnings (vehicle session, Q48): what the design can't do for the flight it's aimed at; the Rollout screen lists
// them with its own checks. Orbit: the stages' Δv against the least Δv any of the program's flights has taken to low orbit (the
// logbook's 'orbit' fact), or a good ascent's ~4,500 m/s (the Orbiter's in test.mjs §2) until someone has been there, plus a Hohmann climb to a contract's altitude. A crew or a
// passenger aboard with no parachute can't come home. Returns [[level, text], …], level 'ok' or 'warn' (never blocks: the
// player may know better, and the flight is how they find out).
const DV_ORBIT_EST=4500,ORBIT_MISSIONS=['beeper','orbiter','lift1','lift2'];
// the pilot's margin (vehicle, Q475; PLAYTEST #119, D25; notes/vehicle.md § "Pilot margin"): a hand-flown ascent spends more
// than a well-flown one, +150 m/s, or +350 when the stage that finishes the climb pushes under 0.3 g (the Lunar class: a
// weak upper stage can't add the sideways speed in time after a steep climb). Hard (Q476) has none
const PILOT_DV=150,PILOT_DV_WEAK=350;
function pilotMargin(st,need){if(!lvl().pilot)return 0;let c=0;for(const x of st){c+=x.dvV;if(c>=need)return x.twr<0.3?PILOT_DV_WEAK:PILOT_DV}return PILOT_DV}
// what the flight it's aimed at needs to orbit (the most demanding aim; aimed nowhere, low orbit), flown well and by hand,
// against the stages' Δv (vac; air: the first stage at sea level); launchWarnings and the Assembly's budget line read it
function orbitNeed(stack,aims=flightAims(stack)){const st=stageStats(stack).stages,vac=st.reduce((a,x)=>a+x.dvV,0),
    air=st.length?st[0].dvA+st.slice(1).reduce((a,x)=>a+x.dvV,0):0,L=PROG.log&&PROG.log.orbit,base=L?L.v:DV_ORBIT_EST,
    goal=aims.map(a=>({...a,need:base+dvToAlt(TELLUS,a.alt||0)})).sort((a,b)=>b.need-a.need)[0]||null,need=goal?goal.need:base,margin=pilotMargin(st,need);
  return{vac,air,goal,need,margin,hand:need+margin,best:L?L.v:0}}
function dvToAlt(b,alt){const r0=b.R+(b.atm||0)+10000,r1=Math.max(r0,b.R+alt*1000),mu=b.mu;if(r1<=r0)return 0;
  return Math.sqrt(mu/r0)*(Math.sqrt(2*r1/(r0+r1))-1)+Math.sqrt(mu/r1)*(1-Math.sqrt(2*r0/(r0+r1)))}
// what the next flight is aimed at (Q549): the orbits of the jobs ticked in the Assembly ("This flight is for", aimOf and
// aimGoals in sim/next.js; with nothing saved, the jobs whose needs the design carries). Kept for its readers (additive first)
function flightAims(stack){return aimGoals(aimOf(stack!==undefined?stack:typeof stackDef!=='undefined'?stackDef:null))}
// Trim (vehicle, Q337; PROBES § 4): for each stage as it lights (full tanks, what is still attached), how far the thrust
// line misses the centre of mass, and the share of the steering it has (the gimbals' sideways push at full deflection about
// the CoM, plus the reaction wheels) spent just holding course against that. Worst stage first: {k, f, miss (m), F (N)};
// null if nothing burns. Under 0.2 easy, under 0.6 workable, beyond it can't hold a heading under full thrust.
function trimOf(s){const on=s.parts.map(p=>p.on),ign=new Set();let worst=null,k=0;
  for(const e of s.events){for(const g of e.decouple)s.parts.forEach((q,i)=>{if(q.seg===g)on[i]=false});if(!e.ignite.length)continue;k++;e.ignite.forEach(g=>ign.add(g));
    let m=0,C=[0,0,0];s.parts.forEach((q,i)=>{if(!on[i])return;const w=partMass(q),c=partC(q);m+=w;C=madd(C,c,w)});if(!m)continue;C=mul(C,1/m);
    const E=s.parts.filter((q,i)=>on[i]&&q.d.kind==='engine'&&ign.has(q.seg));if(!E.length)continue;
    let L=[0,0,0],F=0,A=s.parts.reduce((a,q,i)=>a+(on[i]&&q.d.torque?q.d.torque:0),0);
    for(const q of E){const d=tdirOf(q),f=q.d.thrust*1000,r=sub(thrustPt(q),C);L=add(L,cross(r,mul(d,f)));F+=f;A+=f*Math.sin((q.d.gim||0)*Math.PI/180)*Math.abs(r[1])}
    const t=Math.hypot(L[0],L[2]),x={k,f:A>0?t/A:t>1?Infinity:0,miss:F?t/F:0,F};if(!worst||x.f>worst.f)worst=x}
  return worst}
// what helps a joint past its rating (Q347): said where the builder shows the joint, and in the Rollout
function jointFix(w,own){if(!w||!w.p)return'';const dec=[w.p.d,w.p.parent.d].find(d=>d.kind==='dec'&&!d.istage&&!d.sc);
  return[dec?'an interstage decoupler instead (twice the bending rating, and its shell carries the load around the engine it encloses)':'',`reinforce that joint (right-click the part: joint)`,own?'less thrust low down (it flies through thick air too fast)':''].filter(Boolean).join(', or ').replace(/^./,c=>c.toUpperCase())+'.'}
// what helps a stage that can't hold its course in the air (Q342): said the same in the builder and the Rollout
function airWhy(a){const k=x=>(x/1000).toFixed(x<9500?1:0);return a.why==='store'?`holding 5° off the airflow takes ${k(a.tau)} kN·m, more than its gimbal${a.fin>0?' and fins':''} can carry for long: its reaction wheels fill before the air thins`:`holding 5° off the airflow takes ${k(a.tau)} kN·m and it has ${k(a.auth)}`}
function airFix(a){return a.why==='store'?`Separate pointing prograde and keep it there, or add a reaction wheel, steerable or bigger fins, or a bigger first stage.`:`Separate pointing prograde, or add steering: a reaction wheel, steerable or bigger fins, or a bigger first stage.`}
function launchWarnings(stack,aims){const aim=aims?null:aimOf(stack);if(!aims)aims=aimGoals(aim);   // (Q549) given goals (tests), no job checks
  const out=[],{vac,air,goal,hand,best}=orbitNeed(stack,aims),
    src=best?`your best flight to orbit took ${Math.round(best).toLocaleString('en-US')} m/s`:'a good ascent takes about 4,500 m/s; nobody has reached orbit yet',f=x=>`${Math.round(x).toLocaleString('en-US')} m/s`;
  if(goal){if(vac<goal.need)out.push(['warn',`Short of orbit for ${goal.name}: ${f(vac)} of Δv against ${f(goal.need)} needed (${src})`]);
    else if(air<hand)out.push(['warn',`Tight for ${goal.name}: ${f(vac)} of Δv in vacuum, ${f(air)} in the air, against ${f(goal.need)} flown well and ${f(hand)} by hand (${src})`]);
    else out.push(['ok',`Δv for ${goal.name}: ${f(air)} against ${f(goal.need)} flown well, ${f(hand)} by hand (${src})`])}
  if(aim)out.push(...aimWarnings(aim));   // what is ticked and not carried, or needs another orbit (Q549)
  const s=newShip(stack),who=s.parts.some(p=>p.d.crew)?'the crew':s.parts.some(p=>p.d.kind==='bio')?'the passenger':null;
  if(who&&!s.parts.some(p=>p.d.kind==='chute'))out.push(['warn',`No parachute: ${who} can't come home`]);
  const pk=isV2(stack)&&stack.park?stack.park.length:0;   // parts parked in the air in the builder (Q246) don't fly
  if(pk)out.push(['warn',`${pk} parked group${pk>1?'s':''} not attached to the rocket: ${pk>1?'they stay':'it stays'} behind`]);
  for(const a of airSep(stack))if(!a.holds)out.push(['warn',`Stage ${a.k} can go end over end when it lights in the air (about ${(a.h/1000).toFixed(0)} km and ${(a.q/1000).toFixed(0)} kPa): ${airWhy(a)}${a.fair?', the fairing up front':''}. ${airFix(a)}`]);   // Q342
  {const T=trimOf(s);if(T&&T.f>0.6)out.push(['warn',`Stage ${T.k} can't hold its course at full thrust: the thrust misses the centre of mass by ${(T.miss*100).toFixed(0)} cm (balance it, or add a counterweight)`])}   // trim (Q337)
  // a payload fairing (Q337): what stands above its ring but isn't inside its outline meets the air
  for(const f of s.parts.filter(p=>p.profF)){const o=s.parts.filter(q=>q!==f&&!q.inFair&&q.y0>=f.y0+f.h-1e-6&&Math.hypot(q.pos[0]-f.pos[0],q.pos[2]-f.pos[2])<f.d.r+.5);
    if(o.length)out.push(['warn',`${o[0].d.name}${o.length>1?` and ${o.length-1} more part${o.length>2?'s':''}`:''} stick${o.length>1?'':'s'} out of the fairing: a longer shell, or a 2.5 m fairing (the part's options)`])}
  // left deployed in the Assembly (Q328): it rolls out that way
  const wg=s.parts.filter(p=>p.on&&unfolds(p.d)&&p.dep);if(wg.length){const nm=[...new Set(wg.map(p=>p.d.wing?'solar wing':'boom antenna'))].join(' and ');out.push(['warn',`${nm[0].toUpperCase()+nm.slice(1)}${wg.length>1?'s':''} deployed at launch: thick air tears ${wg.length>1?'them':'it'} off past ${(Math.min(...wg.map(p=>p.d.qMax))/1000).toFixed(1)} kPa (retract in the Assembly; P deploys in flight)`])}
  if(s.parts.some(p=>p.on&&p.d.kind==='leg'&&p.dep))out.push(['warn','Landing legs down at launch (retract in the Assembly, or Y in flight)']);
  if(s.parts.some(p=>p.on&&p.d.kind==='bay'&&p.open))out.push(['warn','Cargo bay open at launch (close it in the Assembly, or B in flight)']);
  return out}
// ---- the player's designs (vehicle session, Caio 2026-10-11): PROG.designs = {saved: [{name, stack, day}], launched:
// [{stack, day, n, name}]}. Every launch files its design in `launched` (newest first, one entry per distinct design, its
// launch count n, at most DESIGN_LAUNCHED); `saved` holds the ones the player named. Per program, in its save. Parked
// parts (Q246) are not part of a design that flies, so they're kept in a saved design but not in a launched one.
const DESIGN_LAUNCHED=24;
const designLib=()=>{const L=PROG.designs||(PROG.designs={});L.saved=L.saved||[];L.launched=L.launched||[];return L};
const designKey=st=>{const d=JSON.parse(JSON.stringify(toV2(st)));if(d){delete d.park;delete d.aim}const strip=n=>{if(!n)return;delete n.id;(n.c||[]).forEach(strip)};strip(d&&d.root);return JSON.stringify(d)};
function designLabel(st,s){const k=designKey(st);for(const n in PRESETS)if(designKey(PRESETS[n])===k)return n;
  s=s||newShip(st);const top=s.parts.filter(p=>['pod','core','bio','sci'].includes(p.d.kind)).sort((a,b)=>b.y0-a.y0)[0]||s.parts[0];
  return `${top?top.d.name:'Design'} · ${s.parts.length} parts · ${(s.mass/1000).toFixed(1)} t`}
function designLaunched(st,s){if(!st||Array.isArray(st)&&!st.length)return;const L=designLib(),k=designKey(st),i=L.launched.findIndex(e=>designKey(e.stack)===k),
  st2=JSON.parse(JSON.stringify(st));if(isV2(st2))delete st2.park;
  const e=i>=0?L.launched.splice(i,1)[0]:{stack:st2,n:0,name:designLabel(st2,s)};e.n++;e.day=PROG.day;e.stack=st2;L.launched.unshift(e);L.launched.length=Math.min(L.launched.length,DESIGN_LAUNCHED)}
function designSave(name,st){const L=designLib(),nm=String(name||'').trim().slice(0,40)||designLabel(st),i=L.saved.findIndex(e=>e.name===nm),e={name:nm,stack:JSON.parse(JSON.stringify(st)),day:PROG.day};
  if(i>=0)L.saved[i]=e;else L.saved.unshift(e);return e}   // the same name replaces the old one
// a satellite's lifetime for the builder (vehicle session, Q141; MIDGAME § Satellites: lifetime is a design choice, made
// once): the design's top stage (what's left after every decoupler) as if registered in a circular orbit alt km up, what
// holding that orbit costs a day (space's holdRate: tides + drag), how long the Δv left after getting there pays for it
// (the same need as launchWarnings), and when the air brings it down once it can't hold (space's decayLife). Cached per
// design and altitude: the tide's rate is a 20-day integration.
// (Q524, v1.398) Two things the flight does that the forecast didn't: (1) the satellite keeps only its own stage's Δv; what
// a lower stage still holds when it is dropped never reaches it, so the spare is at most the top stage's Δv. (2) The tide's
// rate is slotRate's 20-day sample, which swings with where the moons are when it starts (at the stationary height 0.02 to
// 0.42 m/s a day over 48 starts, mean 0.22; the one at epoch 0 and longitude 0 read under 0.1): the builder takes the mean of
// SLOT_N starts spread over longitude and a Selene month, what a satellite meets on average (each one flown gets its own).
// Where the first start finds no rate and under half the tilt that counts (110 to 1,000 km: none, 0.3 to 0.78 of
// TILT_MIN at every start), the tide doesn't matter and the other seven aren't run (a low orbit's sample is the dear one).
const SAT_LIFE=new Map(),SLOT_ALT=new Map(),SLOT_N=8;
function slotMean(r){const vc=Math.sqrt(TELLUS.mu/r),M=2*Math.PI*Math.sqrt(SELENE.orb.a**3/TELLUS.mu);let k=0,w=0,n=0;
  for(let i=0;i<SLOT_N;i++){const lon=i*2.39996,q={r:[r*Math.cos(lon),0,r*Math.sin(lon)],v:[vc*Math.sin(lon),0,-vc*Math.cos(lon)],epoch:(i*.618034%1)*M};k+=slotRate(q);w+=q.skTilt;n++;
    if(!i&&!(k>0)&&w<.5*TILT_MIN)break}
  return{skRate:k/n,skTilt:w/n}}
function satLife(stack,alt){const key=JSON.stringify(stack)+'@'+alt+'@'+(PROG.log&&PROG.log.orbit?PROG.log.orbit.v:0);if(SAT_LIFE.has(key))return SAT_LIFE.get(key);
  const s=newShip(stack),root=s.parts.find(p=>!p.parent)||s.parts[0],up=s.parts.filter(p=>p.seg===root.seg),r=TELLUS.R+alt*1000;
  const q={r:[r,0,0],v:[0,0,-Math.sqrt(TELLUS.mu/r)],epoch:0,mass:up.reduce((a,p)=>a+partMass(p),0)*1000,shape:shapeOf(up,false)};
  const st=stageStats(stack).stages,vac=st.reduce((a,x)=>a+x.dvV,0),L=PROG.log&&PROG.log.orbit,need=(L?L.v:DV_ORBIT_EST)+dvToAlt(TELLUS,alt);
  let sl=SLOT_ALT.get(alt);if(!sl)SLOT_ALT.set(alt,sl=slotMean(r));Object.assign(q,sl);   // the tide's rate depends only on the orbit: once per altitude
  const rate=holdRate(q),top=st.length?st[st.length-1].dvV:0,spare=up.some(p=>p.d.kind==='engine')?Math.max(0,Math.min(top,vac-need)):0,days=rate>0?spare/rate:Infinity;
  const o={alt,rate,spare,days,fall:days<20*YEAR_D?decayLife(q):Infinity};   // the fall only matters if holding ends within 20 years (decayLife is the slow part)
  if(up.some(p=>p.d.kind==='ant')&&rate>0&&statSlot(q))o.tv=tvLife(spare,rate,0);   // TV over the capital: the tilt trims spend propellant too (space, Q520)
  if(SAT_LIFE.size>64)SAT_LIFE.clear();SAT_LIFE.set(key,o);return o}
// ---- the vessel: one rigid body. State is (body, r, v) relative to the body it orbits (patched conics).
let S=null,simT=0;
const debris=[];
function newShip(stack,site=curSite()){
  const A=assemble(stack);
  const s={stack:JSON.parse(JSON.stringify(stack)),parts:A.parts,segs:A.segs,events:A.events,root:A.root,groups:A.groups,ag:A.ag,evIdx:0,body:TELLUS,alive:true,landed:true,
    av:avNow(),throttle:0,sas:true,sasMode:'stab',hold:null,w:[0,0,0],chute:false,chuteA:0,thrust:0,qdyn:0,mach:0,aoa:0,gload:0,maxLoad:0,r:[0,0,0],v:[0,0,0],q:[0,0,0,1],att:[]};
  geom(s);rebuildShape(s);s.rec=recNew();
  s.site=site;const f=siteFrame(site.u);                  // on the levelled pad of the chosen launch site
  s.pf=mul(site.u,TELLUS.R+site.h-s.yBot);
  s.qLocal=qFromBasis(f.e,f.up,f.s);                     // nose up, belly (+X) east, +Z south
  syncLanded(s);
  return s}
function geom(s){let m=0,c=[0,0,0],yb=Infinity,yt=-Infinity;s.torque=0;s.hmax=0;
  for(const p of s.parts){if(!p.on)continue;const pm=partMass(p);m+=pm;c=madd(c,partC(p),pm);if(p.pose){const B=partBox(p);yb=Math.min(yb,B.lo);yt=Math.max(yt,B.hi)}else{yb=Math.min(yb,p.y0);yt=Math.max(yt,p.y0+p.h)}if(p.d.torque){const k=engK(p);s.torque+=p.d.torque*k;s.hmax+=(p.d.hmax??p.d.torque*WHEEL_S)*k}}
  if(s.wH&&len(s.wH)>s.hmax)s.wH=s.hmax>0?mul(s.wH,s.hmax/len(s.wH)):[0,0,0];   // wheels lost with their parts
  s.mOwn=m*1000;s.cmOwn=mul(c,1/m);
  for(const a of s.att||[]){const pm=a.e.mass/1000;m+=pm;c=madd(c,a.p,pm)}   // docked bodies: their own mass at their own centre of mass
  c=mul(c,1/m);let Ix=0,Iy=0,Iz=0;
  for(const a of s.att||[]){const pm=a.e.mass,d=sub(a.p,c),Ir=rotI(a.q,satOwnMP(a.e).I);Ix+=pm*(d[1]*d[1]+d[2]*d[2])+Ir[0];Iy+=pm*(d[0]*d[0]+d[2]*d[2])+Ir[1];Iz+=pm*(d[0]*d[0]+d[1]*d[1])+Ir[2]}
  for(const p of s.parts){if(!p.on)continue;const pm=partMass(p)*1000,d=sub(partC(p),c),pr=p.d.r,ip=pm*(p.h*p.h/12+pr*pr/4),ir=pm*pr*pr/2,
      J=p.pose?rotI(p.pose.q,[ip,ir,ip]):[ip,ir,ip];   // a mounted part's own cylinder turned with it (Q618)
    Ix+=pm*(d[1]*d[1]+d[2]*d[2])+J[0];Iy+=pm*(d[0]*d[0]+d[2]*d[2])+J[1];Iz+=pm*(d[0]*d[0]+d[1]*d[1])+J[2]}
  s.mass=m*1000;s.cm=c;s.com=c[1];s.yBot=yb-c[1];s.yTop=yt-c[1];s.len=yt-yb;s.I=[Ix,Iy,Iz]}
// Shape-derived data, rebuilt whenever parts come off: one merged outer profile per stack line (core and each side
// stack, so joints between equal radii are not surfaces), fins, the parachute, and a children-first joint order.
// the stack lines' outer profiles for a set of parts (also a spent stage's hull at sea, Q300)
function shapeLines(ps){const lines=new Map(),out=[];
  for(const p of ps){if(p.d.noAero||p.pose||shielded(p))continue;const k=p.pos[0].toFixed(3)+','+p.pos[2].toFixed(3);if(!lines.has(k))lines.set(k,[]);lines.get(k).push(p)}
  for(const lp of lines.values()){lp.sort((a,b)=>a.y0-b.y0);const pts=[];for(const p of lp)for(const[r,y]of profOf(p))pts.push([r,p.y0+y,p]);
    // an interstage shell fills out everything it encloses to its own radius, and owns that surface
    for(const q of lp)if(q.shell){const y0=q.y0+q.h-1e-6,y1=y0+q.shell+2e-6;for(const pt of pts)if(pt[1]>=y0&&pt[1]<=y1&&pt[0]<q.d.r){pt[0]=q.d.r;pt[2]=q}}
    const all=[[0,pts[0][1],pts[0][2]],...pts,[0,pts[pts.length-1][1],pts[pts.length-1][2]]],E=[];
    for(let i=0;i<all.length-1;i++){const[r0,y0,p0]=all[i],[r1,y1,p1]=all[i+1],dr=r1-r0,dy=y1-y0,L=Math.hypot(dr,dy);if(L<1e-6)continue;
      E.push({p:p0===p1?p0:(r0>=r1?p0:p1),r0,y0,r1,y1,L,nr:dy/L,ny:-dr/L,rm:(r0+r1)/2,ym:(y0+y1)/2,slope:Math.abs(dr)/(Math.abs(dy)+1e-9),exp:1,bexp:0})}
    // a surface recessed below the radius on both sides (an engine bell inside an interstage gap) is a cavity:
    // the flow bridges it, so it gets no slender-body lift and only a fraction of the impact pressure
    for(let i=0;i<E.length;i++){let a=0,b=0;for(let j=0;j<i;j++)a=Math.max(a,E[j].r0,E[j].r1);for(let j=i+1;j<E.length;j++)b=Math.max(b,E[j].r0,E[j].r1);
      E[i].cav=Math.max(E[i].r0,E[i].r1)<Math.min(a,b)-1e-3}
    const rad=Math.max(...E.map(e=>Math.max(e.r0,e.r1))),len_=lp[lp.length-1].y0+lp[lp.length-1].h-lp[0].y0;
    out.push({E,ox:lp[0].pos[0],oz:lp[0].pos[2],yLo:lp[0].y0,yHi:lp[lp.length-1].y0+lp[lp.length-1].h,radius:rad,slender:clamp((len_/(2*rad)-1.5)/1.5,0,1),core:lp[0].pos[0]===0&&lp[0].pos[2]===0})}
  return out}
function rebuildShape(s){
  const ps=s.parts.filter(p=>p.on);s.lines=shapeLines(ps);
  const cl=s.lines.find(l=>l.core)||s.lines[0];s.radius=cl?cl.radius:R0;
  s.grp=flowGroups(s,onArr(s));
  for(const p of ps){p.area=0}for(const ln of s.lines)for(const e of ln.E)e.p.area+=6.2832*e.rm*e.L;
  for(const p of ps){if(p.d.kind==='fins')p.area+=8*p.d.span*p.d.chord;else if(p.d.kind==='rfin')p.area+=2*p.d.span*p.d.chord;if(!p.area)p.area=2}
  s.fins=ps.filter(p=>p.d.kind==='fins'||p.d.kind==='rfin');s.chutePart=ps.find(p=>p.d.kind==='chute')||null;
  const order=[],dist=p=>{let k=0;for(let q=p;q.parent;q=q.parent)k++;return k};
  for(const p of ps)if(p!==s.root&&p.parent&&p.parent.on)order.push(p);
  order.sort((a,b)=>dist(b)-dist(a));s.order=order}
function activeEngines(s){return s.parts.filter(p=>p.on&&p.d.kind==='engine'&&s.segs[p.seg].ignited&&groupFuel(s,s.grp[p.i])>1e-9)}
function syncLanded(s){if(s.float)seaPose(s);s.r=fromPF(s.body,s.pf,simT);s.q=qmul(qBody(s.body,simT),s.qLocal);s.v=surfVel(s.body,s.r);s.w=[0,0,0]}
function localFrame(r){const up=norm(r);let n=sub([0,1,0],mul(up,up[1]));if(len(n)<1e-9)n=[1,0,0];n=norm(n);return{up,n,e:cross(n,up)}}
// speeds against the surface low in the air, or near an airless body's ground (it turns: Selene's equator moves at 6 m/s)
// (flow, Q435; PLAYTEST #110) not a switch at one height but a blend through a band (40–60 % of the air, 40–60 km on Tellus;
// 2–4 % of an airless body's radius), so prograde slides there and a SAS holding it turns with it. s.navRef 'srf' / 'orb'
// holds one frame (the navball's label, a click; on the tape with the controls). w: 0 the surface's … 1 the orbit's.
const navBand=b=>b.atm?[0.4*b.atm,0.6*b.atm]:[0.02*b.R,0.04*b.R];
function speedRef(s){const b=s.body,h=len(s.r)-b.R,[h0,h1]=navBand(b),x=clamp((h-h0)/(h1-h0),0,1),
  w=s.navRef==='srf'?0:s.navRef==='orb'?1:x*x*(3-2*x);
  return{srf:w<0.5,w,v:w>=1?s.v:sub(s.v,mul(surfVel(b,s.r),1-w))}}
const TGT_M=['tgt','antitgt','rpro','rretro','dock'];
// ---- avionics generations (control session). SAS grows with the computing eras (COMP_ERAS): a gyro autopilot that only
// holds an attitude, then an analog autopilot that can also follow the velocity vector (mainframes), then a guidance
// computer with every mode and the full-speed loop (onboard computers). k: rate-loop gain (1/s), w: fastest commanded turn
// (rad/s), db: attitude deadband (rad). A vessel keeps the avionics it launched with (s.av); with no program running
// (sandbox, physics tests), with the tester's all-tools cheat, and on ground-guided procedures it has the best.
// the gyro autopilot holds retrograde too (Q216, Caio 2026-10-10): early capsules held their retrofire attitude, and without
// it an orbital passenger cooks coming home (PLAYTEST #38)
const AV=[{name:'Gyro autopilot',modes:['stab','retro'],k:2,w:0.3,db:0.0087,era:0},
  {name:'Analog autopilot',modes:['stab','pro','retro','normal','anti','radout','radin'],k:3,w:0.45,db:0.0035,era:1},
  {name:'Guidance computer',modes:null,k:4,w:0.6,db:0,era:2}];
const avNow=()=>khOn()&&!TEST.tools?Math.min(AV.length-1,compEra()):AV.length-1;   // the tester's "all tools" includes the best avionics
const avOf=s=>AV[s.proc?AV.length-1:Math.min(s.av??AV.length-1,avCap(s))];   // avCap (sim/power.js): no computer on board, no guidance computer
const sasModeOK=(s,m)=>{const M=avOf(s).modes;if(!M||M.includes(m))return true;const P=s.proc?null:pilotOf(s);return!!P&&P.modes.includes(m)};   // (Q625) the computer's modes, and the best pilot aboard's
// (Q625) the loop that flies the SAS's mode: the computer's when it has the mode, else the pilot's (sim/crew.js pilotLoop)
function sasLoop(s){const A=avOf(s),m=s.sasMode;if(!A.modes||A.modes.includes(m)||s.proc)return A;const P=pilotOf(s);return P&&P.modes.includes(m)?pilotLoop(P):A}
const avNext=m=>AV.find(a=>!a.modes||a.modes.includes(m));   // the first generation that has mode m
function sasTarget(s){
  if(s.sasMode==='stab'||!sasModeOK(s,s.sasMode))return s.hold;
  if(s.sasMode==='node'){const I=nodeInfo(s);return I&&len(I.rem)>1e-3?norm(I.rem):s.hold}
  if(TGT_M.includes(s.sasMode)){const T=tgtOf(s);if(!T)return s.hold;   // toward / away from the target; along / against our velocity relative to it
    if(s.sasMode==='dock'){const P=dockPair(s,T.q,tgtBody(s,T));return P&&P.a.body===0?{q:qnorm(qmul(qFromTo(P.Aa,mul(P.Ab,-1)),s.q))}:s.hold}   // an attitude: our port's axis onto the target port's (roll too, for a side port)
    if(s.sasMode==='tgt'||s.sasMode==='antitgt'){const u=norm(T.dr);return s.sasMode==='tgt'?u:mul(u,-1)}
    if(len(T.dv)<0.05)return s.hold;const u=norm(T.dv);return s.sasMode==='rpro'?u:mul(u,-1)}
  const V=velFrame(s);if(!V)return s.hold;
  if(!V.nrm)return s.sasMode==='pro'?V.pro:s.sasMode==='retro'?mul(V.pro,-1):s.hold;
  return{pro:V.pro,retro:mul(V.pro,-1),normal:V.nrm,anti:mul(V.nrm,-1),radout:V.rad,radin:mul(V.rad,-1)}[s.sasMode]}
// the directions the SAS's velocity modes hold (and the navball marks, Q436): prograde in speedRef's frame, normal and radial
// from the orbit. null when barely moving; nrm and rad null when the orbit has no plane (straight up or down)
function velFrame(s){const vr=speedRef(s).v;if(len(vr)<0.5)return null;
  const pro=norm(vr),h=cross(s.r,s.v);if(len(h)<1e-6)return{pro,nrm:null,rad:null};
  const nrm=norm(h);return{pro,nrm,rad:norm(cross(s.v,nrm))}}
// near the ground, retrograde hands over to stability (flow, Q544; PLAYTEST #150, Caio: "it's very easy for it to
// accidentally flip"). Retrograde is undefined as the speed goes to zero: in the last metres of a powered landing the
// velocity is a few tenths of a m/s in any direction, retrograde swings with it (pointing down once the craft rises), and the
// SAS chases it over. So under SAS_HAND_V (speedRef's frame: the surface's) within SAS_HAND_H of the ground, a craft on
// retrograde switches to Stability: upright (the local vertical) if it leans more than SAS_HAND_TILT, else the attitude it
// has. Upright, not the attitude it has: a lander touches down on its legs, and a lean held with the engine on is a sideways
// push. Once per approach: it doesn't switch back, and Retrograde picked again there is the pilot's call (s.sasHand, cleared
// past twice the speed or the height). Not under a procedure: those set their own modes.
let SAS_HAND_V=3,SAS_HAND_H=50,SAS_HAND_TILT=3;
function sasNearGround(s){
  if(s.landed||s.proc||!s.sas&&!s.sasHand||!s.sasHand&&s.sasMode!=='retro')return;
  const v=len(speedRef(s).v);if(v>2*SAS_HAND_V){s.sasHand=false;return}
  if(!s.sasHand&&v>=SAS_HAND_V)return;
  const gap=groundGap(s);if(s.sasHand){if(gap>2*SAS_HAND_H)s.sasHand=false;return}
  if(gap>=SAS_HAND_H)return;
  const up=norm(s.r),Y=qrot(s.q,[0,1,0]);
  s.sasMode='stab';s.hold=dot(Y,up)<Math.cos(SAS_HAND_TILT*Math.PI/180)?up:Y;s.sasHand=true;
  if(s===S){HOOK.msg('Near the ground: retrograde → stability');HOOK.sas()}}
let SAS_LAG=1,SAS_TI=1;   // see ctrlAccel
// control authority (N·m) about pitch/yaw: the wheels plus every burning engine's full gimbal at its lever to the CoM
function ctrlAuthority(s,engs,thr){let tau=s.torque;for(const p of engs)if(gimOK(p))tau+=p.d.thrust*1000*engK(p)*thr*Math.sin(p.d.gim*Math.PI/180)*len(sub(thrustPt(p),s.cm));return tau}
// ... and about roll: a gimbal only rolls the vessel from off its axis (side boosters, clusters), so one central engine adds nothing
function ctrlAuthRoll(s,engs,thr){let tau=s.torque;for(const p of engs){if(!gimOK(p))continue;const r=sub(thrustPt(p),s.cm);tau+=p.d.thrust*1000*engK(p)*thr*Math.sin(p.d.gim*Math.PI/180)*Math.hypot(r[0],r[2])}return tau}
// what RCS's deadband reads (rcsHold, sim/space.js; Q632), in the body frame: the angle off, the axis to turn about, and
// the turn relative to the target's own (a prograde hold turns once an orbit, a pitch program faster; the target's step
// to step change, none for a new target or none at all)
function rcsErrSet(s,tgr,ang,ax,wS){const P=s.rcsTg,dt=P?simT-P.t:0;let wt=[0,0,0];
  if(tgr&&P&&P.v&&dt>0&&dt<1&&!!tgr.q===!!P.v.q){let d;if(tgr.q){const e=qmul(tgr.q,qconj(P.v.q)),sg=e[3]<0?-2:2;d=[e[0]*sg,e[1]*sg,e[2]*sg]}else d=cross(P.v,tgr);
    if(len(d)<0.05)wt=mul(d,1/dt)}
  s.rcsTg={t:simT,v:tgr};const qi=qconj(s.q);s.rcsErr=[ang,qrot(qi,ax),qrot(qi,sub(wS,wt))]}
// Control: reaction wheels in the pod plus engine gimbal (plus RCS when asked). Returns the commanded angular acceleration
// (world frame); physStep gives the wheels' share as a torque and turns the nozzles for the rest (gimSteer).
function ctrlAccel(s,rcs){const I=inpOf(s);   // controls reach only the vessel you fly
  const X=qrot(s.q,[1,0,0]),Y=qrot(s.q,[0,1,0]),Z=qrot(s.q,[0,0,1]);
  const E=activeEngines(s),rt=rcs?rcsTauCap(s):0,fa=s.finAuth&&s.finT===simT?s.finAuth:null,fP=fa?Math.min(fa[0],fa[2]):0,fR=fa?fa[1]:0;
  const aP=(ctrlAuthority(s,E,s.throttle)+rt+fP)/Math.max(s.I[0],s.I[2]),aR=Math.min(2,(ctrlAuthRoll(s,E,s.throttle)+rt+fR)/s.I[1]);
  // a spun stage (spin motors firing, or fired and still turning ≥ SPIN_MIN/2 about its axis): SAS leaves the roll alone, so it damps the
  // wobble instead of eating the spin. A roll key under SAS hands the roll back (SAS then spins it down)
  if(s.spun&&(Math.abs(dot(s.w,Y))<SPIN_MIN/2&&!s.parts.some(p=>p.on&&p.spinT>0)||s.sas&&I.roll))s.spun=false;
  const wS=s.spun?sub(s.w,mul(Y,dot(s.w,Y))):s.w;
  if(I.pitch||I.yaw||I.roll){s.hold=null;s.sasE=s.sasI=null;if(rcs)s.rcsErr=null;   // a key held: RCS answers it at once (no deadband, Q632)
    if(s.sas){ // fly-by-wire: keys command a rotation rate, SAS spends the torque to get there
      const wb=[dot(s.w,X),dot(s.w,Y),dot(s.w,Z)],wd=[I.yaw*.3,s.spun?wb[1]:-I.roll*.8,-I.pitch*.3],K=avOf(s).k;
      return add(add(mul(X,clamp((wd[0]-wb[0])*K,-aP,aP)),mul(Y,clamp((wd[1]-wb[1])*K,-aR,aR))),mul(Z,clamp((wd[2]-wb[2])*K,-aP,aP)))}
    return add(add(mul(X,I.yaw*aP),mul(Y,-I.roll*aR)),mul(Z,-I.pitch*aP))}
  if(!s.sas){s.sasE=s.sasI=null;if(rcs)s.rcsErr=null;return[0,0,0]}
  if(!s.hold&&len(wS)<0.02)s.hold=Y;
  const tgr=sasTarget(s);let ax,ang,aE=aP;
  if(tgr&&tgr.q){const e=qmul(tgr.q,qconj(s.q)),sg=e[3]<0?-1:1,v=[e[0]*sg,e[1]*sg,e[2]*sg],sv=len(v);   // a whole attitude, roll included (a side port)
    ang=2*Math.atan2(sv,Math.abs(e[3]));ax=sv>1e-12?mul(v,1/sv):[0,0,0];aE=Math.min(aP,aR)}
  else{const tg=tgr||Y,e=cross(Y,tg),sn=len(e);ang=Math.atan2(sn,dot(Y,tg));ax=sn>1e-9?mul(e,1/sn):(dot(Y,tg)<0?X:[0,0,0])}
  // the rate to turn at: braking-limited far off (√(α·θ)), and while engines burn, linear near the target with a time
  // constant Tc = SAS_LAG × their slowest nozzle's full swing. The bare square root has unbounded gain at zero error, and a
  // nozzle that takes 0.5 s to swing turns that into a limit cycle (NOTES). Wheels and RCS act at once: no linear zone.
  // A rate loop alone can't hold against a steady torque (thrust off the CoM, a stable rocket's aero moment): it leaves a
  // standing error, and asks for no more than its gain × the rate error, which can be less than the wheels already give. So
  // while the zone is on the rate loop also integrates (time constant SAS_TI), clamped to the authority, reset when it's off.
  let lag=0;if(s.throttle>0)for(const p of E)lag=Math.max(lag,p.d.gim/p.d.gimR);
  if(fP>0.25*s.torque)for(const p of s.fins)if(p.d.ctl)lag=Math.max(lag,p.d.ctl/p.d.ctlR);   // steerable fins, once they carry real weight
  const A=sasLoop(s),Tc=SAS_LAG*lag;let wd=mul(ax,ang<A.db?0:Math.min(A.w,Math.sqrt(aE*ang),Tc>0?ang/Tc:Infinity));   // inside the deadband: just stop turning
  let al=mul(sub(wd,wS),A.k);if(rcs)rcsErrSet(s,tgr,ang,ax,wS);
  if(Tc>0){if(s.sasI)al=add(al,s.sasI);s.sasE=len(al)<aP?mul(sub(wd,wS),A.k/SAS_TI):null;s.sasA=aP}else{s.sasE=null;s.sasI=null}   // frozen while saturated
  // the air's push away from the airflow, cancelled as it comes (vehicle, Q382): while engines burn nose-first, the part of the
  // last step's aero moment that turns the nose away from the airflow (an unstable airframe's), the steering fins' own share
  // left out, fed forward, as the builder's control check assumes. A rate loop alone answers only once the craft is turning, and
  // a light unstable stage just separated in thick air goes over before it does. (Tried and dropped: only for a few seconds
  // after a separation, since the integral can't take over a torque already cancelled; only for fast divergences.) The
  // restoring part (a stable rocket's, a falling stage weathervaning) and the damping are left to the air, as before
  if(s.tauA&&s.simTA===simT){const ff=qrot(s.q,[-s.tauA[0]/s.I[0],-s.tauA[1]/s.I[1],-s.tauA[2]/s.I[2]]);   // the integral's share along it is the same torque: drop it, don't count it twice
    if(s.sasI){const u=norm(ff),k=dot(s.sasI,u);if(k*dot(ff,u)>0){al=madd(al,u,-k);s.sasI=madd(s.sasI,u,-k)}}al=add(al,ff)}
  return add(add(mul(X,clamp(dot(al,X),-aP,aP)),mul(Y,s.spun?0:clamp(dot(al,Y),-aR,aR))),mul(Z,clamp(dot(al,Z),-aP,aP)))}   // spun: the integral turns with the cone, keep its roll out too
// Euler's equations (control session, spin): in the body frame I·dω/dt = τ − ω×(I·ω). The gyroscopic term is what makes a
// spinning stage hold its axis and wobble (nutation) instead of turning to every torque. The wheels' stored momentum is left
// out of it on purpose: their storage is a gameplay budget (a pod's 100 kN·m·s is ~20 ISS gyroscopes), and as a real
// gyroscope it pinned capsules against their chutes (NOTES § "Spin stabilisation").
// al: the applied angular acceleration τ/I (inertial frame). A fast spin is cut into substeps of ≤ ROT_STEP rad (RK4), and
// the attitude is turned exactly by each substep's ω.
const ROT_STEP=0.05,SPIN_MIN=1;   // SPIN_MIN: rad/s about the axis that counts as spun (~10 rpm)
function integrateRot(s,al,dt){const I=s.I,a=qrot(qconj(s.q),al);let w=qrot(qconj(s.q),s.w),q=s.q;
  const f=w=>{const g=cross(w,[I[0]*w[0],I[1]*w[1],I[2]*w[2]]);return[a[0]-g[0]/I[0],a[1]-g[1]/I[1],a[2]-g[2]/I[2]]};
  const n=Math.min(64,Math.max(1,Math.ceil(len(w)*dt/ROT_STEP))),h=dt/n;
  for(let i=0;i<n;i++){const k1=f(w),k2=f(madd(w,k1,h/2)),k3=f(madd(w,k2,h/2)),k4=f(madd(w,k3,h));
    w=[w[0]+h/6*(k1[0]+2*k2[0]+2*k3[0]+k4[0]),w[1]+h/6*(k1[1]+2*k2[1]+2*k3[1]+k4[1]),w[2]+h/6*(k1[2]+2*k2[2]+2*k3[2]+k4[2])];
    const wi=qrot(q,w),wl=len(wi);if(wl>1e-12)q=qnorm(qmul(qaxis(mul(wi,1/wl),wl*h),q))}
  s.q=q;s.w=qrot(q,w)}
// ---- reaction wheels (control session). They store what they give: the vessel gets torque τ, the wheels' momentum H
// (body frame, N·m·s) changes by −τ·dt. Past hmax they can't push that way any more; they unload whenever something else
// (a burning gimbal, steerable fins in the air, RCS) can hold the vessel while they spin down (physStep).
// The wheels' controller also won't drive the vessel past WHEEL_W (rad/s about pitch, roll, yaw): beyond it, a torque that
// would turn it faster that way is refused, as if the wheels were full. A light stage would otherwise reach tens of rad/s on
// a held key and tear itself apart before 100 kN·m·s filled up (PLAYTEST #18); big stacks still run out of storage first.
let WHEEL_S=10,WHEEL_DUMP=4,WHEEL_W=[1,3,1];   // storage in seconds of full torque for parts without hmax; unloading time constant (s)
function wheelGive(s,tau,dt){if(!(s.torque>0))return[0,0,0];const H=s.wH||[0,0,0],tl=len(tau);let t=tl>s.torque?mul(tau,s.torque/tl):tau;
  const wb=qrot(qconj(s.q),s.w);t=t.map((x,i)=>x*wb[i]>0?Math.sign(x)*Math.min(Math.abs(x),Math.max(0,WHEEL_W[i]-Math.abs(wb[i]))*s.I[i]/dt):x);   // up to the limit, not past it
  let Hn=madd(H,t,-dt);const hn=len(Hn);if(hn>s.hmax){Hn=mul(Hn,s.hmax/hn);t=mul(sub(H,Hn),1/dt)}   // only what stays within storage
  s.wH=Hn;return t}
// attitude only (used while on rails): the wheels give what they can
function attStep(s,dt){const a=qrot(qconj(s.q),ctrlAccel(s)),t=wheelGive(s,[a[0]*s.I[0],a[1]*s.I[1],a[2]*s.I[2]],dt);
  integrateRot(s,qrot(s.q,[t[0]/s.I[0],t[1]/s.I[1],t[2]/s.I[2]]),dt)}

// ---- aerodynamics: one pass over each stack line's merged surface, per part. Body frame throughout.
// Newtonian impact pressure on every upstream-facing surface element (8 samples around each ring) with the stagnation
// coefficient rising through Mach 1; slender-body normal force where the cross-section changes; flat-plate fins;
// base suction on exposed rear faces (mostly filled by a burning engine); skin friction. Forces land on the part that
// owns the surface, at the point they act, so the same numbers give both the centre of pressure and the joint loads.
// Interference between lines (v1.23): Newtonian shadowing. An upstream-facing sample on one line gets no impact pressure
// (and no stagnation heat) if the ray from it back up the flow hits another line's body first. Lines are taken as
// cylinders of their widest radius over their own height. At small angles of attack the ray climbs steeply (1/tan α per
// metre across), so side-by-side boosters barely shade each other in an ascent; at high α the leeward lines go dark.
// Slender-body lift and skin friction are not shadowed.
let AERO_SHADOW=true;   // off only for A/B measurements
function shadowed(s,ln,px,py,pz,ux,uy,uz){const a=ux*ux+uz*uz;if(a<1e-12)return false;
  for(const B of s.lines){if(B===ln)continue;const dx=B.ox-px,dz=B.oz-pz,tc=(dx*ux+dz*uz)/a;if(tc<=0)continue;
    const perp2=dx*dx+dz*dz-tc*tc*a,r2=B.radius*B.radius;if(perp2>=r2)continue;
    const sIn=Math.max(0,tc-Math.sqrt((r2-perp2)/a)),sOut=tc+Math.sqrt((r2-perp2)/a),y0=py+sIn*uy,y1=py+sOut*uy;
    if(Math.max(y0,y1)>=B.yLo&&Math.min(y0,y1)<=B.yHi)return true}   // the chord through B's cylinder overlaps B's height
  return false}
const SND=h=>Math.sqrt(1.4*287*Math.max(216.65,288.15-0.0065*Math.max(h,0)));
const cpMax=M=>M<1?1+0.28*M*M:1.84-0.56/(M*M);
const waveBump=M=>1+0.5*Math.exp(-(((M-1.05)/0.18)**2));
// Sutton–Graves stagnation heating q = k·√(ρ/r_nose)·v³ (W/m², k = 1.83e-4 for air); each surface element gets q·|cos|
const SG=1.83e-4;let HEAT_GAIN=1;   // plain Sutton–Graves since the rescale (3.4 km/s orbits heat ~3.3× more than the old 2.3); it was ×3 when this small planet's 2.3 km/s orbits would otherwise re-enter like a gentle breeze (see NOTES)
const FIN4=[[1,0],[0,1],[-1,0],[0,-1]];
// (Q598) the plates' rate damping per body axis, c_i = Σ ½ρv·A·3.5·m_i² over the plates (m = r × n: how far a turn about
// axis i moves the plate along its normal; ½ρv·A·3.5 is the normal force's slope in the normal speed, aeroForces' N)
function plateDamp(s,rho,sp){const c=[0,0,0],cm=s.cm;
  for(const p of s.fins){const d=p.d,A=d.span*d.chord,py=p.y0+d.chord/2,one=d.kind==='rfin',rr=one?d.span/2:d.r+d.span/2,k=0.5*rho*sp*A*3.5;
    for(const[ax,az]of one?[[Math.cos(p.phi),Math.sin(p.phi)]]:FIN4){const rx=p.pos[0]+ax*rr-cm[0],ry=py-cm[1],rz=p.pos[2]+az*rr-cm[2];
      const m0=ry*ax,m1=-rz*az-rx*ax,m2=ry*az;   // r × n with n = (−az, 0, ax)
      c[0]+=k*m0*m0;c[1]+=k*m1*m1;c[2]+=k*m2*m2}}
  return c}
const NA=8,CA=[],SA=[];for(let k=0;k<NA;k++){CA.push(Math.cos((k+.5)/NA*6.283185307));SA.push(Math.sin((k+.5)/NA*6.283185307))}
function addF(p,fx,fy,fz,px,py,pz){const F=p.F,L=p.L;F[0]+=fx;F[1]+=fy;F[2]+=fz;L[0]+=py*fz-pz*fy;L[1]+=pz*fx-px*fz;L[2]+=px*fy-py*fx}
function aeroPass(s,vb,wb,rho0,M,thrusting){
  const c=s.cm,sp=len(vb);if(sp<0.05)return;let rho=rho0*lvl().air;   // the body's drag and heating at the level's air (Q476); fins and chute below at the true air
  const cp=cpMax(M)*waveBump(M),fy0=-vb[1]/sp,fromTop=fy0<0;
  const ex=(rmx,rmn,rs)=>rmx<=rs?0:(rmx*rmx-rmn*rmn<1e-9?1:clamp((rmx*rmx-Math.max(rs,rmn)**2)/(rmx*rmx-rmn*rmn),0,1));
  const cbase=(M<0.8?0.12:M<1.2?0.12+0.3*(M-0.8):Math.max(0.08,0.24/M)),multi=AERO_SHADOW&&s.lines.length>1;let nShadow=0;
  for(const ln of s.lines){const E=ln.E,n=E.length,ox=ln.ox,oz=ln.oz,slender=ln.slender;
    let rs=0;for(let k=0;k<n;k++){const e=E[fromTop?n-1-k:k],mx=Math.max(e.r0,e.r1),mn=Math.min(e.r0,e.r1);e.exp=e.ny*fy0<0?ex(mx,mn,rs):1;rs=Math.max(rs,mx)}
    rs=0;for(let k=0;k<n;k++){const e=E[fromTop?k:n-1-k],mx=Math.max(e.r0,e.r1),mn=Math.min(e.r0,e.r1);e.bexp=e.ny*fy0>0?ex(mx,mn,rs):0;rs=Math.max(rs,mx)}
    for(const e of E){const p=e.p,dA=e.L*e.rm*(6.283185307/NA)*(e.cav?0.3:1),cb=cbase*(thrusting&&p.d.kind==='engine'?0.25:1);
      for(let k=0;k<NA;k++){const ca=CA[k],sa=SA[k],px=ox+e.rm*ca,py=e.ym,pz=oz+e.rm*sa,rx=px-c[0],ry=py-c[1],rz=pz-c[2];
        const fx=-(vb[0]+wb[1]*rz-wb[2]*ry),fy=-(vb[1]+wb[2]*rx-wb[0]*rz),fz=-(vb[2]+wb[0]*ry-wb[1]*rx);   // air velocity relative to this point
        const f2=fx*fx+fy*fy+fz*fz;if(f2<1e-6)continue;const fl=Math.sqrt(f2),qL=0.5*rho*f2,nx=e.nr*ca,ny=e.ny,nz=e.nr*sa;
        const cn=(nx*fx+ny*(ny*fy<0?fy*e.exp:fy)+nz*fz)/fl;
        if(cn<0){if(multi&&shadowed(s,ln,px,py,pz,-fx,-fy,-fz)){nShadow++}else{const pr=qL*cp*cn*cn*dA;addF(p,-nx*pr,-ny*pr,-nz*pr,px,py,pz);p.Q+=HEAT_GAIN*SG*Math.sqrt(rho/ln.radius)*f2*fl*(-cn)*dA}}
        else if(e.bexp>0&&cn>0){const pr=qL*cb*e.bexp*cn*dA/fl;addF(p,fx*pr,fy*pr,fz*pr,px,py,pz)}
        const sf=qL*0.003*dA/fl;addF(p,fx*sf,fy*sf,fz*sf,px,py,pz)}
      if(slender>0&&e.slope<1.5&&!e.cav){const rx=ox-c[0],ry=e.ym-c[1],rz=oz-c[2];
        const fx=-(vb[0]+wb[1]*rz-wb[2]*ry),fy=-(vb[1]+wb[2]*rx-wb[0]*rz),fz=-(vb[2]+wb[0]*ry-wb[1]*rx),fc=Math.hypot(fx,fz),f2=fx*fx+fy*fy+fz*fz;
        if(fc>1e-6){const rLo=e.y0<e.y1?e.r0:e.r1,rHi=e.y0<e.y1?e.r1:e.r0,dS=Math.PI*(fy<0?rLo*rLo-rHi*rHi:rHi*rHi-rLo*rLo);
          const N=0.5*rho*f2*2*(fc/Math.sqrt(f2))*(Math.abs(fy)/Math.sqrt(f2))*dS*slender;   // q·sin2α·dS
          addF(p,fx/fc*N,0,fz/fc*N,ox,e.ym,oz)}}}}
  rho=rho0;
  // a fin ring is four plates around its own axis; a radial fin is one plate, its root on the host's skin at angle phi
  for(const p of s.fins){const d=p.d,A=d.span*d.chord,py=p.y0+d.chord/2,one=d.kind==='rfin',rr=one?d.span/2:d.r+d.span/2;
    let j=0;for(const[ax,az]of one?[[Math.cos(p.phi),Math.sin(p.phi)]]:FIN4){const dl=p.fd?p.fd[j]:0;j++;   // a steerable plate's deflection (rad)
      const px=p.pos[0]+ax*rr,pz=p.pos[2]+az*rr,cd=Math.cos(dl),nx=-az*cd,ny=-Math.sin(dl),nz=ax*cd,rx=px-c[0],ry=py-c[1],rz=pz-c[2];
      const fx=-(vb[0]+wb[1]*rz-wb[2]*ry),fy=-(vb[1]+wb[2]*rx-wb[0]*rz),fz=-(vb[2]+wb[0]*ry-wb[1]*rx),f2=fx*fx+fy*fy+fz*fz;if(f2<1e-6)continue;
      const fl=Math.sqrt(f2),qL=0.5*rho*f2,sa=(fx*nx+fy*ny+fz*nz)/fl,ca=Math.sqrt(Math.max(0,1-sa*sa)),N=qL*A*(3.5*sa*ca+1.2*sa*Math.abs(sa)),sf=qL*A*0.012/fl;
      addF(p,nx*N+fx*sf,ny*N+fy*sf,nz*N+fz*sf,px,py,pz)}}
  if(s.chute&&s.chuteA>0&&s.chutePart&&s.chutePart.on){const p=s.chutePart,px=p.pos[0],pz=p.pos[2],py=p.y0+p.h+1,rx=px-c[0],ry=py-c[1],rz=pz-c[2];
    const fx=-(vb[0]+wb[1]*rz-wb[2]*ry),fy=-(vb[1]+wb[2]*rx-wb[0]*rz),fz=-(vb[2]+wb[0]*ry-wb[1]*rx),f2=fx*fx+fy*fy+fz*fz,fl=Math.sqrt(f2),D=0.5*rho*f2*s.chuteA/fl;addF(p,fx*D,fy*D,fz*D,px,py,pz)}
  s.nShadow=nShadow}

// ---- structure: the vessel is rigid, so every joint carries exactly what it takes to make the branch beyond it
// follow the whole body's motion. Cut at the joint; (inertial demand of the branch) − (external forces on it) is the
// force and moment the joint transmits, read in the joint's own frame (axis jA: stack joints vertical, side joints
// radial): along the axis → compression/tension, across it → shear, moment across it → bending.
function structLoads(s,aNg,al,w,tauCtrl,probe){
  const c=s.cm;
  // control torque: reaction wheels in the pod up to their rating, the remainder as gimbal side-force shared by the
  // burning engines (which also pushes the whole vessel sideways, so it joins the body's acceleration)
  const tl=len(tauCtrl);let fg=[0,0,0];
  if(tl>0){const wheel=Math.min(tl,s.torque),tw=mul(tauCtrl,wheel/tl),tg=sub(tauCtrl,tw),pod=s.parts.find(p=>p.on&&p.d.torque);
    if(pod)pod.L=add(pod.L,tw);const E=activeEngines(s);
    if(E.length&&len(tg)>1){let D=0;for(const e of E){const d=sub(thrustPt(e),c);D+=dot(d,d)}
      for(const e of E){const pt=thrustPt(e),f=mul(cross(tg,sub(pt,c)),1/D);addF(e,f[0],f[1],f[2],pt[0],pt[1],pt[2]);fg=add(fg,f)}
      aNg=add(aNg,mul(fg,1/s.mass))}}
  for(const p of s.parts){if(!p.on)continue;const m=partMass(p)*1000,pc=partC(p),rr=sub(pc,c);
    const a=add(aNg,add(cross(al,rr),cross(w,cross(w,rr)))),fin=mul(a,m),pr=p.d.r,io=m*(p.h*p.h/12+pr*pr/4),ir=m*pr*pr/2;
    p.bF=sub(fin,p.F);p.bL=sub(add(cross(pc,fin),[io*al[0],ir*al[1],io*al[2]]),p.L)}
  let worst={frac:0,p:null,kind:''};
  for(const p of s.order){const par=p.parent,J=p.jP,A=p.jA,Fj=p.bF,Mj=sub(p.bL,cross(J,Fj));
    const fA=dot(Fj,A),axial=-fA,shear=len(sub(Fj,mul(A,fA))),bend=len(sub(Mj,mul(A,dot(Mj,A))));
    // the weaker side governs, times the joint's reinforcement. An interstage carries the load around the engine it
    // encloses, so the enclosed engine's own (weaker) rating drops out of both joints it sits between.
    const a1=p.encBy?p.encBy.d:p.d,a2=p.d.istage?p.d:(par.encBy?par.encBy.d:par.d),lim=k=>1000*(SIM?Math.min(a1[k]*simK(a1.key),a2[k]*simK(a2.key)):Math.min(a1[k],a2[k]))*JR[p.jr||0].k;   // in the simulator, each side's believed strength (simK)
    const fa=axial>0?axial/lim('T'):-axial/lim('C'),fs=shear/lim('S'),fb=bend/lim('B'),jk=1000*JR[p.jr||0].k;
    // each side against its own rating: what telemetry can certify for that part
    const side=d=>Math.max(axial>0?axial/(d.T*jk):-axial/(d.C*jk),shear/(d.S*jk),bend/(d.B*jk));p.sk1=a1.key;p.sk2=a2.key;
    if(!probe){p.sf1=side(a1);p.sf2=side(a2)}
    const frac=Math.max(fa,fs,fb),kind=frac===fb?'bending':frac===fs?'shear':axial>0?'tension':'compression';
    if(!probe)p.load=p.load*0.6+frac*0.4;else{p.pfrac=frac;p.pkind=kind}const f=probe?frac:p.load;
    p.loadKind=kind;if(f>worst.frac)worst={frac:f,p,kind};
    par.bF=add(par.bF,Fj);par.bL=add(par.bL,p.bL)}
  worst.aSide=mul(fg,1/s.mass);return worst}
function subtree(p){const out=[p];for(const c of p.children)if(c.on)out.push(...subtree(c));return out}
// Take parts off the vessel (staging or structural failure). They leave as one debris body with the velocity
// their centre of mass had, including the spin, plus a kick (body frame).
function detach(s,list,kick,spin,asVessel){
  list=list.filter(p=>p.on);if(!list.length)return;s.kickN=(s.kickN||0)+1;
  geom(s);const c0=s.cm.slice();let dm=0,dc=[0,0,0];for(const p of list){const m=partMass(p);dm+=m;dc=madd(dc,partC(p),m)}dc=mul(dc,1/dm);
  for(const p of list)p.on=false;
  geom(s);rebuildShape(s);
  // R22: the kick is how fast the two pieces part, shared out so momentum is kept (the part gets M/(M+dm) of it, the craft
  // the rest, backwards) on both branches; the debris branch had given the craft no reaction. And the craft's centre of mass
  // moves to what's left (sh): its velocity is that point's, v + ω × sh
  const off=qrot(s.q,sub(dc,c0)),D=dm*1000,kw=qrot(s.q,kick),vd=madd(add(s.v,cross(s.w,off)),kw,s.mass/(s.mass+D)),sh=qrot(s.q,sub(s.cm,c0));
  s.v=add(madd(s.v,kw,-D/(s.mass+D)),cross(s.w,sh));
  if(asVessel||list.some(isCommand)){vesselFrom(s,list,add(s.r,off),vd,s.w);HOOK.sep({body:s.body,r:add(s.r,off),q:s.q.slice(),parts:list,cm:dc})}   // a command part aboard: a vessel of its own
  else{junkNote(s,list,add(s.r,off),vd,dm,dc);HOOK.debris({body:s.body,r:add(s.r,off),v:vd,q:s.q.slice(),
    w:add(s.w,(R=>[(R()-.5)*spin,(R()-.5)*spin,(R()-.5)*spin])(rng((simT*1000|0)+list.length*7919))),parts:list,cm:dc,mass:D,t:0})}   // junkNote: space Q26; the tumble is seeded so a replay looks the same (Q275)
  s.r=add(s.r,sh);HOOK.cmShift(s,sh);   // the page eases its camera over this jump (Q564)
  if(s.landed){if(s.tipped&&!s.water)rouse(s);else s.landed=false}   // a stage dropped off a craft on its side: it moves as the ground lets it (Q545)
  HOOK.rebuild()}
// ---- engine gimbal (control session). Each engine's nozzle swivels up to d.gim degrees, at most d.gimR °/s. p.gv is its
// deflection: a vessel-frame vector across its thrust axis, |gv| = sin(angle); the thrust points along tdir + gv, so the
// steering torque, the side force and the joint loads all come from the turned thrust itself. The torque the wheels can't
// give (tauB, body frame) is shared out by least squares over every engine's two deflection axes (columns r × t·u), each
// engine then clipped to its range. An engine on the axis has no roll column: it can't roll the vessel.
// Steerable fins join the same solve: each plate is one column, the torque its full deflection gives at this step's airflow
// (finCols, linearised: dN/dδ ≈ 3.5·q·A along the plate's normal); a plate is clipped to ±ctl and slews at ctlR.
function gimSteer(s,eng,th,tauB,dt,fc=[]){
  const cols=[],need=len(tauB)>1e-9;
  if(need)eng.forEach((p,i)=>{if(!gimOK(p))return;const d=tdirOf(p),a=Math.abs(d[0])<0.9?[1,0,0]:[0,0,1],u1=norm(cross(d,a)),u2=cross(d,u1),r=sub(thrustPt(p),s.cm),
    sm=Math.sin(p.d.gim*Math.PI/180)*th[i];cols.push({p,u:[u1,u2],c:[mul(cross(r,u1),sm),mul(cross(r,u2),sm)]})});
  if(need)for(const F of fc)cols.push({F,c:[F.c]});
  const want=new Map(),fin=new Map();
  if(cols.length){
    const M=[[0,0,0],[0,0,0],[0,0,0]];let tr=0;for(const C of cols)for(const c of C.c)for(let i=0;i<3;i++)for(let j=0;j<3;j++)M[i][j]+=c[i]*c[j];
    for(let i=0;i<3;i++)tr+=M[i][i];for(let i=0;i<3;i++)M[i][i]+=1e-9*tr+1e-12;   // ridge: a rank-2 set (no roll column) stays solvable
    const y=solve3(M,tauB);
    for(const C of cols){if(C.F){fin.set(C.F,clamp(dot(C.c[0],y),-1,1)*C.F.dm);continue}
      let a1=dot(C.c[0],y),a2=dot(C.c[1],y);const m=Math.hypot(a1,a2);if(m>1){a1/=m;a2/=m}
      const k=Math.sin(C.p.d.gim*Math.PI/180);want.set(C.p,add(mul(C.u[0],a1*k),mul(C.u[1],a2*k)))}}
  for(const p of s.parts){if(!p.on||p.d.kind!=='engine'||!gimOK(p))continue;const g=p.gv||[0,0,0],w=want.get(p)||[0,0,0],dg=sub(w,g),dl=len(dg),
    st=p.d.gimR*Math.PI/180*dt;p.gv=dl>st?madd(g,dg,st/dl):w}   // slew toward the command (or back to centre when not steering)
  const cmd=new Map();for(const[F,v]of fin){if(!cmd.has(F.p))cmd.set(F.p,[]);cmd.get(F.p)[F.j]=v}
  for(const p of s.fins){if(!p.d.ctl)continue;const n=p.d.kind==='rfin'?1:4,st=p.d.ctlR*Math.PI/180*dt,w=cmd.get(p)||[],fd=p.fd||new Array(n).fill(0);
    p.fd=fd.map((g,j)=>{const t=w[j]||0;return Math.abs(t-g)>st?g+Math.sign(t-g)*st:t})}}
// the steerable plates' columns at this airflow (body frame): r × n · 3.5·q·A·(−f_y/|f|)·δmax, and the authority they add
// about each body axis (the torque one axis gets if every plate turns for it alone)
function finCols(s,vb,wb,rho){const out=[],auth=[0,0,0];if(!(rho>0))return{out,auth};const c=s.cm;
  for(const p of s.fins){const d=p.d;if(!d.ctl)continue;const A=d.span*d.chord,py=p.y0+d.chord/2,one=d.kind==='rfin',rr=one?d.span/2:d.r+d.span/2,dm=d.ctl*Math.PI/180;
    let j=0;for(const[ax,az]of one?[[Math.cos(p.phi),Math.sin(p.phi)]]:FIN4){const px=p.pos[0]+ax*rr,pz=p.pos[2]+az*rr,rx=px-c[0],ry=py-c[1],rz=pz-c[2];
      const fx=-(vb[0]+wb[1]*rz-wb[2]*ry),fy=-(vb[1]+wb[2]*rx-wb[0]*rz),fz=-(vb[2]+wb[0]*ry-wb[1]*rx),f2=fx*fx+fy*fy+fz*fz;
      if(f2>1e-6){const k=3.5*0.5*rho*f2*A*(-fy/Math.sqrt(f2))*dm,col=mul(cross([rx,ry,rz],[-az,0,ax]),k);out.push({p,j,c:col,dm});for(let i=0;i<3;i++)auth[i]+=Math.abs(col[i])}j++}}
  return{out,auth}}
function solve3(M,b){const[a,b_,c]=M[0],[d,e,f]=M[1],[g,h,i]=M[2],A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=a*A+b_*B+c*C;if(Math.abs(det)<1e-300)return[0,0,0];
  const inv=[[A,c*h-b_*i,b_*f-c*e],[B,a*i-c*g,c*d-a*f],[C,b_*g-a*h,a*e-b_*d]];return inv.map(r=>(r[0]*b[0]+r[1]*b[1]+r[2]*b[2])/det)}
function physStep(s,dt){
  if(s.lesJet){s.lesJet=false;lesJettison(s,true)}
  const b=s.body;geom(s);
  const r=s.r,rl=len(r),h=rl-b.R,pr=pressure(b,h);
  for(const p of s.parts){p.F[0]=p.F[1]=p.F[2]=0;p.L[0]=p.L[1]=p.L[2]=0;p.Q=0}
  const eng=activeEngines(s);let T=0;
  // kick motors (Q422): lit by a throttle-up once their stage is lit, then full thrust to burnout whatever the throttle says
  for(const p of eng)if(p.d.solid&&!p.lit&&s.throttle>0){p.lit=true;HOOK.msg(`${p.d.name.replace(/ \(solid\)$/,'')} lit: it burns to the end`)}
  if(eng.some(p=>p.d.solid&&p.lit))s.throttle=1;
  else if(s.parts.some(p=>p.on&&p.lit&&!p.spent&&p.d.solid)){for(const p of s.parts)if(p.on&&p.lit&&p.d.solid&&!p.spent){p.spent=true;HOOK.msg(`${p.d.name.replace(/ \(solid\)$/,'')} burnt out`)}s.throttle=0}
  // control first: the wheels take what they can of the law's torque (a pure torque), the gimbals and steerable fins are
  // steered for the rest. The fins' authority depends on the airflow, so their columns come first.
  const qi=qconj(s.q),FC=s.fins.some(p=>p.d.ctl)?finCols(s,qrot(qi,sub(s.v,surfVel(b,r))),qrot(qi,s.w),density(b,h)):null;s.finAuth=FC&&FC.out.length?FC.auth:null;s.finT=simT;
  sasNearGround(s);   // (Q544) before the control law: a hand-over flies from this step
  const alC=qrot(qi,ctrlAccel(s)),tauC=[alC[0]*s.I[0],alC[1]*s.I[1],alC[2]*s.I[2]];
  // RCS's command too, here, with the same feed-forward (R26): after the aero pass s.simTA is the next step's, and a call
  // there left the feed-forward out, so RCS was told to push the aero moment back in that the gimbals were cancelling
  const alR=s.rcs?qrot(qi,ctrlAccel(s,true)):null;
  const thr=s.throttle>0?eng.map(p=>engineMdot(p.d)*engK(p)*1000*(p.d.ispV+(p.d.ispA-p.d.ispV)*pr)*lvl().isp*G0*s.throttle):[];
  // what can take the torque the wheels don't give: gimbals and steerable fins (one solve), else RCS
  const steer=(s.throttle>0&&eng.length?ctrlAuthority(s,eng,s.throttle)-s.torque:0)+(s.finAuth?Math.min(s.finAuth[0],s.finAuth[2]):0),rcsCap=s.rcs?rcsTauCap(s):0;
  // free channels (gimbal, fins) unload from 2 %; RCS costs gas, so it only keeps them usable: past 80 % down to 60 %
  const hf=s.wH&&s.hmax>0?len(s.wH)/s.hmax:0;s.wDump=steer>0?hf>0.02:rcsCap>0&&(s.wDump?hf>0.6:hf>0.8);
  let dump=[0,0,0];if(s.wDump){dump=mul(s.wH,1/WHEEL_DUMP);const dl=len(dump),cap=Math.min(s.torque,0.5*(steer>0?steer:rcsCap));if(dl>cap)dump=mul(dump,cap/dl)}
  const tauW=wheelGive(s,add(tauC,dump),dt),rest=sub(tauC,tauW);   // rest = the law's torque the wheels didn't give, minus the unloading
  gimSteer(s,s.throttle>0?eng:[],thr,steer>0?rest:[0,0,0],dt,FC?FC.out:[]);
  if(s.sasE){const I=madd(s.sasI||[0,0,0],s.sasE,dt),m=len(I);s.sasI=m>s.sasA?mul(I,s.sasA/m):I}   // SAS rate integral (ctrlAccel)
  if(s.throttle>0&&eng.length){const want={};for(const[i,p]of eng.entries()){const md=engineMdot(p.d)*engK(p)*1000,t=thr[i],pt=thrustPt(p);
    const d=norm(add(tdirOf(p),p.gv||[0,0,0]));T+=t*d[1];addF(p,t*d[0],t*d[1],t*d[2],pt[0],pt[1],pt[2]);const g=s.grp[p.i];if(!(TEST.on&&TEST.fuel)||p.d.solid)want[g]=(want[g]||0)+md*s.throttle*dt/1000}   // (tester, Q542) infinite fuel: tanks never drain; a solid still burns out
    const on=onArr(s),fuel=fuelArr(s),rank=dropRank(s,s.evIdx);for(const g in want)drawFuel(s,on,fuel,s.grp,rank,+g,want[g]);
    s.parts.forEach((p,i)=>{if(p.res.fuel!=null)p.res.fuel=fuel[i]})}
  const out=new Set(),next=s.events[s.evIdx];
  for(let k=0;k<s.segs.length;k++){const g=s.segs[k],eng=s.parts.filter(p=>p.on&&p.seg===k&&p.d.kind==='engine');
    if(g.ignited&&!g.flamed&&eng.length&&eng.every(p=>groupFuel(s,s.grp[p.i])<=1e-9)){g.flamed=true;out.add(g.label.startsWith('boosters')?'Booster burnout':'Flameout')}
    // a crossfed segment empties its own tanks while its engines run on: say so when it's the next thing to drop (one burnt
    // out too is spentCue's, sim/flight.js: the staging row lit and one line, Q538)
    else if(!g.flamed&&!g.dryNote&&next&&next.decouple.includes(k)&&s.parts.some(p=>p.on&&p.seg===k&&p.cap.fuel)&&segFuel(s,k)<=1e-9){g.dryNote=true;out.add(`${g.label.split(' ')[0]} empty — stage to drop them`)}}
  for(const m of out)HOOK.msg(m);
  for(const p of s.parts)if(p.on&&p.spinT>0){const k=Math.min(dt,p.spinT)/dt;p.L[1]+=k*p.d.spinJ/p.d.burn;p.spinT-=dt;if(p.spinT<=0){p.spinT=0;p.spent=true}}   // spin motors: a pure couple about the axis
  s.thrust=T;
  const Y=qrot(s.q,[0,1,0]);
  if(s.landed){const W=s.mass*b.mu/(rl*rl),cu=dot(Y,norm(r));
    // (Q545) thrust or the keys move a craft on its side; the keys (wheels, RCS), or thrust leaning 15° or more, one landed away from its pad
    if(!s.water&&(s.tipped?T>0||ctlKeys(s):(s.landedAt!=null||s.reg)&&T*cu<=W&&(ctlKeys(s)||T>0&&cu<0.966)))rouse(s);
    else if(!s.tipped&&T*cu>W){s.landed=false;HOOK.msg(simT<1?'Liftoff!':'Takeoff')}
    else{simT+=dt;syncLanded(s);s.gload=1;s.maxLoad=0;return}}
  if(s.node&&T>0)nodeBurn(s,Y,T,dt);
  const vAir=sub(s.v,surfVel(b,r)),vb=qrot(qi,vAir),wb=qrot(qi,s.w),rho=density(b,h),sp=len(vAir);
  s.mach=b.atm?sp/SND(h):0;s.qdyn=0.5*rho*sp*sp;s.aoa=sp>1?Math.acos(clamp(vb[1]/sp,-1,1)):0;
  if(s.chute&&rho>0.03&&s.chutePart&&s.chutePart.on){const tgt=sp<250&&mainChuteOK(b,h,r,simT)?600:sp<400?6:0,cap=Math.min(tgt,CHUTE_G*G0*s.mass/Math.max(s.qdyn,1));if(tgt)s.chuteA=s.chuteA<cap?Math.min(cap,s.chuteA+dt*(tgt>6?140:3)):cap}  // drogue below ~20 km once under 400 m/s (~Mach 1.3: a supersonic drogue would hit a falling capsule with 17 g), main below 3 km above the ground (MAIN_AGL) under 250 m/s
  if(rho>0&&sp>0.05){
    const F0=s.parts.map(p=>p.F.slice()),L0=s.parts.map(p=>p.L.slice());
    aeroPass(s,vb,wb,rho,s.mach,T>0);
    // drag may not reverse the airflow within one step
    let Fa=[0,0,0];s.parts.forEach((p,i)=>{Fa=add(Fa,sub(p.F,F0[i]))});
    const lim=0.9*sp*s.mass/dt,fa=len(Fa);
    if(fa>lim){const k=lim/fa;s.parts.forEach((p,i)=>{p.F=add(F0[i],mul(sub(p.F,F0[i]),k));p.L=add(L0[i],mul(sub(p.L,L0[i]),k))})}
    // the aero moment about the centre of mass, less what the steering fins give by deflecting, for the next step's SAS (Q382)
    {let F1=[0,0,0],L1=[0,0,0];s.parts.forEach((p,i)=>{if(!p.on)return;F1=add(F1,sub(p.F,F0[i]));L1=add(L1,sub(p.L,L0[i]))});let tA=sub(L1,cross(s.cm,F1));
     if(FC)for(const c of FC.out){const fd=c.p.fd&&c.p.fd[c.j]||0;if(c.dm)tA=sub(tA,mul(c.c,fd/c.dm))}
     const ax=cross([0,1,0],mul(vb,1/sp)),al=len(ax),cmp=al>1e-6?dot(tA,mul(ax,1/al)):0;   // ax: the turn that brings the nose into the airflow
     const fade=clamp((s.aoa-0.0087)/0.035,0,1);   // faded in from 0.5° to 2.5° of angle of attack: near zero the axis is noise
     s.tauA=T>0&&s.aoa<Math.PI/3&&cmp<0&&fade>0?mul(ax,fade*cmp/al):null;s.simTA=simT+dt}}
  else s.tauA=null;
  // RCS: the translation keys, plus whatever the control law wants beyond the wheels and gimbal (real forces, real gas)
  if(s.rcs&&alR){const ex=steer>0?[0,0,0]:rest;   // with nothing else to steer, RCS also covers what the wheels didn't give
    rcsStep(s,dt,[(alR[0]-alC[0])*s.I[0]+ex[0],(alR[1]-alC[1])*s.I[1]+ex[1],(alR[2]-alC[2])*s.I[2]+ex[2]],steer>0||s.wDump)}   // (Q632) the law straight through while gimbals or fins steer, or the wheels unloadelse{s.rcsFire=0;s.rcsShots=null}
  groundContact(s,dt);   // the ground pushes back through the contact points (terrain session)
  seaForces(s,dt);   // and the sea holds it up (world session, Q274)
  let F=[0,0,0],L=[0,0,0];for(const p of s.parts)if(p.on){F=add(F,p.F);L=add(L,p.L)}
  if(s.lesT>0){const les=s.parts.find(p=>p.on&&p.d.kind==='les');if(les){F=add(F,[0,les.d.thrust*1000,0]);s.lesT-=dt;if(s.lesT<=0)s.lesJet=true}else s.lesT=0}   // the escape tower, on the axis
  const tau=sub(L,cross(s.cm,F)),aNg=mul(F,1/s.mass);
  // (Q598) the plates' rate damping is in tau explicitly, which overshoots once c·dt/I passes 2 (big plates, light craft,
  // fast thick air: the turn rate goes NaN). The excess over c·dt/I = ½ is taken implicitly instead; below that the
  // divisor is I exactly, so every flight that was stable is unchanged to the last bit
  const cD=s.fins.length&&rho>0&&sp>1?plateDamp(s,rho,sp):null,Ie=i=>cD?s.I[i]+Math.max(0,cD[i]*dt-0.5*s.I[i]):s.I[i];
  const alB=[(tau[0]+tauW[0])/Ie(0),(tau[1]+tauW[1])/Ie(1),(tau[2]+tauW[2])/Ie(2)];   // the gimbals' torque is already in tau (turned thrust)
  const worst=structLoads(s,aNg,alB,wb,tauW);s.aB=add(aNg,worst.aSide);s.alB=alB;s.wB=wb;   // for the ports' loads
  s.maxLoad=worst.frac;s.maxLoadP=worst.p;s.maxLoadKind=worst.kind;if(len(aNg)>1e-9)s.kickN=(s.kickN||0)+1;   // non-gravitational: cached node states go stale
  let grav=mul(r,-b.mu/(rl*rl*rl));s.gload=len(aNg)/G0;if(b.pert||b.children.some(c=>c.pert)){const pa=pertAcc(b,r,simT,true);if(pa)grav=add(grav,pa)}
  s.v=madd(s.v,add(grav,qrot(s.q,add(aNg,worst.aSide))),dt);s.r=madd(s.r,s.v,dt);
  integrateRot(s,qrot(s.q,alB),dt);
  simT+=dt;checkSOI(s);groundCheck(s);
  thermal(s,dt,rho*sp*sp*sp>0?Math.sqrt(rho*lvl().air/Math.max(s.radius,.3))*sp*sp*sp*SG*HEAT_GAIN:0,rho,sp);
  if(s.alive&&worst.frac>1){const p=worst.p;PROG.cert[p.sf1>=p.sf2?p.sk1:p.sk2]=1;   // a failure is a measurement too
    HOOK.msg(`Structural failure — ${p.d.name} / ${p.parent.d.name} (${worst.kind}, ${(worst.frac*100).toFixed(0)}%)`);
    logEv('structure',`${p.d.name} / ${p.parent.d.name} failed in ${worst.kind} at ${(worst.frac*100).toFixed(0)}% of its strength`);
    debFail(s,'structure',`structural failure: ${p.d.name} / ${p.parent.d.name} broke in ${worst.kind}, at ${(worst.frac*100).toFixed(0)}% of its strength`);   // (Q293) the Debrief's chain
    HOOK.crack(s,p);   // render-side: shards at the joint, a broken tank venting or a fireball (Q294)
    detach(s,subtree(p),[0,0,0],1.5)}}
// ---- heat. Each part has a skin temperature: absorbed aero heat in, εσ(T⁴−T∞⁴) radiated out over its whole skin, heat
// capacity of a 6 kg/m² metal skin. A shield's ablator boils off above 700 K at 2.5 MJ/kg and pins it there until gone.
const T_AMB=250,SKIN=6*900,H_ABL=2.5e6,T_ABL=700;
// Air also cools a skin hotter than the flow over it (the recovery temperature T∞ + v²/2cp): convection, ~h = 12·√(ρv) W/m²K.
// It only ever acts once a re-entry is over, so peak heating is unchanged, but a capsule no longer hangs at 500 K under its chute.
function thermal(s,dt,qStag,rho=0,sp=0){
  s.qHeat=qStag;let hot=null;
  for(const p of s.parts){if(!p.on)continue;const A=p.area||2,cap=SKIN*A;
    let net=p.Q-0.8*5.67e-8*(p.T**4-T_AMB**4)*A;const Tr=T_AMB+sp*sp/2010;if(rho>0&&p.T>Tr)net-=12*Math.sqrt(rho*Math.max(sp,2))*A*(p.T-Tr);
    if(p.res.ablator>0&&p.T>=T_ABL&&net>0){const use=Math.min(p.res.ablator,net*dt/H_ABL/1000);p.res.ablator-=use;net-=use*1000*H_ABL/dt}
    p.T=Math.max(T_AMB*0.9,p.T+net*dt/cap);if(!hot||p.T/p.d.Tmax>hot.T/hot.d.Tmax)hot=p}
  s.hot=hot;
  if(TEST.log&&hot&&!hot.heatLog&&hot.T>0.8*hot.d.Tmax){hot.heatLog=1;logEv('heat',`${hot.d.name} at ${hot.T.toFixed(0)} K, 80 % of its ${hot.d.Tmax} K limit`)}
  if(hot&&hot.T>hot.d.Tmax){HOOK.msg(`${hot.d.name} burned up (${hot.T.toFixed(0)} K)`);debFail(s,'heat',`the ${hot.d.name} burned up at ${hot.T.toFixed(0)} K, over its ${hot.d.Tmax} K`);if(hot===s.root)s.lossWhy=`burned up: the ${hot.d.name} reached ${hot.T.toFixed(0)} K, over its ${hot.d.Tmax} K`;partLost(s,hot)}}
function coolOnRails(s,dt){for(const p of s.parts)if(p.on)p.T=T_AMB+(p.T-T_AMB)*Math.exp(-dt/400)}
// a destroyed part takes its branch with it; losing the root (the pod) ends the flight
function partLost(s,p){const P=add(s.r,qrot(s.q,sub(partC(p),s.cm)));HOOK.boom(s.body,P,simT,0.6);
  if(p===s.root){s.alive=false;s.lossWhy=s.lossWhy||`lost with its ${p.d.name}`;HOOK.msg('Vessel lost');return}detach(s,subtree(p),[0,0,0],1)}
function launchSegs(s){const e=s.events[0];return e&&!e.decouple.length?e.ignite:[]}
// What-if analysis for the assembly screen: centre of pressure, stability margin, and joint loads at liftoff and
// at max-q (trimmed, i.e. controls exactly cancel the aero torque — the worst steady case the pilot can hold).
function probe(s,{M=0.6,aoa=4,q=0,thr=0,h=0,segs=null}){   // segs: the segments burning (a later stage's, Q342); default the launch's
  for(const p of s.parts){p.F=[0,0,0];p.L=[0,0,0]}geom(s);
  const pr=Math.exp(-h/TELLUS.H),ls=segs||launchSegs(s),E=s.parts.filter(p=>p.on&&p.d.kind==='engine'&&ls.includes(p.seg));let T=0;
  if(thr>0)for(const p of E){const md=engineMdot(p.d)*1000,t=md*(p.d.ispV+(p.d.ispA-p.d.ispV)*pr)*lvl().isp*G0*thr,pt=thrustPt(p),d=tdirOf(p);T+=t*d[1];addF(p,t*d[0],t*d[1],t*d[2],pt[0],pt[1],pt[2])}
  let Fx=0,Lz=0,fin=0;
  if(q>0){const v=M*SND(h),rho=2*q/(v*v),a=aoa*Math.PI/180,vb=[v*Math.sin(a),v*Math.cos(a),0];fin=finCols(s,vb,[0,0,0],rho).auth[2];   // pitch about z
    const F0=s.parts.map(p=>p.F.slice()),L0=s.parts.map(p=>p.L.slice());aeroPass(s,vb,[0,0,0],rho,M,T>0);
    s.parts.forEach((p,i)=>{if(p.on){Fx+=p.F[0]-F0[i][0];Lz+=p.L[2]-L0[i][2]}})}
  let F=[0,0,0],L=[0,0,0];for(const p of s.parts)if(p.on){F=add(F,p.F);L=add(L,p.L)}
  const tau=sub(L,cross(s.cm,F)),ctl=mul(tau,-1),auth=ctrlAuthority(s,E,thr);
  const ign=s.segs.map(g=>g.ignited);s.segs.forEach((g,k)=>g.ignited=ls.includes(k));
  const worst=structLoads(s,mul(F,1/s.mass),[0,0,0],[0,0,0],ctl,true);s.segs.forEach((g,k)=>g.ignited=ign[k]);
  // CoP on the axis: −Lz/Fx is only meaningful for a symmetric design, which side groups always are
  return{ycp:Fx!==0?-Lz/Fx:NaN,ycm:s.cm[1],worst,trim:len(tau)<=auth+fin,tau:len(tau),auth:auth+fin,wheel:s.torque,gim:auth-s.torque,fin}}
// The builder's control readout (control session). Pitch: what holding 5° off the airflow at max-q takes, burning and
// coasting, against each source. Roll: wheels, engines off the axis, steerable fins at max-q. Turns: a 90° turn in vacuum
// as the SAS flies it (accelerate, then brake, at most 0.6 rad/s, and on wheels alone at most their storage ÷ inertia),
// wheels alone and with the first stage lit. RCS is
// counted only if the design has quads (it adds to every case).
function turnTime(alpha,wmax=0.6,th=Math.PI/2){if(!(alpha>0)||!(wmax>0))return Infinity;const w=Math.sqrt(th*alpha);return w<=wmax?2*Math.sqrt(th/alpha):th/wmax+wmax/alpha}   // wmax: the SAS's 0.6 rad/s, or what the wheels can store
function controlReport(s){geom(s);const ls=launchSegs(s),E=s.parts.filter(p=>p.on&&p.d.kind==='engine'&&ls.includes(p.seg)),Ip=Math.max(s.I[0],s.I[2]);
  const rc=s.rcs;s.rcs=true;s.rcsJ=null;const rcs=rcsTauCap(s);s.rcs=rc;s.rcsJ=null;
  const MQ={M:1.2,aoa:5,q:25000,h:9000},burn=probe(s,{...MQ,thr:1}),coast=probe(s,{...MQ,thr:0});s.parts.forEach(p=>p.pfrac=0);
  const v=MQ.M*SND(MQ.h),rho=2*MQ.q/(v*v),fr=finCols(s,[0,v,0],[0,0,0],rho).auth[1];
  const thrust=E.reduce((a,p)=>a+p.d.thrust*1000,0);
  // spin motors: the spin they give what is left when they fire (their stage and everything above it, tanks full)
  const spin=s.parts.filter(p=>p.on&&p.d.kind==='spin').map(p=>{const y=Math.min(...s.parts.filter(q=>q.on&&q.seg===p.seg).map(q=>q.y0)),t={parts:s.parts.filter(q=>q.on&&q.y0>=y)};
    geom(t);return p.d.spinJ/t.I[1]*60/2/Math.PI});geom(s);
  return{burn,coast,rcs,spin,roll:{wheel:s.torque,gim:ctrlAuthRoll(s,E,1)-s.torque,fin:fr},
    turn:{wheels:turnTime((s.torque+rcs)/Ip,rcs>0?0.6:Math.min(0.6,s.hmax/Ip)),burn:turnTime((ctrlAuthority(s,E,1)+rcs)/Ip)},hfull:s.hmax/Ip,steer:s.torque>0||E.some(p=>p.d.gim>0)||s.parts.some(p=>p.on&&p.d.ctl)||rcs>0,thrust}}
function firstSeg(s){return launchSegs(s)[0]??0}
// the Probe (bodies session; powered by the space session as vehicle overflow, QUEUE Q164): a probe with a camera, an
// antenna and instruments on a Lunar-class launcher, ~1,900 m/s spare past orbit, a transfer, a capture and a landing (the
// far side, impactor, soft landing, all four Nyx missions). Three panels of body cells on its own upper tank (it keeps it
// to the end) give ~38 W in sun against 15 W of antenna and camera: power-positive in low orbit, so a Probe satellite's
// service no longer hangs on its core battery's 0.5 kWh (Q27).
PRESETS.Probe=(()=>{const d=toV2(['ant','cam','sci','core','t4','t4','petrel','istage','adapt','T32','T16','fins25','albatross']),h=d.root.k==='t4'?d.root:(f=>f(f,d.root))((f,n)=>n.k==='t4'?n:(n.c||[]).map(c=>f(f,c)).find(Boolean));
  h.c.push({k:'bpanel',at:{y:2.6,a:0,n:3,cy:0.4},c:[]});return d})();
// a working satellite (vehicle session, 2026-10-13; Caio: "a satellite that doesn't tip over during ascent and is also viable"):
// a probe core, a battery and a reaction wheel over a long octagonal frame carrying two solar wings, a whip antenna, a camera and
// an instrument package (the satellite, reconnaissance and imaging contracts), in a fairing on the Orbiter's launcher with a second fin ring. 595 kg
// with its fairing, ~15 W of load against 340 W from the wings. Flown on the probe autopilot it reaches a 100-km orbit with
// ~420-480 m/s to spare (a 400 km orbit takes ~310 more), prograde, 5° or 10° below prograde, or on the pitch program in
// attitude hold. Unstable in the air after separating (the fairing up front): the builder says it holds up to ~7° off its path
// before its wheel may fill (conservative: flown, it held 14° off on the pitch program); a second wheel ~12°, but leaves ~330 m/s
// A second fin ring (Q439, PLAYTEST #114): the fairing up front had the whole rocket at −0.28 calibers on the pad and −0.56 at
// M1.6 (since v1.178); with it +1.01 and +0.74, for ~70 m/s of the first stage
// A Tank 2 t over the first stage's 8 t (Q413, PLAYTEST #103): the weather satellite's 300 km polar orbit (82°, 3° east of
// north) took ~100 m/s more than it had; with it, flown by its procedure there, 227 m/s left (+1.27 / +0.95 calibers, 2.8 dearer;
// on the probe autopilot to a 100-km orbit east it now has ~770-820 m/s to spare)
PRESETS.Satellite=(()=>{const d=toV2(['core','batt','rwheel','octl','fair','t2','petrel','dec','t2','t8','fins','fins','kestrel']),f=(n=>n.k==='octl'?n:null),h=(function g(n){return f(n)||(n.c||[]).map(g).find(Boolean)})(d.root);
  h.c.push({k:'wpanel',at:{y:0.5,a:0,n:2},c:[]},{k:'whip',at:{y:0.3,a:Math.PI/2,n:1},c:[]},{k:'scam',at:{y:0.3,a:-Math.PI/2,n:1},c:[]},{k:'ssci',at:{y:0.75,a:Math.PI/2,n:1},c:[]});return d})();
// the payload bench's starters (Q416, D24: "example designs only as a copy-and-change starter on the bench"): the first beacon
// (a probe core, a battery and a whip) and the Satellite preset's payload, everything above its fairing
const PAY_STARTERS={'First beacon':(()=>{const d=toV2(['core6','batt6','batt6','batt6','batt6']);   // 0.6 m, Sputnik's size, ~1 kWh as before (Q505)
  d.root.c.push({k:'whip',at:{y:0.06,a:0,n:1},c:[]});return d})(),
  Satellite:(()=>{const d=JSON.parse(JSON.stringify(PRESETS.Satellite)),par=(n,t)=>{for(const c of n.c||[]){if(c===t)return n;const r=par(c,t);if(r)return r}return null},
    f=(function g(n){return n.k==='fair'?n:(n.c||[]).map(g).find(Boolean)})(d.root),h=par(d.root,f);h.c=h.c.filter(c=>c!==f);return{v:2,root:d.root}})()};
// a stationary satellite (vehicle session, QUEUE Q412, PLAYTEST #102: "no preset reaches the stationary orbit", so TV for the
// capital couldn't be flown). The payload: core, battery, wheel, a long frame with two wings and two whips, an apogee engine on
// a 0.7 m sphere (545 kg, 1,024 m/s of its own), carried as a block (no bench link: pid null, so a player's payloads never
// overwrite it; "open on the bench" makes one) in a 4 m fairing on the Heavy's launcher. Flown on the probe autopilot from
// Dunnzar Cape: a 110 km orbit; a prograde burn raises the far point to the stationary height (the upper stage runs dry
// part-way; staging releases the satellite and its engine goes on); at the top the apogee engine circularises to a day's
// period: 0.9995 day, e 0.0004, 0.001°, ~380 m/s left to hold it. For TV the transfer burn must start so the satellite arrives
// over the capital's longitude: 26 min of coasting in the low orbit, from the Cape, for Kamar
PAY_STARTERS['TV satellite']=(()=>{const d=toV2(['core6','batt6','rwheel6','octl6','sph7','apogee']),o=(function g(n){return n.k==='octl6'?n:(n.c||[]).map(g).find(Boolean)})(d.root);   // 0.6 m across (Q505)
  o.c.push({k:'wpanel',at:{y:0.5,a:0,n:2},c:[]},{k:'whip',at:{y:0.3,a:Math.PI/2,n:2},c:[]});return d})();
// two fin rings on the core and on each booster (vehicle, Q504, PLAYTEST #137): with one, the fairing up front left it at
// 0.14 calibers on the pad and −0.05 supersonic, and a step of the hold at ~48 kPa swung it broadside and broke the Tank 8 t /
// Decoupler joint; now 0.95 / 0.78, every study_pilot profile reaches orbit intact, 115.2M (was 110.7M)
PRESETS['TV Satellite']=(()=>{const d=toV2(['fair','t2','petrel','dec','t8','fins','fins',{k:'kestrel',rad:{n:2,dec:true,stack:['cone','t4','fins','fins','kestrel']}}]);d.root.fl=4;
  d.root.c.push({k:'pay',pid:null,name:'TV satellite',pd:JSON.parse(JSON.stringify(PAY_STARTERS['TV satellite'])),at:'u',c:[]});return d})();
// the payload bench's Checks (PROBES § 6.1, D22's form): has power in shadow · can talk home · can turn · balanced · fits the
// fairing it rides in (when the bench was opened from a rocket carrying it: rocket, the rocket's design, and pid, the block's
// payload). Pointing and temperatures come with S2 (Q338). [{k, cl: 'ok'|'warn'|'bad', t, fix}], plus mass (t) and cost (M)
function payChecks(d,rocket=null,pid=null){if(!d||!d.root)return{rows:[],mass:0,cost:0};const s=newShip(d),out=[],f=x=>x.toFixed(0);
  // (Q620) what the parts see for the attitude the design declares (sim/views.js): the panels' share of the sun and their
  // shade, in place of powerBudget's fixed shares; the cameras' row. A promise about that attitude: nothing in flight holds it yet
  const V=viewsOf(s,viewAtt(d)),VP=viewPower(V),AT={ground:'facing the ground',sun:'facing the sun',spin:'spinning'}[V.att];
  {const B=powerBudget(s);if(VP){B.avg=VP.W+B.rtg;B.ok=B.avg>=B.use&&B.battWh>=B.needWh}
    const sh=VP&&VP.shade>0?`; ${Math.round(Math.max(VP.shade,.01)*100)} % of a panel's daylight shaded by ${VP.by}`:'';
    if(!(B.use>0))out.push({k:'power',cl:'ok',t:'Draws no power'});
    else if(!(B.peak+B.rtg>0))out.push({k:'power',cl:B.battWh>0?'warn':'bad',t:B.battWh>0?`Runs on its battery alone: ${f(B.battWh)} Wh at ${f(B.use)} W lasts about ${B.battWh/B.use/24<2?f(B.battWh/B.use)+' hours':f(B.battWh/B.use/24)+' days'}`:`No power at all for its ${f(B.use)} W`,fix:'solar cells or a wing keep it going; an RTG day and night'});
    else{const okA=B.avg>=B.use,okB=B.battWh>=B.needWh;out.push({k:'power',cl:okA&&okB?(sh?'warn':'ok'):'bad',t:(okA&&okB?`Power in shadow: +${f(B.avg)} W against −${f(B.use)} W, ${f(B.needWh)} Wh for each shadow of ${f(B.battWh)}`:
      !okA?`The panels can't keep up: +${f(B.avg)} W against −${f(B.use)} W`:`The battery can't last the night: ${f(B.needWh)} Wh needed, ${f(B.battWh)} Wh aboard`)+(VP?` (${AT})`:'')+sh,
      fix:okA&&okB?(sh?'move the panel clear of the shade':''):!okA?'more solar panels or a solar wing, or an RTG'+(VP?', or face them to the sun':''):'a bigger battery, or an RTG'})}}
  out.push(...viewRows(V));
  {const A=s.parts.filter(p=>p.on&&p.d.kind==='ant');out.push(A.length?{k:'link',cl:'ok',t:`Talks home: ${A.map(p=>p.d.name.toLowerCase()).filter((x,i,a)=>a.indexOf(x)===i).join(', ')}`}
    :{k:'link',cl:'warn',t:"No antenna: it can't send anything home",fix:'a whip or a boom antenna'})}
  out.push(s.torque>0?{k:'turn',cl:'ok',t:`Turns itself: ${(s.torque/1000).toFixed(s.torque<9500?1:0)} kN·m of wheels`}:{k:'turn',cl:'warn',t:'Nothing turns it once it is on its own',fix:'a probe core or a reaction wheel'});
  // balance: off the axis, a payload with its own engine burns crooked (bad); without one it only leans the stack a little (warn)
  {const off=Math.hypot(s.cm[0],s.cm[2]),eng=s.parts.some(p=>p.on&&p.d.kind==='engine');out.push(off<0.05?{k:'bal',cl:'ok',t:`Balanced: the centre of mass ${(off*100).toFixed(1)} cm off the axis`}
    :{k:'bal',cl:eng?'bad':'warn',t:`Off balance: the centre of mass ${(off*100).toFixed(0)} cm off the axis`,fix:eng?'its engine would push past the centre of mass and turn it: the same parts on the other side, or a counterweight':'the same parts on the other side, or a counterweight: it leans the rocket a little, and spins lopsided'})}
  // its own Δv (Q422), against the last legs a satellite does itself: from a transfer orbit to a stationary one, or a raise
  {const dv=dvPlan(s,0).reduce((a,x)=>a+x.dv,0);if(dv>1){const b=TELLUS,mu=b.mu,r0=b.R+b.atm+10000,rg=Math.cbrt(mu/(b.rot*b.rot)),
      gto=Math.sqrt(mu/rg)-Math.sqrt(mu*(2/rg-2/(r0+rg))),solid=s.parts.some(p=>p.on&&p.d.solid);
    out.push({k:'dv',cl:'ok',t:`Its own Δv: ${f(dv)} m/s${solid?' (a kick motor fires once, all of it)':''}; a stationary orbit from a transfer orbit takes ${f(gto)} m/s at the top (${f((rg-b.R)/1000)} km)`})}}
  if(rocket&&pid!=null){const R=JSON.parse(JSON.stringify(rocket));let blk=null;const w=n=>{if(isPay(n)&&n.pid===pid&&!blk){blk=n;n.pd=JSON.parse(JSON.stringify(d))}(n.c||[]).forEach(w)};if(R.root)w(R.root);
    if(blk){const r=newShip(R),F=r.parts.find(p=>p.on&&p.profF),P=r.parts.filter(p=>p.on&&p.dn.payOf&&!isAdapter(p.d)),o=P.filter(p=>!p.inFair);
      out.push(!F?{k:'fit',cl:'warn',t:'Rides in the open: no fairing over it on the rocket',fix:'a payload fairing under it'}
        :o.length?{k:'fit',cl:'bad',t:`${o.length} part${o.length>1?'s stick':' sticks'} out of the ${F.fl} m fairing`,fix:'a longer fairing (on the rocket), or fold it (wings and booms fold for launch)'}
        :{k:'fit',cl:'ok',t:`Fits the ${F.fl} m fairing, folded`})}}
  else out.push({k:'fit',cl:'ok',t:'The fairing fit is checked on the rocket that carries it'});
  return{rows:out,mass:s.mass/1000,cost:vesselCost(s.parts).cost}}
// the Docking preset (vehicle session, Q78): a docking head on the Orbiter's launcher, so the docking rows can be flown from
// presets. A port on top, a probe core with an onboard computer (Docking SAS needs one on a probe, v1.68) and a battery,
// two RCS rings and two gas bottles on the upper tank. Launch it twice, one as the target; or chase a satellite with a port.
// The head rides under a 2 m payload fairing, dropped in orbit as the last stage (vehicle, Q654, D56; PLAYTEST #185): Agena
// flew its cone under a shroud, Soyuz in a fairing. Bare, the port's flat face took the climb's full impact pressure: on the
// tests' climb (handAscent) 829 K at the port (its limit 1,300); covered, 290 K, the fairing's nose 520 K. A nose cone on the
// port (which can't be dropped) spent ~550 m/s less on that climb than bare. So a bare port is the player's choice in their
// own designs, with its own cost; a port still under its fairing can't latch (portsOf). The fairing up front left the upper
// stage unstable where it lights (31 km, 15 kPa: 7.2 kN·m to hold 5° off, more than its gimbal): a reaction wheel in the
// head, as the Beeper's, clears the warning. Wheel and fairing cost the upper stage ~340 m/s (329 m/s left in orbit, under
// Q474's 425), so it takes the Orbiter's Tank 1 t too: 502 m/s left on the same climb (bare it was 647), 81.1M (was 72.4M)
PRESETS.Docking=(()=>{const d=toV2(['port','core','ocomp','batt','rwheel','fair','t2','t1','petrel','dec','t8','fins','kestrel']),f=n=>n.k==='t2'?n:(n.c||[]).map(f).find(Boolean),h=f(d.root),
    fr=n=>n.k==='fair'?n:(n.c||[]).map(fr).find(Boolean);fr(d.root).fl=2;
  for(const y of[0.2,1.8])h.c.push({k:'rcs',at:{y,a:0,n:4,cy:0.1},c:[]});h.c.push({k:'gas',at:{y:1.0,a:Math.PI/4,n:2,cy:0.3},c:[]});return d})();
