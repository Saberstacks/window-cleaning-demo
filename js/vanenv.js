// What the van mirrors: the sheet of water up to its left, a small hard sun off frame right, the galaxy as fine points, deep blue everywhere else.
// Clear coat, glass and steel are only as good as what they reflect, so this is drawn at 512 px with crisp edges.
export function makeShipEnvironment(THREE, renderer, gain = 1) {
  const room = new THREE.Scene(); room.background = new THREE.Color(.0035, .008, .024);
  const card = (w, h, x, y, z, c, k, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k * gain), side: THREE.DoubleSide, map: map || null, transparent: !!map, blending: map ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !map })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); return m; };
  // the water: combed streaks, bright along the top, torn at the edge
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); let s = 31; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(225,238,255,1)'); q.addColorStop(.30, 'rgba(150,190,255,.75)'); q.addColorStop(.70, 'rgba(50,105,240,.30)'); q.addColorStop(1, 'rgba(10,40,160,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 256);
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const y = r() * r() * 250, a = .1 + .5 * r(), x = r() * 300, w = 120 + r() * 380; const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, 'rgba(190,215,255,0)'); l.addColorStop(.5, `rgba(215,232,255,${a})`); l.addColorStop(1, 'rgba(190,215,255,0)'); g.strokeStyle = l; g.lineWidth = .6 + 3 * r() * r(); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * .3, y - 22, x + w * .6, y + 26, x + w, y + 8); g.stroke(); }
  g.globalCompositeOperation = 'destination-in'; const e = g.createRadialGradient(256, 100, 60, 256, 110, 262); e.addColorStop(0, '#fff'); e.addColorStop(.7, '#fff'); e.addColorStop(1, 'transparent'); g.fillStyle = e; g.fillRect(0, 0, 512, 256); const water = new THREE.CanvasTexture(c); water.colorSpace = THREE.SRGBColorSpace;
  card(15, 7.5, -8.5, 4.2, 6.5, [.92, .96, 1], 4.4, water);                         // the flank looks straight into it
  card(20, .55, -3, 1.2, 11, [.80, .90, 1], 2.4); card(22, .16, -3, -.35, 11, [.45, .66, 1], 2.2);      // a horizon: two fine lines that bend over every panel
  card(8, 1.5, 4, 9.5, 4, [.94, .97, 1], 10);                                      // long light on the roof and shoulders
  card(1.5, 1.5, 9, 6.5, 4.5, [1, .985, .96], 60);                                 // the sun
  card(1.0, 8, 10.5, 2, -4, [.34, .56, 1], 9); card(11, .9, -5, 3, -9, [.25, .47, 1], 7); card(1.6, 6, -12, 3, 1, [.22, .44, 1], 3);   // blue rims
  card(16, 2, 0, -9, 3, [.05, .16, .55], 2.2);                                     // faint blue from below
  { const n = 900, P = new Float32Array(n * 3), K = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.set(r() * 2 - 1, (r() * 2 - 1) * .55 + .1, r() * 2 - 1).normalize().multiplyScalar(14); v.toArray(P, i * 3); const b = 2 + 26 * Math.pow(r(), 6); K.set([.45 * b, .68 * b, b], i * 3); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); pg.setAttribute('color', new THREE.BufferAttribute(K, 3)); room.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: .085, vertexColors: true }))); }
  const p = renderer.__pmrem ??= new THREE.PMREMGenerator(renderer); return p.fromScene(room, 0, .1, 100, { size: matchMedia('(pointer:coarse)').matches ? 256 : 512 }).texture;
}
