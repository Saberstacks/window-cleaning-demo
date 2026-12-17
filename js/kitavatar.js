// The window cleaner. ES module for three.js r187.
//
//   import { loadAvatar } from './avatar.js';
//   const a = await loadAvatar(THREE, GLTFLoader, new URL('./avatar.glb', import.meta.url).href);
//   scene.add(a.group);            // centred on the hips, y up, faces +z, about 1.9 m tall
//   a.play('float-reach');         // 'float-reach' | 'idle-float' | 'wave' | 'wipe'; play(name, fadeSeconds)
//   a.aim(worldPointOrNull);       // head, chest and reaching arm follow the point; null lets go
//   a.update(dt);                  // once per frame, after aim
//   a.toolTip / a.handTip          // Object3D at the squeegee blade / reaching fingertips (getWorldPosition)
//   a.lamps(0..n)                  // helmet lamp brightness
// Options: { visor: 'clear' } shows the person's face (default); 'mirror' gives a black reflecting visor.
// { detail: true } adds woven cloth grain to the suit at no texture cost. { armFollow: .8, headFollow: 1 }
export async function loadAvatar(THREE, GLTFLoader, url, { detail = true, armFollow = .8, headFollow = 1, visor = 'clear', shadows = true } = {}) {
  const gltf = await (GLTFLoader.load ? GLTFLoader.load() : new GLTFLoader().loadAsync(url)), group = gltf.scene, B = {};
  let lens = null, glass = null, clear = null, mirror = null; const seen = new Set();
  group.traverse(o => {
    if (o.isBone || o.isLight || o.type === 'Object3D') B[o.name] = o;
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = shadows; o.frustumCulled = false;
    const m = o.material; if (m.name === 'visor') { o.castShadow = false; m.side = THREE.FrontSide; m.depthWrite = false; o.renderOrder = 5; glass = o; } if (m.name === 'water') { o.castShadow = false; m.depthWrite = false; } if (m.name === 'lamp') lens = m;
    if (detail && !seen.has(m) && DETAIL[m.name]) { seen.add(m); weave(m, DETAIL[m.name], gltf.asset?.extras?.positionScale || 1); }
  });
  const mixer = new THREE.AnimationMixer(group), actions = {}; for (const c of gltf.animations) actions[c.name] = mixer.clipAction(c);
  let current = null, target = null, w = 0; const T = new THREE.Vector3(), soft = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), dq = new THREE.Quaternion(), id = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const ex = gltf.asset?.extras || {}, fwd = new THREE.Vector3(...(ex.headForward || [0, 0, 1]));
  // rotate bone so that direction `from` (world) turns towards `to`, limited and weighted
  const turn = (bone, from, to, limit, k) => { dq.setFromUnitVectors(from, to); const ang = 2 * Math.acos(Math.min(1, Math.abs(dq.w))); if (ang < 1e-4) return; q2.copy(id).slerp(dq, Math.min(1, limit / ang) * k); bone.parent.getWorldQuaternion(q1); bone.quaternion.premultiply(q1.clone().invert().multiply(q2).multiply(q1)); bone.updateWorldMatrix(false, true); };
  const setVisor = k => { if (!glass) return; clear ??= glass.material;
    if (!mirror) { mirror = clear.clone(); mirror.name = 'visor_mirror'; mirror.transparent = false; mirror.depthWrite = true; mirror.opacity = 1; mirror.color.setRGB(.0012, .0024, .007); mirror.clearcoat = 1; }
    glass.material = k === 'mirror' ? mirror : clear; if (B.HelmetLight) B.HelmetLight.visible = k !== 'mirror'; };
  setVisor(visor);
  return {
    setVisor, // 'clear' | 'mirror'
    group, mixer, actions, bones: B, toolTip: B.ToolTip, handTip: B.HandTip_L, gltf,
    play(name, fade = .9) { const n = actions[name]; if (!n || n === current) return; n.reset().play(); if (current) n.crossFadeFrom(current, fade, false); current = n; },
    aim(p) { target = p ? T.copy(p) : null; },
    lamps(x) { if (lens) lens.emissiveIntensity = x; },
    update(dt) {
      mixer.update(dt); const e = 1 - Math.exp(-dt * 3.2); w += ((target ? 1 : 0) - w) * e; if (target) { if (w < .02) soft.copy(T); soft.lerp(T, 1 - Math.exp(-dt * 4.5)); }
      if (w < .002) return; group.updateWorldMatrix(true, true);
      const look = (bone, k, lim) => { B.Head.getWorldPosition(v1); v2.copy(soft).sub(v1).normalize(); v1.copy(fwd).applyQuaternion(B.Head.getWorldQuaternion(q1)).normalize(); turn(bone, v1.clone(), v2.clone(), lim, k * w * headFollow); };
      look(B.Spine4, .14, .9); look(B.Neck1, .3, .6); look(B.Head, .75, .75);
      if (armFollow && current === actions['float-reach']) { B.UpperArm_L.getWorldPosition(v1); const a = B.HandTip_L.getWorldPosition(new THREE.Vector3()).sub(v1).normalize(), b = v2.copy(soft).sub(v1).normalize().clone(); turn(B.Clavicle_L, a, b, .22, .4 * w * armFollow); B.UpperArm_L.getWorldPosition(v1); const c = B.HandTip_L.getWorldPosition(new THREE.Vector3()).sub(v1).normalize(); turn(B.UpperArm_L, c, b, .62, w * armFollow); }
    },
  };
}
const DETAIL = { suit_white: [760, .00012], suit_blue: [760, .00012], glove: [820, .00022], glove_grip: [820, .00022], cloth_orange: [560, .0005], belt: [1100, .0002], cloth: [620, .0004] };
function weave(m, [f, amp], scale) { // twill grain from the bind-pose position, faded out before it can shimmer
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvBind=position*${scale.toFixed(4)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBind;
float twill(vec2 p){return sin(p.x+p.y*.5)*.6+sin(p.y*1.7-p.x*.6)*.4;}
float clothH(vec3 p,vec3 n){vec3 a=abs(n);p*=${f.toFixed(1)};return a.x>a.y&&a.x>a.z?twill(p.zy):a.y>a.z?twill(p.xz):twill(p.xy);}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 gn=normalize(cross(dFdx(vBind),dFdy(vBind))); float px=length(fwidth(vBind))*${f.toFixed(1)}; float k=1.-smoothstep(.3,1.1,px);
  if(k>0.){ float h=clothH(vBind,gn)*${amp.toFixed(6)}*k; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float d=dot(sx,r1)*faceDirection; vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(d)*normal-g);} }`);
  }; m.customProgramCacheKey = () => 'weave' + f + amp;
}
