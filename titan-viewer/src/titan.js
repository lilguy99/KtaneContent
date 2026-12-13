import * as THREE from 'three';

/**
 * Original "Rift Titan" — titan-like humanoid inspired by AoT aesthetics
 * (exposed flesh, exaggerated proportions) without copying a specific character.
 */
export function createRiftTitan() {
  const root = new THREE.Group();
  root.name = 'RiftTitan';

  const flesh = createFleshMaterial(0xb87a68);
  const deepFlesh = createFleshMaterial(0x8f4e42);
  const sinew = createFleshMaterial(0x9a5548, 0.45);
  const bruise = createFleshMaterial(0x6e3a38, 0.7);
  const bone = new THREE.MeshStandardMaterial({
    color: 0xcfc3ae,
    roughness: 0.58,
    metalness: 0.04,
  });
  const tooth = new THREE.MeshStandardMaterial({
    color: 0xe6dcc8,
    roughness: 0.42,
    metalness: 0.08,
  });
  const eyeWhite = new THREE.MeshStandardMaterial({
    color: 0xe8dfd2,
    roughness: 0.4,
    metalness: 0.02,
  });
  const iris = new THREE.MeshStandardMaterial({
    color: 0x1a0c08,
    roughness: 0.3,
    metalness: 0.1,
    emissive: 0x2a1008,
    emissiveIntensity: 0.25,
  });

  const torso = buildTorso(flesh, deepFlesh, sinew, bone, bruise);
  torso.position.y = 3.55;
  root.add(torso);

  const head = buildHead(flesh, deepFlesh, bone, tooth, eyeWhite, iris, bruise);
  head.position.set(0.04, 6.85, 0.2);
  root.add(head);

  const leftArm = buildArm(flesh, deepFlesh, sinew, -1);
  leftArm.position.set(-1.35, 5.85, 0.05);
  leftArm.rotation.z = 0.55;
  leftArm.rotation.x = 0.25;
  root.add(leftArm);

  const rightArm = buildArm(flesh, deepFlesh, sinew, 1);
  rightArm.position.set(1.35, 5.85, 0.05);
  rightArm.rotation.z = -0.62;
  rightArm.rotation.x = 0.32;
  root.add(rightArm);

  const leftLeg = buildLeg(flesh, deepFlesh, sinew, -1);
  leftLeg.position.set(-0.48, 1.7, 0.04);
  leftLeg.rotation.z = 0.05;
  root.add(leftLeg);

  const rightLeg = buildLeg(flesh, deepFlesh, sinew, 1);
  rightLeg.position.set(0.48, 1.7, -0.06);
  rightLeg.rotation.z = -0.08;
  root.add(rightLeg);

  root.rotation.x = 0.08;

  return {
    root,
    breathParts: {
      chest: torso.userData.chest,
      head,
      leftArm,
      rightArm,
    },
  };
}

function createFleshMaterial(color, roughness = 0.68) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.03,
  });
}

function buildTorso(flesh, deepFlesh, sinew, bone, bruise) {
  const group = new THREE.Group();

  const ribcage = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.78),
    flesh,
  );
  ribcage.scale.set(1.0, 1.55, 0.78);
  ribcage.position.y = 1.05;
  ribcage.castShadow = true;
  ribcage.receiveShadow = true;
  group.add(ribcage);
  group.userData.chest = ribcage;

  const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.7, 8, 18), deepFlesh);
  abdomen.position.y = -0.45;
  abdomen.scale.set(1.05, 1, 0.72);
  abdomen.castShadow = true;
  abdomen.receiveShadow = true;
  group.add(abdomen);

  // Visible rib arches (bone peeking through)
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.78 - i * 0.05, 0.035, 6, 24, Math.PI * 0.95), bone);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -0.15;
    rib.position.set(0, 1.55 - i * 0.28, 0.42);
    rib.scale.set(1.15, 0.62, 1);
    rib.castShadow = true;
    group.add(rib);
  }

  // Muscle straps
  for (let i = 0; i < 3; i++) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.88 - i * 0.06, 0.05, 8, 28, Math.PI * 1.05), sinew);
    strap.rotation.x = Math.PI / 2 + 0.15;
    strap.position.set(0, 0.85 - i * 0.32, 0.28);
    strap.scale.set(0.95, 0.7, 1);
    group.add(strap);
  }

  const yoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 2.05, 6, 12), bone);
  yoke.rotation.z = Math.PI / 2;
  yoke.position.set(0, 2.15, 0.12);
  yoke.castShadow = true;
  group.add(yoke);

  // Spine ridge
  for (let i = 0; i < 8; i++) {
    const vertebra = new THREE.Mesh(new THREE.SphereGeometry(0.1 + (i % 2) * 0.025, 8, 8), bone);
    vertebra.position.set(0, 1.9 - i * 0.36, -0.72);
    vertebra.castShadow = true;
    group.add(vertebra);
  }

  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bruise,
  );
  pelvis.scale.set(1.15, 0.5, 0.85);
  pelvis.position.y = -1.55;
  pelvis.rotation.x = Math.PI;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  group.add(pelvis);

  return group;
}

function buildHead(flesh, deepFlesh, bone, toothMat, eyeWhite, iris, bruise) {
  const group = new THREE.Group();

  // Long, gaunt skull
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 22), flesh);
  cranium.scale.set(0.88, 1.35, 1.05);
  cranium.position.y = 0.4;
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  group.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.38, 0.78), deepFlesh);
  jaw.position.set(0, -0.38, 0.32);
  jaw.rotation.x = 0.22;
  jaw.castShadow = true;
  group.add(jaw);

  const chin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 6), deepFlesh);
  chin.position.set(0, -0.72, 0.52);
  chin.rotation.x = Math.PI;
  chin.castShadow = true;
  group.add(chin);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bruise);
    cheek.scale.set(0.5, 1.25, 0.75);
    cheek.position.set(side * 0.48, -0.08, 0.28);
    cheek.castShadow = true;
    group.add(cheek);
  });

  // Sunken, narrow eyes (less googly)
  [-1, 1].forEach((side) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bruise);
    socket.scale.set(1.3, 0.55, 0.45);
    socket.position.set(side * 0.26, 0.32, 0.55);
    group.add(socket);

    const white = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), eyeWhite);
    white.position.set(side * 0.26, 0.32, 0.62);
    white.scale.set(1.15, 0.55, 0.45);
    group.add(white);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), iris);
    pupil.position.set(side * 0.26, 0.31, 0.68);
    pupil.scale.set(0.75, 1.0, 0.45);
    group.add(pupil);
  });

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.22), bone);
  nose.position.set(0, 0.08, 0.7);
  nose.rotation.x = -0.35;
  group.add(nose);

  for (let i = 0; i < 9; i++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 5), toothMat);
    t.position.set(-0.32 + i * 0.08, -0.28, 0.72);
    t.rotation.x = Math.PI;
    group.add(t);
  }

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), flesh);
    ear.scale.set(0.3, 1.35, 0.65);
    ear.position.set(side * 0.62, 0.28, 0.02);
    ear.castShadow = true;
    group.add(ear);
  });

  // Scalp muscle fibers
  for (let i = 0; i < 11; i++) {
    const strand = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.025, 0.4 + (i % 3) * 0.15, 4, 6),
      deepFlesh,
    );
    const a = (i / 11) * Math.PI * 1.5 - 0.75;
    strand.position.set(Math.sin(a) * 0.4, 0.95 + (i % 4) * 0.05, Math.cos(a) * 0.3 - 0.12);
    strand.rotation.z = a * 0.35;
    strand.rotation.x = 0.55;
    group.add(strand);
  }

  return group;
}

function buildArm(flesh, deepFlesh, sinew, side) {
  const group = new THREE.Group();
  const s = side;

  const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), flesh);
  deltoid.scale.set(1.05, 0.9, 0.95);
  deltoid.position.set(s * 0.05, 0.02, 0.02);
  deltoid.castShadow = true;
  group.add(deltoid);

  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.85, 6, 12), flesh);
  upper.position.set(s * 0.2, -1.05, 0.05);
  upper.rotation.z = s * 0.28;
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.7, 6, 12), deepFlesh);
  forearm.position.set(s * 0.55, -2.7, 0.22);
  forearm.rotation.z = s * 0.4;
  forearm.rotation.x = 0.28;
  forearm.castShadow = true;
  forearm.receiveShadow = true;
  group.add(forearm);

  for (let i = 0; i < 3; i++) {
    const cord = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 1.25, 4, 6), sinew);
    cord.position.set(s * (0.48 + i * 0.07), -2.65, 0.35 - i * 0.07);
    cord.rotation.z = s * 0.4;
    cord.rotation.x = 0.28;
    group.add(cord);
  }

  const hand = buildHand(flesh, deepFlesh, s);
  hand.position.set(s * 0.9, -3.75, 0.48);
  hand.rotation.z = s * 0.3;
  hand.rotation.x = 0.4;
  group.add(hand);

  return group;
}

function buildHand(flesh, deepFlesh, side) {
  const group = new THREE.Group();
  const s = side;

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.14), flesh);
  palm.castShadow = true;
  group.add(palm);

  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.42, 4, 6), deepFlesh);
    finger.position.set(s * (-0.1 + i * 0.065), -0.4, 0.02);
    finger.rotation.x = 0.4 + i * 0.04;
    finger.castShadow = true;
    group.add(finger);
  }

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.26, 4, 6), deepFlesh);
  thumb.position.set(s * -0.18, -0.02, 0.06);
  thumb.rotation.z = s * 0.95;
  thumb.rotation.x = 0.55;
  group.add(thumb);

  return group;
}

function buildLeg(flesh, deepFlesh, sinew, side) {
  const group = new THREE.Group();
  const s = side;

  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.7, 8, 14), flesh);
  thigh.position.set(s * 0.04, -0.95, 0);
  thigh.rotation.z = s * 0.04;
  thigh.castShadow = true;
  thigh.receiveShadow = true;
  group.add(thigh);

  const quad = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), flesh);
  quad.scale.set(0.85, 1.35, 0.65);
  quad.position.set(s * 0.06, -0.6, 0.18);
  quad.castShadow = true;
  group.add(quad);

  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), flesh);
  knee.position.set(s * 0.05, -1.9, 0.1);
  knee.castShadow = true;
  group.add(knee);

  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.65, 6, 12), deepFlesh);
  shin.position.set(s * 0.06, -2.75, -0.04);
  shin.rotation.z = s * -0.03;
  shin.castShadow = true;
  shin.receiveShadow = true;
  group.add(shin);

  const shinCord = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 1.35, 4, 6), sinew);
  shinCord.position.set(s * 0.06, -2.75, 0.14);
  group.add(shinCord);

  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.78), flesh);
  foot.position.set(s * 0.06, -3.7, 0.2);
  foot.castShadow = true;
  foot.receiveShadow = true;
  group.add(foot);

  for (let i = 0; i < 4; i++) {
    const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 4, 6), deepFlesh);
    toe.position.set(s * (-0.1 + i * 0.065), -3.72, 0.58);
    toe.rotation.x = Math.PI / 2;
    group.add(toe);
  }

  return group;
}
