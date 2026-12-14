import { resetToBind } from './titan.js';
import { ATTACKS, attackLength } from './attackTiming.js';

/** Clip catalog shown in the UI */
export const CLIPS = [
  { id: 'idle', name: 'Idle', loop: true },
  { id: 'walk', name: 'Walk', loop: true },
  { id: 'run', name: 'Run / Charge', loop: true },
  { id: 'roar', name: 'Roar', loop: false, duration: attackLength(ATTACKS.roar) },
  { id: 'grab', name: 'Grab / Reach', loop: false, duration: attackLength(ATTACKS.grab) },
  { id: 'smash', name: 'Smash', loop: false, duration: attackLength(ATTACKS.smash) },
  { id: 'stomp', name: 'Stomp', loop: false, duration: attackLength(ATTACKS.stomp) },
  { id: 'look', name: 'Look Around', loop: true },
  { id: 'stagger', name: 'Hit / Stagger', loop: false, duration: 1.25 },
  { id: 'death', name: 'Death', loop: false, duration: 2.4 },
];

/** Seconds to sample when baking a clip to glTF. One-shots use `duration`. */
export function clipBakeDuration(clip) {
  if (clip.duration != null) return clip.duration;
  switch (clip.id) {
    case 'idle':
      return 4;
    case 'walk':
      return (Math.PI * 2) / 2.4;
    case 'run':
      return (Math.PI * 2) / 4.2;
    case 'look':
      return (Math.PI * 2) / 0.55;
    default:
      return 2;
  }
}

export function createAnimator(joints, bind) {
  let current = 'idle';
  let time = 0;
  let finished = false;
  let posed = false;
  let fromPose = null;
  let blend = 1;

  const api = {
    list: CLIPS,
    get current() {
      return current;
    },
    get finished() {
      return finished;
    },
    play(id) {
      if (!CLIPS.find((c) => c.id === id)) return;
      if (posed) {
        fromPose = capturePose(joints);
        blend = 0;
      }
      current = id;
      time = 0;
      finished = false;
      if (!posed) resetToBind(joints, bind);
    },
    update(dt) {
      const clip = CLIPS.find((c) => c.id === current) || CLIPS[0];
      time += dt;
      if (!clip.loop && clip.duration != null && time >= clip.duration) {
        time = clip.duration;
        finished = true;
      }
      resetToBind(joints, bind);
      const drivers = DRIVERS[current] || DRIVERS.idle;
      drivers(joints, bind, time, clip);
      if (blend < 1 && fromPose) {
        blend = Math.min(1, blend + dt / 0.18);
        blendPose(joints, fromPose, smoothstep(blend));
      }
      posed = true;
    },
  };

  api.play('idle');
  return api;
}

/* ───────── helpers ───────── */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function pulse(t, start, end) {
  if (t < start || t > end) return 0;
  const u = (t - start) / (end - start);
  return Math.sin(u * Math.PI);
}

function applyBindRot(obj, b, ox = 0, oy = 0, oz = 0) {
  obj.rotation.set(b.rx + ox, b.ry + oy, b.rz + oz);
}

function poseTargets(joints) {
  const list = [
    ['root', joints.root],
    ['hips', joints.hips],
    ['torso', joints.torso],
    ['neck', joints.neck],
    ['head', joints.head],
  ];
  for (const side of ['L', 'R']) {
    for (const key of ['shoulder', 'upper', 'forearm', 'hand', 'thigh', 'shin', 'foot']) {
      list.push([`${side}.${key}`, joints[side][key]]);
    }
  }
  if (joints.hair) {
    list.push(
      ['hair', joints.hair.root],
      ['hairL', joints.hair.left],
      ['hairR', joints.hair.right],
      ['hairT', joints.hair.tail],
    );
  }
  if (joints.chest) list.push(['chest', joints.chest]);
  if (joints.belly) list.push(['belly', joints.belly]);
  return list;
}

function capturePose(joints) {
  const pose = {};
  for (const [key, obj] of poseTargets(joints)) {
    pose[key] = {
      px: obj.position.x,
      py: obj.position.y,
      pz: obj.position.z,
      rx: obj.rotation.x,
      ry: obj.rotation.y,
      rz: obj.rotation.z,
      sx: obj.scale.x,
      sy: obj.scale.y,
      sz: obj.scale.z,
    };
  }
  return pose;
}

function blendPose(joints, from, alpha) {
  for (const [key, obj] of poseTargets(joints)) {
    const a = from[key];
    if (!a) continue;
    if (key === 'root') {
      // Keep gameplay position and yaw. Blend only the animated lean/roll.
      obj.rotation.x = a.rx + (obj.rotation.x - a.rx) * alpha;
      obj.rotation.z = a.rz + (obj.rotation.z - a.rz) * alpha;
      continue;
    }
    obj.position.set(
      a.px + (obj.position.x - a.px) * alpha,
      a.py + (obj.position.y - a.py) * alpha,
      a.pz + (obj.position.z - a.pz) * alpha,
    );
    obj.rotation.set(
      a.rx + (obj.rotation.x - a.rx) * alpha,
      a.ry + (obj.rotation.y - a.ry) * alpha,
      a.rz + (obj.rotation.z - a.rz) * alpha,
    );
    obj.scale.set(
      a.sx + (obj.scale.x - a.sx) * alpha,
      a.sy + (obj.scale.y - a.sy) * alpha,
      a.sz + (obj.scale.z - a.sz) * alpha,
    );
  }
}

/**
 * Humanoid arm pose added on top of the bind.
 * +pitch swings the arm forward (+Z). +raise lifts it out and up.
 * +flex bends the elbow forward. Signs are mirrored per shoulder so the
 * arms cannot cross the chest or hyperextend backward on a forward swing.
 */
function poseArm(joints, bind, side, { pitch = 0, raise = 0, yaw = 0, flex = 0, upperPitch = 0, handFlex = 0 } = {}) {
  const out = side === 'L' ? 1 : -1;
  applyBindRot(joints[side].shoulder, bind[side].shoulder, -pitch, yaw * out, -raise * out);
  if (upperPitch) applyBindRot(joints[side].upper, bind[side].upper, -upperPitch, 0, 0);
  if (flex) applyBindRot(joints[side].forearm, bind[side].forearm, -flex, 0, 0);
  if (handFlex) applyBindRot(joints[side].hand, bind[side].hand, handFlex, 0, 0);
}

function breath(joints, t, amp = 1) {
  const b = Math.sin(t * 1.15) * 0.5 + 0.5;
  if (joints.chest) {
    joints.chest.scale.set(
      1.2 + b * 0.03 * amp,
      1.22 + b * 0.028 * amp,
      0.82 + b * 0.025 * amp,
    );
  }
  if (joints.belly) {
    joints.belly.scale.set(1 + b * 0.012 * amp, 1 + b * 0.022 * amp, 1 + b * 0.02 * amp);
  }
  swayHair(joints, t, 0.7 * amp);
}

function swayHair(joints, t, amp = 1) {
  const h = joints.hair;
  if (!h) return;
  const a = amp * 0.14;
  h.root.rotation.x = Math.sin(t * 1.05) * a * 0.5;
  h.root.rotation.z = Math.sin(t * 0.7) * a * 0.6;
  h.left.rotation.z = 0.12 + Math.sin(t * 1.25 + 0.4) * a * 1.6;
  h.left.rotation.x = Math.sin(t * 1.0) * a * 1.15;
  h.right.rotation.z = -0.12 + Math.sin(t * 1.25 + 1.6) * a * 1.6;
  h.right.rotation.x = Math.sin(t * 1.0 + 0.6) * a * 1.15;
  h.tail.rotation.x = 0.22 + Math.sin(t * 1.1 + 0.8) * a * 2.1;
  h.tail.rotation.z = Math.sin(t * 0.8) * a * 1.4;
}

/* ───────── clip drivers ───────── */

const DRIVERS = {
  idle(joints, bind, t) {
    breath(joints, t, 1);
    applyBindRot(joints.head, bind.head, Math.sin(t * 0.55) * 0.03, Math.sin(t * 0.35) * 0.05, 0);
    applyBindRot(joints.torso, bind.torso, Math.sin(t * 0.4) * 0.02, Math.sin(t * 0.22) * 0.03, 0);
    poseArm(joints, bind, 'L', { pitch: Math.sin(t * 0.6) * 0.04, raise: Math.sin(t * 0.5) * 0.02 });
    poseArm(joints, bind, 'R', { pitch: Math.sin(t * 0.6 + 1.2) * 0.045, raise: Math.sin(t * 0.5 + 0.8) * 0.02 });
    joints.hips.position.y = bind.hips.py + Math.sin(t * 1.15) * 0.05;
  },

  walk(joints, bind, t) {
    const w = t * 2.4;
    breath(joints, t, 0.7);
    const swing = Math.sin(w);
    const swingOpp = Math.sin(w + Math.PI);

    joints.hips.position.y = bind.hips.py + Math.abs(Math.sin(w)) * 0.18;
    joints.hips.rotation.y = Math.sin(w) * 0.08;
    applyBindRot(joints.torso, bind.torso, 0.06, Math.sin(w) * -0.06, Math.sin(w) * 0.04);

    applyBindRot(joints.L.thigh, bind.L.thigh, swing * 0.55, 0, 0);
    applyBindRot(joints.R.thigh, bind.R.thigh, swingOpp * 0.55, 0, 0);
    applyBindRot(joints.L.shin, bind.L.shin, Math.max(0, -swing) * 0.7, 0, 0);
    applyBindRot(joints.R.shin, bind.R.shin, Math.max(0, -swingOpp) * 0.7, 0, 0);
    applyBindRot(joints.L.foot, bind.L.foot, swing * -0.25, 0, 0);
    applyBindRot(joints.R.foot, bind.R.foot, swingOpp * -0.25, 0, 0);

    // +pitch swings the arm toward +Z. swing > 0 puts the left foot back (-Z),
    // so the left arm pitches forward and the right arm pitches back.
    poseArm(joints, bind, 'L', { pitch: swing * 0.95, raise: 0.1, flex: 0.22 + Math.max(0, swing) * 0.2 });
    poseArm(joints, bind, 'R', { pitch: -swing * 0.95, raise: 0.1, flex: 0.22 + Math.max(0, -swing) * 0.2 });

    applyBindRot(joints.head, bind.head, 0.05, Math.sin(w * 0.5) * 0.04, 0);
    joints.hips.position.z = bind.hips.pz + Math.sin(w) * 0.05;
  },

  run(joints, bind, t) {
    const w = t * 4.2;
    breath(joints, t, 1.2);
    const swing = Math.sin(w);
    const swingOpp = Math.sin(w + Math.PI);

    joints.hips.position.y = bind.hips.py + Math.abs(Math.sin(w)) * 0.32;
    joints.hips.rotation.y = Math.sin(w) * 0.12;
    applyBindRot(joints.torso, bind.torso, 0.22, Math.sin(w) * -0.1, Math.sin(w) * 0.06);

    applyBindRot(joints.L.thigh, bind.L.thigh, swing * 0.85, 0, 0);
    applyBindRot(joints.R.thigh, bind.R.thigh, swingOpp * 0.85, 0, 0);
    applyBindRot(joints.L.shin, bind.L.shin, Math.max(0, -swing) * 1.1, 0, 0);
    applyBindRot(joints.R.shin, bind.R.shin, Math.max(0, -swingOpp) * 1.1, 0, 0);

    poseArm(joints, bind, 'L', { pitch: swing * 1.05 + 0.12, raise: 0.12, flex: 0.48 });
    poseArm(joints, bind, 'R', { pitch: -swing * 1.05 + 0.12, raise: 0.12, flex: 0.48 });

    applyBindRot(joints.head, bind.head, -0.08, Math.sin(w * 0.5) * 0.06, 0);
    applyBindRot(joints.neck, bind.neck, -0.1, 0, 0);
    joints.hips.position.z = bind.hips.pz + Math.sin(w) * 0.08;
  },

  roar(joints, bind, t, clip) {
    const spec = ATTACKS.roar;
    void clip;
    const wind = smoothstep(Math.min(1, t / (spec.windup * 0.9)));
    const hold = t < spec.windup + spec.active ? wind : wind * (1 - smoothstep((t - spec.windup - spec.active) / spec.recover));
    breath(joints, t * 2, 1.4);

    applyBindRot(joints.head, bind.head, -0.45 * wind - hold * 0.18, Math.sin(t * 10) * 0.05 * hold, 0);
    applyBindRot(joints.neck, bind.neck, -0.3 * wind, 0, 0);
    applyBindRot(joints.torso, bind.torso, -0.15 * wind, 0, 0);

    poseArm(joints, bind, 'L', { pitch: 0.35 * wind, raise: 2.05 * wind, flex: 0.28 * wind });
    poseArm(joints, bind, 'R', { pitch: 0.35 * wind, raise: 2.05 * wind, flex: 0.28 * wind });

    joints.hips.position.y = bind.hips.py + hold * 0.22;
    applyBindRot(joints.L.thigh, bind.L.thigh, -0.15 * wind, 0, 0.08);
    applyBindRot(joints.R.thigh, bind.R.thigh, -0.15 * wind, 0, -0.08);

    if (joints.chest) {
      joints.chest.scale.set(1.2 + hold * 0.08, 1.22 + hold * 0.1, 0.82 + hold * 0.06);
    }
  },

  grab(joints, bind, t, clip) {
    const spec = ATTACKS.grab;
    const reach = smoothstep(Math.min(1, t / spec.windup));
    const pull = pulse(t, spec.windup - 0.05, spec.windup + spec.active + 0.25);
    void clip;
    breath(joints, t, 0.8);

    applyBindRot(joints.torso, bind.torso, 0.24 * reach - 0.1 * pull, 0.28 * reach, 0);
    applyBindRot(joints.head, bind.head, 0.08 * reach, 0.32 * reach, 0);

    poseArm(joints, bind, 'R', {
      pitch: 1.28 * reach - 0.55 * pull,
      raise: -0.08 * reach,
      yaw: 0.12 * reach,
      flex: 0.12 * reach + 0.65 * pull,
      upperPitch: 0.22 * reach,
      handFlex: 0.35 * reach + 0.25 * pull,
    });
    poseArm(joints, bind, 'L', { pitch: -0.28 * reach, raise: 0.12, flex: 0.18 });
    applyBindRot(joints.L.thigh, bind.L.thigh, 0.1 * reach, 0, 0);
    applyBindRot(joints.R.thigh, bind.R.thigh, -0.15 * reach, 0, 0);
  },

  smash(joints, bind, t, clip) {
    const spec = ATTACKS.smash;
    const wind = pulse(t, 0.05, spec.windup);
    const strike = pulse(t, spec.windup - 0.06, spec.windup + spec.active + 0.18);
    const recover = smoothstep((t - spec.windup - spec.active) / spec.recover);
    void clip;
    breath(joints, t, 0.6);

    // Wind the fist back and up, then swing it forward and down.
    poseArm(joints, bind, 'R', {
      pitch: -1.45 * wind + 1.55 * strike - 0.1 * recover,
      raise: 0.62 * wind,
      yaw: 0.05 * wind,
      flex: 0.06 * wind + 0.08 * strike,
    });
    poseArm(joints, bind, 'L', { pitch: 0.2 * strike, raise: 0.28 * strike, flex: 0.15 });

    // +torso X leans the chest forward. Wind up back, strike down through the front.
    applyBindRot(joints.torso, bind.torso, -0.34 * wind + 0.5 * strike, -0.2 * wind + 0.26 * strike, 0);
    applyBindRot(joints.head, bind.head, 0.2 * strike, 0.1 * strike, 0);

    joints.hips.position.y = bind.hips.py - strike * 0.45;
    applyBindRot(joints.L.thigh, bind.L.thigh, 0.2 * strike, 0, 0);
    applyBindRot(joints.R.thigh, bind.R.thigh, -0.1 * strike, 0, 0);
  },

  stomp(joints, bind, t) {
    const spec = ATTACKS.stomp;
    const lift = pulse(t, 0.05, spec.windup);
    const slam = pulse(t, spec.windup - 0.05, spec.windup + spec.active + 0.16);
    const settle = smoothstep((t - spec.windup - spec.active) / spec.recover);
    breath(joints, t, 0.5);

    applyBindRot(joints.R.thigh, bind.R.thigh, -1.0 * lift + 0.35 * slam, 0, -0.1);
    applyBindRot(joints.R.shin, bind.R.shin, 0.9 * lift - 0.3 * slam, 0, 0);
    applyBindRot(joints.R.foot, bind.R.foot, -0.3 * lift + 0.4 * slam, 0, 0);

    applyBindRot(joints.L.thigh, bind.L.thigh, 0.15 * slam, 0, 0.08);
    joints.hips.position.y = bind.hips.py + lift * 0.45 - slam * 0.7 + settle * 0.08;
    applyBindRot(joints.torso, bind.torso, 0.16 * slam, 0, -0.06 * slam);
    poseArm(joints, bind, 'L', { pitch: 0.12 * slam, raise: 0.42 * lift + 0.1 * slam, flex: 0.12 });
    poseArm(joints, bind, 'R', { pitch: 0.18 * lift + 0.22 * slam, raise: 0.48 * lift, flex: 0.16 * lift });
    applyBindRot(joints.head, bind.head, 0.15 * slam, 0, 0);
  },

  look(joints, bind, t) {
    breath(joints, t, 0.9);
    const yaw = Math.sin(t * 0.55) * 0.55;
    const pitch = Math.sin(t * 0.35) * 0.18;
    applyBindRot(joints.head, bind.head, pitch, yaw, Math.sin(t * 0.4) * 0.05);
    applyBindRot(joints.neck, bind.neck, pitch * 0.4, yaw * 0.45, 0);
    applyBindRot(joints.torso, bind.torso, 0, yaw * 0.2, 0);
    poseArm(joints, bind, 'L', { pitch: Math.sin(t * 0.5) * 0.05, raise: 0.03 });
    poseArm(joints, bind, 'R', { pitch: Math.sin(t * 0.5 + 1) * 0.05, raise: 0.03 });
  },

  stagger(joints, bind, t, clip) {
    const hit = pulse(t, 0.0, 0.45);
    const wobble = pulse(t, 0.3, 1.2);
    const recover = smoothstep((t - 0.9) / 0.6);
    breath(joints, t, 0.4);

    applyBindRot(joints.torso, bind.torso, 0.35 * hit - 0.1 * recover, -0.25 * hit, 0.15 * wobble);
    applyBindRot(joints.head, bind.head, 0.3 * hit, -0.35 * hit + Math.sin(t * 12) * 0.08 * wobble, 0.1 * wobble);
    applyBindRot(joints.neck, bind.neck, 0.2 * hit, -0.15 * hit, 0);

    poseArm(joints, bind, 'L', { pitch: -0.42 * hit, raise: 0.85 * hit, flex: 0.55 * hit });
    poseArm(joints, bind, 'R', { pitch: -0.42 * hit, raise: 0.85 * hit, flex: 0.55 * hit });

    joints.hips.position.y = bind.hips.py - hit * 0.4 + Math.sin(t * 10) * 0.05 * wobble;
    joints.hips.position.x = bind.hips.px - hit * 0.45 * (1 - recover);
    applyBindRot(joints.L.thigh, bind.L.thigh, 0.25 * hit, 0, 0.15);
    applyBindRot(joints.R.thigh, bind.R.thigh, 0.15 * hit, 0, -0.1);
  },

  death(joints, bind, t, clip) {
    const u = Math.min(1, t / (clip.duration || 2.4));
    const crumple = smoothstep(Math.min(1, u * 2.2));
    const fall = smoothstep(Math.min(1, Math.max(0, (u - 0.02) / 0.45)));
    const settle = smoothstep(Math.min(1, Math.max(0, (u - 0.45) / 0.4)));

    applyBindRot(joints.torso, bind.torso, 0.9 * fall + 0.2 * settle, 0.35 * fall, 0.15 * fall);
    applyBindRot(joints.head, bind.head, 0.6 * fall, 0.4 * fall, 0.2 * crumple);
    applyBindRot(joints.neck, bind.neck, 0.4 * fall, 0.2 * fall, 0);

    poseArm(joints, bind, 'L', { pitch: 0.15 * crumple, raise: 0.95 * crumple, flex: 0.7 * crumple });
    poseArm(joints, bind, 'R', { pitch: -0.1 * crumple, raise: 0.75 * crumple, flex: 0.85 * crumple });

    applyBindRot(joints.L.thigh, bind.L.thigh, 0.5 * fall, 0, 0.35 * fall);
    applyBindRot(joints.R.thigh, bind.R.thigh, 0.2 * fall, 0, -0.2 * fall);
    applyBindRot(joints.L.shin, bind.L.shin, 0.6 * fall, 0, 0);
    applyBindRot(joints.R.shin, bind.R.shin, 0.3 * fall, 0, 0);

    joints.hips.position.y = bind.hips.py * (1 - 0.78 * fall) - 0.2 * settle;
    joints.hips.position.z = bind.hips.pz + 1.4 * fall;
    joints.hips.rotation.x = 0.95 * fall;
    joints.root.rotation.z = 0.12 * fall;

    if (joints.chest) {
      joints.chest.scale.set(1.2 - settle * 0.05, 1.22 - settle * 0.08, 0.82);
    }
  },
};
