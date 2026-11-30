// FERNVALE's simulation: a castaway, an island of things to gather, things
// to build, and Nightfang wolves that hunt after dark. Pure logic — no DOM,
// no canvas, no Math.random — so Node can run the same world the browser
// plays, and one seed plus one input script always gives the same island.
import {
  DAY_LENGTH,
  DAYS_TO_WIN,
  DUSK_START,
  NIGHT_START,
  PLAYER,
  RAIN_CHANCE,
  RECIPE,
  RESOURCE,
  WOLF,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  BERRY_FOOD,
} from './config.js';
import { makeRandom, scatterPoint } from './random.js';

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const EVENT_GATHER = 'gather';
export const EVENT_BUILD = 'build';
export const EVENT_COOK = 'cook';
export const EVENT_EAT = 'eat';
export const EVENT_HURT = 'hurt';
export const EVENT_WOLF_DOWN = 'wolf-down';
export const EVENT_WOLF_SPAWN = 'wolf-spawn';
export const EVENT_DAY = 'day';
export const EVENT_NIGHT = 'night';
export const EVENT_WIN = 'win';
export const EVENT_LOSE = 'lose';
export const EVENT_DENIED = 'denied';

const KIND_ORDER = ['tree', 'rock', 'bush', 'flax'];
// The pond the castaway woke beside: no trees grow in it, nothing spawns there.
const POND = { x: 1950, y: 1250, radius: 210 };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function inPond(x, y, pad) {
  return distance(x, y, POND.x, POND.y) < POND.radius + pad;
}

function scatterResource(random, kind) {
  for (let tries = 0; tries < 40; tries += 1) {
    const point = scatterPoint(random, 90);
    if (!inPond(point.x, point.y, 30)) return { kind, x: point.x, y: point.y, hitsLeft: RESOURCE[kind].hits, sway: random() * Math.PI * 2 };
  }
  return { kind, x: 300, y: 300, hitsLeft: RESOURCE[kind].hits, sway: 0 };
}

/** A fresh island: the castaway wakes at its middle, day one, morning. */
export function createWorld(seed) {
  const random = makeRandom(seed);
  const resources = [];
  for (const kind of KIND_ORDER) {
    for (let i = 0; i < RESOURCE[kind].count; i += 1) resources.push(scatterResource(random, kind));
  }
  const raining = random() < RAIN_CHANCE;
  return {
    seed,
    rng: random,
    time: 0,
    day: 1,
    phase: PHASE_DAY,
    raining,
    rainAmount: raining ? 0.5 + random() * 0.5 : 0,
    player: {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2 - 120,
      facing: -Math.PI / 2,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      swing: 0,
      attackCooldown: 0,
      gatherProgress: 0,
      gatherTarget: null,
      moving: false,
    },
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meal: 0 },
    resources,
    buildings: [],
    wolves: [],
    particles: [],
    floats: [],
    toasts: [],
    events: [],
    stats: { gathered: 0, built: 0, wolvesRepelled: 0, mealsCooked: 0, chops: 0 },
    over: false,
    won: false,
    endReason: '',
    spawnedTonight: 0,
    respawnTimer: 0,
    message: '',
  };
}

export function phaseOf(time) {
  if (time >= NIGHT_START) return PHASE_NIGHT;
  if (time >= DUSK_START) return PHASE_DUSK;
  return PHASE_DAY;
}

/** 0..1 daylight: full at noon, orange at dusk, a sliver of moonlight at night. */
export function lightLevel(state) {
  if (state.phase === PHASE_DAY) return 1;
  if (state.phase === PHASE_DUSK) {
    const t = (state.time - DUSK_START) / (NIGHT_START - DUSK_START);
    return 1 - t * 0.62;
  }
  const t = (state.time - NIGHT_START) / (DAY_LENGTH - NIGHT_START);
  return 0.38 - Math.sin(t * Math.PI) * 0.12;
}

function nearestResource(state, kind) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (kind !== null && r.kind !== kind) continue;
    const d = distance(p.x, p.y, r.x, r.y) - RESOURCE[r.kind].radius;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best === null ? null : { resource: best, distance: bestD };
}

function nearestBuilding(state, kind) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (kind !== null && b.kind !== kind) continue;
    const d = distance(p.x, p.y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best === null ? null : { building: best, distance: bestD };
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng() * Math.PI * 2;
    const v = speed * (0.4 + state.rng() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: 0.5 + state.rng() * 0.4, maxLife: 0.9, color, size: 2 + state.rng() * 3 });
  }
  if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
}

function floatText(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.1 });
  if (state.floats.length > 24) state.floats.shift();
}

function toast(state, text) {
  state.toasts.push({ text, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
  state.message = text;
}

function deny(state, text) {
  state.events.push({ type: EVENT_DENIED, text });
  toast(state, text);
}

function hasRecipe(state, recipe) {
  return Object.entries(recipe).every(([item, amount]) => item === 'radius' || item === 'light' || item === 'hp' || (state.inventory[item] ?? 0) >= amount);
}

function spendRecipe(state, recipe) {
  for (const [item, amount] of Object.entries(recipe)) {
    if (item === 'radius' || item === 'light' || item === 'hp') continue;
    state.inventory[item] -= amount;
  }
}

function buildAt(state, kind, x, y) {
  const recipe = RECIPE[kind];
  if (!hasRecipe(state, recipe)) {
    deny(state, kind === 'campfire' ? 'Need 6 wood and 4 stone for a campfire' : 'Need 5 wood and 2 fiber for a spike fence');
    return false;
  }
  for (const b of state.buildings) {
    if (distance(x, y, b.x, b.y) < 70) {
      deny(state, 'Too close to another build');
      return false;
    }
  }
  spendRecipe(state, recipe);
  state.buildings.push({ kind, x, y, hp: recipe.hp, radius: recipe.radius, born: state.day });
  state.stats.built += 1;
  state.events.push({ type: EVENT_BUILD, kind });
  burst(state, x, y, '#ffb347', 14, 90);
  toast(state, kind === 'campfire' ? 'Campfire built — its light keeps the Nightfangs back' : 'Spike fence raised');
  return true;
}

function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = distance(p.x, p.y, w.x, w.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best === null ? null : { wolf: best, distance: bestD };
}

function playerNearFire(state) {
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    if (distance(state.player.x, state.player.y, b.x, b.y) < RECIPE.campfire.light * 0.85) return b;
  }
  return null;
}

function stepPlayer(state, input, dt) {
  const p = state.player;
  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.swing = Math.max(0, p.swing - dt);

  let mx = input.moveX;
  let my = input.moveY;
  // Click-to-move: walk toward the clicked point until the player arrives.
  if ((mx === 0 && my === 0) && input.hasClickTarget) {
    const dx = input.clickWorldX - p.x;
    const dy = input.clickWorldY - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) {
      input.hasClickTarget = false;
    } else {
      mx = dx / d;
      my = dy / d;
    }
  }
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
    p.x += mx * PLAYER.speed * dt;
    p.y += my * PLAYER.speed * dt;
    p.facing = Math.atan2(my, mx);
    p.moving = true;
  } else {
    p.moving = false;
  }
  p.x = Math.max(30, Math.min(WORLD_WIDTH - 30, p.x));
  p.y = Math.max(30, Math.min(WORLD_HEIGHT - 30, p.y));
  // Fences and campfires are solid; the player slides around them.
  for (const b of state.buildings) {
    const d = distance(p.x, p.y, b.x, b.y);
    const min = b.radius + PLAYER.radius - 4;
    if (d < min && d > 0.01) {
      p.x = b.x + ((p.x - b.x) / d) * min;
      p.y = b.y + ((p.y - b.y) / d) * min;
    }
  }

  // Gathering: hold E (or the mouse) beside a tree, rock, bush or flax tuft.
  const near = nearestResource(state, null);
  if (input.gather && near !== null && near.distance < PLAYER.gatherRange) {
    const r = near.resource;
    p.gatherTarget = r;
    p.gatherProgress += PLAYER.gatherRate * dt;
    p.facing = Math.atan2(r.y - p.y, r.x - p.x);
    if (p.gatherProgress >= 1) {
      p.gatherProgress = 0;
      r.hitsLeft -= 1;
      state.stats.chops += 1;
      burst(state, r.x, r.y - 10, r.kind === 'tree' ? '#7fae4e' : '#cfc4a8', 6, 70);
      if (r.hitsLeft <= 0) {
        const def = RESOURCE[r.kind];
        state.inventory[def.item] += def.yield;
        state.stats.gathered += def.yield;
        state.events.push({ type: EVENT_GATHER, kind: r.kind, item: def.item, amount: def.yield });
        floatText(state, r.x, r.y - 30, `+${def.yield} ${def.item}`, '#ffe9a8');
        state.resources.splice(state.resources.indexOf(r), 1);
        p.gatherTarget = null;
      }
    }
  } else {
    p.gatherProgress = 0;
    p.gatherTarget = null;
  }

  // The axe swing: a short arc in front of the castaway, aimed at the
  // mouse (or a scripted aim) when one is given, else where it faces.
  if (input.attack && p.attackCooldown <= 0 && !state.over) {
    const aimX = input.aimX !== undefined ? input.aimX : input.hasClickTarget ? input.clickWorldX : p.x + Math.cos(p.facing) * 60;
    const aimY = input.aimY !== undefined ? input.aimY : input.hasClickTarget ? input.clickWorldY : p.y + Math.sin(p.facing) * 60;
    p.facing = Math.atan2(aimY - p.y, aimX - p.x);
    p.swing = PLAYER.swingTime;
    p.attackCooldown = PLAYER.attackCooldown;
    let hitAnything = false;
    for (const w of [...state.wolves]) {
      const d = distance(p.x, p.y, w.x, w.y);
      if (d > PLAYER.attackRange + WOLF.radius) continue;
      const angle = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(angle - p.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc) continue;
      w.hp -= PLAYER.attackDamage;
      w.fleeing = true;
      w.fleeTimer = 1.6;
      const kd = distance(p.x, p.y, w.x, w.y) || 1;
      w.x += ((w.x - p.x) / kd) * 26;
      w.y += ((w.y - p.y) / kd) * 26;
      burst(state, w.x, w.y, '#ff8c6b', 8, 120);
      floatText(state, w.x, w.y - 26, `-${PLAYER.attackDamage}`, '#ff9a7a');
      hitAnything = true;
      if (w.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(w), 1);
        state.stats.wolvesRepelled += 1;
        state.events.push({ type: EVENT_WOLF_DOWN });
        toast(state, 'Nightfang driven off!');
      }
    }
    if (!hitAnything) burst(state, p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40, '#ffffff', 2, 40);
  }

  // Eating: a berry now, or a cooked meal when one is carried.
  if (input.eat && !state.over) {
    if (state.inventory.meal > 0) {
      state.inventory.meal -= 1;
      state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + RECIPE.meal.hunger);
      state.player.health = Math.min(PLAYER.maxHealth, state.player.health + RECIPE.meal.health);
      state.events.push({ type: EVENT_EAT, item: 'meal' });
      floatText(state, p.x, p.y - 30, `+${RECIPE.meal.hunger} hunger`, '#9fe08a');
    } else if (state.inventory.berry > 0) {
      state.inventory.berry -= 1;
      state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + BERRY_FOOD);
      state.events.push({ type: EVENT_EAT, item: 'berry' });
      floatText(state, p.x, p.y - 30, `+${BERRY_FOOD} hunger`, '#9fe08a');
    } else {
      deny(state, 'Nothing to eat — gather berries first');
    }
  }

  // Cooking needs a campfire close by and three berries in the pack.
  if (input.cook && !state.over) {
    const fire = nearestBuilding(state, 'campfire');
    if (fire === null || fire.distance > 130) {
      deny(state, 'Cook at a campfire — build one first (3)');
    } else if (state.inventory.berry < RECIPE.meal.berry) {
      deny(state, 'Need 3 berries to cook a meal');
    } else {
      state.inventory.berry -= RECIPE.meal.berry;
      state.inventory.meal += 1;
      state.stats.mealsCooked += 1;
      state.events.push({ type: EVENT_COOK });
      burst(state, fire.building.x, fire.building.y - 10, '#ffb347', 10, 80);
      toast(state, 'Cooked a hearty meal (+45 hunger, +10 health)');
    }
  }

  // Building: the campfire goes down where the castaway stands, the fence
  // just ahead of them, so a wall can be raised between the pack and the fire.
  if (input.buildFire && !state.over) {
    buildAt(state, 'campfire', p.x + Math.cos(p.facing) * 10, p.y + Math.sin(p.facing) * 10);
  }
  if (input.buildFence && !state.over) {
    buildAt(state, 'fence', p.x + Math.cos(p.facing) * 52, p.y + Math.sin(p.facing) * 52);
  }
}

function spawnWolf(state) {
  const p = state.player;
  const angle = state.rng() * Math.PI * 2;
  const edge = 60 + state.rng() * 120;
  let x = p.x + Math.cos(angle) * (WOLF.chaseRange + edge);
  let y = p.y + Math.sin(angle) * (WOLF.chaseRange + edge);
  x = Math.max(40, Math.min(WORLD_WIDTH - 40, x));
  y = Math.max(40, Math.min(WORLD_HEIGHT - 40, y));
  state.wolves.push({
    x,
    y,
    hp: WOLF.hp,
    facing: Math.atan2(p.y - y, p.x - x),
    biteCooldown: 0,
    lunge: 0,
    fleeing: false,
    fleeTimer: 0,
    state: 'prowl',
    targetFence: null,
  });
  state.spawnedTonight += 1;
  state.events.push({ type: EVENT_WOLF_SPAWN });
}

function stepWolves(state, dt) {
  const p = state.player;
  const fire = playerNearFire(state);
  const want = Math.min(WOLF.packBase + state.day - 1, WOLF.packMax);
  if (state.phase === PHASE_NIGHT && state.spawnedTonight < want && state.rng() < dt * 0.55) spawnWolf(state);

  for (const w of [...state.wolves]) {
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.lunge = Math.max(0, w.lunge - dt);
    if (w.fleeTimer > 0) w.fleeTimer -= dt;
    if (w.fleeTimer <= 0) w.fleeing = false;

    const dPlayer = distance(w.x, w.y, p.x, p.y);
    const nearFire = fire !== null && distance(w.x, w.y, fire.x, fire.y) < WOLF.fireKeepOut;

    // Dawn breaks the hunt: the pack melts back into the treeline.
    if (state.phase !== PHASE_NIGHT) {
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * WOLF.speed * 0.9 * dt;
      w.y += Math.sin(away) * WOLF.speed * 0.9 * dt;
      w.facing = away;
      if (dPlayer > 700) state.wolves.splice(state.wolves.indexOf(w), 1);
      continue;
    }

    let tx = p.x;
    let ty = p.y;
    let speed = WOLF.speed;
    if (w.fleeing) {
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      tx = w.x + Math.cos(away) * 100;
      ty = w.y + Math.sin(away) * 100;
      speed = WOLF.speed * 1.15;
      w.state = 'flee';
    } else if (nearFire && dPlayer > 130) {
      // Circle the firelight, looking for a gap, but never step into it.
      const fa = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.55;
      tx = fire.x + Math.cos(fa) * (WOLF.fireKeepOut + 12);
      ty = fire.y + Math.sin(fa) * (WOLF.fireKeepOut + 12);
      w.state = 'prowl';
    } else if (dPlayer < WOLF.attackRange + PLAYER.radius - 6 && w.biteCooldown <= 0) {
      // The bite: a short lunge, then damage and a cooldown.
      w.lunge = 0.28;
      w.biteCooldown = WOLF.biteCooldown;
      p.health -= WOLF.biteDamage;
      state.events.push({ type: EVENT_HURT, amount: WOLF.biteDamage });
      burst(state, p.x, p.y, '#ff5b4d', 10, 130);
      floatText(state, p.x, p.y - 30, `-${WOLF.biteDamage}`, '#ff6b57');
      if (p.health <= 0) {
        p.health = 0;
        state.over = true;
        state.won = false;
        state.endReason = 'The Nightfangs got the castaway.';
        state.events.push({ type: EVENT_LOSE });
      }
      continue;
    } else if (dPlayer < WOLF.chaseRange) {
      w.state = 'chase';
      if (w.lunge > 0) speed = WOLF.lungeSpeed;
    } else {
      w.state = 'prowl';
      // Drift closer in slow arcs until the scent is strong.
      tx = p.x + Math.sin(state.time * 0.3 + w.x * 0.01) * 120;
      ty = p.y + Math.cos(state.time * 0.24 + w.y * 0.01) * 120;
      speed = WOLF.speed * 0.55;
    }

    // A spike fence in the way gets chewed through, not walked through.
    let blocked = false;
    for (const b of state.buildings) {
      if (b.kind !== 'fence') continue;
      const d = distance(w.x, w.y, b.x, b.y);
      if (d < b.radius + WOLF.radius) {
        blocked = true;
        w.targetFence = b;
        if (w.biteCooldown <= 0) {
          w.biteCooldown = 1.1;
          b.hp -= 9;
          burst(state, b.x, b.y, '#c9a06a', 5, 80);
          if (b.hp <= 0) {
            state.buildings.splice(state.buildings.indexOf(b), 1);
            toast(state, 'A Nightfang tore through your fence!');
          }
        }
        break;
      }
    }
    if (!blocked) {
      const dx = tx - w.x;
      const dy = ty - w.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        w.x += (dx / d) * speed * dt;
        w.y += (dy / d) * speed * dt;
        w.facing = Math.atan2(dy, dx);
      }
    }
    w.x = Math.max(30, Math.min(WORLD_WIDTH - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD_HEIGHT - 30, w.y));
  }
}

function stepNeeds(state, dt) {
  const p = state.player;
  const drain = state.phase === PHASE_NIGHT ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamage * dt;
    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      state.won = false;
      state.endReason = 'Hunger took the castaway on the wild isle.';
      state.events.push({ type: EVENT_LOSE });
    }
  }
  // Warmth by the fire mends scrapes through the night.
  if (state.phase === PHASE_NIGHT && playerNearFire(state) !== null && p.health > 0) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.fireHeal * dt);
  }
}

function stepClock(state, dt) {
  const before = state.phase;
  state.time += dt;
  if (state.time >= DAY_LENGTH) {
    state.time -= DAY_LENGTH;
    state.day += 1;
    state.spawnedTonight = 0;
    const raining = state.rng() < RAIN_CHANCE;
    state.raining = raining;
    state.rainAmount = raining ? 0.5 + state.rng() * 0.5 : 0;
    state.events.push({ type: EVENT_DAY, day: state.day });
    if (state.day > DAYS_TO_WIN) {
      state.over = true;
      state.won = true;
      state.endReason = `Survived ${DAYS_TO_WIN} nights on the wild isle.`;
      state.events.push({ type: EVENT_WIN });
      return;
    }
    toast(state, `Day ${state.day} — the isle wakes again`);
  }
  state.phase = phaseOf(state.time);
  if (before !== PHASE_NIGHT && state.phase === PHASE_NIGHT) {
    state.events.push({ type: EVENT_NIGHT });
    toast(state, 'Night falls — the Nightfangs are hunting');
  }
}

function stepRespawn(state, dt) {
  state.respawnTimer += dt;
  if (state.respawnTimer < 6 || state.resources.length > 90) return;
  state.respawnTimer = 0;
  // The isle regrows: a fresh tree, bush, rock or tuft appears somewhere new.
  const kind = KIND_ORDER[Math.floor(state.rng() * KIND_ORDER.length)];
  state.resources.push(scatterResource(state.rng, kind));
}

function stepParticles(state, dt) {
  for (const pt of [...state.particles]) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 30 * dt;
    if (pt.life <= 0) state.particles.splice(state.particles.indexOf(pt), 1);
  }
  for (const f of [...state.floats]) {
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) state.floats.splice(state.floats.indexOf(f), 1);
  }
  for (const t of [...state.toasts]) {
    t.life -= dt;
    if (t.life <= 0) state.toasts.splice(state.toasts.indexOf(t), 1);
  }
  // Campfire embers rise as long as the fire stands.
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    if (state.rng() < dt * 14) {
      state.particles.push({
        x: b.x + (state.rng() - 0.5) * 22,
        y: b.y - 6,
        vx: (state.rng() - 0.5) * 12,
        vy: -34 - state.rng() * 26,
        life: 0.7 + state.rng() * 0.5,
        maxLife: 1.2,
        color: state.rng() < 0.5 ? '#ffb347' : '#ff7a2e',
        size: 1.5 + state.rng() * 2,
      });
    }
  }
}

/** Advance the world one fixed step. Returns the events of this step. */
export function stepWorld(state, input, dt) {
  state.events = [];
  if (state.over) {
    stepParticles(state, dt);
    return state.events;
  }
  stepPlayer(state, input, dt);
  stepWolves(state, dt);
  stepNeeds(state, dt);
  stepClock(state, dt);
  stepRespawn(state, dt);
  stepParticles(state, dt);
  return state.events;
}

/** A small snapshot the HUD, the tests and the screenshot driver read. */
export function snapshot(state) {
  return {
    day: state.day,
    time: state.time,
    phase: state.phase,
    raining: state.raining,
    health: Math.round(state.player.health),
    hunger: Math.round(state.player.hunger),
    inventory: { ...state.inventory },
    wolves: state.wolves.length,
    buildings: state.buildings.map((b) => b.kind),
    resourcesLeft: state.resources.length,
    over: state.over,
    won: state.won,
    stats: { ...state.stats },
  };
}
