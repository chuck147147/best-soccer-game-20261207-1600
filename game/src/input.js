// Keyboard and mouse input: movement keys, the pass/shoot button, and the charge that
// turns a tap into a pass and a held press into a shot.
export const SHOOT_MIN_HOLD = 0.3; // holding Space less than this is a pass, more is a shot

/** The live input state, fed by the browser's key events. */
export function createInput() {
  return {
    keys: new Set(),
    // Edge-triggered events, consumed once by the match step: a pass request, or a shot
    // with its charge (0..1) when the player releases Space after holding it.
    passQueued: false,
    shotQueued: null,
    spaceDownAt: null,
    anyKeyAt: 0,
    started: false, // the player has pressed a key or clicked: audio may start
  };
}

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

/** Wire the browser's keys and clicks into `input`. Returns a function that unwires them. */
export function attachInput(input, onStart) {
  function onKeyDown(event) {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.started = true;
    input.anyKeyAt = performance.now();
    if (event.code === 'Space') {
      input.spaceDownAt = performance.now();
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (event.code === 'Enter' || event.code === 'Space') onStart();
  }
  function onKeyUp(event) {
    input.keys.delete(event.code);
    if (event.code === 'Space' && input.spaceDownAt !== null) {
      const held = (performance.now() - input.spaceDownAt) / 1000;
      input.spaceDownAt = null;
      if (held >= SHOOT_MIN_HOLD) input.shotQueued = Math.min(1, held / 0.9);
      else input.passQueued = true;
    }
  }
  function onClick() {
    input.started = true;
    input.anyKeyAt = performance.now();
    onStart();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onClick);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousedown', onClick);
  };
}

/** The movement direction the player is holding, as a unit vector (or 0, 0). */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  for (const code of input.keys) {
    const dir = MOVE_KEYS[code];
    if (dir) { x += dir[0]; y += dir[1]; }
  }
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

/** True while the player holds a sprint key (Shift) and has stamina to spend. */
export function sprintHeld(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

/** Take the queued pass/shoot events out of `input` and return them. */
export function takeActions(input) {
  const actions = { pass: input.passQueued, shoot: input.shotQueued };
  input.passQueued = false;
  input.shotQueued = null;
  return actions;
}
