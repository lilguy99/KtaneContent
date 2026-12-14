import * as THREE from 'three';
import { resolveWorld, circlesOverlap } from './collisions.js';
import { ATTACKS, ATTACK_PACE } from './attackTiming.js';

const TITAN_HP = 220;
const TITAN_RADIUS = 2.4;
const WALK_SPEED = 4.1;
const FAR_SPEED = 5.4;
const ROAM_RANGE = 78;

const WARN = { stomp: 'STOMP', smash: 'SMASH', grab: 'GRAB', roar: 'ROAR' };
const TINT = { stomp: 0xff7a32, smash: 0xff3a2a, grab: 0xc45cff, roar: 0xffcc44 };

export function createTitanCombat(titanRoot, joints, animator, colliders, boundsRadius, scene, spawn, streets) {
  const state = {
    hp: TITAN_HP,
    maxHp: TITAN_HP,
    alive: true,
    phase: 'idle',
    phaseT: 0,
    attack: null,
    staggerT: 0,
    attackCd: ATTACK_PACE.opener,
    facing: spawn?.facing ?? 0,
    roam: 'approach',
    roamT: 5,
    steer: 0,
    steerSign: 1,
    stuckT: 0,
    unstuckT: 0,
    unstuck: null,
  };

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff4422,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraph = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 56), ringMat);
  telegraph.rotation.x = -Math.PI / 2;
  telegraph.position.y = 0.06;
  scene.add(telegraph);

  const columnMat = new THREE.MeshBasicMaterial({
    color: 0xff4422,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3.2, 28, 1, true), columnMat);
  column.position.y = 1.6;
  scene.add(column);

  const napeMarker = new THREE.Object3D();
  joints.neck.add(napeMarker);
  napeMarker.position.set(0, -0.85, -0.58);
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xff5530,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const napeGlint = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), glintMat);
  napeMarker.add(napeGlint);
  const legGlintMat = new THREE.MeshBasicMaterial({
    color: 0xffaa66,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  [joints.L.shin, joints.R.shin].forEach((shin) => {
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), legGlintMat);
    glint.position.set(0, -0.4, 0.55);
    shin.add(glint);
  });

  function worldPos(obj, out = new THREE.Vector3()) {
    obj.getWorldPosition(out);
    return out;
  }

  const _nape = new THREE.Vector3();
  const _legL = new THREE.Vector3();
  const _legR = new THREE.Vector3();

  function getWeakSpots() {
    worldPos(napeMarker, _nape);
    joints.L.foot.getWorldPosition(_legL);
    joints.R.foot.getWorldPosition(_legR);
    return {
      nape: { x: _nape.x, y: _nape.y, z: _nape.z, radius: 1.25 },
      legL: { x: _legL.x, y: _legL.y + 1.15, z: _legL.z, radius: 1.55 },
      legR: { x: _legR.x, y: _legR.y + 1.15, z: _legR.z, radius: 1.55 },
      body: {
        x: titanRoot.position.x,
        y: 6.5,
        z: titanRoot.position.z,
        radius: TITAN_RADIUS + 0.4,
      },
    };
  }

  function setTelegraph(x, z, radius, opacity, color) {
    telegraph.position.x = x;
    telegraph.position.z = z;
    telegraph.scale.setScalar(radius);
    ringMat.opacity = opacity;
    ringMat.color.setHex(color);
    column.position.x = x;
    column.position.z = z;
    column.scale.set(radius, 1, radius);
    columnMat.opacity = opacity * 0.45;
    columnMat.color.setHex(color);
  }

  function clearTelegraph() {
    ringMat.opacity = 0;
    columnMat.opacity = 0;
  }

  function faceToward(x, z, dt, turnSpeed = 1.7) {
    const dx = x - titanRoot.position.x;
    const dz = z - titanRoot.position.z;
    if (dx * dx + dz * dz < 0.04) return;
    const target = Math.atan2(dx, dz);
    let diff = target - state.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.facing += Math.sign(diff) * Math.min(Math.abs(diff), turnSpeed * dt);
    titanRoot.rotation.y = state.facing;
  }

  function nearestLanePoint(x, z) {
    let best = { x, z: z + 4 };
    let bestD = Infinity;
    const consider = (px, pz) => {
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { x: px, z: pz };
      }
    };
    if (streets) {
      for (const s of streets.vertical) {
        consider(s.x, Math.max(s.z0, Math.min(s.z1, z)));
      }
      for (const s of streets.horizontal) {
        consider(Math.max(s.x0, Math.min(s.x1, x)), s.z);
      }
    }
    return best;
  }

  function moveToward(x, z, speed, dt) {
    faceToward(x, z, dt, 1.8);
    const yaw = state.facing + state.steer;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const beforeX = titanRoot.position.x;
    const beforeZ = titanRoot.position.z;
    const nx = beforeX + fx * speed * dt;
    const nz = beforeZ + fz * speed * dt;
    const r = resolveWorld(nx, nz, TITAN_RADIUS, colliders, boundsRadius - 2);
    titanRoot.position.x = r.x;
    titanRoot.position.z = r.z;
    const moved = Math.hypot(r.x - beforeX, r.z - beforeZ);
    if (speed > 0.4 && moved < speed * dt * 0.22) {
      state.stuckT += dt;
      if (state.stuckT > 0.45) {
        state.steer = state.steerSign * Math.min(1.35, 0.45 + state.stuckT);
      }
      if (state.stuckT > 1.8) {
        state.unstuck = nearestLanePoint(r.x, r.z);
        state.unstuckT = 2.4;
        state.stuckT = 0;
        state.steerSign *= -1;
        state.steer = state.steerSign * 0.8;
      }
    } else {
      state.stuckT = Math.max(0, state.stuckT - dt * 2);
      state.steer *= 1 - Math.min(1, dt * 2);
    }
  }

  function distToPlayer(playerPos) {
    return Math.hypot(playerPos.x - titanRoot.position.x, playerPos.z - titanRoot.position.z);
  }

  function startAttack(name) {
    const spec = ATTACKS[name];
    state.phase = 'attack';
    state.attack = {
      name,
      windup: spec.windup,
      active: spec.active,
      recover: spec.recover,
      radius: spec.radius,
      damage: spec.damage,
      t: 0,
      hit: false,
      aimLocked: false,
      aim: state.facing,
    };
    state.steer = 0;
    state.unstuckT = 0;
    animator.play(name);
  }

  function chooseAttack(d) {
    const roll = Math.random();
    if (d <= 5.2) {
      if (roll < 0.38) return 'grab';
      if (roll < 0.72) return 'stomp';
      return 'smash';
    }
    if (d <= 7.2) {
      if (roll < 0.55) return 'stomp';
      return 'smash';
    }
    if (d <= 9.5) return 'smash';
    if (d >= 8 && d <= 18) return 'roar';
    return null;
  }

  function applyHit(amount, kind) {
    if (!state.alive) return false;
    state.hp = Math.max(0, state.hp - amount);
    if (kind === 'nape' || kind === 'leg') {
      state.phase = 'stagger';
      state.staggerT = kind === 'nape' ? 1.45 : 1.05;
      state.attack = null;
      clearTelegraph();
      animator.play('stagger');
    }
    if (state.hp <= 0) {
      state.alive = false;
      state.phase = 'death';
      state.attack = null;
      clearTelegraph();
      animator.play('death');
    }
    return true;
  }

  function roamUpdate(dt, playerPos, d) {
    state.roamT -= dt;
    if (state.roamT <= 0) {
      if (d > 16) {
        state.roam = Math.random() < 0.75 ? 'approach' : 'watch';
        state.roamT = 3.5 + Math.random() * 2.5;
      } else {
        const roll = Math.random();
        state.roam = roll < 0.45 ? 'watch' : roll < 0.7 ? 'idle' : 'approach';
        state.roamT = 2.4 + Math.random() * 2.8;
      }
    }

    if (state.unstuckT > 0 && state.unstuck) {
      state.unstuckT -= dt;
      const clip = animator.current === 'walk' ? 'walk' : 'walk';
      if (animator.current !== clip) animator.play('walk');
      moveToward(state.unstuck.x, state.unstuck.z, WALK_SPEED, dt);
      return;
    }

    if (state.roam === 'approach' && d > 7.5 && d < ROAM_RANGE) {
      const far = d > 36;
      const clip = far ? 'run' : 'walk';
      if (animator.current !== clip) animator.play(clip);
      moveToward(playerPos.x, playerPos.z, far ? FAR_SPEED : WALK_SPEED, dt);
      return;
    }

    faceToward(playerPos.x, playerPos.z, dt, state.roam === 'watch' ? 0.7 : 1.1);
    const clip = state.roam === 'watch' ? 'look' : 'idle';
    if (animator.current !== clip && animator.current !== 'stagger' && animator.current !== 'death') {
      animator.play(clip);
    }
  }

  function update(dt, playerPos, playerRadius = 0.38) {
    animator.update(dt);
    if (!state.alive) {
      clearTelegraph();
      titanRoot.rotation.y = state.facing;
      return { damage: 0, warning: null };
    }

    let damage = 0;
    state.attackCd = Math.max(0, state.attackCd - dt);
    state.phaseT += dt;

    if (state.phase === 'stagger') {
      state.staggerT -= dt;
      clearTelegraph();
      titanRoot.rotation.y = state.facing;
      if (state.staggerT <= 0) {
        state.phase = 'idle';
        state.roam = 'watch';
        state.roamT = 2.2;
        state.attackCd = Math.max(state.attackCd, ATTACK_PACE.afterStagger);
        animator.play('look');
      }
      return { damage: 0, warning: null };
    }

    if (state.phase === 'attack' && state.attack) {
      const a = state.attack;
      a.t += dt;
      const total = a.windup + a.active + a.recover;
      if (!a.aimLocked) {
        faceToward(playerPos.x, playerPos.z, dt, 0.75);
        if (a.t >= a.windup * 0.28) {
          a.aimLocked = true;
          a.aim = state.facing;
        }
      } else {
        state.facing = a.aim;
        titanRoot.rotation.y = a.aim;
      }

      const tx = titanRoot.position.x + Math.sin(state.facing) * (a.radius * 0.5);
      const tz = titanRoot.position.z + Math.cos(state.facing) * (a.radius * 0.5);
      const color = TINT[a.name] || 0xff4422;
      let warning = null;
      if (a.t < a.windup) {
        const u = a.t / a.windup;
        setTelegraph(tx, tz, a.radius, 0.28 + u * 0.5, color);
        warning = WARN[a.name] || 'ATTACK';
      } else if (a.t < a.windup + a.active) {
        setTelegraph(tx, tz, a.radius, 0.92, color);
        warning = WARN[a.name] || 'ATTACK';
        if (!a.hit && circlesOverlap(playerPos.x, playerPos.z, playerRadius, tx, tz, a.radius * 0.86)) {
          a.hit = true;
          damage = a.damage;
        }
      } else {
        clearTelegraph();
      }

      if (a.t >= total) {
        state.attack = null;
        state.phase = 'idle';
        state.roam = Math.random() < 0.5 ? 'watch' : 'idle';
        state.roamT = 2.5 + Math.random() * 2;
        state.attackCd = ATTACK_PACE.afterAttackMin + Math.random() * ATTACK_PACE.afterAttackJitter;
        animator.play(state.roam === 'watch' ? 'look' : 'idle');
        warning = null;
      }
      return { damage, warning };
    }

    const d = distToPlayer(playerPos);
    titanRoot.rotation.y = state.facing;
    roamUpdate(dt, playerPos, d);

    if (state.attackCd <= 0 && state.phase !== 'attack') {
      const commit = Math.random() < ATTACK_PACE.commitChance;
      const pick = commit ? chooseAttack(d) : null;
      if (pick) startAttack(pick);
      else state.attackCd = d > 20 ? ATTACK_PACE.outOfRange : ATTACK_PACE.declinedMin + Math.random() * ATTACK_PACE.declinedJitter;
    }

    glintMat.opacity = 0.7 + Math.sin(state.phaseT * 3) * 0.2;
    return { damage, warning: null };
  }

  function reset() {
    state.hp = TITAN_HP;
    state.alive = true;
    state.phase = 'idle';
    state.attack = null;
    state.staggerT = 0;
    state.attackCd = ATTACK_PACE.opener;
    state.facing = spawn?.facing ?? 0;
    state.roam = 'approach';
    state.roamT = 6;
    state.steer = 0;
    state.steerSign = 1;
    state.stuckT = 0;
    state.unstuckT = 0;
    state.unstuck = null;
    state.phaseT = 0;
    const sx = spawn?.x ?? 0;
    const sz = spawn?.z ?? -12;
    titanRoot.position.set(sx, 0, sz);
    titanRoot.rotation.y = state.facing;
    clearTelegraph();
    animator.play('idle');
  }

  return {
    state,
    update,
    applyHit,
    getWeakSpots,
    reset,
    radius: TITAN_RADIUS,
    getBodyCircle() {
      return { x: titanRoot.position.x, z: titanRoot.position.z, r: TITAN_RADIUS * 0.92 };
    },
  };
}
