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
  titanRoot,
  joints,
  animator,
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
  const titan = createTitanCombat(titanRoot, joints, animator, colliders, boundsRadius, scene, spawns.titan, streets);
  const controls = createControls(ui.controls);

  const cam = {
    yaw: 0,
    pitch: 0.28,
    dist: 16.5,
    desiredDist: 16.5,
  };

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
    titan.reset();
    cam.pitch = 0.28;
    cam.desiredDist = cam.dist;
    syncCamBehindPlayer();
    ui.overlay.hidden = true;
    ui.overlay.classList.remove('win', 'lose');
    bannerT = 0;
    shake = 0;
    ui.root.classList.remove('hurt');
    if (ui.callout) ui.callout.hidden = true;
    updateHud();
  }

  function updateHud() {
    const php = player.state.hp / player.state.maxHp;
    const thp = titan.state.hp / titan.state.maxHp;
    ui.playerHpFill.style.width = `${Math.max(0, php) * 100}%`;
    ui.titanHpFill.style.width = `${Math.max(0, thp) * 100}%`;
    ui.playerHpText.textContent = `${Math.ceil(player.state.hp)}`;
    ui.titanHpText.textContent = `${Math.ceil(titan.state.hp)}`;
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

  function titanCylinderLimit(pivot, dir, full) {
    const cx = titanRoot.position.x;
    const cz = titanRoot.position.z;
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
      const safe = rayLimit(_pivot, camera.position);
      const len = camera.position.distanceTo(_pivot);
      if (safe < len - 0.02 && len > 1e-4) {
        camera.position.lerpVectors(_pivot, camera.position, safe / len);
      }
      shake = Math.max(0, shake - dt);
    }

    _camTarget.copy(_pivot);
    camera.lookAt(_camTarget);
  }

  function tryPlayerHits() {
    const q = player.getStrikeQuery();
    if (!q || !titan.state.alive) return;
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
        break;
      }
    }
  }

  function update(dt) {
    if (mode !== 'play') return;

    const input = controls.sample();
    if (!ended) {
      player.setCircles([titan.getBodyCircle()]);
      player.update(dt, input, cam.yaw);
      updateCamera(dt, input.lookDX, input.lookDY);
      tryPlayerHits();

      const result = titan.update(
        dt,
        {
          x: scout.root.position.x,
          y: scout.root.position.y,
          z: scout.root.position.z,
        },
        scout.radius,
      );
      bannerT = Math.max(0, bannerT - dt);
      if (result.damage > 0 && player.takeDamage(result.damage)) {
        shake = Math.max(shake, 0.35);
        if (!result.warning) showBanner('Hit', 'hurt');
      }
      ui.root.classList.toggle('hurt', player.state.hurtT > 0);
      syncBanner(result.warning);

      if (!player.state.alive) {
        ended = 'lose';
        ui.overlay.hidden = false;
        ui.overlay.classList.add('lose');
        ui.overlayTitle.textContent = 'Game Over';
        ui.overlaySub.textContent = 'The Rift Titan crushed the scout.';
      } else if (!titan.state.alive) {
        ended = 'win';
        ui.overlay.hidden = false;
        ui.overlay.classList.add('win');
        ui.overlayTitle.textContent = 'Victory';
        ui.overlaySub.textContent = 'The titan falls. The district is quiet.';
      }
    } else {
      // Still allow look while overlay is up
      updateCamera(dt, input.lookDX, input.lookDY);
      titan.update(dt, scout.root.position, scout.radius);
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
    titan,
  };
}
