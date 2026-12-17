// The living graph: GPU galaxy of specks, plus a real graph (hubs, sub-hubs, leaves, links) that every pulse travels along.
import * as THREE from 'three';
import { common, MAXP } from './glsl.js';

export function rng(seed){ let s=seed>>>0; return ()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const gauss = r => Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.2832*r());

// Two strong logarithmic arms and two faint ones. Specks stream outward along them, so the arms stay put while everything moves.
const armAngle = (a,R,wind,arm,off) => wind*Math.log(a/R*11+1) + arm*Math.PI/2 + off;
const spiral = (a,R,wind,arm,off) => { const t=armAngle(a,R,wind,arm,off); return [a*Math.cos(t), a*Math.sin(t)]; };
const pickArm = r => { const x=r(); return x<.38?0:x<.76?2:x<.88?1:3; };
const feather = r => { const g=Math.abs(gauss(r)); return (r()<.72? g : -g*.35)*.26; };   // sharp leading edge, feathered trailing edge

export class Galaxy {
  constructor({ count, R, matrix, hubs, touch, wind=2.0, gain=1, half=new THREE.Vector3(.3,0,0), seed=7, inner=0, loose=.2, cool=1 }){ this.tune={inner,loose,cool};
    this.group = new THREE.Group();
    this.hubs = hubs; this.touch = touch; this.half = half; this.R = R;
    this.uniforms = {
      uT:{value:0}, uDpr:{value:1}, uPx:{value:900}, uGain:{value:1}, uNear:{value:1}, uField:{value:null},
      uPulse:{value:Array.from({length:MAXP},()=>new THREE.Vector4(0,0,0,6))},
      uPulsePos:{value:Array.from({length:MAXP},()=>new THREE.Vector3())},
      uQuiet:{value:[0,1,2].map(()=>new THREE.Vector4(0,0,.001,.001))}, uQuietA:{value:[0,0,0]}, uGiant:{value:new THREE.Vector4(0,0,0,-1)}, uBlade:{value:new THREE.Vector3()}, uBladeC:{value:new THREE.Vector3()},
    };
    this.uniforms.uGain.value=gain; this.matrix = matrix; this.wind = wind;
    this.buildGraph(seed); this.buildDust(count, seed); this.buildNear(seed+5);
    this.pulses = []; this.slotPos = [touch, ...hubs.map(h=>h.pos)];
  }

  buildGraph(seed){
    const r=rng(seed), N=[], L=[], m=this.matrix, R=this.R;
    const add=(p,size,heat,kind)=>{ N.push({p,size,heat,kind,adj:[]}); return N.length-1; };
    const link=(a,b,w)=>{ if(a===b) return; const d=N[a].p.distanceTo(N[b].p); L.push({a,b,w,d}); N[a].adj.push([b,d]); N[b].adj.push([a,d]); };
    const up=new THREE.Vector3(0,1,0).transformDirection(m);
    const touch=add(this.touch.clone(),0,1,3);
    const hubs=this.hubs.map(h=>add(h.pos.clone(),0,1,4));
    // sub-hubs sit on the arms, denser toward the core
    const subs=[];
    const want=210; let guard=0;
    while(subs.length<want && guard++<9000){
      const a=R*Math.pow(r(),.72)*.98+.6, [x,z]=r()<.72?spiral(a,R,this.wind,pickArm(r),feather(r)*1.2):spiral(a,R,this.wind,0,r()*6.2832);
      const p=new THREE.Vector3(x,gauss(r)*(.35+.8*Math.exp(-a/8)),z).applyMatrix4(m);
      const min=1.0+a*.045;
      if(subs.some(i=>N[i].p.distanceTo(p)<min)) continue;
      if(this.hubs.some(h=>h.pos.distanceTo(p)<h.r*1.9)) continue;
      const big=Math.pow(r(),3.2);
      const i=add(p,.055+.16*big,.55+.4*big,1); N[i].big=big; N[i].a=a; subs.push(i);
    }
    const near=(i,pool,k)=>pool.filter(j=>j!==i).map(j=>[N[i].p.distanceToSquared(N[j].p),j]).sort((x,y)=>x[0]-y[0]).slice(0,k).map(x=>x[1]);
    const done=new Set(); const uniq=(a,b,w)=>{ const k=a<b?a+'_'+b:b+'_'+a; if(done.has(k)) return; done.add(k); link(a,b,w); };
    subs.forEach(i=>{ near(i,subs,2+(r()<.4)+(N[i].big>.4)*2).forEach(j=>uniq(i,j,.62)); });
    for(let k=0;k<46;k++){ const a=subs[r()*subs.length|0], b=subs[r()*subs.length|0]; if(N[a].p.distanceTo(N[b].p)<R*.55) uniq(a,b,.3); } // long thin chords
    // leaves: the starbursts of an Obsidian graph
    const burst=(i,n,rad,flat,sz)=>{ for(let k=0;k<n;k++){ const y=1-2*(k+.5)/n, t=k*2.39996+r()*.5, q=Math.sqrt(1-y*y), d=rad*(.5+.5*Math.pow(r(),.6));
        const v=new THREE.Vector3(Math.cos(t)*q,y,Math.sin(t)*q); v.addScaledVector(up,-v.dot(up)*flat).normalize().multiplyScalar(d).add(N[i].p);
        const j=add(v,sz*(.55+.9*r()*r()),.2+.45*r(),2); link(i,j,.5);
        if(r()<.16 && k>2) link(j,j-1-(r()*2|0),.28); } };
    subs.forEach(i=>burst(i,4+(N[i].big*34|0)+(r()*6|0),.45+N[i].a*.018+N[i].big*2.4,.35,.03));
    hubs.forEach((i,h)=>{ const H=this.hubs[h]; burst(i,58,H.r*3.1,.15,.026+H.r*.008); near(i,subs,9).forEach(j=>uniq(i,j,.95)); });
    for(let h=0;h<hubs.length;h++) uniq(hubs[h],hubs[(h+1)%hubs.length],1.0);
    const along={homes:-.86,reviews:.46}; hubs.forEach((i,h)=>uniq(touch,i,1.5+.05*(along[this.hubs[h].id]??0)));   // the offset along the blade rides in the weight
    
    this.N=N; this.L=L; this.ids={touch,hubs,subs};
    // light from his hand: links to the near arms and short star-tipped rays, spread along the rubber. Weight .8 marks them, +-.05 is the place on the blade
    { const fan=near(touch,subs.filter(i=>N[i].p.z<-30&&Math.abs(N[i].p.y)<20),7).sort((a,b)=>N[a].p.x/-N[a].p.z-N[b].p.x/-N[b].p.z); fan.forEach((j,k)=>uniq(touch,j,.8+.05*(k/3-1)*.9));
      const H=this.half; for(let k=0;k<20;k++){ const o=(k+.5)/20*2-1+(r()-.5)*.08, th=1.57-o*1.15+(r()-.5)*.5, up2=r()<.72?1:-1, d=.16+.42*r(), v=new THREE.Vector3(Math.cos(th)*d,Math.sin(th)*d*up2,(r()-.5)*.2).addScaledVector(H,o).add(this.touch); const j=add(v,.0065*(.6+.9*r()),.45+.4*r(),2); link(touch,j,.8+.05*o); } }
    // geodesic distance from each source: 0 touch, 1..5 planets, 6 free slot (a tap anywhere)
    this.dist=[touch,...hubs].map(s=>this.dijkstra(s)); while(this.dist.length<7) this.dist.push(new Float32Array(N.length).fill(1e4)); 
    for(const l of L) l.sag=l.w>=1&&l.w<1.4?l.d*.035:0;
  }

  dijkstra(src){ const N=this.N,d=new Float32Array(N.length).fill(1e4); d[src]=0; const heap=[[0,src]];
    const push=x=>{ heap.push(x); let i=heap.length-1; while(i>0){ const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } };
    const pop=()=>{ const t=heap[0], e=heap.pop(); if(heap.length){ heap[0]=e; let i=0; for(;;){ let c=2*i+1; if(c>=heap.length) break; if(c+1<heap.length&&heap[c+1][0]<heap[c][0]) c++; if(heap[i][0]<=heap[c][0]) break; [heap[c],heap[i]]=[heap[i],heap[c]]; i=c; } } return t; };
    while(heap.length){ const [x,u]=pop(); if(x>d[u]) continue; for(const [v,w] of N[u].adj){ const y=x+w; if(y<d[v]){ d[v]=y; push([y,v]); } } } return d; }

  buildDust(count, seed){ const {inner,loose}=this.tune;   // inner: share of the specks kept close to the core (a phone frame never shows the rim); loose: share that belongs to no arm
    const r=rng(seed+11), q=new Float32Array(count*4), fs=new Float32Array(count), R=this.R;
    // braided threads: specks that share a thread flow together, like current lines in water
    const TH=Array.from({length:74},()=>{ const main=r()<.8; return {o:(main?(r()<.5?0:2):(r()<.5?1:3))*1.5708+feather(r)*1.25, ph:.05+r()*6.2, w:.004+.011*r()*r(), lo:r()*.45, hi:.55+r()*.45}; });
    for(let i=0;i<count;i++){ const u=r();
      if(u<.05){ q[i*4]=-(.012+.05*Math.abs(gauss(r))); q[i*4+1]=r()*6.2832; }                    // bulge, marked by a negative radius
      else if(u<.46){ const T=TH[r()*TH.length|0]; q[i*4]=T.lo+(T.hi-T.lo)*Math.pow(r(),.85); q[i*4+1]=T.o+gauss(r)*T.w; fs[i]=T.ph; q[i*4+2]=gauss(r)*.35; q[i*4+3]=r(); if(inner&&r()<inner) q[i*4]*=.34; continue; }
      else { q[i*4]=Math.pow(r(),.78); q[i*4+1]= r()<1-loose ? pickArm(r)*1.5708+feather(r) : r()*6.2832; }
      if(inner&&q[i*4]>0&&r()<inner) q[i*4]*=.34;
      q[i*4+2]=gauss(r); q[i*4+3]=r(); }
    const g=new THREE.BufferGeometry(); g.setAttribute('aD',new THREE.BufferAttribute(q,4)); g.setAttribute('aF',new THREE.BufferAttribute(fs,1)); g.setDrawRange(0,count); this.dustCount=count;
    const U={...this.uniforms, uR:{value:R}, uWind:{value:this.wind}, uCool:{value:this.tune.cool}, uM:{value:this.matrix}};
    this.dust=new THREE.Points(g,new THREE.ShaderMaterial({ uniforms:U, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader: common.replace('uniform float uT','uniform float uR,uWind,uCool; uniform mat4 uM; uniform float uT')+`attribute vec4 aD; attribute float aF; varying vec3 vC; varying float vS;
      float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
      void main(){
        float sd=aD.w, bulge=step(aD.x,0.); float k=bulge>.5? -aD.x : fract(aD.x+uT*.0011*(.5+sd)); float a=k*uR;
        float th=uWind*log(k*11.+1.)+aD.y+bulge*uT*.05; float thr=step(.01,aF); th+=thr*(.17*sin(k*9.+aF*5.)+.07*sin(k*23.+aF*11.+uT*.05))*smoothstep(0.,.2,k);
        
        vec3 p=vec3(a*cos(th), aD.z*(bulge>.5? a*.45 : .10+.013*a*(.3+sd)+.5*exp(-k*14.))+thr*.5*sin(k*13.+aF*7.), a*sin(th));
        // filaments: folded sine warps pull the dust onto thin sheets, the way galaxies do it
        float amp=smoothstep(.05,.34,k);
        vec3 s=p; const mat2 M1=mat2(.80,.60,-.60,.80), M2=mat2(.28,.96,-.96,.28), M3=mat2(-.45,.893,-.893,-.45);
        s.xz+=amp*.80*M1*sin((M2*s.xz)*.37+vec2(1.3,4.1)); s.xz+=amp*.52*M2*sin((M3*s.xz)*.83+vec2(2.7,.4)+s.y*.5); s.xz+=amp*.32*M3*sin((M1*s.xz)*1.83+vec2(5.1,3.3)+uT*.02); s.y+=amp*.45*sin(s.x*.5+s.z*.37); s.xz+=amp*.17*M1*sin((M2*s.xz)*4.1+vec2(.8,2.2));
        vec3 w=(uM*vec4(s,1.)).xyz;
        float pu=pulsesAt(w);
        vec4 mv=viewMatrix*vec4(w,1.); vec4 c=projectionMatrix*mv; vec2 n=c.xy/c.w; vec4 f=texture2D(uField,clamp(n*.5+.5,0.,1.)); float z=-mv.z;
        mv.xy+=f.gb*z*.034*(.4+sd); gl_Position=projectionMatrix*mv;
        float rare=pow(h1(sd*91.7+a),22.);                      // few bright, many faint
        float sz=.013+.014*sd+.085*rare; float px=uPx*sz*2./max(z,.1); float m=max(1.5,1.05*uDpr); float cap=4.2*uDpr; float s1=clamp(px,m,cap); float over=min(1.,cap/px); over*=over; gl_PointSize=s1; vS=s1/uDpr;
        float cov=min(1.,px*px/(m*m));
        float heat=.10+.50*sd*sd*(1.-k*.7)+.30*exp(-k*9.)+.45*rare+.10*thr+.22*min(pu,1.)+.20*min(f.r,1.);
        float tw=.82+.18*sin(uT*(.6+2.*h1(sd*7.))+sd*80.);
        float br=(.62+1.5*rare+.30*exp(-k*5.)-.34*bulge+.22*thr)*(.35+.65*cov)*tw*min(1.,cov*3.);
        br*=(1.+1.9*min(pu,1.6)+1.7*f.r)*(.25+.75*over); br+=.10*min(pu,1.5)*cov;
        br*=smoothstep(1.,4.,z)*exp(-z*.006)*smoothstep(1.,.62,k)*(bulge>.5?1.:smoothstep(0.,.015,k));
        heat*=mix(uCool,1.,min(1.,rare+min(f.r,1.)+min(pu,1.))); vC=ramp(clamp(heat,0.,.90))*br*mix(quiet(n),1.,min(pu*.2,.35))*under(w)*uGain; }`,
      fragmentShader:`varying vec3 vC; varying float vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=1.-smoothstep(vS<2.2?.55:.2,1.05,d); gl_FragColor=vec4(vC*a,1.); }` }));
    this.dust.frustumCulled=false; this.dust.renderOrder=1; this.group.add(this.dust);
  }

  // plankton close to the lens: soft discs, out of focus
  buildNear(seed){
    const r=rng(seed), n=420, q=new Float32Array(n*4); for(let i=0;i<n;i++){ q[i*4]=(r()-.5)*16; q[i*4+1]=(r()-.5)*11; q[i*4+2]=-r()*13; q[i*4+3]=r(); }
    const g=new THREE.BufferGeometry(); g.setAttribute('aD',new THREE.BufferAttribute(q,4)); g.setDrawRange(0,n);
    this.near=new THREE.Points(g,new THREE.ShaderMaterial({ uniforms:{...this.uniforms,uCam:{value:new THREE.Vector3()},uFocus:{value:6}}, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader: common+`uniform vec3 uCam; uniform float uFocus; attribute vec4 aD; varying vec3 vC; varying float vS;
      void main(){ vec3 B=vec3(16.,11.,13.); float sd=aD.w; vec3 p=aD.xyz+vec3(uT*.03*(sd-.5),uT*.02*(fract(sd*9.)-.3),0.)-uCam; p=mod(p+B*.5,B)-B*.5; vec3 w=p+uCam; // a volume that wraps round the camera
        vec4 mv=viewMatrix*vec4(w,1.); vec4 c=projectionMatrix*mv; vec2 n=c.xy/c.w; vec4 f=texture2D(uField,clamp(n*.5+.5,0.,1.)); float z=-mv.z; mv.xy+=f.gb*z*.09; gl_Position=projectionMatrix*mv;
        float coc=abs(1./max(z,.2)-1./uFocus)*.045; float px=uPx*(.0045+.004*sd)*2./max(z,.2); float s=px+uPx*coc*.55; gl_PointSize=clamp(s,1.3*uDpr,46.*uDpr); vS=gl_PointSize/uDpr;
        float cov=min(1.,(px*px*3.+1.)/(s*s)); vC=ramp(.42+.4*fract(sd*13.)+.3*f.r)*(cov*.85+.012)*(1.+3.*f.r+1.2*pulsesAt(w))*smoothstep(.35,1.2,z)*quiet(n)*(.35+2.4*exp(-1.15*distance(n,vec2(1.25,1.2))))*uNear*uGain; }`,
      fragmentShader:`varying vec3 vC; varying float vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vS<3.?1.-smoothstep(.3,1.,d):(1.-smoothstep(.78,1.,d))*(.75+.4*d*d); gl_FragColor=vec4(vC*a,1.); }` }));
    this.near.frustumCulled=false; this.near.renderOrder=6; this.group.add(this.near);
  }

  // same as drift() in glsl.js. Near him it is almost still, so the blade never leaves its stroke
  driftCPU(p,out,t,full){ const k=Math.min(1,Math.max(0,(Math.hypot(p.x,p.y,p.z)-2)/44)), A=.22*(full?1:.10+.90*k*k*(3-2*k)); return out.set(p.x+A*(Math.sin(p.z*.11+t*.21)+.5*Math.sin(p.y*.31-t*.13)), p.y+A*(Math.sin(p.x*.13+t*.17)+.5*Math.sin(p.z*.27+t*.11)), p.z+A*Math.sin(p.y*.15+p.x*.07+t*.19)); }

  pulse(slot, t, strength=1, speed=17, tail=5){ if(this.pulses.length>=MAXP) this.pulses.shift(); this.pulses.push({slot,t0:t,strength,speed,tail}); }
  pulseAtPoint(world, t, strength){ // a tap anywhere: the nearest node becomes the source
    let best=0,bd=1e9; for(let i=0;i<this.N.length;i++){ const d=this.N[i].p.distanceToSquared(world); if(d<bd){ bd=d; best=i; } }
    this.pulses=this.pulses.filter(p=>p.slot!==6); this.dist[6]=this.dijkstra(best); this.slotPos[6]=this.N[best].p; this.pulse(6,t,strength,20,4); return best; }
  nearestToRay(ray,maxD=1e3){ let best=-1,bs=1e9; const v=new THREE.Vector3(); for(let i=0;i<this.N.length;i++){ const o=this.N[i]; if(o.kind===2) continue; v.copy(o.p).sub(ray.origin); const z=v.dot(ray.direction); if(z<1||z>maxD) continue; const d=Math.sqrt(Math.max(0,v.lengthSq()-z*z))/z; if(d<bs){ bs=d; best=i; } } return best; }
  pulseNode(best,t,strength){ this.pulses=this.pulses.filter(p=>p.slot!==6); this.dist[6]=this.dijkstra(best); this.slotPos[6]=this.N[best].p; this.pulse(6,t,strength,20,4); }

  update(t, cam, dpr, pxH){
    const u=this.uniforms; u.uT.value=t; u.uDpr.value=dpr; u.uPx.value=pxH*dpr/(2*Math.tan(cam.fov*Math.PI/360)); this.near.material.uniforms.uCam.value.copy(cam.position);
    this.pulses=this.pulses.filter(p=>(t-p.t0)*p.speed<150);
    for(let i=0;i<MAXP;i++){ const p=this.pulses[i], v=u.uPulse.value[i]; if(!p){ v.set(0,0,0,5); continue; } const fr=(t-p.t0)*p.speed; v.set(p.slot,fr,p.strength*Math.exp(-fr*.016)*Math.min(1,(t-p.t0)*5),p.tail); u.uPulsePos.value[i].copy(this.slotPos[p.slot]); }
  }
}
