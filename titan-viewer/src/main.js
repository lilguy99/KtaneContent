import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRiftTitan } from './titan.js';
import { createAnimator, CLIPS } from './animations.js';
import { createDistrictMap } from './map.js';
import { exportTitanGlb } from './exportGltf.js';
import { createGame } from './game.js';

const canvas = document.getElementById('scene');
const appEl = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12141a);
scene.fog = new THREE.FogExp2(0x12141a, 0.0027);

const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.12, 520);
camera.position.set(24, 16, 38);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 8;
controls.maxDistance = 260;
controls.target.set(0, 9.5, 0);
controls.maxPolarAngle = Math.PI * 0.82;
controls.minPolarAngle = 0.2;
controls.enabled = false;
controls.update();

const ambient = new THREE.AmbientLight(0x4a4552, 1.15);
scene.add(ambient);

const key = new THREE.DirectionalLight(0xffe4d4, 2.15);
key.position.set(12, 28, 16);
key.castShadow = true;
key.shadow.camera.near = 2;
key.shadow.camera.far = 280;
key.shadow.camera.left = -110;
key.shadow.camera.right = 110;
key.shadow.camera.top = 110;
key.shadow.camera.bottom = -40;
key.shadow.mapSize.set(4096, 4096);
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight(0x7a9ccc, 1.2);
rim.position.set(-9, 5, -7);
scene.add(rim);

const wallWash = new THREE.DirectionalLight(0xd2c4b4, 1.6);
wallWash.position.set(0, 28, -30);
scene.add(wallWash);

const backFill = new THREE.DirectionalLight(0x4a4050, 0.65);
backFill.position.set(2, 6, -8);
scene.add(backFill);

const fill = new THREE.PointLight(0xd47858, 36, 90, 2);
fill.position.set(0, 14, 18);
scene.add(fill);

const faceLight = new THREE.SpotLight(0xffd8c0, 42, 32, 0.32, 0.45, 1.4);
faceLight.position.set(4, 22, 14);
faceLight.target.position.set(0, 16.5, 0.8);
scene.add(faceLight);
scene.add(faceLight.target);

const underGlow = new THREE.PointLight(0x6a2818, 5.5, 14, 2);
underGlow.position.set(0, 0.5, 1.2);
scene.add(underGlow);

const map = createDistrictMap();
scene.add(map.root);
map.root.updateMatrixWorld(true);

const titanActors = map.spawns.titans.map((spawn) => {
  const { root, joints, bind } = createRiftTitan();
  root.position.set(spawn.x, 0, spawn.z);
  root.rotation.y = spawn.facing;
  scene.add(root);
  const animator = createAnimator(joints, bind);
  return { root, joints, bind, animator, spawn };
});
const animator = titanActors[0].animator;

// ——— Viewer animation UI ———
const buttonsEl = document.getElementById('anim-buttons');
const statusEl = document.getElementById('anim-status');
const buttonMap = new Map();

CLIPS.forEach((clip) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'anim-btn' + (clip.id === 'idle' ? ' active' : '');
  btn.textContent = clip.name;
  btn.dataset.id = clip.id;
  btn.addEventListener('click', () => {
    if (game.mode !== 'viewer') return;
    for (let i = 0; i < titanActors.length; i++) titanActors[i].animator.play(clip.id);
    setActive(clip.id);
  });
  buttonsEl.appendChild(btn);
  buttonMap.set(clip.id, btn);
});

function setActive(id) {
  buttonMap.forEach((btn, key) => {
    btn.classList.toggle('active', key === id);
  });
  const clip = CLIPS.find((c) => c.id === id);
  statusEl.textContent = clip ? `Playing: ${clip.name}` : id;
}

const ashCount = 120;
const ashGeo = new THREE.BufferGeometry();
const ashPos = new Float32Array(ashCount * 3);
for (let i = 0; i < ashCount; i++) {
  ashPos[i * 3] = (Math.random() - 0.5) * 180;
  ashPos[i * 3 + 1] = Math.random() * 24;
  ashPos[i * 3 + 2] = (Math.random() - 0.5) * 180;
}
ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
const ash = new THREE.Points(
  ashGeo,
  new THREE.PointsMaterial({
    color: 0xc4a080,
    size: 0.04,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  }),
);
scene.add(ash);

const game = createGame({
  scene,
  camera,
  titans: titanActors,
  colliders: map.colliders,
  occluders: map.occluders,
  boundsRadius: map.bounds.radius,
  spawns: map.spawns,
  streets: map.streets,
  ui: {
    root: appEl,
    modeBtn: document.getElementById('mode-toggle'),
    restartBtn: document.getElementById('restart-btn'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlaySub: document.getElementById('overlay-sub'),
    playerHpFill: document.getElementById('player-hp-fill'),
    titanHpFill: document.getElementById('titan-hp-fill'),
    playerHpText: document.getElementById('player-hp-text'),
    titanHpText: document.getElementById('titan-hp-text'),
    titanLabel: document.getElementById('titan-label'),
    dashCd: document.getElementById('dash-cd'),
    attackCd: document.getElementById('attack-cd'),
    callout: document.getElementById('callout'),
    onModeChange(mode) {
      const play = mode === 'play';
      controls.enabled = !play;
      if (!play) {
        for (let i = 0; i < titanActors.length; i++) titanActors[i].animator.play('idle');
        setActive('idle');
        camera.fov = 32;
        camera.updateProjectionMatrix();
        camera.position.set(55, 42, 92);
        controls.target.set(0, 8, 0);
        controls.update();
      }
    },
    controls: {
      canvas,
      stickEl: document.getElementById('stick'),
      stickKnobEl: document.getElementById('stick-knob'),
      lookZoneEl: document.getElementById('look-zone'),
      btnJump: document.getElementById('btn-jump'),
      btnDash: document.getElementById('btn-dash'),
      btnAttack: document.getElementById('btn-attack'),
    },
  },
});

const clock = new THREE.Clock();
let wasFinished = false;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (game.mode === 'play') {
    game.update(dt);
  } else {
    for (let i = 0; i < titanActors.length; i++) titanActors[i].animator.update(dt);
    if (animator.finished && !wasFinished) {
      const clip = CLIPS.find((c) => c.id === animator.current);
      if (clip && !clip.loop) statusEl.textContent = `Done: ${clip.name} (click another)`;
    }
    wasFinished = animator.finished;
    controls.update();
  }

  const pos = ash.geometry.attributes.position.array;
  for (let i = 0; i < ashCount; i++) {
    pos[i * 3 + 1] += 0.004 + (i % 5) * 0.0004;
    if (pos[i * 3 + 1] > 26) pos[i * 3 + 1] = 0;
  }
  ash.geometry.attributes.position.needsUpdate = true;

  fill.intensity = 14 + Math.sin(t * 1.35) * 2.2;
  faceLight.intensity = 26 + Math.sin(t * 1.1) * 3;

  renderer.render(scene, camera);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', onResize);

const exportBtn = document.getElementById('export-glb');
exportBtn?.addEventListener('click', async () => {
  exportBtn.disabled = true;
  exportBtn.textContent = 'Exporting…';
  try {
    const { arrayBuffer } = await exportTitanGlb();
    const blob = new Blob([arrayBuffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rift-titan.glb';
    a.click();
    URL.revokeObjectURL(url);
    exportBtn.textContent = 'Export GLB';
  } catch (err) {
    console.error(err);
    exportBtn.textContent = 'Export failed';
  }
  exportBtn.disabled = false;
});

// Prefer hiding virtual controls on fine-pointer desktops even if media queries disagree
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.getElementById('touch-ui')?.classList.add('desktop-hide');
}

animate();
