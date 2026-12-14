/**
 * Simple XZ collision helpers for the district.
 */

export function resolveCircleAabb(x, z, radius, box) {
  const nearestX = Math.max(box.minX, Math.min(x, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  let dx = x - nearestX;
  let dz = z - nearestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x, z, hit: false };
  if (distSq < 1e-8) {
    // Center inside box — push out via shortest axis
    const left = x - box.minX;
    const right = box.maxX - x;
    const near = z - box.minZ;
    const far = box.maxZ - z;
    const m = Math.min(left, right, near, far);
    if (m === left) return { x: box.minX - radius, z, hit: true };
    if (m === right) return { x: box.maxX + radius, z, hit: true };
    if (m === near) return { x, z: box.minZ - radius, hit: true };
    return { x, z: box.maxZ + radius, hit: true };
  }
  const dist = Math.sqrt(distSq);
  const push = (radius - dist) / dist;
  return { x: x + dx * push, z: z + dz * push, hit: true };
}

export function resolveWorld(x, z, radius, colliders, boundsRadius) {
  let px = x;
  let pz = z;
  // Multi-pass so sliding along corners / stacked AABBs doesn't leave the circle inside
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const r = resolveCircleAabb(px, pz, radius, colliders[i]);
      px = r.x;
      pz = r.z;
    }
  }
  const len = Math.hypot(px, pz);
  if (len > boundsRadius - radius) {
    const s = (boundsRadius - radius) / len;
    px *= s;
    pz *= s;
  }
  // The circle clamp can push a circle back into a solid. Resolve once more.
  for (let i = 0; i < colliders.length; i++) {
    const r = resolveCircleAabb(px, pz, radius, colliders[i]);
    px = r.x;
    pz = r.z;
  }
  return { x: px, z: pz };
}

export function circlesOverlap(ax, az, ar, bx, bz, br) {
  const dx = ax - bx;
  const dz = az - bz;
  const r = ar + br;
  return dx * dx + dz * dz <= r * r;
}
