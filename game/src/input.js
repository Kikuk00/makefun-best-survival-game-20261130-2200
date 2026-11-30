// Keyboard and mouse, both steering the same wanderer.
// WASD / arrows move; mouse click gathers, mines and swings; E eats, F feeds
// the fire, 1-4 craft, M mutes, P pauses, R restarts, Enter starts.

/** Fresh input state. */
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    actionHeld: false, // mouse button held (hold to keep gathering)
    actionPressed: false, // edge: pressed this frame
    mouseX: 0,
    mouseY: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    keysPressed: new Set(), // edge-triggered keys, consumed each frame
  };
}

const KEY_MAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

/** Wire keyboard and mouse listeners onto the window and canvas. */
export function bindInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const dir = KEY_MAP[event.code];
    if (dir) {
      input[dir] = true;
      event.preventDefault();
    }
    if (!event.repeat) input.keysPressed.add(event.code);
    if (event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_MAP[event.code];
    if (dir) input[dir] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.actionHeld = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.actionHeld = true;
    input.actionPressed = true;
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
  });
  window.addEventListener('mouseup', () => {
    input.actionHeld = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** True once when a key was pressed since the last frame; consumes it. */
export function pressed(input, code) {
  if (input.keysPressed.has(code)) {
    input.keysPressed.delete(code);
    return true;
  }
  return false;
}

/** The movement vector from the held keys, or null when idle. */
export function moveVector(input) {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  return { x, y };
}

/** Clear per-frame edge flags at the end of the frame. */
export function endFrameInput(input) {
  input.actionPressed = false;
  input.keysPressed.clear();
}
