// Shared GLSL: one drift, one pulse, one wake field and one set of quiet zones for every speck, node and link.
import { RAMP } from './palette.js';
export const MAXP = 5;
export const common = /* glsl */`
uniform float uT, uDpr, uPx, uGain, uNear;
uniform sampler2D uField; uniform vec3 uBlade,uBladeC;
uniform vec4 uPulse[${MAXP}];      // slot, front distance, strength, tail
uniform vec3 uPulsePos[${MAXP}];
uniform vec4 uQuiet[3];            // centre xy, radius xy (ndc)
uniform float uQuietA[3];
vec3 drift(vec3 p){
  return p + .22*(.10+.90*smoothstep(2.,46.,length(p)))*vec3(sin(p.z*.11+uT*.21)+.5*sin(p.y*.31-uT*.13), sin(p.x*.13+uT*.17)+.5*sin(p.z*.27+uT*.11), sin(p.y*.15+p.x*.07+uT*.19));
}
float wave(float d, vec4 P){
  float x = P.y - d;
  float w = x < 0. ? exp(-x*x*.55) : exp(-x/P.w);
  return w * P.z;
}
float pulsesAt(vec3 p){
  float s = 0.;
  for(int i=0;i<${MAXP};i++) if(uPulse[i].z>.002) s += wave(distance(p,uPulsePos[i])*1.12, uPulse[i]);
  return s;
}
float slotDist(int s, vec4 a, vec4 b){ return s<4 ? a[s] : b[s-4]; }
float pulsesOn(vec4 a, vec4 b){
  float s = 0.;
  for(int i=0;i<${MAXP};i++) if(uPulse[i].z>.002) s += wave(slotDist(int(uPulse[i].x+.5),a,b), uPulse[i]);
  return s;
}
uniform vec4 uGiant;               // the great world below: centre, radius. The galaxy's own specks stand behind it; the stroke and the wake do not ask
float under(vec3 w){ if(uGiant.w<0.) return 1.; vec3 o=cameraPosition-uGiant.xyz, d=w-cameraPosition; float l=length(d); d/=l; float b=length(o-d*dot(o,d))/uGiant.w; return mix(1.,smoothstep(.998,1.006,b),smoothstep(7.,11.,l)); }
float quiet(vec2 n){
  float k = 1.;
  for(int i=0;i<3;i++){ vec2 d=(n-uQuiet[i].xy)/max(uQuiet[i].zw,vec2(1e-3)); k *= 1.-uQuietA[i]*(1.-smoothstep(.35,1.3,length(d))); }
  return k;
}
${RAMP}
`;
