import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRiftTitan } from './titan.js';
import { createAnimator, CLIPS } from './animations.js';
import { createDistrictMap } from './map.js';

const canvas = document.getElementById('scene');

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
scene.fog = new THREE.FogExp2(0x12141a, 0.012);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 180);
camera.position.set(12.5, 8.4, 20);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 5;
controls.maxDistance = 55;
controls.target.set(0, 3.4, 0);
controls.maxPolarAngle = Math.PI * 0.82;
controls.minPolarAngle = 0.2;
controls.update();

const ambient = new THREE.AmbientLight(0x3a3644, 0.85);
scene.add(ambient);

const key = new THREE.DirectionalLight(0xffe4d4, 2.15);
key.position.set(6.5, 12, 7);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1;
key.shadow.camera.far = 80;
key.shadow.camera.left = -28;
key.shadow.camera.right = 28;
key.shadow.camera.top = 24;
key.shadow.camera.bottom = -8;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight(0x7a9ccc, 1.2);
rim.position.set(-9, 5, -7);
scene.add(rim);

const wallWash = new THREE.DirectionalLight(0xc8b8a8, 1.35);
wallWash.position.set(4, 14, -22);
scene.add(wallWash);

const backFill = new THREE.DirectionalLight(0x4a4050, 0.65);
backFill.position.set(2, 6, -8);
scene.add(backFill);

const fill = new THREE.PointLight(0xd47858, 16, 32, 2);
fill.position.set(-2.8, 3.5, 5.5);
scene.add(fill);

const faceLight = new THREE.SpotLight(0xffd8c0, 28, 18, 0.35, 0.45, 1.4);
faceLight.position.set(1.5, 8.2, 6.5);
faceLight.target.position.set(0, 6.6, 0.5);
scene.add(faceLight);
scene.add(faceLight.target);

const underGlow = new THREE.PointLight(0x6a2818, 5.5, 14, 2);
underGlow.position.set(0, 0.5, 1.2);
scene.add(underGlow);

scene.add(createDistrictMap());

const { root: titan, joints, bind } = createRiftTitan();
titan.position.y = 0.05;
scene.add(titan);

const animator = createAnimator(joints, bind);

// ——— Animation UI ———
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
    animator.play(clip.id);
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
  ashPos[i * 3] = (Math.random() - 0.5) * 36;
  ashPos[i * 3 + 1] = Math.random() * 14;
  ashPos[i * 3 + 2] = (Math.random() - 0.5) * 36;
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

const clock = new THREE.Clock();
let wasFinished = false;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  animator.update(dt);

  // One-shots hold final pose; status notes when done
  if (animator.finished && !wasFinished) {
    const clip = CLIPS.find((c) => c.id === animator.current);
    if (clip && !clip.loop) {
      statusEl.textContent = `Done: ${clip.name} (click another)`;
    }
  }
  wasFinished = animator.finished;

  const pos = ash.geometry.attributes.position.array;
  for (let i = 0; i < ashCount; i++) {
    pos[i * 3 + 1] += 0.004 + (i % 5) * 0.0004;
    if (pos[i * 3 + 1] > 10) pos[i * 3 + 1] = 0;
  }
  ash.geometry.attributes.position.needsUpdate = true;

  fill.intensity = 14 + Math.sin(t * 1.35) * 2.2;
  faceLight.intensity = 26 + Math.sin(t * 1.1) * 3;

  controls.update();
  renderer.render(scene, camera);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', onResize);
animate();
