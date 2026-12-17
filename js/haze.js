// THE HAZE: one pass at a sixth of the size. Light lies in the air in two places only: where the sun breaks over the Earth, and round his blade. Everywhere else space stays #000.
export const AIR=/* glsl */`precision highp float; in vec2 v; out vec4 o; uniform sampler2D tSolid,tCur; uniform vec2 uS,uPx; uniform vec4 uBl; uniform float uAsp,uK,uTime,uCur;   // uBl: the middle of the blade (uv), half its length in picture heights, on
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float n1(float x){ float i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float firm(float a){ return a>.9900&&a<.9982?0.:a; }
const vec3 Y=vec3(.25,.55,.20), PEARL=vec3(.74,.86,1.), BLUE=vec3(.10,.27,.92), GOLD=vec3(1.,.76,.38);
void main(){ vec2 as=vec2(uAsp,1.), d=(uS-v)*as; float tall=uAsp<1.?1.7:1., D=length(d)*tall, a=atan(d.y,d.x), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 bd=(v-uBl.xy)*as; bd.x-=clamp(bd.x,-uBl.z,uBl.z); float B=length(bd)*tall, nb=uBl.w*exp(-B*B*95.), sunny=exp(-D*7.); vec3 c=vec3(0.);
  if(D<.75){ float open=0.,wo=0.; for(int i=0;i<STEPS;i++){ float k=(float(i)+j)/float(STEPS), q=exp(-k*2.6); open+=q*(1.-firm(texture(tSolid,mix(v,uS,k*.62)).a)); wo+=q; } open/=wo;      // who stands in the light
    float ray=.55+.60*n1(a*11.+uTime*.02)+.30*n1(a*29.-uTime*.03+7.); c+=(GOLD*.42*exp(-D*13.)+PEARL*.17*exp(-D*8.5)*ray+BLUE*.12*exp(-D*5.)*ray)*mix(.25,1.,open*open)*smoothstep(.75,.45,D); }
  if(nb+sunny>.02){ float m=.55+.9*(n2(v*as*5.1+vec2(uTime*.02,3.))*.6+n2(v*as*13.+vec2(9.,-uTime*.03))*.4); c+=PEARL*nb*.17*m;
    vec3 b=vec3(0.); float bw=0.; for(int i=0;i<14;i++){ float f=(float(i)+j)/14., r=.06*sqrt(f), t=float(i)*2.39996; vec2 p=v+vec2(cos(t),sin(t))*r/as; float w=exp(-f*1.6); vec4 s=texture(tSolid,p); float l=dot(s.rgb,Y); b+=w*mix(vec3(l),s.rgb,.35)*smoothstep(.50,1.,l)*step(.02,s.a); bw+=w; } c+=b/bw*PEARL*.40*min(1.,nb*1.2+sunny); }
  c=max(c-.010,0.); o=vec4(c*uK,1.); }`;
