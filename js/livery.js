// THE FOLD: this company's water. Light through a folded sheet, the net on a pool's floor pulled into one sweep: each bright edge is where the sheet folds over.
// One drawing, two wearers: it dyes the suit from the blade hand across the chest, and rises along the van as a wave. Drawn by tools/livery-bake.py into liverymap.js.
import * as THREE from 'three';
import { VAN_SHEET, SUIT_SHEET } from './liverymap.js';
const load=src=>{ const t=new THREE.Texture(), im=new Image(); t.colorSpace=THREE.NoColorSpace; t.anisotropy=8; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; im.onload=()=>{ t.image=im; t.needsUpdate=true; }; im.src=src; t.ready=im.decode().catch(()=>{}); return {value:t}; };
export const LV={ uSheetV:load(VAN_SHEET), uSheetS:load(SUIT_SHEET), uLt:{value:0} }; export const liveryReady=Promise.all([LV.uSheetV.value.ready,LV.uSheetS.value.ready]);
const DYE=/* glsl */`
uniform float uLt;
// the water's ladder (docs/COLOR.md): deep, cobalt, body, hot, ice. Brightness alone picks the colour
vec3 dyeOf(float t){ vec3 c=mix(vec3(.0030,.0120,.135),vec3(.0040,.0420,.480),smoothstep(0.,.28,t)); c=mix(c,vec3(.0075,.135,.860),smoothstep(.22,.58,t)); c=mix(c,vec3(.110,.350,.960),smoothstep(.55,.82,t)); return mix(c,vec3(.78,.88,1.),smoothstep(.80,1.,t)); }
float pin(float d,float w,float px){ float h=max(w*.5,px*.5); return clamp((h-abs(d))/px+.5,0.,1.)*min(1.,w/px); }
const vec3 GOLD=vec3(.93,.53,.13);
`;
// suit: p.x along the flow in metres, blade hand 0, elbow .28, shoulder .55, chest .82, far waist 1.1, far thigh 1.35; p.y across it, up = towards the neck. Returns brightness, cover
export const SUIT=DYE+/* glsl */`uniform sampler2D uSheetS;
vec2 foldS(vec2 p){ vec2 u=vec2((p.x+.1)/2.,clamp((p.y+.34)/.68,.006,.994)); u.x=clamp(u.x,.002,.998); float t=texture2D(uSheetS,vec2(u.x,.5+u.y*.5)).r, k=texture2D(uSheetS,vec2(u.x,u.y*.5)).r, w=max(fwidth(k),.10); return vec2(t,smoothstep(.5-w,.5+w,k)); }
`;
// van: metres of the body, x tail -3.6 to nose 2.7, y up
export const VAN=DYE+/* glsl */`uniform sampler2D uSheetV;
float crest(float x){ float t=(x+3.5)/6.1; return .98+.05*sin(t*7.+.2)*(1.-t)+.66*smoothstep(.42,.90,t)-.30*smoothstep(.78,1.,t); }
float foldV(vec2 p){ return texture2D(uSheetV,vec2((p.x+3.6)/6.4,clamp((p.y-.45)/1.3,.004,.996))).r; }
`;
