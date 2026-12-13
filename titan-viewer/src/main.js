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
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07070c);
scene.fog = new THREE.FogExp2(0x07070c, 0.024);

const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(8.8, 5.0, 15.8);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 4.5;
controls.maxDistance = 32;
controls.target.set(0, 4.0, 0);
controls.maxPolarAngle = Math.PI * 0.82;
controls.minPolarAngle = 0.2;
controls.update();

const ambient = new THREE.AmbientLight(0x2e2836, 0.6);
scene.add(ambient);

const key = new THREE.DirectionalLight(0xffe4d4, 2.15);
key.position.set(6.5, 12, 7);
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

const rim = new THREE.DirectionalLight(0x7a9ccc, 1.2);
rim.position.set(-9, 5, -7);
scene.add(rim);

const backFill = new THREE.DirectionalLight(0x4a4050, 0.65);
backFill.position.set(2, 6, -8);
scene.add(backFill);

const fill = new THREE.PointLight(0xd47858, 16, 32, 2);
fill.position.set(-2.8, 3.5, 5.5);
scene.add(fill);

// Face key — readable eyes / teeth
const faceLight = new THREE.SpotLight(0xffd8c0, 28, 18, 0.35, 0.45, 1.4);
faceLight.position.set(1.5, 8.2, 6.5);
faceLight.target.position.set(0, 6.6, 0.5);
scene.add(faceLight);
scene.add(faceLight.target);

const underGlow = new THREE.PointLight(0x6a2818, 5.5, 14, 2);
underGlow.position.set(0, 0.5, 1.2);
scene.add(underGlow);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(14, 64),
  new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.92, metalness: 0.08 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const ring = new THREE.Mesh(
  new THREE.RingGeometry(6.5, 13.5, 64),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.01;
scene.add(ring);

const { root: titan, breathParts } = createRiftTitan();
titan.position.y = 0.05;
scene.add(titan);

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
const headBaseY = 6.4;
const leftArmBase = { x: 0.28, z: 0.2 };
const rightArmBase = { x: 0.35, z: -0.26 };

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  const breath = Math.sin(t * 1.1) * 0.5 + 0.5;
  if (breathParts.chest) {
    breathParts.chest.scale.set(
      1.1 + breath * 0.035,
      1.35 + breath * 0.03,
      0.88 + breath * 0.028,
    );
  }
  if (breathParts.belly) {
    breathParts.belly.scale.set(1 + breath * 0.015, 1 + breath * 0.028, 1 + breath * 0.025);
  }

  breathParts.head.rotation.y = Math.sin(t * 0.32) * 0.045;
  breathParts.head.rotation.x = -0.06 + Math.sin(t * 0.55) * 0.02;
  breathParts.head.position.y = headBaseY + Math.sin(t * 1.1) * 0.03;

  breathParts.leftArm.rotation.z = leftArmBase.z + Math.sin(t * 0.65) * 0.04;
  breathParts.leftArm.rotation.x = leftArmBase.x + Math.sin(t * 0.5 + 0.4) * 0.035;
  breathParts.rightArm.rotation.z = rightArmBase.z + Math.sin(t * 0.65 + 1.1) * 0.045;
  breathParts.rightArm.rotation.x = rightArmBase.x + Math.sin(t * 0.5 + 1.5) * 0.04;

  titan.rotation.y = Math.sin(t * 0.2) * 0.035;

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
