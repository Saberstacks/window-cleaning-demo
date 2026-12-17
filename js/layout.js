// Two compositions. Planets are placed by where they should sit in the frame; their depth comes from the galaxy's own plane.
import * as THREE from 'three';
export { LAYOUTS, kindOf } from './layouts.js';
// where the squeegee blade is, from the model's bind pose
export const tipOf=L=>new THREE.Vector3(-.614,.717,-.011).multiplyScalar(L.av.s).applyEuler(new THREE.Euler(...L.av.r,'YXZ')).add(new THREE.Vector3(...L.at));
// Narrow windows and phones held sideways: he, his sheet and the van close up and step aside as one drawing, so the form never covers them.
// G: s = scale round (x0,y0), then dx, dy; all in CSS px. Nobody is asked to move while there is room (null).
export function room(W,H,kind){ const q=document.getElementById('quote')?.getBoundingClientRect(); if(!q?.width) return null; const k=Math.min(W/1440,H/900), ox=(W-1440*k)/2, oy=(H-900*k)/2, left=q.left;
  if(kind==='low'){ const w=document.querySelector('.who .more')?.getBoundingClientRect().right||W*.33, x=Math.max(W*.28,Math.min(w,W*.35))+6, s=Math.min(.9,(left-8-x)/(500*k)); return {s,x0:352*k+ox,y0:100*k+oy,dx:x-352*k-ox,dy:17-100*k-oy,van:false}; }
  const over=984*k+ox-(left-9); if(over<=0) return null; return {s:1-over*.42/(324*k),x0:660*k+ox,y0:440*k+oy,dx:-over*.58,dy:0,van:true}; }
export function step(L,G,W,H){ const c=solve(L,W/H).cam, inv=c.matrixWorld.clone().invert(), t=Math.tan(L.fov*Math.PI/360), v=new THREE.Vector3(), go=p=>{ v.set(...p).applyMatrix4(inv); const d=-v.z, x=(v.x/(d*t*W/H)*.5+.5)*W, y=(.5-v.y/(d*t)*.5)*H; v.x=((G.x0+G.dx+(x-G.x0)*G.s)/W*2-1)*d*t*W/H; v.y=(1-(G.y0+G.dy+(y-G.y0)*G.s)/H*2)*d*t; return v.applyMatrix4(c.matrixWorld).toArray(); }, by=a=>a.map(x=>x*G.s);
  return {...L, at:go(L.at), av:{...L.av,s:L.av.s*G.s}, blade:by(L.blade), ...(G.van&&L.way?{way:{...L.way,C:go(L.way.C),A:by(L.way.A),B:by(L.way.B),D:by(L.way.D),s:L.way.s*G.s}}:{}), aside:G}; }
export function solve(L,asp){ const cam=new THREE.PerspectiveCamera(L.fov,asp,.05,400); cam.position.set(...L.cam); cam.lookAt(...L.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const n=new THREE.Vector3(...L.n).normalize(), C=new THREE.Vector3(...L.C); const x=new THREE.Vector3(1,0,0).addScaledVector(n,-n.x).normalize(), z=new THREE.Vector3().crossVectors(x,n); const M=new THREE.Matrix4().makeBasis(x,n,z).multiply(new THREE.Matrix4().makeRotationY(L.spin)); M.setPosition(C);
  const hubs=Object.entries(L.P).map(([id,[nx,ny,h,r,side]])=>{ const d=new THREE.Vector3(nx,ny,.5).unproject(cam).sub(cam.position).normalize(); const dn=d.dot(n); let t=C.clone().addScaledVector(n,h).sub(cam.position).dot(n)/dn; if(!(t>0)||t>78) t=78; t=Math.max(t,15); const pos=cam.position.clone().addScaledVector(d,t); const depth=t*d.dot(cam.getWorldDirection(new THREE.Vector3())); return {id,pos,r:r*2*depth*Math.tan(L.fov*Math.PI/360),side,depth}; });
  return {cam,M,hubs,n,C}; }
