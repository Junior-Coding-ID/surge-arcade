// Game entry: state, loop, and mode changes.
//
//   startGame()   wires the canvas, input and first frame, then runs
//   gameLoop(G)   one frame: read input, step the world, render, HUD
//   setState(G, s) 'title' | 'playing' | 'gameover'

var NUDGE_SPEED = 260; // px per second while free to move
var NUDGE_RADIUS = 110; // px from home the ship may wander
var WAVE_GAP = 1.2; // seconds between a clear and the next wave

// A fresh game state. The ship sits at its home in the arena's middle;
// everything else starts empty and wave 1 fills it in.
function newGame(seed) {
  return {
    mode: 'title',
    time: 0,
    rng: makeRng(seed || 1),
    canvas: null,
    ctx: null,
    ship: { x: SHIP_HOME.x, y: SHIP_HOME.y, r: 16, angle: 0 },
    score: 0,
    lives: 3,
    wave: 0,
    patternName: 'DRIFTERS',
    patternDesc: '',
    chain: 1,
    bestChain: 1,
    chainShownUntil: 0,
    chainFlash: 0,
    charge: 0,
    charging: false,
    enemies: [],
    bolts: [],
    particles: [],
    shockwaves: [],
    spawnQueue: [],
    spawnTimer: 0,
    bannerUntil: 0,
    nextWaveAt: 0,
    kills: 0,
    blasts: 0,
    invulnUntil: 0,
    shake: 0,
    flashRed: 0,
    deathCause: '',
    poseBlastAt: 0,
    poseFreeze: false,
    poseNoClear: false,
    lastTs: 0,
  };
}

var G = null;

// Wires everything and starts the loop. A ?pose=cover|blast|wave|
// gameover query jumps straight into that screenshot pose instead of
// the title screen.
function startGame() {
  var canvas = document.getElementById('game');
  var seed = (Date.now() % 2147483647) || 1;
  var params = new URLSearchParams(window.location.search);
  var pose = params.get('pose');
  if (pose) seed = POSE_SEED;
  G = newGame(seed);
  G.canvas = canvas;
  G.ctx = canvas.getContext('2d');
  bindInput(canvas);
  if (pose) {
    poseGame(G, pose);
    G.mode = pose === 'gameover' ? 'gameover' : 'playing';
  } else {
    setState(G, 'title');
  }
  G.lastTs = performance.now();
  requestAnimationFrame(function (ts) { gameLoop(G, ts); });
}

// One frame: advance the clock, read input, step the world, render.
function gameLoop(G, ts) {
  var dt = Math.min(0.05, Math.max(0, (ts - G.lastTs) / 1000));
  G.lastTs = ts;
  G.time += dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
  if (G.flashRed > 0) G.flashRed = Math.max(0, G.flashRed - dt);
  if (G.chainFlash > 0) G.chainFlash = Math.max(0, G.chainFlash - dt);

  if (Input.mutePressed) toggleMute();
  if (Input.restartPressed && G.mode !== 'title') restartGame(G);
  if (Input.startPressed && G.mode === 'title') setState(G, 'playing');

  if (G.mode === 'playing') {
    // A posed blast fires on its own clock (screenshot driver).
    if (G.poseBlastAt > 0 && G.time >= G.poseBlastAt) {
      G.poseBlastAt = 0;
      G.poseFreeze = false;
      releaseBlast(G);
    }
    steerShip(G, dt);
    tickCharge(G, dt);
    if (G.charging) chargeHum(G.charge);
    else stopHum();
    updateEnemies(G, dt);
    updateShockwaves(G, dt);
    updateParticles(G, dt);
    // Wave cleared: every enemy gone and nothing left to spawn.
    // (Poses suppress this: a screenshot tableau never advances.)
    if (!G.poseNoClear && G.wave > 0 && G.enemies.length === 0 && G.spawnQueue.length === 0 && G.shockwaves.length === 0) {
      if (G.nextWaveAt === 0) {
        var bonus = waveClearBonus(G);
        G.nextWaveAt = G.time + WAVE_GAP;
        G.bannerUntil = G.time + WAVE_GAP;
        G.patternName = 'WAVE CLEAR +' + bonus;
        G.patternDesc = '';
        waveSound();
      } else if (G.time >= G.nextWaveAt) {
        G.nextWaveAt = 0;
        spawnWave(G, G.wave + 1);
        waveSound();
      }
    }
  }
  render(G);
  drawHud(G);
  clearOneShotFlags();
  requestAnimationFrame(function (t) { gameLoop(G, t); });
}

// Nudges the ship with WASD/arrows — only while it is NOT charging.
// Charging freezes the ship in place: that is the whole gamble.
function steerShip(G, dt) {
  if (G.charging) return;
  var steer = readSteer();
  if (steer.x === 0 && steer.y === 0) return;
  var len = Math.hypot(steer.x, steer.y) || 1;
  var nx = G.ship.x + (steer.x / len) * NUDGE_SPEED * dt;
  var ny = G.ship.y + (steer.y / len) * NUDGE_SPEED * dt;
  var dx = nx - SHIP_HOME.x;
  var dy = ny - SHIP_HOME.y;
  var d = Math.hypot(dx, dy);
  if (d > NUDGE_RADIUS) {
    nx = SHIP_HOME.x + (dx / d) * NUDGE_RADIUS;
    ny = SHIP_HOME.y + (dy / d) * NUDGE_RADIUS;
  }
  G.ship.x = nx;
  G.ship.y = ny;
  G.ship.angle = Math.atan2(steer.y, steer.x);
}

// Switches mode and shows the right overlay. 'gameover' fills in the
// final score, best chain, cause of death and run stats.
function setState(G, state) {
  G.mode = state;
  var title = document.getElementById('title-screen');
  var over = document.getElementById('gameover-screen');
  if (state === 'title') {
    if (title) title.style.display = 'flex';
    if (over) over.style.display = 'none';
  } else if (state === 'playing') {
    if (title) title.style.display = 'none';
    if (over) over.style.display = 'none';
    if (G.wave === 0) spawnWave(G, 1);
  } else if (state === 'gameover') {
    stopHum();
    if (title) title.style.display = 'none';
    if (over) over.style.display = 'flex';
    var fs = document.getElementById('final-score');
    if (fs) fs.textContent = String(G.score);
    var bc = document.getElementById('best-chain');
    if (bc) bc.textContent = 'BEST CHAIN \u00D7' + G.bestChain;
    var dc = document.getElementById('death-cause');
    if (dc) dc.textContent = G.deathCause || 'THE SWARM GOT YOU';
    var st = document.getElementById('final-stats');
    if (st) {
      st.textContent = 'WAVE ' + String(G.wave).padStart(2, '0') + '  ·  ' + G.kills + ' KILLS  ·  ' + G.blasts + ' BLASTS';
    }
  }
}

// Restarts from scratch: fresh state, wave 1, straight into play.
function restartGame(G) {
  var seed = (Date.now() % 2147483647) || 1;
  var fresh = newGame(seed);
  fresh.canvas = G.canvas;
  fresh.ctx = G.ctx;
  fresh.lastTs = G.lastTs;
  var keys = Object.keys(fresh);
  for (var i = 0; i < keys.length; i++) G[keys[i]] = fresh[keys[i]];
  setState(G, 'playing');
}

// Boot once the page is ready.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startGame);
} else {
  startGame();
}
