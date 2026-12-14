import * as THREE from 'three';
import { resolveWorld } from './collisions.js';

const MOVE_SPEED = 7.4;
const JUMP_V = 25.4;
const GRAVITY = 22;
const DASH_SPEED = 18;
const DASH_TIME = 0.22;
const DASH_CD = 1.15;
const ATTACK_TIME = 0.32;
const ATTACK_CD = 0.55;
const PLAYER_HP = 100;
const RADIUS = 0.38;
const HEIGHT = 1.65;

export function createScout() {
  const root = new THREE.Group();
  root.name = 'Scout';

  const cloak = new THREE.MeshStandardMaterial({ color: 0x3a4654, roughness: 0.78, metalness: 0.08 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc9a48c, roughness: 0.72 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.7 });
  const blade = new THREE.MeshStandardMaterial({
    color: 0xd8e4f0,
    roughness: 0.28,
    metalness: 0.55,
    emissive: 0x203040,
    emissiveIntensity: 0.15,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.55, 6, 10), cloak);
  torso.position.y = 1.05;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skin);
  head.position.y = 1.58;
  head.castShadow = true;
  root.add(head);

  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), cloak);
  hood.position.set(0, 1.66, -0.02);
  root.add(hood);

  const arms = [];
  const legs = [];
  [-1, 1].forEach((s) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 4, 8), cloak);
    arm.position.set(s * 0.38, 1.1, 0);
    arm.rotation.z = s * 0.15;
    arm.castShadow = true;
    root.add(arm);
    arms.push(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.48, 4, 8), leather);
    leg.position.set(s * 0.14, 0.42, 0);
    leg.castShadow = true;
    root.add(leg);
    legs.push(leg);
  });

  const sword = new THREE.Group();
  sword.name = 'sword';
  sword.position.set(0.42, 1.05, 0.1);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.22, 8), leather);
  hilt.rotation.z = Math.PI / 2;
  sword.add(hilt);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.02), blade);
  edge.position.set(0.38, 0, 0);
  edge.rotation.z = Math.PI / 2;
  sword.add(edge);
  root.add(sword);

  return {
    root,
    sword,
    torso,
    arms,
    legs,
    flashMats: [cloak, skin, leather],
    radius: RADIUS,
    height: HEIGHT,
    eyeHeight: 1.45,
  };
}

export function createPlayerController(scout, colliders, boundsRadius, spawn = { x: 0, z: 22 }, titanSpawn = { x: 0, z: -12 }) {
  const state = {
    hp: PLAYER_HP,
    maxHp: PLAYER_HP,
    velY: 0,
    grounded: true,
    facing: 0,
    dashT: 0,
    dashCd: 0,
    attackT: 0,
    attackCd: 0,
    invuln: 0,
    hurtT: 0,
    step: 0,
    attacking: false,
    aerialStrike: false,
    hitThisSwing: false,
    alive: true,
    yaw: 0,
  };

  const circles = [];

  function faceTitanSpawn() {
    const dx = titanSpawn.x - spawn.x;
    const dz = titanSpawn.z - spawn.z;
    state.facing = Math.atan2(dx, dz);
    scout.root.rotation.y = state.facing;
  }

  scout.root.position.set(spawn.x, 0, spawn.z);
  faceTitanSpawn();

  function update(dt, input, camYaw) {
    if (!state.alive) return;

    state.dashCd = Math.max(0, state.dashCd - dt);
    state.attackCd = Math.max(0, state.attackCd - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.hurtT = Math.max(0, state.hurtT - dt);
    const hurt = state.hurtT > 0;
    for (const mat of scout.flashMats) {
      mat.emissive.setHex(hurt ? 0xaa180e : 0x000000);
      mat.emissiveIntensity = hurt ? 0.9 : 0;
    }

    if (state.dashT > 0) {
      state.dashT -= dt;
      const fx = Math.sin(state.facing);
      const fz = Math.cos(state.facing);
      moveXZ(scout.root.position.x + fx * DASH_SPEED * dt, scout.root.position.z + fz * DASH_SPEED * dt);
    } else {
      const mx = input.moveX;
      const mz = input.moveZ;
      const len = Math.hypot(mx, mz);
      if (len > 0.05) {
        const nx = mx / len;
        const nz = mz / len;
        // Camera-relative: +Z stick / W = into the scene (away from camera)
        const sin = Math.sin(camYaw);
        const cos = Math.cos(camYaw);
        const wx = nx * cos - nz * sin;
        const wz = -nx * sin - nz * cos;
        state.facing = Math.atan2(wx, wz);
        scout.root.rotation.y = state.facing;
        const speed = MOVE_SPEED * Math.min(1, len);
        moveXZ(scout.root.position.x + wx * speed * dt, scout.root.position.z + wz * speed * dt);
      }
    }

    if (input.jumpPressed && state.grounded) {
      state.velY = JUMP_V;
      state.grounded = false;
    }
    if (input.dashPressed && state.dashCd <= 0 && state.dashT <= 0) {
      state.dashT = DASH_TIME;
      state.dashCd = DASH_CD;
      state.invuln = Math.max(state.invuln, DASH_TIME + 0.08);
      if (!state.grounded) state.velY = Math.max(state.velY, 2.5);
    }

    state.velY -= GRAVITY * dt;
    scout.root.position.y += state.velY * dt;
    if (!Number.isFinite(scout.root.position.y) || scout.root.position.y <= 0) {
      scout.root.position.y = 0;
      state.velY = 0;
      state.grounded = true;
    } else {
      state.grounded = false;
    }

    if (state.attackT > 0) {
      state.attackT -= dt;
      animateSword(1 - state.attackT / ATTACK_TIME);
      if (state.attackT <= 0) {
        state.attacking = false;
        resetSword();
      }
    } else if (input.attackPressed && state.attackCd <= 0) {
      state.attackT = ATTACK_TIME;
      state.attackCd = ATTACK_CD;
      state.attacking = true;
      state.aerialStrike = !state.grounded || scout.root.position.y > 0.6;
      state.hitThisSwing = false;
    }

    const moving = Math.hypot(input.moveX, input.moveZ) > 0.1 && state.dashT <= 0;
    if (moving && state.grounded) state.step += dt * 9;
    const swing = moving && state.grounded ? 1 : 0;
    // +X swings a hanging limb toward -Z (back). Opposite arm and leg, like a walk.
    scout.legs[0].rotation.x = Math.sin(state.step) * 0.55 * swing;
    scout.legs[1].rotation.x = Math.sin(state.step + Math.PI) * 0.55 * swing;
    scout.arms[0].rotation.x = Math.sin(state.step + Math.PI) * 0.45 * swing;
    scout.arms[1].rotation.x = Math.sin(state.step) * 0.45 * swing;
    if (state.grounded && state.dashT <= 0) {
      scout.torso.position.y = 1.05 + (swing ? Math.sin(state.step * 2) * 0.03 : 0);
    }
  }

  function moveXZ(x, z) {
    const r = resolveWorld(x, z, scout.radius, colliders, boundsRadius, circles);
    scout.root.position.x = r.x;
    scout.root.position.z = r.z;
  }

  function animateSword(u) {
    const s = scout.sword;
    if (state.aerialStrike) {
      s.rotation.set(-1.7 + u * 2.4, 0.1, 0.25);
      s.position.set(0.08, 2.45 - u * 0.25, 0.28);
    } else {
      s.rotation.set(0.2, 0.4 - u * 1.8, 0.9 - u * 1.4);
      s.position.set(0.35 + u * 0.25, 1.05, 0.15 + u * 0.45);
    }
  }

  function resetSword() {
    scout.sword.position.set(0.42, 1.05, 0.1);
    scout.sword.rotation.set(0, 0, 0);
  }

  function takeDamage(amount) {
    if (!state.alive || state.invuln > 0) return false;
    state.hp = Math.max(0, state.hp - amount);
    state.invuln = 0.7;
    state.hurtT = 0.28;
    if (state.hp <= 0) state.alive = false;
    return true;
  }

  function getStrikeQuery() {
    if (!state.attacking || state.hitThisSwing) return null;
    const progress = 1 - state.attackT / ATTACK_TIME;
    if (progress < 0.15 || progress > 0.92) return null;
    const high = scout.root.position.y > 8.5;
    const reach = state.aerialStrike ? 2.6 : 2.2;
    const fx = Math.sin(state.facing);
    const fz = Math.cos(state.facing);
    const yLift = high ? 2.45 : state.aerialStrike ? 1.7 : 1.15;
    return {
      x: scout.root.position.x + fx * reach,
      y: scout.root.position.y + yLift,
      z: scout.root.position.z + fz * reach,
      radius: high ? 1.45 : state.aerialStrike ? 1.3 : 1.15,
      aerial: state.aerialStrike,
      playerY: scout.root.position.y,
      damage: state.aerialStrike ? 22 : 14,
    };
  }

  function markHit() {
    state.hitThisSwing = true;
  }

  function reset() {
    state.hp = PLAYER_HP;
    state.alive = true;
    state.velY = 0;
    state.grounded = true;
    state.dashT = 0;
    state.dashCd = 0;
    state.attackT = 0;
    state.attackCd = 0;
    state.invuln = 0;
    state.hurtT = 0;
    state.step = 0;
    state.attacking = false;
    state.hitThisSwing = false;
    scout.root.position.set(spawn.x, 0, spawn.z);
    faceTitanSpawn();
    resetSword();
    scout.torso.position.y = 1.05;
    scout.legs.forEach((leg) => {
      leg.rotation.x = 0;
    });
    scout.arms.forEach((arm) => {
      arm.rotation.x = 0;
    });
    for (const mat of scout.flashMats) {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  return {
    scout,
    state,
    update,
    takeDamage,
    getStrikeQuery,
    markHit,
    reset,
    setCircles(next) {
      circles.length = 0;
      if (next) circles.push(...next);
    },
    get dashReady() {
      return state.dashCd <= 0;
    },
    get attackReady() {
      return state.attackCd <= 0;
    },
    get dashCdNorm() {
      return state.dashCd / DASH_CD;
    },
    get attackCdNorm() {
      return state.attackCd / ATTACK_CD;
    },
  };
}
