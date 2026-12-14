/**
 * Shared strike timing so the pose, the ground warning, and the hit window land together.
 * Windups are long enough to walk out of the marked zone. Recovery is long enough to punish.
 */
export const ATTACKS = {
  roar: { windup: 1.4, active: 0.38, recover: 1.5, radius: 5.4, damage: 10 },
  smash: { windup: 1.3, active: 0.26, recover: 1.4, radius: 4.8, damage: 26 },
  stomp: { windup: 1.25, active: 0.22, recover: 1.3, radius: 4.3, damage: 24 },
  grab: { windup: 1.2, active: 0.24, recover: 1.5, radius: 3.2, damage: 18 },
};

export function attackLength(attack) {
  return attack.windup + attack.active + attack.recover;
}

/** How rarely the titan is willing to start a strike. */
export const ATTACK_PACE = {
  opener: 16,
  afterAttackMin: 12,
  afterAttackJitter: 6,
  declinedMin: 5.2,
  declinedJitter: 2.4,
  outOfRange: 2.4,
  commitChance: 0.34,
  afterStagger: 7.5,
};
