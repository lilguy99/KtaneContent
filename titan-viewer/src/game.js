import * as THREE from 'three';
import { createScout, createPlayerController } from './player.js';
import { createTitanCombat } from './titanAI.js';
import { createControls } from './controls.js';

const PLAY_FOV = 78;
const VIEWER_FOV = 32;
const CAM_MARGIN = 0.4;
const CAM_MIN_DIST = 0.2;
const TITAN_BODY_R = 3.1;
const TITAN_BODY_TOP = 16.5;

export function createGame({
  scene,
  camera,
  titans: titanActors,
  colliders,
  occluders = [],
  boundsRadius,
  spawns = { player: { x: 0, z: 22 }, titan: { x: 0, z: -12, facing: 0 } },
  streets = null,
  ui,
}) {
  const scout = createScout();
  scene.add(scout.root);
  const player = createPlayerController(scout, colliders, boundsRadius, spawns.player, spawns.titan);
  const strikeGate = { time: 0, quietUntil: 0 };
  const titans = titanActors.map((actor, order) =>
    createTitanCombat(
      actor.root,
      actor.joints,
      actor.animator,
      colliders,
      boundsRadius,
      scene,
      { ...actor.spawn, order },
      streets,
      strikeGate,
    ),
  );
  const titanRoots = titanActors.map((actor) => actor.root);
  const controls = createControls(ui.controls);
  const impacts = createImpacts(scene);
  let hudTitan = titans[0];

  const cam = {
    yaw: 0,
    pitch: 0.28,
    dist: 16.5,
    desiredDist: 16.5,
    kick: 0,
    kickDist: 0.28,
    dip: 0,
  };
  let hitStop = 0;

  const raycaster = new THREE.Raycaster();
  const _pivot = new THREE.Vector3();
  const _desired = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();

  function syncCamBehindPlayer() {
    cam.yaw = player.state.facing + Math.PI;
  }

  let mode = 'play'; // play | viewer
  let ended = null; // 'win' | 'lose' | null
  let shake = 0;
  let banner = '';
  let bannerKind = 'danger';
  let bannerT = 0;

  function showBanner(text, kind) {
    banner = text;
    bannerKind = kind;
    bannerT = 0.75;
  }

  function syncBanner(warning) {
    const el = ui.callout;
    if (!el) return;
    if (warning) {
      el.hidden = false;
      el.textContent = warning;
      el.className = 'callout danger';
      return;
    }
    if (bannerT > 0) {
      el.hidden = false;
      el.textContent = banner;
      el.className = `callout ${bannerKind}`;
      return;
    }
    el.hidden = true;
  }

  function applyPlayFov() {
    camera.fov = PLAY_FOV;
    camera.updateProjectionMatrix();
  }

  function applyViewerFov() {
    camera.fov = VIEWER_FOV;
    camera.updateProjectionMatrix();
  }

  function setMode(next) {
    mode = next;
    ui.root.classList.toggle('mode-play', mode === 'play');
    ui.root.classList.toggle('mode-viewer', mode === 'viewer');
    ui.modeBtn.textContent = mode === 'play' ? 'Viewer' : 'Play';
    if (mode === 'play') applyPlayFov();
    else {
      applyViewerFov();
      ui.root.classList.remove('hurt');
      if (ui.callout) ui.callout.hidden = true;
    }
  }

  ui.modeBtn.addEventListener('click', () => {
    setMode(mode === 'play' ? 'viewer' : 'play');
    ui.onModeChange?.(mode);
  });

  ui.restartBtn.addEventListener('click', () => {
    restart();
  });

  function restart() {
    ended = null;
    player.reset();
    strikeGate.time = 0;
    strikeGate.quietUntil = 0;
    for (let i = 0; i < titans.length; i++) titans[i].reset();
    hudTitan = titans[0];
    cam.pitch = 0.28;
    cam.desiredDist = cam.dist;
    cam.kick = 0;
    cam.dip = 0;
    hitStop = 0;
    for (let i = 0; i < impacts.length; i++) {
      impacts[i].t = 0;
      impacts[i].ring.visible = false;
      impacts[i].spark.visible = false;
    }
    syncCamBehindPlayer();
    ui.overlay.hidden = true;
    ui.overlay.classList.remove('win', 'lose');
    bannerT = 0;
    shake = 0;
    ui.root.classList.remove('hurt');
    if (ui.callout) ui.callout.hidden = true;
    updateHud();
  }

  function distToScout(titan) {
    const c = titan.getBodyCircle();
    const p = scout.root.position;
    return Math.hypot(c.x - p.x, c.z - p.z);
  }

  function shownTitan() {
    let nearest = null;
    let nearestD = Infinity;
    for (let i = 0; i < titans.length; i++) {
      if (!titans[i].state.alive) continue;
      const d = distToScout(titans[i]);
      if (d < nearestD) {
        nearestD = d;
        nearest = titans[i];
      }
    }
    if (!nearest) return hudTitan;
    if (!hudTitan.state.alive || nearestD + 4 < distToScout(hudTitan)) hudTitan = nearest;
    return hudTitan;
  }

  function updateHud() {
    const focus = shownTitan();
    const alive = titans.reduce((n, t) => n + (t.state.alive ? 1 : 0), 0);
    const php = player.state.hp / player.state.maxHp;
    const thp = focus.state.hp / focus.state.maxHp;
    ui.playerHpFill.style.width = `${Math.max(0, php) * 100}%`;
    ui.titanHpFill.style.width = `${Math.max(0, thp) * 100}%`;
    ui.playerHpText.textContent = `${Math.ceil(player.state.hp)}`;
    ui.titanHpText.textContent = `${Math.ceil(focus.state.hp)}`;
    if (ui.titanLabel) ui.titanLabel.textContent = alive > 1 ? `Titans ${alive}` : 'Rift Titan';
    ui.dashCd.style.opacity = player.dashReady ? '1' : '0.35';
    ui.attackCd.style.opacity = player.attackReady ? '1' : '0.35';
    ui.dashCd.style.setProperty('--cd', String(player.dashCdNorm));
    ui.attackCd.style.setProperty('--cd', String(player.attackCdNorm));
  }

  function rayLimit(pivot, desired) {
    _dir.copy(desired).sub(pivot);
    const full = _dir.length();
    if (full < 1e-4) return full;
    _dir.multiplyScalar(1 / full);
    let limit = full;
    if (occluders.length) {
      raycaster.set(pivot, _dir);
      raycaster.far = full;
      raycaster.near = 0.02;
      const hits = raycaster.intersectObjects(occluders, false);
      if (hits.length) limit = Math.min(limit, stopBefore(hits[0].distance, full));
    }
    limit = Math.min(limit, titanCylinderLimit(pivot, _dir, full));
    return limit;
  }

  function stopBefore(hitDist, full) {
    const room = hitDist - CAM_MARGIN;
    if (room >= CAM_MIN_DIST) return Math.min(full, room);
    return Math.min(full, Math.max(0.12, hitDist * 0.45));
  }

  function solidCameraLimit(pivot, desired) {
    const dx = desired.x - pivot.x;
    const dy = desired.y - pivot.y;
    const dz = desired.z - pivot.z;
    const full = Math.hypot(dx, dy, dz);
    if (full < 1e-4) return full;
    const margin = 0.5;
    const clearAt = (dist) => {
      const x = pivot.x + (dx / full) * dist;
      const y = pivot.y + (dy / full) * dist;
      const z = pivot.z + (dz / full) * dist;
      if (y > 9) return true;
      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        const nx = Math.max(box.minX, Math.min(x, box.maxX));
        const nz = Math.max(box.minZ, Math.min(z, box.maxZ));
        const gap = (x - nx) * (x - nx) + (z - nz) * (z - nz);
        if (gap < margin * margin) return false;
      }
      return true;
    };
    // The far end of the orbit can be in open air after the ray has already
    // passed through a block. Walk outward and stop at the first solid.
    const step = 0.4;
    let clear = 0.12;
    for (let d = 0.25; d <= full; d += step) {
      if (!clearAt(d)) return clear;
      clear = d;
    }
    return full;
  }

  function oneTitanCylinder(root, pivot, dir, full) {
    const cx = root.position.x;
    const cz = root.position.z;
    const ox = pivot.x - cx;
    const oz = pivot.z - cz;
    const dx = dir.x;
    const dz = dir.z;
    const a = dx * dx + dz * dz;
    const b = 2 * (ox * dx + oz * dz);
    const c = ox * ox + oz * oz - TITAN_BODY_R * TITAN_BODY_R;
    if (a < 1e-8) return full;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return full;
    const s = Math.sqrt(disc);
    const t1 = (-b - s) / (2 * a);
    const tEnter = t1 > 0.05 ? t1 : c < 0 ? 0.05 : full;
    if (tEnter >= full) return full;
    const y = pivot.y + dir.y * tEnter;
    if (y > TITAN_BODY_TOP || y < 0.2) return full;
    return stopBefore(tEnter, full);
  }

  function titanCylinderLimit(pivot, dir, full) {
    let limit = full;
    for (let i = 0; i < titanRoots.length; i++) {
      limit = Math.min(limit, oneTitanCylinder(titanRoots[i], pivot, dir, full));
    }
    return limit;
  }

  function updateCamera(dt, lookDX, lookDY) {
    // Camera sits at yaw around the scout. Dragging right decreases yaw so the
    // view turns right. Pitch up follows a downward drag. Movement uses this
    // same yaw, and the camera is placed on that ray immediately so it cannot
    // lag through a wall or disagree with WASD.
    cam.yaw -= lookDX * 0.0045;
    cam.pitch += lookDY * 0.0032;
    cam.pitch = Math.max(0.05, Math.min(1.15, cam.pitch));

    const target = scout.root.position;
    _pivot.set(target.x, target.y + scout.eyeHeight, target.z);

    const cosP = Math.cos(cam.pitch);
    const sinP = Math.sin(cam.pitch);
    _desired.set(
      _pivot.x + Math.sin(cam.yaw) * cam.dist * cosP,
      _pivot.y + 2.4 + sinP * cam.dist * 0.85,
      _pivot.z + Math.cos(cam.yaw) * cam.dist * cosP,
    );

    const allowed = Math.min(rayLimit(_pivot, _desired), solidCameraLimit(_pivot, _desired));
    const idealLen = _desired.distanceTo(_pivot);
    const targetDist = Math.min(idealLen, allowed);
    if (targetDist < cam.desiredDist) cam.desiredDist = targetDist;
    else cam.desiredDist += (targetDist - cam.desiredDist) * (1 - Math.exp(-6 * dt));

    const scale = idealLen > 1e-4 ? cam.desiredDist / idealLen : 1;
    camera.position.set(
      _pivot.x + (_desired.x - _pivot.x) * scale,
      _pivot.y + (_desired.y - _pivot.y) * scale,
      _pivot.z + (_desired.z - _pivot.z) * scale,
    );
    if (shake > 0 && cam.desiredDist > 5) {
      const mag = Math.min(0.06, shake * 0.15);
      camera.position.x += (Math.random() - 0.5) * mag;
      camera.position.y += (Math.random() - 0.5) * mag * 0.4;
      shake = Math.max(0, shake - dt);
    }

    if (player.state.landPulse > 0) {
      cam.dip = Math.max(cam.dip, 1);
      player.state.landPulse = 0;
    }
    if (cam.kick > 0 || cam.dip > 0) {
      const awayX = camera.position.x - _pivot.x;
      const awayY = camera.position.y - _pivot.y;
      const awayZ = camera.position.z - _pivot.z;
      const awayLen = Math.hypot(awayX, awayY, awayZ) || 1;
      camera.position.x += (awayX / awayLen) * cam.kick * cam.kickDist;
      camera.position.y += (awayY / awayLen) * cam.kick * cam.kickDist * 0.35 + cam.kick * 0.12;
      camera.position.z += (awayZ / awayLen) * cam.kick * cam.kickDist;
      camera.position.y -= cam.dip * 0.42;
      if (camera.position.y < 0.35) camera.position.y = 0.35;
      cam.kick = Math.max(0, cam.kick - dt * 4.8);
      cam.dip = Math.max(0, cam.dip - dt * 5.2);
    }
    const safe = rayLimit(_pivot, camera.position);
    const placed = Math.min(safe, solidCameraLimit(_pivot, camera.position));
    const len = camera.position.distanceTo(_pivot);
    if (placed < len - 0.02 && len > 1e-4) {
      camera.position.lerpVectors(_pivot, camera.position, placed / len);
    }

    _camTarget.copy(_pivot);
    camera.lookAt(_camTarget);
  }

  function tryPlayerHits() {
    const q = player.getStrikeQuery();
    if (!q) return null;
    const order = titans
      .map((titan, index) => ({ titan, index, d: distToScout(titan) }))
      .filter((entry) => entry.titan.state.alive)
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < order.length; i++) {
      const titan = order[i].titan;
      const spots = titan.getWeakSpots();
      const tests = [
        { kind: 'nape', spot: spots.nape, needAerial: true, minHeight: 8.5, ySlack: 2.1 },
        { kind: 'leg', spot: spots.legL, needAerial: false, ySlack: 1.8 },
        { kind: 'leg', spot: spots.legR, needAerial: false, ySlack: 1.8 },
        { kind: 'body', spot: spots.body, needAerial: false, ySlack: 3.5 },
      ];
      for (const t of tests) {
        if (t.needAerial && !q.aerial) continue;
        if (t.minHeight != null && q.playerY < t.minHeight) continue;
        const dx = q.x - t.spot.x;
        const dy = (q.y - t.spot.y) / t.ySlack;
        const dz = q.z - t.spot.z;
        const r = q.radius + t.spot.radius;
        if (dx * dx + dy * dy + dz * dz <= r * r) {
          let dmg = q.damage;
          if (t.kind === 'nape') dmg *= 1.75;
          if (t.kind === 'leg') dmg *= 1.25;
          titan.applyHit(dmg, t.kind);
          player.markHit();
          const label = t.kind === 'nape' ? 'Nape cut' : t.kind === 'leg' ? 'Leg cut' : 'Hit';
          showBanner(label, 'good');
          if (t.kind === 'nape') bannerT = 1.15;
          return { kind: t.kind, x: t.spot.x, y: t.spot.y, z: t.spot.z };
        }
      }
    }
    return null;
  }

  function feelHit(hit) {
    if (!hit) return;
    if (hit.kind === 'nape') {
      hitStop = 0.085;
      cam.kick = 1;
      cam.kickDist = 0.7;
    } else if (hit.kind === 'leg') {
      hitStop = 0.05;
      cam.kick = 0.72;
      cam.kickDist = 0.4;
    } else {
      hitStop = 0.04;
      cam.kick = 0.48;
      cam.kickDist = 0.26;
    }
    spawnImpact(impacts, hit.x, hit.y, hit.z, hit.kind);
  }

  function syncTitanNeighbors() {
    for (let i = 0; i < titans.length; i++) {
      const circles = [];
      for (let j = 0; j < titans.length; j++) {
        if (i === j) continue;
        const c = titans[j].getBodyCircle();
        circles.push({ x: c.x, z: c.z, r: titans[j].radius });
      }
      titans[i].setNeighbors(circles);
    }
  }

  function stepTitans(dt) {
    strikeGate.time += dt;
    syncTitanNeighbors();
    const playerPos = {
      x: scout.root.position.x,
      y: scout.root.position.y,
      z: scout.root.position.z,
    };
    const ordered = titans
      .map((titan, index) => ({ titan, index, d: distToScout(titan) }))
      .sort((a, b) => a.d - b.d);
    let damage = 0;
    let warning = null;
    for (let i = 0; i < ordered.length; i++) {
      const result = ordered[i].titan.update(dt, playerPos, scout.radius);
      if (result.damage > 0) damage += result.damage;
      if (result.warning) warning = result.warning;
    }
    return { damage, warning };
  }

  function update(dt) {
    if (mode !== 'play') return;

    const input = controls.sample();
    const scoutDt = hitStop > 0 ? 0 : dt;
    if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
    updateImpacts(impacts, dt);

    if (!ended) {
      player.setCircles(titans.map((titan) => titan.getBodyCircle()));
      player.update(scoutDt, input, cam.yaw);
      feelHit(tryPlayerHits());
      updateCamera(dt, input.lookDX, input.lookDY);

      const result = stepTitans(dt);
      bannerT = Math.max(0, bannerT - dt);
      if (result.damage > 0 && player.takeDamage(result.damage)) {
        shake = Math.max(shake, 0.35);
        if (!result.warning) showBanner('Hit', 'hurt');
      }
      ui.root.classList.toggle('hurt', player.state.hurtT > 0);
      syncBanner(result.warning);

      const anyAlive = titans.some((titan) => titan.state.alive);
      if (!player.state.alive) {
        ended = 'lose';
        ui.overlay.hidden = false;
        ui.overlay.classList.add('lose');
        ui.overlayTitle.textContent = 'Game Over';
        ui.overlaySub.textContent = 'The Rift Titans crushed the scout.';
      } else if (!anyAlive) {
        ended = 'win';
        ui.overlay.hidden = false;
        ui.overlay.classList.add('win');
        ui.overlayTitle.textContent = 'Victory';
        ui.overlaySub.textContent = 'The titans fall. The district is quiet.';
      }
    } else {
      // Still allow look while overlay is up
      updateCamera(dt, input.lookDX, input.lookDY);
      stepTitans(dt);
      ui.root.classList.remove('hurt');
      if (ui.callout) ui.callout.hidden = true;
    }

    updateHud();
  }

  setMode('play');
  restart();

  return {
    update,
    get mode() {
      return mode;
    },
    setMode,
    restart,
    player,
    titan: titans[0],
    titans,
  };
}

function createImpacts(scene) {
  const pool = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff2e0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.42, 28), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffe6c8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), sparkMat);
    spark.visible = false;
    scene.add(spark);
    pool.push({ ring, mat, spark, sparkMat, t: 0, life: 0.22, kind: 'body' });
  }
  return pool;
}

function spawnImpact(pool, x, y, z, kind) {
  let slot = pool[0];
  for (let i = 0; i < pool.length; i++) {
    if (pool[i].t <= 0) {
      slot = pool[i];
      break;
    }
  }
  slot.kind = kind;
  slot.life = kind === 'nape' ? 0.34 : 0.2;
  slot.t = slot.life;
  slot.ring.visible = true;
  slot.spark.visible = true;
  slot.ring.position.set(x, Math.max(0.2, y * 0.15 + 0.2), z);
  slot.spark.position.set(x, y, z);
  const color = kind === 'nape' ? 0xfff3c4 : kind === 'leg' ? 0xffc48a : 0xffefe4;
  slot.mat.color.setHex(color);
  slot.sparkMat.color.setHex(kind === 'nape' ? 0xfff6d2 : 0xffd2b0);
  slot.ring.scale.setScalar(0.4);
  slot.spark.scale.setScalar(kind === 'nape' ? 1.6 : 0.8);
}

function updateImpacts(pool, dt) {
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    if (p.t <= 0) continue;
    p.t = Math.max(0, p.t - dt);
    const u = 1 - p.t / p.life;
    const spread = p.kind === 'nape' ? 2.2 + u * 4.2 : 0.8 + u * 1.8;
    p.ring.scale.setScalar(spread);
    p.mat.opacity = (1 - u) * (p.kind === 'nape' ? 0.95 : 0.65);
    p.spark.scale.setScalar((1 - u) * (p.kind === 'nape' ? 2.4 : 1.1));
    p.sparkMat.opacity = (1 - u) * 0.9;
    if (p.t <= 0) {
      p.ring.visible = false;
      p.spark.visible = false;
    }
  }
}
