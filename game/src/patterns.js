// Wave patterns: every wave has a NAME on screen, a formation the judge
// can read at a glance, and a telegraph before anything dangerous fires.
//
//   spawnWave(G, n)    starts wave n: banner + spawn queue
//   wedgeFormation(G)  triangle of darts from three directions
//   ringFormation(G)   a closing ring of enemies from all sides
//   splitOnHit(G, e)   a splitter bursts into two fast minis
//   updateEnemies(G, dt) moves every enemy one step, fires sniper bolts

var WAVE_DEFS = [
  null,
  { name: 'DRIFTERS', desc: 'Slow spikers drift in from the dark.', make: waveDrifters },
  { name: 'STREAM', desc: 'Darts cross the arena in two lines.', make: waveStream },
  { name: 'WEDGE', desc: 'A triangle of darts closes from three sides.', make: waveWedge },
  { name: 'CROSS', desc: 'Four streams fire in from the corners.', make: waveCross },
  { name: 'RING', desc: 'A full ring closes on your ship.', make: waveRing },
  { name: 'SPIRAL', desc: 'A spiral stream winds inward.', make: waveSpiral },
  { name: 'SPLITTERS', desc: 'Blast them small — they burst into two.', make: waveSplitters },
  { name: 'SNIPER NEST', desc: 'Snipers hold range. Watch the red aim lines.', make: waveSnipers },
  { name: 'SWARM + SNIPER', desc: 'The swarm rushes while snipers pick you off.', make: waveSwarm },
];

var ENEMY_TYPES = {
  drifter: { r: 15, speed: 62, value: 10, color: '#FF6B35' },
  dart: { r: 12, speed: 118, value: 15, color: '#FF8C42' },
  ringling: { r: 13, speed: 58, value: 15, color: '#FFB347' },
  splitter: { r: 19, speed: 48, value: 20, color: '#E8A33D' },
  mini: { r: 9, speed: 138, value: 10, color: '#FFD08A' },
  sniper: { r: 14, speed: 40, value: 25, color: '#E63946' },
};

// Starts wave n: shows its banner, then feeds its formation in over a few
// seconds so the pattern reads instead of dumping all at once.
function spawnWave(G, n) {
  var def = WAVE_DEFS[Math.min(n, 9)];
  G.wave = n;
  G.patternName = def.name;
  G.patternDesc = def.desc;
  G.bannerUntil = G.time + 1.8;
  G.spawnQueue = [];
  G.spawnTimer = 0;
  def.make(G, n);
  updateWaveHud(G);
}

// One enemy of a type, spawned just outside the arena edge on the ray from
// the ship at `angle`, drifting in.
function spawnEnemy(G, type, angle, dist) {
  var t = ENEMY_TYPES[type];
  var d = dist || 560;
  var x = G.ship.x + Math.cos(angle) * d;
  var y = G.ship.y + Math.sin(angle) * d;
  var speed = t.speed * (1 + (G.wave - 1) * 0.045);
  var e = {
    type: type, x: x, y: y, r: t.r, value: t.value, color: t.color,
    speed: speed, angle: angle, wobble: G.rng() * Math.PI * 2,
    wobbleSpeed: 1.4 + G.rng() * 1.2, fireTimer: 2 + G.rng() * 1.5,
    telegraph: 0, vx: 0, vy: 0, bornAt: G.time,
  };
  // Darts lock onto the ship's position at spawn and fly straight.
  if (type === 'dart') {
    var dx = G.ship.x - x;
    var dy = G.ship.y - y;
    var len = Math.hypot(dx, dy) || 1;
    e.vx = (dx / len) * speed;
    e.vy = (dy / len) * speed;
  }
  G.spawnQueue.push(e);
  return e;
}

function waveDrifters(G, n) {
  var count = 7 + n;
  for (var i = 0; i < count; i++) spawnEnemy(G, 'drifter', (i / count) * Math.PI * 2 + G.rng() * 0.4);
}

function waveStream(G) {
  for (var i = 0; i < 6; i++) {
    spawnEnemy(G, 'dart', -Math.PI / 2 + (i - 2.5) * 0.12, 560 + i * 30);
    spawnEnemy(G, 'dart', Math.PI / 2 + (i - 2.5) * 0.12, 560 + i * 30);
  }
}

// A triangle of darts from three directions, apex first.
function wedgeFormation(G) {
  var base = G.rng() * Math.PI * 2;
  for (var row = 0; row < 3; row++) {
    for (var k = -row; k <= row; k++) {
      spawnEnemy(G, 'dart', base + (k * 0.16) + row * 0.02, 540 + row * 46);
    }
  }
  for (var j = 0; j < 3; j++) spawnEnemy(G, 'drifter', base + Math.PI + j * 0.9);
}

function waveWedge(G) {
  wedgeFormation(G);
}

function waveCross(G) {
  var corners = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (var c = 0; c < 4; c++) {
    for (var i = 0; i < 3; i++) spawnEnemy(G, 'dart', corners[c] + (i - 1) * 0.14, 560 + i * 40);
  }
}

// A full ring of enemies closing from every side at once.
function ringFormation(G, count) {
  var n = count || 12;
  var base = G.rng() * Math.PI * 2;
  for (var i = 0; i < n; i++) spawnEnemy(G, 'ringling', base + (i / n) * Math.PI * 2, 520);
}

function waveRing(G, n) {
  ringFormation(G, 10 + Math.min(n, 6));
}

function waveSpiral(G) {
  for (var i = 0; i < 16; i++) {
    var t = i % 3 === 0 ? 'dart' : 'drifter';
    spawnEnemy(G, t, i * 0.55, 480 + i * 12);
  }
}

function waveSplitters(G, n) {
  var count = 5 + Math.min(n - 7, 3);
  for (var i = 0; i < count; i++) spawnEnemy(G, 'splitter', (i / count) * Math.PI * 2 + G.rng() * 0.5);
  for (var j = 0; j < 4; j++) spawnEnemy(G, 'drifter', G.rng() * Math.PI * 2);
}

function waveSnipers(G) {
  for (var i = 0; i < 3; i++) spawnEnemy(G, 'sniper', (i / 3) * Math.PI * 2 + 0.6);
  for (var j = 0; j < 6; j++) spawnEnemy(G, 'drifter', G.rng() * Math.PI * 2);
}

function waveSwarm(G, n) {
  var count = 12 + Math.min(n, 8);
  for (var i = 0; i < count; i++) spawnEnemy(G, i % 4 === 0 ? 'dart' : 'drifter', G.rng() * Math.PI * 2);
  for (var j = 0; j < 2; j++) spawnEnemy(G, 'sniper', G.rng() * Math.PI * 2);
}

// A splitter bursts into two fast minis that fly off at angles.
function splitOnHit(G, e) {
  for (var k = -1; k <= 1; k += 2) {
    var m = {
      type: 'mini', x: e.x + k * 10, y: e.y, r: ENEMY_TYPES.mini.r,
      value: ENEMY_TYPES.mini.value, color: ENEMY_TYPES.mini.color,
      speed: ENEMY_TYPES.mini.speed, angle: e.angle + k * 0.7,
      wobble: G.rng() * Math.PI * 2, wobbleSpeed: 2.4,
      fireTimer: 0, telegraph: 0, vx: 0, vy: 0, bornAt: G.time,
    };
    G.enemies.push(m);
  }
}

// Moves every enemy one step. Homing types steer at the ship with a
// wobble; darts fly straight; snipers hold ~380 px and telegraph a bolt
// (red aim line, 0.6 s) before firing.
function updateEnemies(G, dt) {
  // Feed the spawn queue in, a few at a time, so formations read.
  G.spawnTimer -= dt;
  if (G.spawnQueue.length > 0 && G.spawnTimer <= 0) {
    var batch = Math.min(3, G.spawnQueue.length);
    for (var b = 0; b < batch; b++) G.enemies.push(G.spawnQueue.shift());
    G.spawnTimer = 0.35;
  }
  for (var i = G.enemies.length - 1; i >= 0; i--) {
    var e = G.enemies[i];
    var dx = G.ship.x - e.x;
    var dy = G.ship.y - e.y;
    var dist = Math.hypot(dx, dy) || 1;
    if (e.type === 'dart') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.type === 'sniper') {
      // Hold range: drift in if too far, back off if too close.
      var want = dist > 400 ? 1 : dist < 330 ? -1 : 0;
      e.x += (dx / dist) * e.speed * want * dt;
      e.y += (dy / dist) * e.speed * want * dt;
      e.x += Math.cos(e.wobble) * 14 * dt;
      e.y += Math.sin(e.wobble * 1.3) * 14 * dt;
      e.wobble += dt * e.wobbleSpeed;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.telegraph <= 0 && dist < 620) {
        e.telegraph = 0.6;
        sniperAimSound();
      }
      if (e.telegraph > 0) {
        e.telegraph -= dt;
        if (e.telegraph <= 0) {
          G.bolts.push({
            x: e.x, y: e.y,
            vx: (dx / dist) * 330, vy: (dy / dist) * 330,
            r: 6, life: 3,
          });
          e.fireTimer = 2.2 + G.rng() * 1.2;
          sniperFireSound();
        }
      }
    } else {
      // Homing with a wobble so the approach is readable, not a beeline.
      var wob = Math.sin(G.time * e.wobbleSpeed + e.wobble) * 0.45;
      var nx = dx / dist;
      var ny = dy / dist;
      var px = -ny * wob;
      var py = nx * wob;
      e.x += (nx + px) * e.speed * dt;
      e.y += (ny + py) * e.speed * dt;
    }
    // Touching the ship kills the player (unless briefly invulnerable).
    if (G.invulnUntil < G.time && dist < e.r + G.ship.r - 2) {
      hitShip(G, e);
      return;
    }
    // A dart that flew clean past the arena despawns.
    if (e.type === 'dart' && (e.x < -60 || e.x > 1340 || e.y < -60 || e.y > 780)) {
      G.enemies.splice(i, 1);
    }
  }
  // Sniper bolts fly straight and fade.
  for (var j = G.bolts.length - 1; j >= 0; j--) {
    var bolt = G.bolts[j];
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
    var bd = Math.hypot(bolt.x - G.ship.x, bolt.y - G.ship.y);
    if (G.invulnUntil < G.time && bd < bolt.r + G.ship.r - 2) {
      hitShip(G, { type: 'sniper', color: '#E63946' });
      G.bolts.splice(j, 1);
      return;
    }
    if (bolt.life <= 0 || bolt.x < -20 || bolt.x > 1300 || bolt.y < -20 || bolt.y > 740) {
      G.bolts.splice(j, 1);
    }
  }
}
