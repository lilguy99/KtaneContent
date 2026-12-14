import * as THREE from 'three';
import { createScout, createPlayerController } from './player.js';
import { createTitanCombat } from './titanAI.js';
import { createControls } from './controls.js';

export function createGame({
  scene,
  camera,
  titanRoot,
  joints,
  animator,
  colliders,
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
  };

  function syncCamBehindPlayer() {
    cam.yaw = player.state.facing + Math.PI;
  }

  let mode = 'play'; // play | viewer
  let ended = null; // 'win' | 'lose' | null

  function setMode(next) {
    mode = next;
    ui.root.classList.toggle('mode-play', mode === 'play');
    ui.root.classList.toggle('mode-viewer', mode === 'viewer');
    ui.modeBtn.textContent = mode === 'play' ? 'Viewer' : 'Play';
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
    syncCamBehindPlayer();
    ui.overlay.hidden = true;
    ui.overlay.classList.remove('win', 'lose');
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

  const _camTarget = new THREE.Vector3();
  function updateCamera(dt, lookDX, lookDY) {
    // Drag right → yaw increases → orbit clockwise → look right (standard TPS)
    cam.yaw += lookDX * 0.005;
    // Drag up (negative DY) raises view / lowers pitch offset
    cam.pitch -= lookDY * 0.0035;
    cam.pitch = Math.max(-0.05, Math.min(1.25, cam.pitch));

    const target = scout.root.position;
    const cx = target.x + Math.sin(cam.yaw) * cam.dist * Math.cos(cam.pitch);
    const cy = target.y + scout.eyeHeight + 2.2 + Math.sin(cam.pitch) * cam.dist * 0.95;
    const cz = target.z + Math.cos(cam.yaw) * cam.dist * Math.cos(cam.pitch);
    const alpha = 1 - Math.exp(-10 * dt);
    camera.position.x += (cx - camera.position.x) * alpha;
    camera.position.y += (cy - camera.position.y) * alpha;
    camera.position.z += (cz - camera.position.z) * alpha;
    _camTarget.set(target.x, target.y + scout.eyeHeight, target.z);
    camera.lookAt(_camTarget);
  }

  function tryPlayerHits() {
    const q = player.getStrikeQuery();
    if (!q || !titan.state.alive) return;
    const spots = titan.getWeakSpots();
    const tests = [
      { kind: 'nape', spot: spots.nape, needAerial: true, ySlack: 2.5 },
      { kind: 'leg', spot: spots.legL, needAerial: false, ySlack: 1.8 },
      { kind: 'leg', spot: spots.legR, needAerial: false, ySlack: 1.8 },
      { kind: 'body', spot: spots.body, needAerial: false, ySlack: 3.5 },
    ];
    for (const t of tests) {
      if (t.needAerial && !q.aerial) continue;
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
      if (result.damage > 0) player.takeDamage(result.damage);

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
