import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createRiftTitan, resetToBind } from './titan.js';
import { CLIPS, clipBakeDuration, createAnimator } from './animations.js';

const FPS = 30;

function collectNodes(joints) {
  const nodes = [
    joints.root,
    joints.hips,
    joints.torso,
    joints.neck,
    joints.head,
    joints.chest,
    joints.belly,
    joints.L.shoulder,
    joints.L.upper,
    joints.L.forearm,
    joints.L.hand,
    joints.L.thigh,
    joints.L.shin,
    joints.L.foot,
    joints.R.shoulder,
    joints.R.upper,
    joints.R.forearm,
    joints.R.hand,
    joints.R.thigh,
    joints.R.shin,
    joints.R.foot,
  ];
  if (joints.hair) {
    nodes.push(joints.hair.root, joints.hair.left, joints.hair.right, joints.hair.tail);
  }
  return nodes.filter((n) => n && n.name);
}

function pushQuat(out, q, prev) {
  let { x, y, z, w } = q;
  if (prev) {
    const dot = x * prev[0] + y * prev[1] + z * prev[2] + w * prev[3];
    if (dot < 0) {
      x = -x;
      y = -y;
      z = -z;
      w = -w;
    }
  }
  out.push(x, y, z, w);
  return [x, y, z, w];
}

function bakeClip(joints, bind, clip, fps = FPS) {
  const duration = clipBakeDuration(clip);
  const frames = Math.max(2, Math.round(duration * fps) + 1);
  const dt = duration / (frames - 1);
  const nodes = collectNodes(joints);
  const times = [];
  const channels = nodes.map((n) => ({
    node: n,
    pos: [],
    quat: [],
    scl: [],
    prevQ: null,
  }));

  const animator = createAnimator(joints, bind);
  animator.play(clip.id);

  for (let i = 0; i < frames; i++) {
    animator.update(i === 0 ? 0 : dt);
    times.push(Number((i * dt).toFixed(5)));
    joints.root.updateMatrixWorld(true);
    for (const ch of channels) {
      const n = ch.node;
      ch.pos.push(n.position.x, n.position.y, n.position.z);
      ch.prevQ = pushQuat(ch.quat, n.quaternion, ch.prevQ);
      ch.scl.push(n.scale.x, n.scale.y, n.scale.z);
    }
  }

  resetToBind(joints, bind);

  const tracks = [];
  for (const ch of channels) {
    const name = ch.node.name;
    tracks.push(new THREE.VectorKeyframeTrack(`${name}.position`, times, ch.pos));
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, ch.quat));
    tracks.push(new THREE.VectorKeyframeTrack(`${name}.scale`, times, ch.scl));
  }

  const threeClip = new THREE.AnimationClip(clip.name, duration, tracks);
  return { clip: threeClip, duration, frames };
}

export function bakeAllClips(joints, bind, fps = FPS) {
  const baked = [];
  const failed = [];
  for (const def of CLIPS) {
    try {
      const result = bakeClip(joints, bind, def, fps);
      if (!result.clip.tracks.length) {
        failed.push({ name: def.name, reason: 'no tracks' });
      } else {
        baked.push({ def, ...result });
      }
    } catch (err) {
      failed.push({ name: def.name, reason: err.message || String(err) });
    }
  }
  return { baked, failed };
}

export async function exportTitanGlb() {
  const { root, joints, bind } = createRiftTitan();
  const { baked, failed } = bakeAllClips(joints, bind);
  resetToBind(joints, bind);
  root.updateMatrixWorld(true);

  const exporter = new GLTFExporter();
  const animations = baked.map((b) => b.clip);
  const arrayBuffer = await exporter.parseAsync(root, {
    binary: true,
    animations,
    onlyVisible: true,
  });

  return {
    arrayBuffer,
    baked: baked.map((b) => ({
      id: b.def.id,
      name: b.def.name,
      loop: b.def.loop,
      duration: b.duration,
      frames: b.frames,
    })),
    failed,
    includedHair: Boolean(joints.hair),
    includedMap: false,
  };
}
