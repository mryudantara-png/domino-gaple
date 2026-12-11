let audioCtx = null;
let bgmEnabled = true;
let sfxEnabled = true;
let bgmTimer = null;
let bgmStep = 0;
let nextNoteTime = 0;
let bgmAudioEl = null;

const customAudioAvailability = new Map();

// Cheerful 112 BPM tropical island marimba melody (C major / pentatonic island bounce)
const STEP_SEC = 60 / 112 / 2; // eighth-note step (~0.268s)
const MELODY_NOTES = [
  523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
  523.25, 587.33, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
  698.46, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33, 659.25,
  783.99, 659.25, 587.33, 523.25, 587.33, 0, 523.25, 0
];
const BASS_NOTES = [
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  146.83, 0, 220.0, 0, 196.0, 0, 146.83, 0,
  174.61, 0, 220.0, 0, 130.81, 0, 196.0, 0,
  196.0, 0, 146.83, 0, 130.81, 0, 130.81, 0
];

function ensureAudioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getSfxContext() {
  if (!sfxEnabled) return null;
  return ensureAudioContext();
}

export function isBgmEnabled() {
  return bgmEnabled;
}

export function isSfxEnabled() {
  return sfxEnabled;
}

export function isSoundMuted() {
  return !bgmEnabled && !sfxEnabled;
}

export function setBgmEnabled(enabled) {
  bgmEnabled = Boolean(enabled);
  if (bgmEnabled) {
    startBgm();
  } else {
    stopBgm();
  }
  return bgmEnabled;
}

export function setSfxEnabled(enabled) {
  sfxEnabled = Boolean(enabled);
  if (!sfxEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
  return sfxEnabled;
}

export function toggleBgm() {
  return setBgmEnabled(!bgmEnabled);
}

export function toggleSfx() {
  const next = setSfxEnabled(!sfxEnabled);
  if (next) playTurnChime();
  return next;
}

/**
 * Master toggle used by the top-right Sound button:
 * mutes both BGM and SFX if either is active, or unmutes both.
 * @returns {boolean} new muted state
 */
export function toggleSoundMute() {
  const currentlyMuted = isSoundMuted();
  if (currentlyMuted) {
    bgmEnabled = true;
    sfxEnabled = true;
    startBgm();
    playTurnChime();
  } else {
    bgmEnabled = false;
    sfxEnabled = false;
    stopBgm();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
  return isSoundMuted();
}

async function probeCustomAudio(path) {
  if (customAudioAvailability.has(path)) {
    return customAudioAvailability.get(path);
  }
  try {
    const res = await fetch(path, { method: "HEAD" });
    const ok = res.ok;
    customAudioAvailability.set(path, ok);
    return ok;
  } catch {
    customAudioAvailability.set(path, false);
    return false;
  }
}

function scheduleBgmStep(ctx, stepIdx, when) {
  const melodyFreq = MELODY_NOTES[stepIdx % MELODY_NOTES.length];
  const bassFreq = BASS_NOTES[stepIdx % BASS_NOTES.length];

  if (melodyFreq > 0) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(melodyFreq, when);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(0.055, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.24);
  }

  if (bassFreq > 0) {
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = "triangle";
    bass.frequency.setValueAtTime(bassFreq, when);
    bassGain.gain.setValueAtTime(0.001, when);
    bassGain.gain.linearRampToValueAtTime(0.048, when + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.001, when + 0.25);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(when);
    bass.stop(when + 0.26);
  }

  // Light tropical clave/shaker pulse on off-beats
  if (stepIdx % 2 === 1) {
    const clave = ctx.createOscillator();
    const claveGain = ctx.createGain();
    clave.type = "triangle";
    clave.frequency.setValueAtTime(1650, when);
    claveGain.gain.setValueAtTime(0.012, when);
    claveGain.gain.exponentialRampToValueAtTime(0.0005, when + 0.035);
    clave.connect(claveGain);
    claveGain.connect(ctx.destination);
    clave.start(when);
    clave.stop(when + 0.04);
  }
}

export async function startBgm() {
  if (!bgmEnabled) return;
  if (bgmTimer !== null || (bgmAudioEl && !bgmAudioEl.paused)) return;

  const hasMp3 = await probeCustomAudio("assets/sfx/bgm.mp3");
  if (!bgmEnabled) return;

  if (hasMp3) {
    try {
      if (!bgmAudioEl) {
        bgmAudioEl = new Audio("assets/sfx/bgm.mp3");
        bgmAudioEl.loop = true;
        bgmAudioEl.volume = 0.28;
      }
      await bgmAudioEl.play();
      return;
    } catch {
      // Fall back to Web Audio tropical loop
    }
  }

  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    nextNoteTime = ctx.currentTime + 0.06;
    bgmTimer = window.setInterval(() => {
      if (!bgmEnabled || !audioCtx || audioCtx.state !== "running") return;
      while (nextNoteTime < audioCtx.currentTime + 0.18) {
        scheduleBgmStep(audioCtx, bgmStep, nextNoteTime);
        nextNoteTime += STEP_SEC;
        bgmStep = (bgmStep + 1) % MELODY_NOTES.length;
      }
    }, 80);
  } catch {
    // Ignore audio errors
  }
}

export function stopBgm() {
  if (bgmTimer !== null) {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (bgmAudioEl) {
    try {
      bgmAudioEl.pause();
    } catch {
      // Ignore
    }
  }
}

/**
 * Play custom MP3 in `assets/sfx/${key}.mp3` if present, otherwise speak Indonesian phrase via Web Speech API.
 * @param {string} key
 * @param {string} phrase
 * @param {{rate?: number, pitch?: number, interrupt?: boolean}} [opts]
 */
export async function playVoiceSfx(key, phrase, opts = {}) {
  if (!sfxEnabled) return;

  const mp3Path = `assets/sfx/${key}.mp3`;
  const hasMp3 = await probeCustomAudio(mp3Path);
  if (!sfxEnabled) return;

  if (hasMp3) {
    try {
      const audio = new Audio(mp3Path);
      audio.volume = 0.9;
      await audio.play();
      return;
    } catch {
      // Fall back to Web Speech API
    }
  }

  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const synth = window.speechSynthesis;
    if (opts.interrupt) {
      synth.cancel();
    }
    const utter = new SpeechSynthesisUtterance(phrase);
    const voices = synth.getVoices ? synth.getVoices() : [];
    const idVoice = voices.find((v) =>
      String(v.lang || "").toLowerCase().startsWith("id")
    );
    if (idVoice) {
      utter.voice = idVoice;
    }
    utter.lang = "id-ID";
    utter.rate = opts.rate || 1.06;
    utter.pitch = opts.pitch || 1.08;
    utter.volume = 0.95;
    synth.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

export function speakPass() {
  playVoiceSfx("lewat", "Lewat!", { rate: 1.12, pitch: 1.05, interrupt: true });
}

export function speakWinOutcome({ tierKey, tierLabel, didWin }) {
  if (!sfxEnabled) return;
  const shouldAnnounceTier = tierKey && tierKey !== "single";
  if (shouldAnnounceTier) {
    playVoiceSfx(tierKey, `${tierLabel}!`, {
      rate: 1.04,
      pitch: 1.15,
      interrupt: true
    });
  }

  window.setTimeout(
    () => {
      if (!sfxEnabled) return;
      if (didWin) {
        playVoiceSfx("win", "Yeay, kamu menang loski!", {
          rate: 1.08,
          pitch: 1.16,
          interrupt: !shouldAnnounceTier
        });
      } else {
        playVoiceSfx("lose", "Sayang sekali waluh, kamu kalah", {
          rate: 0.98,
          pitch: 0.95,
          interrupt: !shouldAnnounceTier
        });
      }
    },
    shouldAnnounceTier ? 650 : 120
  );
}

/**
 * Crisp domino clack sound using filtered noise burst + woody triangle thud.
 */
export function playTileClack() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.065);
    oscGain.gain.setValueAtTime(0.3, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);

    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1750, now);
    filter.Q.setValueAtTime(1.8, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.34, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // Ignore audio errors
  }
}

export function playPickupTick() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // Ignore
  }
}

export function playTurnChime() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  } catch {
    // Ignore
  }
}

export function playPassSound() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [240, 175];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.13, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  } catch {
    // Ignore
  }
}

export function playTimerTick() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(980, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  } catch {
    // Ignore
  }
}

export function playCoinCascade() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i += 1) {
      const start = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1480 + i * 110, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    }
  } catch {
    // Ignore
  }
}

export function playWinFanfare() {
  try {
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // Ignore
  }
}
