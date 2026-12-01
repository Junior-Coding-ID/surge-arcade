// Scoring: every point is bought with risk. A kill pays its base value
// times charge/10, and a blast that kills 3+ at once pays a chain bonus on
// top. Dying costs a life, the whole charge, and the chain.
//
//   scoreKill(G, e, mult)  score one kill at a multiplier
//   chainBonus(G, kills)   the CHAIN x2/x3/x4 bonus for one blast
//   resetChain(G)          chain back to x1 (on death)
//   addScore(G, n)         adds points and refreshes the HUD
//   hitShip(G, e)          the ship is hit: lose a life, say why
//   waveClearBonus(G)      bonus for clearing a wave

// Scores one kill at a multiplier (charge/10 for a blast kill).
function scoreKill(G, e, mult) {
  var points = Math.round(e.value * mult);
  addScore(G, points);
  return points;
}

// The CHAIN bonus for one blast: 3-5 kills = x2, 6-8 = x3, 9+ = x4.
// The bonus is (chain-1) times the blast's kill count times its charge,
// added on top of the per-kill score.
function chainBonus(G, kills, charge) {
  var chain = kills >= 9 ? 4 : kills >= 6 ? 3 : kills >= 3 ? 2 : 1;
  if (chain <= 1) return 0;
  return Math.round(charge * kills * (chain - 1));
}

// Chain back to x1: on death, and when a blast kills fewer than 3.
function resetChain(G) {
  G.chain = 1;
}

// Adds points and refreshes the score HUD.
function addScore(G, n) {
  G.score += n;
  var el = document.getElementById('score-value');
  if (el) el.textContent = String(G.score);
}

// The ship is hit: lose one life, lose the whole charge and the chain,
// clear a small mercy ring so the player is not insta-killed twice, and
// say exactly what killed them. At 0 lives the game is over.
function hitShip(G, e) {
  if (G.invulnUntil >= G.time) return;
  G.lives--;
  G.charge = 0;
  G.charging = false;
  resetChain(G);
  G.invulnUntil = G.time + 1.6;
  G.shake = 16;
  G.flashRed = 0.35;
  var killer = e.type === 'sniper' ? 'SNIPER BOLT' : e.type.toUpperCase();
  G.deathCause = 'HIT BY ' + killer + ' — WAVE ' + String(G.wave).padStart(2, '0');
  hitSound();
  // Mercy burst: nearby enemies shatter so the player can breathe.
  for (var i = G.enemies.length - 1; i >= 0; i--) {
    var d = Math.hypot(G.enemies[i].x - G.ship.x, G.enemies[i].y - G.ship.y);
    if (d < 150) {
      spawnShards(G, G.enemies[i].x, G.enemies[i].y, G.enemies[i].color, 8);
      G.enemies.splice(i, 1);
    }
  }
  G.bolts.length = 0;
  updateLivesHud(G);
  if (G.lives <= 0) {
    setState(G, 'gameover');
  }
}

// Bonus for clearing a wave: the wave number times 50, plus 25 per life
// still held — surviving clean pays.
function waveClearBonus(G) {
  var bonus = G.wave * 50 + G.lives * 25;
  addScore(G, bonus);
  return bonus;
}
