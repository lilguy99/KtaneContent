import * as THREE from 'three';

/**
 * Original fleshy "Rift Titan" with an animatable joint hierarchy.
 */
export function createRiftTitan() {
  const m = makeMaterials();
  const root = new THREE.Group();
  root.name = 'RiftTitan';

  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.y = 10.2;
  root.add(hips);
  fillPelvis(hips, m);

  // ——— Torso ———
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.y = 2.55;
  hips.add(torso);
  const { chest, belly } = fillTorso(torso, m);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 3.55, 0.14);
  torso.add(neck);
  fillNeck(neck, m);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 1.05, 0.22);
  head.scale.setScalar(1.22);
  neck.add(head);
  const hair = fillHead(head, m);

  // ——— Arms ———
  const leftArm = buildArmChain(m, -1);
  leftArm.shoulder.position.set(-2.15, 3.35, 0.22);
  torso.add(leftArm.shoulder);

  const rightArm = buildArmChain(m, 1);
  rightArm.shoulder.position.set(2.15, 3.35, 0.22);
  torso.add(rightArm.shoulder);

  // ——— Legs ———
  const leftLeg = buildLegChain(m, -1);
  leftLeg.thigh.position.set(-0.92, -0.12, 0.1);
  hips.add(leftLeg.thigh);

  const rightLeg = buildLegChain(m, 1);
  rightLeg.thigh.position.set(0.92, -0.12, 0.04);
  hips.add(rightLeg.thigh);

  const joints = {
    root,
    hips,
    torso,
    neck,
    head,
    chest,
    belly,
    hair,
    L: {
      shoulder: leftArm.shoulder,
      upper: leftArm.upper,
      forearm: leftArm.forearm,
      hand: leftArm.hand,
      thigh: leftLeg.thigh,
      shin: leftLeg.shin,
      foot: leftLeg.foot,
    },
    R: {
      shoulder: rightArm.shoulder,
      upper: rightArm.upper,
      forearm: rightArm.forearm,
      hand: rightArm.hand,
      thigh: rightLeg.thigh,
      shin: rightLeg.shin,
      foot: rightLeg.foot,
    },
  };

  // Capture bind pose
  const bind = captureBind(joints);
  resetToBind(joints, bind);

  return { root, joints, bind, chest, belly };
}

function captureBind(joints) {
  const take = (obj) => ({
    px: obj.position.x,
    py: obj.position.y,
    pz: obj.position.z,
    rx: obj.rotation.x,
    ry: obj.rotation.y,
    rz: obj.rotation.z,
  });
  return {
    root: take(joints.root),
    hips: take(joints.hips),
    torso: take(joints.torso),
    neck: take(joints.neck),
    head: take(joints.head),
    hair: take(joints.hair.root),
    hairLeft: take(joints.hair.left),
    hairRight: take(joints.hair.right),
    hairTail: take(joints.hair.tail),
    L: {
      shoulder: take(joints.L.shoulder),
      upper: take(joints.L.upper),
      forearm: take(joints.L.forearm),
      hand: take(joints.L.hand),
      thigh: take(joints.L.thigh),
      shin: take(joints.L.shin),
      foot: take(joints.L.foot),
    },
    R: {
      shoulder: take(joints.R.shoulder),
      upper: take(joints.R.upper),
      forearm: take(joints.R.forearm),
      hand: take(joints.R.hand),
      thigh: take(joints.R.thigh),
      shin: take(joints.R.shin),
      foot: take(joints.R.foot),
    },
  };
}

export function resetToBind(joints, bind) {
  const apply = (obj, b) => {
    obj.position.set(b.px, b.py, b.pz);
    obj.rotation.set(b.rx, b.ry, b.rz);
  };
  // Root position and yaw are the gameplay transform (spawn, chase, facing).
  // Only the animated lean/roll components belong to the bind pose.
  joints.root.rotation.x = bind.root.rx;
  joints.root.rotation.z = bind.root.rz;
  apply(joints.hips, bind.hips);
  apply(joints.torso, bind.torso);
  apply(joints.neck, bind.neck);
  apply(joints.head, bind.head);
  if (joints.hair && bind.hair) {
    apply(joints.hair.root, bind.hair);
    apply(joints.hair.left, bind.hairLeft);
    apply(joints.hair.right, bind.hairRight);
    apply(joints.hair.tail, bind.hairTail);
  }
  for (const side of ['L', 'R']) {
    for (const key of Object.keys(bind[side])) {
      apply(joints[side][key], bind[side][key]);
    }
  }
  if (joints.chest) joints.chest.scale.set(1.2, 1.22, 0.82);
  if (joints.belly) joints.belly.scale.set(1, 1, 1);
}

function makeMaterials() {
  return {
    skin: std(0xc9927e, 0.82),
    skinSoft: std(0xd4a090, 0.88),
    skinPale: std(0xdfb4a2, 0.78),
    muscleHint: std(0xb87060, 0.72),
    crease: std(0xa06858, 0.85),
    deep: std(0x7a4038, 0.7),
    gum: std(0x8a2e3a, 0.55),
    tooth: std(0xf2ebe0, 0.32, 0.06),
    sclera: std(0xf7f2ea, 0.28),
    iris: new THREE.MeshStandardMaterial({
      color: 0x4a1c0c,
      roughness: 0.22,
      metalness: 0.1,
      emissive: 0x3a1008,
      emissiveIntensity: 0.5,
    }),
    pupil: std(0x040201, 0.18),
    lip: std(0x8a3840, 0.55),
    highlight: std(0xffffff, 0.12),
    hair: std(0x3a2418, 0.95),
    hairSoft: std(0x4a3224, 0.97),
    hairDark: std(0x241610, 0.98),
  };
}

function std(color, roughness = 0.7, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function add(parent, geo, material, { pos, rot, scale, cast = true, recv = true } = {}) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = recv;
  if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  parent.add(mesh);
  return mesh;
}

/* ─── Mesh fillers ─── */

function fillPelvis(hips, m) {
  add(hips, new THREE.SphereGeometry(1.15, 22, 16), m.skinSoft, {
    pos: [0, -0.15, 0.05],
    scale: [1.35, 0.7, 0.95],
  });
  [-1, 1].forEach((s) => {
    add(hips, new THREE.SphereGeometry(0.55, 14, 12), m.skin, {
      pos: [s * 0.85, -0.35, 0.1],
      scale: [1.05, 0.75, 0.9],
    });
  });
}

function fillTorso(torso, m) {
  const chest = add(torso, new THREE.SphereGeometry(1.7, 36, 28), m.skin, {
    pos: [0, 1.15, 0.05],
    scale: [1.2, 1.22, 0.82],
  });
  chest.name = 'chest';
  add(torso, new THREE.SphereGeometry(1.45, 28, 22), m.skinSoft, {
    pos: [0, 1.1, -0.35],
    scale: [1.15, 1.15, 0.7],
  });
  [-1, 1].forEach((s) => {
    add(torso, new THREE.SphereGeometry(0.78, 20, 16), m.skinPale, {
      pos: [s * 0.72, 1.55, 0.72],
      scale: [1.25, 0.95, 0.52],
    });
    add(torso, new THREE.SphereGeometry(0.22, 12, 10), m.muscleHint, {
      pos: [s * 0.65, 1.35, 0.95],
      scale: [1.0, 0.7, 0.4],
      cast: false,
    });
  });
  add(torso, new THREE.BoxGeometry(0.08, 1.0, 0.14), m.crease, {
    pos: [0, 1.45, 0.92],
    cast: false,
  });
  for (let i = 0; i < 3; i++) {
    add(torso, new THREE.TorusGeometry(1.15 - i * 0.08, 0.022, 6, 28, Math.PI * 0.9), m.crease, {
      pos: [0, 1.7 - i * 0.32, 0.42],
      rot: [Math.PI / 2 + 0.1, 0, 0],
      scale: [1.05, 0.55, 1],
      cast: false,
    });
  }

  const belly = new THREE.Group();
  belly.name = 'belly';
  belly.position.set(0, -0.35, 0.18);
  torso.add(belly);
  add(belly, new THREE.SphereGeometry(1.05, 28, 22), m.skinSoft, {
    pos: [0, 0.05, 0.12],
    scale: [1.05, 1.15, 0.85],
  });
  const pads = [
    [-0.32, 0.45, 0.72], [0.32, 0.45, 0.72],
    [-0.34, 0.02, 0.76], [0.34, 0.02, 0.76],
    [-0.28, -0.38, 0.68], [0.28, -0.38, 0.68],
  ];
  pads.forEach(([x, y, z]) => {
    add(belly, new THREE.SphereGeometry(0.26, 14, 12), m.skinPale, {
      pos: [x, y, z],
      scale: [1.15, 0.9, 0.45],
    });
  });
  [-1, 1].forEach((s) => {
    add(belly, new THREE.SphereGeometry(0.5, 16, 12), m.skin, {
      pos: [s * 0.92, 0.0, 0.05],
      scale: [0.62, 1.35, 0.8],
    });
  });

  add(torso, new THREE.CapsuleGeometry(0.09, 1.35, 4, 8), m.skinPale, {
    pos: [-0.78, 2.45, 0.42],
    rot: [0.1, 0.15, 0.22],
  });
  add(torso, new THREE.CapsuleGeometry(0.09, 1.35, 4, 8), m.skinPale, {
    pos: [0.78, 2.45, 0.42],
    rot: [0.1, -0.15, -0.22],
  });
  [-1, 1].forEach((s) => {
    add(torso, new THREE.SphereGeometry(0.62, 16, 12), m.skin, {
      pos: [s * 0.95, 2.55, -0.05],
      scale: [1.2, 0.75, 1.0],
    });
    add(torso, new THREE.SphereGeometry(0.7, 16, 12), m.skinSoft, {
      pos: [s * 1.35, 0.55, -0.15],
      scale: [0.55, 1.45, 0.75],
    });
  });
  add(torso, new THREE.CylinderGeometry(1.05, 1.25, 1.1, 18), m.skin, {
    pos: [0, -1.55, 0.06],
  });

  return { chest, belly };
}

function fillNeck(neck, m) {
  add(neck, new THREE.CylinderGeometry(0.42, 0.72, 1.35, 18), m.skin, {
    pos: [0, 0.25, 0.04],
  });
  add(neck, new THREE.SphereGeometry(0.7, 16, 12), m.skinSoft, {
    pos: [0, -0.15, 0.1],
    scale: [1.1, 0.7, 0.9],
  });
  add(neck, new THREE.SphereGeometry(0.48, 16, 12), m.skinPale, {
    pos: [0, 0.55, 0.12],
    scale: [0.9, 0.85, 0.75],
  });
}

function fillHead(g, m) {
  add(g, new THREE.SphereGeometry(0.62, 40, 32), m.skin, {
    pos: [0, 0.35, -0.05],
    scale: [0.98, 1.18, 1.05],
  });
  add(g, new THREE.SphereGeometry(0.5, 28, 22), m.skinSoft, {
    pos: [0, 0.15, 0.28],
    scale: [0.95, 1.0, 0.75],
  });

  // Soft brow mounds — rounded frown, no ridges
  add(g, new THREE.SphereGeometry(0.38, 20, 14), m.skin, {
    pos: [0, 0.48, 0.36],
    scale: [1.22, 0.5, 0.72],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.16, 12, 10), m.crease, {
      pos: [s * 0.18, 0.38, 0.6],
      scale: [1.2, 0.5, 0.58],
    });
  });

  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.155, 14, 12), m.deep, {
      pos: [s * 0.25, 0.27, 0.48],
      scale: [1.15, 0.82, 0.55],
      cast: false,
    });
    add(g, new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), m.skin, {
      pos: [s * 0.26, 0.32, 0.55],
      scale: [1.15, 0.48, 0.7],
      rot: [0.22, s * -0.05, 0],
    });
    add(g, new THREE.SphereGeometry(0.09, 16, 14), m.sclera, {
      pos: [s * 0.26, 0.26, 0.58],
      scale: [1.05, 0.88, 0.78],
    });
    add(g, new THREE.SphereGeometry(0.048, 14, 12), m.iris, {
      pos: [s * 0.24, 0.25, 0.66],
      scale: [0.95, 1.05, 0.55],
    });
    add(g, new THREE.SphereGeometry(0.022, 10, 8), m.pupil, {
      pos: [s * 0.24, 0.25, 0.7],
      scale: [0.75, 1, 0.4],
      cast: false,
    });
    add(g, new THREE.SphereGeometry(0.012, 8, 8), m.highlight, {
      pos: [s * 0.22, 0.28, 0.71],
      cast: false,
    });
  });

  add(g, new THREE.CapsuleGeometry(0.055, 0.22, 6, 8), m.skinPale, {
    pos: [0, 0.1, 0.68],
    rot: [-0.35, 0, 0],
  });
  add(g, new THREE.SphereGeometry(0.1, 12, 10), m.skinSoft, {
    pos: [0, -0.02, 0.76],
    scale: [1.15, 0.7, 0.95],
  });

  add(g, new THREE.CapsuleGeometry(0.05, 0.42, 6, 8), m.lip, {
    pos: [0, -0.08, 0.7],
    rot: [0.12, 0, Math.PI / 2],
  });
  add(g, new THREE.SphereGeometry(0.46, 22, 16), m.skin, {
    pos: [0, -0.38, 0.28],
    scale: [0.95, 0.72, 0.95],
  });
  add(g, new THREE.SphereGeometry(0.32, 16, 12), m.skinSoft, {
    pos: [0, -0.28, 0.48],
    scale: [1.05, 0.52, 0.75],
  });
  add(g, new THREE.SphereGeometry(0.16, 12, 10), m.skin, {
    pos: [0, -0.62, 0.48],
    scale: [1.05, 0.7, 0.9],
  });
  add(g, new THREE.SphereGeometry(0.22, 12, 10), m.deep, {
    pos: [0, -0.14, 0.62],
    scale: [1.35, 0.45, 0.7],
    cast: false,
  });
  add(g, new THREE.SphereGeometry(0.18, 10, 8), m.gum, {
    pos: [0, -0.1, 0.64],
    scale: [1.4, 0.28, 0.55],
    cast: false,
  });
  // Rounded teeth — short, no spikes
  for (let i = 0; i < 7; i++) {
    add(g, new THREE.CapsuleGeometry(0.022, 0.055, 4, 6), m.tooth, {
      pos: [-0.21 + i * 0.07, -0.12, 0.74],
      rot: [0.35, 0, 0],
    });
  }
  for (let i = 0; i < 6; i++) {
    add(g, new THREE.CapsuleGeometry(0.02, 0.048, 4, 6), m.tooth, {
      pos: [-0.18 + i * 0.072, -0.2, 0.74],
      rot: [-0.2, 0, 0],
    });
  }

  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.22, 14, 12), m.skinSoft, {
      pos: [s * 0.4, 0.02, 0.3],
      scale: [0.62, 1.0, 0.85],
    });
    add(g, new THREE.SphereGeometry(0.15, 10, 10), m.skinPale, {
      pos: [s * 0.6, 0.18, -0.02],
      scale: [0.28, 1.15, 0.7],
    });
  });

  return fillHair(g, m);
}

function fillHair(head, m) {
  const root = new THREE.Group();
  root.name = 'hair';
  // Sit on the skull: head sphere is centered near (0, 0.35, -0.05)
  root.position.set(0, 0.5, -0.08);
  head.add(root);

  const mats = [m.hair, m.hairSoft, m.hairDark];
  const clump = (parent, geo, mat, pos, rot, scale) =>
    add(parent, geo, mat, { pos, rot, scale });

  // Volume wrapping the crown, sides, and nape — face stays open
  clump(
    root,
    new THREE.SphereGeometry(0.68, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.82),
    m.hair,
    [0, 0.04, -0.1],
    null,
    [1.16, 0.92, 1.12],
  );
  clump(root, new THREE.SphereGeometry(0.4, 14, 12), m.hairDark, [0, -0.18, -0.42], null, [1.2, 0.95, 0.85]);
  clump(root, new THREE.SphereGeometry(0.3, 12, 10), m.hairSoft, [-0.42, 0.04, 0.06], null, [1.05, 1.05, 1.15]);
  clump(root, new THREE.SphereGeometry(0.3, 12, 10), m.hairSoft, [0.42, 0.04, 0.06], null, [1.05, 1.05, 1.15]);
  // Cover the front of the skull (the bald forehead in earlier shots)
  clump(root, new THREE.SphereGeometry(0.42, 14, 12), m.hair, [0, 0.22, 0.18], null, [1.35, 0.55, 0.95]);
  clump(root, new THREE.SphereGeometry(0.3, 12, 10), m.hairDark, [-0.22, 0.2, 0.22], null, [1.15, 0.5, 0.85]);
  clump(root, new THREE.SphereGeometry(0.3, 12, 10), m.hairSoft, [0.22, 0.18, 0.22], null, [1.15, 0.5, 0.85]);
  clump(root, new THREE.SphereGeometry(0.24, 12, 10), m.hairDark, [0.04, 0.32, -0.22], null, [1.2, 0.5, 0.9]);

  // Hairline fringe above the brows (eyes stay visible)
  clump(root, new THREE.SphereGeometry(0.28, 12, 10), m.hair, [-0.26, 0.08, 0.46], null, [1.15, 0.4, 0.6]);
  clump(root, new THREE.SphereGeometry(0.3, 12, 10), m.hairDark, [0, 0.12, 0.5], null, [1.5, 0.38, 0.62]);
  clump(root, new THREE.SphereGeometry(0.28, 12, 10), m.hair, [0.26, 0.08, 0.46], null, [1.15, 0.4, 0.6]);
  clump(root, new THREE.SphereGeometry(0.2, 10, 8), m.hairSoft, [-0.1, 0.28, 0.28], null, [1.1, 0.4, 0.7]);
  clump(root, new THREE.SphereGeometry(0.18, 10, 8), m.hair, [0.14, 0.26, 0.26], null, [1.05, 0.4, 0.7]);

  // Crown wisps
  [
    [[-0.12, 0.4, 0.02], [0.45, 0.2, 0.3], 0.09, 0.22],
    [[0.14, 0.38, -0.08], [0.5, -0.18, -0.2], 0.08, 0.2],
    [[0.0, 0.42, -0.18], [0.55, 0.05, 0.06], 0.075, 0.18],
    [[-0.22, 0.34, 0.12], [0.6, 0.25, 0.4], 0.08, 0.16],
    [[0.2, 0.32, 0.08], [0.55, -0.2, -0.3], 0.075, 0.15],
  ].forEach(([pos, rot, r, h], i) => {
    clump(root, new THREE.CapsuleGeometry(r, h, 5, 8), mats[i % 3], pos, rot);
  });

  // Short bangs over the forehead, stopping above the eyes
  [
    [[-0.22, -0.02, 0.52], [1.05, 0.14, 0.16], 0.09, 0.26],
    [[-0.06, 0.0, 0.54], [1.12, 0.04, 0.05], 0.085, 0.22],
    [[0.1, -0.02, 0.54], [1.08, -0.06, -0.04], 0.08, 0.22],
    [[0.24, -0.04, 0.5], [1.0, -0.14, -0.16], 0.085, 0.24],
  ].forEach(([pos, rot, r, h], i) => {
    clump(root, new THREE.CapsuleGeometry(r, h, 5, 8), mats[i % 3], pos, rot);
  });

  const left = new THREE.Group();
  left.name = 'hairLeft';
  left.position.set(-0.52, -0.02, -0.02);
  root.add(left);
  clump(left, new THREE.SphereGeometry(0.24, 12, 10), m.hairSoft, [0.04, 0.12, -0.04], null, [1.1, 1.05, 1.15]);
  [
    [[-0.06, -0.42, -0.1], [0.38, 0.12, 0.4], 0.12, 0.72],
    [[0.02, -0.52, 0.0], [0.62, 0.06, 0.2], 0.1, 0.58],
    [[-0.12, -0.26, -0.16], [0.5, 0.22, 0.55], 0.09, 0.44],
    [[-0.02, -0.62, -0.14], [0.48, 0.08, 0.28], 0.08, 0.4],
  ].forEach(([pos, rot, r, h], i) => {
    clump(left, new THREE.CapsuleGeometry(r, h, 5, 8), mats[i % 3], pos, rot);
  });

  const right = new THREE.Group();
  right.name = 'hairRight';
  right.position.set(0.52, -0.02, -0.02);
  root.add(right);
  clump(right, new THREE.SphereGeometry(0.24, 12, 10), m.hairSoft, [-0.04, 0.12, -0.04], null, [1.1, 1.05, 1.15]);
  [
    [[0.06, -0.42, -0.1], [0.38, -0.12, -0.4], 0.12, 0.72],
    [[-0.02, -0.52, 0.0], [0.62, -0.06, -0.2], 0.1, 0.58],
    [[0.12, -0.26, -0.16], [0.5, -0.22, -0.55], 0.09, 0.44],
    [[0.02, -0.62, -0.14], [0.48, -0.08, -0.28], 0.08, 0.4],
  ].forEach(([pos, rot, r, h], i) => {
    clump(right, new THREE.CapsuleGeometry(r, h, 5, 8), mats[i % 3], pos, rot);
  });

  const tail = new THREE.Group();
  tail.name = 'hairTail';
  tail.position.set(0, -0.12, -0.52);
  root.add(tail);
  clump(tail, new THREE.SphereGeometry(0.24, 12, 10), m.hairDark, [0, 0.2, 0.04], null, [1.25, 0.85, 1.05]);
  clump(tail, new THREE.SphereGeometry(0.16, 10, 8), m.hair, [0.1, 0.1, -0.04], null, [0.95, 0.75, 0.9]);
  clump(tail, new THREE.SphereGeometry(0.15, 10, 8), m.hairSoft, [-0.1, 0.12, -0.06], null, [0.9, 0.7, 0.85]);
  [
    [[0, -0.42, -0.12], [0.3, 0, 0], 0.13, 0.78],
    [[0.1, -0.48, -0.04], [0.42, 0.16, 0.12], 0.11, 0.66],
    [[-0.09, -0.46, -0.16], [0.48, -0.12, -0.1], 0.1, 0.62],
    [[0.03, -0.68, -0.08], [0.22, 0.05, 0.04], 0.085, 0.46],
    [[-0.06, -0.62, -0.18], [0.34, -0.08, -0.08], 0.08, 0.42],
  ].forEach(([pos, rot, r, h], i) => {
    clump(tail, new THREE.CapsuleGeometry(r, h, 5, 8), mats[i % 3], pos, rot);
  });

  return { root, left, right, tail };
}

function buildArmChain(m, side) {
  const s = side;
  const shoulder = new THREE.Group();
  shoulder.name = s < 0 ? 'L_shoulder' : 'R_shoulder';
  add(shoulder, new THREE.SphereGeometry(0.55, 16, 14), m.skinPale, {
    scale: [1.2, 1.05, 1.15],
  });

  const upper = new THREE.Group();
  upper.name = s < 0 ? 'L_upper' : 'R_upper';
  // Socket sits in the deltoid. Arm length stays down the local -Y axis.
  upper.position.set(s * 0.1, -0.12, 0.02);
  shoulder.add(upper);
  add(upper, new THREE.CapsuleGeometry(0.4, 2.35, 8, 14), m.skin, {
    pos: [0, -1.3, 0.08],
  });
  add(upper, new THREE.SphereGeometry(0.38, 14, 12), m.skinSoft, {
    pos: [s * 0.04, -0.85, 0.32],
    scale: [0.95, 1.35, 0.9],
  });

  const forearm = new THREE.Group();
  forearm.name = s < 0 ? 'L_forearm' : 'R_forearm';
  forearm.position.set(0, -2.7, 0.1);
  upper.add(forearm);
  add(forearm, new THREE.SphereGeometry(0.28, 12, 10), m.skinPale);
  add(forearm, new THREE.CapsuleGeometry(0.3, 2.05, 6, 12), m.skin, {
    pos: [0, -1.2, 0.1],
  });
  add(forearm, new THREE.SphereGeometry(0.28, 12, 10), m.skinSoft, {
    pos: [0, -0.85, 0.28],
    scale: [0.9, 1.25, 0.75],
  });

  const hand = new THREE.Group();
  hand.name = s < 0 ? 'L_hand' : 'R_hand';
  hand.position.set(0, -2.45, 0.18);
  forearm.add(hand);
  fillHand(hand, m, s);

  // Bind: slight forward hang and outward roll, elbow flexed (not hyperextended).
  // Hanging-arm axes, +Z forward, +X to the character's right:
  //   +rotation.x swings the arm toward -Z (backward)
  //   +rotation.z swings the arm toward +X (character right)
  //     left arm +Z rolls inward; -Z abducts out/up
  //     right arm +Z abducts out/up; -Z rolls inward
  shoulder.rotation.set(-0.06, 0, s * 0.22);
  upper.rotation.set(0, 0, 0);
  forearm.rotation.set(-0.22, 0, 0);

  return { shoulder, upper, forearm, hand };
}

function fillHand(g, m, s) {
  add(g, new THREE.BoxGeometry(0.48, 0.62, 0.24), m.skinSoft);
  add(g, new THREE.SphereGeometry(0.2, 10, 8), m.skin, {
    pos: [0, 0.08, 0.03],
    scale: [1.2, 0.8, 0.9],
  });
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set(s * (-0.16 + i * 0.1), -0.4, 0.03);
    f.rotation.x = 0.4 + i * 0.05;
    add(f, new THREE.CapsuleGeometry(0.05, 0.32, 4, 6), m.skinPale, { pos: [0, -0.16, 0] });
    add(f, new THREE.CapsuleGeometry(0.042, 0.22, 4, 6), m.skin, {
      pos: [0, -0.42, 0.04],
      rot: [0.45, 0, 0],
    });
    g.add(f);
  }
  const thumb = new THREE.Group();
  thumb.position.set(s * -0.26, 0.02, 0.08);
  thumb.rotation.set(0.3, 0, s * 1.0);
  add(thumb, new THREE.CapsuleGeometry(0.052, 0.24, 4, 6), m.skinPale);
  add(thumb, new THREE.CapsuleGeometry(0.045, 0.16, 4, 6), m.skin, {
    pos: [0, -0.2, 0.03],
    rot: [0.35, 0, 0],
  });
  g.add(thumb);
}

function buildLegChain(m, side) {
  const s = side;
  const THIGH = 5.05;
  const SHIN = 4.35;

  const thigh = new THREE.Group();
  thigh.name = s < 0 ? 'L_thigh' : 'R_thigh';
  // Thick thigh meat from hip down to knee
  add(thigh, new THREE.CapsuleGeometry(0.78, THIGH - 0.9, 10, 16), m.skin, {
    pos: [0, -THIGH * 0.48, 0.08],
  });
  add(thigh, new THREE.SphereGeometry(0.72, 16, 12), m.skinSoft, {
    pos: [s * 0.08, -THIGH * 0.28, 0.32],
    scale: [1.05, 1.4, 0.9],
  });
  add(thigh, new THREE.SphereGeometry(0.52, 14, 12), m.skinPale, {
    pos: [s * 0.12, -THIGH * 0.55, -0.18],
    scale: [0.9, 1.2, 0.8],
  });

  const shin = new THREE.Group();
  shin.name = s < 0 ? 'L_shin' : 'R_shin';
  shin.position.set(0, -THIGH, 0.08);
  thigh.add(shin);
  // Knee
  add(shin, new THREE.SphereGeometry(0.48, 14, 12), m.skinPale);
  add(shin, new THREE.SphereGeometry(0.22, 10, 8), m.crease, {
    pos: [0, 0.05, 0.38],
    scale: [1.1, 0.7, 0.55],
    cast: false,
  });
  // Shin + calf
  add(shin, new THREE.CapsuleGeometry(0.42, SHIN - 0.85, 8, 14), m.skin, {
    pos: [0, -SHIN * 0.48, 0.02],
  });
  add(shin, new THREE.SphereGeometry(0.52, 14, 12), m.skinSoft, {
    pos: [0, -SHIN * 0.32, -0.28],
    scale: [0.95, 1.45, 0.9],
  });

  const foot = new THREE.Group();
  foot.name = s < 0 ? 'L_foot' : 'R_foot';
  foot.position.set(0, -SHIN, 0.04);
  shin.add(foot);
  // Ankle
  add(foot, new THREE.SphereGeometry(0.32, 12, 10), m.skinPale);
  add(foot, new THREE.SphereGeometry(0.18, 8, 8), m.crease, {
    pos: [s * 0.22, -0.02, 0],
    scale: [0.7, 1, 0.8],
    cast: false,
  });
  // Planted sole — bottom sits on ground at rest
  add(foot, new THREE.BoxGeometry(0.95, 0.38, 1.95), m.skin, {
    pos: [0, -0.4, 0.52],
  });
  add(foot, new THREE.SphereGeometry(0.36, 10, 8), m.skinSoft, {
    pos: [0, -0.28, 1.18],
    scale: [1.2, 0.55, 0.95],
  });
  for (let i = 0; i < 4; i++) {
    add(foot, new THREE.CapsuleGeometry(0.07, 0.36, 4, 6), m.skinPale, {
      pos: [s * (-0.3 + i * 0.18), -0.42, 1.48],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  thigh.rotation.set(0.06, s * 0.04, s * 0.035);
  shin.rotation.set(0.08, 0, 0);
  foot.rotation.set(-0.12, 0, 0);

  return { thigh, shin, foot };
}
