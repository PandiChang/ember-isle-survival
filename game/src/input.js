// Ember Isle — keyboard and mouse input. One object holds the live key state; clicks
// are queued so the game loop consumes exactly one action per press, never two.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    // Held keys, read every tick.
    get left() { return keys.has('KeyA') || keys.has('ArrowLeft'); },
    get right() { return keys.has('KeyD') || keys.has('ArrowRight'); },
    get up() { return keys.has('KeyW') || keys.has('ArrowUp'); },
    get down() { return keys.has('KeyS') || keys.has('ArrowDown'); },
    get run() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); },
    // Queued one-shot actions, consumed by the loop.
    pressed: [],
    clicks: [],
    mouse: { x: 0, y: 0, inside: false },
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.push(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { input.mouse.inside = false; });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.clicks.push(p);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Drain the queued key presses (call once per tick). */
export function takePressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

/** Drain the queued clicks (call once per tick). */
export function takeClicks(input) {
  const out = input.clicks;
  input.clicks = [];
  return out;
}
