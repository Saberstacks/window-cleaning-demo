import * as THREE from 'three';
import { Galaxy } from './galaxy.js';
import { LAYOUTS, solve, tipOf, kindOf, room, step } from './layout.js';
import { biz, current, start } from './ui.js';
import { makeCast, makeLights } from './cast.js';
import { reveal } from './reveal.js';
import { phoneLayout } from './phone.js';
import { createMoments } from './moments.js'; // MOMENTS 1
import { makeBlue } from './palette.js';
import { createTown } from './town.js'; // ORDER 1
import { PLOT, makeDeep } from './air.js';
import { createEarth } from './earth.js'; // the globe, its sun, the haze; where it stands: river-path.js
import { Current } from './current.js'; // RIVER: the one body of water, the sky behind it, golden stars

const $=id=>document.getElementById(id), stage=$('stage'), canvas=$('gl'), qs=new URLSearchParams(location.search);
const still=matchMedia('(prefers-reduced-motion:reduce)').matches, coarse=matchMedia('(pointer:coarse)').matches;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
let renderer; try{ renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); }catch(e){ noGL(); throw 0; }
function noGL(){ window.__finished?.(); start(); }
renderer.debug.checkShaderErrors=qs.has('debug');   // asking for error text costs 40 ms a shader
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1; renderer.setClearColor(0x000000,1); const blue=makeBlue(renderer);
let W=innerWidth,H=innerHeight,wide=W>=H,L,S,gal,cast; const DPR=coarse?Math.min(devicePixelRatio||1,2):Math.min(1.75,Math.max(1.3,devicePixelRatio||1));   /* plain screens are drawn finer than they are, so no edge is ever a stair */ let dpr=DPR;
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(36,1,.05,400), moments=createMoments({renderer,scene,cam,still,coarse,blue}), field=moments.water; // MOMENTS 2
const home={p:V(),q:new THREE.Quaternion()}, pose={p:V(),q:new THREE.Quaternion(),fov:36}; const flight=null;
const river=new Current({renderer,still,coarse}); blue.current=river; scene.add(river.back); const earth=createEarth({coarse,slug:biz.slug}); scene.add(earth.group); window.__v6river=river; const ptr={x:0,y:0,sx:0,sy:0,on:false,last:-99,down:null,speed:0}; let t=0; window.__v6={cam,renderer}; const town=window.__town=createTown({renderer,scene,cam,still,coarse,slug:biz.slug,van:()=>cast?.van.root}); // ORDER 2

let touch,kind,lost=false,wordsAt=0; const words=()=>wide?0:document.querySelector('.headline')?.getBoundingClientRect().bottom||0;   /* on a phone the picture hangs between the header and the headline: if those move, so does it */ function plan(){ wordsAt=words(); W=innerWidth;H=innerHeight; wide=W>=H; kind=kindOf(W,H); L=wide?LAYOUTS[kind]:phoneLayout(W,H,qs.get('layout')||kind); if(kind==='wide'&&W/H<1.6) L={...L,fov:2*Math.atan(Math.tan(L.fov*Math.PI/360)*1.6*H/W)*180/Math.PI};   /* a squarer window sees the whole 1440x900 picture, with sky above and below */ if(wide){ const G=room(W,H,kind); if(G) L=step(L,G,W,H); } S=solve(L,W/H); S.aside=L.aside; touch=Galaxy.prototype.driftCPU(tipOf(L),V(),10.2,true).add(wide?V(.065,-.07,0):V(0,-.03,0)); }
function build(){ plan(); sky(); }
const deep=makeDeep(); window.__v6.night={U:{uWarm:{value:1},uBeat:{value:0}}};   /* the house light: how warm it is, its slow beat (moments.js sets both, earth.js reads them) */ town.ready.then(()=>{ const c=town.centre(); if(c) earth.where(c.lat,c.lon); }).catch(e=>console.warn('town',e)); function plotLight(){ deep.set(S.cam,wide); earth.set(W,H,dpr); window.__v6.globe=earth; town.house=()=>earth.house(); town.place(); const P=wide?PLOT.wide:PLOT.tall; blue.sun(V(...P.sun,.5).unproject(S.cam).sub(S.cam.position), P.pool,P.air); }
function sky(){ river.layout(S,L); plotLight();
  if(gal){ scene.remove(gal.group); gal.group.traverse(o=>{ o.geometry?.dispose(); o.material?.dispose(); }); for(const k of Object.keys(gal)) if(k!=='uniforms') gal[k]=null; }
  const big=!coarse; gal=new Galaxy({count:+(qs.get('n')||(L.dust&&L.dust.count)||(big?210000:100000)),R:L.R,matrix:S.M,hubs:S.hubs,touch,gain:L.gain||1,half:V(...L.blade),...(L.dust?{inner:L.dust.inner,loose:L.dust.loose,cool:L.dust.cool}:{})}); scene.add(gal.group); blue.adopt(gal.group);
  size(); home.p.copy(S.cam.position); home.q.copy(S.cam.quaternion); pose.p.copy(home.p); pose.q.copy(home.q); pose.fov=L.fov; window.__v6.gal=gal; moments.sky(gal,L,S,wide,home.p,home.q); /* MOMENTS 3 */ }
function size(){ W=innerWidth;H=innerHeight; renderer.setPixelRatio(dpr); if(coarse&&canvas.width!==Math.floor(W*dpr)) canvas.height=1;   /* the old sharpness goes before the new one is asked for */ renderer.setSize(W,H,false); blue.size(); river.size(canvas.width,canvas.height,dpr); earth.set(W,H,dpr); cam.aspect=W/H; slide.fresh=true; cam.updateProjectionMatrix(); }
let turned=false; function refit(){ if(lost) return; if(!cast||!window.__v6.ready){ turned=true; return; } const old=kind; if(kindOf(innerWidth,innerHeight)!==old||Math.abs(innerWidth-W)>40){ moments.finish(); build(); cast.relayout(S,L,gal,wide); } else size(); }
addEventListener('resize',()=>{ if(/INPUT/.test(document.activeElement?.tagName||'')&&Math.abs(innerWidth-W)<40) return; refit(); });   // only the keyboard
// the graphics card was taken away (phones do this to tabs in the background): the finished picture stands in, and the page starts afresh when it comes back, unless someone is typing
canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); lost=true; window.__v6.lost=true; window.__finished?.(); }); canvas.addEventListener('webglcontextrestored',()=>{ const again=()=>{ if(window.__order&&__order.S.step!=='who'||document.getElementById('om')?.value) return setTimeout(again,1500); location.reload(); }; again(); });

// ---- Services and Reviews: the same sky. The lens slides aside, so he, his water and the van clear the words, and the Earth rolls in under them. vw: 0 = first screen, 1 = there
const AWAY={ wide:{ group:[336,14], globe:[1225,1262], turn:[40,-30] }, tall:{ group:[0,-50], globe:[-30,735], turn:[34,-20] } }; let vt=0, vw=0; const smooth=k=>k*k*k*(k*(k*6-15)+10);
function slide(dt){ const to=current()?1:0; if(vt===to&&vw===to&&!slide.fresh) return; slide.fresh=false; vt=still?to:to>vt?Math.min(to,vt+dt/1.5):Math.max(to,vt-dt/1.2); vw=smooth(vt); const k=river.P.k, A=wide?AWAY.wide:AWAY.tall, G=river.P.globe, mx=wide?Math.max(0,river.P.off.m)*.5+Math.max(0,1.6-W/H)*W*.3:0, gx=wide?Math.max(0,1.6-W/H)*W*.2:0;   /* a squarer window gives the words the room */ if(vw<=0){ cam.clearViewOffset(); earth.turn(0,0); earth.place(0,0); return; } earth.turn(A.turn[0]*vw,A.turn[1]*vw);
  cam.setViewOffset(W,H,-(A.group[0]*k+mx)*vw,-A.group[1]*k*vw,W,H); earth.place(wide?(A.globe[0]*k+river.P.off.m+mx+gx-G.x)*vw:(W*.5+A.globe[0]*k-G.x)*vw, wide?(A.globe[1]*k+river.P.off.y-G.y)*vw:(H*.39+A.globe[1]*k*.9-G.y)*vw); }
addEventListener('place',e=>{ if(!window.__v6.ready||lost) return; slide.fresh=true; if(e.detail.id==='reviews') river.praise(biz.reviews|0||90); if(still&&!e.detail.instant){ $('dip').classList.add('on'); setTimeout(()=>{ $('dip').classList.remove('on'); dirty=true; },230); } });

// ---- pointer
const setP=e=>{ ptr.x=e.clientX/W*2-1; ptr.y=1-e.clientY/H*2; ptr.on=true; ptr.last=t; };
addEventListener('pointermove',setP,{passive:true}); addEventListener('pointerdown',e=>{ setP(e); ptr.down=[e.clientX,e.clientY]; if(e.pointerType==='touch') field.rest(0); },{passive:true});
canvas.addEventListener('click',()=>{});   // marks the sky as tappable, or phones hand a tap on the van to the nearest label
addEventListener('pointerup',e=>{ if(ptr.down&&e.target===canvas&&Math.hypot(e.clientX-ptr.down[0],e.clientY-ptr.down[1])<9){ const r=new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(ptr.x,ptr.y),cam); const i=gal.nearestToRay(r.ray); if(i>=0&&!current()) gal.pulseNode(i,t,1.4); } if(e.pointerType==='touch'){ ptr.on=false; field.rest(0);} },{passive:true});
document.addEventListener('pointerleave',()=>{ ptr.on=false; field.rest(0); });
// ---- frame
const tmp=V(); let dirty=true, frames=0, slow=0;
function project(v){ tmp.copy(v).project(cam); return tmp; }
function frame(dt){ if(!still) t+=dt;   /* asked for less motion: the picture's clock stands */ const k=1-Math.exp(-dt*3.2); ptr.sx+=((ptr.on?ptr.x:0)-ptr.sx)*k; ptr.sy+=((ptr.on?ptr.y:0)-ptr.sy)*k;
  const amp=still?0:1-.6*vw;
  cam.position.copy(pose.p); cam.quaternion.copy(pose.q); cam.fov=pose.fov; cam.translateX((ptr.sx*(wide?.17:.10)+Math.sin(t*.13)*(wide?.16:.06))*amp); cam.translateY((ptr.sy*(wide?.13:.10)+Math.sin(t*.17+1)*(wide?.10:.05))*amp); cam.rotateY(ptr.sx*.012*amp); cam.rotateX(-ptr.sy*.008*amp); slide(dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const u=gal.uniforms, qz=current()?(wide?[[-.62,-.25,.95,1.25]]:[[0,-.6,1.8,1.0]]):L.quiet; for(let i=0;i<3;i++){ const z=qz[i]; const tgt=z?1:0; if(z) u.uQuiet.value[i].lerp(new THREE.Vector4(...z),frames<2?1:k*1.4); u.uQuietA.value[i]+=(tgt*(current()?.975:.93)-u.uQuietA.value[i])*(frames<2?1:k*1.4); }
  const asp=W/H; const age=t-ptr.last; if(ptr.on&&age<.5) field.stir(0,ptr.x,ptr.y,1.15,wide?.13:.10,.9); else if(ptr.on) field.stir(0,ptr.x,ptr.y,.5,wide?.11:.09,.12);
  cast.update({t,dt,cam,ptr,gal,field,project,still,pose,flight,view:current()});
  town.steer(dt); /* ORDER 3 */ u.uField.value=field.step(Math.min(dt,.033),asp); gal.update(t,cam,dpr,H);
  blue.dawn=deep.step(gal); blue.mood(true,Math.min(1,dt*3));
  { const [a,b,y]=river.P.lip; river.lipK=moments.opening?0:Math.min(1,(river.lipK??0)+dt*.9); blue.lip(a/W,b/W,1-(y+(1-river.lipK)*H*.09)/H);   /* while the van rides in, all the water is behind him */ } river.step(dt,!current()&&!town.state.want,!town.state.want,current()==='reviews'); earth.U.uDawn.value=blue.dawn??1; earth.step(dt,t,true); if(!(frames%8)&&vw<=0&&!town.state.want&&town.state.dive<.001&&town.rest){ const h=earth.house(); town.rest.x=h.x; town.rest.y=h.y; } cast.stamp(cam); blue.render(scene,cam); town.render(dt,{hidden:!!current()||vw>.02||/opening|playing/.test(html.className)&&!moments.lead}); /* ORDER 4 */ frames++; }
let prev=0, acc=0, n60=0; function loop(now){ if(lost) return; requestAnimationFrame(loop); if(document.hidden){ prev=now; return; } const dt=Math.min(.05,(now-prev)/1000||.016); prev=now; frame(dt);
  // slow machine: give up sharpness first, stars last, and keep the sky as bright as it was
  if(frames>40){ acc+=dt; if(++n60===90){ const ms=acc/90*1000; if(ms>28&&slow<3){ slow++; if(slow<3) dpr=Math.max(1,dpr*.8); else { gal.dust.geometry.setDrawRange(0,gal.dustCount*.6|0); gal.uniforms.uGain.value=(L.gain||1)*1.25; } size(); } acc=0;n60=0; } } }
// ---- opening: do all the slow work behind the picture, then either play the opening (moments.js, once per visit) or let the still picture settle into the live one (reveal.js)
const T0=6; function warm(n){ for(let i=0;i<n;i++){ t+=.033; cast.update({t,dt:.033,cam,ptr,gal,field,project,still,pose,flight,view:current()}); gal.uniforms.uField.value=field.step(.033,W/H); } }
const html=document.documentElement, mark=n=>performance.mark(n), got=(p,n)=>p.then(()=>mark(n));
// the first real draw of a shader costs more than compiling it, so every group is drawn once behind the picture as soon as it is ready
function draft(o){ const mine=new Set(), was=[]; o.traverse(x=>mine.add(x)); scene.traverse(x=>{ if(x.material&&!mine.has(x)){ was.push([x,x.layers.mask]); x.layers.mask=0; } }); blue.render(scene,cam); was.forEach(([x,m])=>x.layers.mask=m); }      // by layer, not by hiding: hidden lamps would change every shader
const ready=o=>blue.warmUp(scene,cam,o).then(()=>{ if(!window.__v6.ready) draft(o); });
(async()=>{ mark('go'); plan(); size(); cam.position.copy(S.cam.position); cam.quaternion.copy(S.cam.quaternion); cam.fov=L.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const lights=makeLights({scene,L,coarse}); mark('worlds'); const jobs=[], water=got(field.warmUp(W/H),'water shaders'); await new Promise(r=>setTimeout(r)); sky(); mark('stars'); moments.rehearse(true); jobs.push(got(ready(gal.group),'sky shaders')); jobs.push(river.warmUp(cam),ready(earth.group),ready(river.back),earth.ready); for(const o of scene.children) if(o.material&&o.visible) jobs.push(ready(o));      // the graphics card compiles these while the models are still on their way
  cast=await makeCast({scene,renderer,S,L,gal,wide,biz,V,still,cam,coarse,slim:qs.get('slim')!=='0',worlds:lights}); if(Math.abs(words()-wordsAt)>3){ build(); cast.relayout(S,L,gal,wide); } renderer.__pmrem?.dispose(); renderer.__pmrem=null; mark('cast');
  blue.adopt(cast.root); window.__v6.blue=blue; blue.face=cast.avatar.film; moments.meet(cast); /* MOMENTS 5 */ Object.assign(window.__v6,{moments,frame,cast,slow:()=>slow,layout:()=>L}); start(); t=T0-1.65; for(const o of [cast.van.root,cast.avatar.root,cast.stroke.group]) jobs.push(ready(o)); got(Promise.all(jobs),'model shaders');
  await Promise.race([water,new Promise(r=>setTimeout(r,12000))]); if(!still) warm(50); t=T0-.016; cast.update({t,dt:.016,cam,ptr,gal,field,project,still,pose,flight,view:current()}); moments.prepare(); mark('warm');
  await Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,15000))]); mark('shaders'); moments.rehearse(false); t=T0-.016; if(qs.has('poster')&&!qs.has('layout')) cast.van.root.traverse(o=>{ if(/^telPanel/.test(o.name)) o.visible=false; if(o.isMesh&&/^namePanel/.test(o.name)){ o.material.map=null; o.material.needsUpdate=true; } });   // the first picture is shared by every business, so no name on it
  window.__v6.ready=true; if(current()){ vt=.9999; if(current()==='reviews') river.praise(biz.reviews|0||90); } frame(.016); moments.open(); /* MOMENTS 6 */ frame(0); mark('live');
  if(qs.has('poster')){ $('poster').remove(); stage.classList.add('live'); window.__ready=true; return; }
  reveal({stage,still,view:current()}); requestAnimationFrame(n=>{ prev=n; loop(n); }); if(turned) refit(); })().catch(e=>{ console.error(e); window.__finished?.(); });
