import * as THREE from 'three';

/**
 * Simple original ruined-district map (AoT-inspired wall + blocks, not a named location).
 * Returns { root, colliders, bounds } for gameplay.
 */
export function createDistrictMap() {
  const root = new THREE.Group();
  root.name = 'DistrictMap';
  const colliders = [];
  const occluders = [];

  const stone = mat(0x5a5652, 0.88, 0.04);
  const stoneLite = mat(0x6e6862, 0.84, 0.03);
  const plaster = mat(0x7a6e60, 0.86, 0.02);
  const roof = mat(0x524038, 0.82, 0.04);
  const dirt = mat(0x3a342e, 0.94, 0.02);
  const brick = mat(0x6a4c44, 0.86, 0.03);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(42, 72), dirt);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  const cobble = new THREE.Mesh(new THREE.CircleGeometry(9.5, 48), stone);
  cobble.rotation.x = -Math.PI / 2;
  cobble.position.y = 0.02;
  cobble.receiveShadow = true;
  root.add(cobble);

  addWallArc(root, stone, stoneLite, brick, colliders, occluders);

  const buildings = [
    { x: -12.5, z: -8.4, w: 3.2, d: 2.6, h: 4.2, rot: 0.12, broken: true },
    { x: -14.2, z: 3.6, w: 2.4, d: 2.8, h: 5.6, rot: -0.08 },
    { x: 13.2, z: -7.4, w: 3.6, d: 2.2, h: 3.4, rot: 0.2, broken: true },
    { x: 14.6, z: 5.2, w: 2.8, d: 3.0, h: 6.1, rot: -0.15 },
    { x: 8.8, z: 13.2, w: 4.0, d: 2.4, h: 3.8, rot: 0.05, broken: true },
    { x: -8.2, z: 13.8, w: 2.6, d: 3.2, h: 4.8, rot: 0.18 },
  ];
  buildings.forEach((b) => addBuilding(root, plaster, roof, brick, b, colliders, occluders));

  addRubble(root, stone, { x: -6.2, z: 5.4, s: 0.9 }, colliders, occluders);
  addRubble(root, brick, { x: 6.8, z: 4.2, s: 0.7 }, colliders, occluders);
  addRubble(root, stoneLite, { x: -7.2, z: -5.4, s: 1.1 }, colliders, occluders);
  addRubble(root, stone, { x: 7.6, z: -4.8, s: 0.8 }, colliders, occluders);
  addRubble(root, plaster, { x: 4.4, z: 7.2, s: 0.55 }, colliders, occluders);

  const fallen = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.7, 1.4), stone);
  fallen.position.set(-5.4, 0.38, -7.2);
  fallen.rotation.set(0.12, 0.4, 0.08);
  fallen.castShadow = true;
  fallen.receiveShadow = true;
  root.add(fallen);
  markOccluder(fallen, occluders);
  colliders.push(rotatedAabb(-5.4, -7.2, 4.8, 1.4, 0.4));

  addLamp(root, stoneLite, { x: -6.2, z: 1.2 }, colliders, occluders);
  addLamp(root, stoneLite, { x: 6.4, z: -1.6 }, colliders, occluders);

  return {
    root,
    colliders,
    occluders,
    bounds: { radius: 20 },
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

function markOccluder(mesh, occluders) {
  mesh.userData.blocksCamera = true;
  occluders.push(mesh);
}

function addWallArc(root, stone, stoneLite, brick, colliders, occluders) {
  const wall = new THREE.Group();
  wall.position.set(0, 0, -18);

  const curtain = new THREE.Mesh(new THREE.BoxGeometry(48, 9.5, 2.4), stone);
  curtain.position.y = 4.75;
  curtain.castShadow = true;
  curtain.receiveShadow = true;
  wall.add(curtain);
  markOccluder(curtain, occluders);
  // Split curtain around the gate opening so the passageway stays walkable
  colliders.push({ minX: -24, maxX: -2.55, minZ: -19.4, maxZ: -16.6 });
  colliders.push({ minX: 2.55, maxX: 24, minZ: -19.4, maxZ: -16.6 });

  for (let i = -8; i <= 8; i++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 2.6), stoneLite);
    merlon.position.set(i * 2.6, 10.1, 0);
    merlon.castShadow = true;
    wall.add(merlon);
    markOccluder(merlon, occluders);
  }

  const gate = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 2.6), brick);
  gate.position.set(0, 3.1, 0.15);
  wall.add(gate);
  markOccluder(gate, occluders);
  // Gate frame sides + lintel (opening stays clear)
  colliders.push(aabbFromCenter(-2.15, -17.85, 1.05, 2.9));
  colliders.push(aabbFromCenter(2.15, -17.85, 1.05, 2.9));
  const hole = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 4.6, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: 1 }),
  );
  hole.position.set(0, 2.4, 0.2);
  wall.add(hole);

  [-1, 1].forEach((s) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 13, 4.2), stoneLite);
    tower.position.set(s * 16, 6.5, 0.4);
    tower.castShadow = true;
    tower.receiveShadow = true;
    wall.add(tower);
    markOccluder(tower, occluders);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.7, 4.8), brick);
    cap.position.set(s * 16, 13.2, 0.4);
    cap.castShadow = true;
    wall.add(cap);
    markOccluder(cap, occluders);
    colliders.push(aabbFromCenter(s * 16, -17.6, 4.8, 4.8));
  });

  root.add(wall);
}

function addBuilding(root, plaster, roof, brick, { x, z, w, d, h, rot = 0, broken = false }, colliders, occluders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;

  const bodyH = broken ? h * 0.55 : h;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), plaster);
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  markOccluder(body, occluders);

  if (!broken) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.35, d + 0.15), roof);
    top.position.y = h + 0.1;
    top.castShadow = true;
    g.add(top);
    markOccluder(top, occluders);
  } else {
    const jagged = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, h * 0.4, d * 0.7), brick);
    jagged.position.set(w * 0.15, bodyH + h * 0.15, 0);
    jagged.rotation.z = -0.25;
    jagged.castShadow = true;
    g.add(jagged);
    markOccluder(jagged, occluders);
  }

  const cols = Math.max(1, Math.floor(w));
  const rows = Math.max(1, Math.floor(bodyH / 1.4));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.5, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.8 }),
      );
      win.position.set(-w / 2 + 0.5 + c * (w / (cols + 0.2)), 0.9 + r * 1.25, d / 2 + 0.02);
      g.add(win);
    }
  }

  root.add(g);
  colliders.push(rotatedAabb(x, z, w, d, rot));
}

function addRubble(root, mat, { x, z, s }, colliders, occluders) {
  const pile = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat);
  pile.position.set(x, s * 0.35, z);
  pile.rotation.set(0.3, 0.8, 0.2);
  pile.scale.set(1.2, 0.55, 1);
  pile.castShadow = true;
  pile.receiveShadow = true;
  root.add(pile);
  markOccluder(pile, occluders);
  colliders.push(aabbFromCenter(x, z, s * 2.0, s * 1.8));
}

function addLamp(root, mat, { x, z }, colliders, occluders) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), mat);
  pole.position.set(x, 1.6, z);
  pole.castShadow = true;
  root.add(pole);
  markOccluder(pole, occluders);
  colliders.push(aabbFromCenter(x, z, 0.45, 0.45));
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
  markOccluder(lamp, occluders);
  const light = new THREE.PointLight(0xff9966, 4, 10, 2);
  light.position.set(x, 3.2, z);
  root.add(light);
}
