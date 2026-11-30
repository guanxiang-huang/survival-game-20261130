// A small seeded generator (mulberry32) so one seed always grows the same
// island, the same weather and the same wolves. Nothing in the simulation
// ever calls Math.random: the world is a pure function of its seed and its
// inputs, which is what makes the screenshots reproducible.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random point inside the island, kept clear of the pond and the edges. */
export function scatterPoint(random, margin) {
  return {
    x: margin + random() * (2600 - margin * 2),
    y: margin + random() * (1800 - margin * 2),
  };
}
