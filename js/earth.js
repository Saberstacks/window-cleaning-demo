// THE EARTH, its sun, and the haze of light that ties it to the water and the man.
// The globe is drawn exactly (one quad, one shader) from four small maps of our own (tools/earth-bake.py); it never needs more triangles and its edge is never a polygon.
// Where it stands and where the light comes from: river-path.js. Colours out of here are final (no tone mapping); alpha 253/255 tells palette.js to leave it alone.
import * as THREE from 'three';
import { plan, SUN } from './river-path.js';

const RAD=Math.PI/180, MAP={lon:-96,lat:37,rm:2*Math.sin(62*RAD/2)};                        // the same three numbers as in the bake
// how the globe is turned: where the Ohio valley stands on the disc (-1..1, right and up), and how far the whole is leaned
const POSE={ wide:{at:[.50,.718],roll:8}, tall:{at:[.50,.72],roll:8} }, HOME=[-84.5,39.1];
const TOWNS={};
const ll=(lo,la)=>new THREE.Vector3(Math.cos(la*RAD)*Math.sin(lo*RAD),Math.sin(la*RAD),Math.cos(la*RAD)*Math.cos(lo*RAD));
const facing=(lon,lat,roll)=>new THREE.Matrix4().makeRotationZ(roll*RAD).multiply(new THREE.Matrix4().makeRotationX(lat*RAD)).multiply(new THREE.Matrix4().makeRotationY(-lon*RAD));   // world of lon/lat -> the disc, x right, y up, z to us
// the turn that puts a place at a point of the disc
function turnTo([lon,lat],[x,y],roll){ let a=lon-25,b=lat-40; const v=ll(lon,lat),p=new THREE.Vector3(); for(let i=0;i<80;i++){ p.copy(v).applyMatrix4(facing(a,b,roll)); a+=(p.x-x)*45; b+=(p.y-y)*45; b=Math.max(-75,Math.min(75,b)); } return [a,b]; }

const HEAD=/* glsl */`precision highp float; varying vec2 p; uniform vec3 uSun,uSunC; uniform float uPx,uDawn,uShow,uT,uBig; uniform vec2 uSunP;
float hh(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
float n2(vec2 x){ vec2 i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y); }
vec3 film(vec3 x){ x=max(x,0.); return 1.-exp(-x*(1.+.55*x)); }
vec3 out8(vec3 c){ c=film(c); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); float n=hh(gl_FragCoord.xy)+hh(gl_FragCoord.xy+7.7)-1.; return max(c+n*1.2/255.*step(.004,c.b),0.); }
`;
const BALL=HEAD+/* glsl */`uniform sampler2D tLand,tCloud,tSea,tCity; uniform mat3 uM; uniform float uBeat,uWarm; uniform vec3 uHouse,uWater; uniform vec2 uTurn;
vec2 at(vec3 s){ s.y=-s.y; return .5+s.xy*(1.41421356/sqrt(max(1.+s.z,.02)))/${(2*MAP.rm).toFixed(5)}*vec2(1.,1.); }
void main(){ float r2=dot(p,p),r=sqrt(r2); 
  float px=uPx; if(r>1.+px) discard; float cov=smoothstep(1.+px*.5,1.-px*.5,r); float z=sqrt(max(0.,1.-r2)); vec3 n=vec3(p,z), s=uM*n;
  vec2 uv=at(s); vec3 alb=texture2D(tLand,uv).rgb; alb=mix(alb/12.92,pow((alb+.055)/1.055,vec3(2.4)),step(.04045,alb)); { float y=dot(alb,vec3(.25,.6,.15)); alb=max(mix(vec3(y),alb,1.18),0.); } float sea=smoothstep(.35,.65,texture2D(tSea,uv).r); { vec2 e=abs(uv-.5); float off=smoothstep(.44,.495,max(e.x,e.y)); alb=mix(alb,vec3(.004,.030,.19),off); sea=max(sea,off); }   /* past the end of the map: open ocean */
  // clouds float a little above the ground and drift; nearer detail is grown here, so they stay crisp at any size
  vec3 sc=uM*normalize(n*1.0+vec3(p*.010,0.)); float ca=cos(uTurn.x),sa=sin(uTurn.x); sc.xz=mat2(ca,-sa,sa,ca)*sc.xz; vec2 cu=at(sc); vec2 ce=abs(cu-.5); float c=texture2D(tCloud,cu).r*(1.-smoothstep(.42,.495,max(ce.x,ce.y)));
  float f=n2(cu*760.)*.55+n2(cu*1700.)*.3+n2(cu*3600.)*.15; c=clamp(c+(f-.5)*.24*c*(1.-c)*3.,0.,1.); c*=.15+.85*smoothstep(.035,.13,distance(n,uHouse));      // the sky is clear over the house
  vec3 ls=uM*uSun; ls.xz=mat2(ca,-sa,sa,ca)*ls.xz; float mu=dot(n,uSun); vec2 to=(ls.xy-sc.xy*dot(ls,sc))*vec2(1.,-1.); float low=1.-smoothstep(.1,.7,mu);
  float sh=texture2D(tCloud,cu+to*(.0035+.0045*low)).r, up=texture2D(tCloud,cu+to*.0022).r, dn=texture2D(tCloud,cu-to*.0022).r;
  float day=smoothstep(-.06,.55,mu), k=max(mu,0.);
  vec3 sunC=uSunC*mix(vec3(1.,.78,.48),vec3(1.),smoothstep(.0,.20,mu))*(.16*smoothstep(-.10,.10,mu)+1.42*pow(k,.85))*uDawn;        // low sun is gold, never red
  vec3 sky=vec3(.10,.24,.70)*smoothstep(.02,.45,mu)*.30*uDawn;
  vec3 g=alb*(sunC*(1.-.62*sh*(1.-c))*1.75+sky);
  // water: a broad silk sheen and a hard glint, broken by waves and by the weather above
  vec3 w=normalize(n+vec3(n2(uv*1900.)-.5,n2(uv*1900.+9.)-.5,0.)*.05), hv=normalize(uSun+vec3(0.,0.,1.)); float nh=max(dot(w,hv),0.); g+=sea*(1.-.8*sh)*smoothstep(0.,.2,mu)*uDawn*uSunC*(vec3(.10,.26,.62)*pow(nh,9.)*.55+vec3(.75,.88,1.)*pow(nh,46.)*.55+vec3(1.,.95,.82)*pow(nh,340.)*1.5);
  // night: moonlit blue, gold towns
  float nt=smoothstep(.16,-.14,mu); g+=nt*(alb*vec3(.10,.17,.42)*.30+vec3(.0015,.005,.020));
  float ct=texture2D(tCity,uv).r; ct=max(ct-.035,0.); float tw=.9+.1*sin(uT*.9+n2(uv*700.)*30.); vec3 town=(vec3(1.,.46,.09)*ct*1.05+vec3(1.,.72,.32)*ct*ct*ct*2.4)*tw*smoothstep(.30,-.06,mu)*(1.-.80*c)*.72;
  // clouds: white tops, blue shade, silver edges, gold where the sun is low
  float rel=clamp(.92+(dn-up)*2.4+(c-sh)*.8,.26,1.6); vec3 cc=(sunC*.98*rel*(.55+.45*c)+sky*1.7+vec3(.004,.010,.030)*nt); float ck=c*c*(3.-2.*c); g=mix(g,cc,ck*.97)+town;
  // the air, seen through more of it toward the edge
  float lim=1.-z, fr=pow(lim,3.2), lit=smoothstep(-.32,.50,mu)*uDawn; g*=1.-.45*fr*lit; g+=(vec3(.05,.17,.72)*pow(lim,2.2)*.20+vec3(.18,.46,1.)*fr*.95+vec3(.75,.90,1.)*pow(lim,9.)*1.1)*lit;
  g+=vec3(1.,.55,.18)*exp(-pow((mu+.00)*9.,2.))*fr*.07*uDawn;                                       // a thread of gold where day ends
  g+=uWater*pow(lim,3.6)*smoothstep(.1,1.,p.y*.8+p.x*.5)*.30;                                      // the sea that left it shines back on it
  // the one house: a small steady lamp with its own pool of light
  float d=distance(n,uHouse)*pow(uBig,.6)+(1.-step(0.,uHouse.z))*9.; float q=uWarm*(1.+.7*uBeat); float da=distance(n,uHouse); g*=1.-.62*exp(-da*da*150.); g+=alb*vec3(1.,.50,.14)*q*2.4*exp(-da*17.); /* it lights the land round it */ { float w=1.1*uPx/max(z,.3), r0=.034; float rings=.95*smoothstep(w*1.6,0.,abs(da-r0)); for(int i=0;i<2;i++){ float k=fract(uT*.22+float(i)*.5); rings+=.85*(1.-k)*(1.-k)*smoothstep(w*1.8,0.,abs(da-mix(r0,.112,1.-(1.-k)*(1.-k)))); } g+=step(0.,uHouse.z)*uWarm*vec3(1.,.52,.11)*rings*1.25; }
  { vec2 l=(p-uHouse.xy)/uBig*2.2; float st=exp(-abs(l.y)*420.)*exp(-abs(l.x)*38.)+exp(-abs(l.x)*420.)*exp(-abs(l.y)*38.); g+=q*vec3(1.,.72,.32)*st*1.3; }
  g+=q*(vec3(1.,.42,.07)*(.42*exp(-d*12.)+1.9*exp(-d*32.))+vec3(1.,.74,.34)*4.2*exp(-d*d*3000.)+vec3(1.,.95,.85)*6.*exp(-d*d*46000.));
  // sunlight scattering in the haze over the lit edge
  float sd=distance(p,uSunP)*uBig; g+=uSunC*uDawn*(vec3(.55,.74,1.)*.30*exp(-sd*4.6)+vec3(1.,.88,.62)*.75*exp(-sd*12.));
  { float l=smoothstep(-.50,.75,dot(vec3(p/max(r,1e-4),0.),uSun))*uDawn; g=mix(((vec3(.55,.78,1.)*1.25+vec3(.10,.34,1.)*.95+vec3(.035,.13,.62)*.42)*(l*l+.05)+vec3(.0015,.0055,.025)),g,cov); }   /* its rim is mixed with the air here, so no half-solid pixels are left for the water to trip over */ gl_FragColor=vec4(out8(g*uShow),.99216); }`;
const AIR=HEAD+/* glsl */`uniform float uK; void main(){ float r=length(p),h=max(r-1.,0.)*uBig; if(r<.97) discard; vec3 d=vec3(p/max(r,1e-4),0.); float mu=dot(d,uSun), lit=smoothstep(-.50,.75,mu)*uDawn; vec2 q=p-uSunP; float sd=length(q);
  vec3 c=(vec3(.55,.78,1.)*1.25*exp(-h*62.)+vec3(.10,.34,1.)*.95*exp(-h*21.)+vec3(.035,.13,.62)*.42*exp(-h*6.2))*(lit*lit+.05)+vec3(.03,.11,.50)*.05*exp(-h*9.);
  c*=uShow*smoothstep(.95,.25,h); gl_FragColor=vec4(out8(c),0.); }`;
const SUNF=HEAD+/* glsl */`uniform float uK; void main(){ vec2 q=(p-uSunP)*uBig; float d=length(q), a=atan(q.y,q.x), r=length(p); float open=mix(.16,1.,smoothstep(.93,1.03,r));          // most of it stands behind the edge
  float ray=.55+.45*n2(vec2(a*9.+uT*.02,3.))+.35*n2(vec2(a*31.-uT*.03,9.)); vec3 c=vec3(1.,.98,.94)*2.6*exp(-d*d*1500.)+vec3(1.,.93,.80)*1.15*exp(-d*25.)+vec3(1.,.74,.36)*.30*exp(-d*9.5)*ray+vec3(.30,.50,1.)*.20*exp(-d*3.6)*ray;
  float e1=.9,ce=cos(e1),se=sin(e1); vec2 l=vec2(dot(q,normalize(vec2(-uSunP.y,uSunP.x))),dot(q,normalize(uSunP))); c+=vec3(1.,.95,.86)*(1.3*exp(-abs(l.y)*260.)*exp(-abs(l.x)*7.5)+.55*exp(-abs(l.x)*330.)*exp(-abs(l.y)*11.)); // a lens' thin star, along the edge
  c*=open*uDawn*uShow*uK*smoothstep(1.35,.5,d); gl_FragColor=vec4(out8(c),0.); }`;

export function createEarth({coarse=false,slug='',fit=null}={}){
  const tag=coarse?'.phone':'', L=new THREE.TextureLoader(), group=new THREE.Group(), tint=c=>new THREE.Vector3(...c), maps=[], blank=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1); blank.needsUpdate=true;
  const map=(n,u)=>new Promise(ok=>L.load(`assets/earth-${n}${tag}.webp`,t=>{ t.flipY=false; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=coarse?2:8; t.colorSpace=THREE.NoColorSpace; if(n!=='land') t.format=THREE.RedFormat; U[u].value=t; maps.push(t); ok(); },undefined,()=>{ console.warn('earth map',n); ok(); }));
  const U={ tLand:{value:blank},tCloud:{value:blank},tSea:{value:blank},tCity:{value:blank},uM:{value:new THREE.Matrix3()},uSun:{value:tint(SUN.dir).normalize()},uSunC:{value:tint(SUN.color||[1,.97,.92])},uSunP:{value:new THREE.Vector2()},uHouse:{value:new THREE.Vector3(0,0,1)},uWater:{value:new THREE.Vector3(.10,.26,.95)},uTurn:{value:new THREE.Vector2()},uPx:{value:.003},uBig:{value:1},uDawn:{value:1},uShow:{value:1},uT:{value:0},uBeat:{value:0},uWarm:{value:1},uK:{value:1},uBox:{value:new THREE.Vector4()} };
  const vs=s=>/* glsl */`varying vec2 p; uniform vec4 uBox; void main(){ p=position.xy*${s.toFixed(2)}; gl_Position=vec4(uBox.xy+p*uBox.zw,(-projectionMatrix[2][2]*118.+projectionMatrix[3][2])/118.,1.); }`, quad=new THREE.PlaneGeometry(2,2);
  const add={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
  const mk=(fs,size,order,o)=>{ const m=new THREE.Mesh(quad,new THREE.ShaderMaterial({uniforms:U,vertexShader:vs(size),fragmentShader:fs,toneMapped:false,...o})); m.frustumCulled=false; m.castShadow=m.receiveShadow=false; m.renderOrder=order; group.add(m); return m; };
  const air=mk(AIR,1.75,-6,add), ball=mk(BALL,1.02,-5,{transparent:true,depthWrite:true,blending:THREE.NoBlending}), sun=mk(SUNF,2.4,-4,add);
  const more=[0,0]; let G={x:0,y:0,r:100}, S={x:0,y:0}, W=1,H=1, base=[-120,27], town=null, roll=0, t0=0; const turn=new THREE.Matrix4(), inv=new THREE.Matrix4(), toMap=facing(MAP.lon,MAP.lat,0), home=ll(...(TOWNS[slug]||HOME)), h=new THREE.Vector3();
  const aim=()=>{ turn.copy(facing(base[0]+more[0]+2.5*Math.sin(t0*.021),base[1]+more[1],roll)); U.uM.value.setFromMatrix4(inv.copy(toMap).multiply(turn.clone().transpose())); U.uHouse.value.copy(home).applyMatrix4(turn); };
  const api={ group,U,ball,air,sun, ready:Promise.all([map('land','tLand'),map('cloud','tCloud'),map('sea','tSea'),map('city','tCity')]),
    set(w,hh,dpr=1){ W=w;H=hh; const P=(fit||plan)(W,H), q=POSE[P.wide?'wide':'tall'], T=town||TOWNS[slug]||HOME; G=P.globe; S=P.sun; U.uPx.value=1/(G.r*dpr); U.uBig.value=G.r/(350*(P.k||1))*(P.wide?1:2.2); { const d=P.sun.dir||SUN.dir; U.uSun.value.set(d[0],d[1],Math.min(d[2],.16)).normalize(); }   /* the globe is lit more from the side than he is: its night with the gold towns must show */ U.uSunP.value.set((S.x-G.x)/G.r,-(S.y-G.y)/G.r); api.place(0,0); roll=q.roll; const hx=P.house&&!P.wide?Math.max(P.house.x,62):P.house?.x; /* the tag needs room at the left edge of a phone */ base=turnTo(T,P.house?[(hx-G.x)/G.r,-(P.house.y+(hx-P.house.x)*.45-G.y)/G.r]:q.at,roll); home.copy(ll(...T)); aim(); },
    // the business's own town, once its map is known
    where(lat,lon){ if(!isFinite(lat)||town&&town[0]===lon) return; town=[lon,lat]; if(W>1) api.set(W,H,1/(U.uPx.value*G.r)); },
    turn(lon,lat){ more[0]=lon; more[1]=lat; },      // rolled on from the first screen (Services, Reviews)
    place(dx,dy){ U.uBox.value.set((G.x+dx)/W*2-1,1-(G.y+dy)/H*2,G.r/W*2,G.r/H*2); api.off=[dx,dy]; }, off:[0,0],
    step(dt,t,home=true){ t0=t; U.uT.value=t; U.uTurn.value.set(t*.0011,0); const N=window.__v6?.night?.U; if(N){ U.uWarm.value=N.uWarm.value; U.uBeat.value=N.uBeat.value; }   /* the opening and the pulse at rest (moments.js) speak to the house light through these */ const v=U.uShow; v.value+=((home?1:0)-v.value)*Math.min(1,dt*(home?3:9)); group.visible=v.value>.02; aim(); },
    house(){ h.copy(U.uHouse.value); return { x:G.x+api.off[0]+h.x*G.r, y:G.y+api.off[1]-h.y*G.r, r:G.r*.05, front:h.z>0 }; },       // CSS px: the tag and the dive start here
    globe:()=>({...G,x:G.x+api.off[0],y:G.y+api.off[1]}), sunAt:()=>({x:S.x+api.off[0],y:S.y+api.off[1]}), dispose(){ maps.forEach(t=>t.dispose()); } };
  return api; }
