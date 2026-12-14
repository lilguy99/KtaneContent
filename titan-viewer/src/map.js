import * as THREE from 'three';

/**
 * Ruined curtain-wall district. Modestly larger than the first plaza:
 * a north-south avenue, a cross street, varied blocks, and a real gate opening.
 * Returns { root, colliders, occluders, bounds }.
 */
const BOUNDS = 26;
const WALL_Z = -22;
const WALL_HALF = 28;
const GATE_HALF = 2.2;

export function createDistrictMap() {
  const root = new THREE.Group();
  root.name = 'DistrictMap';
  const colliders = [];
  const occluders = [];

  const stone = mat(0x5a5652, 0.88, 0.04);
  const stoneLite = mat(0x6e6862, 0.84, 0.03);
  const plaster = mat(0x7a6e60, 0.86, 0.02);
  const plasterDark = mat(0x64584e, 0.9, 0.02);
  const roof = mat(0x524038, 0.82, 0.04);
  const roofAlt = mat(0x3e4a46, 0.8, 0.05);
  const dirt = mat(0x3a342e, 0.94, 0.02);
  const brick = mat(0x6a4c44, 0.86, 0.03);
  const cobbleMat = mat(0x6a6560, 0.9, 0.03);
  const wood = mat(0x6b5340, 0.86, 0.04);
  const iron = mat(0x3a3e44, 0.45, 0.35);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(52, 80), dirt);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  const plaza = new THREE.Mesh(new THREE.CircleGeometry(11, 56), stone);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  root.add(plaza);

  addStreet(root, cobbleMat, { x: 0, z: 1, w: 5.6, d: 40 });
  addStreet(root, cobbleMat, { x: 0, z: 4, w: 42, d: 5.2 });
  // Side lanes so the blocks read as a district, not one plaza.
  addStreet(root, cobbleMat, { x: -14, z: 2, w: 4.2, d: 28 });
  addStreet(root, cobbleMat, { x: 15, z: 1, w: 4.2, d: 26 });

  addWallArc(root, stone, stoneLite, brick, iron, colliders, occluders);

  const buildings = [
    { x: -11.5, z: -12.2, w: 4.4, d: 3.2, h: 5.4, rot: 0.06, chimney: true },
    { x: -16.2, z: -4.2, w: 3.6, d: 4.2, h: 3.5, rot: -0.08, broken: true },
    { x: -15.4, z: 9.2, w: 3.4, d: 3.2, h: 7.1, rot: 0.05, chimney: true },
    { x: -10.6, z: 16.4, w: 4.2, d: 2.8, h: 4.3, rot: 0.12, broken: true, wing: { x: 1.6, z: 2.2, w: 2.4, d: 2.2, h: 3.2 } },
    { x: 12.6, z: -13.4, w: 4.0, d: 3.0, h: 4.6, rot: -0.1, broken: true },
    { x: 16.4, z: -3.2, w: 3.3, d: 3.8, h: 6.0, rot: 0.08, awning: true },
    { x: 14.2, z: 11.2, w: 4.6, d: 2.9, h: 3.7, rot: -0.05, broken: true },
    { x: 11.8, z: 17.6, w: 3.5, d: 3.3, h: 6.4, rot: 0.04, chimney: true, roofMat: roofAlt },
    { x: -6.4, z: 20.2, w: 3.8, d: 2.5, h: 3.1, rot: 0.18 },
    { x: 7.2, z: 20.6, w: 4.2, d: 2.6, h: 4.5, rot: -0.14, broken: true },
    { x: -8.2, z: -16.6, w: 3.4, d: 2.5, h: 4.0, rot: 0.1, awning: true },
    { x: 9.4, z: -16.4, w: 3.8, d: 2.4, h: 2.9, rot: -0.12, broken: true },
    { x: -20.2, z: 4.2, w: 2.6, d: 3.4, h: 5.2, rot: 0.02, chimney: true },
    { x: 20.4, z: 6.5, w: 2.8, d: 3.6, h: 3.3, rot: -0.06, broken: true },
  ];
  buildings.forEach((b) => addBuilding(root, b.roofMat || roof, plaster, plasterDark, brick, b, colliders, occluders));

  const rubble = [
    { x: -5.6, z: 8.6, s: 0.85 },
    { x: 5.4, z: -6.4, s: 0.75 },
    { x: -6.2, z: 12.4, s: 0.7 },
    { x: 6.8, z: 13.6, s: 0.9 },
    { x: 4.6, z: -14.6, s: 0.65 },
    { x: -13.5, z: 2.2, s: 0.8 },
    { x: 17.2, z: 2.4, s: 0.7 },
    { x: -17.6, z: -10.2, s: 1.0 },
    { x: 3.2, z: 16.8, s: 0.55 },
  ];
  rubble.forEach((r, i) => addRubble(root, i % 2 ? brick : stone, r, colliders, occluders));

  const fallen = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.2), stone);
  fallen.position.set(3.6, 0.34, -9.2);
  fallen.rotation.set(0.08, 0.25, 0.04);
  fallen.castShadow = true;
  fallen.receiveShadow = true;
  root.add(fallen);
  markOccluder(fallen, occluders);
  colliders.push(rotatedAabb(3.6, -9.2, 4.2, 1.2, 0.25));

  addLowWall(root, stoneLite, { x: 7.4, z: 7.4, w: 3.4, d: 0.45, h: 1.15, rot: 0.15 }, colliders, occluders);
  addLowWall(root, stoneLite, { x: -8.2, z: -7.2, w: 3.8, d: 0.42, h: 1.05, rot: -0.12 }, colliders, occluders);
  addLowWall(root, brick, { x: 5.8, z: -10.5, w: 2.8, d: 0.4, h: 0.95, rot: 0.4 }, colliders, occluders);

  addWell(root, stone, stoneLite, { x: -5.2, z: 14.2 }, colliders, occluders);
  addCart(root, wood, iron, { x: 9.6, z: 10.4, rot: -0.35 }, colliders, occluders);
  addCrates(root, wood, { x: -5.4, z: -2.2 }, colliders, occluders);
  addCrates(root, wood, { x: 8.8, z: -8.6 }, colliders, occluders);

  const lamps = [
    [-3.5, -8.2],
    [3.5, -8.2],
    [-3.6, 8.4],
    [3.6, 8.4],
    [-10.2, 3.6],
    [10.4, 3.6],
    [0.2, 17.4],
    [-3.2, -17.6],
    [14.8, -8.5],
    [-16.5, 14.2],
  ];
  lamps.forEach(([x, z]) => addLamp(root, stoneLite, { x, z }, colliders, occluders));

  return {
    root,
    colliders,
    occluders,
    bounds: { radius: BOUNDS },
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

/** Axis-aligned world footprint that covers a yaw-rotated box. */
function rotatedAabb(x, z, w, d, rot = 0) {
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  return aabbFromCenter(x, z, w * c + d * s, w * s + d * c);
}

function worldXZ(x, z, rot, lx, lz) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return { x: x + lx * c + lz * s, z: z - lx * s + lz * c };
}

function markOccluder(mesh, occluders) {
  mesh.userData.blocksCamera = true;
  occluders.push(mesh);
}

function addStreet(root, material, { x, z, w, d }) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.035, z);
  mesh.receiveShadow = true;
  root.add(mesh);
}

function addWallArc(root, stone, stoneLite, brick, iron, colliders, occluders) {
  const wall = new THREE.Group();
  wall.position.set(0, 0, WALL_Z);

  const span = WALL_HALF - GATE_HALF;
  const mid = GATE_HALF + span * 0.5;
  [-1, 1].forEach((s) => {
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(span, 9.6, 2.4), stone);
    curtain.position.set(s * mid, 4.8, 0);
    curtain.castShadow = true;
    curtain.receiveShadow = true;
    wall.add(curtain);
    markOccluder(curtain, occluders);
  });
  colliders.push({ minX: -WALL_HALF, maxX: -GATE_HALF, minZ: WALL_Z - 1.2, maxZ: WALL_Z + 1.2 });
  colliders.push({ minX: GATE_HALF, maxX: WALL_HALF, minZ: WALL_Z - 1.2, maxZ: WALL_Z + 1.2 });

  // Proud jambs. Inner faces stay on the opening so the gap matches the curtain cut.
  [-1, 1].forEach((s) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.55, 8.4, 3.3), stoneLite);
    jamb.position.set(s * (GATE_HALF + 0.55), 4.2, 0.45);
    jamb.castShadow = true;
    jamb.receiveShadow = true;
    wall.add(jamb);
    markOccluder(jamb, occluders);
    const torch = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffb070,
        emissive: 0xff6a22,
        emissiveIntensity: 1.1,
        roughness: 0.4,
      }),
    );
    torch.position.set(s * (GATE_HALF + 0.15), 5.4, 1.7);
    wall.add(torch);
    const light = new THREE.PointLight(0xff8844, 6, 12, 2);
    light.position.copy(torch.position);
    wall.add(light);
  });
  // Jambs thicken the frame without closing the walkway (inner edge ≈ ±GATE_HALF).
  colliders.push(aabbFromCenter(-(GATE_HALF + 0.55), WALL_Z + 0.45, 1.55, 3.3));
  colliders.push(aabbFromCenter(GATE_HALF + 0.55, WALL_Z + 0.45, 1.55, 3.3));

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(GATE_HALF * 2 + 2.4, 1.5, 2.8), brick);
  lintel.position.set(0, 8.85, 0.2);
  lintel.castShadow = true;
  wall.add(lintel);
  markOccluder(lintel, occluders);

  // Raised portcullis teeth hang from the lintel, clear of a jumping scout.
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), iron);
    tooth.position.set(i * 0.7, 7.65, 0.35);
    tooth.castShadow = true;
    wall.add(tooth);
  }

  for (let i = -9; i <= 9; i++) {
    const x = i * 2.7;
    if (Math.abs(x) < GATE_HALF + 1.2) continue;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 2.55), stoneLite);
    merlon.position.set(x, 10.15, 0);
    merlon.castShadow = true;
    wall.add(merlon);
    markOccluder(merlon, occluders);
  }

  [-1, 1].forEach((s) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.6, 13.2, 4.6), stoneLite);
    tower.position.set(s * 18, 6.6, 0.5);
    tower.castShadow = true;
    tower.receiveShadow = true;
    wall.add(tower);
    markOccluder(tower, occluders);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.7, 5.2), brick);
    cap.position.set(s * 18, 13.4, 0.5);
    cap.castShadow = true;
    wall.add(cap);
    markOccluder(cap, occluders);
    colliders.push(aabbFromCenter(s * 18, WALL_Z + 0.5, 5.2, 5.2));
  });

  // Buttresses into the district. Clear of the gate mouth.
  [-12, -7, 7, 12].forEach((x) => {
    const butt = new THREE.Mesh(new THREE.BoxGeometry(1.25, 4.6, 2.1), stone);
    butt.position.set(x, 2.3, 2.15);
    butt.castShadow = true;
    butt.receiveShadow = true;
    wall.add(butt);
    markOccluder(butt, occluders);
    colliders.push(aabbFromCenter(x, WALL_Z + 2.15, 1.25, 2.1));
  });

  // Shallow steps. Flat enough to stay non-solid so they don't snag movement.
  const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.6), stoneLite);
  step.position.set(0, 0.07, 2.5);
  step.receiveShadow = true;
  wall.add(step);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.1, 1.4), stone);
  step2.position.set(0, 0.05, 3.8);
  step2.receiveShadow = true;
  wall.add(step2);

  root.add(wall);
}

function addBuilding(root, roof, plaster, plasterDark, brick, spec, colliders, occluders) {
  const { x, z, w, d, h, rot = 0, broken = false, awning = false, chimney = false, wing = null } = spec;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;

  const bodyMat = (Math.abs(x) + Math.abs(z)) % 2 > 0.5 ? plaster : plasterDark;
  const bodyH = broken ? h * 0.55 : h;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), bodyMat);
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  markOccluder(body, occluders);

  if (!broken) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.32, d + 0.28), roof);
    top.position.y = h + 0.12;
    top.castShadow = true;
    g.add(top);
    markOccluder(top, occluders);
  } else {
    const jagged = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, h * 0.38, d * 0.7), brick);
    jagged.position.set(w * 0.12, bodyH + h * 0.14, 0);
    jagged.rotation.z = -0.22;
    jagged.castShadow = true;
    g.add(jagged);
    markOccluder(jagged, occluders);
  }

  if (chimney && !broken) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.3, 0.45), brick);
    stack.position.set(w * 0.22, h + 0.85, -d * 0.18);
    stack.castShadow = true;
    g.add(stack);
  }

  if (awning && !broken) {
    const shade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.08, 1.15), roof);
    shade.position.set(0, Math.min(h - 0.4, 2.7), d * 0.5 + 0.45);
    shade.castShadow = true;
    g.add(shade);
    markOccluder(shade, occluders);
  }

  const cols = Math.max(1, Math.floor(w));
  const rows = Math.max(1, Math.floor(bodyH / 1.45));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.48, 0.08),
        new THREE.MeshStandardMaterial({
          color: r === 0 && c === 0 ? 0xc4864a : 0x1a1410,
          emissive: r === 0 && c === 0 ? 0x5a3010 : 0x000000,
          emissiveIntensity: r === 0 && c === 0 ? 0.35 : 0,
          roughness: 0.8,
        }),
      );
      win.position.set(-w / 2 + 0.55 + c * (w / (cols + 0.15)), 1.05 + r * 1.3, d / 2 + 0.02);
      g.add(win);
    }
  }

  // Door on the street face, visual only.
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.25, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.85 }),
  );
  door.position.set(w * 0.12, 0.64, d / 2 + 0.03);
  g.add(door);

  if (wing) {
    const wingMesh = new THREE.Mesh(new THREE.BoxGeometry(wing.w, wing.h, wing.d), brick);
    wingMesh.position.set(wing.x, wing.h / 2, wing.z);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    g.add(wingMesh);
    markOccluder(wingMesh, occluders);
    const wp = worldXZ(x, z, rot, wing.x, wing.z);
    colliders.push(rotatedAabb(wp.x, wp.z, wing.w, wing.d, rot));
  }

  root.add(g);
  colliders.push(rotatedAabb(x, z, w, d, rot));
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
  chunk.position.set(x + s * 0.7, s * 0.22, z + s * 0.35);
  chunk.rotation.y = 0.6;
  chunk.castShadow = true;
  root.add(chunk);
  colliders.push(aabbFromCenter(x, z, s * 2.1, s * 1.9));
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

function addWell(root, stone, stoneLite, { x, z }, colliders, occluders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.9, 12), stone);
  ring.position.y = 0.45;
  ring.castShadow = true;
  ring.receiveShadow = true;
  g.add(ring);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.12, 6, 14), stoneLite);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.92;
  g.add(lip);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.82, 12),
    new THREE.MeshStandardMaterial({ color: 0x1a2830, roughness: 0.25, metalness: 0.15 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.7;
  g.add(water);
  root.add(g);
  markOccluder(ring, occluders);
  colliders.push(aabbFromCenter(x, z, 2.3, 2.3));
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
  [-1, 1].forEach((s) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 10), iron);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 0.7, 0.38, 0.55);
    wheel.castShadow = true;
    g.add(wheel);
  });
  root.add(g);
  markOccluder(bed, occluders);
  colliders.push(rotatedAabb(x, z, 2.4, 1.5, rot));
}

function addCrates(root, wood, { x, z }, colliders, occluders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), wood);
  a.position.set(0, 0.42, 0);
  a.castShadow = true;
  a.receiveShadow = true;
  g.add(a);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), wood);
  b.position.set(0.15, 1.15, 0.05);
  b.rotation.y = 0.3;
  b.castShadow = true;
  g.add(b);
  root.add(g);
  markOccluder(a, occluders);
  markOccluder(b, occluders);
  colliders.push(aabbFromCenter(x, z, 1.15, 1.15));
}

function addLamp(root, material, { x, z }, colliders, occluders) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), material);
  pole.position.set(x, 1.6, z);
  pole.castShadow = true;
  root.add(pole);
  markOccluder(pole, occluders);
  colliders.push(aabbFromCenter(x, z, 0.42, 0.42));
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffc8a0,
      emissive: 0xcc6633,
      emissiveIntensity: 0.8,
      roughness: 0.4,
    }),
  );
  lamp.position.set(x, 3.25, z);
  root.add(lamp);
  const light = new THREE.PointLight(0xff9966, 5.5, 14, 2);
  light.position.set(x, 3.2, z);
  root.add(light);
}
