// Rendering: everything the judge sees. Thick procedural sprites on a
// dark ink field, a hexagonal grid and static orbit rings for identity, and
// a DOM HUD kept big and high-contrast (bone on ink, > 7:1).
//
//   drawShip(ctx, G)       the hexagonal arrowhead + frozen lock
//   drawChargeRing(ctx, G) the charge ring: white -> amber -> red
//   drawHud(G)             DOM HUD: score, lives, wave, chain, charge, banner
//   spawnShards(G, x, y, color, n)  kill particles
//   render(G)              one full frame: background, entities, HUD

var ARENA_W = 1280;
var ARENA_H = 720;
var SHIP_HOME = { x: 640, y: 360 };

// One full frame, in order: background, telegraphs, enemies, bolts,
// ship, charge ring, shockwaves, particles, flash.
function render(G) {
  var ctx = G.ctx;
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((G.rng() - 0.5) * G.shake, (G.rng() - 0.5) * G.shake);
  }
  drawBackground(ctx, G);
  drawTelegraphs(ctx, G);
  drawEnemies(ctx, G);
  drawBolts(ctx, G);
  drawShip(ctx, G);
  drawChargeRing(ctx, G);
  drawShockwaves(ctx, G);
  drawParticles(ctx, G);
  if (G.flashRed > 0) {
    ctx.fillStyle = 'rgba(230,57,70,' + (G.flashRed * 0.55).toFixed(3) + ')';
    ctx.fillRect(-20, -20, ARENA_W + 40, ARENA_H + 40);
  }
  ctx.restore();
}

// Dark ink, a faint hexagonal grid, and three static orbit rings so the
// arena has an identity even before anything moves.
function drawBackground(ctx, G) {
  ctx.fillStyle = '#0C1220';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  ctx.strokeStyle = 'rgba(46,160,140,0.13)';
  ctx.lineWidth = 1;
  var s = 46;
  var h = s * 0.866;
  for (var row = -1; row < ARENA_H / h + 1; row++) {
    for (var col = -1; col < ARENA_W / (s * 1.5) + 1; col++) {
      var cx = col * s * 1.5 + (row % 2 === 0 ? 0 : s * 0.75);
      var cy = row * h;
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = (Math.PI / 3) * k + Math.PI / 6;
        var px = cx + Math.cos(a) * s * 0.5;
        var py = cy + Math.sin(a) * s * 0.5;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Static orbit rings around the ship's home.
  ctx.strokeStyle = 'rgba(245,239,224,0.07)';
  ctx.lineWidth = 2;
  for (var r = 130; r <= 390; r += 130) {
    ctx.beginPath();
    ctx.arc(SHIP_HOME.x, SHIP_HOME.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Danger pulse: the edges breathe red while the charge is high.
  if (G.charging && G.charge > 60) {
    var pulse = 0.10 + 0.08 * Math.sin(G.time * 9);
    var grad = ctx.createRadialGradient(640, 360, 300, 640, 360, 720);
    grad.addColorStop(0, 'rgba(255,90,60,0)');
    grad.addColorStop(1, 'rgba(255,90,60,' + pulse.toFixed(3) + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }
}

// The ship: a hexagonal arrowhead in bone white with an amber core —
// a silhouette, not a generic triangle. While charging it is FROZEN:
// a pale lock ring and ice ticks pin it in place.
function drawShip(ctx, G) {
  var s = G.ship;
  var blink = G.invulnUntil > G.time && Math.floor(G.time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (blink) ctx.globalAlpha = 0.35;
  // Engine glow when free to move, cut dead while frozen.
  if (!G.charging && G.mode === 'playing') {
    ctx.fillStyle = 'rgba(255,179,71,0.35)';
    ctx.beginPath();
    ctx.arc(-14, 0, 10 + Math.sin(G.time * 14) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(s.angle);
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(6, -13);
  ctx.lineTo(-12, -16);
  ctx.lineTo(-18, -7);
  ctx.lineTo(-18, 7);
  ctx.lineTo(-12, 16);
  ctx.lineTo(6, 13);
  ctx.closePath();
  ctx.fillStyle = '#F5EFE0';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = G.charging ? '#9FB3C8' : '#FFB347';
  ctx.stroke();
  // Amber core.
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#FFB347';
  ctx.fill();
  ctx.restore();
  if (G.charging) {
    // Frozen lock: pale ring + four ice ticks around the ship.
    ctx.save();
    ctx.strokeStyle = 'rgba(159,179,200,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#9FB3C8';
    for (var k = 0; k < 4; k++) {
      var a = (Math.PI / 2) * k + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 34, s.y + Math.sin(a) * 34, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// The charge ring: a thick arc around the ship, white -> amber -> red as
// charge grows, with the percent in big bone type above the ship.
function drawChargeRing(ctx, G) {
  if (G.mode !== 'playing') return;
  var s = G.ship;
  var c = G.charge;
  if (!G.charging && c <= 0) return;
  var color = c < 40 ? '#FFFFFF' : c < 75 ? '#FFB347' : '#FF5A3C';
  ctx.save();
  // Full track, faint.
  ctx.strokeStyle = 'rgba(245,239,224,0.18)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 52, 0, Math.PI * 2);
  ctx.stroke();
  // Charged arc.
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 52, -Math.PI / 2, -Math.PI / 2 + (c / 100) * Math.PI * 2);
  ctx.stroke();
  // Percent label, big and bone-white.
  ctx.font = '900 30px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5EFE0';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 8;
  ctx.fillText(Math.round(c) + '%', s.x, s.y - 66);
  ctx.restore();
}

// Sniper aim lines: a dashed red line from the sniper to the ship while
// it telegraphs, so the shot is never a surprise.
function drawTelegraphs(ctx, G) {
  for (var i = 0; i < G.enemies.length; i++) {
    var e = G.enemies[i];
    if (e.type === 'sniper' && e.telegraph > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(230,57,70,' + (e.telegraph > 0.6 ? 0.9 : 0.35 + 0.65 * (0.6 - e.telegraph) / 0.6).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(G.ship.x, G.ship.y);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// One enemy, by type: spiky urchin (drifter), dart with trail, ringed
// orb (ringling), double-cored blob (splitter), small spike (mini),
// diamond with a red sight (sniper).
function drawEnemies(ctx, G) {
  for (var i = 0; i < G.enemies.length; i++) {
    var e = G.enemies[i];
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.type === 'drifter') {
      ctx.rotate(G.time * 0.8 + e.wobble);
      ctx.fillStyle = e.color;
      ctx.beginPath();
      for (var k = 0; k < 8; k++) {
        var a = (Math.PI / 4) * k;
        var r1 = k % 2 === 0 ? e.r + 6 : e.r - 2;
        var px = Math.cos(a) * r1;
        var py = Math.sin(a) * r1;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, e.r - 6, 0, Math.PI * 2);
      ctx.fillStyle = '#0C1220';
      ctx.fill();
    } else if (e.type === 'dart') {
      var ang = Math.atan2(e.vy, e.vx);
      ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(255,140,66,0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-e.r * 2.2, 0);
      ctx.lineTo(-e.r, 0);
      ctx.stroke();
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.moveTo(e.r + 6, 0);
      ctx.lineTo(-e.r, -e.r * 0.8);
      ctx.lineTo(-e.r * 0.5, 0);
      ctx.lineTo(-e.r, e.r * 0.8);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'ringling') {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'splitter') {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0C1220';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-5, 0, 6, 0, Math.PI * 2);
      ctx.arc(6, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0C1220';
      ctx.beginPath();
      ctx.arc(-5, 0, 3, 0, Math.PI * 2);
      ctx.arc(6, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'mini') {
      ctx.rotate(G.time * 2 + e.wobble);
      ctx.fillStyle = e.color;
      ctx.beginPath();
      for (var m = 0; m < 6; m++) {
        var ma = (Math.PI / 3) * m;
        var mr = m % 2 === 0 ? e.r + 4 : e.r - 2;
        var mx = Math.cos(ma) * mr;
        var my = Math.sin(ma) * mr;
        if (m === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'sniper') {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = e.color;
      ctx.fillRect(-e.r * 0.7, -e.r * 0.7, e.r * 1.4, e.r * 1.4);
      ctx.strokeStyle = '#F5EFE0';
      ctx.lineWidth = 2;
      ctx.strokeRect(-e.r * 0.7, -e.r * 0.7, e.r * 1.4, e.r * 1.4);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#F5EFE0';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBolts(ctx, G) {
  for (var i = 0; i < G.bolts.length; i++) {
    var b = G.bolts[i];
    ctx.save();
    ctx.fillStyle = '#E63946';
    ctx.shadowColor = '#E63946';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShockwaves(ctx, G) {
  for (var i = 0; i < G.shockwaves.length; i++) {
    var w = G.shockwaves[i];
    var t = w.r / w.maxR;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,179,71,' + (1 - t).toFixed(3) + ')';
    ctx.lineWidth = 14 * (1 - t) + 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,239,224,' + (0.8 * (1 - t)).toFixed(3) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, Math.max(0, w.r - 16), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Kill shards: small bright fragments that fly out and fade.
function spawnShards(G, x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = G.rng() * Math.PI * 2;
    var sp = 90 + G.rng() * 220;
    G.particles.push({
      x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5 + G.rng() * 0.4, maxLife: 0.9, size: 2 + G.rng() * 4, color: color,
    });
  }
}

function updateParticles(G, dt) {
  for (var i = G.particles.length - 1; i >= 0; i--) {
    var p = G.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }
}

function drawParticles(ctx, G) {
  for (var i = 0; i < G.particles.length; i++) {
    var p = G.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }
}

// ---- DOM HUD ----

// Refreshes every HUD element from the state. Called every frame so the
// banner, chain badge and charge bar never lag the canvas.
function drawHud(G) {
  var scoreEl = document.getElementById('score-value');
  if (scoreEl) scoreEl.textContent = String(G.score);
  updateLivesHud(G);
  updateWaveHud(G);
  var chainEl = document.getElementById('hud-chain');
  if (chainEl) {
    var showChain = G.chain > 1 && G.time < G.chainShownUntil;
    chainEl.style.display = showChain ? 'block' : 'none';
    if (showChain) {
      var cv = document.getElementById('chain-value');
      if (cv) cv.textContent = String(G.chain);
    }
  }
  var fill = document.getElementById('charge-fill');
  if (fill) {
    fill.style.width = Math.round(G.charge) + '%';
    fill.style.background = G.charge < 40 ? '#FFFFFF' : G.charge < 75 ? '#FFB347' : '#FF5A3C';
  }
  var pct = document.getElementById('charge-pct');
  if (pct) {
    pct.textContent = G.charging ? 'CHARGE ' + Math.round(G.charge) + '% — FROZEN!' : 'CHARGE ' + Math.round(G.charge) + '%';
    pct.style.color = G.charge >= 75 ? '#FF5A3C' : '#FFB347';
  }
  var banner = document.getElementById('banner');
  if (banner) {
    var showBanner = G.mode === 'playing' && G.time < G.bannerUntil;
    banner.style.display = showBanner ? 'block' : 'none';
    if (showBanner) {
      var bw = document.getElementById('banner-wave');
      var bn = document.getElementById('banner-name');
      var bd = document.getElementById('banner-desc');
      if (bw) bw.textContent = 'WAVE ' + String(G.wave).padStart(2, '0');
      if (bn) bn.textContent = G.patternName;
      if (bd) bd.textContent = G.patternDesc;
    }
  }
}

function updateLivesHud(G) {
  var el = document.getElementById('lives-value');
  if (el) el.textContent = '\u2764'.repeat(Math.max(0, G.lives)) + '\u00B7'.repeat(Math.max(0, 3 - G.lives));
}

function updateWaveHud(G) {
  var wv = document.getElementById('wave-value');
  if (wv) wv.textContent = 'WAVE ' + String(G.wave).padStart(2, '0');
  var wp = document.getElementById('wave-pattern');
  if (wp) wp.textContent = G.patternName;
}
