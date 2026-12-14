/**
 * Desktop + mobile input for Play mode.
 * Desktop: WASD move, mouse drag / right-click pointer-lock look, Space jump, Shift/double-Space dash, Click/F attack.
 * Mobile: left stick move, right look zone drag, Jump / Dash / Attack buttons.
 */
export function createControls({
  canvas,
  stickEl,
  stickKnobEl,
  lookZoneEl,
  btnJump,
  btnDash,
  btnAttack,
}) {
  const keys = new Set();
  let stickActive = false;
  let stickId = null;
  let stickOrigin = { x: 0, y: 0 };
  let stickVec = { x: 0, z: 0 };
  let lookId = null;
  let lookLast = { x: 0, y: 0 };
  let lookAccum = { x: 0, y: 0 };
  let dragLook = false;
  let dragLast = { x: 0, y: 0 };
  let pointerLocked = false;
  let lastSpace = 0;

  const edges = { jump: false, dash: false, attack: false };

  function prevent(e) {
    e.preventDefault();
  }

  window.addEventListener(
    'keydown',
    (e) => {
      const k = e.code;
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)
      ) {
        prevent(e);
      }
      keys.add(k);
      if (e.repeat) return;
      if (k === 'Space') {
        edges.jump = true;
        const now = performance.now();
        if (now - lastSpace < 280) edges.dash = true;
        lastSpace = now;
      }
      if (k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyE') edges.dash = true;
      if (k === 'KeyF' || k === 'KeyJ') edges.attack = true;
    },
    { passive: false },
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  let mouseDownAt = null;
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) canvas.requestPointerLock?.();
    if (e.button === 0) mouseDownAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  canvas.addEventListener('mouseup', (e) => {
    if (e.button !== 0 || !mouseDownAt) return;
    const dt = performance.now() - mouseDownAt.t;
    const dist = Math.hypot(e.clientX - mouseDownAt.x, e.clientY - mouseDownAt.y);
    if (dt < 220 && dist < 8) edges.attack = true;
    mouseDownAt = null;
  });
  canvas.addEventListener('contextmenu', prevent);

  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === canvas;
  });
  window.addEventListener('mousemove', (e) => {
    if (!pointerLocked) return;
    lookAccum.x += e.movementX;
    lookAccum.y += e.movementY;
  });

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest?.('.touch-ui, .mode-toggle, .overlay, .hud-game, .anim-panel')) return;
    dragLook = true;
    dragLast = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (dragLook && e.pointerType === 'mouse') {
      lookAccum.x += e.clientX - dragLast.x;
      lookAccum.y += e.clientY - dragLast.y;
      dragLast = { x: e.clientX, y: e.clientY };
    }
    if (stickActive && e.pointerId === stickId) moveStick(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') dragLook = false;
    endStick(e.pointerId);
    endLook(e.pointerId);
  });

  function moveStick(clientX, clientY) {
    const dx = clientX - stickOrigin.x;
    const dy = clientY - stickOrigin.y;
    const max = 48;
    const len = Math.hypot(dx, dy) || 1;
    const c = Math.min(len, max);
    const nx = (dx / len) * c;
    const ny = (dy / len) * c;
    stickKnobEl.style.transform = `translate(${nx}px, ${ny}px)`;
    // Screen: right = +X, up = -Y → stick forward (thumb up) = +moveZ
    stickVec.x = nx / max;
    stickVec.z = -ny / max;
  }

  function startStick(e) {
    prevent(e);
    stickActive = true;
    stickId = e.pointerId;
    const rect = stickEl.getBoundingClientRect();
    stickOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    moveStick(e.clientX, e.clientY);
    stickEl.setPointerCapture?.(e.pointerId);
  }

  function endStick(id) {
    if (id != null && id !== stickId) return;
    stickActive = false;
    stickId = null;
    stickVec = { x: 0, z: 0 };
    stickKnobEl.style.transform = 'translate(0,0)';
  }

  function startLook(e) {
    prevent(e);
    lookId = e.pointerId;
    lookLast = { x: e.clientX, y: e.clientY };
    lookZoneEl.setPointerCapture?.(e.pointerId);
  }

  function endLook(id) {
    if (id != null && id !== lookId) return;
    lookId = null;
  }

  stickEl.addEventListener('pointerdown', startStick);
  stickEl.addEventListener('pointermove', (e) => {
    if (stickActive && e.pointerId === stickId) {
      prevent(e);
      moveStick(e.clientX, e.clientY);
    }
  });
  stickEl.addEventListener('pointerup', (e) => endStick(e.pointerId));
  stickEl.addEventListener('pointercancel', (e) => endStick(e.pointerId));

  lookZoneEl.addEventListener('pointerdown', startLook);
  lookZoneEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    prevent(e);
    lookAccum.x += e.clientX - lookLast.x;
    lookAccum.y += e.clientY - lookLast.y;
    lookLast = { x: e.clientX, y: e.clientY };
  });
  lookZoneEl.addEventListener('pointerup', (e) => endLook(e.pointerId));
  lookZoneEl.addEventListener('pointercancel', (e) => endLook(e.pointerId));

  function bindBtn(el, key) {
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      prevent(e);
      edges[key] = true;
      el.classList.add('active');
      el.setPointerCapture?.(e.pointerId);
    };
    const up = (e) => {
      el.classList.remove('active');
      if (e?.pointerId != null) endLook(e.pointerId);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  bindBtn(btnJump, 'jump');
  bindBtn(btnDash, 'dash');
  bindBtn(btnAttack, 'attack');

  document.body.addEventListener(
    'touchmove',
    (e) => {
      if (e.target.closest?.('#app')) prevent(e);
    },
    { passive: false },
  );

  function sample() {
    let moveX = stickVec.x;
    let moveZ = stickVec.z;
    if (!stickActive) {
      moveX = 0;
      moveZ = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ -= 1;
    }

    const frame = {
      moveX,
      moveZ,
      lookDX: lookAccum.x,
      lookDY: lookAccum.y,
      jumpPressed: edges.jump,
      dashPressed: edges.dash,
      attackPressed: edges.attack,
    };
    lookAccum.x = 0;
    lookAccum.y = 0;
    edges.jump = false;
    edges.dash = false;
    edges.attack = false;
    return frame;
  }

  return { sample };
}
