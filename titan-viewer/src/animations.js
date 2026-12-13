import { resetToBind } from './titan.js';

/** Clip catalog shown in the UI */
export const CLIPS = [
  { id: 'idle', name: 'Idle', loop: true },
  { id: 'walk', name: 'Walk', loop: true },
  { id: 'run', name: 'Run / Charge', loop: true },
  { id: 'roar', name: 'Roar', loop: false, duration: 1.7 },
  { id: 'grab', name: 'Grab / Reach', loop: false, duration: 1.9 },
  { id: 'smash', name: 'Smash', loop: false, duration: 1.5 },
  { id: 'stomp', name: 'Stomp', loop: false, duration: 1.35 },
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
      current = id;
      time = 0;
      finished = false;
      resetToBind(joints, bind);
    },
    update(dt) {
      const clip = CLIPS.find((c) => c.id === current) || CLIPS[0];
      time += dt;
      if (!clip.loop && clip.duration != null && time >= clip.duration) {
        time = clip.duration;
        finished = true;
      }
      const drivers = DRIVERS[current] || DRIVERS.idle;
      drivers(joints, bind, time, clip);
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
    applyBindRot(joints.L.shoulder, bind.L.shoulder, Math.sin(t * 0.6) * 0.04, 0, Math.sin(t * 0.5) * 0.03);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, Math.sin(t * 0.6 + 1.2) * 0.045, 0, Math.sin(t * 0.5 + 0.8) * -0.03);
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

    applyBindRot(joints.L.shoulder, bind.L.shoulder, swingOpp * 0.45, 0, 0.12);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, swing * 0.45, 0, -0.12);
    applyBindRot(joints.L.forearm, bind.L.forearm, 0.25 + Math.max(0, swingOpp) * 0.2, 0, 0);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.25 + Math.max(0, swing) * 0.2, 0, 0);

    applyBindRot(joints.head, bind.head, 0.05, Math.sin(w * 0.5) * 0.04, 0);
    joints.root.position.z = bind.root.pz + Math.sin(w) * 0.05;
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

    applyBindRot(joints.L.shoulder, bind.L.shoulder, swingOpp * 0.75 + 0.2, 0, 0.15);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, swing * 0.75 + 0.2, 0, -0.15);
    applyBindRot(joints.L.forearm, bind.L.forearm, 0.55, 0, 0);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.55, 0, 0);

    applyBindRot(joints.head, bind.head, -0.08, Math.sin(w * 0.5) * 0.06, 0);
    applyBindRot(joints.neck, bind.neck, -0.1, 0, 0);
    joints.root.position.z = bind.root.pz + Math.sin(w) * 0.12;
  },

  roar(joints, bind, t, clip) {
    const u = Math.min(1, t / (clip.duration || 1.7));
    const wind = smoothstep(Math.min(1, u * 4.5)); // snaps into roar fast
    const hold = pulse(t, 0.15, 1.35);
    breath(joints, t * 2, 1.4);

    applyBindRot(joints.head, bind.head, -0.45 * wind - hold * 0.18, Math.sin(t * 10) * 0.05 * hold, 0);
    applyBindRot(joints.neck, bind.neck, -0.3 * wind, 0, 0);
    applyBindRot(joints.torso, bind.torso, -0.15 * wind, 0, 0);

    applyBindRot(joints.L.shoulder, bind.L.shoulder, -0.65 * wind, 0, 0.7 * wind);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, -0.65 * wind, 0, -0.7 * wind);
    applyBindRot(joints.L.forearm, bind.L.forearm, 0.3 * wind, 0, 0);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.3 * wind, 0, 0);

    joints.hips.position.y = bind.hips.py + hold * 0.22;
    applyBindRot(joints.L.thigh, bind.L.thigh, -0.15 * wind, 0, 0.08);
    applyBindRot(joints.R.thigh, bind.R.thigh, -0.15 * wind, 0, -0.08);

    if (joints.chest) {
      joints.chest.scale.set(1.2 + hold * 0.08, 1.22 + hold * 0.1, 0.82 + hold * 0.06);
    }
  },

  grab(joints, bind, t, clip) {
    const u = Math.min(1, t / (clip.duration || 2.2));
    const reach = smoothstep(Math.min(1, u * 1.6));
    const pull = pulse(t, 1.2, 2.0);
    breath(joints, t, 0.8);

    applyBindRot(joints.torso, bind.torso, 0.15 * reach, 0.2 * reach, 0);
    applyBindRot(joints.head, bind.head, 0.1 * reach, 0.25 * reach, 0);

    applyBindRot(joints.R.shoulder, bind.R.shoulder, -1.1 * reach + pull * 0.3, -0.35 * reach, -0.2);
    applyBindRot(joints.R.upper, bind.R.upper, -0.2 * reach, 0, 0);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.85 * reach - pull * 0.4, 0, 0);
    applyBindRot(joints.R.hand, bind.R.hand, 0.2, 0, 0);

    applyBindRot(joints.L.shoulder, bind.L.shoulder, 0.2, 0, 0.25);
    applyBindRot(joints.L.thigh, bind.L.thigh, 0.1 * reach, 0, 0);
    applyBindRot(joints.R.thigh, bind.R.thigh, -0.15 * reach, 0, 0);
  },

  smash(joints, bind, t, clip) {
    const wind = pulse(t, 0.0, 0.7);
    const strike = pulse(t, 0.55, 1.15);
    const recover = smoothstep((t - 1.1) / 0.7);
    breath(joints, t, 0.6);

    applyBindRot(joints.R.shoulder, bind.R.shoulder,
      -1.4 * wind + 1.2 * strike - 0.2 * recover,
      -0.3 * wind,
      -0.15);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.2 * wind + 0.9 * strike, 0, 0);
    applyBindRot(joints.L.shoulder, bind.L.shoulder, 0.3 * strike, 0, 0.35);

    applyBindRot(joints.torso, bind.torso, -0.25 * wind + 0.45 * strike, 0.15 * strike, 0);
    applyBindRot(joints.head, bind.head, 0.2 * strike, 0.1 * strike, 0);

    joints.hips.position.y = bind.hips.py - strike * 0.45;
    applyBindRot(joints.L.thigh, bind.L.thigh, 0.2 * strike, 0, 0);
    applyBindRot(joints.R.thigh, bind.R.thigh, -0.1 * strike, 0, 0);
  },

  stomp(joints, bind, t) {
    const lift = pulse(t, 0.0, 0.7);
    const slam = pulse(t, 0.55, 1.1);
    const settle = smoothstep((t - 1.0) / 0.6);
    breath(joints, t, 0.5);

    applyBindRot(joints.R.thigh, bind.R.thigh, -1.0 * lift + 0.35 * slam, 0, -0.1);
    applyBindRot(joints.R.shin, bind.R.shin, 0.9 * lift - 0.3 * slam, 0, 0);
    applyBindRot(joints.R.foot, bind.R.foot, -0.3 * lift + 0.4 * slam, 0, 0);

    applyBindRot(joints.L.thigh, bind.L.thigh, 0.15 * slam, 0, 0.08);
    joints.hips.position.y = bind.hips.py + lift * 0.45 - slam * 0.7 + settle * 0.08;
    applyBindRot(joints.torso, bind.torso, 0.15 * slam, 0, -0.08 * slam);
    applyBindRot(joints.L.shoulder, bind.L.shoulder, 0.2 * slam, 0, 0.2);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, -0.3 * lift + 0.4 * slam, 0, -0.25);
    applyBindRot(joints.head, bind.head, 0.15 * slam, 0, 0);
  },

  look(joints, bind, t) {
    breath(joints, t, 0.9);
    const yaw = Math.sin(t * 0.55) * 0.55;
    const pitch = Math.sin(t * 0.35) * 0.18;
    applyBindRot(joints.head, bind.head, pitch, yaw, Math.sin(t * 0.4) * 0.05);
    applyBindRot(joints.neck, bind.neck, pitch * 0.4, yaw * 0.45, 0);
    applyBindRot(joints.torso, bind.torso, 0, yaw * 0.2, 0);
    applyBindRot(joints.L.shoulder, bind.L.shoulder, Math.sin(t * 0.5) * 0.05, 0, 0.15);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, Math.sin(t * 0.5 + 1) * 0.05, 0, -0.15);
  },

  stagger(joints, bind, t, clip) {
    const hit = pulse(t, 0.0, 0.45);
    const wobble = pulse(t, 0.3, 1.2);
    const recover = smoothstep((t - 0.9) / 0.6);
    breath(joints, t, 0.4);

    applyBindRot(joints.torso, bind.torso, 0.35 * hit - 0.1 * recover, -0.25 * hit, 0.15 * wobble);
    applyBindRot(joints.head, bind.head, 0.3 * hit, -0.35 * hit + Math.sin(t * 12) * 0.08 * wobble, 0.1 * wobble);
    applyBindRot(joints.neck, bind.neck, 0.2 * hit, -0.15 * hit, 0);

    applyBindRot(joints.L.shoulder, bind.L.shoulder, 0.5 * hit, 0, 0.4 * hit);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, 0.5 * hit, 0, -0.4 * hit);
    applyBindRot(joints.L.forearm, bind.L.forearm, 0.6 * hit, 0, 0);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.6 * hit, 0, 0);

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

    applyBindRot(joints.L.shoulder, bind.L.shoulder, 0.8 * crumple, 0, 0.7 * crumple);
    applyBindRot(joints.R.shoulder, bind.R.shoulder, 0.5 * crumple, 0, -0.5 * crumple);
    applyBindRot(joints.L.forearm, bind.L.forearm, 0.4 * crumple, 0, 0);
    applyBindRot(joints.R.forearm, bind.R.forearm, 0.9 * crumple, 0, 0);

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
