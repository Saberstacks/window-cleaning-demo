// The plan of the far light: where the distant sun stands (its light on him, the shine of the sky), and the dark deep below the picture where no small star shows.
import * as THREE from 'three';
export const PLOT={ wide:{ sun:[1.34,1.42], edge:[.14,.145], size:60, air:.10, pool:[.60,.62] }, tall:{ sun:[1.75,1.22], edge:[.10,.265], size:52, air:.08, pool:[.56,.80] } };
export function makeDeep(){ const C=new THREE.Vector3(), d=new THREE.Vector3(), right=new THREE.Vector3(); let R=-1;
  return { set(cam,wide){ const P=wide?PLOT.wide:PLOT.tall, a=P.size*Math.PI/180; d.set(...P.edge,.5).unproject(cam).sub(cam.position).normalize(); d.applyAxisAngle(right.set(1,0,0).applyQuaternion(cam.quaternion),-a); C.copy(cam.position).addScaledVector(d,400); R=400*Math.sin(a); },
    step(gal){ gal.uniforms.uGiant.value.set(C.x,C.y,C.z,R); const x=Math.min(1,Math.max(0,(gal.uniforms.mOp?.value??99)/1.1)); return x*x*(3-2*x); } }; }   // returns the dawn: the sun comes up before anything else moves
