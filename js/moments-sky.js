// What every star asks before it shines: has the blade passed me, where did the water take me, is the galaxy breathing in?
// Added to the existing speck shaders at run time, so galaxy.js and cast.js stay untouched.
const ASK=/* glsl */`
uniform sampler2D mMap; uniform float mOp,mFront,mTan,mAsp,mSleep; uniform vec4 mBr; float mAge=-99.;
vec3 mAsk(vec2 n){ vec3 m=texture2D(mMap,clamp(n*.5+.5,0.,1.)).rgb; mAge=mOp-m.r; return m; }
vec2 mStir(vec4 f,vec2 n,float z,float k){ vec2 d=f.gb*2.*k+n*vec2(mAsp,1.)*mBr.z*.011;
  if(mOp<90.){ vec3 m=mAsk(n); float e=1.-clamp(mAge/1.5,0.,1.); d+=m.gb*2.*pow(e,3.2)*smoothstep(0.,.16,mAge)*(.45+.55*k); }           // stars pour out of the stroke to their places
  return d*z*mTan; }
float mLight(vec4 c){ float b=1.+mBr.x*(.5-.5*cos(mBr.y-min(c.w,80.)*.018)); if(mOp<90.){ if(mAge<-90.) mAsk(c.xy/c.w); b*=mix(mSleep,1.+1.9*exp(-max(mAge,0.)*2.6),smoothstep(0.,.22,mAge)); } return b; }
float mWeb(float d){ return mOp<90.?smoothstep(0.,5.,mFront-d)*(1.+1.3*exp(-max(mFront-d,0.)*.10)*smoothstep(85.,20.,mFront)):1.; }
`;
export function teach(mat,U){ const s=mat.vertexShader; if(!s||s.includes('mLight(')) return; const i=s.indexOf('void main(){'); let body=s.slice(i); const web=/attribute[^;]*\baA\b/.test(s);
  if(i<0||!/\buGain\b/.test(body)) return console.warn('moments: this shader has no uGain, it will ignore the opening and the breath',mat);
  body=body.replace(/\buGain\b/g,`(uGain*mLight(gl_Position)${web?'*mWeb(aA.x)':''})`).replace(/mv\.xy\s*\+=\s*f\.gb\s*\*\s*z\s*\*\s*([^;]+);/g,(_,k)=>`mv.xy+=mStir(f,n,z,${web?'.40'+(k.match(/\*\(aI\.x>1\.4.*\)$/)||[''])[0]:/sd/.test(k)?'.78+.34*sd':/\.09/.test(k)?'1.5':'.85'});`);
  mat.vertexShader=s.slice(0,i)+ASK+body; Object.assign(mat.uniforms,U); mat.needsUpdate=true; }
// the ribbon of stroke.js: it parts with the water too, and during the opening it exists only where the blade has been
export function teachStroke(st,U){ for(const o of [st.sheet,st.specks,...(st.wet||[])]) if(o) o.material.uniforms.mRib=U.mRib; for(const o of [st.trails]){ const m=o&&o.material; if(!m||m.vertexShader.includes('mLight(')) continue; let s=m.vertexShader.replace('float shine(float u){ return ','uniform float mRib; float shine(float u){ return smoothstep(mRib-.01,mRib+.06,u)*'); const i=s.indexOf('void main(){');
    const body=s.slice(i).replace(/\buGain\b/g,'(uGain*mLight(gl_Position))').replace(/mv\.xy\+=fl\.gb[^;]+;/,'mv.xy+=mStir(fl,cp.xy/cp.w,-mv.z,.7);').replace('gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);','vec4 mv=viewMatrix*vec4(w,1.),cp=projectionMatrix*mv; vec4 fl=texture2D(uField,clamp(cp.xy/cp.w*.5+.5,0.,1.)); mv.xy+=mStir(fl,cp.xy/cp.w,-mv.z,.7); gl_Position=projectionMatrix*mv;');
    m.vertexShader=s.slice(0,i)+ASK+body; Object.assign(m.uniforms,U); m.needsUpdate=true; } }
