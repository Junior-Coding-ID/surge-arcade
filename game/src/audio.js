// Procedural WebAudio: no sound files, nothing over the network. The
// context is created lazily on the first user gesture (browser autoplay
// policy); every call is a no-op until then, so headless screenshots
// never fail on audio.
//
//   chargeHum(charge)  a rising hum while charging (pitch follows charge)
//   blastBoom(charge)  a low boom + noise burst sized to the blast
//   chargeStartSound / hitSound / chainSound / sniperAimSound /
//   sniperFireSound / waveSound

var AudioSys = {
  ctx: null,
  master: null,
  humOsc: null,
  humGain: null,
  muted: false,
};

// Creates the context on first use. Safe to call before any gesture:
// it just stays null until the browser allows it.
function ensureAudio() {
  if (AudioSys.ctx) return AudioSys.ctx;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    AudioSys.ctx = new AC();
    AudioSys.master = AudioSys.ctx.createGain();
    AudioSys.master.gain.value = 0.35;
    AudioSys.master.connect(AudioSys.ctx.destination);
  } catch (err) {
    AudioSys.ctx = null;
  }
  return AudioSys.ctx;
}

function toggleMute() {
  AudioSys.muted = !AudioSys.muted;
  if (AudioSys.master) AudioSys.master.gain.value = AudioSys.muted ? 0 : 0.35;
  return AudioSys.muted;
}

// A short beep: one oscillator, quick decay. The building block for
// UI sounds.
function blip(freq, dur, type, vol) {
  var ctx = ensureAudio();
  if (!ctx || AudioSys.muted) return;
  try {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(AudioSys.master);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  } catch (err) { /* audio is cosmetic; never break the game */ }
}

// Noise burst through a low-pass filter: the blast's body.
function noiseBurst(dur, vol, cutoff) {
  var ctx = ensureAudio();
  if (!ctx || AudioSys.muted) return;
  try {
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    var g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(AudioSys.master);
    src.start();
  } catch (err) { /* cosmetic */ }
}

function chargeStartSound() {
  blip(180, 0.12, 'sawtooth', 0.12);
}

// The rising hum while charging: one oscillator whose pitch follows the
// charge percent. Started once, updated per frame, stopped on release.
function chargeHum(charge) {
  var ctx = ensureAudio();
  if (!ctx || AudioSys.muted) return;
  try {
    if (!AudioSys.humOsc) {
      AudioSys.humOsc = ctx.createOscillator();
      AudioSys.humGain = ctx.createGain();
      AudioSys.humOsc.type = 'sawtooth';
      AudioSys.humGain.gain.value = 0.05;
      AudioSys.humOsc.connect(AudioSys.humGain);
      AudioSys.humGain.connect(AudioSys.master);
      AudioSys.humOsc.start();
    }
    AudioSys.humOsc.frequency.setTargetAtTime(90 + charge * 4.2, ctx.currentTime, 0.03);
    AudioSys.humGain.gain.setTargetAtTime(0.04 + charge * 0.0009, ctx.currentTime, 0.05);
  } catch (err) { /* cosmetic */ }
}

function stopHum() {
  try {
    if (AudioSys.humOsc) {
      AudioSys.humOsc.stop();
      AudioSys.humOsc.disconnect();
      AudioSys.humOsc = null;
      AudioSys.humGain = null;
    }
  } catch (err) { /* cosmetic */ }
}

// The blast: a low sine drop plus a noise burst, both sized to charge.
function blastBoom(charge) {
  stopHum();
  var ctx = ensureAudio();
  if (!ctx || AudioSys.muted) return;
  try {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160 + charge, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.45);
    g.gain.setValueAtTime(0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    o.connect(g);
    g.connect(AudioSys.master);
    o.start();
    o.stop(ctx.currentTime + 0.55);
  } catch (err) { /* cosmetic */ }
  noiseBurst(0.4, 0.35, 900 + charge * 8);
}

function blastSound(charge) {
  blastBoom(charge);
}

function hitSound() {
  stopHum();
  noiseBurst(0.25, 0.4, 500);
  blip(70, 0.3, 'sawtooth', 0.3);
}

function chainSound(chain) {
  blip(520 + chain * 160, 0.16, 'square', 0.22);
  setTimeout(function () { blip(660 + chain * 160, 0.2, 'square', 0.22); }, 90);
}

function sniperAimSound() {
  blip(980, 0.08, 'sine', 0.12);
}

function sniperFireSound() {
  blip(220, 0.18, 'sawtooth', 0.2);
}

function waveSound() {
  blip(392, 0.14, 'triangle', 0.2);
  setTimeout(function () { blip(523, 0.18, 'triangle', 0.2); }, 120);
}
