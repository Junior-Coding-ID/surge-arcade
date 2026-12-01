// Screenshot poses: deterministic states for the four dossier shots.
// A pose is set through the game's own state (the same fields real play
// writes) and rendered by the normal game loop, so every screenshot is a
// real render of the game's own code — nothing is composited or faked.
//
//   poseGame(G, name)  'cover' | 'blast' | 'wave' | 'gameover'
//   captureShots()     the pose names, in dossier order (for the driver)
//
// The driver (shots.mjs at the repo root) loads index.html?pose=<name>
// and screenshots after a fixed settle time.

var POSE_SEED = 1337;

// The four poses, in dossier order: the first by name is the cover.
function captureShots() {
  return ['cover', 'blast', 'wave', 'gameover'];
}

// Puts the game into a pose. Called once from startGame when the URL
// carries ?pose=<name>. Poses use a fixed seed, so the same pose always
// places the same enemies.
function poseGame(G, name) {
  G.rng = makeRng(POSE_SEED);
  G.mode = 'playing';
  G.enemies = [];
  G.bolts = [];
  G.particles = [];
  G.shockwaves = [];
  G.spawnQueue = [];
  G.poseFreeze = true;
  G.poseNoClear = true;
  hideOverlays();
  if (name === 'cover') return poseCover(G);
  if (name === 'blast') return poseBlast(G);
  if (name === 'wave') return poseWave(G);
  if (name === 'gameover') return poseGameOver(G);
  return false;
}

// Cover: WAVE 05 — RING, charge 87% and frozen, CHAIN x3, score 12,480,
// 3 lives, a ring of enemies closing in on the ship — with the wave
// banner up (so the pattern name reads), a splitter menacingly close,
// a sniper's red aim line, and mixed enemy shapes so the threat reads
// at thumbnail size instead of one identical ring.
function poseCover(G) {
  G.wave = 5;
  G.patternName = 'RING';
  G.patternDesc = 'A full ring closes on your ship.';
  G.score = 12480;
  G.lives = 3;
  G.chain = 3;
  G.bestChain = 3;
  G.chainShownUntil = G.time + 30;
  G.charge = 87;
  G.charging = true;
  G.bannerUntil = 0; // No banner on the cover: the wave name already
  // reads in the HUD, and the banner would collide with the 87% label.
  var n = 12;
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + 0.3;
    var d = 150 + (i % 3) * 45;
    var type = i % 4 === 0 ? 'drifter' : 'ringling';
    var t = ENEMY_TYPES[type];
    G.enemies.push({
      type: type, x: G.ship.x + Math.cos(a) * d, y: G.ship.y + Math.sin(a) * d,
      r: t.r, value: t.value, color: t.color, speed: t.speed, angle: a,
      wobble: G.rng() * 6, wobbleSpeed: 1.6, fireTimer: 0, telegraph: 0,
      vx: 0, vy: 0, bornAt: G.time,
    });
  }
  // Two darts diving in from the top corners for a near-miss read.
  G.enemies.push({
    type: 'dart', x: 480, y: 120, r: 12, value: 15, color: '#FF8C42',
    speed: 118, angle: 0, wobble: 0, wobbleSpeed: 0, fireTimer: 0, telegraph: 0,
    vx: 130, vy: 130, bornAt: G.time,
  });
  G.enemies.push({
    type: 'dart', x: 820, y: 110, r: 12, value: 15, color: '#FF8C42',
    speed: 118, angle: 0, wobble: 0, wobbleSpeed: 0, fireTimer: 0, telegraph: 0,
    vx: -130, vy: 135, bornAt: G.time,
  });
  // Nearest threat: a splitter almost touching the frozen ship.
  G.enemies.push({
    type: 'splitter', x: G.ship.x + 88, y: G.ship.y - 52, r: 19, value: 20,
    color: '#E8A33D', speed: 48, angle: -0.5, wobble: 1.2, wobbleSpeed: 1.8,
    fireTimer: 0, telegraph: 0, vx: 0, vy: 0, bornAt: G.time,
  });
  // A sniper holding range, red aim line on the ship.
  G.enemies.push({
    type: 'sniper', x: G.ship.x - 330, y: G.ship.y + 150, r: 14, value: 25,
    color: '#E63946', speed: 40, angle: 0, wobble: 2.1, wobbleSpeed: 1.5,
    fireTimer: 30, telegraph: 30, vx: 0, vy: 0, bornAt: G.time,
  });
  updateLivesHud(G);
  updateWaveHud(G);
  return true;
}

// Blast: the moment the shockwave lets go at 100% charge — the wave is
// fired 0.55 s after load so the driver catches it mid-expansion, with
// enemies shattering and CHAIN x4 on the board.
function poseBlast(G) {
  G.wave = 5;
  G.patternName = 'RING';
  G.patternDesc = 'A full ring closes on your ship.';
  G.score = 13120;
  G.lives = 3;
  G.chain = 4;
  G.bestChain = 4;
  G.chainShownUntil = G.time + 30;
  G.charge = 100;
  G.charging = true;
  G.bannerUntil = 0;
  G.poseBlastAt = G.time + 0.55;
  var n = 12;
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + 0.1;
    var d = 230 + (i % 2) * 70;
    G.enemies.push({
      type: i % 4 === 0 ? 'drifter' : 'ringling',
      x: G.ship.x + Math.cos(a) * d, y: G.ship.y + Math.sin(a) * d,
      r: 13, value: 15, color: '#FFB347', speed: 58, angle: a,
      wobble: G.rng() * 6, wobbleSpeed: 1.6, fireTimer: 0, telegraph: 0,
      vx: 0, vy: 0, bornAt: G.time,
    });
  }
  updateLivesHud(G);
  updateWaveHud(G);
  return true;
}

// Wave: WAVE 07 — SPLITTERS with its banner up, score 21,350, 2 lives,
// splitters and their minis on screen — escalation you can read.
function poseWave(G) {
  G.wave = 7;
  G.patternName = 'SPLITTERS';
  G.patternDesc = 'Blast them small — they burst into two.';
  G.score = 21350;
  G.lives = 2;
  G.chain = 2;
  G.bestChain = 4;
  G.chainShownUntil = G.time + 30;
  G.charge = 0;
  G.charging = false;
  G.bannerUntil = G.time + 30;
  var spots = [
    [300, 180, 'splitter'], [980, 160, 'splitter'], [1020, 520, 'splitter'],
    [240, 540, 'splitter'], [640, 130, 'splitter'], [900, 360, 'drifter'],
    [380, 380, 'mini'], [760, 500, 'mini'], [560, 560, 'drifter'],
  ];
  for (var i = 0; i < spots.length; i++) {
    var s = spots[i];
    var t = ENEMY_TYPES[s[2]];
    G.enemies.push({
      type: s[2], x: s[0], y: s[1], r: t.r, value: t.value, color: t.color,
      speed: t.speed, angle: 0, wobble: G.rng() * 6, wobbleSpeed: 1.8,
      fireTimer: 0, telegraph: 0, vx: 0, vy: 0, bornAt: G.time,
    });
  }
  updateLivesHud(G);
  updateWaveHud(G);
  return true;
}

// Game over: FINAL SCORE 24,890 big, BEST CHAIN x4, the cause of death,
// and "press R to restart".
function poseGameOver(G) {
  G.score = 24890;
  G.lives = 0;
  G.wave = 8;
  G.patternName = 'SNIPER NEST';
  G.bestChain = 4;
  G.chain = 1;
  G.kills = 187;
  G.blasts = 23;
  G.deathCause = 'HIT BY DRIFTER — WAVE 08';
  setState(G, 'gameover');
  return true;
}

// Hides both overlays (title + game over) for gameplay poses.
function hideOverlays() {
  var t = document.getElementById('title-screen');
  if (t) t.style.display = 'none';
  var o = document.getElementById('gameover-screen');
  if (o) o.style.display = 'none';
}
