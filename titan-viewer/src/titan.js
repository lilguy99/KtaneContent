import * as THREE from 'three';

/**
 * Original "Rift Titan" — AoT-inspired exposed-flesh humanoid (procedural).
 * Readable face + layered muscle silhouette; not a named-character likeness.
 */
export function createRiftTitan() {
  const m = makeMaterials();
  const root = new THREE.Group();
  root.name = 'RiftTitan';

  const torso = buildTorso(m);
  torso.position.y = 3.35;
  root.add(torso);

  const head = buildHead(m);
  head.position.set(0, 6.45, 0.35);
  head.rotation.x = -0.08;
  root.add(head);

  // Arms clearly out to the sides, dangling with slight forward lean
  const leftArm = buildArm(m, -1);
  leftArm.position.set(-1.55, 5.4, 0.35);
  leftArm.rotation.set(0.25, 0, 0.22);
  root.add(leftArm);

  const rightArm = buildArm(m, 1);
  rightArm.position.set(1.55, 5.4, 0.35);
  rightArm.rotation.set(0.32, 0, -0.28);
  root.add(rightArm);

  const leftLeg = buildLeg(m, -1);
  leftLeg.position.set(-0.4, 1.5, 0.08);
  leftLeg.rotation.set(0.06, 0.1, 0.05);
  root.add(leftLeg);

  const rightLeg = buildLeg(m, 1);
  rightLeg.position.set(0.42, 1.5, -0.02);
  rightLeg.rotation.set(0.02, -0.08, -0.08);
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
    skin: std(0xc9927e, 0.78),
    skinLight: std(0xd8aa96, 0.7),
    muscle: std(0xa04a3c, 0.58),
    muscleDeep: std(0x6b2c26, 0.65),
    groove: std(0x4a1e1a, 0.75),
    sinew: std(0xb45848, 0.42),
    bone: std(0xddd0b8, 0.48, 0.05),
    gum: std(0x8a2e3a, 0.55),
    tooth: std(0xf2ebe0, 0.32, 0.06),
    sclera: std(0xf7f2ea, 0.28),
    iris: new THREE.MeshStandardMaterial({
      color: 0x4a1c0c,
      roughness: 0.22,
      metalness: 0.1,
      emissive: 0x3a1008,
      emissiveIntensity: 0.55,
    }),
    pupil: std(0x040201, 0.18),
    lip: std(0x7a2832, 0.48),
    highlight: std(0xffffff, 0.12),
  };
}

function std(color, roughness = 0.65, metalness = 0.03) {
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

/* ═══════════════ HEAD ═══════════════ */

function buildHead(m) {
  const g = new THREE.Group();

  // Skull — slightly taller, pushed back so face sits in front
  add(g, new THREE.SphereGeometry(0.55, 40, 32), m.skin, {
    pos: [0, 0.38, -0.12],
    scale: [0.95, 1.22, 1.0],
  });

  // Face plate (fills front of skull so features aren't floating)
  add(g, new THREE.SphereGeometry(0.48, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.65), m.skinLight, {
    pos: [0, 0.2, 0.22],
    scale: [0.95, 1.05, 0.7],
    rot: [-0.15, 0, 0],
  });

  // Heavy brow boss — rounded mass, not a floating slab
  add(g, new THREE.SphereGeometry(0.42, 20, 14), m.muscle, {
    pos: [0, 0.5, 0.4],
    scale: [1.15, 0.45, 0.7],
  });
  add(g, new THREE.CapsuleGeometry(0.07, 0.7, 4, 10), m.skin, {
    pos: [0, 0.48, 0.58],
    rot: [0.15, 0, Math.PI / 2],
  });

  // Angry brow ridges (angled down toward nose)
  [-1, 1].forEach((s) => {
    add(g, new THREE.CapsuleGeometry(0.04, 0.3, 4, 8), m.muscleDeep, {
      pos: [s * 0.24, 0.44, 0.66],
      rot: [0.2, 0, s * -0.5],
    });
  });

  buildEyes(g, m);
  buildNose(g, m);
  buildMouth(g, m);

  // Cheeks — flush with face
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.2, 14, 12), m.skin, {
      pos: [s * 0.42, 0.02, 0.32],
      scale: [0.65, 1.15, 0.9],
    });
    add(g, new THREE.SphereGeometry(0.12, 10, 10), m.groove, {
      pos: [s * 0.38, -0.18, 0.38],
      scale: [0.7, 1.0, 0.65],
      cast: false,
    });
  });

  // Temples / masseter
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.16, 12, 10), m.muscle, {
      pos: [s * 0.52, 0.05, 0.0],
      scale: [0.55, 1.35, 0.85],
    });
  });

  // Ears
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.14, 10, 10), m.skinLight, {
      pos: [s * 0.58, 0.2, -0.05],
      scale: [0.25, 1.1, 0.65],
    });
  });

  // Scalp strands — back-swept, not piercing the brow
  [-0.7, -0.35, 0, 0.35, 0.7].forEach((a, i) => {
    add(g, new THREE.CapsuleGeometry(0.02, 0.4 + (i % 2) * 0.15, 4, 6), m.muscle, {
      pos: [Math.sin(a) * 0.32, 0.95, -0.2 + Math.cos(a) * 0.15],
      rot: [0.9, 0, a * 0.3],
    });
  });

  // Neck
  add(g, new THREE.CylinderGeometry(0.2, 0.34, 0.6, 16), m.skin, {
    pos: [0, -0.58, -0.08],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.CapsuleGeometry(0.035, 0.42, 4, 6), m.sinew, {
      pos: [s * 0.14, -0.55, 0.1],
      rot: [0.25, 0, s * 0.2],
    });
  });
  // Adam's apple / throat
  add(g, new THREE.SphereGeometry(0.07, 10, 8), m.skinLight, {
    pos: [0, -0.45, 0.18],
    scale: [0.8, 1.2, 0.7],
  });

  return g;
}

function buildEyes(g, m) {
  [-1, 1].forEach((s) => {
    // Socket recess
    add(g, new THREE.SphereGeometry(0.16, 16, 12), m.groove, {
      pos: [s * 0.26, 0.3, 0.48],
      scale: [1.2, 0.75, 0.5],
      cast: false,
    });

    // Upper lid (hooded)
    add(g, new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), m.skin, {
      pos: [s * 0.26, 0.35, 0.55],
      scale: [1.2, 0.5, 0.75],
      rot: [0.35, s * -0.08, 0],
    });

    // Lower lid ridge
    add(g, new THREE.CapsuleGeometry(0.025, 0.2, 4, 6), m.skinLight, {
      pos: [s * 0.26, 0.2, 0.62],
      rot: [0.3, 0, Math.PI / 2],
    });

    // Globe
    add(g, new THREE.SphereGeometry(0.095, 18, 14), m.sclera, {
      pos: [s * 0.26, 0.28, 0.58],
      scale: [1.05, 0.9, 0.8],
    });

    // Iris looking slightly inward (focus)
    add(g, new THREE.SphereGeometry(0.05, 14, 12), m.iris, {
      pos: [s * 0.24, 0.27, 0.66],
      scale: [0.95, 1.05, 0.55],
    });

    add(g, new THREE.SphereGeometry(0.025, 10, 8), m.pupil, {
      pos: [s * 0.24, 0.27, 0.7],
      scale: [0.75, 1.0, 0.4],
      cast: false,
    });

    add(g, new THREE.SphereGeometry(0.012, 8, 8), m.highlight, {
      pos: [s * 0.22, 0.3, 0.71],
      cast: false,
    });
  });
}

function buildNose(g, m) {
  add(g, new THREE.CapsuleGeometry(0.045, 0.28, 4, 8), m.bone, {
    pos: [0, 0.14, 0.7],
    rot: [-0.45, 0, 0],
  });
  add(g, new THREE.SphereGeometry(0.085, 12, 10), m.skinLight, {
    pos: [0, -0.02, 0.78],
    scale: [1.15, 0.65, 0.95],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.03, 8, 8), m.groove, {
      pos: [s * 0.04, -0.05, 0.84],
      scale: [1, 0.7, 0.8],
      cast: false,
    });
  });
}

function buildMouth(g, m) {
  // Upper lip / snarl curl
  add(g, new THREE.CapsuleGeometry(0.04, 0.55, 4, 8), m.lip, {
    pos: [0, -0.05, 0.72],
    rot: [0.2, 0, Math.PI / 2],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.055, 10, 8), m.lip, {
      pos: [s * 0.32, -0.1, 0.7],
      scale: [0.9, 1.15, 0.7],
    });
  });

  // Jaw body — rounded underbite mass
  add(g, new THREE.SphereGeometry(0.42, 20, 16), m.skin, {
    pos: [0, -0.42, 0.28],
    scale: [0.95, 0.7, 0.95],
  });
  add(g, new THREE.SphereGeometry(0.32, 16, 12), m.skinLight, {
    pos: [0, -0.3, 0.48],
    scale: [1.1, 0.45, 0.75],
  });
  add(g, new THREE.ConeGeometry(0.13, 0.26, 7), m.skin, {
    pos: [0, -0.68, 0.5],
    rot: [Math.PI + 0.2, 0, 0],
  });

  // Mouth cavity
  add(g, new THREE.BoxGeometry(0.5, 0.18, 0.26), m.groove, {
    pos: [0, -0.16, 0.62],
    cast: false,
  });
  add(g, new THREE.BoxGeometry(0.48, 0.05, 0.22), m.gum, {
    pos: [0, -0.07, 0.64],
    cast: false,
  });
  add(g, new THREE.BoxGeometry(0.48, 0.05, 0.2), m.gum, {
    pos: [0, -0.26, 0.64],
    cast: false,
  });

  // Upper teeth — tapered cones, varied
  const upperH = [0.09, 0.11, 0.1, 0.16, 0.11, 0.15, 0.1, 0.11, 0.09];
  upperH.forEach((h, i) => {
    add(g, new THREE.ConeGeometry(0.028, h, 5), m.tooth, {
      pos: [-0.3 + i * 0.075, -0.08 - h * 0.35, 0.76],
      rot: [Math.PI + 0.15, 0, (i - 4) * 0.04],
    });
  });

  // Lower teeth — underbite jut
  const lowerH = [0.08, 0.11, 0.13, 0.1, 0.12, 0.14, 0.1, 0.09];
  lowerH.forEach((h, i) => {
    add(g, new THREE.ConeGeometry(0.026, h, 5), m.tooth, {
      pos: [-0.26 + i * 0.075, -0.22 + h * 0.2, 0.78],
      rot: [-0.1, 0, (i - 3.5) * -0.03],
    });
  });
}

/* ═══════════════ TORSO ═══════════════ */

function buildTorso(m) {
  const g = new THREE.Group();

  // Core ribcage — flatter front so pecs/abs can sit proud
  const chest = add(g, new THREE.SphereGeometry(0.95, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.72), m.skin, {
    pos: [0, 1.0, -0.05],
    scale: [1.0, 1.4, 0.72],
  });
  g.userData.chest = chest;

  // Pectorals — large overlapping discs sitting ON the chest
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.48, 20, 16), m.skinLight, {
      pos: [s * 0.4, 1.4, 0.42],
      scale: [1.2, 0.95, 0.45],
    });
    add(g, new THREE.SphereGeometry(0.28, 14, 12), m.muscle, {
      pos: [s * 0.38, 1.25, 0.58],
      scale: [1.1, 0.8, 0.4],
    });
    add(g, new THREE.SphereGeometry(0.05, 8, 8), m.muscleDeep, {
      pos: [s * 0.35, 1.15, 0.7],
      cast: false,
    });
  });

  // Sternum groove between pecs
  add(g, new THREE.BoxGeometry(0.07, 0.85, 0.2), m.groove, {
    pos: [0, 1.3, 0.55],
    cast: false,
  });

  // Rib arches wrapping the sides (visible!)
  for (let i = 0; i < 5; i++) {
    const y = 1.55 - i * 0.24;
    const r = 0.78 - i * 0.05;
    add(g, new THREE.TorusGeometry(r, 0.032, 8, 32, Math.PI * 1.15), m.bone, {
      pos: [0, y, 0.2],
      rot: [Math.PI / 2 + 0.08, 0, -0.05],
      scale: [1.15, 0.62, 1],
    });
  }

  // Intercostal muscle between ribs (dark bands)
  for (let i = 0; i < 4; i++) {
    add(g, new THREE.TorusGeometry(0.74 - i * 0.05, 0.02, 6, 24, Math.PI * 1.0), m.sinew, {
      pos: [0, 1.42 - i * 0.24, 0.22],
      rot: [Math.PI / 2 + 0.08, 0, -0.05],
      scale: [1.12, 0.6, 1],
    });
  }

  // Abs group — rounded pads flush on a belly volume
  const belly = new THREE.Group();
  belly.position.set(0, -0.2, 0.12);

  add(belly, new THREE.CapsuleGeometry(0.52, 1.15, 8, 16), m.skin, {
    pos: [0, 0.05, 0],
    scale: [1.05, 1, 0.7],
  });

  const pads = [
    [-0.2, 0.48, 0.32], [0.2, 0.48, 0.32],
    [-0.22, 0.12, 0.34], [0.22, 0.12, 0.34],
    [-0.2, -0.22, 0.32], [0.2, -0.22, 0.32],
    [-0.18, -0.52, 0.28], [0.18, -0.52, 0.28],
  ];
  pads.forEach(([x, y, z]) => {
    add(belly, new THREE.SphereGeometry(0.18, 14, 12), m.muscle, {
      pos: [x, y, z],
      scale: [1.15, 0.95, 0.55],
    });
  });

  // Vertical + horizontal ab grooves
  add(belly, new THREE.BoxGeometry(0.05, 1.25, 0.1), m.groove, {
    pos: [0, 0.0, 0.4],
    cast: false,
  });
  [-0.05, 0.3, -0.38].forEach((y) => {
    add(belly, new THREE.BoxGeometry(0.55, 0.04, 0.08), m.groove, {
      pos: [0, y, 0.4],
      cast: false,
    });
  });

  // Obliques
  [-1, 1].forEach((s) => {
    add(belly, new THREE.SphereGeometry(0.28, 14, 12), m.skinLight, {
      pos: [s * 0.52, 0.05, 0.05],
      scale: [0.55, 1.5, 0.7],
      rot: [0.1, 0, s * 0.2],
    });
    // Serratus-like dashes
    for (let i = 0; i < 3; i++) {
      add(belly, new THREE.CapsuleGeometry(0.025, 0.18, 4, 6), m.sinew, {
        pos: [s * 0.58, 0.35 - i * 0.2, 0.2],
        rot: [0.2, 0, s * 0.6],
      });
    }
  });

  g.add(belly);
  g.userData.belly = belly;

  // Collarbones flush on top of chest
  add(g, new THREE.CapsuleGeometry(0.04, 0.95, 4, 8), m.bone, {
    pos: [-0.5, 2.0, 0.28],
    rot: [0.15, 0.2, 0.25],
  });
  add(g, new THREE.CapsuleGeometry(0.04, 0.95, 4, 8), m.bone, {
    pos: [0.5, 2.0, 0.28],
    rot: [0.15, -0.2, -0.25],
  });

  // Traps
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.32, 14, 12), m.muscle, {
      pos: [s * 0.5, 1.95, -0.2],
      scale: [1.15, 0.65, 0.95],
    });
  });

  // Lats
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.38, 14, 12), m.skin, {
      pos: [s * 0.82, 0.95, -0.2],
      scale: [0.5, 1.45, 0.65],
    });
  });

  // Spine
  for (let i = 0; i < 9; i++) {
    add(g, new THREE.SphereGeometry(0.08 + (i % 2) * 0.015, 8, 8), m.bone, {
      pos: [0, 1.9 - i * 0.3, -0.62],
    });
  }

  // Waist bridge — connects abs to pelvis (no floating gap)
  add(g, new THREE.CylinderGeometry(0.58, 0.72, 0.55, 16), m.skin, {
    pos: [0, -1.0, 0],
  });

  // Pelvis
  add(g, new THREE.SphereGeometry(0.65, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), m.muscle, {
    pos: [0, -1.35, 0],
    scale: [1.25, 0.5, 0.9],
    rot: [Math.PI, 0, 0],
  });
  [-1, 1].forEach((s) => {
    add(g, new THREE.SphereGeometry(0.18, 10, 10), m.bone, {
      pos: [s * 0.62, -1.2, 0.18],
      scale: [0.95, 0.45, 0.7],
    });
  });

  return g;
}

/* ═══════════════ ARMS ═══════════════ */

function buildArm(m, side) {
  const g = new THREE.Group();
  const s = side;

  // Compact deltoid (was reading as a raised fist)
  add(g, new THREE.SphereGeometry(0.28, 16, 14), m.skinLight, {
    pos: [s * 0.02, 0.0, 0.02],
    scale: [1.05, 0.9, 1.0],
  });

  add(g, new THREE.CapsuleGeometry(0.19, 1.65, 8, 14), m.skin, {
    pos: [0, -1.0, 0.08],
  });
  add(g, new THREE.SphereGeometry(0.2, 14, 12), m.muscle, {
    pos: [s * 0.02, -0.7, 0.22],
    scale: [0.9, 1.35, 0.85],
  });
  add(g, new THREE.SphereGeometry(0.15, 12, 10), m.muscleDeep, {
    pos: [s * 0.06, -0.95, -0.1],
    scale: [0.75, 1.35, 0.65],
  });

  add(g, new THREE.SphereGeometry(0.12, 12, 10), m.bone, {
    pos: [0, -1.95, 0.12],
  });

  add(g, new THREE.CapsuleGeometry(0.15, 1.5, 6, 12), m.skin, {
    pos: [0, -2.8, 0.18],
    rot: [0.2, 0, 0],
  });
  for (let i = 0; i < 3; i++) {
    add(g, new THREE.CapsuleGeometry(0.02, 1.15, 4, 6), m.sinew, {
      pos: [s * (-0.05 + i * 0.05), -2.75, 0.3 - i * 0.04],
      rot: [0.2, 0, 0],
    });
  }

  const hand = buildHand(m, s);
  hand.position.set(0, -3.75, 0.35);
  hand.rotation.set(0.35, 0, s * 0.1);
  g.add(hand);

  return g;
}

function buildHand(m, side) {
  const g = new THREE.Group();
  const s = side;

  add(g, new THREE.BoxGeometry(0.28, 0.4, 0.13), m.skin);

  for (let i = 0; i < 4; i++) {
    add(g, new THREE.SphereGeometry(0.03, 8, 8), m.bone, {
      pos: [s * (-0.09 + i * 0.06), -0.16, 0.07],
    });
  }

  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set(s * (-0.09 + i * 0.06), -0.26, 0.02);
    f.rotation.x = 0.5 + i * 0.05;
    add(f, new THREE.CapsuleGeometry(0.026, 0.2, 4, 6), m.skinLight, { pos: [0, -0.1, 0] });
    add(f, new THREE.CapsuleGeometry(0.022, 0.14, 4, 6), m.skin, {
      pos: [0, -0.28, 0.03],
      rot: [0.55, 0, 0],
    });
    g.add(f);
  }

  const thumb = new THREE.Group();
  thumb.position.set(s * -0.16, 0.0, 0.05);
  thumb.rotation.set(0.35, 0, s * 1.05);
  add(thumb, new THREE.CapsuleGeometry(0.03, 0.16, 4, 6), m.skinLight);
  add(thumb, new THREE.CapsuleGeometry(0.025, 0.1, 4, 6), m.skin, {
    pos: [0, -0.14, 0.02],
    rot: [0.4, 0, 0],
  });
  g.add(thumb);

  return g;
}

/* ═══════════════ LEGS ═══════════════ */

function buildLeg(m, side) {
  const g = new THREE.Group();
  const s = side;

  add(g, new THREE.CapsuleGeometry(0.28, 1.5, 8, 14), m.skin, {
    pos: [s * 0.04, -0.88, 0.02],
  });
  add(g, new THREE.SphereGeometry(0.24, 14, 12), m.skinLight, {
    pos: [s * 0.05, -0.45, 0.2],
    scale: [0.95, 1.45, 0.7],
  });
  add(g, new THREE.SphereGeometry(0.17, 12, 10), m.muscle, {
    pos: [s * 0.16, -0.7, 0.12],
    scale: [0.7, 1.3, 0.65],
  });
  add(g, new THREE.SphereGeometry(0.2, 12, 10), m.muscleDeep, {
    pos: [s * 0.04, -0.8, -0.18],
    scale: [0.85, 1.35, 0.65],
  });

  add(g, new THREE.SphereGeometry(0.17, 12, 10), m.bone, {
    pos: [s * 0.05, -1.75, 0.12],
  });
  add(g, new THREE.BoxGeometry(0.18, 0.1, 0.07), m.skinLight, {
    pos: [s * 0.05, -1.68, 0.22],
  });

  add(g, new THREE.CapsuleGeometry(0.17, 1.45, 6, 12), m.skin, {
    pos: [s * 0.05, -2.6, -0.02],
  });
  add(g, new THREE.CapsuleGeometry(0.035, 1.2, 4, 6), m.bone, {
    pos: [s * 0.05, -2.6, 0.15],
  });
  add(g, new THREE.SphereGeometry(0.2, 12, 10), m.muscle, {
    pos: [s * 0.05, -2.3, -0.18],
    scale: [0.85, 1.4, 0.75],
  });

  add(g, new THREE.SphereGeometry(0.11, 10, 8), m.bone, {
    pos: [s * 0.05, -3.45, 0.02],
  });
  add(g, new THREE.BoxGeometry(0.3, 0.15, 0.7), m.skin, {
    pos: [s * 0.05, -3.6, 0.22],
  });
  for (let i = 0; i < 4; i++) {
    add(g, new THREE.CapsuleGeometry(0.025, 0.15, 4, 6), m.skinLight, {
      pos: [s * (-0.09 + i * 0.06), -3.62, 0.55],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  return g;
}
