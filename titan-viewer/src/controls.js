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
    const t = e.changedTouches ? e.changedTouches[0] : e;
    stickActive = true;
    stickId = t.identifier ?? t.pointerId;
    const rect = stickEl.getBoundingClientRect();
    stickOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    moveStick(t.clientX, t.clientY);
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
    const t = e.changedTouches ? e.changedTouches[0] : e;
    lookId = t.identifier ?? t.pointerId;
    lookLast = { x: t.clientX, y: t.clientY };
  }

  function endLook(id) {
    if (id != null && id !== lookId) return;
    lookId = null;
  }

  stickEl.addEventListener('touchstart', startStick, { passive: false });
  stickEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') startStick(e);
  });
  lookZoneEl.addEventListener('touchstart', startLook, { passive: false });

  window.addEventListener(
    'touchmove',
    (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          prevent(e);
          moveStick(t.clientX, t.clientY);
        } else if (t.identifier === lookId) {
          prevent(e);
          lookAccum.x += t.clientX - lookLast.x;
          lookAccum.y += t.clientY - lookLast.y;
          lookLast = { x: t.clientX, y: t.clientY };
        }
      }
    },
    { passive: false },
  );
  window.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      endStick(t.identifier);
      endLook(t.identifier);
    }
  });
  window.addEventListener('touchcancel', (e) => {
    for (const t of e.changedTouches) {
      endStick(t.identifier);
      endLook(t.identifier);
    }
  });

  function bindBtn(el, key) {
    const down = (e) => {
      prevent(e);
      edges[key] = true;
      el.classList.add('active');
    };
    const up = () => el.classList.remove('active');
    el.addEventListener('touchstart', down, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('mousedown', down);
    el.addEventListener('mouseup', up);
    el.addEventListener('mouseleave', up);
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
