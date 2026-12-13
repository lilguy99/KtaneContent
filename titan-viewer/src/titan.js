import * as THREE from 'three';

/**
 * Original "Rift Titan" — AoT-inspired fleshy humanoid.
 * Thick skin covering most of the body; bone only subtle under flesh.
 */
export function createRiftTitan() {
  const m = makeMaterials();
  const root = new THREE.Group();
  root.name = 'RiftTitan';

  const torso = buildTorso(m);
  torso.position.y = 3.25;
  root.add(torso);

  const head = buildHead(m);
  head.position.set(0, 6.4, 0.35);
  head.scale.setScalar(1.12);
  head.rotation.x = -0.06;
  root.add(head);

  const leftArm = buildArm(m, -1);
  leftArm.position.set(-1.65, 5.35, 0.3);
  leftArm.rotation.set(0.28, 0, 0.2);
  root.add(leftArm);

  const rightArm = buildArm(m, 1);
  rightArm.position.set(1.65, 5.35, 0.3);
  rightArm.rotation.set(0.35, 0, -0.26);
  root.add(rightArm);

  const leftLeg = buildLeg(m, -1);
  leftLeg.position.set(-0.48, 1.45, 0.1);
  leftLeg.rotation.set(0.05, 0.08, 0.04);
  root.add(leftLeg);

  const rightLeg = buildLeg(m, 1);
  rightLeg.position.set(0.5, 1.45, 0.0);
  rightLeg.rotation.set(0.02, -0.06, -0.06);
  root.add(rightLeg);

  root.rotation.x = 0.04;

  return {
    root,
    breathParts: {
      chest: torso.userData.chest,
      belly: torso.userData.belly,
      head,
      leftArm,
      rightArm,
    },
  };
}

function makeMaterials() {
  return {
    skin: std(0xc9927e, 0.82),
    skinSoft: std(0xd4a090, 0.88),
    skinPale: std(0xdfb4a2, 0.78),
    muscleHint: std(0xb87060, 0.72), // soft under-skin warmth, not raw meat
    crease: std(0xa06858, 0.85),
    deep: std(0x7a4038, 0.7),
    sinew: std(0xb87068, 0.55),
    boneHint: std(0xcfc0ae, 0.62, 0.03), // rare peek only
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

/* ═══════════════ HEAD — fleshy ═══════════════ */

function buildHead(m) {
  const g = new THREE.Group();

  // Thick skull flesh
  add(g, new THREE.SphereGeometry(0.62, 40, 32), m.skin, {
    pos: [0, 0.35, -0.05],
    scale: [0.98, 1.18, 1.05],
  });

  // Soft face volume
  add(g, new THREE.SphereGeometry(0.5, 28, 22), m.skinSoft, {
    pos: [0, 0.15, 0.28],
    scale: [0.95, 1.0, 0.75],
  });

  // Fleshy brow mound (not bone slab)
  add(g, new THREE.SphereGeometry(0.4, 20, 14), m.skin, {
    pos: [0, 0.48, 0.42],
    scale: [1.2, 0.5, 0.75],
  });
  add(g, new THREE.CapsuleGeometry(0.08, 0.68, 4, 10), m.skinPale, {
    pos: [0, 0.46, 0.58],
    rot: [0.12, 0, Math.PI / 2],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.CapsuleGeometry(0.045, 0.28, 4, 8), m.crease, {
      pos: [s * 0.24, 0.42, 0.66],
      rot: [0.18, 0, s * -0.48],
    });
  });

  buildEyes(g, m);
  buildNose(g, m);
  buildMouth(g, m);

  // Chubby cheeks
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.24, 14, 12), m.skinSoft, {
      pos: [s * 0.44, 0.0, 0.35],
      scale: [0.7, 1.15, 0.95],
    });
  });

  // Thick temples / jaw hinge flesh
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.2, 12, 10), m.skin, {
      pos: [s * 0.55, 0.05, 0.02],
      scale: [0.6, 1.3, 0.9],
    });
  });

  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.15, 10, 10), m.skinPale, {
      pos: [s * 0.6, 0.18, -0.02],
      scale: [0.28, 1.15, 0.7],
    });
  });

  // Soft scalp tufts (flesh strands, not spikes)
  [-0.55, -0.2, 0.2, 0.55].forEach((a, i) => {
    add(g, new THREE.CapsuleGeometry(0.035, 0.28 + (i % 2) * 0.1, 4, 6), m.skin, {
      pos: [Math.sin(a) * 0.28, 0.9, -0.15 + Math.cos(a) * 0.12],
      rot: [0.75, 0, a * 0.25],
    });
  });

  // Thick neck — meaty column
  add(g, new THREE.CylinderGeometry(0.32, 0.48, 0.7, 18), m.skin, {
    pos: [0, -0.62, -0.02],
  });
  add(g, new THREE.SphereGeometry(0.38, 16, 12), m.skinSoft, {
    pos: [0, -0.55, 0.12],
    scale: [0.85, 0.9, 0.7],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.CapsuleGeometry(0.06, 0.4, 4, 6), m.crease, {
      pos: [s * 0.2, -0.58, 0.18],
      rot: [0.2, 0, s * 0.15],
    });
  });

  return g;
}

function buildEyes(g, m) {
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.15, 14, 12), m.deep, {
      pos: [s * 0.26, 0.28, 0.5],
      scale: [1.15, 0.7, 0.45],
      cast: false,
    });
    add(g, new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), m.skin, {
      pos: [s * 0.26, 0.33, 0.56],
      scale: [1.15, 0.5, 0.7],
      rot: [0.3, s * -0.06, 0],
    });
    add(g, new THREE.CapsuleGeometry(0.022, 0.18, 4, 6), m.skinPale, {
      pos: [s * 0.26, 0.18, 0.62],
      rot: [0.25, 0, Math.PI / 2],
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
      scale: [0.75, 1.0, 0.4],
      cast: false,
    });
    add(g, new THREE.SphereGeometry(0.012, 8, 8), m.highlight, {
      pos: [s * 0.22, 0.28, 0.71],
      cast: false,
    });
  });
}

function buildNose(g, m) {
  add(g, new THREE.CapsuleGeometry(0.05, 0.26, 4, 8), m.skinPale, {
    pos: [0, 0.12, 0.7],
    rot: [-0.4, 0, 0],
  });
  add(g, new THREE.SphereGeometry(0.09, 12, 10), m.skinSoft, {
    pos: [0, -0.02, 0.78],
    scale: [1.2, 0.65, 0.95],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.028, 8, 8), m.deep, {
      pos: [s * 0.04, -0.05, 0.84],
      scale: [1, 0.7, 0.8],
      cast: false,
    });
  });
}

function buildMouth(g, m) {
  add(g, new THREE.CapsuleGeometry(0.045, 0.52, 4, 8), m.lip, {
    pos: [0, -0.06, 0.72],
    rot: [0.15, 0, Math.PI / 2],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.06, 10, 8), m.lip, {
      pos: [s * 0.3, -0.1, 0.7],
      scale: [0.9, 1.1, 0.7],
    });
  });

  // Fleshy jaw / underbite — soft volume
  add(g, new THREE.SphereGeometry(0.48, 22, 16), m.skin, {
    pos: [0, -0.4, 0.3],
    scale: [0.95, 0.75, 0.95],
  });
  add(g, new THREE.SphereGeometry(0.35, 16, 12), m.skinSoft, {
    pos: [0, -0.28, 0.5],
    scale: [1.05, 0.5, 0.75],
  });
  add(g, new THREE.ConeGeometry(0.14, 0.24, 7), m.skin, {
    pos: [0, -0.68, 0.5],
    rot: [Math.PI + 0.15, 0, 0],
  });

  add(g, new THREE.BoxGeometry(0.48, 0.16, 0.24), m.deep, {
    pos: [0, -0.15, 0.62],
    cast: false,
  });
  add(g, new THREE.BoxGeometry(0.46, 0.05, 0.2), m.gum, {
    pos: [0, -0.07, 0.64],
    cast: false,
  });
  add(g, new THREE.BoxGeometry(0.46, 0.05, 0.18), m.gum, {
    pos: [0, -0.24, 0.64],
    cast: false,
  });

  const upperH = [0.08, 0.1, 0.09, 0.14, 0.1, 0.13, 0.09, 0.1, 0.08];
  upperH.forEach((h, i) => {
    add(g, new THREE.ConeGeometry(0.026, h, 5), m.tooth, {
      pos: [-0.28 + i * 0.07, -0.07 - h * 0.35, 0.75],
      rot: [Math.PI + 0.12, 0, (i - 4) * 0.03],
    });
  });
  const lowerH = [0.07, 0.1, 0.12, 0.09, 0.11, 0.12, 0.09, 0.08];
  lowerH.forEach((h, i) => {
    add(g, new THREE.ConeGeometry(0.024, h, 5), m.tooth, {
      pos: [-0.24 + i * 0.07, -0.2 + h * 0.18, 0.77],
      rot: [-0.08, 0, (i - 3.5) * -0.02],
    });
  });
}

/* ═══════════════ TORSO — thick flesh ═══════════════ */

function buildTorso(m) {
  const g = new THREE.Group();

  // Soft bulk ribcage under thick skin (no exposed arches)
  const chest = add(g, new THREE.SphereGeometry(1.15, 36, 28), m.skin, {
    pos: [0, 1.0, 0.0],
    scale: [1.1, 1.35, 0.88],
  });
  g.userData.chest = chest;

  // Soft back flesh
  add(g, new THREE.SphereGeometry(1.0, 28, 22), m.skinSoft, {
    pos: [0, 1.0, -0.25],
    scale: [1.05, 1.25, 0.7],
  });

  // Heavy pecs — soft skin mounds
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.55, 20, 16), m.skinPale, {
      pos: [s * 0.45, 1.35, 0.55],
      scale: [1.25, 1.0, 0.55],
    });
    add(g, new THREE.SphereGeometry(0.2, 12, 10), m.muscleHint, {
      pos: [s * 0.42, 1.2, 0.72],
      scale: [1.0, 0.7, 0.4],
      cast: false,
    });
  });
  // Soft cleavage crease only
  add(g, new THREE.BoxGeometry(0.06, 0.7, 0.12), m.crease, {
    pos: [0, 1.3, 0.7],
    cast: false,
  });

  // Subtle under-skin rib hint (barely visible grooves, not bone rings)
  for (let i = 0; i < 3; i++) {
    add(g, new THREE.TorusGeometry(0.85 - i * 0.06, 0.018, 6, 28, Math.PI * 0.9), m.crease, {
      pos: [0, 1.45 - i * 0.22, 0.35],
      rot: [Math.PI / 2 + 0.1, 0, 0],
      scale: [1.05, 0.55, 1],
      cast: false,
    });
  }

  // Soft belly — volume & life
  const belly = new THREE.Group();
  belly.position.set(0, -0.25, 0.15);

  add(belly, new THREE.SphereGeometry(0.78, 28, 22), m.skinSoft, {
    pos: [0, 0.08, 0.12],
    scale: [1.0, 1.05, 0.82],
  });
  // Soft ab suggestions as skin ridges, not raw meat cubes
  const pads = [
    [-0.22, 0.4, 0.55], [0.22, 0.4, 0.55],
    [-0.24, 0.05, 0.58], [0.24, 0.05, 0.58],
    [-0.2, -0.28, 0.52], [0.2, -0.28, 0.52],
  ];
  pads.forEach(([x, y, z]) => {
    add(belly, new THREE.SphereGeometry(0.2, 14, 12), m.skinPale, {
      pos: [x, y, z],
      scale: [1.15, 0.9, 0.45],
    });
  });
  add(belly, new THREE.BoxGeometry(0.04, 1.0, 0.06), m.crease, {
    pos: [0, 0.05, 0.65],
    cast: false,
  });

  // Soft love-handle / oblique volume
  [-1, 1].forEach((s) => {
    add(belly, new THREE.SphereGeometry(0.4, 16, 12), m.skin, {
      pos: [s * 0.7, 0.0, 0.05],
      scale: [0.65, 1.35, 0.8],
    });
  });

  g.add(belly);
  g.userData.belly = belly;

  // Soft collarbone hint under skin (fleshy ridge, not bone stick)
  add(g, new THREE.CapsuleGeometry(0.07, 0.9, 4, 8), m.skinPale, {
    pos: [-0.48, 1.95, 0.35],
    rot: [0.1, 0.15, 0.22],
  });
  add(g, new THREE.CapsuleGeometry(0.07, 0.9, 4, 8), m.skinPale, {
    pos: [0.48, 1.95, 0.35],
    rot: [0.1, -0.15, -0.22],
  });

  // Meaty traps / shoulders into neck
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.42, 16, 12), m.skin, {
      pos: [s * 0.55, 1.9, -0.05],
      scale: [1.2, 0.75, 1.0],
    });
  });

  // Soft lat bulk
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.48, 16, 12), m.skinSoft, {
      pos: [s * 0.95, 0.95, -0.1],
      scale: [0.55, 1.4, 0.75],
    });
  });

  // Thick waist
  add(g, new THREE.CylinderGeometry(0.75, 0.9, 0.65, 18), m.skin, {
    pos: [0, -1.05, 0.05],
  });

  // Soft pelvis / hip flesh (no bone discs)
  add(g, new THREE.SphereGeometry(0.85, 22, 16), m.skinSoft, {
    pos: [0, -1.45, 0.05],
    scale: [1.25, 0.65, 0.95],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.35, 14, 12), m.skin, {
      pos: [s * 0.7, -1.35, 0.15],
      scale: [0.9, 0.7, 0.85],
    });
  });

  // Soft spine furrow only (no bone knobs)
  for (let i = 0; i < 6; i++) {
    add(g, new THREE.SphereGeometry(0.06, 8, 8), m.crease, {
      pos: [0, 1.7 - i * 0.35, -0.7],
      cast: false,
    });
  }

  return g;
}

/* ═══════════════ ARMS — soft / thick ═══════════════ */

function buildArm(m, side) {
  const g = new THREE.Group();
  const s = side;

  add(g, new THREE.SphereGeometry(0.36, 16, 14), m.skinPale, {
    pos: [0, 0.02, 0.02],
    scale: [1.15, 1.0, 1.1],
  });

  add(g, new THREE.CapsuleGeometry(0.26, 1.55, 8, 14), m.skin, {
    pos: [0, -1.0, 0.08],
  });
  add(g, new THREE.SphereGeometry(0.24, 14, 12), m.skinSoft, {
    pos: [s * 0.02, -0.7, 0.22],
    scale: [0.95, 1.3, 0.9],
  });

  add(g, new THREE.SphereGeometry(0.16, 12, 10), m.skinPale, {
    pos: [0, -1.95, 0.12],
  });

  add(g, new THREE.CapsuleGeometry(0.2, 1.4, 6, 12), m.skin, {
    pos: [0, -2.8, 0.2],
    rot: [0.18, 0, 0],
  });
  // Soft forearm flesh, not sinew cords
  add(g, new THREE.SphereGeometry(0.18, 12, 10), m.skinSoft, {
    pos: [0, -2.5, 0.28],
    scale: [0.9, 1.2, 0.75],
  });

  const hand = buildHand(m, s);
  hand.position.set(0, -3.7, 0.4);
  hand.rotation.set(0.3, 0, s * 0.1);
  g.add(hand);

  return g;
}

function buildHand(m, side) {
  const g = new THREE.Group();
  const s = side;

  add(g, new THREE.BoxGeometry(0.32, 0.42, 0.16), m.skinSoft);
  add(g, new THREE.SphereGeometry(0.14, 10, 8), m.skin, {
    pos: [0, 0.05, 0.02],
    scale: [1.2, 0.8, 0.9],
  });

  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set(s * (-0.1 + i * 0.065), -0.28, 0.02);
    f.rotation.x = 0.45 + i * 0.05;
    add(f, new THREE.CapsuleGeometry(0.032, 0.2, 4, 6), m.skinPale, { pos: [0, -0.1, 0] });
    add(f, new THREE.CapsuleGeometry(0.028, 0.14, 4, 6), m.skin, {
      pos: [0, -0.28, 0.03],
      rot: [0.5, 0, 0],
    });
    g.add(f);
  }

  const thumb = new THREE.Group();
  thumb.position.set(s * -0.18, 0.0, 0.05);
  thumb.rotation.set(0.3, 0, s * 1.0);
  add(thumb, new THREE.CapsuleGeometry(0.035, 0.16, 4, 6), m.skinPale);
  add(thumb, new THREE.CapsuleGeometry(0.03, 0.1, 4, 6), m.skin, {
    pos: [0, -0.14, 0.02],
    rot: [0.35, 0, 0],
  });
  g.add(thumb);

  return g;
}

/* ═══════════════ LEGS — thick thighs ═══════════════ */

function buildLeg(m, side) {
  const g = new THREE.Group();
  const s = side;

  // Thick thigh meat
  add(g, new THREE.CapsuleGeometry(0.42, 1.4, 8, 16), m.skin, {
    pos: [s * 0.04, -0.85, 0.05],
  });
  add(g, new THREE.SphereGeometry(0.38, 16, 12), m.skinSoft, {
    pos: [s * 0.06, -0.4, 0.22],
    scale: [1.05, 1.35, 0.85],
  });
  add(g, new THREE.SphereGeometry(0.28, 12, 10), m.skinPale, {
    pos: [s * 0.08, -0.85, -0.15],
    scale: [0.9, 1.25, 0.75],
  });

  add(g, new THREE.SphereGeometry(0.22, 12, 10), m.skinPale, {
    pos: [s * 0.05, -1.7, 0.12],
  });

  // Soft calf / shin under skin
  add(g, new THREE.CapsuleGeometry(0.26, 1.35, 6, 14), m.skin, {
    pos: [s * 0.05, -2.55, 0.0],
  });
  add(g, new THREE.SphereGeometry(0.28, 14, 12), m.skinSoft, {
    pos: [s * 0.05, -2.25, -0.15],
    scale: [0.95, 1.35, 0.85],
  });

  add(g, new THREE.SphereGeometry(0.14, 10, 8), m.skinPale, {
    pos: [s * 0.05, -3.35, 0.02],
  });
  add(g, new THREE.BoxGeometry(0.36, 0.18, 0.75), m.skin, {
    pos: [s * 0.05, -3.5, 0.22],
  });
  for (let i = 0; i < 4; i++) {
    add(g, new THREE.CapsuleGeometry(0.03, 0.14, 4, 6), m.skinPale, {
      pos: [s * (-0.1 + i * 0.065), -3.52, 0.58],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  return g;
}
