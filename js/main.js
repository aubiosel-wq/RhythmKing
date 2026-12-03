/* main.js — 屏幕流转、输入与浏览器生命周期 */
'use strict';

const byId = id => document.getElementById(id);

const Main = {
  state: 'title',
  currentLevel: null,
  currentMode: 'easy',
  frameId: null,
  view: 0,
  audioBusy: false,
  selectScroll: 0,
  isTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,

  MAIN_KEYS: ['Space', 'Enter', 'KeyJ'],
  ALT_KEYS: ['KeyF', 'KeyK'],

  init() {
    Profile.load();
    Settings.init();
    AudioEngine.setVolume(Profile.volume);
    this.canvas = byId('game-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.play = byId('play');
    this.field = byId('playfield');
    this.pointers = new Map();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    document.body.classList.toggle('is-touch', this.isTouch);
    this.buildLevelList();
    this.bindControls();
    this.bindInput();

    window.addEventListener('resize', () => this.fitCanvas());
    window.visualViewport?.addEventListener('resize', () => this.fitCanvas());
    window.addEventListener('blur', () => this.interrupt());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.interrupt();
    });
    this.frame = this.frame.bind(this);
    this.audioFromLesson = new URLSearchParams(window.location.search).has('audio');
    if (this.audioFromLesson) this.showSettings();
  },

  bindControls() {
    const bind = (id, action) => byId(id).addEventListener('click', action);
    bind('btn-start', () => this.showSelect());
    bind('btn-settings-title', () => this.showSettings());
    bind('btn-settings-select', () => this.showSettings());
    bind('btn-settings-back', () => this.closeSettings());
    bind('btn-calibrate', () => this.toggleCalibration());
    const tapButton = byId('btn-calibration-tap');
    tapButton.addEventListener('pointerdown', event => {
      if (event.button === 0) Settings.tap(event.timeStamp);
    });
    tapButton.addEventListener('click', event => {
      if (event.detail === 0) Settings.tap(event.timeStamp);
    });
    bind('btn-diff-back', () => this.showSelect());
    bind('btn-back', () => this.showSelect());
    bind('btn-pause-back', () => this.showSelect());
    bind('btn-pause', () => this.pauseGame());
    bind('btn-resume', () => this.resumeGame());
    bind('btn-retry', () => this.startLevel(this.currentMode));
    bind('btn-restart', () => this.startLevel(this.currentMode));
    bind('btn-rotate', () => {
      const rotated = document.body.classList.toggle('force-landscape');
      byId('btn-rotate').textContent = rotated ? '恢复竖屏' : '横屏显示';
      this.fitCanvas();
    });
    for (const button of document.querySelectorAll('.btn-diff')) {
      button.addEventListener('click', () => this.startLevel(button.dataset.mode));
    }
  },

  bindInput() {
    window.addEventListener('keydown', event => {
      if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'Escape') {
        if (this.state === 'game') this.pauseGame();
        else if (this.state === 'pause') this.resumeGame();
        else if (this.state === 'settings') this.closeSettings();
        else if (this.state === 'diff' || this.state === 'result') this.showSelect();
        else return;
        event.preventDefault();
        return;
      }
      if (this.state === 'settings' && Settings.active &&
          ['Space', 'KeyJ'].includes(event.code) && !event.target.closest?.('input, #btn-calibrate, #btn-settings-back')) {
        event.preventDefault();
        Settings.tap(event.timeStamp);
        return;
      }
      if (event.target.closest?.('button, input')) return;
      if (this.state === 'title' && this.MAIN_KEYS.includes(event.code)) {
        event.preventDefault();
        this.showSelect();
      } else if (this.state === 'game') {
        const key = this.MAIN_KEYS.includes(event.code) ? 'main' :
          this.ALT_KEYS.includes(event.code) && this.currentLevel.usesAlt ? 'alt' : null;
        if (!key) return;
        event.preventDefault();
        Game.press(key, 'key:' + event.code, event.timeStamp);
      }
    });

    window.addEventListener('keyup', event => {
      if (this.state === 'game' && this.MAIN_KEYS.includes(event.code)) {
        Game.release('key:' + event.code, event.timeStamp);
      }
    });

    this.play.addEventListener('pointerdown', event => {
      if (this.state !== 'game' || event.button !== 0 || event.target.closest('button') ||
          this.pointers.has(event.pointerId)) return;
      const touch = this.isTouch || event.pointerType === 'touch';
      const zone = event.target.closest('[data-game-key]');
      if (touch && !zone && !this.field.contains(event.target)) return;
      const key = touch && this.currentLevel.usesAlt && zone?.dataset.gameKey === 'alt' ? 'alt' : 'main';
      event.preventDefault();
      try {
        this.play.setPointerCapture(event.pointerId);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
      }
      this.pointers.set(event.pointerId, key);
      this.updateTouchFeedback();
      Game.press(key, 'pointer:' + event.pointerId, event.timeStamp);
    });
    window.addEventListener('pointerup', event => this.endPointer(event, false));
    window.addEventListener('pointercancel', event => this.endPointer(event, true));
    this.play.addEventListener('lostpointercapture', event => {
      if (event.target === this.play) this.endPointer(event, true);
    });
    this.play.addEventListener('contextmenu', event => event.preventDefault());
  },

  endPointer(event, cancelled) {
    if (!this.pointers.delete(event.pointerId)) return;
    this.updateTouchFeedback();
    if (this.state !== 'game') return;
    const source = 'pointer:' + event.pointerId;
    if (!cancelled) Game.release(source, event.timeStamp);
    else if (Game.holding?.source === source) this.pauseGame();
  },

  updateTouchFeedback() {
    const keys = [...this.pointers.values()];
    this.play.toggleAttribute('data-main-down', keys.includes('main'));
    this.play.toggleAttribute('data-alt-down', keys.includes('alt'));
  },

  levelName(level) {
    return level.name.replace(/^第 \d+ 关 · /, '');
  },

  levelNumber(level) {
    return String(Levels.indexOf(level) + 1).padStart(2, '0');
  },

  buildLevelList() {
    this.cards = new Map();
    const list = byId('level-list');
    for (const level of Levels) {
      const card = document.createElement('button');
      card.className = 'level-card';
      card.innerHTML = '<span class="level-number"></span><span class="level-info">' +
        '<strong></strong><span class="level-desc"></span><span class="level-best"></span></span>';
      card.querySelector('.level-number').textContent = this.levelNumber(level);
      card.querySelector('strong').textContent = this.levelName(level);
      card.querySelector('.level-desc').textContent = level.desc;
      card.addEventListener('click', () => this.showDifficulty(level));
      this.cards.set(level, card);
      list.append(card);
    }
  },

  show(state, focus) {
    this.view++;
    this.showError('');
    if (this.pointers.size) {
      this.pointers.clear();
      this.updateTouchFeedback();
    }
    this.state = state;
    for (const screen of document.querySelectorAll('.screen')) {
      screen.hidden = screen.id !== 'screen-' + state;
    }
    this.play.hidden = state !== 'game' && state !== 'pause';
    this.play.inert = state === 'pause';
    focus?.focus({ preventScroll: true });
  },

  showSelect() {
    Game.stop();
    this.resetRotation();
    let cleared = 0;
    for (const [level, card] of this.cards) {
      const ranks = [];
      for (const [mode, label] of Object.entries(Modes)) {
        const best = Profile.best[level.id + ':' + mode];
        if (best) ranks.push(label + ' ' + best.rank);
      }
      if (ranks.length) cleared++;
      card.querySelector('.level-best').textContent = ranks.join('  ·  ');
    }
    byId('level-progress').textContent = '已完成 ' + cleared + ' / ' + Levels.length + ' 关';
    this.show('select', this.cards.get(this.currentLevel) ?? this.cards.values().next().value);
    byId('screen-select').scrollTop = this.selectScroll;
  },

  showDifficulty(level) {
    this.selectScroll = byId('screen-select').scrollTop;
    this.currentLevel = level;
    Stage.prepare(level.id);
    byId('diff-index').textContent = '第 ' + this.levelNumber(level) + ' 关';
    byId('diff-title').textContent = this.levelName(level);
    byId('diff-desc').textContent = level.desc;
    for (const button of document.querySelectorAll('.btn-diff')) {
      const record = Profile.best[level.id + ':' + button.dataset.mode];
      button.querySelector('.mode-best').textContent = record ? '最佳 ' + record.rank : '未游玩';
    }
    this.show('diff', document.querySelector('[data-mode="easy"]'));
  },

  showSettings() {
    this.settingsFrom = this.state;
    if (this.state === 'select') this.selectScroll = byId('screen-select').scrollTop;
    this.show('settings', byId('volume'));
  },

  closeSettings() {
    Settings.stop(undefined, false);
    if (this.audioFromLesson) {
      window.location.assign('index.html');
      return;
    }
    if (this.settingsFrom === 'select') {
      this.showSelect();
      byId('btn-settings-select').focus({ preventScroll: true });
    } else {
      this.show('title', byId('btn-settings-title'));
    }
  },

  async withAudio(action) {
    if (this.audioBusy) return;
    const view = this.view;
    this.audioBusy = true;
    this.showError('');
    try {
      if (!AudioEngine.ctx) {
        AudioEngine.init();
        AudioEngine.ctx.addEventListener('statechange', () => {
          if (AudioEngine.ctx.state !== 'running') this.interrupt();
        });
      }
      await AudioEngine.resume();
      if (this.view === view) action();
    } catch (error) {
      console.error(error);
      if (this.view === view) this.showError('音频启动失败。请检查浏览器是否允许播放声音，再试一次。');
    } finally {
      this.audioBusy = false;
    }
  },

  toggleCalibration() {
    if (Settings.active) {
      Settings.stop();
      return;
    }
    this.withAudio(() => {
      if (document.hidden) return;
      Settings.start();
      this.requestFrame();
    });
  },

  startLevel(mode) {
    if (this.audioBusy || !this.currentLevel) return;
    if (this.state === 'pause') {
      Game.stop();
      byId('btn-resume').disabled = true;
    }
    this.withAudio(() => {
      this.currentMode = mode;
      const level = this.currentLevel;
      Game.start(level, stats => this.showResult(stats), mode, {
        offset: Profile.offset,
        reducedMotion: this.reducedMotion.matches,
        touch: this.isTouch
      });
      byId('play-index').textContent = this.levelNumber(level);
      byId('play-title').textContent = this.levelName(level);
      byId('play-mode').textContent = Modes[mode];
      this.play.classList.toggle('two-keys', level.usesAlt === true);
      byId('field-zones').hidden = !(this.isTouch && level.usesAlt);
      byId('zone-left').hidden = !this.isTouch;
      byId('zone-right').hidden = !this.isTouch;
      byId('zone-left').dataset.gameKey = level.usesAlt ? 'alt' : 'main';
      const hasHolds = Game.chart.some(note => note.dur);
      const tap = hasHolds ? '点按 / 长按' : '点按';
      byId('zone-left').textContent = level.id === 'packing' ? '拍虫' : level.usesAlt ? '副键' : tap;
      byId('zone-right').textContent = level.id === 'packing' ? '接糖' : level.usesAlt ? '主键' : tap;
      const hint = (level.hint || '空格 / 点击 = 击打').replace(/\s*·\s*Esc = 退出$/, '');
      byId('hud-tip').textContent = this.isTouch && level.usesAlt ?
        (level.id === 'packing' ? '听到铃声就接糖，听到嗡鸣就拍虫' : '打包段用双键，长按段按住主键') :
        this.isTouch ? hint.replaceAll('空格 / 点击', '点按').replaceAll('空格', '屏幕') : hint;
      this.show('game', this.canvas);
      this.fitCanvas();
      this.updateHud();
      if (document.hidden) this.pauseGame();
      else this.requestFrame();
    });
  },

  interrupt() {
    if (this.state === 'game') this.pauseGame('游戏已暂停，可以随时继续。');
    if (this.state === 'settings') Settings.stop('校准已中断，可以重新开始。', false);
  },

  pauseGame(message = '准备好后，继续当前关卡。') {
    if (this.state !== 'game') return;
    Game.pause();
    byId('pause-message').textContent = Game.holding ?
      '继续后，请用主键或触点重新按住尚未结束的长音。' : message;
    byId('btn-resume').disabled = false;
    this.show('pause', byId('btn-resume'));
    AudioEngine.suspend().catch(() => {});
  },

  resumeGame() {
    if (!Game.running) return;
    this.withAudio(() => {
      if (document.hidden) {
        AudioEngine.suspend().catch(() => {});
        return;
      }
      Game.resume();
      this.show('game', this.canvas);
      this.requestFrame();
    });
  },

  showResult(stats) {
    const level = this.currentLevel;
    const newBest = Profile.record(level, this.currentMode, stats);
    const rank = byId('result-rank');
    rank.textContent = stats.rank;
    rank.className = 'rank-' + stats.rank;
    byId('result-record').hidden = !newBest;
    byId('result-mode').textContent = '第 ' + this.levelNumber(level) + ' 关 · ' + Modes[this.currentMode];
    byId('result-title').textContent = this.levelName(level);
    byId('result-accuracy').textContent = (stats.acc * 100).toFixed(1) + '%';
    byId('result-hits').textContent = (stats.hitRate * 100).toFixed(1) + '%';
    byId('result-combo').textContent = stats.maxCombo;
    const timing = stats.averageTiming === null ? null : Math.round(stats.averageTiming * 1000);
    byId('result-timing').textContent = timing === null ? '—' :
      (timing === 0 ? '0 ms' : (timing < 0 ? '提前 ' : '偏晚 ') + Math.abs(timing) + ' ms');
    const { perfect, good, miss } = stats.judges;
    byId('result-judges').textContent =
      'PERFECT ' + perfect + ' · GOOD ' + good + ' · MISS ' + miss + ' · 挥空 ' + stats.whiffs;
    this.resetRotation();
    this.show('result', byId('btn-retry'));
  },

  showError(message) {
    const error = byId('audio-error');
    error.textContent = message;
    error.hidden = !message;
  },

  resetRotation() {
    document.body.classList.remove('force-landscape');
    byId('btn-rotate').textContent = '横屏显示';
  },

  fitCanvas() {
    if (this.play.hidden) return;
    this.play.classList.toggle('play-wide', this.isTouch && this.play.clientWidth > this.play.clientHeight * 1.2);
    const scale = Math.min(this.field.clientWidth / 960, this.field.clientHeight / 540);
    if (scale <= 0) return;
    const width = 960 * scale;
    const height = 540 * scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, 1920 / width);
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';
    const pixelsWide = Math.round(width * dpr);
    const pixelsHigh = Math.round(height * dpr);
    if (this.canvas.width !== pixelsWide || this.canvas.height !== pixelsHigh) {
      this.canvas.width = pixelsWide;
      this.canvas.height = pixelsHigh;
    }
    this.ctx.setTransform(pixelsWide / 960, 0, 0, pixelsHigh / 540, 0, 0);
    if (Game.running) Game.draw(this.ctx);
  },

  updateHud() {
    const combo = byId('play-combo');
    if (combo.textContent !== String(Game.combo)) combo.textContent = Game.combo;
    const progress = byId('play-progress');
    progress.value = clamp(Conductor.songBeat() / Game.totalBeats, 0, 1);
  },

  requestFrame() {
    if (this.frameId === null) this.frameId = requestAnimationFrame(this.frame);
  },

  frame() {
    this.frameId = null;
    if (this.state === 'settings' && Settings.active) {
      Settings.update();
      if (Settings.active) this.requestFrame();
      return;
    }
    if (this.state !== 'game') return;
    Game.update();
    if (this.state === 'game') {
      Game.draw(this.ctx);
      this.updateHud();
      this.requestFrame();
    }
  }
};

window.addEventListener('DOMContentLoaded', () => Main.init());
