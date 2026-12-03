/* audio.js — Web Audio 实时合成：鼓组 / 旋律 / 音效，无需任何音频文件 */
'use strict';

const AccompanimentLevels = {
  echo: 0.68, pong: 0.66, march: 0.76, fill: 0.67, birds: 0.68,
  clappy: 0.66, spaceball: 0.72, crop: 0.74, shooter: 0.64, taptrial: 0.65,
  glee: 0.58, monk: 0.63, packing: 0.65, mahou: 0.72, showtime: 0.69,
  ratrace: 0.62, dj: 0.76, ringside: 0.67, frisbee: 0.67, remix: 0.62,
  'rhythm-course': 0.46
};

const InstrumentWaves = {
  square: [0, 1, 0.16, 0.24, 0.04, 0.09],
  sawtooth: [0, 1, 0.34, 0.17, 0.09, 0.05],
  choir: [0, 1, 0.21, 0.13, 0.08, 0.05]
};

const AudioEngine = {
  ctx: null,
  master: null,
  music: null,
  volume: 70,
  _noiseBuf: null,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio is unavailable');
    this.ctx = new AC({ latencyHint: 'interactive' });
    this.output = this.ctx.createGain();
    this.output.gain.value = this.volume * 0.0065;
    this.compressor = this.ctx.createDynamicsCompressor();
    this.output.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);
    this.waves = new Map();
  },

  resume() {
    this.init();
    return this.ctx.state === 'running' ? Promise.resolve() : this.ctx.resume();
  },

  suspend() {
    return this.ctx.suspend();
  },

  setVolume(volume) {
    this.volume = volume;
    if (this.output) this.output.gain.setTargetAtTime(volume * 0.0065, this.now(), 0.025);
  },

  beginSession(levelId) {
    this.endSession();
    this.master = this.ctx.createGain();
    this.master.connect(this.output);
    this.musicLevel = AccompanimentLevels[levelId] ?? 1;
    this.music = this.ctx.createGain();
    this.music.gain.value = this.musicLevel;
    this.music.connect(this.master);
  },

  endSession() {
    if (!this.master) return;
    this.fillStop();
    this.choirStop();
    const bus = this.master;
    this.master = null;
    this.music = null;
    // 已排程的提示音可能在数拍之后才响，本局整条音频总线一起退场。
    if (this.ctx.state === 'running') {
      bus.gain.setTargetAtTime(0, this.now(), 0.004);
      setTimeout(() => bus.disconnect(), 35);
    } else {
      bus.disconnect();
    }
  },

  setMusicMuted(muted) {
    this.music.gain.setTargetAtTime(muted ? 0 : this.musicLevel, this.now(), 0.004);
  },

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  },

  // 把输入事件和画面时间映射到扬声器正在播放的同一时间轴。
  outputTime(at) {
    if (!this.ctx) return 0;
    const now = this.ctx.currentTime;
    if (this.ctx.state !== 'running') return now;
    const wallTime = performance.now();
    let eventTime = Number.isFinite(at) ? at : wallTime;
    if (eventTime > wallTime + 1000) eventTime -= performance.timeOrigin;
    eventTime = Math.min(wallTime, eventTime);
    const stamp = this.ctx.getOutputTimestamp?.();
    if (stamp && stamp.performanceTime > 0 && Number.isFinite(stamp.contextTime) &&
        Math.abs(wallTime - stamp.performanceTime) < 250) {
      return Math.min(now, stamp.contextTime + (eventTime - stamp.performanceTime) / 1000);
    }
    const latency = (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0);
    return now - latency + (eventTime - wallTime) / 1000;
  },

  noiseBuffer() {
    if (!this._noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noiseBuf = buf;
    }
    return this._noiseBuf;
  },

  /* ---------- 打击乐（t 为 ctx 时间） ---------- */

  kick(t, bus = this.music) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + 0.26);
  },

  snare(t, bus = this.music) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    n.connect(f); f.connect(g); g.connect(bus);
    n.start(t); n.stop(t + 0.18);
    const o = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 190;
    g2.gain.setValueAtTime(0.25, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g2); g2.connect(bus);
    o.start(t); o.stop(t + 0.1);
  },

  hihat(t, open, bus = this.music) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7500;
    const g = this.ctx.createGain();
    const dur = open ? 0.22 : 0.05;
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f); f.connect(g); g.connect(bus);
    n.start(t); n.stop(t + dur + 0.02);
  },

  /* ---------- 旋律 ---------- */

  oscillator(freq, type) {
    const o = this.ctx.createOscillator();
    o.frequency.value = freq;
    const partials = InstrumentWaves[type];
    if (partials) {
      if (!this.waves.has(type)) {
        this.waves.set(type, this.ctx.createPeriodicWave(
          new Float32Array(partials.length), new Float32Array(partials)
        ));
      }
      o.setPeriodicWave(this.waves.get(type));
    } else {
      o.type = type;
    }
    return o;
  },

  instrument(t, freq, dur, type, vol) {
    this.tone(t, freq, dur, type, vol, this.music);
  },

  tone(t, freq, dur, type = 'square', vol = 0.16, bus = this.master) {
    const o = this.oscillator(freq, type);
    const g = this.ctx.createGain();
    const attack = Math.min(type === 'choir' ? 0.016 : 0.007, dur * 0.23);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.72));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  },

  pluck(t, pitch, length, volume) {
    const o = this.oscillator(pitch, 'sine');
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + length + 0.004);
  },

  // 木质口令，基音负责辨识音高，短促的非整数泛音负责标记起拍。
  blok(t, pitch = 660) {
    this.pluck(t, pitch, 0.16, 0.39);
    this.pluck(t, pitch * 2.32, 0.052, 0.12);
    this.pluck(t, pitch * 3.91, 0.024, 0.05);
  },

  releaseCue(t, pitch = 1320) {
    this.pluck(t, pitch, 0.12, 0.30);
    this.pluck(t, pitch * 1.5, 0.074, 0.15);
  },

  radar(t) {
    this.tone(t, 1175, 0.064, 'sine', 0.42);
    this.pluck(t + 0.029, 1568, 0.070, 0.16);
  },

  buzz(t) {
    this.tone(t, 180, 0.18, 'sawtooth', 0.31);
    this.tone(t, 186, 0.14, 'sawtooth', 0.14);
  },

  choirLead(t, duration) {
    this.tone(t, 196, duration, 'choir', 0.16);
    this.tone(t, 261.63, duration, 'choir', 0.1);
    this.tone(t, 329.63, duration, 'choir', 0.08);
  },

  // 乒乓球声
  pon(t, pitch) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(pitch || 1150, t);
    o.frequency.exponentialRampToValueAtTime((pitch || 1150) * 0.8, t + 0.06);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.1);
    this.pluck(t, (pitch || 1150) * 1.73, 0.031, 0.095);
  },

  /* ---------- 即时反馈音效 ---------- */

  sfxSmash() { // 击碎（L1 命中）
    const t = this.now();
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 4200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.22);
    this.tone(t, 220, 0.08, 'square', 0.2);
  },

  sfxMiss() { // 错过
    const t = this.now();
    this.pluck(t, 148, 0.13, 0.19);
    this.pluck(t + 0.032, 98, 0.16, 0.17);
  },

  sfxCue(t) { // 物体抛出 "fwip"
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(500, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + 0.09);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.12);
  },

  sfxWhiff() { // 挥空
    const t = this.now();
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(3000, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.18);
  },

  /* ---------- 新关卡专用 ---------- */

  // 灌油声：按住期间持续的上升音（Fillbots）
  fillStart(endTime) {
    this.fillStop();
    const t = this.now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(200, t);
    o.frequency.linearRampToValueAtTime(900, Math.max(t + 0.06, endTime ?? t + 3));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.05);
    o.connect(g); g.connect(this.master);
    o.start(t);
    this._fill = { o, g };
  },

  fillStop() {
    if (!this._fill) return;
    const t = this.now();
    const { o, g } = this._fill;
    try {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.stop(t + 0.1);
    } catch (e) { /* 已停止则忽略 */ }
    this._fill = null;
  },

  // 鸟队长口令（Blue Birds）：'main' 低哑=啄米，'alt' 高亢两连=昂首
  squawk(t, kind) {
    if (kind === 'alt') {
      this.tone(t, 990, 0.09, 'square', 0.2);
      this.tone(t + 0.11, 1320, 0.14, 'square', 0.2);
    } else {
      this.tone(t, 320, 0.13, 'sawtooth', 0.22);
    }
  },

  // 踏步口令（Lockstep 换拍提示）
  marchCue(t) {
    this.blok(t, 1046);
    this.blok(t + 0.09, 1318);
  },

  // 哨声（段落停止信号；low=true 为低音假哨声）
  whistle(t, low) {
    const p = low ? 1318 : 2093;
    this.tone(t, p, 0.105, 'sine', 0.31);
    this.pluck(t, p * 1.99, 0.048, 0.08);
    this.tone(t + 0.13, p * (low ? 0.75 : 1.12), 0.16, 'sine', 0.22);
  },

  /* ---------- 第三批关卡专用 ---------- */

  // 拍手（Clappy Trio）
  clap(t) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1550; f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.54, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.011);
    g.gain.linearRampToValueAtTime(0.31, t + 0.016);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.092);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.1);
  },

  // 踢踏声（Tap Trial）
  tick(t, pitch) {
    this.pluck(t, pitch || 1800, 0.052, 0.29);
    this.pluck(t, (pitch || 1800) * 0.395, 0.032, 0.14);
  },

  // 咀嚼（Munchy Monk）
  chomp(t) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.14);
    this.tone(t, 180, 0.1, 'sine', 0.2);
  },

  // 激光（Shoot-'Em-Up）
  zap(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(1400, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.2);
  },

  // 爆炸
  boom(t) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.42);
  },

  // 铃铛（Showtime），pitch 决定起跳间隔
  bell(t, pitch) {
    const p = pitch || 1568;
    this.pluck(t, p, 0.48, 0.36);
    this.pluck(t, p * 2.01, 0.27, 0.11);
    this.pluck(t, p * 2.77, 0.12, 0.055);
  },

  // 魔法绽放（Mahou Tsukai）
  sparkle(t, bus = this.master, level = 1) {
    this.tone(t, 1046, 0.08, 'sine', 0.2 * level, bus);
    this.tone(t + 0.06, 1318, 0.08, 'sine', 0.2 * level, bus);
    this.tone(t + 0.12, 1568, 0.14, 'sine', 0.22 * level, bus);
    this.tone(t + 0.18, 2093, 0.2, 'sine', 0.18 * level, bus);
  },

  // DJ 搓碟
  scratch(t) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(2400, t + 0.12);
    f.frequency.linearRampToValueAtTime(500, t + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.28);
  },

  // 重拳击中
  punch(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.16);
  },

  // 挥棒破空（排程版）
  swish(t) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(2500, t);
    f.frequency.exponentialRampToValueAtTime(600, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    n.connect(f); f.connect(g); g.connect(this.master);
    n.start(t); n.stop(t + 0.16);
  },

  // 玩家声部以 C 大调补全领唱的转位和弦。
  choirStart() {
    this.choirStop();
    const t = this.now();
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.095, t + 0.035);
    const oscs = [261.63, 329.63, 392].map(fr => {
      const o = this.oscillator(fr, 'choir');
      o.connect(g);
      o.start(t);
      return o;
    });
    g.connect(this.master);
    this._choir = { oscs, g };
  },

  choirStop() {
    if (!this._choir) return;
    const t = this.now();
    const { oscs, g } = this._choir;
    try {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      oscs.forEach(o => o.stop(t + 0.18));
    } catch (e) { /* 已停止则忽略 */ }
    this._choir = null;
  }
};
