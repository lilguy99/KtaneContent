import * as THREE from 'three';
import { resolveWorld } from './collisions.js';

const MOVE_SPEED = 7.4;
const ACCEL = 40;
const BRAKE = 68;
const JUMP_V = 25.4;
const GRAVITY = 22;
const DASH_SPEED = 20.5;
const DASH_TIME = 0.15;
const DASH_RECOVER = 0.18;
const DASH_CD = 1.15;
const SWING_WINDUP = 0.16;
const SWING_HIT = 0.08;
const SWING_FOLLOW = 0.18;
const ATTACK_TIME = SWING_WINDUP + SWING_HIT + SWING_FOLLOW;
const ATTACK_CD = 0.92;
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

  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const slash = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.2), slashMat);
  slash.position.set(0.15, 1.12, 0.62);
  slash.visible = false;
  root.add(slash);

  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xd5e2f0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.8), streakMat);
  streak.rotation.x = -Math.PI / 2;
  streak.position.set(0, 0.07, -0.85);
  streak.visible = false;
  root.add(streak);

  return {
    root,
    sword,
    slash,
    slashMat,
    streak,
    streakMat,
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
    vx: 0,
    vz: 0,
    grounded: true,
    facing: 0,
    dashT: 0,
    dashCd: 0,
    dashRecover: 0,
    attackT: 0,
    attackCd: 0,
    landPulse: 0,
    landSquash: 0,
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

  function approach(current, target, rate, dt) {
    const d = target - current;
    const step = rate * dt;
    if (Math.abs(d) <= step) return target;
    return current + Math.sign(d) * step;
  }

  function update(dt, input, camYaw) {
    if (!state.alive) return;

    state.dashCd = Math.max(0, state.dashCd - dt);
    state.attackCd = Math.max(0, state.attackCd - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.hurtT = Math.max(0, state.hurtT - dt);
    state.dashRecover = Math.max(0, state.dashRecover - dt);
    const hurt = state.hurtT > 0;
    const dashing = state.dashT > 0;
    for (const mat of scout.flashMats) {
      if (dashing) {
        mat.emissive.setHex(0x9eb6cc);
        mat.emissiveIntensity = 0.45;
      } else {
        mat.emissive.setHex(hurt ? 0xaa180e : 0x000000);
        mat.emissiveIntensity = hurt ? 0.9 : 0;
      }
    }

    const mx = input.moveX;
    const mz = input.moveZ;
    const len = Math.hypot(mx, mz);
    let wishX = 0;
    let wishZ = 0;
    let wishSpeed = 0;
    if (len > 0.05 && state.dashT <= 0) {
      const nx = mx / len;
      const nz = mz / len;
      // Camera-relative: +Z stick / W = into the scene (away from camera)
      const sin = Math.sin(camYaw);
      const cos = Math.cos(camYaw);
      wishX = nx * cos - nz * sin;
      wishZ = -nx * sin - nz * cos;
      const wishLen = Math.hypot(wishX, wishZ) || 1;
      wishX /= wishLen;
      wishZ /= wishLen;
      state.facing = Math.atan2(wishX, wishZ);
      scout.root.rotation.y = state.facing;
      wishSpeed = MOVE_SPEED * Math.min(1, len);
    }

    if (input.dashPressed && state.dashCd <= 0 && state.dashT <= 0 && state.dashRecover <= 0) {
      state.dashT = DASH_TIME;
      state.dashCd = DASH_CD;
      state.dashRecover = 0;
      state.invuln = Math.max(state.invuln, DASH_TIME + 0.08);
      if (!state.grounded) state.velY = Math.max(state.velY, 2.5);
      const fx = Math.sin(state.facing);
      const fz = Math.cos(state.facing);
      state.vx = fx * DASH_SPEED;
      state.vz = fz * DASH_SPEED;
    }

    if (state.attacking && state.dashT <= 0) {
      const elapsed = ATTACK_TIME - state.attackT;
      const commit = elapsed < SWING_WINDUP + SWING_HIT ? 0.42 : 0.7;
      wishSpeed *= commit;
    }

    if (state.dashT > 0) {
      state.dashT -= dt;
      const fx = Math.sin(state.facing);
      const fz = Math.cos(state.facing);
      state.vx = fx * DASH_SPEED;
      state.vz = fz * DASH_SPEED;
      scout.root.rotation.y = state.facing;
      if (state.dashT <= 0) state.dashRecover = DASH_RECOVER;
    } else {
      const speed = Math.hypot(state.vx, state.vz);
      const tx = wishX * wishSpeed;
      const tz = wishZ * wishSpeed;
      let rate = ACCEL;
      if (speed > 0.2) {
        const dot = (state.vx * wishX + state.vz * wishZ) / speed;
        if (wishSpeed < speed * 0.92 || dot < 0.4) rate = state.dashRecover > 0 && wishSpeed > 1 ? 34 : BRAKE;
      } else if (wishSpeed <= 0.05) {
        rate = BRAKE;
      }
      state.vx = approach(state.vx, tx, rate, dt);
      state.vz = approach(state.vz, tz, rate, dt);
    }

    if (Math.hypot(state.vx, state.vz) > 0.04) {
      moveXZ(scout.root.position.x + state.vx * dt, scout.root.position.z + state.vz * dt);
    }

    const wasGrounded = state.grounded;
    const fallSpeed = state.velY;
    let jumped = false;
    if (input.jumpPressed && state.grounded) {
      state.velY = JUMP_V;
      state.grounded = false;
      jumped = true;
    }
    if (jumped) {
      scout.root.position.y += state.velY * dt;
      state.velY -= GRAVITY * dt;
    } else {
      state.velY -= GRAVITY * dt;
      scout.root.position.y += state.velY * dt;
    }
    if (!Number.isFinite(scout.root.position.y) || scout.root.position.y <= 0) {
      scout.root.position.y = 0;
      if (!wasGrounded && fallSpeed < -6) {
        state.landPulse = 1;
        state.landSquash = 0.14;
      }
      state.velY = 0;
      state.grounded = true;
    } else {
      state.grounded = false;
    }

    if (state.attackT > 0) {
      state.attackT -= dt;
      const elapsed = ATTACK_TIME - state.attackT;
      animateSword(elapsed);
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
      animateSword(0);
    }

    const speedNow = Math.hypot(state.vx, state.vz);
    const moving = speedNow > 0.8 && state.dashT <= 0 && state.grounded;
    if (moving) state.step += dt * (8 + speedNow * 0.35);
    const swing = moving ? 1 : 0;
    // +X swings a hanging limb toward -Z (back). Opposite arm and leg, like a walk.
    if (!state.attacking) {
      scout.legs[0].rotation.x = Math.sin(state.step) * 0.55 * swing;
      scout.legs[1].rotation.x = Math.sin(state.step + Math.PI) * 0.55 * swing;
      scout.arms[0].rotation.x = Math.sin(state.step + Math.PI) * 0.45 * swing;
      scout.arms[1].rotation.x = Math.sin(state.step) * 0.45 * swing;
    }
    const lean = state.dashT > 0 ? 0.42 : state.dashRecover > 0 ? 0.22 : swing * 0.06;
    scout.torso.rotation.x = lean;
    if (state.grounded && state.dashT <= 0) {
      const squash = state.landSquash > 0 ? 0.07 * Math.min(1, state.landSquash / 0.08) : 0;
      scout.torso.position.y = 1.05 - squash + (swing ? Math.sin(state.step * 2) * 0.03 : 0);
      state.landSquash = Math.max(0, state.landSquash - dt);
    } else if (!state.grounded && state.velY > 8) {
      scout.torso.position.y = 1.12;
    }

    const streakOn = state.dashT > 0 || state.dashRecover > 0.04;
    scout.streak.visible = streakOn;
    scout.streakMat.opacity = state.dashT > 0 ? 0.55 : state.dashRecover > 0 ? 0.22 * (state.dashRecover / DASH_RECOVER) : 0;
    scout.streak.scale.set(1, state.dashT > 0 ? 1.35 : 0.7, 1);
  }

  function moveXZ(x, z) {
    const r = resolveWorld(x, z, scout.radius, colliders, boundsRadius, circles);
    scout.root.position.x = r.x;
    scout.root.position.z = r.z;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }

  function animateSword(elapsed) {
    const s = scout.sword;
    const wind = smooth(Math.min(1, elapsed / SWING_WINDUP));
    const strikeT = elapsed < SWING_WINDUP ? 0 : smooth(Math.min(1, (elapsed - SWING_WINDUP) / SWING_HIT));
    const followT = elapsed < SWING_WINDUP + SWING_HIT ? 0 : smooth((elapsed - SWING_WINDUP - SWING_HIT) / SWING_FOLLOW);
    if (state.aerialStrike) {
      s.position.set(
        lerp(0.28, lerp(0.06, 0.18, strikeT), Math.max(wind, strikeT)),
        lerp(1.15, lerp(1.95, lerp(1.15, 0.85, followT), strikeT), wind),
        lerp(0.05, lerp(-0.15, lerp(0.72, 0.95, followT), strikeT), wind),
      );
      s.rotation.set(
        lerp(0.2, lerp(-2.15, lerp(0.55, 0.85, followT), strikeT), wind),
        lerp(0.15, 0.05, strikeT),
        lerp(0.4, 0.15, strikeT),
      );
      scout.arms[1].rotation.x = lerp(0.2, lerp(-1.5, 0.8, strikeT), wind);
      scout.arms[0].rotation.x = -0.25 * wind;
    } else {
      s.position.set(
        lerp(0.42, lerp(0.12, lerp(0.62, 0.35, followT), strikeT), wind),
        lerp(1.05, lerp(1.38, lerp(0.92, 0.78, followT), strikeT), wind),
        lerp(0.1, lerp(-0.28, lerp(0.82, 1.05, followT), strikeT), wind),
      );
      s.rotation.set(
        lerp(0, lerp(-0.55, lerp(0.4, 0.65, followT), strikeT), wind),
        lerp(0, lerp(0.85, lerp(-1.15, -1.45, followT), strikeT), wind),
        lerp(0, lerp(1.25, lerp(-0.35, -0.7, followT), strikeT), wind),
      );
      scout.arms[1].rotation.x = lerp(0.1, lerp(-0.9, 1.05, strikeT), wind);
      scout.arms[0].rotation.x = lerp(0, -0.35, wind) * (1 - followT);
    }
    const showSlash = elapsed >= SWING_WINDUP && elapsed <= SWING_WINDUP + SWING_HIT + 0.05;
    scout.slash.visible = showSlash;
    const slashU = showSlash ? (elapsed - SWING_WINDUP) / SWING_HIT : 0;
    scout.slashMat.opacity = showSlash ? 0.75 * (1 - Math.max(0, slashU - 0.2)) : 0;
    scout.slash.position.set(state.aerialStrike ? 0.08 : 0.28, state.aerialStrike ? 1.45 : 1.05, 0.55 + slashU * 0.25);
    scout.slash.rotation.set(state.aerialStrike ? -0.8 : 0.15, state.aerialStrike ? 0 : -0.6 + slashU * 1.2, 0.2);
  }

  function resetSword() {
    scout.sword.position.set(0.42, 1.05, 0.1);
    scout.sword.rotation.set(0, 0, 0);
    scout.slash.visible = false;
    scout.slashMat.opacity = 0;
    scout.streak.visible = false;
    scout.streakMat.opacity = 0;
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
    const elapsed = ATTACK_TIME - state.attackT;
    if (elapsed < SWING_WINDUP || elapsed > SWING_WINDUP + SWING_HIT) return null;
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
    state.vx = 0;
    state.vz = 0;
    state.grounded = true;
    state.dashT = 0;
    state.dashCd = 0;
    state.dashRecover = 0;
    state.attackT = 0;
    state.attackCd = 0;
    state.landPulse = 0;
    state.landSquash = 0;
    state.invuln = 0;
    state.hurtT = 0;
    state.step = 0;
    state.attacking = false;
    state.hitThisSwing = false;
    scout.root.position.set(spawn.x, 0, spawn.z);
    faceTitanSpawn();
    resetSword();
    scout.torso.position.y = 1.05;
    scout.torso.rotation.x = 0;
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
