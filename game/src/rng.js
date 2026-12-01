// Seeded random numbers (mulberry32) so a pose or a replay is exactly
// reproducible from its seed. Real play seeds from the clock; screenshot
// poses pass a fixed seed.

function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A random number in [min, max) from a rng function.
function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

// A random integer in [min, max] from a rng function.
function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}

// One element of an array, picked by a rng function.
function randPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
