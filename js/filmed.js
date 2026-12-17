// What makes the cleaner look filmed: weave, folds at the joints, felled seams with stitching, scuffs, wet patches near the blade, brushed rings,
// skin that lets light in, a visor with thickness. All made here; two small tiles are drawn at start-up, nothing is downloaded.
// Everything is laid out in the resting (bind) pose, so it stays on the cloth when he moves.
import * as THREE from 'three';
import { LV, SUIT } from './livery.js';

// ------------------------------------------------------------------ tiles: red, green = slope; blue = height or dirt; alpha = blotches
const mul=s=>()=>((s=(s*16807)%2147483647)/2147483647);
function noise(n,cells,seed){ const r=mul(seed), g=new Float32Array(cells*cells).map(r), o=new Float32Array(n*n), S=x=>x*x*(3-2*x); for(let y=0;y<n;y++){ const v=y/n*cells, j=v|0, fy=S(v-j), a=j*cells, b=((j+1)%cells)*cells; for(let x=0;x<n;x++){ const u=x/n*cells, i=u|0, k=(i+1)%cells, fx=S(u-i); o[y*n+x]=(g[a+i]*(1-fx)+g[a+k]*fx)*(1-fy)+(g[b+i]*(1-fx)+g[b+k]*fx)*fy; } } return o; }
function tile(n,h,b,a,steep){ const d=new Uint8Array(n*n*4), c=x=>Math.max(0,Math.min(255,x)); for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const i=y*n+x, gx=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n], gy=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x]; d[i*4]=c(127.5+gx*steep); d[i*4+1]=c(127.5+gy*steep); d[i*4+2]=c(b[i]*255); d[i*4+3]=c(a[i]*255); }
  const t=new THREE.DataTexture(d,n,n); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true; return t; }
function tiles(){ const n=256, N=n*n, f=noise(n,128,7), h=new Float32Array(N), al=new Float32Array(N);       // ripstop: fine plain weave, a heavier thread every eighth of the tile
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const i=y*n+x, u=x/n*64*Math.PI, v=y/n*64*Math.PI, over=((x>>2)+(y>>2))&1, rib=q=>Math.exp(-Math.pow(((q%32)-16)/2.2,2)); h[i]=.30*(over?Math.abs(Math.sin(u)):Math.abs(Math.sin(v)))+.9*Math.max(rib(x),rib(y))+.18*f[i]; al[i]=f[i]; }
  const cloth=tile(n,h,h.map(x=>x/1.3),al,150);
  const o=[4,8,16,32,64].map((c,i)=>noise(n,c,31+i*17)), w=new Float32Array(N), dirt=new Float32Array(N), bl=new Float32Array(N), q=noise(n,5,91), q2=noise(n,11,92);
  for(let i=0;i<N;i++){ const r=a=>1-Math.abs(a*2-1); w[i]=.62*Math.pow(r(q[i]*.7+o[1][i]*.3),2.2)+.30*Math.pow(r(q2[i]*.75+o[2][i]*.25),2)+.10*o[3][i]; bl[i]=o[0][i]*.5+o[1][i]*.27+o[2][i]*.15+o[3][i]*.08; dirt[i]=Math.pow(o[2][i]*.35+o[3][i]*.3+o[4][i]*.35,1.6)*1.5; }
  return { cloth, worn:tile(n,w,dirt,bl,900) }; }

// ------------------------------------------------------------------ where on the body: (length along the limb, distance from the side seam, nearness of a joint, distance from the front seam)
const SEG=[['Hips',/^(Hips|Spine[123])$/,'Chest',0],['Chest',/^(Spine4|Chest|Neck\d|Head|Clavicle.*|Shoulder.*)$/,'Neck1',.33]]; const JOINT={};
for(const s of ['L','R']) SEG.push([`UpperArm_${s}`,new RegExp(`^UpperArm.*_${s}$`),`Forearm_${s}`,1],[`Forearm_${s}`,new RegExp(`^Forearm.*_${s}$`),`Hand_${s}`,1.27],[`Hand_${s}`,new RegExp(`^(Hand|Thumb.|Index.|Middle.|Ring.|Little.)_${s}$`),`Middle1_${s}`,1.55],[`Thigh_${s}`,new RegExp(`^Thigh.*_${s}$`),`Shin_${s}`,2],[`Shin_${s}`,new RegExp(`^Shin.*_${s}$`),`Foot_${s}`,2.47],[`Foot_${s}`,new RegExp(`^(Foot|Toes)_${s}$`),`Toes_${s}`,2.94]);
const FOLDS=[['Forearm',.115,1],['Shin',.14,1],['UpperArm',.12,.8],['Thigh',.14,.8],['Foot',.10,.7],['Hand',.07,.5]];
function chart(mesh,scale){ const g=mesh.geometry; if(g.attributes.aLimb||!mesh.isSkinnedMesh) return; const K=mesh.skeleton, at={}, v=new THREE.Vector3(); K.bones.forEach((b,i)=>{ const e=K.boneInverses[i].elements; at[b.name]=new THREE.Vector3(-e[12],-e[13],-e[14]); });
  const up=at.Neck1.clone().sub(at.Hips).normalize(), front=at.Clavicle_L.clone().sub(at.Clavicle_R).cross(up).normalize(), S=SEG.map(([a,re,b,o])=>{ const x=at[b].clone().sub(at[a]).normalize(), n=front.clone().addScaledVector(x,-front.dot(x)).normalize(); return {a:at[a],x,n,m:x.clone().cross(n),o}; }), of=K.bones.map(b=>Math.max(0,SEG.findIndex(s=>s[1].test(b.name))));
  const J=[]; for(const [n,r,k] of FOLDS) for(const s of ['L','R']) J.push([at[`${n}_${s}`],r,k]); J.push([at.Spine2,.13,.7]);
  const P=g.attributes.position, I=g.attributes.skinIndex, W=g.attributes.skinWeight, A=new Float32Array(P.count*4), F=new Float32Array(P.count*2), arm=[['UpperArm_R',.545],['Forearm_R',.275],['Hand_R',0]].map(([n,o])=>[SEG.findIndex(q=>q[0]===n),o]); for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).multiplyScalar(scale); let l=0,s=0,f=0,w=0,fs=0,fv=0; const ts=.56+.52*(1.396-Math.atan2(v.y+.05,v.x+.36)), tv=Math.hypot(v.x+.36,v.y+.05)-.52; for(let k=0;k<4;k++){ const q=W.getComponent(i,k); if(q<.004) continue; const c=S[of[I.getComponent(i,k)]], x=v.x-c.a.x,y=v.y-c.a.y,z=v.z-c.a.z; l+=q*(c.o+x*c.x.x+y*c.x.y+z*c.x.z); s+=q*(x*c.n.x+y*c.n.y+z*c.n.z); f+=q*(x*c.m.x+y*c.m.y+z*c.m.z); w+=q; { const a=arm.find(a=>S[a[0]]===c); if(a){ fs+=q*(a[1]-(x*c.x.x+y*c.x.y+z*c.x.z)); fv+=q*((x*c.m.x+y*c.m.y+z*c.m.z)+.35*(x*c.n.x+y*c.n.y+z*c.n.z)); } else { fs+=q*ts; fv+=q*tv; } } } let j=0; for(const [p,r,k] of J) j=Math.max(j,k*Math.exp(-v.distanceToSquared(p)/(r*r))); A[i*4]=l/w; A[i*4+1]=s/w; A[i*4+2]=j; A[i*4+3]=f/w; F[i*2]=fs/w; F[i*2+1]=fv/w; }
  g.setAttribute('aLimb',new THREE.BufferAttribute(A,4)); g.setAttribute('aFlow',new THREE.BufferAttribute(F,2)); return at; }

// ------------------------------------------------------------------ the shader pieces
const HEAD=/* glsl */`
varying vec3 vBind,vBN; varying vec4 vLimb; uniform sampler2D uCloth,uWorn; uniform vec3 uHandR;
uniform mat3 uFM; uniform vec3 uFO,uEyeR,uEyeL,uGaze; float fThin,fGl,fGold,fCov; vec3 fDye;
vec2 fDh; float fCav,fRough,fWet,fAo,fBead; vec4 fT;
vec3 tri(sampler2D t,vec3 p,vec3 w,out vec2 ba){ vec4 X=texture2D(t,p.zy),Y=texture2D(t,p.xz),Z=texture2D(t,p.xy); ba=w.x*X.ba+w.y*Y.ba+w.z*Z.ba; X=X*2.-1.;Y=Y*2.-1.;Z=Z*2.-1.; return w.x*vec3(0.,X.y,X.x)+w.y*vec3(Y.x,0.,Y.y)+w.z*vec3(Z.xy,0.); }
vec2 slope(vec3 g){ return vec2(dot(g,dFdx(vBind)),dot(g,dFdy(vBind))); }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
// water beads: round drops that hold to the surface. Returns height, adds slope.
float beads(vec3 p,vec3 n,float size,float share,inout vec2 dh){ vec3 a=abs(n),DX=dFdx(p),DY=dFdy(p); vec2 u,ux,uy; if(a.x>a.y&&a.x>a.z){ u=p.zy; ux=DX.zy; uy=DY.zy; } else if(a.y>a.z){ u=p.xz; ux=DX.xz; uy=DY.xz; } else { u=p.xy; ux=DX.xy; uy=DY.xy; } vec2 q=u/size,c=floor(q); float s=h13(vec3(c,size*977.)); if(s>share) return 0.; vec2 o=vec2(h13(vec3(c,3.1)),h13(vec3(c,7.7)))*.4+.3; float r=.12+.20*s/share; vec2 d=(q-c-o)/r; float l=dot(d,d); if(l>1.) return 0.; float px=length(abs(ux)+abs(uy))/(size*r); float h=sqrt(1.-l); dh-=vec2(dot(d,ux),dot(d,uy))*1.5*(1.-smoothstep(.5,1.4,px)); return h*(1.-smoothstep(.6,1.6,px)); }
// a felled seam: a groove, the fold beside it, two rows of stitches
void seam(float d,float along,float px,float k){ float w=max(.0019,px*.6), g=exp(-d*d/(w*w)); fCav*=1.-.62*k*g*min(1.,.0019/w*1.6); float m=2.*.0011*d/(w*w)*g; float e=d-.0062, f=exp(-e*e/.000016); m-=2.*.0010*e/.000016*f*step(0.,d); fDh+=k*m*vec2(dFdx(d),dFdy(d));
  float st=(exp(-pow((abs(d)-.0068)/max(.0009,px*.5),2.)))*smoothstep(.30,.42,abs(fract(along/.0085)-.5)); fCav*=1.-.5*k*(1.-smoothstep(.0016,.0042,px))*st; }
`;
// the gear: alpha of the vertex colour is the distance to the nearest edge (1 = 20 mm or more), so stitches and wear follow every edge
const GEAR=/* glsl */`
vec3 fTan; float fE;
float edgeRun(float E,vec3 p){ vec3 T=dFdx(p)*dFdy(E)-dFdy(p)*dFdx(E); float l=length(T); fTan=l>1e-9?T/l:vec3(0.,1.,0.); return dot(p,fTan); }
float stitch(float E,float al,float at,float px){ float d=(E-at)*.02, w=max(.00055,px*.55); return exp(-d*d/(w*w))*smoothstep(.16,.26,.5-abs(fract(al/.0072)-.5))*(1.-smoothstep(.0016,.0040,px)); }
float worn(float E,float n,float px){ return smoothstep(.085+px*18.,.0,E)*smoothstep(.30,.62,n); }
`;
const BODY={
web:/* glsl */`
  float al=edgeRun(fE,vBind), kf=1.-smoothstep(.0007,.0020,px), ph=al/.0027*6.2832; fDh+=kf*.00028*cos(ph)*vec2(dFdx(ph),dFdy(ph)); fCav*=1.-.20*kf*(.5-.5*sin(ph)); tri(uWorn,vBind*9.,tw,bc); tri(uWorn,vBind*2.6,tw,bb);
  alb*=.86+.28*bb.y; alb=mix(alb,alb*2.6+vec3(.015,.02,.035),worn(fE,bc.x*.6+.35,px)*.7); alb=mix(alb,vec3(.24,.33,.60),stitch(fE,al,.24,px)*.75); fRough=mix(.85,1.15,bc.x);
`,
bell:/* glsl */`
  tri(uWorn,vBind*3.,tw,bb); vec3 g=tri(uCloth,vBind*16.,tw,ba); fDh+=slope(g)*.10; tri(uWorn,vBind*8.,tw,bc); alb*=.84+.32*bb.y; alb=mix(alb,alb*1.7+vec3(.01,.014,.03),smoothstep(.55,.95,bc.x)*smoothstep(.55,.95,fAo)*.5); fRough=.85+.4*bc.y; fWet=smoothstep(.42,.20,distance(vBind,uHandR)+(bb.y-.5)*.25); fRough*=mix(1.,.45,fWet); alb*=mix(1.,.75,fWet);
`,
towel:/* glsl */`
  vec3 g=tri(uWorn,vBind*26.,tw,bb); fDh+=slope(g)*.30; g=tri(uCloth,vBind*23.,tw,ba); fDh+=slope(g)*.26; fCav*=1.-.30*(1.-ba.x); tri(uWorn,vBind*5.,tw,bc); alb*=.86+.24*bc.y; alb=mix(alb,vec3(.05,.13,.46),smoothstep(.10+px*8.,.10-px*8.,abs(fE-.42))*.85); 
`,
cloth:/* glsl */`
  vec3 g=tri(uCloth,vBind*12.5,tw,ba); fDh+=slope(g)*AMP_W; fCav*=1.-.16*(1.-ba.x); fT.x=ba.y;
  g=tri(uWorn,vBind*3.1,tw,bb); fDh+=slope(g)*.20*(.35+vLimb.z); vec3 g2=tri(uWorn,vBind.yzx*8.3+.37,tw.yzx,bc); fDh+=slope(g2.zxy)*.055;
  // folds gather at elbow, knee, hip and waist, across the limb
  { float ph=vLimb.x*215.+9.*bb.y+14.*(bc.y-.5)+vLimb.w*16., s=.5+.5*sin(ph), h=pow(s,.55), k=vLimb.z*smoothstep(.25,.85,vLimb.z)*(.55+.9*bb.y); { float sp=length(vec2(dFdx(vLimb.x),dFdy(vLimb.x))), q=sp/max(length(vec2(length(dFdx(vBind)),length(dFdy(vBind)))),1e-6); k*=(1.-smoothstep(1.05,1.6,q))*(1.-smoothstep(.005,.011,sp)); } fDh+=.0052*k*.275*pow(max(s,.06),-.45)*cos(ph)*vec2(dFdx(ph),dFdy(ph)); fCav*=1.-.50*k*(1.-h); }
  seam(vLimb.y,vLimb.x,px,SEAM); 
  float d=distance(vBind,uHandR), w=1.06-d/.66; fWet=smoothstep(.30,.46,w+(bb.y-.5)*1.5); fWet=max(fWet,.75*smoothstep(.60,.70,bb.y+(bc.y-.5)*.5)*smoothstep(.1,-.25,vBind.x)*smoothstep(.35,-.3,vBind.y));
  float grime=smoothstep(.42,.95,bc.x*.8+.45*vLimb.z*bb.y+.25*(1.-fAo)); alb*=mix(vec3(1.),GRIME,grime*.26); alb*=.95+.09*bb.y+.05*(ba.y-.5);
  { float al=edgeRun(fE,vBind), s=fE<.995?stitch(fE,al,.22,px):0.; fCav*=1.-.45*s; alb*=1.-.35*s; fCav*=1.-(fE<.995?.30*exp(-pow((fE-.22)/.10,2.)):0.); }
  alb*=mix(vec3(1.),WETC,fWet*.8); fRough=mix(1.,.40,fWet); fDh*=mix(1.,.62,fWet);
`,
glove:/* glsl */`
  tri(uWorn,vBind*6.,tw,bb); vec3 g=tri(uCloth,vBind*19.,tw,ba); fDh+=slope(g)*.30; fCav*=1.-.22*(1.-ba.x); vec3 g2=tri(uWorn,vBind.yzx*11.,tw.yzx,bc); fDh+=slope(g2.zxy)*.17; fAo*=mix(.25,1.,smoothstep(.30,.88,dot(vColor.rgb,vec3(.3333)))); alb*=mix(.55,1.,fAo);
  seam(vLimb.y,vLimb.x,px,.8); alb*=mix(vec3(1.),vec3(.45,.47,.52),smoothstep(.45,.95,bc.x)*.6); fWet=smoothstep(.25,.6,bb.y+.12); fRough=mix(.95,.42,fWet); alb*=mix(vec3(1.),vec3(.66,.69,.76),fWet);
`,
grip:/* glsl */`
  vec3 a=abs(n0); vec2 u=(a.x>a.y&&a.x>a.z?vBind.zy:a.y>a.z?vBind.xz:vBind.xy)/.0062; u.x+=.5*mod(floor(u.y),2.); vec2 q=fract(u)-.5; float l=length(q), dome=1.-smoothstep(.20,.36,l), kf=1.-smoothstep(.25,.7,px/.0062); vec2 e=-normalize(q+1e-5)*(smoothstep(.16,.27,l)-smoothstep(.27,.38,l)); fDh+=.9*kf*vec2(dot(e,dFdx(u)),dot(e,dFdy(u)))*.0062; alb*=mix(.86,mix(.62,1.25,dome),kf); tri(uWorn,vBind*6.,tw,bb); fRough=mix(.8,.45,smoothstep(.35,.7,bb.y));
`,
rubber:/* glsl */`
  vec3 g=tri(uWorn,vBind*9.,tw,bc); fDh+=slope(g)*.16; tri(uWorn,vBind*2.7,tw,bb); float sc=smoothstep(.50,.92,bc.x); alb=mix(alb,alb*1.5+vec3(.010,.012,.016),sc); fRough=mix(.74,1.15,sc);
  { float foot=smoothstep(2.90,2.93,vLimb.x), ph=vLimb.x/.015*6.2832, kf=1.-smoothstep(.0035,.008,px); fDh+=foot*kf*.0016*cos(ph)*vec2(dFdx(ph),dFdy(ph)); fCav*=1.-.45*foot*kf*(.5-.5*sin(ph)); }
`,
boot:/* glsl */`
  vec3 g=tri(uWorn,vBind*4.2,tw,bb); fDh+=slope(g)*.06; vec3 g2=tri(uWorn,vBind.yzx*13.,tw.yzx,bc); fDh+=slope(g2.zxy)*.06; g=tri(uCloth,vBind*9.,tw,ba);
  float v=vLimb.x, toe=smoothstep(3.052,3.056,v+.05*vLimb.y), quarter=smoothstep(.0,.004,abs(v-2.935)-.030);             // a rubber toe cap, a leather band round the ankle
  fDh+=slope(g)*.35*(1.-toe)*(quarter); fCav*=1.-.10*(1.-ba.x)*quarter*(1.-toe);
  alb=mix(alb,vec3(.040,.058,.125),toe); { float ph=(v-3.085)*330., on=toe*smoothstep(3.075,3.085,v)*smoothstep(3.150,3.140,v)*(1.-smoothstep(.002,.006,px)); fDh+=.0011*on*cos(ph)*vec2(dFdx(ph),dFdy(ph)); fCav*=1.-.4*on*(.5-.5*sin(ph)); } alb*=mix(.50,1.,quarter); fRough=mix(.95,1.25,toe);
  seam(v+.05*vLimb.y-3.048,vLimb.w,px,1.); seam(v-2.902,vLimb.w,px,.9); seam(v-2.968,vLimb.w,px,.9); seam(vLimb.w,v,px,.8*(1.-toe));
  { float ph=v*260.+6.*bb.y, k=exp(-pow((v-2.995)/.035,2.)); fDh+=.0016*k*cos(ph)*vec2(dFdx(ph),dFdy(ph)); fCav*=1.-.22*k*(.5-.5*sin(ph)); }
  float sc=smoothstep(.40,.88,bc.x+.35*smoothstep(2.99,3.08,v)+.12*bb.y-.06); alb*=mix(vec3(1.),vec3(.40,.42,.47),sc*.42); fWet=smoothstep(.50,.62,bb.y); fRough*=mix(1.,.5,fWet); alb*=mix(vec3(1.),vec3(.72,.76,.84),fWet);
`,
steel:/* glsl */`
  float f=vLimb.x*900.; vec4 n1=texture2D(uWorn,vec2(vLimb.x*7.,.37)),n2=texture2D(uCloth,vec2(vLimb.x*41.,vLimb.y*1.7)); float kf=1.-smoothstep(.002,.006,px); fDh+=(n1.x-.5)*.55*vec2(dFdx(vLimb.x),dFdy(vLimb.x)); fRough=1.25+.65*(n2.a-.5)*kf+.5*smoothstep(.5,.9,n1.b); tri(uWorn,vBind*8.,tw,bc); fRough+=.7*smoothstep(.5,.9,bc.x); alb*=.80+.2*n2.a;
`,
shell:/* glsl */`
  vec3 g=tri(uWorn,vBind*3.,tw,bb); fDh+=slope(g)*.022; tri(uWorn,vBind.yzx*10.,tw.yzx,bc); float sc=smoothstep(.50,.92,bc.x+.2*(1.-fAo)); alb*=mix(vec3(1.),vec3(.52,.56,.64),sc*GRIT); fRough=1.+1.1*sc*GRIT*2.;
  if(fE<.995){ float w=max(.0011,px*.6), d=(fE-.30)*.02, e=exp(-d*d/(w*w)); fCav*=1.-.55*e*min(1.,.0011/w*1.6); alb=mix(alb,vec3(.20,.24,.33),worn(fE,bc.x*.55+bb.x*.45,px)*.55); } float near=smoothstep(.95,.35,distance(vBind,uHandR)); 
  #ifdef HELMET
  { vec3 q=vBind-vec3(-.0875,.69,-.16); float a=dot(q,vec3(-.0895,.5539,.8278)), u=dot(q,vec3(-.1261,.8181,-.561)), r=dot(q,vec3(.988,.154,.004)); float s=abs(r)-.052;                 // panel joints over the crown and behind the glass, a painted line, flush screws
    for(int i=0;i<3;i++){ float d=i==0?s:i==1?a+.018:u+.040, on=i==2?step(a,-.018):1.; float w=max(.0016,px*.7), e=on*exp(-d*d/(w*w)); fCav*=1.-.75*e*min(1.,.0016/w*1.5); fDh+=on*2.*.0010*d/(w*w)*e*(i==0?sign(r)*vec2(dFdx(r),dFdy(r)):i==1?vec2(dFdx(a),dFdy(a)):vec2(dFdx(u),dFdy(u))); }
    float line=smoothstep(.0105+px,.0105,abs(s-.016))*step(a,-.018); alb=mix(alb,vec3(.012,.045,.30),line*PAINT);
    vec2 c=vec2(a+.030,mod(atan(u,r)*.19+.02,.04)-.02); float l=length(c)/.0034; fCav*=1.-.6*(1.-smoothstep(.8,1.2+px/.0034,l))*smoothstep(.0034,.0014,px); }
  #endif
  float wetz=smoothstep(.38,.66,bb.y);
  fBead=beads(vBind,n0,BIG,.30*near*wetz+.02,fDh); fBead=max(fBead,beads(vBind+.13,n0,.0075,.30*near*wetz+.03,fDh)); fRough*=1.-.6*step(.01,fBead);
`,
handle:/* glsl */`
  { float y=vBind.y, ph=y/.0075*6.2832, on=smoothstep(.335,.330,y)*smoothstep(.185,.190,y), kf=1.-smoothstep(.002,.005,px); fDh+=on*kf*.0009*cos(ph)*vec2(dFdx(ph),dFdy(ph)); fCav*=1.-.45*on*kf*(.5-.5*sin(ph)); alb*=mix(vec3(1.),vec3(.10,.15,.34),on); tri(uWorn,vBind*8.,tw,bc); alb*=1.-.25*smoothstep(.5,.9,bc.x); fRough=mix(1.,1.9,on); float cap=smoothstep(.222,.219,y); alb=mix(alb,vec3(.016,.034,.12),cap); fCav*=1.-.5*exp(-pow((y-.2205)/max(.0016,px),2.)); fRough=mix(fRough,1.5,cap); }
`,
skin:/* glsl */`
  vec3 F=uFM*(vBind-uFO); float ax=abs(F.x), pf=1.-smoothstep(.00012,.00045,px); fAo=1.; fThin=vColor.a;
  vec3 g=tri(uWorn,vBind*23.,tw,bb); fDh+=slope(g)*.060; g=tri(uWorn,vBind.yzx*71.,tw.yzx,bc); fDh+=slope(g.zxy)*.040*(1.-smoothstep(.0004,.0012,px));
  vec4 k4=vec4(F.x/.024,(F.y+.0268)/.0072,F.x/.045,(F.y-.078)/.016), k2=k4*k4; vec2 k6=vec2(F.x/.021,(F.y+.0165)/.0060); k6*=k6; float lips=exp(-k2.x*k2.x-k2.y*k2.y)*step(.09,F.z), nose=exp(-dot(F-vec3(0.,.004,.140),F-vec3(0.,.004,.140))/.00042), brow=exp(-k2.z-k2.w), beard=max(smoothstep(.016,.044,-F.y)*smoothstep(.012,.030,ax),max(smoothstep(.034,.046,-F.y),exp(-k6.x-k6.y)))*(1.-lips)*smoothstep(.078,.060,ax);
  if(pf>0.){ vec3 DX=dFdx(vBind),DY=dFdy(vBind); vec2 u,ux,uy; if(tw.x>tw.y&&tw.x>tw.z){ u=vBind.zy; ux=DX.zy; uy=DY.zy; } else if(tw.y>tw.z){ u=vBind.xz; ux=DX.xz; uy=DY.xz; } else { u=vBind.xy; ux=DX.xy; uy=DY.xy; }   /* slopes from the point itself: no seam where the side changes */ vec2 q=u/.00105,c=floor(q); vec2 o=vec2(h13(vec3(c,1.7)),h13(vec3(c,5.3)))*.6+.2,d=q-c-o; float l=dot(d,d)*(16.+10.*h13(vec3(c,9.1))), e=exp(-l)*pf*(1.-lips)*(.45+.9*nose); vec2 sl=d*e*22.; fDh+=(sl.x*vec2(ux.x,uy.x)+sl.y*vec2(ux.y,uy.y))*.055*(.4+1.2*bc.y); fCav*=1.-.13*e;                     // pores
    q=u/.00082+7.3; c=floor(q); o=vec2(h13(vec3(c,2.9)),h13(vec3(c,6.1)))*.5+.25; d=(q-c-o)*vec2(1.,.62); e=exp(-dot(d,d)*26.)*(1.-smoothstep(.00022,.00065,px))*beard*step(.18,h13(vec3(c,4.4))); alb=mix(alb,vec3(.05,.032,.028),e*.80); }                                               // stubble
  { float far=smoothstep(.0009,.0030,px), b=ax-.032; vec2 bq=vec2(b/.019,(F.y-.0632+b*b*9.)/.0042), eq=vec2(b/.0150,(F.y-.0500)/.0030), mq=vec2(F.x/.026,(F.y+.0262)/.0020); bq*=bq; eq*=eq; mq*=mq; alb*=1.-far*step(.05,F.z)*clamp(.90*exp(-bq.x-bq.y)+.85*exp(-eq.x-eq.y)+.65*exp(-mq.x-mq.y),0.,.90); }      // small on the page: brow, lash line and mouth stay readable
  { float ly=F.x*1450.+2.*bb.y; fDh+=lips*pf*.00007*cos(ly)*vec2(dFdx(ly),dFdy(ly)); }
  alb*=.94+.12*bb.y; float warm=bc.y-.5; alb*=vec3(1.+.07*warm,1.-.06*warm,1.-.08*warm); fRough=1.02-.26*nose-.16*brow-.42*lips+.22*beard+.35*(bc.y-.5);
`,
eye:/* glsl */`
  vec3 F=uFM*(vBind-uFO), C=F.x<0.?uEyeR:uEyeL, d=normalize(F-C), gx=normalize(cross(vec3(0.,1.,0.),uGaze)), gy=cross(uGaze,gx); fAo=1.; vec2 q=vec2(dot(d,gx),dot(d,gy)); float a=length(q)+(dot(d,uGaze)<0.?2.:0.), f=atan(q.y,q.x), w=max(.012,px/.0165);
  float fib=.5+.28*sin(f*37.+6.*sin(f*5.))+.22*sin(f*83.+3.*sin(f*11.)), up=(F.y-C.y)/.0165; vec3 iris=mix(vec3(.050,.085,.15),vec3(.20,.31,.46),fib*smoothstep(.12,.26,a)); iris=mix(iris,vec3(.30,.19,.075),smoothstep(.215,.15,a)*.75); iris*=mix(.25,1.,smoothstep(.385,.325,a))*(1.+.7*smoothstep(.1,-.6,up*2.));
  vec3 white=mix(vec3(.44,.41,.40),vec3(.42,.22,.19),smoothstep(.55,1.05,a)*.75); white*=1.-.10*smoothstep(.6,.9,texture2D(uWorn,vBind.xy*31.).b);
  alb*=mix(mix(vec3(.004),iris,smoothstep(.150-w,.150+w,a)),white,smoothstep(.375-w,.375+w*1.6,a)); alb*=mix(1.,.34,smoothstep(.02,.48,up)); fRough=1.;
`,
hard:/* glsl */`
  vec3 g=tri(uWorn,vBind*9.,tw,bb); fDh+=slope(g)*.07; g=tri(uWorn,vBind.yzx*31.,tw.yzx,bc); fDh+=slope(g.zxy)*.05*(1.-smoothstep(.001,.004,px)); float al=edgeRun(fE,vBind);
  alb*=.88+.22*bb.y; alb=mix(alb,alb*2.2+vec3(.02,.028,.05),worn(fE,bb.x*.5+bc.x*.5+.1,px)*.75); float s=fE<.995?stitch(fE,al,.26,px):0.; alb=mix(alb,vec3(.22,.31,.58),s*.6); fCav*=1.-(fE<.995?.35*exp(-pow((fE-.26)/.09,2.)):0.); fRough=.80+.35*bc.y;
` };
const KIND={ handle:'handle',suit_white:'cloth',suit_blue:'cloth',cap:'cloth',cloth:'cloth',glove:'glove',glove_grip:'grip',rubber:'rubber',steel:'steel',blade_steel:'steel',boot_white:'boot',shell_white:'shell',shell_blue:'shell',tank:'shell',skin:'skin',eye:'eye',belt:'hard',pad:'hard',boot_blue:'hard',trim:'hard',web:'web',bellows:'bell',towel:'towel',bristle:'towel',frame:'shell',toolgrip:'grip' };

const DYED=/^(suit_white|suit_blue|shell_white|shell_blue|pad|frame|glove|bellows)$/, GILT=/^(steel|trim|blade_steel|handle)$/;
// the dye: laid into the cloth before weave, folds, seams, dirt and wet, so all of those stay on top of it; on a shell it is paint that stops short of the edge
const DYEIN=(name,kind)=>/* glsl */`{ vec2 w=foldS(vFlow); w.x=.15+.68*w.x*mix(w.x,1.,.45); float lum=dot(alb,vec3(.3333)), tex=clamp(lum/${/white|frame/.test(name)?'.80':name==='glove'?'.30':name==='bellows'?'.05':'.066'},.45,1.15)${name==='pad'||name==='bellows'?'*.55':''}; ${kind==='shell'?'float rim=smoothstep(.20,.20+max(px*50.,.02),fE); fGold=w.y*(1.-rim)*smoothstep(.0,.02,fE)*step(fE,.995)*step(-.05,vBind.y); w.y*=rim;':''} vec3 dye=dyeOf(w.x)*tex; alb=mix(alb,dye,w.y); fDye=dye*w.y; fCov=w.y; ${kind==='shell'?'alb=mix(alb,GOLD*tex,fGold);':''} fGl=smoothstep(.35,.95,w.x)*(.45+.55*sin(vFlow.x*6.-uLt*.45+vFlow.y*4.)); }`;
// gold at a few chosen places only: harness buckles and emblem on the chest, the clamp of the squeegee
const GILD=/* glsl */`{ float g=step(-.16,vBind.x)*step(.0,vBind.z)*step(-.02,vBind.y)*step(vBind.y,.50)*step(vBind.x,.20); float c=step(distance(vBind,vec3(-.808,.416,-.128)),.072); g=max(g,c); fGold=g+2.*c; alb=mix(alb,GOLD*clamp(dot(alb,vec3(.3333))/ALB,.5,1.15),g); }`;
function film(m,name,U){ const kind=KIND[name]; if(!kind&&name!=='visor') return; const set=o=>{ for(const k in o) if(k in m) m[k]?.setRGB?m[k].setRGB(...o[k]):m[k]=o[k]; };
  if(kind==='cloth'){ set(name==='suit_white'?{color:[.90,.925,.97],envMapIntensity:1.25,sheen:1,sheenRoughness:.42,sheenColor:[.10,.12,.17]}:{...(name==='suit_blue'?{color:[.010,.036,.185]}:{}),sheen:1,sheenRoughness:.38,sheenColor:[.07,.13,.34]}); }
  if(kind==='skin') set({sheen:0,roughness:.60}); if(name==='pad') set({color:[.018,.042,.17]}); if(name==='boot_white') set({color:[.84,.87,.93]}); if(name==='glove') set({color:[.11,.20,.56],roughness:.7}); if(name==='shell_white') set({color:[.62,.655,.72],envMapIntensity:1.5});
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U,LV); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aLimb; attribute vec2 aFlow; varying vec2 vFlow; varying vec3 vBind,vBN; varying vec4 vLimb;').replace('#include <begin_vertex>',`#include <begin_vertex>\nvBind=position*${U.scale.toFixed(4)}; vBN=normal; vLimb=aLimb; vFlow=aFlow;`);
    let f=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vFlow;\n'+HEAD+GEAR+(DYED.test(name)||GILT.test(name)?SUIT:''));
    if(name==='visor') f=glass(f); else {
      f=f.replace('#include <color_fragment>',`#include <color_fragment>
  fDh=vec2(0.); fCav=1.; fRough=1.; fWet=0.; fBead=0.; fT=vec4(0.); fAo=1.; fGl=0.; fGold=0.; fCov=0.; fDye=vec3(0.);
  #if defined(USE_COLOR_ALPHA)||defined(USE_COLOR)
  fAo=smoothstep(.10,.68,dot(vColor.rgb,vec3(.3333)));
  #endif
  #ifdef USE_COLOR_ALPHA
  fE=vColor.a;
  #else
  fE=1.;
  #endif
  NEUTRAL
  { vec3 alb=diffuseColor.rgb, n0=normalize(vBN), tw=pow(abs(n0),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec2 ba=vec2(0.),bb=vec2(0.),bc=vec2(0.); float px=length(fwidth(vBind));
  ${DYED.test(name)?DYEIN(name,kind):GILT.test(name)?GILD.replace('ALB',name==='trim'?'.35':name==='handle'?'.26':'.61'):''}
  ${BODY[kind]}
  diffuseColor.rgb=alb*mix(1.,fCav,.6); }`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  ${DYED.test(name)?'totalEmissiveRadiance+=fDye*fAo*(.42+.55*fGl)+GOLD*fGold*.13;   // the water he wears keeps a little of its own light':''}`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\n  ${DYED.test(name)||GILT.test(name)?'metalnessFactor=mix(metalnessFactor,.80,min(fGold,1.));':''}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*fRough,.05,1.);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float d=dot(sx,r1)*faceDirection; vec3 g=sign(d)*(fDh.x*r1+fDh.y*r2); normal=normalize(abs(d)*normal-g); }`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
  { float ao=fAo*fCav; reflectedLight.indirectDiffuse*=mix(.30,1.,ao); reflectedLight.indirectSpecular*=mix(.12,1.,ao*ao); reflectedLight.directDiffuse*=mix(.50,1.,ao); reflectedLight.directSpecular*=mix(.25,1.,ao); reflectedLight.directSpecular*=1.-.60*fCov;
  ${kind==='skin'?`reflectedLight.directSpecular=min(reflectedLight.directSpecular*.5,vec3(.035)); reflectedLight.directDiffuse*=vec3(.86,.84,.83);   /* the water's light reaches his face soft and a little warm, never as white lines */ float rimS=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.215,.178,.172)+vec3(.10,.20,.55)*rimS*.5);`:kind==='eye'?`vec3 hc=normalize(vec3(-.36,.42,.83)); vec2 k=vec2(dot(normal,normalize(cross(vec3(0.,1.,0.),hc))),dot(normal,normalize(cross(hc,vec3(1.,0.,0.))))); float cl=smoothstep(.115,.085,abs(k.x+.25*k.y))*smoothstep(.15,.115,abs(k.y))*step(0.,dot(normal,hc)); reflectedLight.directSpecular+=vec3(.80,.90,1.)*cl*1.5; reflectedLight.indirectDiffuse+=diffuseColor.rgb*.14;`:''} }`); }
    if(kind==='skin') f=f.replace('#include <lights_physical_pars_fragment>',THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF','{ float nl=dot(geometryNormal,directLight.direction); vec3 w=vec3(.24,.095,.045), q=clamp((nl+w)/(1.+w),0.,1.); irradiance=directLight.color*(mix(q,q*q,.45)+fThin*vec3(1.,.24,.10)*.36*saturate(.35-nl)); }   /* light goes into skin and comes out redder */\n\treflectedLight.directDiffuse += irradiance * diffuseBRDF'));
    s.fragmentShader=f.replaceAll('BIG',name==='shell_white'||name==='frame'?'.0135':'.017').replaceAll('GRIT',name==='tank'?'.55':'.30').replaceAll('PAINT',name==='shell_white'?'1.':'0.').replace('NEUTRAL',/white|glove|belt/.test(name)?`#if defined(USE_COLOR_ALPHA)||defined(USE_COLOR)\n  { float L=dot(vColor.rgb,vec3(.3333)); diffuseColor.rgb=diffuse*min(1.,L/.58)*mix(.93,1.,smoothstep(.55,.95,L))*vec3(.965,.985,1.03); }\n  #endif`:'').replace('#include <opaque_fragment>',name==='visor'?'#include <opaque_fragment>':`${kind==='skin'?'outgoingLight*=1.62/(1.+.82*max(outgoingLight.r,outgoingLight.b)); ':''}{ float ex=max(0.,outgoingLight.b-.85)*(1.-.75*fCov); outgoingLight+=ex*vec3(.40,.33,-.34); }   // strong light turns cloth white, never cyan\n#include <opaque_fragment>`).replaceAll('AMP_W',name==='suit_white'?'.09':'.10').replaceAll('SEAM',/^suit/.test(name)?'1.':'0.').replaceAll('GRIME',name==='suit_white'?'vec3(.56,.60,.68)':'vec3(.60,.66,.80)').replaceAll('WETC',name==='suit_white'?'vec3(.64,.71,.84)':'vec3(.62,.68,.84)'); };
  m.customProgramCacheKey=()=>'filmed-'+name; m.needsUpdate=true; }

// the visor: two surfaces of thick glass, the streak and the stars lying across it, a few beads of water
function glass(f){ return f.replace('varying vec4 vLimb;','varying vec4 vLimb; uniform vec3 uBL,uBR,uFall,uFaceW; uniform float uSheet,uFace;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  vec3 fc=(viewMatrix*vec4(uFaceW,1.)).xyz, fr=-normalize(vViewPosition); float clr=uFace>0.?1.-smoothstep(.088,.138,length(fc-fr*dot(fc,fr))/uFace):0.;      // 1 where the glass lies across his face
  fDh=vec2(0.); fBead=beads(vBind,normalize(vBN),.019,.10*(1.-clr),fDh); fBead=max(fBead,beads(vBind+.21,normalize(vBN),.0085,.06*(1.-.85*clr),fDh));
  { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float d=dot(sx,r1)*faceDirection; vec3 g=sign(d)*(fDh.x*r1+fDh.y*r2); normal=normalize(abs(d)*normal-g); }`)
  .replace('#include <opaque_fragment>',`
  { vec3 V=normalize(vViewPosition), N=normal; float nv=saturate(dot(N,V)), F=.045+.955*pow(1.-nv,4.2);
    vec3 R=reflect(-V,N), R2=reflect(-V,normalize(N+vec3(.0,.06,.05))); vec3 add=vec3(0.);
    for(int i=0;i<2;i++){ vec2 r=N.xy-(i==0?vec2(0.):vec2(.035,-.055)); float y=r.y-.40-.62*r.x+.95*r.x*r.x, w=.026+.075*smoothstep(.75,.0,r.x); float band=exp(-pow(y/w,2.))*smoothstep(-.12,.16,r.x)*smoothstep(.92,.55,r.x); float strand=.55+.45*sin(y*130.+2.5*sin(r.x*9.)); add+=(i==0?.45:.16)*band*strand*mix(vec3(.10,.30,1.),vec3(.85,.93,1.),smoothstep(.35,.95,band)); }
    { vec3 q=R*26.,c=floor(q); float h=h13(c+5.); vec3 o=q-c-.5; float pw=max(.10,length(fwidth(q))*.6); add+=step(.90,h)*exp(-dot(o,o)/(pw*pw))*min(1.,.012/(pw*pw))*vec3(.45,.65,1.)*1.4; }
    { mat3 I=transpose(mat3(viewMatrix)); vec3 P=I*(-vViewPosition-viewMatrix[3].xyz), D=I*reflect(-V,normalize(N+vec3(-.36,.10,0.))), X=uBR-uBL, n=cross(X,uFall); float dn=dot(D,n), t=dot(uBL-P,n)/(abs(dn)<1e-4?1e-4:dn);      // the sheet of water, mirrored: the ray from the glass meets the plane it hangs in
      if(t>0.){ vec3 h=P+D*t-uBL; float a=dot(h,X)/dot(X,X), b=dot(h-X*a,uFall)/dot(uFall,uFall); float in_=smoothstep(-.10,.08,a)*smoothstep(1.12,.90,a)*smoothstep(-.02,.02,b)*smoothstep(1.,.25,b); float st=texture2D(uWorn,vec2(a*1.6+b*.35,b*.22)).a, s2=texture2D(uWorn,vec2(a*5.+b*.8,b*.5+.3)).a; float w=smoothstep(.30,.75,st*.65+s2*.35); add+=.55*uSheet*in_*(mix(vec3(.03,.13,.75),vec3(.70,.85,1.),w*w)*(.35+1.15*w)); add+=uSheet*vec3(.9,.95,1.)*exp(-pow(b/.018,2.))*smoothstep(-.02,.02,a)*smoothstep(1.02,.98,a)*.35; } }
    add*=mix(1.,.03,clr);
    float edge=pow(1.-nv,3.); outgoingLight=min(totalSpecular,vec3(mix(50.,1.2,clr)))*(.55+F)*mix(1.,.025,clr)+totalEmissiveRadiance+add*(.42+1.5*F)+vec3(.03,.10,.38)*edge*.8; outgoingLight+=fBead>.01?vec3(.30,.48,1.)*pow(fBead,6.)*.10:vec3(0.);
    diffuseColor.a=clamp(.07+.55*edge+.10*step(.01,fBead)*(1.-fBead),0.,1.); }
  #include <opaque_fragment>`).replace('#include <premultiplied_alpha_fragment>',''); }

export function makeFilmed(A,scale){ const T=tiles(), U={uCloth:{value:T.cloth},uWorn:{value:T.worn},uHandR:{value:new THREE.Vector3()},uBL:{value:new THREE.Vector3()},uBR:{value:new THREE.Vector3(1,0,0)},uFall:{value:new THREE.Vector3(0,-1,0)},uSheet:{value:0},uFace:{value:0},uFaceW:{value:new THREE.Vector3()},uFM:{value:new THREE.Matrix3()},uFO:{value:new THREE.Vector3()},uEyeR:{value:new THREE.Vector3()},uEyeL:{value:new THREE.Vector3()},uGaze:{value:new THREE.Vector3(0,0,1)}}; Object.defineProperty(U,'scale',{value:scale,enumerable:false}); const seen=new Set(), ex=A.gltf.asset?.extras||{};
  if(ex.faceFrom){ const a=ex.faceAxes.map(x=>x/ex.faceScale); U.uFM.value.set(...a); U.uFO.value.set(...ex.faceFrom); U.uEyeR.value.set(...ex.eyes[0]); U.uEyeL.value.set(...ex.eyes[1]); U.uGaze.value.set(...ex.gaze); const c=new THREE.Vector3(-.030,.018,.11).multiplyScalar(ex.faceScale**2).applyMatrix3(U.uFM.value.clone().transpose()).add(U.uFO.value); Object.defineProperty(U,'face',{value:c,enumerable:false}); }
  A.group.traverse(o=>{ if(!o.isMesh||!(KIND[o.material.name]||o.material.name==='visor')) return; const at=chart(o,scale); if(at){ U.uHandR.value.copy(at.Hand_R); if(U.face&&!U.headDone){ Object.defineProperty(U,'headDone',{value:true,enumerable:false}); U.face.sub(at.Head); } } if(!o.geometry.attributes.aLimb) return; const m=o.material; if(seen.has(m)) return; seen.add(m); if(m.name==='visor'){ m.premultipliedAlpha=true; m.clearcoat=0; m.roughness=.05; } film(m,m.name,U); if(/^Helmet/.test(o.name)&&/^shell/.test(m.name)) m.defines={...m.defines,HELMET:''}; }); return U; }
