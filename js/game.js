/* game.js — 游戏回合、毫秒判定与表现反馈 */
'use strict';

const Game = {
  PERFECT: 0.05,
  GOOD: 0.12,
  // 给已产生、但还在浏览器事件队列里的输入留时间，判定窗本身不变。
  INPUT_GRACE: 0.04,
  running: false,
  paused: false,

  start(level, onFinish, mode = 'easy', { offset = 0, reducedMotion = false, touch = false } = {}) {
    this.stop();
    this.level = level;
    this.onFinish = onFinish;
    this.offset = offset / 1000;
    this.reducedMotion = reducedMotion;
    this.touch = touch;
    const setup = level.setup?.(mode);
    this.bpm = setup?.bpm ?? level.bpm;
    this.totalBeats = setup?.totalBeats ?? level.totalBeats;
    this.chart = level.buildChart(mode).sort((a, b) => a.beat - b.beat);
    AudioEngine.beginSession(level.id);
    Conductor.start(this.bpm);
    for (const note of this.chart) {
      note.time = Conductor.beatToTime(note.beat);
      note.state = 'pending';
    }

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.whiffs = 0;
    this.judges = { perfect: 0, good: 0, miss: 0 };
    this.holding = null;
    this.effect = null;
    this.particles = [];
    this.delayedJudgments = [];
    this.timing = [];
    this._nextNote = 0;
    this._nextStep = 0;
    level.init(this);
    this.running = true;
    this.startScheduler();
  },

  stop() {
    this.running = false;
    this.paused = false;
    this.holding = null;
    this.stopScheduler();
    AudioEngine.endSession();
  },

  pause() {
    if (!this.running || this.paused) return;
    this.pausedAt = AudioEngine.outputTime();
    this.paused = true;
    if (this.holding) this.holding.source = null;
    this.stopScheduler();
  },

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.startScheduler();
  },

  startScheduler() {
    this.schedule();
    this._scheduler = setInterval(() => this.schedule(), 25);
  },

  stopScheduler() {
    clearInterval(this._scheduler);
    this._scheduler = null;
  },

  schedule() {
    const now = AudioEngine.now();
    const horizon = now + 0.15;
    while (this._nextStep / 2 <= this.totalBeats) {
      const t = Conductor.beatToTime(this._nextStep / 2);
      if (t >= horizon) break;
      // 卡顿后丢弃已过期的拍点，避免积压的鼓点同时响起。
      if (t >= now - 0.04) this.level.scheduleStep(this._nextStep, t, this);
      this._nextStep++;
    }
  },

  press(key, source, timestamp) {
    if (!this.running || this.paused) return;
    const inputTime = AudioEngine.outputTime(timestamp) - this.offset;
    if (inputTime < Conductor.beatToTime(4) - this.GOOD - 1e-9) return;
    this.expire(inputTime);
    if (this.holding && key === 'main') {
      // 暂停后可用任意主键接回尚未结束的长按。
      if (this.holding.source === null) this.holding.source = source;
      return;
    }
    let match = null;
    let wrongKey = null;
    for (let i = this._nextNote; i < this.chart.length; i++) {
      const note = this.chart[i];
      if (note.time > inputTime + this.GOOD + 1e-9) break;
      if (note.state !== 'pending') continue;
      const distance = Math.abs(inputTime - note.time);
      if ((note.key ?? 'main') === key) {
        if (!match || distance < Math.abs(inputTime - match.time)) match = note;
      } else if (!wrongKey || distance < Math.abs(inputTime - wrongKey.time)) {
        wrongKey = note;
      }
    }

    if (!match) {
      if (wrongKey) {
        this.miss(wrongKey, '按错键', 'wrong');
      } else {
        this.combo = 0;
        this.whiffs++;
        AudioEngine.sfxWhiff();
        this.effect = { text: '挥空', color: '#d6cddd', at: Conductor.songTime() };
        this.level.onWhiff(this);
      }
      return;
    }

    const delta = inputTime - match.time;
    const result = Math.abs(delta) <= this.PERFECT + 1e-9 ? 'perfect' : 'good';
    match.pressDelta = delta;
    if (match.dur) {
      match.state = 'holding';
      match.pressRes = result;
      const end = match.time + match.dur * Conductor.secPerBeat();
      this.holding = { note: match, source, end, delta };
      this.level.onPress?.(this, match, result);
    } else {
      match.state = 'hit';
      match.result = result;
      this.record(match, result, delta);
      this.level.onJudge(this, match, result);
    }
  },

  release(source, timestamp) {
    if (!this.running || this.paused || this.holding?.source !== source) return;
    const { note, end, delta: startDelta } = this.holding;
    this.holding = null;
    const inputTime = AudioEngine.outputTime(timestamp) - this.offset;
    this.expire(inputTime);
    const delta = inputTime - end;
    note.releaseDelta = delta;
    const distance = Math.abs(delta);
    if (distance > this.GOOD + 1e-9) {
      this.miss(note, delta < 0 ? '太早松开' : '太晚松开', 'miss', true);
      return;
    }

    note.releaseRes = distance <= this.PERFECT + 1e-9 ? 'perfect' : 'good';
    note.result = note.pressRes === 'perfect' ? note.releaseRes : 'good';
    note.state = 'hit';
    this.timing.push(startDelta);
    this.record(note, note.result, delta);
    this.level.onRelease?.(this, note, note.releaseRes);
  },

  expire(time) {
    if (this.holding && time > this.holding.end + this.GOOD + 1e-9) {
      const { note } = this.holding;
      this.holding = null;
      this.miss(note, '没松开', 'over', true);
    }
    while (this._nextNote < this.chart.length) {
      const note = this.chart[this._nextNote];
      if (note.state === 'pending') {
        if (time <= note.time + this.GOOD + 1e-9) break;
        this.miss(note, 'MISS');
      }
      this._nextNote++;
    }
  },

  miss(note, message, reason = 'miss', release = false) {
    note.state = 'miss';
    note.result = reason;
    this.record(note, 'miss', null, message);
    if (release) this.level.onRelease?.(this, note, reason);
    else this.level.onJudge(this, note, 'miss');
  },

  record(note, result, delta, message) {
    const delay = (this.level.judgeDelay ?? 0) * Conductor.secPerBeat();
    if (delay) {
      this.delayedJudgments.push({ at: note.time - Conductor.startTime + delay, result, delta, message });
    } else {
      this.commit(result, delta, message);
    }
  },

  commit(result, delta, message) {
    this.judges[result]++;
    if (result === 'miss') {
      this.combo = 0;
      if (!this.level.judgeDelay) AudioEngine.sfxMiss();
      this.effect = { text: message, color: '#ff9d9c', at: Conductor.songTime() };
      return;
    }

    this.score += result === 'perfect' ? 2 : 1;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.timing.push(delta);
    const milliseconds = Math.round(delta * 1000);
    this.effect = {
      text: result.toUpperCase(),
      detail: Math.abs(milliseconds) <= 5 ? '正拍' :
        (milliseconds < 0 ? '提前 ' : '偏晚 ') + Math.abs(milliseconds) + ' ms',
      color: result === 'perfect' ? '#ffc56f' : '#9de6cc',
      at: Conductor.songTime()
    };
  },

  update() {
    if (!this.running || this.paused) return;
    const songTime = Conductor.songTime();
    this.expire(songTime + Conductor.startTime - this.offset - this.INPUT_GRACE);
    while (this.delayedJudgments.length && this.delayedJudgments[0].at <= songTime) {
      const judgment = this.delayedJudgments.shift();
      this.commit(judgment.result, judgment.delta, judgment.message);
    }
    if (songTime > this.totalBeats * Conductor.secPerBeat() + 1.2 &&
        this._nextNote === this.chart.length && !this.holding && !this.delayedJudgments.length) {
      this.finish();
      return;
    }

    if (this.effect && songTime - this.effect.at >= 0.58) this.effect = null;
    let live = 0;
    for (const particle of this.particles) {
      if (songTime - particle.at >= particle.life) continue;
      this.particles[live++] = particle;
    }
    this.particles.length = live;
  },

  finish() {
    this.stop();
    const max = this.chart.length * 2;
    const acc = max > 0 ? this.score / max : 0;
    const hitRate = max > 0 ? (this.judges.perfect + this.judges.good) / this.chart.length : 0;
    const rank = acc >= 0.9 ? 'S' : acc >= 0.75 ? 'A' : acc >= 0.55 ? 'B' : 'C';
    const averageTiming = this.timing.length ?
      this.timing.reduce((sum, value) => sum + value, 0) / this.timing.length : null;
    this.onFinish?.({
      rank, acc, hitRate, averageTiming,
      score: this.score, max, judges: this.judges, maxCombo: this.maxCombo, whiffs: this.whiffs
    });
  },

  burst(x, y, color, count) {
    const limit = Math.min(this.reducedMotion ? Math.ceil(count / 3) : count, 160 - this.particles.length);
    const at = Conductor.songTime();
    for (let i = 0; i < limit; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 320;
      this.particles.push({
        x, y, at, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 150,
        life: 0.32 + Math.random() * 0.28, color, size: 2 + Math.random() * 5,
        ring: i === 0 && count >= 8 && !this.reducedMotion
      });
    }
  },

  holdProgress(note, limit = 1, frame = Conductor.frameTime ?? AudioEngine.outputTime()) {
    const elapsed = frame - this.offset - note.time;
    return Math.max(0, Math.min(limit, elapsed / (note.dur * Conductor.secPerBeat())));
  },

  draw(ctx) {
    const frame = this.paused ? this.pausedAt : AudioEngine.outputTime();
    const songTime = frame - Conductor.startTime;
    Conductor.frameTime = frame;
    ctx.save();
    try {
      this.level.draw(this, ctx);
    } finally {
      ctx.restore();
      Conductor.frameTime = null;
    }

    for (const particle of this.particles) {
      const age = Math.max(0, songTime - particle.at);
      if (particle.ring) Stage.ring(ctx, particle.x, particle.y, 28, particle.color, age / 0.26);
      const x = particle.x + particle.vx * age;
      const y = particle.y + particle.vy * age + 390 * age * age;
      const radius = particle.size * 0.60 * Math.min(1, 1.4 - age / particle.life);
      ctx.globalAlpha = Math.max(0, Math.min(1, (particle.life - age) / 0.22));
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.moveTo(x - radius, y);
      ctx.lineTo(x, y - radius * 1.38);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius * 1.38);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.holding) this.drawHold(ctx, frame);

    const effect = this.effect;
    if (!effect) return;
    ctx.save();
    const { text, detail, at, color } = effect;
    const age = Math.max(0, songTime - at);
    const y = (this.level.id === 'karate' ? 166 : 66) - (this.reducedMotion ? 0 : 18 * age);
    ctx.globalAlpha = Math.max(0, Math.min(1, (0.58 - age) / 0.16));
    ctx.fillStyle = 'rgba(21, 18, 30, .94)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(383, y - 24, 194, detail ? 66 : 49, 14);
    else ctx.rect(383, y - 24, 194, detail ? 66 : 49);
    ctx.fill();
    ctx.stroke();
    Draw.text(ctx, text, 480, y, 26, color);
    if (detail) Draw.text(ctx, detail, 480, y + 26, 15, '#fcf2e7');
    ctx.restore();
  },

  drawHold(ctx, frame) {
    const { note, end, source } = this.holding;
    const progress = this.holdProgress(note, 1, frame);
    const ready = frame - this.offset >= end;
    const color = ready ? '#ffc56f' : '#9de6cc';
    ctx.save();
    ctx.fillStyle = '#15121ef0';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(20, 21, 142, 53, 10);
    else ctx.rect(20, 21, 142, 53);
    ctx.fill();
    Draw.text(ctx, source === null ? '重新按住' : ready ? '松开' : '保持长按', 91, 41, 17, color);
    ctx.fillStyle = '#665467';
    ctx.fillRect(32, 58, 118, 4);
    ctx.fillStyle = color;
    ctx.fillRect(32, 58, 118 * progress, 4);
    ctx.restore();
  }
};
