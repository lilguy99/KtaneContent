import * as THREE from 'three';

/**
 * Wide ruined district. Playable disc is DISTRICT_RADIUS (master was 26).
 * A limestone curtain wall seals the north edge of the disc. The gate in
 * that wall is wide enough for the scout and too narrow for the titan.
 */
export const DISTRICT_RADIUS = 96;
const WALL_Z = -62;
const WALL_HALF = 78;
const GATE_OPEN = 2.6;
const GATE_HALF = GATE_OPEN * 0.5;

const PLAYER_SPAWN = { x: 0, z: 22 };

function facingTowardPlayer(x, z) {
  return Math.atan2(PLAYER_SPAWN.x - x, PLAYER_SPAWN.z - z);
}

/**
 * One titan on the central avenue, the rest on open crossings.
 * Each stand was checked clear of building colliders (radius 3.1).
 */
export const TITAN_SPAWNS = [
  { name: 'Central avenue', x: 0, z: -12, facing: 0 },
  { name: 'West crossroad', x: -36, z: 10, facing: facingTowardPlayer(-36, 10) },
  { name: 'East crossroad', x: 36, z: 10, facing: facingTowardPlayer(36, 10) },
  { name: 'Northwest wall', x: -36, z: -42, facing: facingTowardPlayer(-36, -42) },
  { name: 'Southeast quarter', x: 36, z: 58, facing: facingTowardPlayer(36, 58) },
];

export const SPAWNS = {
  player: PLAYER_SPAWN,
  titan: TITAN_SPAWNS[0],
  titans: TITAN_SPAWNS,
};

/** Centerlines the titan can fall back to when a block pins it. */
export const STREETS = {
  vertical: [
    { x: 0, z0: WALL_Z + 4, z1: 78, lane: 4.6 },
    { x: -36, z0: WALL_Z + 6, z1: 74, lane: 3 },
    { x: 36, z0: WALL_Z + 6, z1: 74, lane: 3 },
  ],
  horizontal: [
    { z: -42, x0: -70, x1: 70, lane: 2.8 },
    { z: -16, x0: -70, x1: 70, lane: 2.8 },
    { z: 10, x0: -70, x1: 70, lane: 3.2 },
    { z: 36, x0: -70, x1: 70, lane: 2.8 },
    { z: 58, x0: -66, x1: 66, lane: 2.6 },
  ],
};

const STREET_VISUAL = {
  vertical: [
    { x: 0, z: 8, w: 16.4, d: 148 },
    { x: -36, z: 8, w: 10, d: 140 },
    { x: 36, z: 8, w: 10, d: 140 },
  ],
  horizontal: [
    { x: 0, z: -42, w: 150, d: 10 },
    { x: 0, z: -16, w: 150, d: 10 },
    { x: 0, z: 10, w: 156, d: 13 },
    { x: 0, z: 36, w: 148, d: 10 },
    { x: 0, z: 58, w: 140, d: 9 },
  ],
};

export function createDistrictMap() {
  const root = new THREE.Group();
  root.name = 'DistrictMap';
  const colliders = [];
  const occluders = [];
  const rng = mulberry32(0x5f17c0de);

  const stone = mat(0x8d8680, 0.86, 0.04);
  const stoneLite = mat(0xa09890, 0.82, 0.03);
  const stoneDark = mat(0x5c574f, 0.9, 0.03);
  const plaster = mat(0x7d6f62, 0.88, 0.02);
  const plasterDark = mat(0x5e534c, 0.9, 0.02);
  const plasterWarm = mat(0x8a6a52, 0.88, 0.02);
  const plasterGreen = mat(0x5e6558, 0.9, 0.02);
  const roof = mat(0x5a4034, 0.84, 0.04);
  const roofAlt = mat(0x3d4a48, 0.8, 0.05);
  const roofTile = mat(0x7a4638, 0.82, 0.04);
  const dirt = mat(0x3a342c, 0.94, 0.02);
  const brick = mat(0x6e4a40, 0.86, 0.03);
  const cobbleMat = mat(0x8a847c, 0.9, 0.04);
  const wood = mat(0x6b5340, 0.86, 0.04);
  const woodDark = mat(0x4a382c, 0.88, 0.03);
  const iron = mat(0x3a3e44, 0.45, 0.35);
  const plasterMats = [plaster, plasterDark, plasterWarm, plasterGreen];
  const roofMats = [roof, roofAlt, roofTile];

  const ground = new THREE.Mesh(new THREE.CircleGeometry(118, 96), dirt);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  const plaza = new THREE.Mesh(new THREE.CircleGeometry(14, 48), stoneDark);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.025, 4);
  plaza.receiveShadow = true;
  root.add(plaza);

  for (const s of STREET_VISUAL.vertical) addStreet(root, cobbleMat, s);
  for (const s of STREET_VISUAL.horizontal) addStreet(root, cobbleMat, s);

  addCurtainWall(root, stone, stoneLite, brick, iron, colliders, occluders);

  let buildings = 0;
  let props = 0;

  // Blocks between the avenues. Each lot gets one building so the streets read as a district.
  const xBands = [[-66, -44], [-29, -11], [11, 29], [44, 66]];
  const zBands = [[-54, -48], [-35, -23], [-7, 2], [19, 29], [43, 51], [65, 72]];
  for (const [x0, x1] of xBands) {
    for (const [z0, z1] of zBands) {
      const spanX = x1 - x0;
      const spanZ = z1 - z0;
      const cols = Math.max(1, Math.floor(spanX / 5.1));
      const rows = Math.max(1, Math.floor(spanZ / 4.6));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const x = x0 + ((c + 0.5) * spanX) / cols + (rng() - 0.5) * 0.6;
          const z = z0 + ((r + 0.5) * spanZ) / rows + (rng() - 0.5) * 0.5;
          if (x * x + z * z > (DISTRICT_RADIUS - 8) ** 2) continue;
          if (rng() < 0.07) {
            if (tryRubble(root, rng() < 0.5 ? brick : stoneDark, x, z, 0.75 + rng() * 0.45, colliders, occluders)) props++;
            continue;
          }
          const kindRoll = rng();
          const bodyMat = plasterMats[Math.floor(rng() * plasterMats.length)];
          const roofMat = roofMats[Math.floor(rng() * roofMats.length)];
          const maxW = Math.min(5.4, spanX / cols - 0.8);
          const maxD = Math.min(4.6, spanZ / rows - 0.7);
          const spec = {
            x,
            z,
            w: Math.max(2.8, maxW * (0.72 + rng() * 0.28)),
            d: Math.max(2.5, maxD * (0.7 + rng() * 0.3)),
            h: 3.2 + rng() * 6.4,
            rot: (rng() - 0.5) * 0.12,
            broken: kindRoll < 0.24,
            chimney: kindRoll > 0.72,
            awning: kindRoll > 0.4 && kindRoll < 0.55,
            wing: kindRoll > 0.9 && spanX / cols > 6,
            warehouse: kindRoll > 0.55 && kindRoll < 0.68 && spanX / cols > 5.5,
          };
          if (spec.warehouse) spec.h = 3.1 + rng() * 1.6;
          if (addBuilding(root, roofMat, bodyMat, plasterDark, brick, spec, colliders, occluders)) buildings++;
        }
      }
    }
  }

  props += dressStreets(root, rng, {
    stoneLite,
    brick,
    wood,
    woodDark,
    iron,
    stoneDark,
    colliders,
    occluders,
  });

  return {
    root,
    colliders,
    occluders,
    bounds: { radius: DISTRICT_RADIUS },
    spawns: SPAWNS,
    streets: STREETS,
    gate: { x: 0, z: WALL_Z, halfWidth: GATE_HALF },
    counts: { buildings, props, colliders: colliders.length },
  };
}

function mulberry32(a) {
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mat(color, roughness, metalness) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function aabbFromCenter(x, z, w, d) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  return { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
}

function rotatedAabb(x, z, w, d, rot = 0) {
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  return aabbFromCenter(x, z, w * c + d * s, w * s + d * c);
}

function overlap(a, b) {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxZ < b.minZ || a.minZ > b.maxZ);
}

function overlapsAny(box, colliders) {
  for (let i = 0; i < colliders.length; i++) {
    if (overlap(box, colliders[i])) return true;
  }
  return false;
}

function inVisualStreet(x, z, pad = 0) {
  for (const s of STREET_VISUAL.vertical) {
    if (Math.abs(x - s.x) < s.w * 0.5 + pad && Math.abs(z - s.z) < s.d * 0.5 + pad) return true;
  }
  for (const s of STREET_VISUAL.horizontal) {
    if (Math.abs(x - s.x) < s.w * 0.5 + pad && Math.abs(z - s.z) < s.d * 0.5 + pad) return true;
  }
  return false;
}

function inTitanLane(x, z) {
  for (const s of STREETS.vertical) {
    if (Math.abs(x - s.x) < s.lane && z > s.z0 && z < s.z1) return true;
  }
  for (const s of STREETS.horizontal) {
    if (Math.abs(z - s.z) < s.lane && x > s.x0 && x < s.x1) return true;
  }
  return false;
}

function inSpawn(x, z) {
  if (Math.hypot(x - SPAWNS.player.x, z - SPAWNS.player.z) < 6) return true;
  if (Math.hypot(x - SPAWNS.titan.x, z - SPAWNS.titan.z) < 8) return true;
  if (x * x + (z - 4) * (z - 4) < 12 * 12) return true;
  return false;
}

function footprintBlocked(x, z, w, d, rot, colliders, { pad = 0.6, buildings = false } = {}) {
  const box = rotatedAabb(x, z, w + pad, d + pad, rot);
  if (overlapsAny(box, colliders)) return true;
  const pts = [
    [x, z],
    [box.minX, box.minZ],
    [box.maxX, box.minZ],
    [box.minX, box.maxZ],
    [box.maxX, box.maxZ],
  ];
  for (const [px, pz] of pts) {
    if (px * px + pz * pz > (DISTRICT_RADIUS - 5) ** 2) return true;
    if (pz < WALL_Z + 4.2) return true;
    if (inSpawn(px, pz)) return true;
    if (buildings && inVisualStreet(px, pz, 0.4)) return true;
    if (!buildings && inTitanLane(px, pz)) return true;
  }
  return false;
}

function markOccluder(mesh, occluders) {
  mesh.userData.blocksCamera = true;
  occluders.push(mesh);
}

function addStreet(root, material, { x, z, w, d }) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.04, z);
  mesh.receiveShadow = true;
  root.add(mesh);
}

function addCurtainWall(root, stone, stoneLite, brick, iron, colliders, occluders) {
  const wall = new THREE.Group();
  wall.position.set(0, 0, WALL_Z);

  const span = WALL_HALF - GATE_HALF;
  const mid = GATE_HALF + span * 0.5;
  [-1, 1].forEach((s) => {
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(span, 11.5, 3.1), stone);
    curtain.position.set(s * mid, 5.75, 0);
    curtain.castShadow = true;
    curtain.receiveShadow = true;
    wall.add(curtain);
    markOccluder(curtain, occluders);
  });
  colliders.push({ minX: -WALL_HALF, maxX: -GATE_HALF, minZ: WALL_Z - 1.55, maxZ: WALL_Z + 1.55 });
  colliders.push({ minX: GATE_HALF, maxX: WALL_HALF, minZ: WALL_Z - 1.55, maxZ: WALL_Z + 1.55 });

  const jambW = 1.7;
  [-1, 1].forEach((s) => {
    const cx = s * (GATE_HALF + jambW * 0.5);
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, 9.2, 4.2), stoneLite);
    jamb.position.set(cx, 4.6, 0.35);
    jamb.castShadow = true;
    jamb.receiveShadow = true;
    wall.add(jamb);
    markOccluder(jamb, occluders);
    colliders.push(aabbFromCenter(cx, WALL_Z + 0.35, jambW, 4.2));

    const torch = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffb070,
        emissive: 0xff6a22,
        emissiveIntensity: 1.2,
        roughness: 0.4,
      }),
    );
    torch.position.set(s * (GATE_HALF + 0.15), 6.2, 2.3);
    wall.add(torch);
    const light = new THREE.PointLight(0xff8844, 8, 16, 2);
    light.position.copy(torch.position);
    wall.add(light);
  });

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(GATE_OPEN + 3.4, 1.7, 3.6), brick);
  lintel.position.set(0, 9.6, 0.2);
  lintel.castShadow = true;
  wall.add(lintel);
  markOccluder(lintel, occluders);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(GATE_OPEN - 0.05, 4.4, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x070605, roughness: 1 }),
  );
  mouth.position.set(0, 2.2, 0.2);
  wall.add(mouth);

  for (let i = -3; i <= 3; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), iron);
    tooth.position.set(i * 0.32, 7.9, 0.4);
    tooth.castShadow = true;
    wall.add(tooth);
  }

  for (let i = -28; i <= 28; i++) {
    const x = i * 2.6;
    if (Math.abs(x) < GATE_HALF + 1.6) continue;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 3.2), stoneLite);
    merlon.position.set(x, 12.35, 0);
    merlon.castShadow = true;
    wall.add(merlon);
    markOccluder(merlon, occluders);
  }

  [-1, 1].forEach((s) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5.4, 16.5, 5.4), stoneLite);
    tower.position.set(s * 8.5, 8.25, 0.6);
    tower.castShadow = true;
    tower.receiveShadow = true;
    wall.add(tower);
    markOccluder(tower, occluders);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.8, 6.2), brick);
    cap.position.set(s * 8.5, 16.8, 0.6);
    cap.castShadow = true;
    wall.add(cap);
    markOccluder(cap, occluders);
    colliders.push(aabbFromCenter(s * 8.5, WALL_Z + 0.6, 6.2, 6.2));
  });

  [-1, 1].forEach((s) => {
    const endTower = new THREE.Mesh(new THREE.BoxGeometry(6, 14, 6), stone);
    endTower.position.set(s * 70, 7, 0.4);
    endTower.castShadow = true;
    endTower.receiveShadow = true;
    wall.add(endTower);
    markOccluder(endTower, occluders);
    colliders.push(aabbFromCenter(s * 70, WALL_Z + 0.4, 6.4, 6.4));
  });

  for (let x = -60; x <= 60; x += 12) {
    if (Math.abs(x) < GATE_HALF + 6) continue;
    const butt = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 2.6), stone);
    butt.position.set(x, 2.6, 2.5);
    butt.castShadow = true;
    butt.receiveShadow = true;
    wall.add(butt);
    markOccluder(butt, occluders);
    colliders.push(aabbFromCenter(x, WALL_Z + 2.5, 1.5, 2.6));
  }

  const step = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.2), stoneLite);
  step.position.set(0, 0.06, 3.2);
  step.receiveShadow = true;
  wall.add(step);

  root.add(wall);
}

function addBuilding(root, roof, plaster, plasterDark, brick, spec, colliders, occluders) {
  const { x, z, w, d, h, rot = 0, broken = false, awning = false, chimney = false, wing = false } = spec;
  if (footprintBlocked(x, z, w, d, rot, colliders, { pad: 0.8, buildings: true })) return false;
  if (wing && footprintBlocked(x + Math.cos(rot) * w * 0.4, z - Math.sin(rot) * w * 0.4, w * 0.6, d * 0.7, rot, colliders, { pad: 0.4, buildings: true })) {
    spec.wing = false;
  }

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;

  const bodyH = broken ? h * 0.52 : h;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), plaster);
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  markOccluder(body, occluders);

  if (!broken) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.34, d + 0.3), roof);
    top.position.y = h + 0.14;
    top.castShadow = true;
    g.add(top);
    markOccluder(top, occluders);
    if (h > 6) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.35, 0.7, d + 0.2), roof);
      ridge.position.y = h + 0.55;
      ridge.castShadow = true;
      g.add(ridge);
    }
  } else {
    const jagged = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h * 0.36, d * 0.66), brick);
    jagged.position.set(w * 0.12, bodyH + h * 0.12, 0);
    jagged.rotation.z = -0.2;
    jagged.castShadow = true;
    g.add(jagged);
    markOccluder(jagged, occluders);
  }

  if (chimney && !broken) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.45, 0.48), brick);
    stack.position.set(w * 0.22, h + 0.95, -d * 0.18);
    stack.castShadow = true;
    g.add(stack);
  }

  if (awning && !broken) {
    const shade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.08, 1.2), roof);
    shade.position.set(0, Math.min(bodyH - 0.3, 2.8), d * 0.5 + 0.5);
    shade.castShadow = true;
    g.add(shade);
    markOccluder(shade, occluders);
  }

  const cols = Math.max(1, Math.floor(w));
  const rows = Math.max(1, Math.floor(bodyH / 1.5));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = (r + c) % 5 === 0;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.46, 0.06),
        new THREE.MeshStandardMaterial({
          color: lit ? 0xc4864a : 0x16120e,
          emissive: lit ? 0x5a3010 : 0x000000,
          emissiveIntensity: lit ? 0.4 : 0,
          roughness: 0.8,
        }),
      );
      win.position.set(-w / 2 + 0.55 + c * ((w - 0.6) / cols), 1.05 + r * 1.35, d / 2 + 0.02);
      g.add(win);
    }
  }

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.3, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.85 }),
  );
  door.position.set(0, 0.66, d / 2 + 0.04);
  g.add(door);

  if (spec.wing) {
    const ww = w * 0.55;
    const wd = d * 0.65;
    const wh = h * 0.5;
    const wingMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), plasterDark);
    wingMesh.position.set(w * 0.35, wh / 2, d * 0.15);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    g.add(wingMesh);
    markOccluder(wingMesh, occluders);
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const wx = x + w * 0.35 * c + d * 0.15 * s;
    const wz = z - w * 0.35 * s + d * 0.15 * c;
    colliders.push(rotatedAabb(wx, wz, ww, wd, rot));
  }

  root.add(g);
  colliders.push(rotatedAabb(x, z, w, d, rot));
  return true;
}

function tryRubble(root, material, x, z, s, colliders, occluders) {
  if (footprintBlocked(x, z, s * 2.2, s * 2, 0, colliders)) return false;
  addRubble(root, material, { x, z, s }, colliders, occluders);
  return true;
}

function dressStreets(root, rng, kit) {
  let props = 0;
  const { stoneLite, brick, wood, woodDark, iron, stoneDark, colliders, occluders } = kit;
  let lampLights = 0;

  const tryProp = (x, z, w, d, rot, build) => {
    if (footprintBlocked(x, z, w, d, rot, colliders)) return false;
    build();
    props++;
    return true;
  };

  for (const s of STREETS.vertical) {
    const edge = s.x === 0 ? 6.6 : 4.3;
    for (let z = s.z0 + 6; z < s.z1 - 4; z += 7.5) {
      const side = rng() < 0.5 ? -1 : 1;
      const x = s.x + side * (edge + rng() * 0.4);
      const roll = rng();
      if (roll < 0.22 && lampLights < 18) {
        if (tryProp(x, z, 0.5, 0.5, 0, () => addLamp(root, stoneLite, { x, z }, colliders, occluders, true))) lampLights++;
      } else if (roll < 0.4) {
        tryProp(x, z, 1.3, 1.3, rng(), () => addCrates(root, rng() < 0.5 ? wood : woodDark, { x, z, rot: rng() }, colliders, occluders));
      } else if (roll < 0.55) {
        tryProp(x, z, 2.4, 1.5, rng() * 0.6, () => addCart(root, wood, iron, { x, z, rot: rng() }, colliders, occluders));
      } else if (roll < 0.72) {
        tryProp(x, z, 3.2, 0.6, side * 0.15, () => addLowWall(root, rng() < 0.5 ? stoneLite : brick, { x, z, w: 3.1, d: 0.48, h: 1.05, rot: side * 0.12 }, colliders, occluders));
      } else if (roll < 0.86) {
        tryProp(x, z, s.x === 0 ? 1.6 : 1.8, 1.6, 0.4, () => addRubble(root, rng() < 0.5 ? brick : stoneDark, { x, z, s: 0.65 + rng() * 0.45 }, colliders, occluders));
      } else {
        tryProp(x, z, 2.8, 0.7, rng(), () => addBeam(root, woodDark, { x, z, rot: rng() * 1.2 }, colliders, occluders));
      }
    }
  }

  for (const s of STREETS.horizontal) {
    for (let x = s.x0 + 8; x < s.x1 - 8; x += 11) {
      if (Math.abs(x) < 9 && Math.abs(s.z - 10) < 2) continue;
      const side = rng() < 0.5 ? -1 : 1;
      const z = s.z + side * (s.lane + 1.8 + rng() * 0.5);
      const roll = rng();
      if (roll < 0.25) {
        tryProp(x, z, 0.9, 0.9, 0, () => addBarrels(root, wood, iron, { x, z }, colliders, occluders));
      } else if (roll < 0.5) {
        tryProp(x, z, 1.2, 1.2, 0.3, () => addCrates(root, wood, { x, z, rot: rng() }, colliders, occluders));
      } else if (roll < 0.7) {
        tryProp(x, z, 2.6, 0.55, 0.2, () => addLowWall(root, stoneDark, { x, z, w: 2.5, d: 0.42, h: 0.95, rot: rng() * 0.4 }, colliders, occluders));
      } else if (roll < 0.85 && lampLights < 18) {
        if (tryProp(x, z, 0.5, 0.5, 0, () => addLamp(root, stoneLite, { x, z }, colliders, occluders, true))) lampLights++;
      } else {
        tryProp(x, z, 1.8, 1.6, 0.5, () => addRubble(root, brick, { x, z, s: 0.55 + rng() * 0.4 }, colliders, occluders));
      }
    }
  }

  // Extra debris lots off the roads, still clear of lanes.
  for (let i = 0; i < 40; i++) {
    const x = (rng() - 0.5) * 140;
    const z = -48 + rng() * 120;
    const roll = rng();
    if (roll < 0.35) tryProp(x, z, 1.8, 1.6, rng(), () => addRubble(root, stoneDark, { x, z, s: 0.6 + rng() * 0.5 }, colliders, occluders));
    else if (roll < 0.6) tryProp(x, z, 1.2, 1.2, rng(), () => addCrates(root, woodDark, { x, z, rot: rng() }, colliders, occluders));
    else if (roll < 0.8) tryProp(x, z, 1.1, 1.1, 0, () => addBarrels(root, wood, iron, { x, z }, colliders, occluders));
    else tryProp(x, z, 3.4, 0.7, rng(), () => addBeam(root, wood, { x, z, rot: rng() * 2 }, colliders, occluders));
  }

  return props;
}

function addRubble(root, material, { x, z, s }, colliders, occluders) {
  const pile = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), material);
  pile.position.set(x, s * 0.35, z);
  pile.rotation.set(0.3, 0.8, 0.2);
  pile.scale.set(1.2, 0.55, 1);
  pile.castShadow = true;
  pile.receiveShadow = true;
  root.add(pile);
  markOccluder(pile, occluders);
  const chunk = new THREE.Mesh(new THREE.BoxGeometry(s * 1.1, s * 0.45, s * 0.7), material);
  chunk.position.set(x + s * 0.65, s * 0.2, z + s * 0.3);
  chunk.rotation.y = 0.6;
  chunk.castShadow = true;
  root.add(chunk);
  markOccluder(chunk, occluders);
  colliders.push(aabbFromCenter(x, z, s * 2.2, s * 2));
}

function addLowWall(root, material, { x, z, w, d, h, rot }, colliders, occluders) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, h / 2, z);
  mesh.rotation.y = rot;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  markOccluder(mesh, occluders);
  colliders.push(rotatedAabb(x, z, w, d, rot));
}

function addCart(root, wood, iron, { x, z, rot }, colliders, occluders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 1.15), wood);
  bed.position.y = 0.72;
  bed.castShadow = true;
  bed.receiveShadow = true;
  g.add(bed);
  markOccluder(bed, occluders);
  [-1, 1].forEach((s) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 10), iron);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 0.7, 0.38, 0.55);
    wheel.castShadow = true;
    g.add(wheel);
  });
  root.add(g);
  colliders.push(rotatedAabb(x, z, 2.4, 1.5, rot));
}

function addCrates(root, wood, { x, z, rot = 0.2 }, colliders, occluders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), wood);
  a.position.set(0, 0.45, 0);
  a.castShadow = true;
  a.receiveShadow = true;
  g.add(a);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), wood);
  b.position.set(0.2, 1.2, 0.08);
  b.rotation.y = 0.35;
  b.castShadow = true;
  g.add(b);
  root.add(g);
  markOccluder(a, occluders);
  markOccluder(b, occluders);
  colliders.push(rotatedAabb(x, z, 1.25, 1.25, rot));
}

function addBarrels(root, wood, iron, { x, z }, colliders, occluders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  [-0.28, 0.28].forEach((ox, i) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.85, 10), i ? wood : iron);
    barrel.position.set(ox, 0.42, i ? 0.12 : -0.05);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    g.add(barrel);
    markOccluder(barrel, occluders);
  });
  root.add(g);
  colliders.push(aabbFromCenter(x, z, 1.15, 0.9));
}

function addBeam(root, material, { x, z, rot }, colliders, occluders) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.38, 0.55), material);
  mesh.position.set(x, 0.28, z);
  mesh.rotation.set(0.08, rot, 0.12);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  markOccluder(mesh, occluders);
  colliders.push(rotatedAabb(x, z, 3.2, 0.7, rot));
}

function addLamp(root, material, { x, z }, colliders, occluders, withLight) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.4, 8), material);
  pole.position.set(x, 1.7, z);
  pole.castShadow = true;
  root.add(pole);
  markOccluder(pole, occluders);
  colliders.push(aabbFromCenter(x, z, 0.46, 0.46));
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffc8a0,
      emissive: 0xcc6633,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
  );
  lamp.position.set(x, 3.45, z);
  root.add(lamp);
  if (withLight) {
    const light = new THREE.PointLight(0xff9966, 6, 18, 2);
    light.position.set(x, 3.4, z);
    root.add(light);
  }
}
