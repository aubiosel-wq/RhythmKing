'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scripts = [
  'conductor', 'stage', 'animals', 'levels', 'levels2', 'levels3', 'levels4',
  'levels5', 'levels6', 'levels7', 'game', 'settings', 'rhythm-lessons', 'learning-stage'
];

function load(scripts, globals = {}) {
  const context = vm.createContext(globals);
  for (const name of scripts) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', name + '.js'), 'utf8'),
      context, { filename: name + '.js' });
  }
  return context;
}

function harness() {
  const clock = { time: 0, seed: 1 };
  const returns = [];
  const sounds = [];
  const watched = new Set(['blok', 'releaseCue', 'choirLead', 'clap', 'sfxCue', 'swish', 'zap',
    'bell', 'whistle', 'tick', 'tone', 'radar', 'buzz', 'pluck']);
  const musicMutes = [];
  const storage = new Map();
  const noop = () => {};
  const audio = new Proxy({
    now: () => clock.time,
    outputTime: (timestamp = clock.time) => timestamp,
    pon: (time, pitch) => returns.push({ time, pitch }),
    setMusicMuted: muted => musicMutes.push(muted),
    ctx: {
      createBufferSource: () => ({ connect: noop, start: noop, stop: noop }),
      createBiquadFilter: () => ({ frequency: {}, Q: {}, connect: noop }),
      createGain: () => ({
        gain: { setValueAtTime: noop, exponentialRampToValueAtTime: noop, linearRampToValueAtTime: noop },
        connect: noop
      })
    }
  }, {
    get(target, name) {
      if (watched.has(name)) return (...args) => sounds.push({ name, args });
      return target[name] ?? noop;
    }
  });
  class SeededDate extends Date {
    static now() { return clock.seed; }
  }
  const context = load(scripts, {
    AudioEngine: audio,
    Date: SeededDate,
    Path2D: class Path2D {},
    document: { getElementById: () => null },
    setInterval: () => 1,
    clearInterval: noop,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
  });
  const engine = vm.runInContext('({ Game, Conductor, Levels, Profile, Settings, Animals, RhythmCourse, RhythmLessons })', context);
  return { ...engine, clock, returns, sounds, musicMutes, storage };
}

function fixture(notes, extra = {}) {
  return {
    id: 'fixture', bpm: 120, totalBeats: 16,
    buildChart: () => notes.map(note => ({ ...note })),
    init() {}, scheduleStep() {}, onJudge() {}, onWhiff() {},
    ...extra
  };
}

test('判定边界、毫秒补偿和排队输入使用事件发生时刻', () => {
  const { Game, Conductor, clock } = harness();
  Game.start(fixture([4, 6, 8, 10, 12].map(beat => ({ beat }))), null, 'easy', { offset: 80 });
  const target = beat => Conductor.beatToTime(beat) + 0.08;

  Game.press('main', 'Space', target(4) - 0.05);
  Game.press('main', 'Space', target(6) + 0.05);
  Game.press('main', 'Space', target(8) - 0.12);
  clock.time = target(10) + 0.15;
  Game.update(0.016);
  Game.press('main', 'Space', target(10) + 0.12);
  Game.press('main', 'Space', target(12) + 0.121);
  assert.equal(Game.judges.perfect, 2);
  assert.equal(Game.judges.good, 2);
  assert.equal(Game.judges.miss, 1);
  assert.equal(Game.score, 6);
});

test('密集双键优先选择同键，副键不能命中 Remix 的默认主键音符', () => {
  const { Game, Conductor } = harness();
  Game.start(fixture([
    { beat: 4 }, { beat: 4.25, key: 'alt' }, { beat: 6 }
  ], { usesAlt: true }), null);
  const first = Conductor.beatToTime(4);
  Game.press('alt', 'KeyF', first + 0.04);
  assert.equal(Game.chart[0].state, 'pending');
  assert.equal(Game.chart[1].result, 'good');
  Game.press('main', 'Space', first + 0.05);
  Game.press('alt', 'KeyF', Conductor.beatToTime(6));
  assert.equal(Game.chart[2].result, 'wrong');
  assert.equal(Game.combo, 0);
});

test('长按只响应发起输入，暂停后可接回，失败零分', () => {
  const { Game, Conductor } = harness();
  const releases = [];
  Game.start(fixture([{ beat: 4, dur: 1 }, { beat: 7, dur: 1 }, { beat: 10, dur: 1 }], {
    onRelease: (_game, _note, result) => releases.push(result)
  }), null);
  const at = beat => Conductor.beatToTime(beat);

  Game.press('main', 'Space', at(4) + 0.09);
  assert.equal(Game.score, 0);
  Game.release('pointer:4', at(4.3));
  assert.equal(Game.chart[0].state, 'holding');
  Game.pause();
  Game.release('Space', at(4.7));
  Game.resume();
  Game.release('Space', at(4.9));
  assert.equal(Game.chart[0].state, 'holding');
  Game.press('main', 'KeyJ', at(4.9));
  Game.release('KeyJ', at(5));
  assert.equal(Game.chart[0].result, 'good');
  assert.equal(Game.score, 1);

  Game.press('main', 'Space', at(7));
  Game.release('Space', at(7.1));
  Game.press('main', 'Space', at(10));
  Game.expire(at(11) + 0.15);
  assert.equal(Game.score, 1);
  assert.equal(Game.judges.miss, 2);
  assert.deepEqual(releases, ['perfect', 'miss', 'over']);
});

test('飞盘落地前连击和分数不提前结算', () => {
  const { Game, Conductor, clock } = harness();
  Game.start(fixture([{ beat: 4 }], { judgeDelay: 1.5 }), null);
  clock.time = Conductor.beatToTime(4);
  Game.press('main', 'Space', clock.time);
  assert.equal(Game.combo, 0);
  clock.time = Conductor.beatToTime(5.5) - 0.001;
  Game.update(0.016);
  assert.equal(Game.score, 0);
  clock.time += 0.002;
  Game.update(0.016);
  assert.equal(Game.combo, 1);
  assert.equal(Game.score, 2);
});

test('乒乓的每个电脑回球声精确排程，包括四分之一拍', () => {
  const { Game, Levels, Conductor, returns } = harness();
  const pong = Levels.find(level => level.id === 'pong');
  for (const mode of ['easy', 'normal', 'hard']) {
    returns.length = 0;
    Game.start(pong, null, mode);
    for (let step = 0; step <= Game.totalBeats * 2; step++) {
      pong.scheduleStep(step, Conductor.beatToTime(step / 2), Game);
    }
    const cpu = [...Game.pong.events].filter(event => event.side === 'cpu');
    assert.deepEqual(returns.map(event => event.time), cpu.map(event => Conductor.beatToTime(event.beat)));
    assert.ok(returns.some(event => event.pitch === 1400));
  }
});

test('DJ 长按只切伴奏，超时自动恢复', () => {
  const { Game, Levels, Conductor, musicMutes } = harness();
  Game.start(Levels.find(level => level.id === 'dj'), null);
  Game.press('main', 'Space', Conductor.beatToTime(4));
  Game.expire(Conductor.beatToTime(6) + 0.13);
  assert.deepEqual(musicMutes, [false, true, false]);
});

test('21 关三种难度的完整谱面能判定提前或偏晚的输入，包括 64 个困难种子', () => {
  const { Game, Levels, Conductor, clock } = harness();
  assert.equal(Levels.length, 21);
  for (const level of Levels) {
    for (const mode of ['easy', 'normal', 'hard']) {
      const count = mode === 'hard' ? 64 : 1;
      for (let seed = 0; seed < count; seed++) {
        clock.seed = seed;
        clock.time = 0;
        let result;
        Game.start(level, stats => { result = stats; }, mode);
        const label = level.id + '/' + mode + '/' + seed;
        assert.ok(Game.bpm > 0 && Game.chart.length > 0, label);
        for (let i = 0; i < Game.chart.length; i++) {
          const note = Game.chart[i];
          const length = note.dur ?? 0;
          assert.ok(Number.isFinite(note.beat) && note.beat >= 4, label);
          assert.ok(note.beat + length <= Game.totalBeats, label);
          if (i) assert.ok(note.beat > Game.chart[i - 1].beat, label);
          clock.time = note.time + (i % 2 === 0 ? -0.046 : 0.046);
          Game.update(0.016);
          const key = note.key ?? 'main';
          Game.press(key, key, clock.time);
          if (length) {
            clock.time = Conductor.beatToTime(note.beat + length) + (i % 2 === 0 ? 0.046 : -0.046);
            Game.release(key, clock.time);
          }
        }
        clock.time = Conductor.beatToTime(Game.totalBeats) + 1.5;
        Game.update(0.016);
        assert.equal(result?.rank, 'S', label);
        assert.equal(result.judges.perfect, Game.chart.length, label);
        assert.equal(result.acc, 1, label);
      }
    }
  }
});

test('音频输出时钟能重建较早的输入时间并支持无时间戳的浏览器', () => {
  const context = load(['audio'], { performance: { now: () => 1000, timeOrigin: 1_000_000 } });
  const audio = vm.runInContext('AudioEngine', context);
  audio.ctx = {
    state: 'running', currentTime: 0.8, baseLatency: 0.02, outputLatency: 0.02,
    getOutputTimestamp: () => ({ contextTime: 0.7, performanceTime: 970 })
  };
  assert.ok(Math.abs(audio.outputTime(960) - 0.69) < 1e-9);
  assert.ok(Math.abs(audio.outputTime(1_000_960) - 0.69) < 1e-9);
  audio.ctx.getOutputTimestamp = () => ({ contextTime: 0, performanceTime: 0 });
  assert.ok(Math.abs(audio.outputTime(960) - 0.72) < 1e-9);
});

test('重开时排定音效走旧总线，旧总线退场后与新回合隔离', () => {
  const fades = [];
  const disconnects = [];
  const callbacks = [];
  const context = load(['audio'], { setTimeout: callback => callbacks.push(callback) });
  const audio = vm.runInContext('AudioEngine', context);
  let next = 0;
  audio.ctx = {
    state: 'running', currentTime: 1,
    createGain() {
      const id = next++;
      return {
        id,
        connect() {},
        gain: { setTargetAtTime: gain => fades.push({ id, gain }) },
        disconnect: () => disconnects.push(id)
      };
    }
  };
  audio.beginSession();
  const previous = audio.master;
  audio.beginSession();
  assert.notEqual(audio.master, previous);
  assert.deepEqual(fades, [{ id: previous.id, gain: 0 }]);
  callbacks.forEach(callback => callback());
  assert.deepEqual(disconnects, [previous.id]);
});

test('同一关卡不同难度独立记分，坏缓存可恢复', () => {
  const { Levels, Profile, storage } = harness();
  const level = Levels[0];
  storage.set(Profile.key, '{invalid');
  Profile.load();
  assert.equal(Profile.offset, 0);
  assert.equal(Profile.record(level, 'easy', { rank: 'S', acc: 0.98 }), true);
  assert.equal(Profile.record(level, 'easy', { rank: 'A', acc: 0.79 }), false);
  assert.equal(Profile.record(level, 'hard', { rank: 'B', acc: 0.65 }), true);
  Profile.offset = 38;
  Profile.save();
  Profile.offset = 0;
  Profile.best = {};
  Profile.load();
  assert.equal(Profile.offset, 38);
  assert.equal(Profile.best[level.id + ':easy'].rank, 'S');
  assert.equal(Profile.best[level.id + ':hard'].rank, 'B');
});

test('校准可采集 320 ms 的端到端偏差，并补偿密集双键和半拍松手', () => {
  const { Game, Conductor, Profile, Settings, clock, storage } = harness();
  const control = () => ({ focus() {}, setAttribute() {} });
  for (const name of ['volume', 'offset', 'volumeValue', 'offsetValue', 'status', 'toggle', 'tapButton']) {
    Settings[name] = control();
  }
  Settings.start();
  const last = Settings.COUNT_IN + Settings.TAPS - 1;
  for (let beat = Settings.COUNT_IN; beat < last; beat++) {
    Settings.tap(Settings.startTime + beat * Settings.BEAT + (beat === 4 ? 0.441 : 0.320));
  }
  clock.time = Settings.startTime + last * Settings.BEAT + 0.475;
  Settings.update();
  assert.equal(Settings.active, true);
  Settings.tap(Settings.startTime + last * Settings.BEAT + 0.450);
  assert.equal(Settings.samples.size, Settings.TAPS);
  clock.time += 0.020;
  Settings.update();
  assert.equal(Profile.offset, 320);
  assert.equal(JSON.parse(storage.get(Profile.key)).offset, 320);

  const chart = [{ beat: 4, key: 'alt' }, { beat: 4 + 1 / 3 }, { beat: 4 + 2 / 3, key: 'alt' },
    { beat: 5.5, dur: 0.5 }, { beat: 6.25, key: 'alt' }];
  Game.start(fixture(chart, { bpm: 135, usesAlt: true }), null, 'normal', { offset: Profile.offset });
  for (const note of Game.chart) {
    clock.time = note.time + 0.320;
    Game.update();
    const source = note.key === 'alt' ? 'pointer:8' : 'pointer:9';
    Game.press(note.key ?? 'main', source, clock.time);
    if (note.dur) {
      Game.release('pointer:8', clock.time + 0.02);
      assert.equal(Game.holding.source, source);
      clock.time = Conductor.beatToTime(note.beat + note.dur) + 0.320;
      Game.release(source, clock.time);
    }
  }
  assert.equal(Game.judges.perfect, chart.length);
  assert.equal(Game.judges.miss, 0);
  assert.equal(Game.whiffs, 0);
});

test('机器人正好灌满才亮松手灯', () => {
  const { Animals } = harness();
  const colors = [];
  const noop = () => {};
  const context = new Proxy({
    fill() { colors.push(this.fillStyle); },
    createLinearGradient: () => ({ addColorStop: noop })
  }, { get: (target, name) => target[name] ?? noop });
  Animals.robot(context, 0, 0, 3, 0.99, 'idle');
  assert.ok(colors.includes('#7eb6c0'));
  assert.ok(!colors.includes('#b8f391'));
  colors.length = 0;
  Animals.robot(context, 0, 0, 3, 1, 'idle');
  assert.ok(colors.includes('#b8f391'));
});

test('校准后的半拍长按在判定中心到来时才显示松开', () => {
  const { Game, Conductor, clock } = harness();
  Game.start(fixture([{ beat: 4, dur: 0.5 }]), null, 'normal', { offset: 320 });
  const [note] = Game.chart;
  const release = note.time + note.dur * Conductor.secPerBeat() + Game.offset;
  const labels = [];
  const noop = () => {};
  const context = new Proxy({ fillText(text) { labels.push(text); } },
    { get: (target, name) => target[name] ?? noop });
  clock.time = note.time + Game.offset;
  Game.press('main', 'pointer:1', clock.time);
  assert.equal(Game.holdProgress(note), 0);
  clock.time = release - 0.042;
  Game.drawHold(context, clock.time);
  assert.equal(labels.at(-1), '保持长按');
  clock.time = release + 0.001;
  Game.drawHold(context, clock.time);
  assert.equal(labels.at(-1), '松开');
  assert.equal(Game.holdProgress(note), 1);
});

test('双触点从实际触区取得按键，跨区松手和取消保留长按归属', () => {
  const target = () => {
    const handlers = new Map();
    return {
      addEventListener(type, handler) { handlers.set(type, handler); },
      fire(type, event) { handlers.get(type)(event); }
    };
  };
  const window = target();
  const play = target();
  const indicators = new Set();
  play.setPointerCapture = () => {};
  play.toggleAttribute = (name, on) => on ? indicators.add(name) : indicators.delete(name);
  const calls = [];
  const Game = {
    holding: null,
    press(key, source) { calls.push(['press', key, source]); },
    release(source) { calls.push(['release', source]); }
  };
  const context = load(['main'], { window, navigator: { maxTouchPoints: 2 }, Game });
  const Main = vm.runInContext('Main', context);
  let paused = 0;
  Object.assign(Main, {
    play, field: { contains: () => false }, pointers: new Map(), state: 'game',
    currentLevel: { usesAlt: true }, pauseGame() { paused++; }
  });
  Main.bindInput();
  const pad = key => ({
    dataset: { gameKey: key },
    closest(selector) { return selector === '[data-game-key]' && key ? this : null; }
  });
  const pointer = (id, target) => ({
    pointerId: id, pointerType: 'touch', button: 0, target, preventDefault() {}
  });
  const left = pad('alt'), right = pad('main');
  play.fire('pointerdown', pointer(3, pad(null)));
  play.fire('pointerdown', pointer(4, right));
  Game.holding = { source: 'pointer:4' };
  play.fire('pointerdown', pointer(5, left));
  assert.deepEqual([...indicators].sort(), ['data-alt-down', 'data-main-down']);
  play.fire('lostpointercapture', pointer(4, right));
  window.fire('pointerup', pointer(5, right));
  assert.equal(paused, 0);
  assert.deepEqual([...indicators], ['data-main-down']);
  window.fire('pointerup', pointer(4, left));
  play.fire('lostpointercapture', pointer(4, play));
  assert.deepEqual(calls, [['press', 'main', 'pointer:4'], ['press', 'alt', 'pointer:5'],
    ['release', 'pointer:5'], ['release', 'pointer:4']]);
  assert.equal(indicators.size, 0);
  assert.equal(paused, 0);
  play.fire('pointerdown', pointer(6, right));
  Game.holding = { source: 'pointer:6' };
  window.fire('pointercancel', pointer(6, left));
  assert.equal(paused, 1);
  assert.equal(indicators.size, 0);
});

test('逐关检查预告与松手音的拍点，包括四分之一拍和三连音', () => {
  const { Game, Levels, Conductor, clock, sounds, returns } = harness();
  const rounds = [['easy', 27], ['normal', 27]];
  for (let seed = 0; seed < 64; seed++) rounds.push(['hard', seed]);
  for (const level of Levels) {
    for (const [mode, seed] of rounds) {
      clock.seed = seed;
      clock.time = 0;
      Game.start(level, null, mode);
      sounds.length = returns.length = 0;
      const label = level.id + '/' + mode + '/' + seed;
      const seconds = Conductor.secPerBeat();
      const expect = (name, beat, pitch) => {
        const time = Conductor.beatToTime(beat);
        assert.ok(sounds.some(sound => sound.name === name &&
          Math.abs(sound.args[0] - time) < 1e-8 &&
          (pitch === undefined || sound.args[1] === pitch)), label + ' ' + name + ' @ ' + beat);
      };
      for (let step = 0; step <= Game.totalBeats * 2; step++) {
        level.scheduleStep(step, Conductor.beatToTime(step / 2), Game);
      }
      for (const n of Game.chart) {
        switch (level.id) {
          case 'karate': expect('sfxCue', n.beat - 2); break;
          case 'echo': expect('blok', n.beat - 8, level.scale[n.idx % level.scale.length]); break;
          case 'march': expect('blok', n.beat, n.beat % 1 === 0 ? 587 : 880); break;
          case 'fill':
            expect('blok', n.beat, 1568);
            expect('releaseCue', n.beat + n.dur, 2093);
            break;
          case 'birds':
            if (n.dur) expect('releaseCue', n.beat + n.dur, 1480);
            else expect('tone', n.beat, 240);
            break;
          case 'spaceball': expect(n.flight === 2 ? 'bell' : n.flight === 1 ? 'swish' : 'zap', n.beat - n.flight); break;
          case 'crop':
            expect('blok', n.beat - 1, n.big ? 494 : 988);
            if (n.big) expect('releaseCue', n.beat + n.dur, 1480);
            break;
          case 'shooter': expect('radar', n.beat - 2); break;
          case 'glee':
            expect('choirLead', n.beat, n.dur * seconds);
            expect('releaseCue', n.beat + n.dur, 784);
            break;
          case 'monk': expect('blok', n.beat - 2, 587 + n.idx * 110); break;
          case 'packing': expect(n.key === 'alt' ? 'buzz' : 'bell', n.beat - 2, n.key === 'alt' ? undefined : 1976); break;
          case 'mahou': {
            const end = n.cmd + 2 * level.ivlOf(n.kind);
            expect('blok', n.cmd, 659);
            expect('blok', n.cmd + level.ivlOf(n.kind), 740);
            expect('blok', end, 831);
            const voice = sounds.find(sound => sound.name === 'tone' && sound.args[1] === 831 &&
              Math.abs(sound.args[0] - Conductor.beatToTime(end)) < 1e-8);
            assert.ok(voice && Math.abs(voice.args[0] + voice.args[2] - n.time) < 1e-8, label);
            break;
          }
          case 'showtime': expect('bell', n.beat - n.wait, level.freqOf(n.wait)); break;
          case 'ratrace':
            expect('blok', n.beat, 494);
            expect('whistle', n.beat + n.dur);
            for (const fake of n.fakes) expect('whistle', n.beat + fake, true);
            break;
          case 'dj':
            expect('blok', n.beat, 1568);
            expect('releaseCue', n.beat + n.dur, 988);
            if (n.dur > 0.5) expect('blok', n.beat + n.dur - 0.5, 740);
            break;
          case 'ringside':
            if (n.dur) expect('releaseCue', n.beat + n.dur, 784);
            break;
          case 'frisbee':
            expect('swish', n.throw);
            expect('blok', n.throw, level.throwPitch(n.count));
            break;
          case 'remix':
            if (n.kind === 'dj') expect('releaseCue', n.beat + n.dur, 988);
            if (n.kind === 'pumpkin') expect('releaseCue', n.beat + n.dur, 1480);
            if (n.kind === 'stretch') expect('releaseCue', n.beat + n.dur, 1480);
            if (n.kind === 'fill') expect('releaseCue', n.beat + n.dur, 2093);
            if (n.kind === 'glee') expect('releaseCue', n.beat + n.dur, 784);
            if (n.kind === 'packing') expect(n.key === 'alt' ? 'buzz' : 'bell', n.beat - 2, n.key === 'alt' ? undefined : 1976);
            if (n.kind === 'ratrace') {
              expect('whistle', n.beat + n.dur);
              for (const fake of n.fakes) expect('whistle', n.beat + fake, true);
            }
            break;
        }
      }
      if (level.id === 'pong') {
        for (const event of Game.pong.events.filter(event => event.side === 'cpu')) {
          assert.ok(returns.some(sound => Math.abs(sound.time - Conductor.beatToTime(event.beat)) < 1e-8), label);
        }
      } else if (level.id === 'clappy') {
        for (const group of level._cur.groups) {
          expect('clap', group.head);
          expect('clap', group.head + group.gap);
        }
      } else if (level.id === 'taptrial') {
        for (const [beat, kind] of level._cur.groups) {
          for (const offset of level.demoOffsets(kind)) expect('tick', beat + offset, 1600);
        }
      }
    }
  }
});

test('困难齐步走的反拍首段在开场先播放两步示范', () => {
  const { Game, Levels, Conductor, clock, sounds } = harness();
  const march = Levels.find(level => level.id === 'march');
  clock.seed = 28;
  Game.start(march, null, 'hard');
  assert.equal(Game.chart[0].beat, 4.5);
  for (let step = 0; step < 8; step++) march.scheduleStep(step, Conductor.beatToTime(step / 2), Game);
  const demos = sounds.filter(sound => sound.name === 'blok' && sound.args[1] === 880 &&
    Math.abs((sound.args[0] - Conductor.startTime) / Conductor.secPerBeat() % 1 - 0.5) < 1e-9);
  assert.deepEqual(demos.map(sound => sound.args[0]), [1.5, 2.5].map(beat => Conductor.beatToTime(beat)));
});

test('DJ 短按只显示正式松手，较长音符的松手预告和口令同时出现', () => {
  const { Game, Levels, Conductor, clock, sounds } = harness();
  const dj = Levels.find(level => level.id === 'dj');
  clock.seed = 27;
  Game.start(dj, null, 'hard');
  const short = Game.chart.find(note => note.dur === 0.5);
  const long = Game.chart.find(note => note.dur > 0.5);
  for (const note of [short, long]) {
    const end = note.beat + note.dur;
    const warning = end - 0.5;
    sounds.length = 0;
    dj.scheduleCues(warning, Conductor.beatToTime(warning), note);
    assert.equal(sounds.some(sound => sound.name === 'blok' && sound.args[1] === 740), note === long);
    assert.equal(dj.releasePrompt(warning - 0.01, note, 0.25), null);
    assert.equal(dj.releasePrompt(warning, note, 0.25), note === long ? '准备松手' : null);
    assert.equal(dj.releasePrompt(end, note, 0.25), 'YO!');
  }
});

test('困难太空棒球与混曲的投球口令之间留有至少半拍', () => {
  const { Game, Levels, clock } = harness();
  const ball = Levels.find(level => level.id === 'spaceball');
  const remix = Levels.find(level => level.id === 'remix');
  for (let seed = 0; seed < 96; seed++) {
    clock.seed = seed;
    for (const level of [ball, remix]) {
      Game.start(level, null, 'hard');
      const cues = Game.chart.filter(note => note.flight).map(note => note.beat - note.flight);
      for (let i = 1; i < cues.length; i++) assert.ok(cues[i] - cues[i - 1] >= 0.5);
    }
  }
});

test('63 种关卡难度组合的场景可逐拍绘制并处理命中、失误和长按', () => {
  const { Game, Levels, Conductor, clock } = harness();
  let depth = 0;
  const noop = () => {};
  const context = new Proxy({
    save() { depth++; },
    restore() { assert.ok(--depth >= 0); },
    arc(x, y, radius) { assert.ok(Number.isFinite(x + y + radius) && radius >= 0); },
    ellipse(x, y, rx, ry) { assert.ok(Number.isFinite(x + y + rx + ry) && rx >= 0 && ry >= 0); },
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop })
  }, { get: (target, name) => target[name] ?? noop });

  for (const level of Levels) {
    if (level.id !== 'karate') {
      assert.ok(fs.statSync(path.join(__dirname, '..', 'assets', 'stages', level.id + '.webp')).size > 0);
    }
    for (const mode of ['easy', 'normal', 'hard']) {
      clock.seed = 27;
      clock.time = 0;
      Game.start(level, null, mode);
      const inputs = Game.chart.flatMap((note, index) => {
        if (index % 4 === 1) return [];
        const key = note.key ?? 'main';
        const events = [{ key, time: note.time }];
        if (note.dur && index % 5 !== 3) {
          const release = Conductor.beatToTime(note.beat + note.dur) - (index % 5 === 2 ? 0.22 : 0);
          events.push({ key, time: release, release: true });
        }
        return events;
      }).sort((a, b) => a.time - b.time);

      for (let beat = -0.25, input = 0; beat <= Game.totalBeats + 0.75; beat += 0.25) {
        const time = Math.max(0, Conductor.beatToTime(beat));
        while (inputs[input]?.time <= time) {
          const event = inputs[input++];
          clock.time = event.time;
          if (event.release) Game.release(event.key, event.time);
          else Game.press(event.key, event.key, event.time);
        }
        clock.time = time;
        Game.update();
        try {
          Game.draw(context);
          assert.equal(depth, 0);
        } catch (error) {
          throw new Error(level.id + '/' + mode + '@' + beat, { cause: error });
        }
      }
    }
  }
});

test('节奏课的两套题谱各占一个小节，休止和延音线只保留正确音头', () => {
  const { RhythmLessons, RhythmCourse } = harness();
  const foundation = RhythmLessons.filter(lesson => !lesson.track);
  assert.equal(foundation.length, 8);
  assert.equal(new Set(RhythmLessons.map(lesson => lesson.id)).size, RhythmLessons.length);
  const attacks = notes => notes.filter(note => !note.rest).map(note => note.tick);
  for (const lesson of foundation) {
    const examples = [0, 1].map(i => RhythmCourse.pattern(lesson, i));
    for (const notes of examples) {
      let ticks = 0;
      for (const note of notes) {
        assert.equal(note.tick, ticks, lesson.id);
        ticks += note.ticks;
      }
      assert.equal(ticks, lesson.beats * 12, lesson.id);
    }
    assert.notDeepEqual(attacks(examples[0]), attacks(examples[1]), lesson.id);
  }
  assert.deepEqual(Array.from(attacks(RhythmCourse.pattern(RhythmLessons[1]))), [0, 12, 18, 30, 36]);
  assert.deepEqual(Array.from(attacks(RhythmCourse.pattern(RhythmLessons[4]))), [0, 6, 18, 24, 36]);
});

test('节奏课示范、三连音和六八拍的节拍器使用同一谱面排程', () => {
  const { Game, Conductor, RhythmCourse, RhythmLessons, clock, sounds } = harness();
  for (const lesson of RhythmLessons.filter(lesson => !lesson.track)) {
    for (const patternIndex of [0, 1]) {
      clock.time = 0;
      const level = RhythmCourse.session(lesson, lesson.bpm, { patternIndex });
      Game.start(level, null, 'lesson');
      sounds.length = 0;
      for (let step = 0; step < level.totalBeats * 2; step++) level.scheduleStep(step);
      const metronome = sounds.filter(sound => sound.name === 'pluck');
      assert.equal(metronome.length, lesson.beats * 2, lesson.id);
      assert.deepEqual(metronome.filter(sound => sound.args[1] === 560).map(sound => sound.args[0]),
        [0, lesson.beats].map(beat => Conductor.beatToTime(beat)), lesson.id);
      const expected = Array.from(RhythmCourse.pattern(lesson, patternIndex)).filter(note => !note.rest)
        .map(note => Conductor.beatToTime(lesson.beats + note.tick / 12));
      const actual = sounds.filter(sound => sound.name === 'tone').map(sound => sound.args[0]);
      assert.equal(actual.length, expected.length, lesson.id);
      actual.forEach((time, i) => assert.ok(Math.abs(time - expected[i]) < 1e-9, lesson.id));
    }
  }
});

test('八课都能从示范进入四个跟拍小节，并复用校准后的时间戳判定', () => {
  const { Game, Conductor, RhythmCourse, RhythmLessons, clock, sounds } = harness();
  for (const lesson of RhythmLessons.filter(lesson => !lesson.track)) {
    clock.time = 0;
    let result;
    const level = RhythmCourse.session(lesson, lesson.bpm, { practice: true, guide: false });
    Game.start(level, stats => { result = stats; }, 'lesson', { offset: 95 });
    sounds.length = 0;
    for (let step = 0; step < level.totalBeats * 2; step++) level.scheduleStep(step);
    const expected = RhythmCourse.pattern(lesson).filter(note => !note.rest);
    assert.equal(Game.chart.length, 4 * expected.length, lesson.id);
    assert.equal(sounds.filter(sound => sound.name === 'tone').length, expected.length, lesson.id);
    assert.equal(sounds.filter(sound => sound.name === 'pluck').length, level.totalBeats, lesson.id);
    for (const [i, note] of Game.chart.entries()) {
      assert.equal(note.beat, level.response + note.bar * lesson.beats + note.tick / 12);
      clock.time = note.time + 0.095 + (i % 2 === 0 ? 0.023 : -0.023);
      Game.update();
      Game.press('main', 'key:Space', clock.time);
    }
    clock.time = Conductor.beatToTime(level.totalBeats) + 1.45;
    Game.update();
    assert.equal(result?.judges.perfect, expected.length * 4, lesson.id);
    assert.equal(result?.whiffs, 0, lesson.id);
  }
});

test('进阶谱面的时值、节奏重音和听辨选项符合各课的节奏型', () => {
  const { RhythmCourse, RhythmLessons } = harness();
  const advanced = RhythmLessons.filter(lesson => lesson.track);
  const attacks = (id, index = 0) => {
    const lesson = advanced.find(entry => entry.id === id);
    const notes = RhythmCourse.pattern(lesson, index);
    return Array.from(notes.filter(note => !note.rest), note => note.playedTick);
  };
  for (const lesson of advanced) {
    for (const index of [0, 1]) {
      const notes = RhythmCourse.pattern(lesson, index);
      let tick = 0;
      for (const note of notes) {
        assert.equal(note.tick, tick, lesson.id);
        assert.ok(note.playedTicks > 0, lesson.id);
        tick += note.ticks;
      }
      assert.equal(tick, lesson.beats * (lesson.bars ?? 1) * RhythmCourse.units, lesson.id);
    }
  }
  assert.deepEqual(attacks('swing'), [0, 8, 12, 20, 24, 32, 36, 44]);
  assert.deepEqual(attacks('swing', 1), [0, 6, 12, 18, 24, 30, 36, 42]);
  assert.deepEqual(attacks('son-clave'), [0, 18, 36, 60, 72]);
  assert.deepEqual(attacks('son-clave', 1), [12, 24, 48, 66, 84]);
  assert.deepEqual(attacks('hemiola'), [0, 12, 24, 32, 40]);
  assert.deepEqual(attacks('three-against-two'), [0, 8, 16, 24, 32, 40]);
  assert.deepEqual(attacks('sustained-syncopation'), [0, 6, 24, 30]);
  const seven = advanced.find(lesson => lesson.id === 'seven');
  const accents = i => Array.from(RhythmCourse.pattern(seven, i).filter(note => note.accent), note => note.tick);
  assert.deepEqual(accents(0), [0, 12, 24]);
  assert.deepEqual(accents(1), [0, 18, 30]);
});

test('进阶演出的音头、双键和松手口令对应同一条校准时间轴', () => {
  const { Game, Conductor, RhythmCourse, RhythmLessons, clock, sounds } = harness();
  for (const lesson of RhythmLessons.filter(entry => entry.track)) {
    let result;
    clock.time = 0;
    const level = RhythmCourse.session(lesson, lesson.bpm, { challenge: true });
    Game.start(level, stats => { result = stats; }, 'lesson', { offset: 95 });
    sounds.length = 0;
    for (let step = 0; step < level.totalBeats * 2; step++) level.scheduleStep(step);

    for (const note of Game.chart.filter(note => note.key === 'main')) {
      assert.ok(sounds.some(sound => sound.name === 'pluck' && sound.args[1] >= 1180 &&
        Math.abs(sound.args[0] - note.time) < 1e-9), lesson.id);
    }
    const alternate = Game.chart.filter(note => note.key === 'alt');
    if (lesson.part === 'accents') assert.equal(alternate.length, 16);
    if (lesson.part === 'pulse') {
      assert.equal(alternate.length, 16);
      assert.equal(alternate.filter(note =>
        Game.chart.some(other => other.key === 'main' && other.beat === note.beat)).length, 8);
    }
    for (const note of alternate) {
      assert.ok(sounds.some(sound => sound.name === 'tone' && Math.abs(sound.args[0] - note.time) < 1e-9), lesson.id);
    }
    const holds = Game.chart.filter(note => note.dur);
    if (lesson.sustain) assert.equal(holds.length, 8);
    for (const note of holds) {
      const release = Conductor.beatToTime(note.beat + note.dur);
      assert.ok(sounds.some(sound => sound.name === 'releaseCue' && Math.abs(sound.args[0] - release) < 1e-9), lesson.id);
    }

    const inputs = Game.chart.flatMap(note => {
      const source = note.key === 'alt' ? 'pointer:2' : 'pointer:1';
      const press = { key: note.key, source, time: note.time + 0.095 };
      return note.dur ? [press, { source, time: press.time + note.dur * Conductor.secPerBeat(), release: true }] : [press];
    }).sort((a, b) => a.time - b.time || (a.key === 'alt' ? -1 : 1));
    for (const input of inputs) {
      clock.time = input.time;
      Game.update();
      if (input.release) Game.release(input.source, input.time);
      else Game.press(input.key, input.source, input.time);
    }
    clock.time = Conductor.beatToTime(level.totalBeats) + 1.45;
    Game.update();
    assert.equal(result?.judges.perfect, Game.chart.length, lesson.id);
    assert.equal(result?.whiffs, 0, lesson.id);
  }
});
