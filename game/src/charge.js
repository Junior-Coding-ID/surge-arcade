// The charge-and-blast core. One rule, one trade-off: while the ship
// charges it is FROZEN (it cannot nudge away), enemies keep closing in, and
// the blast is worth more the longer you dared to wait.
//
//   tickCharge(G, dt)   grows charge while held, freezes the ship
//   releaseBlast(G)     fires the shockwave, scores every kill it makes
//   blastRadius(charge) the shockwave's reach in pixels

var CHARGE_RATE = 45; // percent per second: ~2.2 s to a full charge
var BLAST_BASE_RADIUS = 130;
var BLAST_RADIUS_PER_CHARGE = 3.1; // +310 px at 100% charge
var BLAST_SPEED = 950; // px per second the shockwave front travels

// The shockwave's reach for a charge of 0-100.
function blastRadius(charge) {
  return BLAST_BASE_RADIUS + charge * BLAST_RADIUS_PER_CHARGE;
}

// Grows charge while the hold is down; the ship stays frozen the whole
// time (see main.js: steering is ignored while charging). Charge decays
// slowly when the hold is released without a blast only if the player
// taps without firing — a tap under 8% simply fizzles, it never fires.
// A posed charge (screenshots) is frozen: it never grows or releases
// on its own, so the posed percent is exactly what the shot shows.
function tickCharge(G, dt) {
  if (G.mode !== 'playing' || G.poseFreeze) return;
  if (readChargeHold()) {
    if (!G.charging) {
      G.charging = true;
      chargeStartSound();
    }
    G.charge = Math.min(100, G.charge + CHARGE_RATE * dt);
  } else if (G.charging) {
    releaseBlast(G);
  }
}

// Fires the shockwave from the ship. Enemies die as the front passes them;
// a kill's value is its base value times charge/10 (100% charge = 10x),
// times the chain multiplier when 3+ die in this one blast. Splitters
// burst into two minis instead of dying outright. A blast under 8%
// fizzles with no shockwave and no score.
function releaseBlast(G) {
  G.charging = false;
  if (G.charge < 8) {
    G.charge = 0;
    return;
  }
  var charge = G.charge;
  G.charge = 0;
  var radius = blastRadius(charge);
  G.shockwaves.push({ x: G.ship.x, y: G.ship.y, r: 30, maxR: radius, speed: BLAST_SPEED });
  G.blasts++;
  blastSound(charge);
  G.shake = Math.min(14, 4 + charge * 0.1);
  // Kills are resolved when the front reaches each enemy (see
  // updateShockwaves in main.js), so the blast's chain is counted there.
  // Store the blast's charge on the wave so kills score at this charge.
  G.shockwaves[G.shockwaves.length - 1].charge = charge;
  G.shockwaves[G.shockwaves.length - 1].kills = 0;
}

// Advances every live shockwave one step and scores the enemies its front
// has just passed. Called from the game loop.
function updateShockwaves(G, dt) {
  for (var i = G.shockwaves.length - 1; i >= 0; i--) {
    var w = G.shockwaves[i];
    var prevR = w.r;
    w.r = Math.min(w.maxR, w.r + w.speed * dt);
    for (var j = G.enemies.length - 1; j >= 0; j--) {
      var e = G.enemies[j];
      var d = Math.hypot(e.x - w.x, e.y - w.y);
      if (d - e.r <= w.r && d + e.r > prevR) {
        killByBlast(G, e, w);
        G.enemies.splice(j, 1);
      }
    }
    if (w.r >= w.maxR) {
      // The blast is spent: settle its chain bonus now.
      settleChain(G, w);
      G.shockwaves.splice(i, 1);
    }
  }
}

// Scores one enemy killed by a blast: base value x charge/10, then the
// chain multiplier is applied when the blast settles (settleChain).
function killByBlast(G, e, wave) {
  wave.kills++;
  var mult = Math.max(1, wave.charge / 10);
  var points = Math.round(e.value * mult);
  if (e.type === 'splitter') {
    // Splitters burst into two fast minis instead of dying outright.
    splitOnHit(G, e);
    G.kills++;
    spawnShards(G, e.x, e.y, e.color, 10);
    addScore(G, points);
    return;
  }
  G.kills++;
  G.lastKillAt = G.time;
  spawnShards(G, e.x, e.y, e.color, 14);
  addScore(G, points);
  if (wave.kills === 3 || wave.kills === 6 || wave.kills === 9) {
    G.chainFlash = 0.6;
  }
}

// Turns a blast's kill count into a CHAIN multiplier: 3-5 kills = x2,
// 6-8 = x3, 9+ = x4. The bonus is added on top of the per-kill score.
function settleChain(G, wave) {
  var kills = wave.kills;
  var chain = kills >= 9 ? 4 : kills >= 6 ? 3 : kills >= 3 ? 2 : 1;
  if (chain > 1) {
    G.chain = chain;
    G.bestChain = Math.max(G.bestChain, chain);
    G.chainShownUntil = G.time + 2.5;
    // Chain bonus: the whole blast pays again, (chain-1)x over.
    var bonus = Math.round(wave.charge * kills * (chain - 1));
    addScore(G, bonus);
    chainSound(chain);
  } else {
    G.chain = 1;
  }
}
