// The phone composition, in one place. Everything is given in CSS pixels on a 390x844 screen and then fitted to the space between the header and the headline.
// Used for every portrait frame (phone, tablet, message picture). Landscape keeps LAYOUTS.wide.
// the sheet he pulls: x, y, distance, half width x, y, z (to the lens)
const PULL=[[168,74,6.4,58,2,0],[150,116,7.6,60,20,18],[114,150,11,48,42,28],[80,190,17,42,32,32],[66,238,24,40,4,36],[86,288,31,28,-28,24],[136,314,38,4,-38,20],[182,342,44,28,-22,-16],[172,388,49,32,14,-10],[112,412,53,4,28,12]];
const SETS={
  phone:{ ref:[390,400], top:84, fov:36, cam:[0,.35,6.4], look:[0,.05,0], gain:1, dust:{count:120000,inner:.5,loose:.02,cool:.8}, wipe:.10, fly:1.35, home:1.1, big:1.06,        // ref: width and height of the open picture area these numbers were drawn for
    gx:{x:112,y:216,d:58,n:[-.26,.70,.665],spin:1,R:48},                            // galaxy: bright core here, this far away, tilted like the approved desktop picture
    man:{x:222,y:191,s:.628,r:[-.08,.73,-.18],tuck:-.42},                                      // hips here, size, turn
    P:{ homes:[36,214,25], reviews:[346,364,19] },      // Services stands under the spray, beside the van's tail
    van:{x:237,y:330,d:7.4,s:.233},                                                  // where the van is when the page opens
    // the ribbon he pulls: x, y, distance, half width x, y. It starts at the blade and pours into the S
    ribbon:{gain:1.25,pts:PULL.map(([x,y,d,a,b,c])=>[x*.865+31,y*.865-9,d,a*.865,b*.865,c*.865])},
    via:{ homes:[24,300], reviews:[244,-44] },      // which gap each flight leaves and returns through, so it never goes through him or the van
    quiet:[[-.5,1.0,1.0,.20],[-.2,-.80,1.7,.60],[-.35,.86,.70,.10]] },
};
SETS.tablet={ ...SETS.phone, top:140, gain:1.25, dust:{...SETS.phone.dust,count:170000}, big:.97, narrow:1.15, van:{x:214,y:346,d:7.4,s:.28},
    P:{ homes:[40,250,21], reviews:[346,176,20] } };
// the picture that goes in the text message: 600x750 drawn at double size, the name is set over the lower third by preview.mjs
SETS.message={ ...SETS.phone, ref:[600,750], top:10, bottom:760, gain:1.02, dust:{...SETS.phone.dust,count:170000},
    gx:{...SETS.phone.gx,x:197,y:292,d:41}, man:{x:346,y:290,s:1.03,r:[-.08,.73,-.18]}, ribbon:{gain:1.2,pts:PULL.map(([x,y,d,a,b,c])=>[x*1.42+37,y*1.42-15,d,a*1.42,b*1.42,c*1.42])},
    P:{ homes:[62,400,36], reviews:[532,268,32] }, van:{x:436,y:458,d:7.2,s:.252},
    quiet:[[0,-1.0,2.2,.55],[-.10,.90,.52,.17]] };
// short screens (Safari with its bars up, small phones): the labels need the room more than the planets do
const SHORT={};
export const deep=(a,b)=>{ for(const k in b) a[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?deep({...(a[k]||{})},b[k]):b[k]; return a; };
export function phoneLayout(W,H,kind='phone'){ let D=deep({},SETS[kind]); if(kind==='phone'&&H<700) D=deep(D,SHORT); if(window.__L) D=deep(D,window.__L);
  const ph=kind!=='message', he=document.querySelector('.headline'), hr=he?.getBoundingClientRect(), hl=hr&&(ph?hr.bottom-parseFloat(getComputedStyle(he).fontSize)*1.76:hr.top),      // two lines, counted up from the form, so letters that arrive late move nothing
     tb=ph?Math.max(document.getElementById('town')?.getBoundingClientRect().bottom||0,document.getElementById('proof')?.getBoundingClientRect().bottom||0,(document.querySelector('#top .place span')?.getBoundingClientRect().bottom||0)+5):0, long=false;   // a long name pushes the picture down
  const y0=Math.max(D.top??(kind==='tablet'?96:84),tb+(long?22:13)), y1=D.bottom??hl-23, [rw,rh]=D.ref, kx=W/rw, ky=(y1-y0)/rh, k=Math.min(kx,ky*(D.big??1.2));          // pictures shrink on short screens, positions stretch
  const X=x=>(W/2+(x-rw/2)*kx)/W*2-1, Y=y=>1-(y0+y*ky)/H*2, tn=Math.tan(D.fov*Math.PI/360), z=D.cam[2], u=H/(2*z*tn), pitch=Math.atan2(D.cam[1]-D.look[1],z);
  const at=(x,y,d)=>{ const a=X(x)*tn*(W/H)*d, b=Y(y)*tn*d, c=Math.cos(pitch), s=Math.sin(pitch); return [D.cam[0]+a, D.cam[1]+b*c-d*s, D.cam[2]-d*c-b*s]; };     // screen pixel and distance to world
  const hang=y=>y0+y*k+Math.max(0,ky-k)*rh*.3, stand=y=>y1-(rh-y)*k, back=f=>y=>ph?(f(y)-y0)/ky:y, my=back(hang), vy=back(stand);      // he and the water hang from the header, the van stands on the headline, what is left opens between them
  const kn=Math.min(kx,k*(D.narrow||9)), px=x=>W/2+(x-rw/2)*kn, py=y=>y0+my(y)*ky, rb=D.ribbon.pts.map(([x,y,d,a,b,c=0])=>[px(x),py(y),d,a*k,b*k,c*k]), bs=.305*D.man.s*k*203/u/.84, bt=D.man.r[2]+.30;
  const P={}; for(const id in D.P){ const [x,y,r,h=1.2,side]=D.P[id]; P[id]=[X(x),Y(y),h,r*k/H,side]; }
  // the van idles with a slow sway round the place it is given
  const van=v=>{ const A=[.09,.02,-.06],B=[-.03,.03,-.22],Dd=[0,.01,.02],w=.21,ph=-2.4,p=at(rw/2+(v.x-rw/2)*kn/kx,vy(v.y),v.d); return {C:p.map((c,i)=>c-A[i]*Math.cos(ph)-B[i]*Math.sin(ph)-Dd[i]*Math.sin(2*ph+.6)),A,B,D:Dd,w,ph,s:v.s*(kind==='phone'?k**.6:ph?k*844/H:Math.max(k,.92))}; };
  const via={}; for(const id in D.via) via[id]=at(...D.via[id],12);
  return { kind, via, fov:D.fov, cam:D.cam, look:D.look, gain:D.gain, C:at(D.gx.x,D.gx.y,D.gx.d*H/844/k), n:D.gx.n, spin:D.gx.spin, R:D.gx.R, av:{s:D.man.s*k*203/u,r:D.man.r,tuck:D.man.tuck||0}, at:at(rw/2+(D.man.x-rw/2)*kn/kx,my(D.man.y),z), P, quiet:long?[[-.6,.98,.95,.34],D.quiet[1],[-.35,.80,.70,.10]]:D.quiet, dust:D.dust, wipe:D.wipe, fly:D.fly, home:D.home, labels:D.labels||{}, k, way:van(D.van), blade:[bs*Math.cos(bt),bs*Math.sin(bt),.026], fit:{W,H,k,y0,y1,msg:kind==='message',px:kind==='message'?x=>W/2+(x*1.42-rw/2):px,py}, stroke:{W,H,ref:rb[0].slice(0,2),pts:rb,gain:D.ribbon.gain} }; }
