// world.js — Three.js scene: corridor, 5 zones, textures, obstacles, actors.
// Texture comes from HIGH-CONTRAST PATTERNS (checkered floor, red barn, autumn
// trees, warm wood) — never from geometric detail. That is the lesson from
// flight v13–v17: the world must read as textured at contact-sheet size.
import * as THREE from 'three';
import { mulberry32, clamp } from './util.js';

export const ZONE_LEN = 400;
export const ZONES = [
  { name: 'FARMYARD',      ground: 'grass',  sky: 0xf7b733, fog: 0xf7c873, side: 'trees' },
  { name: 'BARN',          ground: 'wood',   sky: 0xe8963c, fog: 0xe8a860, side: 'barn' },
  { name: 'PANTRY',        ground: 'wood',   sky: 0xd98a4a, fog: 0xdca06a, side: 'shelf' },
  { name: 'KITCHEN',       ground: 'check',  sky: 0xe8892a, fog: 0xdd9440, side: 'oven' },
  { name: 'FREEDOM WOODS', ground: 'grass2', sky: 0x8fd17a, fog: 0xa5d99a, side: 'pines' },
];
export const TOTAL_DIST = ZONE_LEN * ZONES.length; // 2000 m

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTextures() {
  const grass = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5da244'; g.fillRect(0, 0, w, h);
    const r = mulberry32(7);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() < 0.5 ? '#4c8f38' : '#6fb457';
      g.fillRect(r() * w, r() * h, 3, 3);
    }
    // dirt path down the middle
    g.fillStyle = '#b98a4e'; g.fillRect(w * 0.42, 0, w * 0.16, h);
    g.fillStyle = '#a87c42';
    for (let i = 0; i < 60; i++) g.fillRect(w * 0.42 + r() * w * 0.16, r() * h, 4, 2);
  });
  const grass2 = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3f8f3a'; g.fillRect(0, 0, w, h);
    const r = mulberry32(21);
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = r() < 0.5 ? '#2f7d2e' : '#54a34b';
      g.fillRect(r() * w, r() * h, 3, 3);
    }
    g.fillStyle = '#e8e36a';
    for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * w, r() * h, 2, 0, 7); g.fill(); }
    g.fillStyle = '#c9a35e'; g.fillRect(w * 0.42, 0, w * 0.16, h);
  });
  const wood = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9a6a35'; g.fillRect(0, 0, w, h);
    const r = mulberry32(11);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = y % 64 === 0 ? '#8a5c2c' : '#a8763e';
      g.fillRect(0, y, w, 30);
      g.fillStyle = '#6e4a22'; g.fillRect(0, y + 30, w, 2);
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(90,60,25,.35)'; g.fillRect(r() * w, y + 4 + r() * 22, 30 + r() * 60, 1.5); }
    }
  });
  const check = canvasTex(256, 256, (g, w, h) => {
    const n = 4, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#e8452c' : '#fff3dd';
      g.fillRect(x * s, y * s, s, s);
    }
    g.strokeStyle = 'rgba(120,40,20,.25)'; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
  });
  const checkOrange = canvasTex(256, 256, (g, w, h) => {
    const n = 4, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#e67e22' : '#fdeecf';
      g.fillRect(x * s, y * s, s, s);
    }
  });
  const feather = canvasTex(256, 256, (g, w, h) => {
    // scalloped plumage — darker arcs + pale tips over the body brown, so
    // the turkey reads as feathered, not flat geometry, at 768x480.
    g.fillStyle = '#b5763a'; g.fillRect(0, 0, w, h);
    const r = mulberry32(31);
    for (let y = 0; y < h; y += 22) {
      for (let x = 0; x < w; x += 18) {
        const off = ((y / 22) | 0) % 2 === 0 ? 0 : 9;
        g.fillStyle = r() < 0.5 ? '#8a5a2b' : '#9c6a35';
        g.beginPath(); g.arc(x + off, y + 11, 9, 0, Math.PI, false); g.fill();
        g.fillStyle = 'rgba(232,195,154,.45)';
        g.beginPath(); g.arc(x + off, y + 11, 9, Math.PI * 1.15, Math.PI * 1.85, false); g.fill();
      }
    }
  });
  const plaid = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#b03a2e'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,60,140,.55)';
    for (let i = 0; i < w; i += 32) { g.fillRect(i, 0, 10, h); g.fillRect(0, i, w, 10); }
    g.fillStyle = 'rgba(255,220,120,.5)';
    for (let i = 16; i < w; i += 32) { g.fillRect(i, 0, 3, h); g.fillRect(0, i, w, 3); }
  });
  return { grass, grass2, wood, check, checkOrange, plaid, feather };
}

function lam(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

export function buildWorld(scene) {
  const T = makeTextures();
  const world = { group: new THREE.Group(), obstacles: [], collectibles: [], props: [], ovens: [], T };
  scene.add(world.group);

  // ---- ground: one plane per zone (400 m each), high-contrast pattern ----
  const groundMats = { grass: T.grass, grass2: T.grass2, wood: T.wood, check: T.check };
  ZONES.forEach((z, i) => {
    const tex = groundMats[z.ground].clone();
    tex.needsUpdate = true;
    tex.repeat.set(3, 100);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(14, ZONE_LEN),
      new THREE.MeshLambertMaterial({ map: tex }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0, -(i * ZONE_LEN + ZONE_LEN / 2));
    world.group.add(m);
    // centre dirt/runner strip (warm, lighter) so the lane reads
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, ZONE_LEN),
      new THREE.MeshLambertMaterial({ color: z.ground === 'check' ? 0xf7d9a0 : 0xc9a35e, transparent: true, opacity: 0.28 }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.02, -(i * ZONE_LEN + ZONE_LEN / 2));
    world.group.add(strip);
  });

  // ---- side props per zone (big shapes, high contrast) ----
  const rng = mulberry32(20261128);
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); world.group.add(mesh); world.props.push(mesh); return mesh; };
  for (let z = 20; z < TOTAL_DIST; z += 14) {
    const zone = Math.min(4, Math.floor(z / ZONE_LEN));
    const side = rng() < 0.5 ? -1 : 1;
    const x = side * (6.4 + rng() * 1.6);
    if (ZONES[zone].side === 'trees' || ZONES[zone].side === 'pines') {
      const trunk = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 6), lam(0x6e4a22)), x, 0.8, -z);
      const c = [0xe67e22, 0xc0392b, 0xf1c40f, 0x27ae60][Math.floor(rng() * 4)];
      const top = add(new THREE.Mesh(new THREE.ConeGeometry(1.5 + rng(), 3.2 + rng() * 1.6, 7), lam(c)), x, 3.2, -z);
      void trunk; void top;
    } else if (ZONES[zone].side === 'barn') {
      const barn = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 3.0), lam(0xc0392b)), x, 1.7, -z);
      const roof = add(new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 4), lam(0x7b241c)), x, 4.0, -z);
      roof.rotation.y = Math.PI / 4;
      void barn;
    } else if (ZONES[zone].side === 'shelf') {
      const sh = add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.0, 2.6), lam(0x8a5c2c)), x, 1.5, -z);
      for (let s = 0; s < 3; s++) {
        add(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 2.7), lam(0x6e4a22)), x, 0.7 + s * 0.9, -z);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 8), lam([0xe67e22, 0x27ae60, 0xc0392b][s % 3])), x + (rng() - 0.5) * 0.5, 1.0 + s * 0.9, -z);
      }
      void sh;
    } else if (ZONES[zone].side === 'oven') {
      // big oven on the side (also an obstacle source)
      const ov = add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 1.6), lam(0x2c3e50)), x, 1.4, -z);
      const door = add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.6), new THREE.MeshBasicMaterial({ color: 0xff7b1c })), x - side * 1.31, 1.2, -z);
      door.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      void ov;
    }
    // fence posts along both edges every segment
    if (Math.floor(z / 14) % 2 === 0) {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), lam(0xf5f0e6)), -6.2, 0.55, -z);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), lam(0xf5f0e6)), 6.2, 0.55, -z);
    }
  }
  // finish arch at Freedom Woods
  const archL = add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), lam(0x27ae60)), -4.4, 3, -TOTAL_DIST);
  const archR = add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), lam(0x27ae60)), 4.4, 3, -TOTAL_DIST);
  const archT = add(new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.1, 0.6), lam(0x1e8449)), 0, 6.2, -TOTAL_DIST);
  void archL; void archR; void archT;

  // ---- obstacles + collectibles (seeded, pooled) ----
  const lanes = [-2.2, 0, 2.2];
  const orng = mulberry32(99173);
  const obGeo = {
    bale: new THREE.CylinderGeometry(0.85, 0.85, 1.1, 10),
    table: new THREE.BoxGeometry(3.4, 0.28, 1.6),
    fence: new THREE.BoxGeometry(3.0, 0.9, 0.3),
    knife: new THREE.BoxGeometry(0.12, 0.9, 0.06),
    pot: new THREE.CylinderGeometry(0.55, 0.45, 0.7, 10),
    oven: new THREE.BoxGeometry(2.4, 2.4, 1.4),
    corn: new THREE.ConeGeometry(0.32, 0.85, 8),
  };
  const obMat = {
    bale: lam(0xe8c33a), table: lam(0x8a5c2c), fence: lam(0xf5f0e6),
    knife: new THREE.MeshLambertMaterial({ color: 0xdfe6ea, emissive: 0x555555 }),
    pot: lam(0x5d6d7e), oven: lam(0x2c3e50),
    corn: lam(0xffd21f), fire: new THREE.MeshBasicMaterial({ color: 0xff7b1c }),
  };
  let id = 0;
  for (let z = 60; z < TOTAL_DIST - 40; z += 26 + orng() * 14) {
    const kind = orng();
    const lane = lanes[Math.floor(orng() * 3)];
    const mk = (geo, mat, x, y, zz, extra = {}) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, -zz);
      m.userData = { id: id++, kind: extra.kind || 'block', lane, z: zz, ...extra };
      world.group.add(m);
      world.obstacles.push(m);
      return m;
    };
    if (kind < 0.30) {
      const bale = mk(obGeo.bale, obMat.bale, lane, 0.85, z, { kind: 'bale', h: 1.0 });
      bale.rotation.z = Math.PI / 2; // lying down — one mesh, one obstacle
    } else if (kind < 0.48) {
      mk(obGeo.table, obMat.table, lane, 0.95, z, { kind: 'table', h: 1.1 });
      mk(obGeo.pot, obMat.pot, lane + (orng() < 0.5 ? -1.4 : 1.4), 0.35, z + 1.5, { kind: 'pot', h: 0.7 });
    } else if (kind < 0.62) {
      mk(obGeo.fence, obMat.fence, lane, 0.45, z, { kind: 'fence', h: 0.9 });
    } else if (kind < 0.76) {
      // oven blast zone on a side lane
      const ox = lane;
      const ov = mk(obGeo.oven, obMat.oven, ox, 1.2, z, { kind: 'oven', h: 2.4, blast: 0 });
      const fire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 8), obMat.fire);
      fire.position.set(ox, 1.1, -z);
      fire.visible = false;
      fire.userData = { kind: 'blast', z, lane: ox };
      world.group.add(fire);
      world.ovens.push({ mesh: ov, fire, z, lane: ox, timer: 2 + orng() * 3, active: 0 });
    } else if (kind < 0.88) {
      // gap in the floor (glide over) — dark slab + warning chevrons
      const gap = mk(new THREE.BoxGeometry(3.2, 0.1, 3.4), lam(0x1a0f08), lane, 0.05, z, { kind: 'gap', h: 0 });
      gap.material = new THREE.MeshBasicMaterial({ color: 0x120a06 });
    } else {
      mk(obGeo.knife, obMat.knife, lane, 1.6, z, { kind: 'knife', h: 1.6, spin: orng() * 6 });
    }
    // corn collectibles (1–3 per stretch)
    const nc = 1 + Math.floor(orng() * 3);
    for (let c = 0; c < nc; c++) {
      const cm = new THREE.Mesh(obGeo.corn, obMat.corn);
      cm.position.set(lanes[Math.floor(orng() * 3)], 1.0, -(z + 4 + orng() * 16));
      cm.userData = { kind: 'corn', z: z + 4 + orng() * 16, taken: false };
      world.group.add(cm);
      world.collectibles.push(cm);
    }
  }

  // ---- actors ----
  function makeTurkey() {
    const g = new THREE.Group();
    // Brighter body (graphics research §f #1/#9): the old dark brown body
    // read as a silhouette against the floor; a lighter body + dark trim +
    // red/orange accent fan reads as a turkey at 768×480.
    const dark = lam(0x8a5a2b), cream = lam(0xe8c39a);
    // feathered body (rebuild 2): a scalloped canvas texture instead of
    // flat brown, so the turkey stops reading as "plain geometry".
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12),
      new THREE.MeshLambertMaterial({ map: T.feather }));
    body.scale.set(1, 0.92, 1.25); body.position.y = 0.95; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), cream);
    head.position.set(0, 1.62, -0.62); g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), lam(0xe67e22));
    beak.rotation.x = -Math.PI / 2; beak.position.set(0, 1.58, -0.98); g.add(beak);
    // bigger face features (rebuild 2): the front camera puts the face
    // ~7.5 m from the lens — eyes/wattle/snood must read at 768x480.
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lam(0xc0392b));
    wattle.position.set(0, 1.40, -0.92); g.add(wattle);
    const snood = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lam(0xc0392b));
    snood.scale.set(0.6, 1.6, 0.6); snood.position.set(0, 1.52, -0.96); g.add(snood);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), lam(0x111111));
    eyeL.position.set(-0.15, 1.72, -0.88); g.add(eyeL);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.15; g.add(eyeR);
    // tail fan
    const tail = new THREE.Group();
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, 0.06), i % 2 === 0 ? lam(0xc0392b) : lam(0xe67e22));
      f.position.set(i * 0.3, 0.55, 0.1);
      f.rotation.z = -i * 0.28; f.rotation.x = -0.5;
      tail.add(f);
    }
    tail.position.set(0, 1.05, 0.72); g.add(tail);
    // wings (flap / glide)
    const wingGeo = new THREE.BoxGeometry(0.12, 0.62, 0.95);
    const wingL = new THREE.Mesh(wingGeo, dark); wingL.position.set(-0.62, 1.1, -0.05); g.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, dark); wingR.position.set(0.62, 1.1, -0.05); g.add(wingR);
    // legs
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), lam(0xe67e22));
    legL.position.set(-0.2, 0.25, 0); g.add(legL);
    const legR = legL.clone(); legR.position.x = 0.2; g.add(legR);
    // BIG turkey (graphics research §f #1): the cover subject must span
    // ≥1/3 of the frame width. Non-uniform scale — wide, not too tall —
    // so it reads as a turkey at 768×480 without crowding out the world
    // ahead (fan span ~2.9 m, height ~2.8 m).
    g.scale.set(1.9, 1.3, 1.6);
    g.userData = { wingL, wingR, legL, legR, tail };
    return g;
  }
  function makeFarmer() {
    const g = new THREE.Group();
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.6), new THREE.MeshLambertMaterial({ map: T.plaid }));
    shirt.position.y = 1.55; g.add(shirt);
    const over = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.62), lam(0x2e5a88));
    over.position.y = 0.75; g.add(over);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), lam(0xe8b98a));
    head.position.y = 2.42; g.add(head);
    // bigger hat + mustache (rebuild 2): the farmer must read as a comic
    // character at 13–18 m from the front camera, not a plain block.
    const hatTop = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.48, 10), lam(0xe8c33a));
    hatTop.position.y = 2.80; g.add(hatTop);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 12), lam(0xd8b32a));
    brim.position.y = 2.6; g.add(brim);
    const moustache = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.08), lam(0x5d3413));
    moustache.position.set(0, 2.30, -0.34); g.add(moustache);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 6), lam(0xb03a2e));
    armL.position.set(-0.68, 1.7, -0.15); armL.rotation.z = 0.7; g.add(armL);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 6), lam(0xb03a2e));
    armR.position.set(0.68, 1.85, -0.3); armR.rotation.z = -0.9; armR.rotation.x = -0.5; g.add(armR);
    const knife = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.04), new THREE.MeshLambertMaterial({ color: 0xdfe6ea, emissive: 0x666666 }));
    knife.position.set(0.95, 2.15, -0.55); knife.rotation.z = -0.5; g.add(knife);
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 6), lam(0x2e4053));
    legL.position.set(-0.28, 0.35, 0); g.add(legL);
    const legR = legL.clone(); legR.position.x = 0.28; g.add(legR);
    // vision cone — translucent red sector on the ground ahead of him
    const coneGeo = new THREE.ConeGeometry(2.6, 7, 20, 1, true);
    const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xe74c3c, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false }));
    cone.rotation.x = -Math.PI / 2; cone.rotation.z = Math.PI;
    cone.position.set(0, 0.08, -3.6);
    cone.scale.set(1, 1, 0.5);
    g.add(cone);
    g.userData = { cone, armR, knife };
    return g;
  }
  function makeDog() {
    const g = new THREE.Group();
    const brown = lam(0x7d4a21);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 1.25), brown);
    body.position.y = 0.55; g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.5), brown);
    head.position.set(0, 0.82, -0.75); g.add(head);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 6), lam(0x5d3413));
    earL.position.set(-0.2, 1.1, -0.7); g.add(earL);
    const earR = earL.clone(); earR.position.x = 0.2; g.add(earR);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.55, 6), lam(0x5d3413));
    tail.position.set(0, 0.85, 0.72); tail.rotation.x = -0.9; g.add(tail);
    for (const [x, z] of [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), lam(0x5d3413));
      leg.position.set(x, 0.25, z); g.add(leg);
    }
    return g;
  }

  world.turkey = makeTurkey();
  world.farmer = makeFarmer();
  world.dog = makeDog();
  world.group.add(world.turkey, world.farmer, world.dog);
  return world;
}

export function zoneAt(dist) {
  return clamp(Math.floor(dist / ZONE_LEN), 0, 4);
}
