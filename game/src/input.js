// Keyboard and mouse state, read once per frame and handed to the world as
// one plain input object. Keys are tracked by code so layouts do not matter.
const KEY_BINDINGS = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'gather',
  Space: 'attack',
  KeyQ: 'eat',
  Digit1: 'eat',
  Digit2: 'cook',
  Digit3: 'buildFire',
  Digit4: 'buildFence',
  KeyF: 'buildFire',
  KeyC: 'cook',
  KeyB: 'buildFence',
  KeyM: 'mute',
  KeyP: 'pause',
  Enter: 'confirm',
};

/** Fresh input state: held actions, edge-triggered presses, and the mouse. */
export function createInput() {
  return {
    held: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false,
    mouseActive: false,
    clickWorldX: 0,
    clickWorldY: 0,
    hasClickTarget: false,
  };
}

export function attachInputListeners(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEY_BINDINGS[event.code];
    if (action === undefined) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) input.pressed.add(action);
    input.held.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEY_BINDINGS[event.code];
    if (action !== undefined) input.held.delete(action);
  });
  window.addEventListener('blur', () => input.held.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    // The canvas draws at a fixed 1280x720 and CSS stretches it: scale the
    // pointer back into the drawing's own coordinates.
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mouseX = (event.clientX - rect.left) * scaleX;
    input.mouseY = (event.clientY - rect.top) * scaleY;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouseDown = true;
    input.mouseClicked = true;
    input.clickWorldX = input.mouseX;
    input.clickWorldY = input.mouseY;
    input.hasClickTarget = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
}

/**
 * Fold the raw state into the one object the simulation steps on, then clear
 * the edge-triggered presses so a key press is never read twice.
 */
export function readInput(input, camera) {
  const moveX = (input.held.has('right') ? 1 : 0) - (input.held.has('left') ? 1 : 0);
  const moveY = (input.held.has('down') ? 1 : 0) - (input.held.has('up') ? 1 : 0);
  const out = {
    moveX,
    moveY,
    gather: input.held.has('gather'),
    attack: input.pressed.has('attack') || input.mouseClicked,
    eat: input.pressed.has('eat'),
    cook: input.pressed.has('cook'),
    buildFire: input.pressed.has('buildFire'),
    buildFence: input.pressed.has('buildFence'),
    confirm: input.pressed.has('confirm') || input.mouseClicked,
    pause: input.pressed.has('pause'),
    mute: input.pressed.has('mute'),
    mouseX: input.mouseX,
    mouseY: input.mouseY,
    clickWorldX: camera.x + input.clickWorldX,
    clickWorldY: camera.y + input.clickWorldY,
    hasClickTarget: input.hasClickTarget,
    // Once the mouse has moved, the axe follows the cursor; keyboard-only
    // players keep swinging where they face.
    ...(input.mouseActive ? { aimX: camera.x + input.mouseX, aimY: camera.y + input.mouseY } : {}),
  };
  input.pressed.clear();
  input.mouseClicked = false;
  return out;
}

/** Forget a stale click-to-move target (the player arrived or was attacked). */
export function clearClickTarget(input) {
  input.hasClickTarget = false;
}
