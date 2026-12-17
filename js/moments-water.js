// Water under the hand: a small real fluid on the GPU, plus a memory of how far it has carried every star.
// Same calls as field.js (stir, rest, step). Output: R = glow, GB = how far the star that lives here has been moved, in frame heights.
import * as THREE from 'three';
const cl=(x,a,b)=>Math.min(b,Math.max(a,x)), V2=(x=0,y=0)=>new THREE.Vector2(x,y);
const VS=`varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export class Water {
  constructor(renderer,coarse,still){ this.r=renderer; this.coarse=coarse; this.hand={p:V2(9,9),q:V2(9,9),v:V2(),on:0,hit:false,still:0,speed:0,quiet:0,travel:0}; this.van={p:V2(9,9),q:V2(9,9),hit:false,rad:.07}; this.awake=0; this.asp=0;
    this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); this.scene=new THREE.Scene(); this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); this.quad.frustumCulled=false; this.scene.add(this.quad);
    const px={value:V2()}, a={value:1}, dt={value:.016}; this.c={px,a,dt}; const M=(u,f)=>new THREE.ShaderMaterial({uniforms:{uPx:px,uAsp:a,uDt:dt,...u},depthTest:false,depthWrite:false,vertexShader:VS,fragmentShader:'varying vec2 v; uniform vec2 uPx; uniform float uAsp,uDt;\n'+f});
    const hand=this.hu={uA:{value:new THREE.Vector4()},uV:{value:new THREE.Vector4()}};      // uA: where the hand went this frame; uV: velocity xy, presence, stillness
    const SEG=`vec2 seg(vec2 p,vec4 s){ vec2 a=s.xy,b=s.zw; a.x*=uAsp;b.x*=uAsp;p.x*=uAsp; vec2 ab=b-a; return p-(a+ab*clamp(dot(p-a,ab)/max(dot(ab,ab),1e-7),0.,1.)); }`;
    this.mV=M({tV:{value:null},uB:{value:new THREE.Vector4()},uW:{value:new THREE.Vector4(0,0,0,.1)},...hand},`uniform sampler2D tV; uniform vec4 uA,uV,uB; uniform vec4 uW; ${SEG}
      float curl(vec2 p){ return texture2D(tV,p+vec2(uPx.x,0.)).y-texture2D(tV,p-vec2(uPx.x,0.)).y-texture2D(tV,p+vec2(0.,uPx.y)).x+texture2D(tV,p-vec2(0.,uPx.y)).x; }
      void main(){ vec2 k=vec2(1./uAsp,1.), c=texture2D(tV,v-texture2D(tV,v).xy*uDt*k).xy;
        vec2 x=vec2(uPx.x*1.5,0.),y=vec2(0.,uPx.y*1.5); float w=curl(v); vec2 g=vec2(abs(curl(v+x))-abs(curl(v-x)),abs(curl(v+y))-abs(curl(v-y))); g/=length(g)+1e-3; c+=vec2(g.y,-g.x)*w*uDt*4.;      // eddies feed themselves, so the water keeps turning after the hand has gone
        c*=exp(-uDt*1.15);
        vec2 d=seg(v,uA); float q=length(d); c+=(uV.xy-c)*exp(-q*q/(.050*.050))*uV.z*(1.-uV.w)*min(1.,uDt*16.);
        c+=(vec2(-d.y,d.x)/max(q,.02)*.12-c)*exp(-q*q/(.15*.15))*(1.-exp(-q*q/(.02*.02)))*uV.z*uV.w*min(1.,uDt*2.2);          // a resting hand winds the stars round itself
        if(uW.z>.001){ vec2 o=seg(v,uB); c+=(uW.xy-c)*exp(-dot(o,o)/(uW.w*uW.w))*uW.z*min(1.,uDt*8.); }                              // the van, when it passes close
        vec2 e=min(v,1.-v); c*=smoothstep(0.,.02,min(e.x*uAsp,e.y)); gl_FragColor=vec4(clamp(c,-3.,3.),0.,1.); }`);
    this.mD=M({tV:{value:null},tP:{value:null}},`uniform sampler2D tV,tP; void main(){ float l=texture2D(tV,v-vec2(uPx.x,0.)).x,r=texture2D(tV,v+vec2(uPx.x,0.)).x,b=texture2D(tV,v-vec2(0.,uPx.y)).y,t=texture2D(tV,v+vec2(0.,uPx.y)).y; gl_FragColor=vec4(texture2D(tP,v).x*.7,.5*(r-l+t-b),0.,1.); }`);
    this.mJ=M({tP:{value:null}},`uniform sampler2D tP; void main(){ gl_FragColor=vec4((texture2D(tP,v-vec2(uPx.x,0.)).x+texture2D(tP,v+vec2(uPx.x,0.)).x+texture2D(tP,v-vec2(0.,uPx.y)).x+texture2D(tP,v+vec2(0.,uPx.y)).x-texture2D(tP,v).y)*.25,texture2D(tP,v).y,0.,1.); }`);
    this.mG=M({tV:{value:null},tP:{value:null}},`uniform sampler2D tV,tP; void main(){ vec2 g=.5*vec2(texture2D(tP,v+vec2(uPx.x,0.)).x-texture2D(tP,v-vec2(uPx.x,0.)).x,texture2D(tP,v+vec2(0.,uPx.y)).x-texture2D(tP,v-vec2(0.,uPx.y)).x); gl_FragColor=vec4(texture2D(tV,v).xy-g,0.,1.); }`);
    this.mS=M({tV:{value:null},tS:{value:null},uFlow:{value:1},uB:{value:new THREE.Vector4()},uBi:{value:V2()},...hand},`uniform sampler2D tV,tS; uniform vec4 uA,uV,uB; uniform vec2 uBi; uniform float uFlow; ${SEG}
      void main(){ vec2 k=vec2(1./uAsp,1.); vec4 s=texture2D(tS,v), n=.25*(texture2D(tS,v-vec2(uPx.x,0.))+texture2D(tS,v+vec2(uPx.x,0.))+texture2D(tS,v-vec2(0.,uPx.y))+texture2D(tS,v+vec2(0.,uPx.y)));
        s=mix(s,n,min(.5,uDt*6.)); vec2 D=s.gb, at=v+D*k, c=uFlow*texture2D(tV,at).xy; float G=s.r;                              // where this star is now, and the current there
        vec2 d=seg(at,uA); float q=max(length(d),1e-4), R=mix(.075,.030,uV.w); D+=c*uDt*.72; D+=d/q*R*exp(-q*q/(R*R)*1.6)*uV.z*uDt*5.;    // the hand is solid: stars part round it
        float m=length(D); D*=exp(-uDt*mix(.50,1.9,smoothstep(.03,.22,m)));                                   // and come home slowly
        float want=min(.46,exp(-q*q/(.095*.095))*uV.z*mix(.46,.34,uV.w)+min(length(c),1.2)*.62); G+=max(0.,want-G)*min(1.,uDt*9.); G*=exp(-uDt*.62);
        float l=length(seg(v,uB))/uBi.y, g=exp(-l*l*2.2)*step(.001,uBi.x), W=s.a; W*=exp(-uDt*1.05); W+=(uBi.x-W*.5)*g*min(1.,uDt*9.)*step(W,uBi.x+.4);         // the van's light, as before
        gl_FragColor=vec4(G,D,W); }`);
    this.mO=M({tS:{value:null}},`uniform sampler2D tS; void main(){ vec4 s=texture2D(tS,v); gl_FragColor=vec4(min(1.4,s.r+s.a),s.gb${still?'*0.':''},1.); }`); }
  size(asp){ if(Math.abs(asp-this.asp)<.02) return; this.asp=asp; for(const t of this.all||[]) t.dispose(); const o={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false}, h=asp>=1?(this.coarse?112:150):(this.coarse?176:208), w=Math.max(48,Math.round(h*asp)), mk=()=>new THREE.WebGLRenderTarget(w,h,o);
    this.V=[mk(),mk()]; this.P=[mk(),mk()]; this.S=[mk(),mk()]; this.O=mk(); this.all=[...this.V,...this.P,...this.S,this.O]; const k=this.r.getRenderTarget(); for(const t of this.all){ this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(k); this.c.px.value.set(1/w,1/h); this.c.a.value=asp; }
  warmUp(asp){ this.size(asp); const keep=this.r.getRenderTarget(); this.r.setRenderTarget(this.O); const all=Object.values(this).filter(m=>m&&m.isShaderMaterial).map(m=>this.r.compileAsync(new THREE.Mesh(this.quad.geometry,m),this.cam)); this.r.setRenderTarget(keep); return Promise.all(all); }   // ahead of the first frame, side by side
  stir(i,x,y,glow,rad){ const o=i?this.van:this.hand; o.q.set(x*.5+.5,y*.5+.5); if(o.p.x>8) o.p.copy(o.q); o.hit=true; if(i) o.rad=rad||.07; }
  rest(i){ const o=i?this.van:this.hand; o.hit=false; o.p.set(9,9); }
  pass(m,to){ this.quad.material=m; this.r.setRenderTarget(to); this.r.render(this.scene,this.cam); }
  step(dt,asp){ this.size(asp); const H=this.hand, n=this.van, keep=this.r.getRenderTarget(); dt=Math.max(dt,.004); this.c.dt.value=dt;
    const on=H.hit?1:0, vx=on?(H.q.x-H.p.x)*asp/dt:0, vy=on?(H.q.y-H.p.y)/dt:0, e=1-Math.exp(-dt*22); H.on+=(on-H.on)*(1-Math.exp(-dt*(on?9:3))); H.v.x+=(cl(vx,-1.7,1.7)-H.v.x)*e; H.v.y+=(cl(vy,-1.7,1.7)-H.v.y)*e; H.speed=H.v.length(); H.travel+=Math.hypot(vx,vy)*dt;
    H.quiet=on&&H.speed<.035?H.quiet+dt:0; const still=H.quiet>.55; H.still+=((still?1:0)-H.still)*(1-Math.exp(-dt*(still?1.3:6)));
    if(on){ this.hu.uA.value.set(H.p.x,H.p.y,H.q.x,H.q.y); this.awake=9; H.p.copy(H.q); } else { this.hu.uA.value.set(H.q.x,H.q.y,H.q.x,H.q.y); H.p.set(9,9); } this.hu.uV.value.set(H.v.x,H.v.y,H.on,H.still); H.hit=false;
    const big=this.van.big||0; if(big>0&&n.hit){ this.awake=9; this.mV.uniforms.uB.value.set(n.p.x,n.p.y,n.q.x,n.q.y); this.mV.uniforms.uW.value.set(cl((n.q.x-n.p.x)*asp/dt,-1.2,1.2)*.8,cl((n.q.y-n.p.y)/dt,-1.2,1.2)*.8,big,n.rad); } else this.mV.uniforms.uW.value.z=0;
    const flow=this.awake>0; if(flow){ this.awake-=dt; const V=this.V,P=this.P; this.mV.uniforms.tV.value=V[0].texture; this.pass(this.mV,V[1]); this.mD.uniforms.tV.value=V[1].texture; this.mD.uniforms.tP.value=P[0].texture; this.pass(this.mD,P[1]); P.reverse();
      for(let i=this.coarse?6:14;i--;){ this.mJ.uniforms.tP.value=P[0].texture; this.pass(this.mJ,P[1]); P.reverse(); } this.mG.uniforms.tV.value=V[1].texture; this.mG.uniforms.tP.value=P[0].texture; this.pass(this.mG,V[0]); }
    const u=this.mS.uniforms; u.uFlow.value=flow?1:0; u.tV.value=this.V[0].texture; u.tS.value=this.S[0].texture; if(n.hit){ u.uB.value.set(n.p.x,n.p.y,n.q.x,n.q.y); u.uBi.value.set(.5,n.rad); n.p.copy(n.q); } else u.uBi.value.x=0; n.hit=false; this.pass(this.mS,this.S[1]); this.S.reverse();
    this.mO.uniforms.tS.value=this.S[0].texture; this.pass(this.mO,this.O); this.r.setRenderTarget(keep); return this.O.texture; }
}
