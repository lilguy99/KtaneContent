import * as THREE from 'three';
import { createScout, createPlayerController } from './player.js';
import { createTitanCombat } from './titanAI.js';
import { createControls } from './controls.js';

const PLAY_FOV = 78;
const VIEWER_FOV = 32;
const CAM_MARGIN = 0.45;
const CAM_MIN_DIST = 1.6;

export function createGame({
  scene,
  camera,
  titanRoot,
  joints,
  animator,
  colliders,
  occluders = [],
  boundsRadius,
  ui,
}) {
  const scout = createScout();
  scene.add(scout.root);
  const player = createPlayerController(scout, colliders, boundsRadius);
  const titan = createTitanCombat(titanRoot, joints, animator, colliders, boundsRadius, scene);
  const controls = createControls(ui.controls);

  const cam = {
    yaw: 0,
    pitch: 0.32,
    dist: 11.5,
    desiredDist: 11.5,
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
    cam.pitch = 0.32;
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

  function occludedCameraDistance(pivot, desired) {
    _dir.copy(desired).sub(pivot);
    const full = _dir.length();
    if (full < 1e-4 || !occluders.length) return full;
    _dir.multiplyScalar(1 / full);
    raycaster.set(pivot, _dir);
    raycaster.far = full;
    raycaster.near = 0.05;
    const hits = raycaster.intersectObjects(occluders, false);
    if (!hits.length) return full;
    const hit = hits[0];
    return Math.max(CAM_MIN_DIST, hit.distance - CAM_MARGIN);
  }

  function updateCamera(dt, lookDX, lookDY) {
    // Orbit: cam = target + (sin(yaw)*d, sin(pitch)*d, cos(yaw)*d).
    // Increasing yaw moves the camera position to the right, which turns the
    // look direction LEFT — so drag-right must decrease yaw.
    cam.yaw -= lookDX * 0.005;
    // Increasing pitch raises the camera (look more down). Drag down = +lookDY
    // should look down → increase pitch.
    cam.pitch += lookDY * 0.0035;
    cam.pitch = Math.max(-0.05, Math.min(1.25, cam.pitch));

    const target = scout.root.position;
    _pivot.set(target.x, target.y + scout.eyeHeight, target.z);

    const cosP = Math.cos(cam.pitch);
    const sinP = Math.sin(cam.pitch);
    _desired.set(
      _pivot.x + Math.sin(cam.yaw) * cam.dist * cosP,
      _pivot.y + 2.2 + sinP * cam.dist * 0.95,
      _pivot.z + Math.cos(cam.yaw) * cam.dist * cosP,
    );

    const blocked = occludedCameraDistance(_pivot, _desired);
    const idealLen = _desired.distanceTo(_pivot);
    const targetDist = Math.min(idealLen, blocked);
    // Smoothly pull in when blocked; ease back out a bit slower
    const pullAlpha = 1 - Math.exp(-(blocked < cam.desiredDist ? 18 : 8) * dt);
    cam.desiredDist += (targetDist - cam.desiredDist) * pullAlpha;

    const scale = idealLen > 1e-4 ? cam.desiredDist / idealLen : 1;
    const cx = _pivot.x + (_desired.x - _pivot.x) * scale;
    const cy = _pivot.y + (_desired.y - _pivot.y) * scale;
    const cz = _pivot.z + (_desired.z - _pivot.z) * scale;

    const alpha = 1 - Math.exp(-10 * dt);
    camera.position.x += (cx - camera.position.x) * alpha;
    camera.position.y += (cy - camera.position.y) * alpha;
    camera.position.z += (cz - camera.position.z) * alpha;
    if (shake > 0) {
      const mag = Math.min(0.08, shake * 0.2);
      camera.position.x += (Math.random() - 0.5) * mag;
      camera.position.y += (Math.random() - 0.5) * mag * 0.45;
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
      { kind: 'nape', spot: spots.nape, needAerial: true, minHeight: 2.8, ySlack: 3.4 },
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
