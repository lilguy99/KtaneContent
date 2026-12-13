import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRiftTitan } from './titan.js';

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
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06060a);
scene.fog = new THREE.FogExp2(0x06060a, 0.028);

const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(9.2, 5.2, 16.5);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 5;
controls.maxDistance = 32;
controls.target.set(0, 4.1, 0);
controls.maxPolarAngle = Math.PI * 0.82;
controls.minPolarAngle = 0.2;
controls.update();

// ——— Lighting (dark / dramatic) ———
const ambient = new THREE.AmbientLight(0x2a2430, 0.55);
scene.add(ambient);

const key = new THREE.DirectionalLight(0xffe0cc, 2.0);
key.position.set(7, 13, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1;
key.shadow.camera.far = 45;
key.shadow.camera.left = -12;
key.shadow.camera.right = 12;
key.shadow.camera.top = 14;
key.shadow.camera.bottom = -4;
key.shadow.bias = -0.0004;
scene.add(key);

const rim = new THREE.DirectionalLight(0x7a9ccc, 1.15);
rim.position.set(-9, 5, -7);
scene.add(rim);

const backFill = new THREE.DirectionalLight(0x443848, 0.55);
backFill.position.set(2, 6, -8);
scene.add(backFill);

const fill = new THREE.PointLight(0xd46848, 14, 30, 2);
fill.position.set(-3, 3.2, 5);
scene.add(fill);

const underGlow = new THREE.PointLight(0x6a2818, 6, 14, 2);
underGlow.position.set(0, 0.5, 1.2);
scene.add(underGlow);

// Ground disc (void platform)
const groundGeo = new THREE.CircleGeometry(14, 64);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x0c0c10,
  roughness: 0.92,
  metalness: 0.08,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Soft vignette ring
const ring = new THREE.Mesh(
  new THREE.RingGeometry(6.5, 13.5, 64),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.01;
scene.add(ring);

const { root: titan, breathParts } = createRiftTitan();
titan.scale.setScalar(1.0);
titan.position.y = 0.05;
scene.add(titan);

// Particle ash / dust for atmosphere
const ashCount = 120;
const ashGeo = new THREE.BufferGeometry();
const ashPos = new Float32Array(ashCount * 3);
for (let i = 0; i < ashCount; i++) {
  ashPos[i * 3] = (Math.random() - 0.5) * 16;
  ashPos[i * 3 + 1] = Math.random() * 10;
  ashPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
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

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Breathing / idle sway
  const breath = Math.sin(t * 1.15) * 0.5 + 0.5;
  if (breathParts.chest) {
    breathParts.chest.scale.set(1.0 + breath * 0.035, 1.55 + breath * 0.03, 0.78 + breath * 0.028);
  }
  breathParts.head.rotation.y = Math.sin(t * 0.35) * 0.04;
  breathParts.head.position.y = 6.85 + Math.sin(t * 1.15) * 0.028;
  breathParts.leftArm.rotation.z = 0.55 + Math.sin(t * 0.7) * 0.03;
  breathParts.rightArm.rotation.z = -0.62 + Math.sin(t * 0.7 + 1.2) * 0.035;
  titan.rotation.y = Math.sin(t * 0.22) * 0.03;

  // Drift ash upward
  const pos = ash.geometry.attributes.position.array;
  for (let i = 0; i < ashCount; i++) {
    pos[i * 3 + 1] += 0.004 + (i % 5) * 0.0004;
    if (pos[i * 3 + 1] > 10) pos[i * 3 + 1] = 0;
  }
  ash.geometry.attributes.position.needsUpdate = true;

  // Subtle light pulse
  fill.intensity = 12 + Math.sin(t * 1.4) * 2.5;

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
