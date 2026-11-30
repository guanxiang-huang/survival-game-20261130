// FERNVALE's entry point: the loop, the screens, the camera, and the wiring
// between the input, the world, the renderer and the sounds. A ?shot=
// query stages one deterministic screenshot scene instead of playing.
import { STEP, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH, PLAYER } from './config.js';
import { createInput, attachInputListeners, readInput, clearClickTarget } from './input.js';
import { createWorld, stepWorld, snapshot } from './world.js';
import { renderGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { ensureAudio, playSound, toggleMute } from './audio.js';
import { stageShot, createShotWorld } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotMode = shotName !== null;

const input = createInput();
attachInputListeners(input, canvas);

let state = shotMode ? createShotWorld() : createWorld(1);
let screen = shotMode ? stageShot(shotName, state) : SCREEN_TITLE;
let camera = { x: 0, y: 0 };
let paused = false;
let lastStatus = '';

/** Keep the castaway centred, clamped to the island's edges. */
function updateCamera() {
  camera.x = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, state.player.x - VIEW_WIDTH / 2));
  camera.y = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, state.player.y - VIEW_HEIGHT / 2));
}

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  status.textContent = text;
}

/** Turn the world's event stream into sounds and screen changes. */
function handleEvents(events) {
  for (const event of events) {
    switch (event.type) {
      case 'gather':
        playSound('gather');
        break;
      case 'build':
        playSound('build');
        break;
      case 'cook':
        playSound('cook');
        break;
      case 'eat':
        playSound('eat');
        break;
      case 'hurt':
        playSound('hurt');
        break;
      case 'wolf-down':
        playSound('wolf-down');
        break;
      case 'wolf-spawn':
        playSound('wolf-spawn');
        break;
      case 'night':
        playSound('night');
        break;
      case 'day':
        playSound('day');
        break;
      case 'denied':
        playSound('denied');
        break;
      case 'win':
        playSound('win');
        screen = SCREEN_WIN;
        break;
      case 'lose':
        playSound('lose');
        screen = SCREEN_OVER;
        break;
      default:
        break;
    }
    if (event.type === 'gather' || event.type === 'build' || event.type === 'cook') {
      // A chop is heard even when nothing is harvested yet.
    }
  }
}

function restart() {
  state = createWorld(1);
  screen = SCREEN_PLAY;
  paused = false;
  updateCamera();
}

function stepFrame() {
  const frame = readInput(input, camera);
  if (frame.mute) toggleMute();
  if (screen === SCREEN_TITLE) {
    if (frame.confirm) {
      ensureAudio();
      restart();
    }
    return;
  }
  if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
    if (frame.confirm) {
      ensureAudio();
      restart();
    }
    return;
  }
  if (frame.pause) paused = !paused;
  if (paused) return;
  if (frame.confirm) ensureAudio();
  const events = stepWorld(state, frame, STEP);
  handleEvents(events);
  // A swing that just started (its timer freshly set) makes the chop sound.
  if (state.player.swing === PLAYER.swingTime) playSound('chop');
  // The click-to-move target is spent once the castaway arrives.
  if (input.hasClickTarget) {
    const dx = input.clickWorldX - state.player.x;
    const dy = input.clickWorldY - state.player.y;
    if (Math.hypot(dx, dy) < 16) clearClickTarget(input);
  }
  if (state.over && screen === SCREEN_PLAY) screen = state.won ? SCREEN_WIN : SCREEN_OVER;
  updateCamera();
}

function describeScreen() {
  if (screen === SCREEN_TITLE) return 'FERNVALE title screen. Press Enter or click to begin.';
  if (screen === SCREEN_OVER) return `Game over. ${state.endReason} Press Enter to play again.`;
  if (screen === SCREEN_WIN) return `You survived ${state.day} days. Press Enter to play again.`;
  if (paused) return 'Paused. Press P to continue.';
  const snap = snapshot(state);
  return `Day ${snap.day}, ${snap.phase}. Health ${snap.health}, hunger ${snap.hunger}. Wood ${snap.inventory.wood}, stone ${snap.inventory.stone}, berries ${snap.inventory.berry}, fiber ${snap.inventory.fiber}, meals ${snap.inventory.meal}. ${snap.wolves} Nightfangs near.`;
}

// The handle the play-test driver reads: state, screen and a snapshot.
window.__fernvale = {
  get state() {
    return state;
  },
  get screen() {
    return screen;
  },
  get camera() {
    return camera;
  },
  snapshot: () => snapshot(state),
  restart,
};

if (shotMode) {
  // One frozen frame, rendered from the staged world: the title blinks on a
  // fixed clock so the same query always paints the same pixels.
  updateCamera();
  renderGame(ctx, state, camera, screen, 3.0);
  window.__fernvale.shotReady = true;
  setStatus(describeScreen());
} else {
  let last = performance.now();
  let accumulator = 0;
  updateCamera();
  const loop = (now) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepFrame();
      accumulator -= STEP;
    }
    renderGame(ctx, state, camera, screen, now / 1000);
    setStatus(describeScreen());
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
