export const DEMO_TRACKS = [
  { id: 'demo-electronic', title: 'Neon Pulse (Demo)', genre: 'electronic', duration: 65, url: './public/audio/electronic.wav' },
  { id: 'demo-rock', title: 'Solar Flare (Demo)', genre: 'rock', duration: 65, url: './public/audio/rock.wav' },
  { id: 'demo-classical', title: 'Glacial Nocturne (Demo)', genre: 'classical', duration: 65, url: './public/audio/classical.wav' },
  { id: 'demo-ambient', title: 'Deep Orbit (Demo)', genre: 'ambient', duration: 65, url: './public/audio/ambient.wav' },
  { id: 'demo-jazz', title: 'Midnight Velvet (Demo)', genre: 'jazz', duration: 65, url: './public/audio/jazz.wav' },
];

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function synthesizeDemoWav(genreId, durationSec = 32) {
  const sr = 22050;
  const total = sr * durationSec;
  const out = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.4) * Math.min(1, (durationSec - t) / 0.6);
    let sample = 0;

    if (genreId === 'electronic') {
      const beatPeriod = 0.46875; // 128 BPM
      const bp = (t % beatPeriod) / beatPeriod;
      const kick = Math.sin(2 * Math.PI * (140 * Math.exp(-bp * 16) + 42) * bp) * Math.exp(-bp * 9);
      const hat = (Math.random() * 2 - 1) * Math.exp(-(((t + beatPeriod * 0.5) % beatPeriod) / beatPeriod) * 28) * 0.22;
      const arpNotes = [110, 130.81, 164.81, 196, 220, 196, 164.81, 146.83];
      const note = arpNotes[Math.floor(t / (beatPeriod * 0.5)) % arpNotes.length];
      const saw = ((t * note) % 1) * 2 - 1;
      const sub = Math.sin(2 * Math.PI * 55 * t) * 0.35;
      sample = (kick * 0.7 + hat + saw * 0.22 + sub) * 0.72;
    } else if (genreId === 'rock') {
      const beatPeriod = 0.4285; // 140 BPM
      const bp = (t % beatPeriod) / beatPeriod;
      const kick = Math.sin(2 * Math.PI * (120 * Math.exp(-bp * 14) + 50) * bp) * Math.exp(-bp * 8);
      const snare = (Math.random() * 2 - 1) * Math.exp(-(((t + beatPeriod) % (beatPeriod * 2)) / (beatPeriod * 2)) * 18) * 0.45;
      const riffFreqs = [82.41, 82.41, 98.0, 110.0, 82.41, 123.47, 110.0, 98.0];
      const f = riffFreqs[Math.floor(t / (beatPeriod * 0.5)) % riffFreqs.length];
      const raw = Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.5 * t);
      const dist = Math.tanh(raw * 3.8) * 0.42;
      sample = (kick * 0.6 + snare + dist) * 0.75;
    } else if (genreId === 'classical') {
      const chordIdx = Math.floor(t / 4) % 4;
      const chords = [
        [220, 261.63, 329.63, 440],
        [174.61, 220, 261.63, 349.23],
        [196, 246.94, 293.66, 392],
        [164.81, 196, 246.94, 329.63],
      ];
      const ch = chords[chordIdx];
      const swell = 0.55 + 0.45 * Math.sin(2 * Math.PI * 0.125 * t);
      let strings = 0;
      for (let k = 0; k < ch.length; k++) {
        strings += Math.sin(2 * Math.PI * ch[k] * t + Math.sin(t * 4.5) * 0.04) * 0.18;
      }
      const cello = Math.sin(2 * Math.PI * (ch[0] * 0.5) * t) * 0.28;
      sample = (strings + cello) * swell * 0.8;
    } else if (genreId === 'ambient') {
      const swell = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.0625 * t);
      const pad1 = Math.sin(2 * Math.PI * 110 * t + Math.sin(t * 0.7) * 0.3) * 0.26;
      const pad2 = Math.sin(2 * Math.PI * 164.81 * t + Math.cos(t * 0.5) * 0.2) * 0.2;
      const pad3 = Math.sin(2 * Math.PI * 246.94 * t) * 0.12 * swell;
      const sub = Math.sin(2 * Math.PI * 55 * t) * 0.25;
      sample = (pad1 + pad2 + pad3 + sub) * (0.65 + 0.35 * swell);
    } else {
      // jazz
      const beatPeriod = 0.545; // 110 BPM
      const walk = [98, 110, 123.47, 130.81, 146.83, 130.81, 123.47, 110];
      const bassF = walk[Math.floor(t / beatPeriod) % walk.length];
      const bass = Math.sin(2 * Math.PI * bassF * t) * Math.exp(-((t % beatPeriod) / beatPeriod) * 2.5) * 0.42;
      const chordNotes = [261.63, 311.13, 392, 466.16];
      let keys = 0;
      const compEnv = Math.exp(-(((t + 0.15) % (beatPeriod * 1.5)) / (beatPeriod * 1.5)) * 4.5);
      for (let k = 0; k < chordNotes.length; k++) {
        keys += Math.sin(2 * Math.PI * chordNotes[k] * t) * 0.11 * compEnv;
      }
      const brush = (Math.random() * 2 - 1) * 0.06 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (t / beatPeriod)));
      sample = (bass + keys + brush) * 0.8;
    }

    out[i] = sample * env;
  }

  return URL.createObjectURL(encodeWav(out, sr));
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.gainNode = null;
    this.source = null;
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.loop = false;

    this.freqData = null;
    this.demoUrls = new Map();
    this.currentObjectUrl = null;

    this.prevEnergy = 0;
    this.longEnergy = 0.05;
    this.onsetTimes = [];
    this.lastBeatTime = 0;

    this.metrics = {
      bass: 0,
      lowMid: 0,
      mid: 0,
      high: 0,
      overall: 0,
      beat: 0,
      dynamics: 0,
      centroid: 0.5,
    };

    this.detectedGenre = 'electronic';
    this.genreConfidence = 0;
  }

  async initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.82;

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 0.8;

      this.source = this.ctx.createMediaElementSource(this.audio);
      this.source.connect(this.analyser);
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);

      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  loadDemo(track) {
    this.audio.pause();
    this.audio.src = track.url;
    this.audio.currentTime = 0;
    this.audio.load();
    this.resetAnalysis();
  }

  loadFile(file) {
    this.audio.pause();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
    }
    this.currentObjectUrl = URL.createObjectURL(file);
    this.audio.src = this.currentObjectUrl;
    this.audio.currentTime = 0;
    this.audio.load();
    this.resetAnalysis();
  }

  resetAnalysis() {
    this.prevEnergy = 0;
    this.longEnergy = 0.05;
    this.onsetTimes = [];
    this.lastBeatTime = 0;
  }

  async play() {
    await this.initContext();
    await this.audio.play();
  }

  pause() {
    this.audio.pause();
  }

  restart() {
    this.audio.currentTime = 0;
    this.resetAnalysis();
  }

  seek(time) {
    if (Number.isFinite(time)) {
      this.audio.currentTime = Math.max(0, Math.min(this.audio.duration || 0, time));
    }
  }

  setVolume(val) {
    const v = Math.max(0, Math.min(1, val));
    if (this.gainNode) {
      this.gainNode.gain.value = v;
    } else {
      this.audio.volume = v;
    }
  }

  update() {
    if (!this.analyser || !this.freqData || this.audio.paused) {
      // Gentle decay when paused
      this.metrics.bass *= 0.92;
      this.metrics.lowMid *= 0.92;
      this.metrics.mid *= 0.92;
      this.metrics.high *= 0.92;
      this.metrics.overall *= 0.92;
      this.metrics.beat *= 0.85;
      return this.metrics;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length;
    const nyquist = this.ctx.sampleRate / 2;
    const binHz = nyquist / len;

    const bandAvg = (minHz, maxHz) => {
      const start = Math.max(0, Math.floor(minHz / binHz));
      const end = Math.min(len - 1, Math.ceil(maxHz / binHz));
      if (end <= start) return 0;
      let sum = 0;
      for (let i = start; i <= end; i++) sum += this.freqData[i];
      return sum / ((end - start + 1) * 255);
    };

    const bass = bandAvg(20, 140);
    const lowMid = bandAvg(140, 400);
    const mid = bandAvg(400, 2500);
    const high = bandAvg(2500, 14000);
    const overall = bass * 0.38 + lowMid * 0.24 + mid * 0.24 + high * 0.14;

    // Spectral centroid (normalized 0..1)
    let weightedSum = 0;
    let magSum = 0;
    for (let i = 0; i < len; i++) {
      const mag = this.freqData[i];
      weightedSum += i * mag;
      magSum += mag;
    }
    const centroid = magSum > 0 ? weightedSum / (magSum * len) : 0.5;

    // Beat / onset detection
    const flux = Math.max(0, bass * 0.7 + overall * 0.3 - this.prevEnergy);
    this.prevEnergy = bass * 0.7 + overall * 0.3;
    this.longEnergy = this.longEnergy * 0.985 + overall * 0.015;

    const now = performance.now();
    let beat = this.metrics.beat * 0.82;
    if (flux > 0.075 && now - this.lastBeatTime > 160) {
      beat = Math.min(1, flux * 5.5);
      this.lastBeatTime = now;
      this.onsetTimes.push(now);
      if (this.onsetTimes.length > 24) this.onsetTimes.shift();
    }

    const dynamics = Math.min(1.5, overall / Math.max(0.04, this.longEnergy));

    const smooth = 0.28;
    const safe = (v) => (Number.isFinite(v) ? v : 0);
    this.metrics.bass += (safe(bass) - this.metrics.bass) * smooth;
    this.metrics.lowMid += (safe(lowMid) - this.metrics.lowMid) * smooth;
    this.metrics.mid += (safe(mid) - this.metrics.mid) * smooth;
    this.metrics.high += (safe(high) - this.metrics.high) * smooth;
    this.metrics.overall += (safe(overall) - this.metrics.overall) * smooth;
    this.metrics.beat = safe(beat);
    this.metrics.dynamics = safe(dynamics);
    this.metrics.centroid = safe(centroid);

    this.classifyGenre();
    return this.metrics;
  }

  getDebugInfo() {
    const readyStates = ['HAVE_NOTHING', 'HAVE_METADATA', 'HAVE_CURRENT_DATA', 'HAVE_FUTURE_DATA', 'HAVE_ENOUGH_DATA'];
    return {
      readyState: readyStates[this.audio.readyState] || String(this.audio.readyState),
      paused: this.audio.paused,
      ended: this.audio.ended,
      currentTime: this.audio.currentTime || 0,
      duration: this.audio.duration || 0,
      ctxState: this.ctx ? this.ctx.state : 'uninitialized',
      bass: this.metrics.bass,
      mid: this.metrics.mid,
      high: this.metrics.high,
      overall: this.metrics.overall,
    };
  }

  classifyGenre() {
    const { bass, mid, high, overall, centroid } = this.metrics;
    if (overall < 0.03) return;

    // Onset regularity (rhythmic steadiness)
    let regularity = 0;
    if (this.onsetTimes.length >= 6) {
      const intervals = [];
      for (let i = 1; i < this.onsetTimes.length; i++) {
        intervals.push(this.onsetTimes[i] - this.onsetTimes[i - 1]);
      }
      const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const variance =
        intervals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / intervals.length;
      const std = Math.sqrt(variance);
      regularity = Math.max(0, 1 - std / Math.max(1, mean));
    }

    // Heuristic scoring across the 5 genres
    const scores = {
      electronic: bass * 0.35 + high * 0.25 + regularity * 0.4,
      rock: bass * 0.3 + mid * 0.35 + high * 0.25 + (overall > 0.35 ? 0.2 : 0),
      classical: mid * 0.4 + (1 - regularity) * 0.25 + (1 - bass) * 0.2 + centroid * 0.15,
      ambient: (1 - regularity) * 0.35 + (1 - high) * 0.25 + (1 - overall) * 0.25 + lowMid * 0.15,
      jazz: lowMid * 0.35 + mid * 0.3 + (1 - Math.abs(regularity - 0.5)) * 0.2 + (1 - high) * 0.15,
    };

    let best = 'electronic';
    let bestScore = -1;
    for (const [k, v] of Object.entries(scores)) {
      if (v > bestScore) {
        bestScore = v;
        best = k;
      }
    }
    this.detectedGenre = best;
    this.genreConfidence = Math.min(0.95, Math.max(0.35, bestScore));
  }
}
