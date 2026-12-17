// Everything that happens over time: the opening stroke, the water under the hand, the cleaner's attention, the breath, the van's pass.
// The still picture belongs to the other files. With every moment at rest this module multiplies by one and adds zero.
import * as THREE from 'three';
import { Water } from './moments-water.js';
import { teach, teachStroke } from './moments-sky.js';
import { common } from './glsl.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ss=(a,b,x)=>{ x=cl((x-a)/(b-a)); return x*x*(3-2*x); }, mix=(a,b,k)=>a+(b-a)*k;
const outC=k=>1-Math.pow(1-cl(k),3), inOut=k=>{ k=cl(k); return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2; };
const rnd=(s=1)=>()=>{ s=(s*16807)%2147483647; return s/2147483647; };
const zAx=V(0,0,1);

// the stroke: where the blade is on screen (ndc) and how far from the lens. It ends on the approved pose, travelling up.
const STROKE={ wide:[[-.75,-.20,30],[-.62,-.13,25],[-.50,.02,19],[-.38,.22,14],[-.25,.42,10],[-.12,.60,7.6],[-.04,.74,6.6]] };   // he comes up out of the deep where the rivers pour down, and climbs the way the water will lie: it unrolls behind his blade. Phone: lastPull()
let T0=.55, T1=2.35, END=4.0, RA=.28, RB=1.75;                                      // the blade starts, the blade is home, the approved picture; RA-RB: the rivers race in
const FROM={ wide:[.19,.655,36], tall:[.20,.452,26] };              // where the van first appears: part of the frame (x, y) and distance from the lens. On the ribbon of vanstreak.js, just under the water's tail
let tS=1.6, tV=1.9, tH=2.95;                                      // OPENING, one movement: the water's stars run into the ribbon (tS), the van rides in on it (tV), the ribbon reaches the town (tH); then streets, house light, thread, first point, Start
const PULSE=10, beat=(c,on)=>document.documentElement.classList.toggle(c,!!on);   // seconds between the slow pulses that travel the whole path at rest
const BREATH=9;                                                    // seconds: one breath of the galaxy

export function createMoments({renderer,scene,cam,still,coarse,blue}){
  const water=new Water(renderer,coarse,still), U={ mMap:{value:null},mOp:{value:99},mFront:{value:1e3},mBr:{value:new THREE.Vector4()},mTan:{value:.3},mAsp:{value:1},mRib:{value:-1}, mSleep:{value:.17} };   // mSleep: how bright the sky is before he wakes it
  let gal=null,L=null,S=null,wide=true,cast=null,t=0,op=null,after=-1,ptr={x:0,y:0,on:false,last:-99},view=null,flying=false; const homeP=V(),homeQ=new THREE.Quaternion(),html=document.documentElement;

  // ---------------------------------------------------------------- comets: light that runs along the real links to a planet
  const CN=4,CP=coarse?70:110, cq=new Float32Array(CN*CP*3), ca=new Float32Array(CN*CP*2), cg=new THREE.BufferGeometry(); cg.setAttribute('position',new THREE.BufferAttribute(cq,3)); cg.setAttribute('aA',new THREE.BufferAttribute(ca,2));
  const comets=[], R=rnd(77), jit=Array.from({length:CP},()=>[R()-.5,R()-.5,R()-.5,R()]), glowP=[0,0,0,0,0];
  const cU={uT:{value:0},uPx:{value:900},uDpr:{value:1}}, cPts=new THREE.Points(cg,new THREE.ShaderMaterial({uniforms:cU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:common+`attribute vec2 aA; varying vec3 vC; void main(){ vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vC=ramp(.45+.5*min(aA.x,1.))*aA.x*1.6; gl_PointSize=aA.x<=.003?0.:clamp(uPx*aA.y/max(-mv.z,.2),1.6*uDpr,15.*uDpr); }`,
    fragmentShader:`varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=(1.-smoothstep(.1,.45,d))+.30*exp(-d*d*5.)*(1.-smoothstep(.7,1.,d)); gl_FragColor=vec4(vC*a,1.); }`})); cPts.frustumCulled=false; cPts.renderOrder=7; scene.add(cPts);
  let linkOf=null; const tmp=V(), tmp2=V();
  function route(from,h){ const D=gal.dist[1+h], out=[from]; let u=from, guard=0; while(D[u]>1e-3&&guard++<80){ let b=-1; for(const [v,w] of gal.N[u].adj) if(Math.abs(D[v]+w-D[u])<1e-2&&(b<0||D[v]<D[b])) b=v; if(b<0) break; out.push(b); u=b; } return out; }
  function comet(from,h,{dur=1.1,power=1,fixed=false}={}){
    const r=route(from,h); if(r.length<2) return false; const P=[];
    for(let i=0;i<r.length-1;i++){ const e=linkOf.get(r[i]+'_'+r[i+1]), a=gal.N[r[i]].p, b=gal.N[r[i+1]].p, n=Math.max(3,Math.min(40,Math.ceil(a.distanceTo(b)/1.2))); for(let k=i?1:0;k<=n;k++){ const f=k/n, p=a.clone().lerp(b,f); if(e&&e.sag) p.addScaledVector(upAx,-e.sag*4*f*(1-f)); P.push(p); } }
    const c=[0]; for(let i=1;i<P.length;i++){ const a=tmp.copy(P[i-1]).project(cam), b=tmp2.copy(P[i]).project(cam); c.push(c[i-1]+Math.min(.5,Math.hypot((a.x-b.x)*cam.aspect,a.y-b.y))+1e-4); }
    const len=c[c.length-1]; if(comets.length>=CN) comets.shift(); comets.push({P,c,len,h,t:0,dur:fixed?dur:dur*cl(.55+len*.5,.7,1.5),power,hit:false}); return true; }
  function runComets(dt){ for(let k=0;k<CN;k++){ const C=comets[k]; if(!C){ for(let j=0;j<CP;j++) ca[(k*CP+j)*2]=0; continue; }
      C.t+=dt; const e=C.t/C.dur, head=C.len*(e<1?ss(0,1,e)*.55+e*.45:1+(e-1)*.9); if(e>=1&&!C.hit){ C.hit=true; glowP[C.h]=Math.min(1.2,glowP[C.h]+C.power); gal.pulse(1+C.h,t,.75*C.power,13,3.2); }
      const tail=Math.min(.62,C.len*.75+.1);
      for(let j=0;j<CP;j++){ const i=k*CP+j, q=j/(CP-1), s=head-tail*Math.pow(q,1.35); if(s<0||s>C.len){ ca[i*2]=0; continue; } let lo=0,hi=C.c.length-1; while(hi-lo>1){ const m=(lo+hi)>>1; C.c[m]<=s?lo=m:hi=m; }
        tmp.copy(C.P[lo]).lerp(C.P[hi],(s-C.c[lo])/(C.c[hi]-C.c[lo]||1)); gal.driftCPU(tmp,tmp2,t); const z=tmp2.distanceTo(cam.position), w=z*.0034*Math.pow(q,.6), J=jit[j]; tmp2.x+=J[0]*w; tmp2.y+=J[1]*w; tmp2.z+=J[2]*w; tmp2.toArray(cq,i*3);
        ca[i*2]=C.power*Math.pow(1-q,1.5)*(.55+.45*J[3])*(q<.02?1.5:.9); ca[i*2+1]=z*(q<.02?.0092:.0020+.0034*J[3]*(1-q)); } }
    for(let k=comets.length;k--;) if(comets[k].t>comets[k].dur*1.9) comets.splice(k,1); cPts.visible=comets.length>0; if(cPts.visible) cg.attributes.position.needsUpdate=cg.attributes.aA.needsUpdate=true; }
  const upAx=V(0,1,0), ray=new THREE.Raycaster(), thread=()=>window.__town?.scene?.children.find(o=>o.material?.uniforms?.uRest), nightU=()=>window.__v6?.night?.U;
  function send(power){ ray.setFromCamera(new THREE.Vector2(ptr.x,ptr.y),cam); const n=gal.nearestToRay(ray.ray); if(n<0) return; let h=0; for(let i=1;i<5;i++) if(gal.dist[1+i][n]<gal.dist[1+h][n]) h=i; comet(n,h,{dur:1,power}); water.hand.travel=0; sent=t; } let sent=-9;

  // ---------------------------------------------------------------- the path of the blade
  // phone: the same climb, up the stations of his own water (phone.js)
  const lastPull=L=>{ const {W,H,pts:r}=L.stroke; return [[7,.0,24],[6,.2,20],[5,.3,15.5],[4,.35,12],[3,.35,9.6],[2,.25,8],[1,.1,6.9]].map(([i,f,d])=>{ const a=r[i], b=r[i+1]; return [(a[0]+(b[0]-a[0])*f)/W*2-1, 1-(a[1]+(b[1]-a[1])*f)/H*2, d]; }); };
  let way=null,film=null; const half=V(.54,0,0), restTip=V(), O={p:V(),a:0};
  function makeWay(){ const pts=wide||!L.stroke?STROKE[wide?'wide':'tall']:lastPull(L), N=160, C=new THREE.PerspectiveCamera(L.fov,S.cam.aspect,.05,400); C.position.copy(homeP); C.quaternion.copy(homeQ); C.updateMatrixWorld(); C.updateProjectionMatrix(); const asp=C.aspect, fw=C.getWorldDirection(V()), n=restTip.clone().project(C), dz=restTip.clone().sub(homeP).dot(fw);
    const cv=new THREE.CatmullRomCurve3([...pts.map(p=>V(p[0]*asp,p[1],Math.log(p[2]))),V(n.x*asp,n.y,Math.log(dz))],false,'centripetal'), p=[],w=[],len=[0];
    for(let i=0;i<=N;i++){ p.push(cv.getPoint(i/N)); if(i) len.push(len[i-1]+Math.hypot(p[i].x-p[i-1].x,p[i].y-p[i-1].y)); const q=p[i], d=V(q.x/asp,q.y,.5).unproject(C).sub(homeP).normalize(); w.push(homeP.clone().addScaledVector(d,Math.exp(q.z)/d.dot(fw))); }
    const ang=p.map((_,i)=>{ const a=p[Math.max(0,i-2)],b=p[Math.min(N,i+2)]; return Math.atan2(b.y-a.y,b.x-a.x)-Math.PI/2; }); for(let i=N;i--;){ while(ang[i]-ang[i+1]>Math.PI) ang[i]-=2*Math.PI; while(ang[i]-ang[i+1]<-Math.PI) ang[i]+=2*Math.PI; } const turns=Math.round(ang[N]/6.2832)*6.2832, end=ang[N]-turns;
    way={p,w,len,ang:ang.map((a,i)=>(a-turns-end*ss(.6,1,i/N))*.55),N,asp,C}; }
  const strokeK=tau=>{ const k=cl((tau-T0)/(T1-T0)), a=.18, b=.46, v=1/(a/2+(1-a-b)+b/2.6); return k<a?v*k*k/(2*a):k<1-b?v*(k-a/2):1-v*b/2.6*Math.pow((1-k)/b,2.6); };   // a slow start, a long glide home
  function at(tau,o){ const s=strokeK(tau)*way.len[way.N]; let lo=0,hi=way.N; while(hi-lo>1){ const m=(lo+hi)>>1; way.len[m]<=s?lo=m:hi=m; } const f=(s-way.len[lo])/(way.len[hi]-way.len[lo]||1); o.p.copy(way.w[lo]).lerp(way.w[hi],f); o.a=mix(way.ang[lo],way.ang[hi],f); return o; }
  function bladeAt(tau,a,b){ at(tau,O); const h=half.clone().applyAxisAngle(zAx,O.a); a.copy(O.p).sub(h); b.copy(O.p).add(h); }

  const lens=(c,T)=>{ c.translateZ(-.3*(1-ss(0,END-.5,T))); c.rotateZ((wide?.045:-.04)*(1-inOut(T/(END-.35)))); c.updateMatrixWorld(); };   // the camera rolls level as he comes home

  // the film of water the blade leaves: specks that start on the rubber and fall away into the sky
  const fU={uCam:{value:V()}};
  function makeFilm(FN,T0,T1,bladeAt,long=1,gain=1){ const P=new Float32Array(FN*3),A=new Float32Array(FN*4),D=new Float32Array(FN*3), r=rnd(5), NL=46, th=Array.from({length:NL},()=>[r(),.25+.75*r()*r()]), a=V(),b=V(),p=V(),a2=V(),b2=V(),w=V();
    for(let i=0;i<FN;i++){ const x=1-Math.pow(1-r()*.97,.62), tb=T0+(T1-T0)*x; bladeAt(tb,a,b); bladeAt(tb-.02,a2,b2); const q=r()*NL|0, e=r(), s=e<.10?r()*.012:e<.20?1-r()*.012:e<.82?cl(th[q][0]+(r()-.5)*.006):r(), hot=e<.20?.8:e<.82?th[q][1]:.35; p.copy(a).lerp(b,s).toArray(P,i*3); w.copy(a).sub(a2).multiplyScalar(50*(.04+.10*r())); w.x+=(r()-.5)*.03; w.y+=(r()-.5)*.03; w.z+=(r()-.5)*.03; w.toArray(D,i*3); A.set([tb,r(),hot*gain,(.5+1.1*r())*(1-.45*x)*long],i*4); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('aV',new THREE.BufferAttribute(D,3)); g.setAttribute('aQ',new THREE.BufferAttribute(A,4));
    const film=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{...gal.uniforms,uTau:{value:0},uCam:fU.uCam},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:common+`uniform float uTau; uniform vec3 uCam; attribute vec3 aV; attribute vec4 aQ; varying vec3 vC; void main(){ float a=uTau-aQ.x, L=aQ.w; if(a<0.||a>L){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; vC=vec3(0.); return; } float k=a/L; vec3 p=position+aV*(1.-exp(-a*1.7))*.9; p+=.055*a*a*vec3(sin(p.y*7.+a*2.+aQ.y*6.),sin(p.x*6.-a*1.7+aQ.y*9.),sin(p.x*5.+p.y*4.)); p=uCam+(p-uCam)*(1.+1.9*k*k);
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float z=-mv.z; float px=uPx*(.0013+.0030*pow(aQ.y,14.))/max(z,.2)*2.; gl_PointSize=clamp(px,1.1*uDpr,3.*uDpr); float h=.34+.42*exp(-a*5.)+.28*pow(aQ.y,9.); vec3 c=ramp(min(h,.95)); vC=c*aQ.z*(.42+.9*exp(-a*5.)+.6*pow(aQ.y,14.))*(1.-smoothstep(.45,1.,k))*min(1.,px*px/(1.4*uDpr*uDpr)+.12)*smoothstep(0.,.03,a); }`,
      fragmentShader:`varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*(1.-smoothstep(.35,1.05,d)),1.); }`})); film.frustumCulled=false; film.renderOrder=6; scene.add(film); blue.adopt(film); return film; }

  // when the light reaches every part of the screen, and from which point of the stroke it came
  function makeMap(){ const asp=way.asp, h=coarse?84:100, w=Math.max(40,Math.round(h*asp)), d=new Uint16Array(w*h*4), K=coarse?110:150, sg=[], a=V(),b=V(), hf=THREE.DataUtils.toHalfFloat; for(let k=0;k<=K;k++){ const tau=T0+(T1-T0)*k/K, C=way.C.clone(); lens(C,tau); C.matrixWorldInverse.copy(C.matrixWorld).invert(); bladeAt(tau,a,b); a.project(C); b.project(C); const q=[a.x*asp*.5,a.y*.5,b.x*asp*.5,b.y*.5,tau,0,0], l=sg[k-1]; if(l){ const x=q[0]+q[2]-l[0]-l[2],y=q[1]+q[3]-l[1]-l[3],m=Math.hypot(x,y)||1; l[5]=q[5]=x/m; l[6]=q[6]=y/m; } sg.push(q); }
    const f=(x,y,o)=>{ let best=1e9,vx=0,vy=0; for(let i=0;i<sg.length;i++){ const s=sg[i], ex=s[2]-s[0],ey=s[3]-s[1], q=Math.min(1,Math.max(0,((x-s[0])*ex+(y-s[1])*ey)/(ex*ex+ey*ey))), dx=s[0]+ex*q-x, dy=s[1]+ey*q-y, r=Math.sqrt(dx*dx+dy*dy), T=s[4]+r/(.36+.62*r)*(1+1.5*Math.max(0,-(dx*s[5]+dy*s[6])/(r+1e-4))); if(T<best){ best=T; vx=dx; vy=dy; } } const r=Math.hypot(vx,vy), k=Math.min(1,.30/Math.max(r,1e-4))*.62*ss(.006,.05,r); o[0]=Math.min(best,END-1); o[1]=vx*k; o[2]=vy*k; return o; };
    const o=[0,0,0], one=hf(1), F=[0,1,2].map(()=>new Float32Array(w*h)); for(let j=0;j<h;j++) for(let i=0;i<w;i++){ f(((i+.5)/w-.5)*asp,(j+.5)/h-.5,o); for(let c=0;c<3;c++) F[c][j*w+i]=o[c]; }
    const soft=(a,r)=>{ const b=new Float32Array(a.length); for(const [n,m,s1,s2] of [[h,w,1,w],[w,h,w,1]]){ for(let y=0;y<n;y++){ let u=0; const at=x=>a[cl(x,0,m-1)*s1+y*s2]; for(let x=-r;x<=r;x++) u+=at(x); for(let x=0;x<m;x++){ b[x*s1+y*s2]=u/(2*r+1); u+=at(x+r+1)-at(x-r); } } a.set(b); } }; for(const c of [1,2]){ soft(F[c],3); soft(F[c],3); }      // no seams where the nearest point of the stroke jumps
    for(let i=0;i<w*h;i++) d.set([hf(F[0][i]),hf(F[1][i]),hf(F[2][i]),one],i*4);
    const tx=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.HalfFloatType); tx.minFilter=tx.magFilter=THREE.LinearFilter; tx.needsUpdate=true; U.mMap.value=tx;
  }

  // ---------------------------------------------------------------- the sky is taught once, whenever it is rebuilt
  function sky(g,l,s,w,hp,hq){ gal=g; L=l; S=s; wide=w; homeP.copy(hp); homeQ.copy(hq); upAx.set(0,1,0).transformDirection(s.M); Object.assign(gal.uniforms,U); for(const o of [gal.dust,gal.nodes,gal.links,gal.beads,gal.near]) if(o) teach(o.material,U);
    linkOf=new Map(); for(const k of gal.L){ linkOf.set(k.a+'_'+k.b,k); linkOf.set(k.b+'_'+k.a,k); } comets.length=0; blue.adopt(cPts); const tap=gal.pulseNode.bind(gal); gal.pulseNode=(n,at,k)=>tap(n,at,k*.5); if(op) finish(); }      // a tap is a ripple, not a flash

  // ---------------------------------------------------------------- the cleaner
  const man={look:0,lookV:0,wave:-1,waveW:0,reach:0,aim:V(),gaze:V()}, GLANCE=.34, THREEQ=1.02, AHEAD=1.17; let metal=[],AV=null,B=null,waveT=null,lights=null,vanMats=null,key0=null; const rL=V(),rR=V(),rH=V(); const fwd=V(0,0,1), restQ=new THREE.Quaternion();
  const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),qi=new THREE.Quaternion(),v1=V(),v2=V(),v3=V();
  const turn=(bone,from,to,limit,k)=>{ q3.setFromUnitVectors(from,to); const a=2*Math.acos(Math.min(1,Math.abs(q3.w))); if(a<1e-4||k<=0) return; q2.copy(qi).slerp(q3,Math.min(1,limit/a)*k); bone.parent.getWorldQuaternion(q1); bone.quaternion.premultiply(q1.clone().invert().multiply(q2).multiply(q1)); bone.updateWorldMatrix(false,true); };
  const tilt=(bone,axis,a)=>{ if(!bone) return; bone.parent.getWorldQuaternion(q1); q2.setFromAxisAngle(axis,a); bone.quaternion.premultiply(q1.clone().invert().multiply(q2).multiply(q1)); };
  function meet(c){ cast=c; scene.children.forEach(o=>{ if(o.isLineSegments&&o.material.isLineBasicMaterial) o.material.opacity=0; });      // no straight lines to the cursor: the water does the talking
    if(still) return; { const th=thread(); if(th&&!th.material.uniforms.mRun){ const m=th.material; m.uniforms.mRun={value:2}; m.uniforms.mPulse={value:-9}; m.fragmentShader=m.fragmentShader.replace('varying vec2 q;','varying vec2 q; uniform float mRun,mPulse;').replace('*ends*','*ends*smoothstep(.96-mRun,1.02-mRun,q.x)*(1.+2.4*exp(-pow((q.x-1.+mRun)*9.,2.))+2.6*exp(-pow((q.x-mPulse)*7.,2.)))*'); m.needsUpdate=true; } }   // mRun: how far the thread has run down from the house light; mPulse: the slow pulse
    AV=c.avatar; B=AV.A.bones; const g=AV.A.gltf, ex=g.asset?.extras||{}; fwd.set(...(ex.headForward||[0,0,1])).normalize(); if(c.stroke){ teachStroke(c.stroke,U); const su=c.stroke.update.bind(c.stroke); c.stroke.update=o=>{ if(!op) return su(o); su({...o,left:rL,right:rR,hand:rH,home:true,fill:op.fill,glow:2.4*(1-strokeK(op.t))}); c.stroke.wu.uL.value.copy(o.left); c.stroke.wu.uR.value.copy(o.right); }; }   // while he flies, the ribbon stays where it will end
    const clip=g.animations.find(a=>a.name==='wave'); if(clip){ waveT=clip.tracks.filter(k=>/^(Clavicle_L|Shoulder_L|UpperArm\w*_L|Forearm\w*_L|Hand_L|Thumb\d_L|Index\d_L|Middle\d_L|Ring\d_L|Little\d_L)\.quaternion/.test(k.name)).map(k=>({b:B[k.name.split('.')[0]],i:k.createInterpolant()})).filter(x=>x.b); waveT.dur=clip.duration; }
    metal=[]; AV.A.group.traverse(o=>{ if(o.isMesh&&/^(handle|blade_steel)$/.test(o.material.name)) metal.push(o.material); });
    lights=[]; c.root.traverse(o=>{ if(o.isLight&&o!==c.key&&o!==c.rim) lights.push({o,i:o.intensity,touch:o.isPointLight&&Math.abs(o.distance-3.2)<.01}); }); key0={i:c.key.intensity,rim:c.rim.intensity,env:scene.environmentIntensity};
    vanMats=[]; const seen=new Set(); c.van.root.traverse(o=>{ if((o.isMesh||o.isSprite)&&!seen.has(o.material)){ seen.add(o.material); const m=o.material; vanMats.push({m,c:m.color?.clone(),e:m.emissiveIntensity,v:m.envMapIntensity}); } });
    let beats=0; Object.defineProperty(AV,'done',{get:()=>op||after<9||beats%3!==0,set(v){ if(!v) beats++; },configurable:true});      // he still touches the sky, but only every third beat: silences between
    const up=AV.update.bind(AV), cu=c.update.bind(c); AV.update=o=>person(o,up); c.update=x=>{ before(x); cu(x); behind(x); }; }

  function person(o,up){ const root=AV.root, dt=o.dt, H=water.hand;
    const alive=ptr.on&&t-ptr.last<1.3, vanBy=!!pass&&pass.t>.7&&pass.t<4.6&&!op;      // a hand that moves, or the van going by: otherwise he minds his work
    if(man.wave>=0&&(man.wave+=dt)>3.1) man.wave=-1; const wv=man.wave>=0&&man.wave<2.7; man.waveW+=((wv?1:0)-man.waveW)*(1-Math.exp(-dt*(wv?8.5:3.4)));
    const wl=!op&&!flying&&!view&&(alive||vanBy||wv)?1:0, w=wl?3.4:2.6; man.lookV+=(w*w*(wl-man.look)-2*w*man.lookV)*dt; man.look+=man.lookV*dt;            // a critically damped spring, so the head has weight and never overshoots
    if(AV.done&&!op) o.touching=0; if(op||!alive||man.waveW>.3) o.aim=null; if(op) o.wipe=0;
    if(op){ at(op.t,O); root.quaternion.copy(restQ).premultiply(q1.setFromAxisAngle(zAx,O.a)); o.touch=o.touch.clone().add(O.p).sub(restTip); o.touching=0; }
    if(vanBy) o.aim=vp;
    up(o); if(!B.Head) return; const keep=B.ToolTip.getWorldPosition(v3).clone();
    const ph=t*6.2832/(BREATH/2), br=Math.sin(ph), X=V(1,0,0).applyQuaternion(root.quaternion), Z=V(0,0,1).applyQuaternion(root.quaternion); tilt(B.Spine3,X,-.018*br); tilt(B.Clavicle_L,Z,.028*br); tilt(B.Head,X,.016*Math.sin(ph-.6));   // ribs open, shoulder lifts, head follows
    if(man.waveW>.002&&waveT){ const tt=(Math.max(0,man.wave)+.25)%waveT.dur, k=ss(0,1,man.waveW); for(const x of waveT){ const r=x.i.evaluate(tt); q1.set(r[0],r[1],r[2],r[3]).normalize(); x.b.quaternion.slerp(q1,k); } cam.getWorldDirection(v2); B.Forearm_L.updateWorldMatrix(true,false); const s=Math.sin(tt*6.2832*1.35-.6); tilt(B.Forearm_L,v2.clone(),k*(.34*s-.10)); tilt(B.Hand_L,v2.clone(),k*.22*Math.sin(tt*6.2832*1.35-1.3)); }      // a real wave, from the elbow, hand trailing
    man.reach+=((o.aim?1:0)-man.reach)*(1-Math.exp(-dt*3)); if(o.aim) man.aim.lerp(o.aim,man.reach<.05?1:1-Math.exp(-dt*5));
    if(man.reach>.01){ root.updateMatrixWorld(true); for(const [n,lim,k] of [['UpperArm_L',.5,.8],['Forearm_L',.35,.6]]){ const b=B[n]; b.getWorldPosition(v1); v2.copy(man.aim).sub(v1).normalize(); B.HandTip_L.getWorldPosition(v3).sub(v1).normalize(); turn(b,v3.clone(),v2.clone(),lim,k*man.reach); } }
    root.updateMatrixWorld(true);
    if(wl) man.gaze.lerp(wv?cam.position:o.aim||man.gaze,man.look<.04?1:1-Math.exp(-dt*3.2));
    { // a glance: the neck and the head share a small turn away from his reach, and the face stays at least a three-quarter view from the lens
      B.Head.getWorldPosition(v1); const f=fwd.clone().applyQuaternion(B.Head.getWorldQuaternion(q1)).normalize(), g=man.gaze.clone().sub(v1).normalize(), c=cam.position.clone().sub(v1).normalize(); q3.setFromUnitVectors(f,g); const a=2*Math.acos(Math.min(1,Math.abs(q3.w))), k=cl(man.look), most=GLANCE*(1-Math.exp(-a/GLANCE)); g.copy(f).applyQuaternion(q2.copy(qi).slerp(q3,a>1e-4?k*most/a:0));
      const e=g.angleTo(c), lim=mix(AHEAD,THREEQ,k); if(e<lim){ q3.setFromAxisAngle(v2.crossVectors(c,g).normalize(),lim-e); g.applyQuaternion(q3); }
      for(const [n,s] of [['Neck1',.25],['Neck2',.33],['Head',1]]) if(B[n]){ v2.copy(fwd).applyQuaternion(B.Head.getWorldQuaternion(q1)).normalize(); turn(B[n],v2.clone(),g,1,s); } }
    root.updateMatrixWorld(true); root.position.add(keep.sub(B.ToolTip.getWorldPosition(v3))); root.updateMatrixWorld(true); }

  // ---------------------------------------------------------------- every frame, before and after the cast moves
  function before(x){ t=x.t; ptr=x.ptr; view=x.view; flying=!!x.flight; const dt=x.dt, g=gal.uniforms; U.mTan.value=Math.tan(cam.fov*Math.PI/360); U.mAsp.value=cam.aspect; cU.uPx.value=g.uPx.value; cU.uDpr.value=g.uDpr.value; fU.uCam.value.copy(cam.position);
    if(op&&(op.t+=dt*op.rate)>=END) finish(); if(after>=0) after+=dt; for(let i=0;i<5;i++) glowP[i]*=Math.exp(-dt*1.15);
    if(after>=0){ const p=after/BREATH, f=p%1; U.mBr.value.set(.13,p*6.2832,f<.44?ss(0,.44,f):1-ss(.44,1,f),0); }
    if(op) direct(); else if(cast){ const x0=after<0?99:(after+PULSE-4.4)%PULSE, x=x0-1.45, home=!view&&!flying&&!window.__town?.state.want, N=nightU(), th=thread();   // the rivers 1.45 s, his water, ribbon 1.5 s, house light, thread, first point, Start; then quiet
      if(window.__v6river) window.__v6river.u.uPulse.value=home&&x0<3.4?-.12+x0/3.1*1.2:-9; if(N?.uBeat) N.uBeat.value=home?Math.exp(-Math.pow((x-1.6)/.26,2)):0; if(th?.material.uniforms.mPulse) th.material.uniforms.mPulse.value=home&&x>1.5&&x<2.3?1.1-(x-1.5)/.6*1.3:-9; beat('p-point',home&&x>2.05&&x<3.1); beat('p-start',home&&x>2.25&&x<3.9); } }
  function behind(x){ const dt=x.dt; runComets(dt); if(!op){ pan(dt); }
    if(op){ const th=thread(); if(th?.material.uniforms.mRun) th.material.uniforms.mRun.value=cl((op.t-tH-.28)/.3)*1.25;
      { const r=cast.van.root, e=cast.van.enter, g=Math.pow(1-Math.min(1,e/2.6),3.4), C=way.C, o=cast.van.from||(wide?[2,1.9,6]:[1,.2,4]); v1.copy(r.position); v1.x+=g*o[0]; v1.y+=g*o[1]; v1.z+=g*o[2];   // where he will hover
        if(!op.from){ op.from=true; const [fx,fy,fz]=wide?FROM.wide:FROM.tall, d=v2.set(fx*2-1,1-fy*2,.5).unproject(C).sub(homeP).normalize(), fw=C.getWorldDirection(v3); v2.copy(homeP).addScaledVector(d,fz/d.dot(fw)); cast.van.from=[v1.x-v2.x,v1.y-v2.y,v1.z-v2.z]; }   // he comes out of the water's tail, far off, toward the lens
      } }
    if(op){ const l=lights.find(l=>l.touch); if(l){ B.ToolTip.getWorldPosition(v1); l.o.position.copy(v1).add(v2.set(0,0,.25)); l.o.intensity=l.i*strokeK(op.t)+.28*op.line*(1-strokeK(op.t)); } }
    if(!view&&!flying&&!op&&ptr.on&&(water.hand.travel||0)>.62&&t-sent>1.15) send(.85);              // the hand sends light on along the links
 }

  // ---------------------------------------------------------------- the opening
  // one speck of each thing the opening and the first touch will need, so their shaders are ready before anything moves
  let props=[]; function rehearse(on){ if(!on){ for(const o of props){ scene.remove(o); if(o!==cPts){ o.geometry.dispose(); } } props=[]; scene.add(cPts); cPts.visible=false; return; } cPts.visible=true; if(still||!html.classList.contains('opening')) return; film=makeFilm(2,0,1,(x,a,b)=>{ a.set(0,0,-5); b.set(.1,0,-5); }); props.push(film); film=null; }
  
  function direct(){ const T=op.t; U.mOp.value=T; U.mFront.value=T<T1-.12?-9:(T-T1+.12)*62; film.material.uniforms.uTau.value=T; op.line=ss(T0,T0+.35,T); op.fill=ss(T0,T0+.45,T); { const R=window.__v6river, h=T1-(wide?1.0:.75), a=h+.35, b=tH+.3, k=cl((T-a)/(b-a)); if(R) R.front=k<=0?-.1:1.1*(1-Math.pow(1-k,1.55)); }   /* RIVER: he draws his sheet across the dark; the house light wakes; from it the swell runs under the van to the form */ if(cast.stroke){ cast.stroke.wu.uGate.value=op.line*mix(1,wide?1:.6,strokeK(T)); U.mRib.value=ribbon(T); } if(!op.hit&&T>=T1-.05){ op.hit=true; gal.pulse(0,t,1.5,22,6); }
    const lit=ss(T0+.35,T1+.35,T); cast.key.intensity=key0.i*lit; cast.rim.intensity=key0.rim*(.02+.14*ss(T0,T0+.6,T)+.84*ss(T0+.9,T1+.1,T)); scene.environmentIntensity=key0.env*(.05+.95*lit); for(const m of metal) m.emissiveIntensity=op.line; for(const l of lights) l.o.intensity=l.i*lit*lit;      // a shape with a blue edge, until the sky he opens lights him
    lens(cam,T);
    { const N=nightU(); if(N){ N.uWarm.value=ss(T1-(wide?1:.75),T1-(wide?.7:.5),T)*(1+1.1*Math.sin(Math.PI*cl((T-T1+(wide?1:.75))/.7))); } beat('b-sun',T>.25); beat('b-van',T>tV+.2); beat('b-house',T>tH+.2); beat('b-point',T>tH+.52); beat('b-start',T>tH+.6); }
    const vt=cl((T-tV)/.45); cast.van.root.scale.setScalar(vt>0?1:1e-4); if(vt<=0){ cast.van.enter=0; } else if(!wide) cast.van.enter=Math.max(cast.van.enter,(T-tV)*1.3);   // shrunk, not hidden: hiding its lamps would recompile every lit surface
     for(const m of vanMats){ if(m.c) m.m.color.copy(m.c).multiplyScalar(vt); if(m.e!=null) m.m.emissiveIntensity=m.e*ss(0,.4,vt); if(m.v!=null) m.m.envMapIntensity=m.v*vt; }
 }
  // the parts of the opening that only need arithmetic, done while the shaders are still compiling
  let ready=false; function prepare(){ if(ready||!html.classList.contains('opening')||still||location.hash) return; ready=true; AV.blade(rL,rR); AV.hand(rH); restTip.copy(rL).add(rR).multiplyScalar(.5); half.copy(rR).sub(rL).multiplyScalar(.5); restQ.copy(AV.root.quaternion); [T0,T1,END,RA,RB]=wide||!L.stroke?[.55,2.35,4.0,.28,1.75]:[.42,1.74,3.0,.14,1.22]; tH=END-(wide?1.05:.92); tS=tH-(wide?1.1:.86); tV=tS+.10; makeWay(); makeMap(); film=makeFilm(coarse?14000:52000,T0,T1,bladeAt,1,2.2); film.visible=false; }
  function open(){ if(!html.classList.contains('opening')||still||location.hash){ html.classList.remove('opening'); if(!still){ after=0; gal.pulse(0,t,1.5,15,6); } return; }
    prepare(); film.visible=true; try{ sessionStorage.setItem('opened','1'); }catch(e){}
    makeRibbon(); op={t:0,rate:/poster=/.test(location.search)?0:1,line:0,fill:0,hit:false};
     html.classList.add('playing'); performance.mark('made'); direct(); performance.mark('open'); }
  let rib=null; function makeRibbon(){ rib=null; const s=cast.stroke; if(!s) return; s.gate=1; s.water.material.depthTest=false; const w=s.wu.uGate; s.wu.uGate={value:0}; s.keepGate=w; const P=s.P.map(p=>{ const q=p.clone().project(way.C); return [q.x*way.asp,q.y]; }); rib=[]; let top=1.2; for(let i=0;i<=80;i++){ const T=T0+(T1-T0)*i/80; at(T,O); const q=v1.copy(O.p).project(way.C), x=q.x*way.asp,y=q.y; let b=0,bd=9; P.forEach((p,j)=>{ const d=Math.hypot(p[0]-x,p[1]-y); if(d<bd){ bd=d; b=j; } }); const u=T>T1-1.5&&bd<.16?b/(P.length-1):1.2; top=T>T1-1.5?Math.min(top,u):1.2; rib.push(top); } }
  const ribbon=T=>{ if(!rib) return -1; const x=cl((T-T0)/(T1-T0))*80, i=Math.min(79,x|0); return T<T0+(wide?.10:.26)?1.3:T>=T1?-1:mix(rib[i],rib[i+1],x-i); };     // how far up the ribbon the blade has come
  function finish(){ if(!op) return; const hit=op.hit; op=null; if(window.__v6river) window.__v6river.front=2; if(window.__v6.globe) window.__v6.globe.U.uWarm.value=1; after=0; U.mOp.value=99; U.mFront.value=1e3; U.mRib.value=-1; if(cast.stroke?.keepGate){ cast.stroke.wu.uGate=cast.stroke.keepGate; cast.stroke.water.material.depthTest=true; cast.stroke.keepGate=null; } if(!hit) gal.pulse(0,t,1.5,22,6); AV.root.quaternion.copy(restQ); cast.key.intensity=key0.i; cast.rim.intensity=key0.rim; scene.environmentIntensity=key0.env; for(const l of lights) l.o.intensity=l.i; cast.van.root.scale.setScalar(1); for(const m of vanMats){ if(m.c) m.m.color.copy(m.c); if(m.e!=null) m.m.emissiveIntensity=m.e; if(m.v!=null) m.m.envMapIntensity=m.v; }
    { const N=nightU(), th=thread(); if(N) N.uWarm.value=1; if(th?.material.uniforms.mRun) th.material.uniforms.mRun.value=2; }
    html.classList.remove('opening','playing','b-sun','b-van','b-house','b-point','b-start'); if(film){ scene.remove(film); film.geometry.dispose(); film.material.dispose(); film=null; } U.mMap.value?.dispose(); U.mMap.value=null; }
  const skip=()=>{ if(op&&op.rate){ op.rate=40; op.t=Math.max(op.t,END-.5); } };   // any touch, scroll or key: over at once
  for(const e of ['pointerdown','wheel','touchmove','keydown']) addEventListener(e,skip,{passive:true}); addEventListener('place',()=>finish());

  // ---------------------------------------------------------------- the van comes by: headlights at you, then his name, broadside, then gone and quietly back in orbit
  let pass=null; const vp=V(),vq=new THREE.Quaternion(),vf=V(),vm=new THREE.Matrix4(),pr=V();
  const PASS={ wide:[[.04,-.30,9.4],[-.05,-.32,6.2],[.12,-.30,4.0],[.40,-.27,2.95],[.78,-.26,2.7],[1.95,-.30,2.1]], tall:[[-.2,-.04,9.0],[-.62,-.04,6.6],[-.45,.01,3.9],[.02,.05,3.0],[.55,.05,2.8],[2.7,.01,2.3]] }, KEYS=[0,1.0,1.9,2.75,3.75,4.6,5.5];
  function flyby(){ if(pass||op||view||flying||!cast||still||window.__town?.state.want) return;   /* ORDER: he is on his way to a customer */ const C=cam.clone(); C.position.copy(homeP); C.quaternion.copy(homeQ); C.updateMatrixWorld(); C.matrixWorldInverse.copy(C.matrixWorld).invert(); const fw=C.getWorldDirection(V()), pts=[cast.van.root.position.clone(),...PASS[wide?'wide':'tall'].map(p=>{ const d=V(p[0],p[1],.5).unproject(C).sub(homeP).normalize(); return homeP.clone().addScaledVector(d,p[2]/d.dot(fw)); })];
    const N=pts.length, sl=pts.map((p,i)=>{ const a=Math.max(0,i-1),b=Math.min(N-1,i+1); return pts[b].clone().sub(pts[a]).multiplyScalar((i===0?.9:1)/(KEYS[b]-KEYS[a])); }); const pos=(T,o)=>{ let i=0; while(i<N-2&&T>KEYS[i+1]) i++; const h=KEYS[i+1]-KEYS[i], k=cl((T-KEYS[i])/h), k2=k*k,k3=k2*k; return o.set(0,0,0).addScaledVector(pts[i],2*k3-3*k2+1).addScaledVector(sl[i],(k3-2*k2+k)*h).addScaledVector(pts[i+1],-2*k3+3*k2).addScaledVector(sl[i+1],(k3-k2)*h); };
    pass={t:0,pos,bank:0}; }
  function pan(dt){ const van=cast.van, root=van.root; if(!pass){ return; }   /* he stands large beside the form now; the pass is there for whoever taps him */ pass.t+=dt; const T=pass.t;
    const OUT=5.5, BACK=9.2; if(view||flying||window.__town?.state.want){ if(T<OUT) pass.t=OUT+2; }
    if(T<OUT){ pass.pos(T,vp); pass.pos(T+.06,vf); vf.sub(vp).normalize(); pass.pos(T+.35,v2); pass.pos(T+.29,v3); v2.sub(v3).normalize(); const turnY=v3.copy(v2).cross(vf).y; pass.bank+=(cl(turnY*1.5,-.42,.42)-pass.bank)*Math.min(1,dt*3); vm.lookAt(v1.set(0,0,0),vf.clone().negate(),upY); vq.setFromRotationMatrix(vm); vq.multiply(q1.setFromAxisAngle(zAx,pass.bank)); const k=ss(0,.9,T); root.quaternion.slerp(vq,k); root.position.lerp(vp,ss(0,.35,T)); root.position.y+=.012*Math.sin(t*1.9)*ss(1,2,T); }
    else { const k=1-Math.pow(1-cl((T-OUT)/(BACK-OUT)),3); pr.set(1.9,.16,.5).unproject(cam).sub(cam.position).normalize(); v1.copy(cam.position).addScaledVector(pr,16); v2.copy(root.position); root.position.copy(v1).lerp(v2,k); }
    root.updateMatrixWorld(true);
    const n=v1.copy(root.position).project(cam), near=T<OUT?ss(1.2,2.6,T):0; water.van.big=near; if(near>0&&Math.abs(n.x)<1.4) water.stir(1,n.x,n.y,.5,(wide?.16:.10)*near+.04);
    if(T>BACK){ water.van.big=0; pass=null; } }
  const upY=V(0,1,0);

  // ---------------------------------------------------------------- touching him, the sky, a planet
  function onVan(x,y){ if(pass||window.__town?.state.want) return false; v1.copy(cast.van.root.position).project(cam); return Math.abs(v1.x-x)*cam.aspect<(wide?.23:.14)&&Math.abs(v1.y-y)<(wide?.15:.09); }
  addEventListener('pointermove',e=>{ if(e.pointerType==='touch'||!AV||op||view) return; const x=e.clientX/innerWidth*2-1, y=1-e.clientY/innerHeight*2; renderer.domElement.style.cursor=onHim(x,y)||onVan(x,y)?'pointer':''; },{passive:true});
  function onHim(x,y){ for(const [n,r] of [['Head',.16],['Chest',.22],['Hips',.2],['Shin_L',.14],['Shin_R',.14],['Forearm_L',.12],['Forearm_R',.12]]){ const b=B[n]; if(!b) continue; b.getWorldPosition(v1); const s=r*AV.root.scale.x/(v1.distanceTo(cam.position)*U.mTan.value)+.012; v1.project(cam); if(Math.hypot((v1.x-x)*cam.aspect,v1.y-y)<s) return true; } return false; }
  addEventListener('pointerup',e=>{ if(e.target.id!=='gl'||op||view||flying||!AV) return; const x=e.clientX/innerWidth*2-1, y=1-e.clientY/innerHeight*2; if(onVan(x,y)) flyby(); else if(onHim(x,y)) man.wave=0; else send(1.1); },{passive:true});
  const begin=()=>{ try{ open(); }catch(e){ console.error(e); try{ finish(); }catch(_){} op=null; html.classList.remove('opening','playing'); } };      // whatever happens, the picture is there
  return { water, sky, meet, rehearse, prepare, open:begin, finish, flyby, man, get opening(){ return op; }, get lead(){ return !!op&&op.t>tH+.1; }, get beats(){ return {T0,T1,tS,tV,tH,END}; } };
}
