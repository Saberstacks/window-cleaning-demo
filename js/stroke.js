// His stroke: a sheet of liquid starlight pulled off the rubber. One glassy lip at the blade, three silk layers that fold over
// each other, then holes open, the sheet tears into ropes, and the ropes throw drops into the S of the galaxy.
// Everything is drawn on one flowing surface surf(u,v,layer): u runs down the stream, v across the rubber. Shape and normals are worked out in
// pixels of the still picture (x right, y down, z to the lens) and pushed out along the view rays of the home camera.
// The surface writes its light into the BLUE channel of the speck buffer and covers the stars behind it (alpha); palette.js turns it into colour.
import * as THREE from 'three';
import { common } from './glsl.js';
import { PAL, glv } from './palette.js';
import { makeWater, EDGE } from './water.js';
const N=40;
// centre x, y, depth, half width vector x, y, z. Entry 0 is replaced by the live blade.
export const STROKES={
  wide:{ W:1440,H:900, ref:[857,216], pts:[[840,190,6.4,71,0,0],[798,264,7.6,90,22,28],[716,322,11,74,72,38],[610,336,17,20,92,44],[512,334,24,-18,66,58],[478,396,30,-36,28,48],[546,452,36,-18,54,24],[640,470,42,-40,44,-20],[676,546,47,-54,6,16],[606,624,52,-38,-34,16]] },
  tall:{ W:390,H:844, ref:[151,208], pts:[[151,208,7.2,31,0,0],[140,236,9,34,10,10],[106,262,14,28,26,14],[66,280,24,8,34,14],[40,310,34,-14,16,24],[64,344,42,-20,20,10],[110,360,50,-16,18,-8],[120,396,54,-14,-14,6]], gain:.9 } };
// RIVER: he moved closer to the Earth and a little smaller; his sheet goes with him, unchanged in itself
{ const W=STROKES.wide, k=1.07, [x0,y0]=[840,197], [x1,y1]=[692,100], off=[[0,0],[0,0],[8,6],[28,20],[50,30],[50,26],[40,18],[20,8],[0,0],[0,0]]; W.pts=W.pts.map(([x,y,d,a,b,c],i)=>[x1+(x-x0)*k+off[i][0],y1+(y-y0)*k+off[i][1],d,a*k,b*k,c*k]);   /* off: its far tip keeps clear of the words */ W.ref=[x1+(W.ref[0]-x0)*k,y1+(W.ref[1]-y0)*k]; }
// a drawing of 1440x900 set into a window of another shape: same size as him, centred
export const framed=(Q,asp)=>{ const W=asp>=1.6?900*asp:1440, H=asp>=1.6?900:1440/asp, x=(W-1440)/2, y=(H-900)/2; return {...Q,W,H,...(Q.pts?{ref:[Q.ref[0]+x,Q.ref[1]+y],pts:Q.pts.map(p=>[p[0]+x,p[1]+y,...p.slice(2)])}:{}),...(Q.list?{list:Q.list.map(r=>({...r,pts:r.pts.map(p=>[p[0]+x,p[1]+y,...p.slice(2)])}))}:{})}; };
const cr=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);

const SURF=/* glsl */`
uniform vec3 uC[${N}],uH[${N}],uO,uX,uY,uZ; uniform vec2 uWH; uniform float uGate,uWhip,uFlow,mRib,uLight;
float gK=1.; // how deep it folds: light folds like silk, water near the blade hardly at all
float gH;   // height of the fold just worked out: crests catch the light, troughs keep the dark
vec3 cen(float u){ float k=clamp(u,0.,.9999)*${(N-1).toFixed(1)}; int i=int(k); return mix(uC[i],uC[i+1],k-float(i)); }
vec3 hal(float u){ float k=clamp(u,0.,.9999)*${(N-1).toFixed(1)}; int i=int(k); return mix(uH[i],uH[i+1],k-float(i)); }
// folds: long pleats that lean over until they overlap. Nothing at the rubber, everything further down
vec3 surf(float u,float v,float l){
  vec3 c=cen(u), h=hal(u), c0=cen(u-.025), c1=cen(u+.025); vec3 t=normalize(vec3(c1.xy-c0.xy,0.)), n=normalize(cross(t,h)); float w=length(h);
  float g=smoothstep(.015,.42,u)*(1.+uWhip)*gK, T=uFlow, ph=l*2.3, q=u*7.5-T*.62+ph;
  float wide=l<.5?1.22:l<1.5?1.:.62, off=l<.5?-.10:l<1.5?0.:.24;
  float a=v*mix(1.,wide,g)+off*g;
  a+=g*(.21*sin(v*4.6+q*.9)+.085*sin(v*10.5-q*1.6+ph)+.16*sin(u*9.-T*.8+ph));
  float z=.52*sin(v*2.7+q+1.2*sin(u*4.2-T*.33+ph))+.15*sin(v*7.3-q*1.25+ph*3.)+.13*sin(u*15.-T*1.5+v*1.7);
  gH=z*g; z+=(l<.5?-.30:l<1.5?0.:.26);
  return vec3(c.xy,0.)+h*a+n*(w*g*z); }
vec4 place(vec3 p,float u){ float d=cen(u).z; d=max(d*(1.-p.z*.00072*smoothstep(0.,.2,u)*900./uWH.y),uC[0].z+.02); return vec4(uO+(uZ+uX*(p.x/uWH.x*2.-1.)+uY*(1.-p.y/uWH.y*2.))*d,1.); }
`;
const NOISE=/* glsl */`
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
`;

export class Stroke {
  constructor({gal,S,wide,still,coarse,own}){ this.group=new THREE.Group(); this.still=still; this.gate=1; let s=77; const r=()=>{ s=(s*16807)%2147483647; return s/2147483647; }; const V=()=>new THREE.Vector3();
    this.C=Array.from({length:N},V); this.Hv=Array.from({length:N},V); this.past=[]; this.whip=0; this.flow=0;
    this.u={ uC:{value:this.C}, uH:{value:this.Hv}, uO:{value:V()}, uX:{value:V()}, uY:{value:V()}, uZ:{value:V()}, uWH:{value:new THREE.Vector2(1440,900)}, uGate:{value:1}, uWhip:{value:0}, uFlow:{value:0}, uLight:{value:1}, mRib:{value:-9}, uOwn:{value:0}, uFS:{value:1}, uLen:{value:700} };
    const uni=()=>({...gal.uniforms,...this.u}), add=(o,ro)=>{ o.frustumCulled=false; o.renderOrder=ro; o.userData.streak=true; this.group.add(o); return o; };
    const over={transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
    const OUT=/* glsl */`uniform float uOwn; vec4 give(float x,float a){ x=x>0.&&x<40.?x:0.; float L=.99*(1.-exp(-1.25*x)); return uOwn+uTint>.5?vec4(texture2D(uLadder,vec2(L,.7)).rgb*min(1.,a+L),a):vec4(0.,0.,x,a); }`;
    // ---- the sheets: far layer, main, near veil, in that order in one draw
    { const nu=coarse?170:250, nv=coarse?56:84, P=new Float32Array(3*(nu+1)*(nv+1)*3), ix=[]; let o=0; for(let l=0;l<3;l++){ const b=o; for(let i=0;i<=nu;i++) for(let j=0;j<=nv;j++){ P.set([Math.pow(i/nu,1.15),j/nv*2-1,l],o*3); o++; } for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){ const a=b+i*(nv+1)+j; ix.push(a,a+1,a+nv+1,a+1,a+nv+2,a+nv+1); } }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));
      this.sheet=add(new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:uni(),...over,
        vertexShader:common+SURF+/* glsl */`varying vec3 vN,vA,vP; varying vec3 vU; uniform float uLen; varying vec2 vW; varying float vZ; void main(){ gK=.85; float u=position.x,v=position.y,l=position.z; vec3 p=surf(u,v,l); vZ=gH; vW=vec2(length(hal(u)),u*uLen); vec3 pu=surf(u+.006,v,l)-p, pv=surf(u,v+.02,l)-p;
          vN=normalize(cross(pu,pv)+1e-5); vA=normalize(pv+1e-5); vP=(p-vec3(uC[0].xy,0.))/uWH.y; vU=position; vec4 mv=viewMatrix*place(p,u); vec4 c=projectionMatrix*mv; vec4 f=texture2D(uField,clamp(c.xy/c.w*.5+.5,0.,1.)); mv.xy+=f.gb*(-mv.z)*.016*smoothstep(0.,.2,u); gl_Position=projectionMatrix*mv; }`,
        fragmentShader:/* glsl */`precision highp float; varying vec3 vN,vA,vP,vU; varying float vZ; varying vec2 vW; uniform float uT,uFlow,uGate,uLight,mRib,uWhip,uTint; uniform sampler2D uLadder; uniform vec4 uPulse[5];`+OUT+NOISE+EDGE+/* glsl */`
        void main(){ float u=vU.x,v=vU.y,l=vU.z, T=uFlow; float g=smoothstep(.02,.34,u);
          float s=u*9.-T*.55, wob=n2(vec2(v*3.+l*9.,s*.8))-.5;                                       // s rides with the water
          float c1=n2(vec2(v*17.+wob*3.+l*31.,s*.55)), c2=n2(vec2(v*46.+wob*5.+l*17.,s*.9)), c3=n2(vec2(v*118.+wob*8.,s*1.4)); float comb=c1*.56+c2*.32+c3*.12;
          // the sheet opens into holes, the holes leave ropes
          float e=abs(v), hole=n2(vec2(v*3.6+wob*1.6+l*5.3,s*.62+l*3.))*.62+c1*.26+c2*.12;
          float th=mix(-.2,.58,pow(smoothstep(.14,.97,u),.95))+(l<.5?.02:l>1.5?.16*smoothstep(.1,.3,u):0.)+smoothstep(.62,1.,e+(c1-.5)*.35)*.46*smoothstep(.0,.25,u);
          float cut=(edgeOf(v,vW.y,vW.y-T*46.,u,vW.x)-e)*vW.x; float d=hole-th, aa=fwidth(d)+.012, body=smoothstep(0.,aa,d)*smoothstep(0.,mix(5.,14.,u),cut)*mix(1.,smoothstep(1.,.84,e+(c2-.5)*.14),smoothstep(.22,.42,u)), rim=body*(1.-smoothstep(.0,.085,d))*smoothstep(.04,.2,u);
          vec3 n0=normalize(vN); if(n0.z<0.) n0=-n0; vec3 n=normalize(vN); n=normalize(n+vA*((c1-.5)*.8+(c2-.5)*.38+(c3-.5)*.12)*mix(.12,1.,g)+vA*rim*.5*sign(v)); float back=1.-smoothstep(-.14,.14,n.z); if(n.z<0.) n=-n;
          vec3 Ld=normalize(vec3(-vP.xy+vec3(0.,-.14,0.).xy,.17)); float near=1./(1.+9.*dot(vP,vP));              // the blade is the lamp
          float dif=pow(clamp(dot(n,Ld)*.62+.38,0.,1.),2.2), fr=pow(clamp(1.-n.z,0.,1.),2.4), sp=pow(max(dot(n,normalize(Ld+vec3(0.,0.,1.))),0.),70.);
          vec3 R=reflect(vec3(0.,0.,-1.),n); float strip=smoothstep(.10,.0,abs(R.y+.42+.12*R.x)-.05)*smoothstep(1.,.3,abs(R.x))+.6*smoothstep(.05,.0,abs(R.x+.55)-.03);
          float line=smoothstep(.52,.86,c2)*.7+smoothstep(.62,.92,c3)*.35*g;                                          // single bright threads in the water
          float k=.025+dif*(.10+1.25*comb*comb)+fr*(.22+1.1*comb)+dif*line*1.5+strip*(.4+1.2*c2)+sp*3.2+pow(max(dot(normalize(n0+vA*(c1-.5)*.35),normalize(Ld+vec3(0.,0.,1.))),0.),26.)*(.22+2.3*c2*(.35+c1))+rim*(.7+1.6*dif);
          k*=mix(1.,.42,back*g)*(l<.5?.46:l>1.5?1.1:1.); k*=.78+.8*near; k*=mix(1.,mix(.20,2.1,smoothstep(-.42,.46,vZ)),smoothstep(.04,.3,u)); if(l!=1.) k*=mix(.2,1.,smoothstep(.03,.25,u));                                             // a lit side and a shadowed side
          k*=mix(1.,.68,smoothstep(.40,.62,u)); k=k/(1.+.09*k); k*=1.-.5*exp(-u*12.); k+=exp(-u*60.)*1.2+exp(-u*9.)*(.22+1.9*c2*c2*c1+.6*line*c1); float far=mix(1.15,.9,smoothstep(.1,.5,u)); k*=far; k=mix(k,k*k*.85,.6);     // deep in the hollows, white only on the crests
                            // close to him it is water (water.js), further out it is light                                                          // the lip: white glass at the rubber
          float p=0.; for(int j=0;j<5;j++) if(uPulse[j].z>.002&&uPulse[j].x<.5){ float x=uPulse[j].y-u*26.; p+=(x<0.?exp(-x*x*.4):exp(-x/4.))*uPulse[j].z; } k*=1.+.8*min(p,1.4);
          float fade=(1.-smoothstep(.80,.995,u))*smoothstep(mRib-.01,mRib+.06,u);
          float a=body*clamp(.30+.5*fr+.35*dif+.4*exp(-u*8.)+rim*.5,0.,.96)*(l>1.5?.72:1.)*fade*min(uGate,1.);
          gl_FragColor=give(k*body*fade*uGate*uLight*(l>1.5?.8:1.),a); }`})),3.5); }
    // ---- drops and stars thrown off the surface. Closed form: each knows its lane, its speed and how far it has strayed
    { const n=coarse?2600:6500, big=coarse?5:9, q=new Float32Array((n+big)*4), e=new Float32Array((n+big)*3); for(let i=0;i<n+big;i++){ q.set([r(),r()*2-1,r(),r()],i*4); e.set([r()*2-1,r()*2-1,i>=n?1:0],i*3); }
      const g=new THREE.BufferGeometry(); g.setAttribute('aQ',new THREE.BufferAttribute(q,4)); g.setAttribute('aE',new THREE.BufferAttribute(e,3)); g.setDrawRange(0,n+big);
      this.specks=add(new THREE.Points(g,new THREE.ShaderMaterial({uniforms:uni(),...over,
        vertexShader:common+SURF+/* glsl */`attribute vec4 aQ; attribute vec3 aE; varying vec4 vD; varying vec2 vR; void main(){ float u=fract(aQ.x+uFlow*(.045+.035*aQ.z)*(aE.z>.5?.35:1.)); u=aE.z>.5?u:pow(u,.8); float l=floor(aQ.z*2.99); vec3 p=surf(u,aQ.y*.98,l), q=surf(u+.012,aQ.y*.98,l);
          float w=length(hal(u)), fly=u*u*(.15+1.5*aQ.w*aQ.w); p+=vec3(aE.xy,aE.x*aE.y*2.)*w*fly; vec2 dir=normalize(q.xy-surf(u,aQ.y*.98,l).xy+1e-4); float pw=pow(aQ.w,26.);
          float px=(.62+.5*aQ.z+.7*aQ.w*aQ.w+6.5*pw*pw*smoothstep(.12,.5,u))*uWH.y/900.*(uWH.x<uWH.y?.68:1.); float a=.9, x=(.22+1.2*aQ.w*aQ.w)*mix(.12+.9*step(.955,aQ.w),1.,smoothstep(.22,.68,u));
          vec4 W=place(p,u); if(aE.z>.5){ vec2 o=cen(.25+.5*fract(aQ.w*7.)).xy+(aE.xy*vec2(.16,.17)+vec2(-.10,.10)*(u-.3))*uWH.y; W=vec4(uO+(uZ+uX*(o.x/uWH.x*2.-1.)+uY*(1.-o.y/uWH.y*2.))*(2.6+aQ.z),1.); px=(9.+15.*aQ.w)*uWH.y/900.; x=.34; a=.10; }
          vec4 mv=viewMatrix*W; vec4 c=projectionMatrix*mv; vec4 f=texture2D(uField,clamp(c.xy/c.w*.5+.5,0.,1.)); mv.xy+=f.gb*(-mv.z)*.022; gl_Position=projectionMatrix*mv;
          float scale=uPx/uDpr/uWH.y; px*=scale; float el=aE.z>.5?1.:mix(1.5,2.6,aQ.z)*(1.+uWhip); gl_PointSize=max(px*el,1.6)*uDpr; vD=vec4(x*uGate*uLight*smoothstep(0.,.05,u)*(1.-smoothstep(.85,1.,u))*(.8+.2*sin(uT*2.+aQ.x*70.)),a,px,aE.z); vR=dir/el; vR=dir; vD.y*=el>1.01?1.:1.; vD.w+=el*10.;
          if(u<mRib) gl_PointSize=0.; }`,
        fragmentShader:/* glsl */`precision highp float; varying vec4 vD; varying vec2 vR; uniform float uTint; uniform sampler2D uLadder;`+OUT+/* glsl */`void main(){ vec2 p=(gl_PointCoord-.5)*2.; float el=floor(vD.w/10.*10.+.001)/10.; bool lens=fract(vD.w/10.)*10.>.99&&el<1.2; el=max(1.,vD.w/10.); vec2 m=vec2(dot(p,vR),dot(p,vec2(-vR.y,vR.x))*el); float d=length(m); if(d>1.) discard;
          if(lens){ float b=smoothstep(1.,.80,d)*(.38+.62*smoothstep(.35,.9,d)*(.55+.45*p.x*-.7+.3*-p.y));   // out of focus: a drop becomes a disc, brighter where it faces the blade
             gl_FragColor=give(vD.x*b,vD.y*b*.0); return; }
          float edge=1.-smoothstep(.55,1.,d), bead=smoothstep(3.5,7.,vD.z);                                // small ones are stars, large ones are glass: dark heart, bright rim, one hot window
          float glass=.10+.55*smoothstep(.35,.85,d)*(.25+.75*smoothstep(-.6,.7,-p.y))+3.2*smoothstep(.30,.12,length(m-vec2(-.25,-.3)));
          gl_FragColor=give(vD.x*edge*mix(1.25,glass,bead),edge*vD.y*bead*.8); }`})),4); }
    // ---- the water itself
    this.wet=makeWater({common,SURF,NOISE,EDGE,uni,coarse,r}); this.group.add(...this.wet);
    // ---- the rubber itself, alight from end to end
    this.wu={...gal.uniforms,uL:{value:V()},uR:{value:V()},uFill:{value:1},uGlow:{value:0},uGate:this.u.uGate};
    const M=48, wp=new Float32Array((M+1)*2*3), wa=new Float32Array((M+1)*2*2), ix=[]; for(let i=0;i<=M;i++) for(let k=0;k<2;k++){ const o=(i*2+k); wa[o*2]=i/M; wa[o*2+1]=k*2-1; if(i<M&&!k) ix.push(o,o+1,o+2,o+1,o+3,o+2); }
    const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.BufferAttribute(wp,3)); wg.setAttribute('aW',new THREE.BufferAttribute(wa,2)); wg.setIndex(ix);
    this.water=new THREE.Mesh(wg,new THREE.ShaderMaterial({uniforms:this.wu,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,side:THREE.DoubleSide,
      vertexShader:common+`uniform vec3 uL,uR; attribute vec2 aW; varying vec2 vW; void main(){ vec4 b=viewMatrix*vec4(uL,1.), c=viewMatrix*vec4(uR,1.); vec2 t=normalize(c.xy-b.xy); float k=uDpr*(-b.z)/uPx; float x=mix(-14.*k/distance(b,c),1.+14.*k/distance(b,c),aW.x); vec4 a=mix(b,c,x); vW=vec2(x,aW.y); a.xy+=vec2(-t.y,t.x)*aW.y*16.*k; gl_Position=projectionMatrix*a; }`,
      fragmentShader:`uniform float uT,uFill,uGlow,uGate; varying vec2 vW; void main(){ float y=abs(vW.y)*16., ex=max(max(-vW.x,vW.x-1.),0.)*150.; float r=length(vec2(y,ex)); float on=smoothstep(uFill+.04,uFill-.02,vW.x); float sw=.82+.18*sin(vW.x*31.+uT*.9)*sin(vW.x*13.-uT*.6); float head=exp(-pow((vW.x-uFill)*18.,2.))*step(uFill,.999);
        float core=smoothstep(2.2,.6,r), halo=exp(-r*.34)*.62*smoothstep(16.,9.,r); gl_FragColor=vec4(${glv(PAL.water)}*((core+halo*(.9+uGlow))*sw*(.4+.6*on)+(core+halo*2.)*head*.8)*uGate,0.); }`})); this.water.frustumCulled=false; this.water.renderOrder=6; this.group.add(this.water);
    this.layout(S,wide,own); }
  layout(S,wide,own){ this.S=S; this.L=own||(wide?framed(STROKES.wide,S.cam.aspect):STROKES.tall); this.past.length=0; const G=S.aside; if(G&&wide&&!own){ const L=this.L, k=L.W/innerWidth, X=x=>(G.x0+G.dx)*k+(x-G.x0*k)*G.s, Y=y=>(G.y0+G.dy)*k+(y-G.y0*k)*G.s; this.L={...L,ref:[X(L.ref[0]),Y(L.ref[1])],pts:L.pts.map(([x,y,d,a,b,c])=>[X(x),Y(y),d,a*G.s,b*G.s,c*G.s])}; }   /* layout.js room() */ const c=S.cam,L=this.L,u=this.u,f=new THREE.Vector3(),P=(x,y,o)=>{ o.set(x,y,.5).unproject(c).sub(c.position); return o.multiplyScalar(1/o.dot(f)); }; c.updateMatrixWorld(); c.getWorldDirection(f);
    u.uO.value.copy(c.position); u.uZ.value.copy(f); P(1,0,u.uX.value).sub(f); P(0,1,u.uY.value).sub(f); u.uWH.value.set(L.W,L.H); u.uLight.value=L.gain||1; }
  relink(gal){ for(const m of this.group.children) for(const k in gal.uniforms) m.material.uniforms[k]=gal.uniforms[k]; }
  // a place on the stream, in the world: where its light comes from
  spot(u,o,lift=0){ const L=this.L,k=u*(N-1),i=Math.min(N-2,k|0),c=this.C[i],d=this.C[i+1],f=k-i,x=c.x+(d.x-c.x)*f,y=c.y+(d.y-c.y)*f,z=c.z+(d.z-c.z)*f-lift,U=this.u; return o.copy(U.uO.value).addScaledVector(U.uZ.value,z).addScaledVector(U.uX.value,(x/L.W*2-1)*z).addScaledVector(U.uY.value,(1-y/L.H*2)*z); }
  get P(){ return this.C.map((_,i)=>this.spot(i/(N-1),new THREE.Vector3())); }
  update({left,right,home,fill,glow,dt}){ const A=this._a||(this._a=new THREE.Vector3()),B=this._b||(this._b=new THREE.Vector3()),C=this._c||(this._c=new THREE.Vector3()),c=this.S.cam,L=this.L; this.gate+=((home?1:0)-this.gate)*Math.min(1,dt*(home?2.2:5)); this.u.uGate.value=this.gate; this.group.visible=this.gate>.01;
    this.wu.uL.value.copy(left); this.wu.uR.value.copy(right); this.wu.uFill.value=fill; this.wu.uGlow.value=glow;
    A.copy(left).project(c); B.copy(right).project(c); const lx=(A.x*.5+.5)*L.W,ly=(.5-A.y*.5)*L.H,rx=(B.x*.5+.5)*L.W,ry=(.5-B.y*.5)*L.H; c.getWorldDirection(C); const depth=A.copy(left).add(right).multiplyScalar(.5).sub(c.position).dot(C)+.03;
    const p=L.pts.map(q=>q.slice()), bx=(lx+rx)/2, by=(ly+ry)/2, R=L.pts[0]; p[0]=[bx,by,depth,(rx-lx)/2,(ry-ly)/2,0];
    // the sheet is heavy: each part follows the hand later and less than the one before, so a pull runs down it as a wave
    const h=this.past, v=h.length?Math.hypot(bx-h[0][0],by-h[0][1])/Math.max(dt,.008)/L.H:0; h.unshift([bx,by,dt]); if(h.length>150) h.pop(); this.whip+=(Math.min(.7,v*1.6+glow*.16)-this.whip)*Math.min(1,dt*2.5); this.u.uWhip.value=this.still?0:this.whip; this.flow+=this.still?0:dt*(1+this.whip*1.4); this.u.uFlow.value=this.flow+7;
    const ago=s=>{ let i=0; while(i<h.length-1&&s>0) s-=h[i++][2]; return h[i]; }; [0,1,.9,.65,.4,.2].forEach((k,i)=>{ if(i&&p[i]){ const q=ago(i*.16); p[i][0]+=(q[0]-R[0])*k; p[i][1]+=(q[1]-R[1])*k; } });
    const K=p.length-1, at=(u,j)=>{ const x=u*K,i=Math.min(K-1,x|0),f=x-i; return cr(p[Math.max(0,i-1)][j],p[i][j],p[i+1][j],p[Math.min(K,i+2)][j],f); };
    for(let i=0;i<N;i++){ const u=i/(N-1); this.C[i].set(at(u,0),at(u,1),Math.max(depth,at(u,2))); this.Hv[i].set(at(u,3),at(u,4),at(u,5)); } let len=0; for(let i=1;i<N;i++) len+=Math.hypot(this.C[i].x-this.C[i-1].x,this.C[i].y-this.C[i-1].y); this.u.uLen.value=len; }
}
