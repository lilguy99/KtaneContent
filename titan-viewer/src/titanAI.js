import * as THREE from 'three';
import { resolveWorld, circlesOverlap } from './collisions.js';

const TITAN_HP = 220;
const TITAN_RADIUS = 2.4;
const WALK_SPEED = 3.2;
const RUN_SPEED = 6.4;
const ROAR_RANGE = 22;
const STOMP_RANGE = 7.5;
const SMASH_RANGE = 9;
const GRAB_RANGE = 6.5;
const CHASE_RANGE = 28;

export function createTitanCombat(titanRoot, joints, animator, colliders, boundsRadius, scene) {
  const state = {
    hp: TITAN_HP,
    maxHp: TITAN_HP,
    alive: true,
    phase: 'idle',
    phaseT: 0,
    attack: null,
    staggerT: 0,
    decisionCd: 0.5,
    facing: 0,
    hitPlayer: false,
    touchCd: 0,
  };

  const telegraph = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff4422,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraph.rotation.x = -Math.PI / 2;
  telegraph.position.y = 0.05;
  scene.add(telegraph);

  const napeMarker = new THREE.Object3D();
  joints.head.add(napeMarker);
  napeMarker.position.set(0, 0.2, -0.85);
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xff5530,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const napeGlint = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glintMat);
  napeMarker.add(napeGlint);
  const legGlintMat = new THREE.MeshBasicMaterial({
    color: 0xffaa66,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  [joints.L.shin, joints.R.shin].forEach((shin) => {
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), legGlintMat);
    glint.position.set(0, -0.35, 0.62);
    shin.add(glint);
  });

  const WARN = { stomp: 'STOMP', smash: 'SMASH', grab: 'GRAB', roar: 'ROAR' };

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
      nape: { x: _nape.x, y: _nape.y, z: _nape.z, radius: 1.6 },
      legL: { x: _legL.x, y: _legL.y + 1.2, z: _legL.z, radius: 1.8 },
      legR: { x: _legR.x, y: _legR.y + 1.2, z: _legR.z, radius: 1.8 },
      body: {
        x: titanRoot.position.x,
        y: 5,
        z: titanRoot.position.z,
        radius: TITAN_RADIUS + 0.8,
      },
    };
  }

  function setTelegraph(x, z, radius, opacity) {
    telegraph.position.x = x;
    telegraph.position.z = z;
    telegraph.scale.setScalar(radius);
    telegraph.material.opacity = opacity;
  }

  function clearTelegraph() {
    telegraph.material.opacity = 0;
  }

  function faceToward(x, z, dt, turnSpeed = 2.2) {
    const dx = x - titanRoot.position.x;
    const dz = z - titanRoot.position.z;
    if (dx * dx + dz * dz < 0.01) return;
    const target = Math.atan2(dx, dz);
    let diff = target - state.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.facing += Math.sign(diff) * Math.min(Math.abs(diff), turnSpeed * dt);
    titanRoot.rotation.y = state.facing;
  }

  function moveForward(speed, dt) {
    const fx = Math.sin(state.facing);
    const fz = Math.cos(state.facing);
    const nx = titanRoot.position.x + fx * speed * dt;
    const nz = titanRoot.position.z + fz * speed * dt;
    const r = resolveWorld(nx, nz, TITAN_RADIUS, colliders, boundsRadius - 1.5);
    titanRoot.position.x = r.x;
    titanRoot.position.z = r.z;
  }

  function distToPlayer(playerPos) {
    return Math.hypot(playerPos.x - titanRoot.position.x, playerPos.z - titanRoot.position.z);
  }

  function startAttack(name, windup, active, recover, radius, damage) {
    state.phase = 'attack';
    state.attack = { name, windup, active, recover, radius, damage, t: 0, hit: false };
    state.hitPlayer = false;
    state.phaseT = 0;
    const clipMap = {
      stomp: 'stomp',
      smash: 'smash',
      grab: 'grab',
      roar: 'roar',
    };
    animator.play(clipMap[name] || 'roar');
  }

  function applyHit(amount, kind) {
    if (!state.alive) return false;
    state.hp = Math.max(0, state.hp - amount);
    if (kind === 'nape' || kind === 'leg') {
      state.phase = 'stagger';
      state.staggerT = kind === 'nape' ? 1.35 : 0.95;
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

  function update(dt, playerPos, playerRadius) {
    animator.update(dt);
    if (!state.alive) {
      clearTelegraph();
      return { damage: 0 };
    }

    let damage = 0;
    state.decisionCd -= dt;

    if (state.phase === 'stagger') {
      state.staggerT -= dt;
      clearTelegraph();
      if (state.staggerT <= 0) {
        state.phase = 'idle';
        animator.play('idle');
        state.decisionCd = 0.35;
      }
      return { damage: 0 };
    }

    if (state.phase === 'attack' && state.attack) {
      const a = state.attack;
      a.t += dt;
      const total = a.windup + a.active + a.recover;
      faceToward(playerPos.x, playerPos.z, dt, 1.2);

      const pulse = 1 + Math.sin(a.t * 16) * 0.05;
      let warning = null;
      if (a.t < a.windup) {
        const u = a.t / a.windup;
        const tx = titanRoot.position.x + Math.sin(state.facing) * (a.radius * 0.55);
        const tz = titanRoot.position.z + Math.cos(state.facing) * (a.radius * 0.55);
        setTelegraph(tx, tz, a.radius * (0.7 + u * 0.35) * pulse, 0.4 + u * 0.5);
        warning = WARN[a.name] || 'ATTACK';
      } else if (a.t < a.windup + a.active) {
        const tx = titanRoot.position.x + Math.sin(state.facing) * (a.radius * 0.55);
        const tz = titanRoot.position.z + Math.cos(state.facing) * (a.radius * 0.55);
        setTelegraph(tx, tz, a.radius * pulse, 0.85);
        warning = WARN[a.name] || 'ATTACK';
        if (!a.hit) {
          const hit =
            circlesOverlap(playerPos.x, playerPos.z, playerRadius, tx, tz, a.radius * 0.9) ||
            circlesOverlap(playerPos.x, playerPos.z, playerRadius, titanRoot.position.x, titanRoot.position.z, TITAN_RADIUS + 0.6);
          if (hit) {
            a.hit = true;
            damage = a.damage;
          }
        }
      } else {
        clearTelegraph();
      }

      if (a.t >= total) {
        state.attack = null;
        state.phase = 'idle';
        animator.play('idle');
        state.decisionCd = 0.4 + Math.random() * 0.4;
        warning = null;
      }
      return { damage, warning };
    }

    // Roam / chase
    const d = distToPlayer(playerPos);
    faceToward(playerPos.x, playerPos.z, dt, d < 10 ? 2.8 : 1.8);

    if (d < CHASE_RANGE) {
      if (d > STOMP_RANGE + 1.5) {
        if (animator.current !== 'run' && animator.current !== 'walk') {
          animator.play(d > 14 ? 'run' : 'walk');
        } else if (d > 14 && animator.current !== 'run') animator.play('run');
        else if (d <= 14 && d > STOMP_RANGE + 1.5 && animator.current !== 'walk') animator.play('walk');
        moveForward(d > 14 ? RUN_SPEED : WALK_SPEED, dt);
      } else if (animator.current === 'run' || animator.current === 'walk') {
        animator.play('idle');
      }
    } else if (animator.current !== 'idle' && animator.current !== 'look') {
      animator.play('look');
    }

    if (state.decisionCd <= 0 && d < ROAR_RANGE) {
      state.decisionCd = 1.15 + Math.random() * 0.7;
      const roll = Math.random();
      if (d < GRAB_RANGE && roll < 0.32) {
        startAttack('grab', 0.45, 0.35, 0.7, 4.2, 22);
      } else if (d < STOMP_RANGE && roll < 0.58) {
        startAttack('stomp', 0.55, 0.28, 0.55, 5.2, 28);
      } else if (d < SMASH_RANGE && roll < 0.82) {
        startAttack('smash', 0.5, 0.3, 0.65, 6.0, 32);
      } else if (d < 14 && roll > 0.88) {
        startAttack('roar', 0.35, 0.5, 0.6, 7.2, 12);
      } else {
        state.decisionCd = 0.5;
      }
    }

    glintMat.opacity = 0.55 + Math.sin(state.phaseT * 4) * 0.2;
    state.phaseT += dt;

    // Body contact hurts, but on a cooldown so it is not a per-frame drain.
    state.touchCd = Math.max(0, state.touchCd - dt);
    if (
      !state.attack &&
      state.touchCd <= 0 &&
      circlesOverlap(playerPos.x, playerPos.z, playerRadius, titanRoot.position.x, titanRoot.position.z, TITAN_RADIUS * 0.7)
    ) {
      damage = Math.max(damage, 6);
      state.touchCd = 1.05;
    }

    return { damage, warning: null };
  }

  function reset() {
    state.hp = TITAN_HP;
    state.alive = true;
    state.phase = 'idle';
    state.attack = null;
    state.staggerT = 0;
    state.decisionCd = 1;
    state.facing = 0;
    state.touchCd = 0;
    state.phaseT = 0;
    titanRoot.position.set(-2, 0, -2);
    titanRoot.rotation.y = 0.4;
    state.facing = 0.4;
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
  };
}
