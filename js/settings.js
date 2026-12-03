/* settings.js — 本机成绩、音量和节拍校准 */
'use strict';

const Modes = { easy: '简单', normal: '普通', hard: '困难' };
const Ranks = ['C', 'B', 'A', 'S'];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const OffsetLimit = 450;

const Profile = {
  key: 'rhythmking.profile.v1',
  volume: 70,
  offset: 0,
  best: {},

  load(levels = Levels) {
    try {
      const saved = JSON.parse(localStorage.getItem(this.key));
      if (!saved) return;
      if (Number.isFinite(saved.volume)) this.volume = clamp(Math.round(saved.volume), 0, 100);
      if (Number.isFinite(saved.offset)) this.offset = clamp(Math.round(saved.offset), -OffsetLimit, OffsetLimit);
      for (const level of levels) {
        for (const mode of Object.keys(Modes)) {
          const key = level.id + ':' + mode;
          const record = saved.best?.[key];
          if (Ranks.includes(record?.rank) && Number.isFinite(record.accuracy)) {
            this.best[key] = { rank: record.rank, accuracy: clamp(record.accuracy, 0, 1) };
          }
        }
      }
    } catch {
      // 隐私模式或损坏的缓存下仍可游玩。
    }
  },

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify({
        volume: this.volume, offset: this.offset, best: this.best
      }));
    } catch {
      // 当前会话仍可保留数据。
    }
  },

  record(level, mode, stats) {
    const key = level.id + ':' + mode;
    const previous = this.best[key];
    if (previous && previous.accuracy >= stats.acc) return false;
    this.best[key] = { rank: stats.rank, accuracy: stats.acc };
    this.save();
    return true;
  }
};

const Settings = {
  COUNT_IN: 4,
  TAPS: 12,
  BEAT: 1,
  WINDOW: OffsetLimit / 1000,
  active: false,

  init() {
    this.volume = document.getElementById('volume');
    this.offset = document.getElementById('offset');
    this.volumeValue = document.getElementById('volume-value');
    this.offsetValue = document.getElementById('offset-value');
    this.offset.min = -OffsetLimit;
    this.offset.max = OffsetLimit;
    this.status = document.getElementById('calibration-status');
    this.toggle = document.getElementById('btn-calibrate');
    this.tapButton = document.getElementById('btn-calibration-tap');
    this.volume.addEventListener('input', () => {
      Profile.volume = this.volume.valueAsNumber;
      AudioEngine.setVolume(Profile.volume);
      this.sync();
    });
    this.offset.addEventListener('input', () => {
      Profile.offset = this.offset.valueAsNumber;
      this.sync();
    });
    this.volume.addEventListener('change', () => Profile.save());
    this.offset.addEventListener('change', () => Profile.save());
    this.sync();
  },

  sync() {
    this.volume.value = Profile.volume;
    this.offset.value = Profile.offset;
    this.volumeValue.value = Profile.volume + '%';
    this.offsetValue.value = (Profile.offset > 0 ? '+' : '') + Profile.offset + ' ms';
    this.offset.setAttribute('aria-valuetext', this.offsetValue.value);
  },

  start() {
    this.active = true;
    this.samples = new Map();
    this.phase = 'ready';
    AudioEngine.beginSession();
    this.startTime = AudioEngine.now() + 0.25;
    for (let i = 0; i < this.COUNT_IN + this.TAPS; i++) {
      const pitch = i === this.COUNT_IN - 1 ? 1320 : i < this.COUNT_IN ? 660 : 880;
      AudioEngine.blok(this.startTime + i * this.BEAT, pitch);
    }
    this.status.textContent = '先听四拍预备。';
    this.toggle.textContent = '停止校准';
    this.tapButton.hidden = false;
    this.tapButton.focus();
  },

  tap(timestamp) {
    if (!this.active) return;
    const elapsed = AudioEngine.outputTime(timestamp) - this.startTime;
    const index = Math.round(elapsed / this.BEAT);
    const delta = elapsed - index * this.BEAT;
    if (index < this.COUNT_IN || index >= this.COUNT_IN + this.TAPS ||
        Math.abs(delta) > this.WINDOW + 1e-9 || this.samples.has(index)) return;
    this.samples.set(index, delta);
    this.updateCount();
  },

  update() {
    const elapsed = AudioEngine.outputTime() - this.startTime;
    if (this.phase === 'ready' && elapsed >= this.COUNT_IN * this.BEAT - 0.2) {
      this.phase = 'tap';
      this.updateCount();
    }
    if (elapsed >= (this.COUNT_IN + this.TAPS - 1) * this.BEAT + this.WINDOW + Game.INPUT_GRACE) {
      this.finish();
    }
  },

  updateCount() {
    this.status.textContent = '跟随节拍按空格或点按。已采集 ' + this.samples.size + ' / ' + this.TAPS + ' 拍。';
  },

  finish() {
    if (this.samples.size < 6) {
      this.stop('有效输入少于 6 拍，请再试一次。');
      return;
    }
    const samples = [...this.samples.values()].sort((a, b) => a - b);
    const center = (samples.length - 1) / 2;
    const median = (samples[Math.floor(center)] + samples[Math.ceil(center)]) / 2;
    Profile.offset = clamp(Math.round(median * 1000), -OffsetLimit, OffsetLimit);
    Profile.save();
    this.sync();
    this.stop('校准完成。已应用 ' + this.offsetValue.value + ' 的判定补偿。');
  },

  stop(message = '已停止校准。', restoreFocus = true) {
    if (!this.active) return;
    this.active = false;
    AudioEngine.endSession();
    this.status.textContent = message;
    this.toggle.textContent = '开始校准';
    this.tapButton.hidden = true;
    if (restoreFocus) this.toggle.focus();
  }
};
