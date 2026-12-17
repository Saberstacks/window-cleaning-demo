// COLOUR SYSTEM. Method and reasons: docs/COLOR.md. Hooks for merging: MERGE.md.
//
// 1. Specks and links write brightness only (R) and brightness x temperature (G) into their own half-float buffer.
//    They never carry a colour, so however many overlap they cannot add up to cyan.
// 2. One final pass turns that brightness into colour along a ladder (OKLCH stops, mixed in OKLab, baked to a small table),
//    lays it over the solids, and pulls the blues and the lamp light of the solids into the same family.
//
// Page switches:  ?blue=before  the old colours      ?blue=<look>  one of LOOKS      ?blue=simple  the fallback tier
//                 ?p3=0 / ?p3=1  force the output gamut
import * as THREE from 'three';
import { LENS } from './water.js';
import { AIR } from './haze.js'; // LIGHT: the haze

const qs = new URLSearchParams(location.search), ask = qs.get('blue') || '';
export const BEFORE = ask === 'before';

// ------------------------------------------------------------------ looks
// stops: [lightness, share of the available chroma, hue]. The table is indexed by lightness, so the stops are the ladder.
// Film curve in two stages. body, fill: how light the sapphire is and how quickly a speck fills with it.
// spark, knee: how much light it takes to turn hot, and how abruptly. gain: exposure. open: local exposure, keeps single stars readable in the core.
// lift: light from inside the stream, as extra brightness on specks that sit in dense places (never on the gaps).
// halo: tight glow round hot stars. core: breath of deep blue, only in the densest part, from coreAt upward.
const STONE = [[0,0,264],[.12,.88,264],[.28,.93,263.5],[.40,.94,262],[.50,.95,260],[.60,.96,257.5],[.72,.96,254.5],[.84,.96,252],[.93,.92,250.5],[.97,.8,250],[1,0,250]];
export const LOOKS = {
  sapphire: { stops: STONE, gain: 1, body: .52, fill: 3.5, spark: 1.36, knee: 3.1, open: 1.4, lift: .8, halo: 1.15, core: .09, coreAt: .16 },   // the choice
  cobalt:   { stops: STONE, gain: 1, body: .54, fill: 3.2, spark: 1.55, knee: 3, open: 1.1, lift: .5, halo: 1, core: 0, coreAt: .2 },            // calmer, fewest white stars
  facet:    { stops: STONE, gain: 1, body: .48, fill: 3, spark: 1.25, knee: 3, open: 1.3, lift: .7, halo: .8, core: 0, coreAt: .2 },             // crispest, more white
  inner:    { stops: STONE, gain: 1, body: .47, fill: 4, spark: 1.4, knee: 2.8, open: .6, lift: .8, halo: 2, core: .12, coreAt: .2 },            // strongest glow, whiter core
};
export const LOOK = LOOKS[ask] ? ask : 'sapphire';

// ------------------------------------------------------------------ OKLab, gamut
const toLin = (L, a, b) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.7076147010 * s]; };
const toP3 = ([r, g, b]) => [.8224621 * r + .1775380 * g, .0331941 * r + .9668058 * g, .0170827 * r + .0723974 * g + .9105199 * b];
const enc = x => x <= 0 ? 0 : x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055;
const lch = (L, C, h, p3) => { const r = h * Math.PI / 180, c = toLin(L, C * Math.cos(r), C * Math.sin(r)); return p3 ? toP3(c) : c; };
const maxC = (L, h, p3) => { let lo = 0, hi = .4; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; lch(L, m, h, p3).every(v => v >= -1e-4 && v <= 1.0001) ? lo = m : hi = m; } return lo; };
const LW = 512, LH = 16;
function bake(look, p3) { // x: lightness 0..1, y: temperature (0 far, deep, a touch violet; 1 near, hot)
  const S = look.stops.map(([L, f, h]) => { const C = f * Math.min(maxC(L, h, p3), 1.2 * maxC(L, h, false)), r = h * Math.PI / 180; return [L, C * Math.cos(r), C * Math.sin(r)]; });
  const d = new Uint16Array(LW * LH * 4);
  for (let y = 0; y < LH; y++) { const u = y / (LH - 1) * 2 - 1; for (let x = 0; x < LW; x++) { const L = x / (LW - 1); let i = 0; while (i < S.length - 2 && L > S[i + 1][0]) i++;
    const A = S[i], B = S[i + 1], k = Math.min(1, Math.max(0, (L - A[0]) / (B[0] - A[0]))), a = A[1] + (B[1] - A[1]) * k, b = A[2] + (B[2] - A[2]) * k;
    const h = Math.min(269, Math.atan2(b, a) * 180 / Math.PI + 360 - u * 4.5), C = Math.min(Math.hypot(a, b) * (1 + .08 * u), .97 * maxC(L, h, p3)), c = lch(L, C, h, p3), o = (y * LW + x) * 4;
    for (let j = 0; j < 3; j++) d[o + j] = x ? THREE.DataUtils.toHalfFloat(Math.min(1, enc(c[j]))) : 0; // no light is #000, exactly
    d[o + 3] = 15360; } }
  const t = new THREE.DataTexture(d, LW, LH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }

// ------------------------------------------------------------------ what every speck shader calls
// Same signature as before, so galaxy.js and cast.js need no edits: vC = ramp(t) * amount.
const OLD = /* glsl */`
vec3 ramp(float t){ vec3 a=vec3(.05,.16,.62), b=vec3(.13,.36,.98), c=vec3(.42,.66,1.), d=vec3(.88,.94,1.);
  return t<.4 ? mix(a,b,t/.4) : t<.75 ? mix(b,c,(t-.4)/.35) : mix(c,d,min(1.,(t-.75)/.25)); }`;
const NEW = /* glsl */`
uniform float uTint; uniform sampler2D uLadder;
vec3 ramp(float t){ // returns (brightness, brightness x temperature, 0); for the planet's reflection photograph, the colour itself
  float l = t<.4 ? mix(.361,.545,t/.4) : t<.75 ? mix(.545,.728,(t-.4)/.35) : mix(.728,.947,min(1.,(t-.75)/.25));
  float id=fract(sin(float(gl_VertexID%65521)*12.9898)*43758.5453)+fract(sin(float(gl_VertexID%32749)*78.233)*12543.123)-1.; // each star keeps its own temperature
  float near=smoothstep(78.,22.,gl_Position.w), k=clamp(.12+.62*near+.24*id,0.,1.); l*=mix(.94,1.16,near);                 // near stars are hotter, far ones deeper
  return uTint>.5 ? texture2D(uLadder,vec2(l,k)).rgb : vec3(l,l*k,0.); }`;
export const RAMP = BEFORE ? OLD : NEW;

const CURVE = /* glsl */`uniform float uGainL,uBody,uFill,uSpark,uKnee;
float film(float x){ return uBody*(1.-exp(-x*uFill))+(.985-uBody)*(1.-exp(-pow(max(x,0.)/uSpark,uKnee))); }   // fill the stone first, then light the facets
`;
// ------------------------------------------------------------------ the final pass
const VERT = `out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const DOWN = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D tA; uniform vec2 uPx; void main(){ o=.25*(texture(tA,v+uPx*vec2(-1.,-1.))+texture(tA,v+uPx*vec2(1.,-1.))+texture(tA,v+uPx*vec2(-1.,1.))+texture(tA,v+uPx)); }`;
const BLUR = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 c=texture(tA,v)*.1964; c+=.2969*(texture(tA,v+uPx*1.411)+texture(tA,v-uPx*1.411)); c+=.0945*(texture(tA,v+uPx*3.294)+texture(tA,v-uPx*3.294)); c+=.0104*(texture(tA,v+uPx*5.176)+texture(tA,v-uPx*5.176)); o=c; }`;
const FINAL = /* glsl */`precision highp float; in vec2 v; out vec4 o;
uniform sampler2D tSolid,tHeat,tNear,tWide,uLadder; ${CURVE}uniform float uTime,uSky,uOpen,uLift,uHalo,uCore,uCoreAt,uP3; uniform vec2 uNearPx,uWidePx; uniform sampler2D tAir; uniform vec2 uAirPx; uniform vec4 uPool,uFaceP; uniform sampler2D tCur; uniform float uCur; uniform vec4 uLip; uniform vec2 uCurPx;   // tCur: the current (current.js). uLip: the box under the van where it runs in front of him (uv)
float firm(float a){ return a>.9900&&a<.9982?0.:a; }   // the Earth marks itself with alpha 254/255: the water passes in front of it
vec3 softL(sampler2D t,vec2 uv,float l){ vec2 px=uCurPx*exp2(l), p=uv/px-.5,f=fract(p); p=floor(p); vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,s0=w0+w1,s1=1.-s0,a=(p-.5+w1/s0)*px,b=(p+1.5+w3/s1)*px; return s0.y*(s0.x*textureLod(t,a,l).rgb+s1.x*textureLod(t,vec2(b.x,a.y),l).rgb)+s1.y*(s0.x*textureLod(t,vec2(a.x,b.y),l).rgb+s1.x*textureLod(t,b,l).rgb); }
   // uFaceP: where his face is (uv, radius in picture heights, on): no moving light lies across it
vec4 soft(sampler2D t,vec2 uv,vec2 px){ vec2 p=uv/px-.5,f=fract(p); p=floor(p); vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,s0=w0+w1,s1=1.-s0,a=(p-.5+w1/s0)*px,b=(p+1.5+w3/s1)*px;
  return s0.y*(s0.x*texture(t,a)+s1.x*texture(t,vec2(b.x,a.y)))+s1.y*(s0.x*texture(t,vec2(a.x,b.y))+s1.x*texture(t,b)); }
${LENS}
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 dec(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 enc(vec3 c){ c=max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
const mat3 A=mat3(.4122214708,.2119034982,.0883024619,.5363325363,.6806995451,.2817188376,.0514459929,.1073969566,.6299787005), B=mat3(.2104542553,1.9779984951,.0259040371,.7936177850,-2.4285922050,.7827717662,-.0040720468,.4505937099,-.8086757660);
const mat3 Bi=mat3(1.,1.,1.,.3963377774,-.1055613458,-.0894841775,.2158037573,-.0638541728,-1.2914855480), Ai=mat3(4.0767416621,-1.2684380046,-.0041960863,-3.3077115913,2.6097574011,-.7034186147,.2309699292,-.3413193965,1.7076147010), P3=mat3(.8224621,.0331941,.0170827,.1775380,.9668058,.0723974,0.,0.,.9105199);
float turn(float h,float to,float k){ float d=mod(to-h+3.14159265,6.2831853)-3.14159265; return h+d*k; }
uniform vec4 uHs;   // the house light: uv, on, scale
uniform vec4 uStar;   // the sun itself: uv, how strong, how large
vec3 sunStar(vec2 p){ vec2 q=(p-uStar.xy)*vec2(uAsp,1.)/uStar.w; float d=length(q); if(d>.62||uStar.z<.01) return vec3(0.); float an=atan(q.y,q.x), ray=.6+.4*sin(an*13.+1.)*sin(an*7.+uTime*.03); vec2 l=mat2(.94,.34,-.34,.94)*q; vec3 c=vec3(1.,.99,.96)*(1.4*exp(-d*d*2600.)+.75*exp(-d*38.))+vec3(1.,.74,.30)*(.95*exp(-d*13.)*ray+.17*exp(-d*5.5))+vec3(1.,.93,.78)*(1.1*exp(-abs(l.y)*300.)*exp(-abs(l.x)*9.)+.8*exp(-abs(l.x)*300.)*exp(-abs(l.y)*13.)); return min(c*smoothstep(.62,.25,d)*uStar.z,vec3(1.)); }
vec3 solids(vec3 s){ // blues of suit, planets and van join the family; lamp light grows warmer; whites and greys are left alone
  vec3 lin=dec(s); if(dot(lin,vec3(1.))>1e-4){ vec3 q=B*pow(A*lin,vec3(1./3.)); float C=length(q.yz),h=degrees(atan(q.z,q.y)); h=h<0.?h+360.:h;
    float blue=smoothstep(.02,.06,C)*smoothstep(192.,224.,h)*smoothstep(300.,282.,h), warm=smoothstep(.03,.07,C)*smoothstep(40.,56.,h)*smoothstep(112.,95.,h);
    float to=mix(264.,251.,smoothstep(.35,.85,q.x)); float H=radians(h); H=turn(H,radians(to),.68*blue); H=turn(H,radians(70.),.35*warm);
    C*=1.-.26*blue*(1.-smoothstep(.13,.20,C))+(.20+.35*smoothstep(58.,74.,h))*warm; q.yz=C*vec2(cos(H),sin(H)); vec3 l=Bi*q; lin=max(Ai*(l*l*l),0.); }
  if(uP3>.5) lin=P3*lin; return enc(lin); }
// the last stair-steps on the solids: thin panel gaps, ladder rungs and window bars are smoothed along their own direction
vec3 smoothSolid(vec2 p){ vec2 e=1./vec2(textureSize(tSolid,0)); const vec3 Y=vec3(.30,.59,.11); vec4 C=texture(tSolid,p); if(C.a<.004&&dot(C.rgb,Y)<.02||C.a>.76&&C.a<.998) return C.rgb;   /* the worlds mark themselves with an alpha just under 1: their tiny windows are already smoothed exactly */ float m=dot(C.rgb,Y),a=dot(texture(tSolid,p+e*vec2(-.75,.75)).rgb,Y),b=dot(texture(tSolid,p+e*vec2(.75,.75)).rgb,Y),c=dot(texture(tSolid,p-e*.75).rgb,Y),d=dot(texture(tSolid,p+e*vec2(.75,-.75)).rgb,Y);
  float lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d))); if(hi-lo<max(.045,hi*.11)) return C.rgb; vec2 g=vec2((c+d)-(a+b),(a+c)-(b+d)); float k=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008)); g=clamp(g*k,-6.,6.)*e;
  vec3 A=.5*(texture(tSolid,p+g*-.1667).rgb+texture(tSolid,p+g*.1667).rgb), B=A*.5+.25*(texture(tSolid,p-g*.5).rgb+texture(tSolid,p+g*.5).rgb); float l=dot(B,Y); return l<lo||l>hi?A:B; }
void main(){
  Wet w=wet(v); w.on*=mix(1.-clamp(texture(tSolid,v).a,0.,1.),1.,w.front); vec2 q=v+w.bend*step(.01,w.on);                // the picture, bent by the water in front of it
  float fm=uFaceP.w*(1.-smoothstep(.80,1.10,length((v-uFaceP.xy)*vec2(uAsp,1.))/uFaceP.z)); vec3 s=w.on>.01?texture(tSolid,q).rgb:smoothSolid(q); s=mix(net(s,q,uTime),s,max(fm,step(texture(tSolid,q).a,.5)));   /* his water throws its light on him and the van, not on the Earth */ vec3 h=texture(tHeat,q).rgb, near=soft(tNear,v,uNearPx).rgb, wide=soft(tWide,v,uWidePx).rgb;
  { float so=texture(tSolid,q).a; h*=1.-.9*fm; near*=1.-max(.45,fm)*so; wide*=1.-.45*so; }                                     // glow belongs to the air: what stands in it stays crisp
  float dens=wide.r, x=h.r*uGainL; x*=1.+uLift*smoothstep(.03,.30,dens)*smoothstep(.0,.30,x); x/=1.+uOpen*dens;
  float L=film(x)*uSky;                                                                    // the galaxy stops short of white: white belongs to the stroke
  float k=h.r>1e-4?h.g/h.r:.5, kn=wide.r>1e-4?wide.g/wide.r:.5;
  float glow=uHalo*max(0.,near.r-dens*.8-.05)+uCore*smoothstep(uCoreAt,uCoreAt+.35,dens); // both are zero in open space
  L=pow(pow(L,3.)+pow(min(glow,.6),3.),1./3.);                                             // light adds as light
  float wetNear=clamp(smoothstep(.015,.22,near.b+wide.b)+w.on,0.,1.), solid=texture(tSolid,q).a; vec4 air4=soft(tAir,v,uAirPx);                  // the light plan ends where the water begins
  { vec2 pd=(v-uPool.xy)*vec2(uAsp,1.)*vec2(.80,1.); float pool=mix(1.,mix(1.,.06,smoothstep(.20,.90,length(pd)))+.08*smoothstep(.16,.34,air4.r),uPool.z); L*=mix(pool,1.,wetNear); }          // the galaxy is lit where he is and falls away toward the edges
  vec4 cu=vec4(0.); vec3 hz=vec3(0.); float curIn=0.; if(uCur>.5){ cu=texture(tCur,q); float lip=smoothstep(uLip.x-.02,uLip.x+.03,q.x)*smoothstep(uLip.y+.02,uLip.y-.03,q.x)*smoothstep(uLip.z+.012,uLip.z-.018,q.y); curIn=1.-firm(texture(tSolid,q).a)*(1.-lip); { float dh=length((v-uHs.xy)*vec2(uAsp,1.))/uHs.w; curIn*=mix(1.,smoothstep(.022,.062,dh),uHs.z); } cu*=curIn;   /* the flow rises round the house light, never over it */ L*=1.-cu.a; hz=softL(tCur,v,3.)*.30+softL(tCur,v,5.)*.75; }
  L=pow(pow(L,3.)+pow(air4.r*(1.-.72*solid)*(1.-wetNear),3.),1./3.);
  float S=.995*(1.-exp(-1.25*h.b)), air=.30*(1.-exp(-near.b*.9))+.34*(1.-exp(-wide.b*1.5));                // the stroke: its own curve, its own glow
  S=pow(pow(S,2.6)+pow(air,2.6),1./2.6); k=mix(k,.8,step(.02,h.b)); L=pow(pow(L,3.)+pow(S,3.),1./3.); L=min(L,.998);
  vec3 c=texture(uLadder,vec2((L*511.+.5)/512.,(clamp(mix(kn,k,step(1e-3,h.r+h.b)),0.,1.)*15.+.5)/16.)).rgb;
  { float star=(1.-wetNear)*(1.-smoothstep(0.,.04,h.b)); c=mix(c,vec3(dot(c,vec3(.25,.45,.30)))*vec3(.95,1.02,1.22),.58*star); }   // stars are silver; the strong blue is the water's alone
  vec3 a=texture(tSolid,q).a>.9905&&texture(tSolid,q).a<.9940?s:solids(s);   /* the Earth brings its own colours */ if(uCur>.5){ float so=firm(texture(tSolid,q).a); a+=so*(1.-a)*(a*hz*.75+hz*.04); a=a*(1.-cu.a)+cu.rgb; }   // the water is a lamp: it falls on him and the van
  c*=1.-.88*smoothstep(.22,.72,a.r-a.b)*(1.-solid);   /* where gold and blue light meet, gold stays gold: added up they would turn pink */ vec3 r=a+c*(1.-a); { float l=dot(hz,vec3(.2,.5,.3)); vec3 milk=vec3(.34,.50,1.)*l*l*1.5+vec3(.75,.84,1.)*pow(l,4.)*1.6+hz.b*vec3(.004,.014,.06); r=1.-(1.-r)*(1.-min(milk*(1.-.72*firm(texture(tSolid,q).a))*(1.-.35*cu.a)*.14,.8)); }   /* HAZE, kept to a breath (owner, 17:48: true blacks): light scattered by fine mist round everything bright */ { float so=firm(solid); r=1.-(1.-r)*(1.-min(air4.rgb*mix(1.,.20,so)*(texture(tSolid,q).a>.9&&so<.5?(uAsp<1.?.16:.45):1.)*(1.-.45*wetNear)*(1.-.62*cu.a),.85)); r=1.-(1.-r)*(1.-sunStar(v)*(1.-so)); { float dh=length((v-uHs.xy)*vec2(uAsp,1.))/uHs.w; r=1.-(1.-r)*(1.-uHs.z*(1.-so)*vec3(1.,.60,.17)*(.34*exp(-dh*17.)+.40*exp(-dh*52.))); } }   /* LIGHT: the haze lies in front of everything, thinner on him and the van */
  if(w.on>.004){ vec2 b=shine(w,v); float go=1.-smoothstep(.40,.70,w.u)*.6, Lw=.50*(1.-exp(-2.2*b.x*go))+.44*smoothstep(.7,2.4,b.x*go); vec3 wa=r*mix(1.06,.34,smoothstep(.30,.85,1.-w.n.z))*exp(-vec3(.032,.023,.0)*min(w.h,22.)), cw=texture(uLadder,vec2((Lw*511.+.5)/512.,.45)).rgb; wa=pow(wa*wa*wa+cw*cw*cw,vec3(1./3.));   // thick water swallows everything but ultramarine; white is left to the glints
   
    wa=mix(wa,vec3(.95,.98,1.),clamp(b.y*go,0.,1.)); wa=mix(wa,mix(vec3(.50,.68,.98),vec3(.98,.99,1.),clamp(.80+.5*w.n.y-.35*w.n.x,0.,1.)),w.foam*.92); r=mix(r,wa,w.on); }
  vec2 g=gl_FragCoord.xy; float n=h21(g)+h21(g+71.7)-1.; float lum=max(r.r,max(r.g,r.b)); r+=n/255.*(1.+3.2*smoothstep(.02,.25,lum)*smoothstep(1.,.6,lum)*(1.-wetNear))*smoothstep(0.,2./255.,lum);   // dither, but #000 stays #000
  o=vec4(r,1.); }`;

// ------------------------------------------------------------------ the driver
export function makeBlue(renderer) {
  const gl = renderer.getContext(), none = { on: false, sun() {}, mood() {}, adopt() {}, size() {}, render: (s, c) => renderer.render(s, c) };
  if (BEFORE) return none;
  const wantP3 = qs.has('p3') ? qs.get('p3') !== '0' : matchMedia('(color-gamut:p3)').matches;
  let p3 = false; if (wantP3 && 'drawingBufferColorSpace' in gl) { try { gl.drawingBufferColorSpace = 'display-p3'; p3 = gl.drawingBufferColorSpace === 'display-p3'; } catch (e) { p3 = false; } }
  let half = ask !== 'simple' && !!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const curve = { uGainL: { value: 1 }, uBody: { value: .5 }, uFill: { value: 3 }, uSpark: { value: 1 }, uKnee: { value: 3 } }, shared = { uTint: { value: 0 }, uLadder: { value: null }, ...curve }, specks = new Set(); const px = new THREE.Vector2();
  const isSpeck = o => (o.isPoints || o.isLineSegments) && o.material.isShaderMaterial && o.material.vertexShader.includes('vec3 ramp(');
  const wets = new Set(); let look = LOOKS[LOOK], A, H, N, W1, W2, F, G1, G2, quad, qcam, mDown, mBlur, mAir, mFinal; const sunDir = new THREE.Vector3(.6,.5,-.6), sv = new THREE.Vector3(), bA = new THREE.Vector3(), bB = new THREE.Vector3();
  const raw = (fs, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
  const api = {
    on: true, p3, lip(x0,x1,y){ if(mFinal) mFinal.uniforms.uLip.value.set(x0,x1,y,0); }, get tier() { return half ? 'half-float' : 'simple'; }, look: null,
    set(next) { look = typeof next === 'string' ? LOOKS[next] : next; api.look = look; if (api.baked !== look || api.bakedP3 !== p3) { shared.uLadder.value?.dispose(); shared.uLadder.value = bake(look, p3); api.baked = look; api.bakedP3 = p3; } const tall = innerHeight > innerWidth ? .82 : 1; // phone specks are larger on the glass and the layout runs a higher gain
      curve.uGainL.value = look.gain * tall * (half ? 1 : 1.35); curve.uBody.value = look.body; curve.uFill.value = look.fill; curve.uSpark.value = look.spark; curve.uKnee.value = look.knee;
      if (mFinal) { const u = mFinal.uniforms; u.uLadder.value = shared.uLadder.value; u.uOpen.value = look.open; u.uLift.value = look.lift; u.uHalo.value = look.halo; u.uCore.value = look.core; u.uCoreAt.value = look.coreAt; u.uP3.value = p3 ? 1 : 0; } },
    adopt(root) { specks.forEach(o => { let r = o; while (r.parent) r = r.parent; if (!r.isScene) specks.delete(o); }); root.traverse(o => { if (o.userData.water) { wets.add(o); o.visible = half; return; } if (o.isPointLight && o.color.r > 1.5 * o.color.b && !o.userData.lamp) { o.userData.lamp = true; o.intensity *= 2.4; } if (o.userData.streak) { Object.assign(o.material.uniforms, shared); o.material.uniforms.uOwn.value = half ? 0 : 1; specks.add(o); o.layers.set(half ? 1 : 0); return; } if (!isSpeck(o)) return; // the one warm lamp: the open door of the van
      Object.assign(o.material.uniforms, shared); specks.add(o); if (half) o.layers.set(1); else { // no float blending: each speck takes its colour on its own, and where two overlap the brighter one wins
        const m = o.material, i = m.fragmentShader.lastIndexOf('gl_FragColor=vec4('), j = m.fragmentShader.lastIndexOf(');'); if (!m.userData.own) { m.userData.own = true; m.fragmentShader = CURVE + 'uniform sampler2D uLadder; vec4 own(vec4 c){ return vec4(texture2D(uLadder,vec2(film(c.r*uGainL),c.r>1e-4?c.g/c.r:.5)).rgb,1.); }\n' + m.fragmentShader.slice(0, i) + 'gl_FragColor=own(vec4(' + m.fragmentShader.slice(i + 18, j) + '));' + m.fragmentShader.slice(j + 2); m.needsUpdate = true; }
        o.material.blending = THREE.CustomBlending; o.material.blendEquation = THREE.MaxEquation; o.material.blendSrc = o.material.blendDst = THREE.OneFactor; } }); },
    // the light plan: where the sun stands (a direction in the world), where the pool of light lies on the home frame, and how much of it applies (0 while visiting a planet)
    air: .12, sun(dir, pool, air) { if (air) api.air = air; sunDir.copy(dir).normalize(); if (mFinal) mFinal.uniforms.uPool.value.set(pool[0], pool[1], 1, .55); }, mood(home, k) { if (mFinal) { const p = mFinal.uniforms.uPool.value; p.z += ((home ? 1 : 0) - p.z) * k; } },
    size() { if (api.look) api.set(look); if (!half) return; renderer.getDrawingBufferSize(px); const w = px.x, h = px.y; if (A.width === w && A.height === h && api.ready) return;
      for (const [t, d] of [[A, 1], [H, 1], [N, 4], [W1, 16], [W2, 16], [G1, 6], [G2, 6]]) t.setSize(Math.max(1, Math.ceil(w / d)), Math.max(1, Math.ceil(h / d)));
      { const k = Math.min(1, 1.4 / renderer.getPixelRatio()); F.setSize(Math.ceil(w * k), Math.ceil(h * k)); mFinal.uniforms.uWaPx.value.set(1 / F.width, 1 / F.height); mFinal.uniforms.uAsp.value = w / h; }   // water: one sample per CSS pixel is enough, its edges stay sharp
      renderer.initRenderTarget(A); renderer.initRenderTarget(H);
      // both buffers share one depth buffer, so specks pass behind the cleaner, the van and the planets exactly as before
      const pa = renderer.properties.get(A), ph = renderer.properties.get(H); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, ph.__webglMultisampledFramebuffer); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pa.__webglDepthRenderbuffer);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { api.fallback(); renderer.setRenderTarget(null); return; } renderer.setRenderTarget(null); api.ready = true;
      mFinal.uniforms.uAirPx.value.set(1 / G1.width, 1 / G1.height); mFinal.uniforms.uNearPx.value.set(1 / N.width, 1 / N.height); mFinal.uniforms.uWidePx.value.set(1 / W1.width, 1 / W1.height); },
    fallback() { half = false; shared.uTint.value = 0; if (p3) { gl.drawingBufferColorSpace = 'srgb'; api.p3 = p3 = false; } api.set(look); const all = [...specks]; specks.clear(); all.forEach(o => { o.layers.set(0); o.material.needsUpdate = true; api.adopt(o); }); },
    pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, qcam); },
    // every shader the first frame needs, built side by side for the buffer it will really draw into, without blocking the page
    async warmUp(scene, cam, only) { const solid = [], speck = [], wet = [], walk = o => { if (!o.visible) return; if (o.material) (wets.has(o) ? wet : specks.has(o) && half ? speck : solid).push(o); o.children.forEach(walk); }; walk(only || scene); if (half && !api.ready) api.size();
      const run = (list, rt, layer) => { renderer.setRenderTarget(rt); cam.layers.set(layer); return renderer.compileAsync({ traverse: f => list.forEach(f), traverseVisible() {} }, cam, scene); }, jobs = [run(solid, half ? A : null, 0)]; if (half) jobs.push(run(speck, H, 1), run(wet, F, 2)); if (half && !api.passes) { api.passes = true; for (const [m, rt] of [[mDown, N], [mBlur, W1], [mAir, G1], [mFinal, null]]) { renderer.setRenderTarget(rt); jobs.push(renderer.compileAsync(new THREE.Mesh(quad.geometry, m), qcam)); } } cam.layers.set(0); renderer.setRenderTarget(null); await Promise.all(jobs); },
    render(scene, cam) {
      if (!half) return renderer.render(scene, cam);
      if (!api.ready) api.size(); if (!half) return renderer.render(scene, cam);
      const ca = renderer.getClearAlpha(); renderer.setClearAlpha(0);                                              // alpha remembers where something solid stands, so the water can pass behind it
      renderer.setRenderTarget(A); cam.layers.set(0); renderer.render(scene, cam);                                 // solids, exactly as on screen before
      const ac = renderer.autoClearDepth, mw = scene.matrixWorldAutoUpdate; renderer.autoClearDepth = false; scene.matrixWorldAutoUpdate = false;
      renderer.setRenderTarget(H); cam.layers.set(1); renderer.render(scene, cam);                                 // specks, brightness only
      let wo = null; for (const o of wets) { let p = o; while (p.parent && p.visible) p = p.parent; if (p.isScene && o.visible) wo = o; } mFinal.uniforms.uWet.value = wo ? 1 : 0;
      if (wo) { const u = wo.material.uniforms, k = F.height / u.uWH.value.y, c = u.uC.value[0]; mFinal.uniforms.uTime.value = u.uFlow.value; u.uFS.value = mFinal.uniforms.uTs.value = k; mFinal.uniforms.uLamp.value.set(c.x / u.uWH.value.x, 1 - c.y / u.uWH.value.y); renderer.autoClearDepth = true; renderer.setRenderTarget(F); cam.layers.set(2); renderer.render(scene, cam); renderer.autoClearDepth = false; }
      renderer.setClearAlpha(ca); cam.layers.set(0); scene.matrixWorldAutoUpdate = mw;
      { const c=api.current, f=mFinal.uniforms; f.uCur.value=c?.shown?1:0; if(c?.shown){ c.draw(cam,A.texture); f.tCur.value=c.rt.texture; f.uCurPx.value.set(1/c.rt.width,1/c.rt.height); } }
      { const u = mAir.uniforms, f = mFinal.uniforms; sv.copy(sunDir).transformDirection(cam.matrixWorldInverse); const on = Math.min(1, Math.max(0, (-sv.z - .25) * 4)); sv.multiplyScalar(1 / Math.max(.05, -sv.z)); u.uS.value.set(.5 + .5 * sv.x * cam.projectionMatrix.elements[0], .5 + .5 * sv.y * cam.projectionMatrix.elements[5]); u.uK.value = api.air * on * (api.dawn ?? 1); { const s = window.__v6?.globe?.sunAt(); if (s) { u.uS.value.set(s.x / innerWidth, 1 - s.y / innerHeight); window.__v6.globe.sun.visible = false; { const G = window.__v6.globe, h = G.house(); f.uHs.value.set(h.x / innerWidth, 1 - h.y / innerHeight, (h.front ? 1 : 0) * Math.min(1, G.U.uWarm.value) * f.uPool.value.z * (1 + .5 * G.U.uBeat.value), cam.aspect < 1 ? .6 : 1); } f.uStar.value.set(u.uS.value.x, u.uS.value.y, (api.dawn ?? 1) * f.uPool.value.z, cam.aspect < 1 ? .55 : 1); } u.uK.value = (api.dawn ?? 1) * f.uPool.value.z; u.uCur.value = f.uCur.value; u.tCur.value = f.tCur.value; const av = window.__v6?.cast?.avatar, b = u.uBl.value; b.w = 0; if (av?.blade && f.uPool.value.z > .5) { av.blade(bA, bB); bA.project(cam); bB.project(cam); if (bA.z < 1) b.set((bA.x + bB.x) * .25 + .5, (bA.y + bB.y) * .25 + .5, Math.abs(bA.x - bB.x) * .25 * cam.aspect, 1); } }   /* LIGHT: the sun stands where the globe has it */ u.uAsp.value = cam.aspect; u.uTime.value = performance.now() / 1000 % 4000; u.uPx.value.set(1 / G1.width, 1 / G1.height); u.tSolid.value = A.texture;
        api.pass(mAir, G1); mBlur.uniforms.tA.value = G1.texture; mBlur.uniforms.uPx.value.set(1 / G1.width, 0); api.pass(mBlur, G2); mBlur.uniforms.tA.value = G2.texture; mBlur.uniforms.uPx.value.set(0, 1 / G1.height); api.pass(mBlur, G1); }
      { const f = api.face, p = mFinal.uniforms.uFaceP.value; p.w = 0; if (f && f.uFace.value > 0) { const d = cam.position.distanceTo(f.uFaceW.value); sv.copy(f.uFaceW.value).project(cam); if (sv.z < 1) p.set(sv.x * .5 + .5, sv.y * .5 + .5, .125 * f.uFace.value / (2 * d * Math.tan(cam.fov * Math.PI / 360)), 1); } }
      mDown.uniforms.tA.value = H.texture; mDown.uniforms.uPx.value.set(1 / H.width, 1 / H.height); api.pass(mDown, N);
      mDown.uniforms.tA.value = N.texture; mDown.uniforms.uPx.value.set(1 / N.width, 1 / N.height); api.pass(mDown, W1);
      mBlur.uniforms.tA.value = W1.texture; mBlur.uniforms.uPx.value.set(1 / W1.width, 0); api.pass(mBlur, W2);
      mBlur.uniforms.tA.value = W2.texture; mBlur.uniforms.uPx.value.set(0, 1 / W1.height); api.pass(mBlur, W1);
      api.pass(mFinal, null); renderer.autoClearDepth = ac; },
  };
  if (half) { const f = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const MS = matchMedia('(pointer:coarse)').matches ? 2 : 4; A = new THREE.WebGLRenderTarget(4, 4, { samples: MS, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, internalFormat: 'RGBA8', colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    A.isXRRenderTarget = true; // three then tone maps and encodes into this target as it would on the canvas, so solids look the same
    H = new THREE.WebGLRenderTarget(4, 4, { ...f, ...(MS < 4 && renderer.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : {}), samples: MS }); N = new THREE.WebGLRenderTarget(4, 4, f); W1 = new THREE.WebGLRenderTarget(4, 4, f); F = new THREE.WebGLRenderTarget(4, 4, f); W2 = new THREE.WebGLRenderTarget(4, 4, f); G1 = new THREE.WebGLRenderTarget(4, 4, f); G2 = new THREE.WebGLRenderTarget(4, 4, f);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const V2 = () => ({ value: new THREE.Vector2() }), F0 = () => ({ value: 0 }), F_ = v => ({ value: v });
    mDown = raw(DOWN, { tA: { value: null }, uPx: V2() }); mBlur = raw(BLUR, { tA: { value: null }, uPx: V2() });
    mAir = raw(AIR, { uBl: { value: new THREE.Vector4() }, tCur: { value: null }, uCur: F_(0), tSolid: { value: null }, uS: V2(), uPx: V2(), uAsp: F_(1), uK: F_(1), uTime: F_(0) }); mAir.defines = { STEPS: innerHeight > innerWidth ? 12 : 22 };
    mFinal = raw(FINAL, { uHs: { value: new THREE.Vector4(0, 0, 0, 1) }, uStar: { value: new THREE.Vector4(0, 0, 0, 1) }, tAir: { value: G1.texture }, uAirPx: V2(), tCur: { value: null }, uCur: F0(), uCurPx: V2(), uLip: { value: new THREE.Vector4(.3,.7,.3,0) }, uPool: { value: new THREE.Vector4(.6, .6, 1, .55) }, uFaceP: { value: new THREE.Vector4(0, 0, 1, 0) }, tSolid: { value: A.texture }, tHeat: { value: H.texture }, tNear: { value: N.texture }, tWide: { value: W1.texture }, uLadder: { value: null }, ...curve, uTime: F_(0), uSky: { value: .66 }, uOpen: F0(), uLift: F0(), uHalo: F0(), uCore: F0(), uCoreAt: F0(), uP3: F0(), uNearPx: V2(), uWidePx: V2(), tWater: { value: F.texture }, uWaPx: V2(), uLamp: V2(), uAsp: F_(1), uWet: F_(0), uTs: F_(1) });
  } else if (p3) { gl.drawingBufferColorSpace = 'srgb'; api.p3 = p3 = false; } // solids go straight to the canvas in this tier, so stay in sRGB
  api.set(LOOK); return api; }

// ------------------------------------------------------------------ lettering, small text, button
export const CSS = `:root{ --ice:#ecf5fd; --mist:#a9bbdd; --line:rgba(169,187,221,.30); --ink:#0a1a40; }
.pane{ background:linear-gradient(118deg,#143a9c 0 37%,#2456cc 37.2% 58%,#12358f 58.2%); color:#eef5ff; } .pane::after{ border-color:rgba(190,214,255,.45); }
.place span{ color:#dfeafc; } .place.lit span{ color:#fff; } .copy{ color:#d3e0f5; } input{ caret-color:#f1af5d; } .field input::placeholder{ color:#8296bf; } .field:focus-within{ box-shadow:inset 0 2px 0 #539af2; }
@media (color-gamut:p3){ :root{ --ice:color(display-p3 .932 .958 .990); } }`;
if (!BEFORE) { const s = document.createElement('style'); s.dataset.blue = ''; s.textContent = CSS; document.head.append(s); }

// ------------------------------------------------------------------ everything on the page that isn't a speck
export const PAL = {
  streak: [.36,.60,1.], cursor: [[.50,.72,1.],[.80,.90,1.]],   // speed lines while flying; cursor links at the hub, at the cursor
  tool: [.80,.87,.97],                                           // handle and channel of the squeegee
  water: [.80,.91,1.],                                          // the line of water on the rubber
  key: 0xf4f6fd, rim: 0x9dbcff, rim2: 0xffe6bd, touch: 0xc4d8fb, lamp: 0xe8f0fc, spill: 0x9dbdf2, sky: 0x2a3450, ground: 0x10182c, ladder: 0xffc98a, bay: 0xffa860,
  studio: { window: 0xfff0de, stars: 0x86b2ff, strip: 0x4f86ff, below: 0x2a5cff, left: 0x9dbdff, top: 0x0b1c46 },
  van: { name: '#061c78', thrust: [.05,.22,.85] },
};
export const glv = c => `vec3(${c.map(x=>(+x).toFixed(4)).join(',')})`;
