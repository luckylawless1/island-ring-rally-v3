// input.js — keyboard and mouse flight controls.
//
// W/S throttle, arrow keys or mouse to pitch and bank, B/Space brakes,
// P pause, M mute, R restart. Mouse position maps to stick position:
// left/right of centre banks, above/below centre pitches.

export function createInput() {
  const keys = new Set();
  const state = {
    pitch: 0, // -1..1, positive = pull back = climb
    bank: 0, // -1..1, positive = bank right
    throttleDelta: 0, // -1..1 while W/S held
    brake: false,
    paused: false,
    muted: false,
    restartRequested: false,
    anyKey: false,
  };
  let mouseX = null;
  let mouseY = null;
  let mouseDown = false;

  addEventListener('keydown', (e) => {
    keys.add(e.code);
    state.anyKey = true;
    if (e.code === 'KeyP') state.paused = !state.paused;
    if (e.code === 'KeyM') state.muted = !state.muted;
    if (e.code === 'KeyR') state.restartRequested = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mousemove', (e) => {
    mouseX = e.clientX / innerWidth;
    mouseY = e.clientY / innerHeight;
  });
  addEventListener('mousedown', () => { mouseDown = true; state.anyKey = true; });
  addEventListener('mouseup', () => { mouseDown = false; });

  function poll() {
    let pitch = 0;
    let bank = 0;
    if (keys.has('ArrowUp')) pitch -= 1; // push forward: nose down
    if (keys.has('ArrowDown')) pitch += 1; // pull back: climb
    if (keys.has('ArrowLeft')) bank -= 1;
    if (keys.has('ArrowRight')) bank += 1;
    if (mouseDown && mouseX !== null) {
      bank += clamp((mouseX - 0.5) * 2.2, -1, 1);
      pitch += clamp((0.5 - mouseY) * -2.2, -1, 1) * -1; // mouse up = pull = climb
    }
    state.pitch = clamp(pitch, -1, 1);
    state.bank = clamp(bank, -1, 1);
    state.throttleDelta = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    state.brake = keys.has('KeyB') || keys.has('Space');
    return state;
  }

  function consumeRestart() {
    const r = state.restartRequested;
    state.restartRequested = false;
    return r;
  }

  return { poll, consumeRestart, state };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
