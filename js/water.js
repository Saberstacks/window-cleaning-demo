// WATER. Near the blade the stroke is real water. It is kept as a height map in pixels of the picture (its own small buffer, one sample per CSS pixel):
// the sheet, its beaded rim, the fingers and every drop add their thickness, so they melt into each other the way surface tension would.
// The last pass (palette.js) reads the slope of that map, bends the finished picture through it, and adds reflections, focused light and foam.
// Buffer: r height, g height x place on the stream (0 blade .. 1 stars), b foam, a height x "in front of him".
import * as THREE from 'three';

// the outline, shared by the light and the water: nearly whole, gently swelling, with a few fingers that leave it along the flow
export const EDGE=/* glsl */`vec2 hh(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float q2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
float edgeOf(float v,float y,float fy,float u,float W){ float s=v<0.?3.:12., lean=fy-(abs(v)-1.)*W*3.2; float open=smoothstep(0.,80.,y);
  float E=1.+open*((q2(vec2(fy/170.+s,s))-.5)*.30+(q2(vec2(fy/48.+s,s+4.))-.5)*.07+.42*pow(q2(vec2(lean/64.+s*2.,s+9.)),5.));
  return E-(v>0.?.24*smoothstep(4.,60.,y)*smoothstep(.34,.12,u):.05*open); }`;

export function makeWater({common,SURF,NOISE,EDGE,uni,coarse,r}){
  const out=[], blend={transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor};
  const add=o=>{ o.frustumCulled=false; o.userData.water=true; o.layers.set(2); out.push(o); return o; };
  // ---- the sheet
  { const nu=coarse?120:170, nv=coarse?30:44, P=new Float32Array((nu+1)*(nv+1)*3), ix=[]; let o=0; for(let i=0;i<=nu;i++) for(let j=0;j<=nv;j++) P.set([i/nu*.74,(j/nv*2-1)*1.4,0],3*o++);
    for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){ const a=i*(nv+1)+j; ix.push(a,a+1,a+nv+1,a+1,a+nv+2,a+nv+1); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setIndex(ix);
    add(new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:uni(),...blend,
      vertexShader:common+SURF+/* glsl */`uniform float uLen; varying vec4 vQ; varying float vW; void main(){ gK=.85; float u=position.x,v=position.y; vec3 p=surf(u,v,1.); vW=length(hal(u)); vQ=vec4(v*vW,u*uLen,u,v); gl_Position=projectionMatrix*viewMatrix*place(p,u); }`,
      fragmentShader:/* glsl */`precision highp float; uniform float uFlow,uGate,mRib,uFS,uWhip; varying vec4 vQ; varying float vW;`+NOISE+EDGE+/* glsl */`
      void main(){ float u=vQ.z,v=vQ.w,T=uFlow; vec2 q=vQ.xy, f=vec2(q.x,q.y-T*46.); float W=vW;
        float E=edgeOf(v,q.y,f.y,u,W), dE=(E-abs(v))*W*.86;                                                        // pixels to the outline
        vec2 fw=f+vec2((q2(f/vec2(90.,210.)+3.)-.5)*30.,0.);                                                       // everything below is drawn out along the pull, like a long exposure
        float hole=q2(fw/vec2(21.,230.)+5.)*.7+q2(fw/vec2(9.,120.)+11.)*.3, dH=(hole-mix(-.30,.60,smoothstep(.26,.60,u)))*34.;   // long slits, far from the blade only
        float k=clamp(.5+.5*(dE-dH)/9.,0.,1.), px=mix(dE,dH,k)-9.*k*(1.-k); if(px<=0.) discard;
        float bead=.75+.75*pow(q2(vec2(f.y/17.,v*3.+40.)),2.), R=mix(9.5,6.2,smoothstep(.12,.6,u))*bead;           // the skin gathers the rim into beads
        float x=px/R, rim=x<1.?R*sqrt(max(0.,1.-(1.-x)*(1.-x))):R*exp(-(x-1.)*(x-1.)*.9);
        float busy=smoothstep(.44,.70,q2(f/vec2(70.,260.)+21.));                                                   // calm glass here, fine combed water there
        float film=3.4+(q2(fw/vec2(46.,420.)+2.)-.5)*7.+busy*((q2(fw/vec2(13.,300.)+9.)-.5)*3.+(q2(fw/vec2(5.5,170.)+15.)-.5)*.7);
        film+=.7*sin(q.y*.30-T*5.+q2(vec2(q.x/20.,T*.3))*7.)*exp(-q.y*.05); film=max(film,.9)*smoothstep(0.,1.5,x);
        float lip=exp(-pow(q.y/(11.+8.*q2(vec2(q.x/16.,T*.5))),2.))*(9.+9.*q2(vec2(q.x/19.+3.,T*.35)));            // it piles up unevenly against the rubber
        float h=max(film,rim)+lip*smoothstep(0.,1.,x);
        // foam: bubbles packed at the rubber, rafts of them carried along the rims
        float fo=1.2*exp(-max(q.y-5.,0.)/(4.+15.*pow(q2(vec2(q.x/13.+T*.1,4.)),2.)));
        vec2 b=vec2(q.x,q.y-T*46.)/3.4, bi=floor(b), bf=fract(b); float m=9.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 o=vec2(float(i),float(j)), c=hh(bi+o); m=min(m,length(o+c-bf)/(.45+.55*c.x)); }
        float dome=sqrt(max(0.,1.-m*m)), foam=clamp(fo,0.,1.)*smoothstep(.15,.55,fo+.35-m*.45); h+=dome*1.5*foam;
        float live=smoothstep(mRib-.01,mRib+.06,u)*uGate*(1.-smoothstep(.33,.60,u)); h*=live; gl_FragColor=vec4(h,h*u,foam*live,0.); }`}))); }
  // ---- drops: thrown off the rims, spray at the rubber, and a few flung at the lens
  { const nt=coarse?260:560, ns=coarse?110:240, nf=coarse?6:10, n=nt+ns+nf, q=new Float32Array(n*4), e=new Float32Array(n*4); for(let i=0;i<n;i++){ q.set([r(),r(),r(),r()],i*4); e.set([r()*2-1,r()*2-1,i<nt?0:i<nt+ns?1:2,r()],i*4); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3)); g.setAttribute('aQ',new THREE.BufferAttribute(q,4)); g.setAttribute('aE',new THREE.BufferAttribute(e,4));
    add(new THREE.Points(g,new THREE.ShaderMaterial({uniforms:uni(),...blend,
      vertexShader:common+SURF+/* glsl */`uniform float uFS; attribute vec4 aQ,aE; varying vec4 vD; varying vec2 vR;
      void main(){ gK=.85; float T=uFlow, k=aE.z, u, v, t, rad, el=1.; vec2 vel; vec3 p; float B=length(uH[0]);
        if(k<.5){ t=fract(aQ.x+T*(.10+.12*aQ.z)); u=.06+.54*aQ.y; float s=aE.x<0.?-1.:1.; v=aQ.w<.78?s*(.92+.16*aE.w):aE.x*.9; p=surf(u,v,1.); vec2 tg=normalize(surf(u+.02,v,1.).xy-p.xy+1e-3), o=normalize(hal(u).xy+1e-3)*s;
          vel=(tg*(1.3+1.5*aQ.z)+o*(.10+.45*aE.w)*step(aQ.w,.78)+vec2(aE.y,aE.x)*.10)*B; p.xy+=vel*t+vec2(0.,.3*B*t*t); vel+=vec2(0.,.6*B*t);
          rad=(.9+1.2*aQ.z+7.*pow(aQ.w>.5?aE.w:aQ.z,16.))*(1.-.75*t)*smoothstep(0.,.08,t); el=1.15+1.8*exp(-t*4.); u=mix(u,.6,t*.6); }
        else if(k<1.5){ t=fract(aQ.x+T*(.5+.6*aQ.z)); v=aE.x*1.04; p=surf(.004,v,1.); float a=(aQ.w-.5)*2.6+v*.5; vel=vec2(sin(a)*1.3-.35,cos(a)*(aQ.y<.30?-.75:1.))*B*(.25+.75*aQ.z); p.xy+=vel*t+vec2(0.,.9*B*t*t); vel+=vec2(0.,1.8*B*t); rad=(.75+1.3*aE.w*aE.w+2.2*pow(aE.w,10.))*(1.-t)*smoothstep(0.,.05,t)*1.25; el=1.5; u=.02; }
        else { t=fract(aQ.x+T*(.045+.04*aQ.z)); u=.10+.35*aQ.y; v=aE.x; p=surf(u,v,1.); vel=(vec2(-.5,.35)+vec2(aE.x,aE.y)*1.0)*B*2.2; p.xy+=vel*t+vec2(0.,.5*B*t*t); rad=mix(2.5,6.+13.*aE.w*aE.w,t)*smoothstep(0.,.05,t)*smoothstep(1.,.82,t)*B/71.; el=1.06; }
        gl_Position=projectionMatrix*viewMatrix*place(p,u); rad*=mix(.72,1.,step(1.,uWH.x/uWH.y)); gl_PointSize=2.*rad*el*uFS+1.; if(u<mRib||rad<.5) gl_PointSize=0.;
        vD=vec4(rad*uGate,u,el,k>1.5?1.:0.); vR=normalize(vel+1e-3); }`,
      fragmentShader:/* glsl */`precision highp float; varying vec4 vD; varying vec2 vR; void main(){ vec2 p=(gl_PointCoord-.5)*2.; vec2 m=vec2(dot(p,vR),dot(p,vec2(-vR.y,vR.x))*vD.z); float d=dot(m,m); if(d>1.) discard; float h=vD.x*1.15*pow(1.-d,.62); gl_FragColor=vec4(h,h*vD.y,0.,h*vD.w); }`}))); }
  return out; }

// ---- what the last pass does with it
export const LENS=/* glsl */`
uniform sampler2D tWater; uniform vec2 uWaPx,uLamp; uniform float uAsp,uWet,uTs;
struct Wet{ float on,u,foam,h,front; vec3 n; vec2 bend; float focus; };
Wet wet(vec2 uv){ Wet w; w.on=0.; w.bend=vec2(0.); if(uWet<.5||texture(tWater,uv).r+texture(tWater,uv+uWaPx*2.).r+texture(tWater,uv-uWaPx*2.).r<.02) return w;
  vec4 c=soft(tWater,uv,uWaPx); float e=1.9; vec2 x=vec2(uWaPx.x*e,0.),y=vec2(0.,uWaPx.y*e); float l=soft(tWater,uv-x,uWaPx).r,r=soft(tWater,uv+x,uWaPx).r,b=soft(tWater,uv-y,uWaPx).r,t=soft(tWater,uv+y,uWaPx).r;
  vec2 g=vec2(r-l,t-b)/(2.*e)*uTs; w.h=c.r; w.on=smoothstep(.3,2.4,c.r); w.u=c.g/max(c.r,1e-3); w.front=clamp(c.a/max(c.r,1e-3),0.,1.); w.foam=clamp(c.b,0.,1.); w.n=normalize(vec3(-g,1.)); w.focus=clamp((4.*c.r-l-r-b-t)*uTs*.20,-1.,2.);
  w.bend=-w.n.xy*(5.+min(c.r,24.)*1.2)*uTs*uWaPx*w.on; return w; }
// light focused by the moving water, thrown as a net on whatever stands beside it
vec3 net(vec3 s,vec2 uv,float T){ if(uWet<.5) return s; vec2 p=(uv-uLamp)*vec2(uAsp,1.), c=p-vec2(.03,-.12); float fall=exp(-dot(c,c)*20.)-.06; if(fall<.0) return s; p=p*21.+vec2(0.,T*.35); float a=0.; for(int i=0;i<3;i++){ p+=vec2(sin(p.y*1.1+T*.7+float(i)*2.),cos(p.x*1.2-T*.6+float(i)))*.62; a+=pow(1.-abs(sin(p.x*.9+p.y*.55)),7.); p=mat2(.8,.6,-.6,.8)*p*1.18; }
  return s+(1.-s)*vec3(.74,.82,1.)*dot(s,vec3(.35,.45,.35))*min(a,1.4)*fall*1.25; }
float pane(vec2 p,vec2 c,vec2 s){ p=(p-c)/s; float b=smoothstep(1.,.70,max(abs(p.x),abs(p.y))); return b*smoothstep(.02,.16,abs(p.x))*smoothstep(.02,.16,abs(p.y)); }   // a four-pane window, caught in the water
// light: .x goes up the sapphire ladder, .y is pure white
vec2 shine(Wet w,vec2 uv){ vec3 n=w.n, R=reflect(vec3(0.,0.,-1.),n); float f=.05+.95*pow(1.-n.z,3.2); vec2 to=(uLamp-uv)*vec2(uAsp,1.); float D=length(to), near=max(1./(1.+9.*D*D),.42); vec2 L=to/max(D,1e-3);
  float face=dot(n.xy,L), far=max(-face,0.);
  float win=pane(R.xy,vec2(-.44,.50),vec2(.27,.30)), bar=smoothstep(.16,.02,abs(R.y-.84+.1*R.x))+.6*smoothstep(.14,.0,abs(R.x+.86));
  float spec=pow(max(dot(n,normalize(vec3(L*.95,.75))),0.),48.);
  float sky=smoothstep(-.9,.9,R.y*.8+R.x*-.3);
  float skin=smoothstep(.12,.75,1.-n.z); float body=.04*near+pow(far,1.2)*2.6*near+max(w.focus,0.)*1.5*near+f*(.10+.35*sky*sky)+skin*(.12+1.35*near)*near+exp(-w.u*30.)*1.3;
  return vec2(body,win*.8+bar*(.15+.75*f)+spec*1.7*near+smoothstep(.25,1.6,w.focus)*.95*near*near+exp(-w.u*55.)*.45); }
`;
