// THEIR STREET, the shapes: every outline from the map becomes a home with a pitched roof, porch and chimney, or a city block with parapet, plant room and tanks.
// One buffer for all of them. Metres: x east, y up, z south. Kinds: 0 home wall, 1 pitched roof, 2 flat roof, 3 painted trim, 4 brick, 5 door, 6 car, 7 car glass, 8 plain wall, 9 path, 10 block wall, 11 window pane (their house only), 12 steel, 13 lamp
import * as THREE from 'three';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), hyp=Math.hypot;
export function rnd(s){ return ()=>{ s=s*16807%2147483647; return s/2147483647; }; }
export const isHome=b=>b.area<(b.parts?520:330)&&b.h<=11.5&&!(b.area<28);
const BAY=k=>k?3.1:2.75, FLOOR=k=>k?3.3:2.8;

export class Pen{ constructor(){ this.p=[];this.n=[];this.u=[];this.b=[];this.w=[];this.tag=[0,0,0,1];this.wk=[0,0]; }
  tri(a,b,c,k,ua,ub,uc,L,hx,hy,hz){ let nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]), ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]), nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); const l=hyp(nx,ny,nz)||1; nx/=l;ny/=l;nz/=l; if(nx*hx+ny*hy+nz*hz<0){ nx=-nx;ny=-ny;nz=-nz; }
    for(const [q,v] of [[a,ua],[b,ub],[c,uc]]){ this.p.push(q[0],q[1],q[2]); this.n.push(nx,ny,nz); this.u.push(v[0],v[1],L,k); this.b.push(...this.tag); this.w.push(...this.wk); } }
  quad(a,b,c,d,k,h,U=[[0,0],[1,0],[1,1],[0,1]],L=1){ this.tri(a,b,c,k,U[0],U[1],U[2],L,...h); this.tri(a,c,d,k,U[0],U[2],U[3],L,...h); }
  // a box on any two directions of the ground: centre, half sizes along a and b, from y0 to y1; top can be narrower (t) 
  box(cx,cz,a,ha,hb,y0,y1,k,t=1,top=k,shift=0){ const b=[-a[1],a[0]], P=(s,q,y,f)=>[cx+a[0]*(s*ha*f+(f<1?shift:0))+b[0]*q*hb*f, y, cz+a[1]*(s*ha*f+(f<1?shift:0))+b[1]*q*hb*f]; const A=[P(-1,-1,y0,1),P(1,-1,y0,1),P(1,1,y0,1),P(-1,1,y0,1)], T=[P(-1,-1,y1,t),P(1,-1,y1,t),P(1,1,y1,t),P(-1,1,y1,t)], N=[[-b[0],0,-b[1]],[a[0],0,a[1]],[b[0],0,b[1]],[-a[0],0,-a[1]]];
    for(let i=0;i<4;i++){ const j=(i+1)%4, L=(i%2?hb:ha)*2; this.quad(A[i],A[j],T[j],T[i],k,N[i],[[0,y0],[L,y0],[L,y1],[0,y1]],L); } this.quad(T[0],T[1],T[2],T[3],top,[0,1,0],[[0,0],[ha*2,0],[ha*2,hb*2],[0,hb*2]],ha*2); }
  geo(){ const g=new THREE.BufferGeometry(), f=(a,n)=>new THREE.BufferAttribute(new Float32Array(a),n); g.setAttribute('position',f(this.p,3)); g.setAttribute('aN',f(this.n,3)); g.setAttribute('aU',f(this.u,4)); g.setAttribute('aB',f(this.b,4)); g.setAttribute('aW',f(this.w,2)); return g; } }

const around=q=>{ let A=0; q.forEach((c,i)=>{ const d=q[(i+1)%q.length]; A+=c[0]*d[1]-d[0]*c[1]; }); return A<0?q.slice().reverse():q; };
const inside=(q,x,z)=>{ let r=false; for(let i=0,j=q.length-1;i<q.length;j=i++){ const [a,b]=q[i],[c,d]=q[j]; if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a) r=!r; } return r; };
// the direction most of its walls run in, and the box round it that way
export function frame(q){ let sx=0,sz=0; q.forEach((c,i)=>{ const d=q[(i+1)%q.length], x=d[0]-c[0], z=d[1]-c[1], l=hyp(x,z), a=Math.atan2(z,x)*4; sx+=Math.cos(a)*l; sz+=Math.sin(a)*l; }); const t=Math.atan2(sz,sx)/4, a=[Math.cos(t),Math.sin(t)]; let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const c of q){ const u=c[0]*a[0]+c[1]*a[1], v=-c[0]*a[1]+c[1]*a[0]; u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v); } return {a,u0,u1,v0,v1,at:(u,v)=>[u*a[0]-v*a[1],u*a[1]+v*a[0]]}; }
// cut a crooked footprint into at most four plain wings, the biggest first: each gets its own ridge, as carpenters do it
function wings(q,f){ const tol=q.length>14?1.6:.7, uniq=(i)=>{ const s=q.map(c=>i?-c[0]*f.a[1]+c[1]*f.a[0]:c[0]*f.a[0]+c[1]*f.a[1]).sort((a,b)=>a-b), o=[]; for(const x of s) if(!o.length||x-o[o.length-1]>tol) o.push(x); return o.length>10?Array.from({length:11},(_,i)=>s[0]+(s[s.length-1]-s[0])*i/10):o; };
  const X=uniq(0), Y=uniq(1), nx=X.length-1, ny=Y.length-1, on=[]; for(let i=0;i<nx;i++){ on.push([]); for(let j=0;j<ny;j++) on[i].push(inside(q,...f.at((X[i]+X[i+1])/2,(Y[j]+Y[j+1])/2))); } const R=[];
  for(let k=0;k<4;k++){ let best=0,B=null; for(let i=0;i<nx;i++) for(let j=0;j<ny;j++){ if(!on[i][j]) continue; let lim=ny; for(let a=i;a<nx;a++){ let b=j; while(b<lim&&on[a][b]) b++; lim=b; if(lim<=j) break; const S=(X[a+1]-X[i])*(Y[lim]-Y[j]); if(S>best){ best=S; B=[i,j,a+1,lim]; } } } if(!B||best<(k?9:4)) break; R.push([X[B[0]],Y[B[1]],X[B[2]],Y[B[3]]]); for(let i=B[0];i<B[2];i++) for(let j=B[1];j<B[3];j++) on[i][j]=false; }
  return R; }

function roof(pen,f,[u0,v0,u1,v1],e,r,fine){ const flip=(v1-v0)>(u1-u0)*1.02, P=(s,t,y)=>{ const c=flip?f.at(um+t,vm+s):f.at(um+s,vm+t); return [c[0],y,c[1]]; }, um=(u0+u1)/2, vm=(v0+v1)/2, ha=(flip?v1-v0:u1-u0)/2, hb=(flip?u1-u0:v1-v0)/2, o=.5, pitch=cl(.86-hb*.02,.55,.86), rise=Math.min(hb*pitch,5.2), y0=e-o*pitch*.8, y1=e+rise, hip=r<.28&&ha>hb*1.15?hb*.95:0, A=ha+(hip?o:.35), B=hb+o, S=hyp(B,y1-y0), dir=(s,t)=>{ const a=P(s,t,0), b=P(0,0,0); return [a[0]-b[0],.9,a[2]-b[2]]; };
  for(const t of [-1,1]){ const a=P(-A,t*B,y0),b=P(A,t*B,y0),c=P(A-hip-(hip?o:0),0,y1),d=P(-A+hip+(hip?o:0),0,y1), h=dir(0,t); pen.quad(a,b,c,d,1,h,[[0,0],[2*A,0],[2*A-hip,S],[hip,S]],S); if(fine){ const q=.26; pen.quad([a[0],a[1]-q,a[2]],[b[0],b[1]-q,b[2]],b,a,3,[h[0],0,h[2]]); } }
  for(const s of [-1,1]){ const h=dir(s,0); if(hip){ pen.tri(P(s*A,-B,y0),P(s*A,B,y0),P(s*(A-hip-o),0,y1),1,[0,0],[2*B,0],[B,S],S,...h); if(fine) pen.quad(P(s*A,-B,y0-.26),P(s*A,B,y0-.26),P(s*A,B,y0),P(s*A,-B,y0),3,[h[0],0,h[2]]); }
    else { pen.tri(P(s*ha,-hb,e-.05),P(s*ha,hb,e-.05),P(s*ha,0,y1-.1),8,[0,e],[2*hb,e],[hb,y1],2*hb,h[0],0,h[2]); if(fine) for(const t of [-1,1]) pen.quad(P(s*A,t*B,y0-.28),P(s*A,0,y1-.30),P(s*A,0,y1+.02),P(s*A,t*B,y0+.02),3,[h[0],0,h[2]]); } }
  return {P,ha,hb,y1,e,hip,flip}; }

// where a building meets its street: the wall its door is in
export function front(b,q){ let best=-1e9,o=null; const fx=Math.sin(b.face),fz=Math.cos(b.face); q.forEach((c,i)=>{ const d=q[(i+1)%q.length], x=d[0]-c[0], z=d[1]-c[1], l=hyp(x,z); if(l<2.4) return; const n=[z/l,-x/l], k=n[0]*fx+n[1]*fz+Math.min(l,9)*.07+((c[0]+d[0])/2-b.x)*fx*.02+((c[1]+d[1])/2-b.z)*fz*.02; if(k>best){ best=k; o={c,d,l,n,a:[x/l,z/l],i}; } }); return o; }

// hero: {seen:(nx,nz)=>facing the visitor?} draws every window as a real one, with frame, sill and bars
export function house(pen,b0,id,far,r,fine,hero){ const home=isHome(b0); const big=(b0.parts||[b0]).reduce((a,b)=>b.area>a.area?b:a); let most=0; let door=null, panes=[];
  for(const b of b0.parts||[b0]){ const q=around(b.ring), n=q.length, seed=r(), top=home?Math.max(2.5,b.h>7.5?b.h*.8:b.h*.86):b.h, shed=b.area<28||b.h<3.4; pen.tag=[id,far,seed,top]; pen.wk=[0,0]; const kind=home?0:10, F=front(b,q);
    const nor=q.map((c,i)=>{ const d=q[(i+1)%n], x=d[0]-c[0], z=d[1]-c[1], l=hyp(x,z)||1; return [z/l,-x/l,l]; }), par=home||shed?0:Math.min(1.1,.5+b.h*.03), inn=(d)=>q.map((c,i)=>{ const a=nor[(i+n-1)%n], m=nor[i], k=d/Math.max(.45,1+a[0]*m[0]+a[1]*m[1]); return [c[0]-(a[0]+m[0])*k,c[1]-(a[1]+m[1])*k]; });
    q.forEach((c,i)=>{ const d=q[(i+1)%n], [nx,nz,L]=nor[i]; if(L<.05) return; pen.quad([c[0],0,c[1]],[d[0],0,d[1]],[d[0],top+par,d[1]],[c[0],top+par,c[1]],shed?8:kind,[nx,0,nz],[[0,0],[L,0],[L,top+par],[0,top+par]],L);
      if(hero&&!shed) glaze(pen,c,d,nx,nz,L,top,home,panes,hero,F&&F.i===i&&home?L/2:-9); });
    const tris=THREE.ShapeUtils.triangulateShape(q.map(c=>new THREE.Vector2(c[0],c[1])),[]), lid=(y,k)=>{ for(const t of tris){ const v=t.map(i=>[q[i][0],y,q[i][1]]); pen.tri(v[0],v[1],v[2],k,...v.map(a=>[a[0],a[2]]),1,0,1,0); } };
    if(home){ const f=frame(q); lid(top,8); const W=wings(q,f); let main=null; W.forEach((w,i)=>{ const R=roof(pen,f,w,top-i*.05,i?.9:seed,fine); main??=R; });
      if(main&&fine&&b===big){ const a=main.flip?[-f.a[1],f.a[0]]:f.a; if(seed>.34||hero){ const s=(seed>.6?1:-1)*(main.ha-main.hip)*.62, c=main.P(s,main.hb*.22,0); pen.box(c[0],c[2],a,.48,.40,top-.5,main.y1+1.15,4); pen.box(c[0],c[2],a,.60,.52,main.y1+1.15,main.y1+1.33,3); pen.box(c[0],c[2],a,.22,.2,main.y1+1.33,main.y1+1.62,12); }
        if(main.hb>3.2&&main.ha>4&&(hero||seed<.55)) for(const s of main.ha>6.5?[-.45,.45]:[0]) for(const t of [-1,1]){ const fx=Math.sin(b.face),fz=Math.cos(b.face), o0=main.P(0,0,0), o1=main.P(0,t,0); if((o1[0]-o0[0])*fx+(o1[2]-o0[2])*fz<.5) continue; dormer(pen,main,s*main.ha,t,panes,hero); } }
      if(F&&F.l>3.4&&fine&&b.area>=most){ most=b.area; const m=[(F.c[0]+F.d[0])/2,(F.c[1]+F.d[1])/2], at=(u,o)=>[m[0]+F.a[0]*u+F.n[0]*o,m[1]+F.a[1]*u+F.n[1]*o], w=Math.min(F.l*.46,3.1), D=2.1; door={x:at(0,0)[0],z:at(0,0)[1],n:F.n,a:F.a,y:2.5};
        let c=at(0,D/2); pen.box(c[0],c[1],F.a,w,D/2,0,.42,3); c=at(0,D+.3); pen.box(c[0],c[1],F.a,.9,.3,0,.22,3);
        for(const u of w>2?[-1,-.36,.36,1]:[-1,1]){ c=at(u*(w-.16),D-.18); pen.box(c[0],c[1],F.a,.09,.09,.42,2.75,3); }
        const A=at(-w-.2,-.05),B=at(w+.2,-.05),C=at(w+.2,D+.3),E=at(-w-.2,D+.3); pen.quad([E[0],2.72,E[1]],[C[0],2.72,C[1]],[B[0],3.38,B[1]],[A[0],3.38,A[1]],1,[F.n[0]*.4,1,F.n[1]*.4],[[0,0],[2*w,0],[2*w,2.4],[0,2.4]],2.4); pen.quad([E[0],2.5,E[1]],[C[0],2.5,C[1]],[C[0],2.74,C[1]],[E[0],2.74,E[1]],3,[F.n[0],0,F.n[1]]); for(const [p,o,s] of [[A,E,-1],[B,C,1]]) pen.quad([p[0],2.6,p[1]],[o[0],2.5,o[1]],[o[0],2.74,o[1]],[p[0],3.38,p[1]],3,[F.a[0]*s,0,F.a[1]*s]);
        c=at(0,.05); pen.box(c[0],c[1],F.a,.62,.05,.42,2.62,3); c=at(0,.10); pen.box(c[0],c[1],F.a,.47,.04,.42,2.5,5); if(hero&&w>2) for(const s of [-1,1]){ c=at(s*(w-.7),D-.75); pen.box(c[0],c[1],F.a,.5,.28,.42,.95,3); } } }
    else if(shed) lid(top,2);
    else { lid(top,2); if(n<60){ const I=inn(.42); q.forEach((c,i)=>{ const j=(i+1)%n, d=q[j], [nx,nz,L]=nor[i]; if(L<.3) return; const y=top+par; pen.quad([c[0],y,c[1]],[d[0],y,d[1]],[I[j][0],y,I[j][1]],[I[i][0],y,I[i][1]],3,[0,1,0]); pen.quad([I[i][0],top,I[i][1]],[I[j][0],top,I[j][1]],[I[j][0],y,I[j][1]],[I[i][0],y,I[i][1]],8,[-nx,0,-nz],[[0,0],[L,0],[L,par],[0,par]],L);
          if(fine&&L>2){ const g=.22, o=(p)=>[p[0]+nx*g,p[1]+nz*g], a=o(c),e=o(d); for(const [v,t] of [[top-.45,.34],[4.1,.22]]) if(v<top-.2&&(v>5||b.area>220)){ pen.quad([a[0],v,a[1]],[e[0],v,e[1]],[e[0],v+t,e[1]],[a[0],v+t,a[1]],3,[nx,0,nz]); pen.quad([a[0],v+t,a[1]],[e[0],v+t,e[1]],[d[0],v+t,d[1]],[c[0],v+t,c[1]],3,[0,1,0]); } } }); }
      const f=frame(q); if(b.area>110){ const k=cl(Math.round(b.area/260),1,fine?7:2); for(let i=0;i<k*3&&i<14;i++){ const [x,z]=f.at(f.u0+(f.u1-f.u0)*(.15+.7*r()),f.v0+(f.v1-f.v0)*(.15+.7*r())), s=i===0?2.2:.7+r()*1.1; if(!inside(q,x+s,z+s)||!inside(q,x-s,z-s)||!inside(q,x+s,z-s)||!inside(q,x-s,z+s)) continue; pen.box(x,z,f.a,s,s*(.6+r()*.6),top,top+(i===0?2.9:.8+r()*.9),i===0?8:12); if(i===0) pen.box(x,z,f.a,s+.15,s+.1,top+2.9,top+3.1,3); if(fine&&i&&r()<.3) pen.box(x,z,f.a,.12,.12,top+.8,top+3.2+r()*2,12); }
        if(b.h>17&&b.area<2600&&fine){ const [x,z]=f.at(f.u0+(f.u1-f.u0)*.7,f.v0+(f.v1-f.v0)*.35); if(inside(q,x,z)){ for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]) pen.box(x+s*1,z+t*1,[1,0],.1,.1,top,top+2.2,12); pen.box(x,z,[1,0],1.5,1.5,top+2.2,top+4.6,4); pen.box(x,z,[.707,.707],1.5,1.5,top+2.2,top+4.6,4); pen.box(x,z,[1,0],1.7,1.7,top+4.6,top+6,1,.06); } } }
      if(F&&fine&&F.l>5){ const m=[(F.c[0]+F.d[0])/2,(F.c[1]+F.d[1])/2]; door??={x:m[0],z:m[1],n:F.n,a:F.a,y:3.2}; pen.box(m[0]+F.n[0]*.8,m[1]+F.n[1]*.8,F.a,2.1,.9,3.25,3.5,3); pen.box(m[0]+F.n[0]*.06,m[1]+F.n[1]*.06,F.a,1.25,.07,.1,3,5); } } }
  return {door,panes,home}; }

function dormer(pen,R,s,t,panes,hero){ const w=.95, u=R.hb*.60, y=R.e+.35+(R.hb-u)*.4, h=1.75, P=R.P, f=a=>{ const o=P(0,0,0), c=P(0,a,0); return [c[0]-o[0],0,c[2]-o[2]]; }, N=f(t), sd=k=>{ const o=P(0,0,0), c=P(k,0,0); return [c[0]-o[0],0,c[2]-o[2]]; }, back=Math.max(.2,R.hb*.12);
  const a=P(s-w,t*u,y),b=P(s+w,t*u,y),c=P(s+w,t*u,y+h),d=P(s-w,t*u,y+h); pen.quad(a,b,c,d,8,N,[[0,y],[2*w,y],[2*w,y+h],[0,y+h]],2*w); const top=P(s,t*(u+.25),y+h+.8), tb=P(s,t*back,y+h+.8); pen.tri(d,c,P(s,t*u,y+h+.75),8,[0,0],[1,0],[.5,1],1,...N);
  for(const k of [-1,1]){ const e=P(s+k*(w+.25),t*(u+.25),y+h-.15), eb=P(s+k*(w+.25),t*back,y+h-.15), n=sd(k); pen.quad(e,eb,tb,top,1,[n[0],1,n[2]],[[0,0],[2,0],[2,1.3],[0,1.3]],1.3); pen.quad(P(s+k*w,t*u,y-.3),P(s+k*w,t*back,y-.3),P(s+k*w,t*back,y+h),P(s+k*w,t*u,y+h),8,n); }
  const A=P(s-.62,t*(u+.03),0), B=P(s+.62,t*(u+.03),0); if(hero) pane(pen,[A[0],A[2]],[B[0],B[2]],y+.3,y+1.6,N[0],N[2],panes,hero,true); }

function glaze(pen,c,d,nx,nz,L,H,home,panes,hero,skip){ const S=BAY(!home), n=Math.floor((L-.6)/S+.35), fl=Math.max(1,Math.round(H/FLOOR(!home))); if(n<1||L<1.7) return; const cw=L/n, fh=H/fl, w=home?Math.min(.62,cw*.3):Math.min(.82,cw*.31), a=[(d[0]-c[0])/L,(d[1]-c[1])/L];
  for(let j=0;j<fl;j++) for(let i=0;i<n;i++){ const u=(i+.5)*cw, y0=j*fh+fh*(home?.30:.26), y1=j*fh+fh*(home?.84:.86); if(j===0&&Math.abs(u-skip)<1.5) continue; pane(pen,[c[0]+a[0]*(u-w),c[1]+a[1]*(u-w)],[c[0]+a[0]*(u+w),c[1]+a[1]*(u+w)],y0,y1,nx,nz,panes,hero,home); } }
function pane(pen,A,B,y0,y1,nx,nz,panes,hero,home){ const a=hyp(B[0]-A[0],B[1]-A[1]), t=[(B[0]-A[0])/a,(B[1]-A[1])/a], at=(u,y,o)=>[A[0]+t[0]*u+nx*o,y,A[1]+t[1]*u+nz*o], N=[nx,0,nz], seen=hero.seen(nx,nz), many=hero.many, keep=pen.wk, Q=(u0,u1,v0,v1,o,k)=>pen.quad(at(u0,v0,o),at(u1,v0,o),at(u1,v1,o),at(u0,v1,o),k,N);
  const s=pen.w.length; pen.wk=[0,Math.random()]; pen.quad(at(0,y0,.03),at(a,y0,.03),at(a,y1,.03),at(0,y1,.03),11,N,[[0,0],[1,0],[1,1],[0,1]],a/(y1-y0)); panes.push({s,e:pen.w.length,x:(A[0]+B[0])/2,z:(A[1]+B[1])/2,y:y0,seen}); pen.wk=keep; if(!seen&&many) return;
  const f=.11, o=.12; Q(-f,0,y0-f,y1+f,o,3); Q(a,a+f,y0-f,y1+f,o,3); Q(0,a,y1,y1+f*1.3,o,3); const m=.028; Q(a/2-m,a/2+m,y0,y1,.07,3); Q(0,a,(y0+y1)/2-m*1.3,(y0+y1)/2+m*1.3,.08,3);
  pen.quad(at(-f*1.6,y0-.02,.26),at(a+f*1.6,y0-.02,.26),at(a+f*1.6,y0-.02,0),at(-f*1.6,y0-.02,0),3,[0,1,0]); pen.quad(at(-f*1.6,y0-.17,.26),at(a+f*1.6,y0-.17,.26),at(a+f*1.6,y0-.02,.26),at(-f*1.6,y0-.02,.26),3,N);
  if(!many){ for(const [u,k] of [[-f,-1],[a+f,1]]) pen.quad(at(u,y0-f,0),at(u,y0-f,o),at(u,y1+f,o),at(u,y1+f,0),3,[t[0]*k,0,t[1]*k]); if(home&&a>.9) for(const u of [-f-.42,a+f+.02]) Q(u,u+.40,y0-.05,y1+.05,.06,5); } }   // shutters in the colour of the door

// low parked shapes, only a hull and a cabin
export function car(pen,x,z,a,r){ const L=2.0+r()*.35; pen.box(x,z,a,L,.88,.28,.86,6,.93); pen.box(x-a[0]*.15,z-a[1]*.15,a,L*.58,.76,.86,1.42,7,.72,6); }
