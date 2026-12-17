// Reads the packed models: gzip, then byte planes and deltas undone, handed to GLTFLoader as an ordinary GLB.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bytes } from './bytes.js';
export async function loadModel(name, phone, tier='phone'){ const u=bytes((await import(name==='van'?'../data/van.js':tier==='desk'?'../data/avatar-desk.js':'../data/avatar-phone.js')).default);
  return new GLTFLoader().parseAsync(unpack(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),''); }
export function unpack(ab){ const u=new Uint8Array(ab), hl=new DataView(ab).getUint32(0,true), H=JSON.parse(new TextDecoder().decode(u.subarray(4,4+hl))), G=H.g, size=G.buffers[0].byteLength;
  const js=new TextEncoder().encode(JSON.stringify(G)), jp=(js.length+3)&~3, out=new ArrayBuffer(28+jp+size), dv=new DataView(out), o8=new Uint8Array(out); [0x46546C67,2,28+jp+size,jp,0x4E4F534A].forEach((v,i)=>dv.setUint32(i*4,v,true)); o8.fill(32,20,20+jp); o8.set(js,20); dv.setUint32(20+jp,size,true); dv.setUint32(24+jp,0x4E4942,true); const base=28+jp; let q=4+hl;
  for(const [b,mode,n,c,z,g,signed] of H.s){ const at=base+G.bufferViews[b].byteOffset, N=n*c*z;
    if(mode==='r'){ o8.set(u.subarray(q,q+N),at); q+=N; continue; }
    if(mode==='i'){ const a=new Uint16Array(out,at,n); let hi=0; for(let i=0;i<n;i++){ const x=hi-(u[q+i]|u[q+n+i]<<8); a[i]=x; if(x>=hi) hi=x+1; } q+=n*2; continue; }
    const a=z===1?(signed?new Int8Array(out,at,n*c):new Uint8Array(out,at,n*c)):(signed?new Int16Array(out,at,n*c):new Uint16Array(out,at,n*c)), mask=z===1?255:65535;
    for(let k=0;k<c;k++){ let p=0; for(let i=0;i<n;i++){ const v=z===1?u[q+i]:u[q+i]|u[q+n+i]<<8; p=(p+((v&1)?-((v+1)>>>1):v>>>1)); a[i*c+k]=mode==='p'?p*g:p&mask; } q+=n*z; } }
  return out; }
