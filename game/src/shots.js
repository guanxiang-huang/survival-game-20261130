// The screenshot scenes behind ?shot=day|build|night|title. Each one plays
// the real rules forward from a fresh world with a fixed seed, steered by a
// simple autopilot (walk to the nearest thing it needs, hold E to gather,
// build the moment it can afford to, stand by the fire at night and swing
// at any Nightfang that comes close), so every frame is what a real game
// looks like and the same seed always gives the same frame.
import { STEP, PLAYER, RECIPE } from './config.js';
import { createWorld, stepWorld, phaseOf } from './world.js';

const SAMPLE = STEP;

/** Distance from the castaway to a point, minus nothing — plain centres. */
function distTo(state, x, y) {
  return Math.hypot(state.player.x - x, state.player.y - y);
}

function nearestResourceOf(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.kind !== kind) continue;
    const d = distTo(state, r.x, r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best === null ? null : { resource: best, distance: bestD };
}

function nearestFire(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    const d = distTo(state, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best === null ? null : { building: best, distance: bestD };
}

function nearestWolf(state) {
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = distTo(state, w.x, w.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best === null ? null : { wolf: best, distance: bestD };
}

/** The autopilot's memory: what it has built, and where it is walking to. */
function makePilot() {
  return { builtFire: false, builtFence: false, cooked: false, firePressed: false, fencePressed: false };
}

/**
 * One frame of autopilot input. The routine, in order: fight off a wolf
 * that is close, cook a meal by the fire, build the campfire and then a
 * fence as soon as the pack can afford them, gather whatever is needed
 * next, and at night stand in the firelight instead of wandering.
 */
function pilotInput(state, pilot) {
  const inv = state.inventory;
  const p = state.player;
  const input = {
    moveX: 0,
    moveY: 0,
    gather: false,
    attack: false,
    eat: false,
    cook: false,
    buildFire: false,
    buildFence: false,
    hasClickTarget: false,
    mouseX: undefined,
    mouseY: undefined,
    aimX: undefined,
    aimY: undefined,
    clickWorldX: p.x,
    clickWorldY: p.y,
  };
  const fire = nearestFire(state);
  const wolf = nearestWolf(state);

  // A wolf inside axe range gets swung at from where the castaway stands:
  // the swing is aimed at the beast, and nobody chases it out of the light.
  if (wolf !== null && wolf.distance < PLAYER.attackRange + 20) {
    input.attack = true;
    input.aimX = wolf.wolf.x;
    input.aimY = wolf.wolf.y;
    return input;
  }

  // At night, the fire is the only safe place: go home and hold the line.
  if (state.phase === 'night' && fire !== null) {
    if (fire.distance > 70) {
      input.moveX = (fire.building.x - p.x) / fire.distance;
      input.moveY = (fire.building.y - p.y) / fire.distance;
      return input;
    }
    if (wolf !== null && wolf.distance < 260) {
      input.attack = true;
      input.aimX = wolf.wolf.x;
      input.aimY = wolf.wolf.y;
    }
    return input;
  }

  // Eat when the belly is low and something is carried.
  if (p.hunger < 45 && (inv.meal > 0 || inv.berry > 0)) input.eat = true;

  // Cook a meal by the fire whenever berries allow and none is carried:
  // walk home first if the castaway is out gathering.
  if (fire !== null && inv.berry >= RECIPE.meal.berry && inv.meal === 0 && !pilot.cooked) {
    if (fire.distance > 120) {
      input.moveX = (fire.building.x - p.x) / fire.distance;
      input.moveY = (fire.building.y - p.y) / fire.distance;
      return input;
    }
    input.cook = true;
    pilot.cooked = true;
    return input;
  }

  // Build the campfire the moment the pack holds wood and stone.
  if (!pilot.builtFire && inv.wood >= RECIPE.campfire.wood && inv.stone >= RECIPE.campfire.stone) {
    if (!pilot.firePressed) {
      input.buildFire = true;
      pilot.firePressed = true;
    } else {
      pilot.builtFire = fire !== null;
      pilot.firePressed = false;
    }
    return input;
  }
  // Then a spike fence, once there is wood and fiber to spare.
  if (pilot.builtFire && !pilot.builtFence && inv.wood >= RECIPE.fence.wood && inv.fiber >= RECIPE.fence.fiber) {
    if (!pilot.fencePressed) {
      input.buildFence = true;
      pilot.fencePressed = true;
    } else {
      pilot.builtFence = state.buildings.some((b) => b.kind === 'fence');
      pilot.fencePressed = false;
    }
    return input;
  }

  // Gathering, in the order the day needs it: wood and stone for the fire,
  // berries for the belly, then wood and fiber for the fence.
  let want = null;
  if (!pilot.builtFire) want = inv.wood < 9 ? 'tree' : inv.stone < 6 ? 'rock' : 'bush';
  else if (inv.berry < 6) want = 'bush';
  else if (!pilot.builtFence && inv.wood < 12) want = 'tree';
  else if (!pilot.builtFence && inv.fiber < 4) want = 'flax';
  else if (inv.wood < 15) want = 'tree';
  else want = 'bush';
  const near = nearestResourceOf(state, want);
  if (near === null) return input;
  if (near.distance < PLAYER.gatherRange) {
    input.gather = true;
    return input;
  }
  input.moveX = (near.resource.x - p.x) / near.distance;
  input.moveY = (near.resource.y - p.y) / near.distance;
  return input;
}

/** Run the world forward until `done(state)` or the second limit, piloted. */
function runUntil(state, done, limitSeconds) {
  const pilot = makePilot();
  const steps = Math.floor(limitSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, pilotInput(state, pilot), SAMPLE);
    if (state.over) break;
    if (done(state, pilot)) break;
  }
  return pilot;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Any other name is the title. The world is always fresh from seed 1.
 */
export function stageShot(name, state) {
  if (name === 'title') return 'title';
  if (name === 'day') {
    // Sixteen seconds of morning: the castaway mid-chop at a pine, the
    // isle bright, the pack already holding the first wood.
    runUntil(state, (s) => s.time >= 16, 20);
    return 'play';
  }
  if (name === 'build') {
    // Play to dusk: fire lit, fence raised, a meal cooked, the light going
    // orange over a camp that is ready for the night — then walk home, so
    // the frame holds the castaway, the fire and the fence together.
    runUntil(state, (s, pilot) => s.time >= 71 && pilot.builtFire && pilot.builtFence && pilot.cooked, 200);
    const fire = nearestFire(state);
    if (fire !== null) {
      for (let i = 0; i < 10 / SAMPLE && Math.hypot(state.player.x - fire.building.x, state.player.y - fire.building.y) > 120; i += 1) {
        const d = Math.hypot(state.player.x - fire.building.x, state.player.y - fire.building.y);
        stepWorld(state, { moveX: (fire.building.x - state.player.x) / d, moveY: (fire.building.y - state.player.y) / d, gather: false, attack: false, eat: false, cook: false, buildFire: false, buildFence: false, hasClickTarget: false, aimX: undefined, aimY: undefined, clickWorldX: state.player.x, clickWorldY: state.player.y }, SAMPLE);
      }
    }
    return 'play';
  }
  if (name === 'night') {
    // Play into the first night: the fire burning, the fence standing, two
    // Nightfangs circling the edge of the firelight, the castaway at the
    // fire with the axe up.
    runUntil(state, (s) => s.time >= 96 && s.wolves.length >= 1, 240);
    return 'play';
  }
  return 'title';
}

/** A fresh world for a shot, always from the same seed. */
export function createShotWorld() {
  return createWorld(1);
}
