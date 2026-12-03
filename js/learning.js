/* 节奏课堂：选课、跟谱、舞台演出、听辨和逐小节复盘。 */
'use strict';

const Learning = {
  progressKey: 'rhythmking.learning.v1',
  finishedAt: 0.85,
  tracks: ['律动进阶', '双手与时值', '节拍基础'],
  keys: { Space: 'main', KeyJ: 'main', KeyF: 'alt', KeyK: 'alt' },
  active: null,
  mode: 'practice',

  init() {
    this.ui = {};
    for (const id of ['track-list', 'course-list', 'course-progress', 'lesson-art', 'lesson-title', 'lesson-meter',
      'lesson-venue', 'lesson-concept', 'lesson-focus', 'lesson-source', 'beat-unit', 'pattern-name',
      'count-label', 'practice-tab', 'quiz-tab', 'tempo', 'tempo-label', 'tempo-value', 'guide',
      'practice-panel', 'quiz-panel', 'demo', 'stop-demo', 'start-practice', 'start-challenge',
      'challenge-summary', 'challenge-best', 'stop-practice', 'tap-pad', 'alt-pad', 'pad-main-label',
      'pad-alt-label', 'practice-status', 'rhythm-score', 'practice-result', 'result-title', 'result-rank',
      'result-accuracy', 'result-timing', 'result-bars', 'result-coach', 'retry-practice', 'next-lesson',
      'quiz-label-a', 'quiz-label-b', 'quiz-score-a', 'quiz-score-b', 'play-quiz', 'stop-quiz', 'next-quiz',
      'quiz-status', 'play-session', 'lesson-stage', 'round-title', 'round-phase', 'round-combo',
      'round-progress', 'round-help', 'round-score', 'round-notation']) this.ui[id] = document.getElementById(id);
    this.answers = [...document.querySelectorAll('.quiz-choice')];
    this.pads = [this.ui['tap-pad'], this.ui['alt-pad']];
    this.stage = this.ui['lesson-stage'].getContext('2d');
    this.inputs = new Map();
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    Profile.load([]);
    AudioEngine.setVolume(Profile.volume);
    const savedLesson = this.load();
    this.buildCourseList();
    this.bind();
    const saved = RhythmLessons.findIndex(lesson => lesson.id === savedLesson);
    this.selectLesson(saved >= 0 ? saved : RhythmLessons.findIndex(lesson => lesson.id === 'swing'));
  },

  track(lesson) { return lesson.track ?? '节拍基础'; },

  buildCourseList() {
    this.trackButtons = this.tracks.map(track => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = track;
      button.addEventListener('click', () => {
        if (this.track(this.lesson) !== track) this.selectLesson(RhythmLessons.findIndex(lesson => this.track(lesson) === track));
      });
      this.ui['track-list'].append(button);
      return button;
    });
    this.courseButtons = RhythmLessons.map((lesson, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'course-choice';
      const description = document.createElement('span');
      const title = document.createElement('strong');
      title.className = 'course-name';
      title.textContent = lesson.title;
      const meter = document.createElement('span');
      meter.className = 'course-meter';
      meter.textContent = lesson.meter + (lesson.venue ? ' · ' + lesson.venue : ' 拍');
      description.append(title, meter);
      const grade = document.createElement('span');
      grade.className = 'course-complete';
      button.append(description, grade);
      button.addEventListener('click', () => this.selectLesson(index));
      this.ui['course-list'].append(button);
      return { button, grade };
    });
  },

  load() {
    this.progress = {};
    try {
      const saved = JSON.parse(localStorage.getItem(this.progressKey));
      for (const { id } of RhythmLessons) {
        const record = saved?.progress?.[id];
        if (!record) continue;
        const performance = record.performance;
        this.progress[id] = {
          best: Number.isFinite(record.best) ? clamp(record.best, 0, 1) : 0,
          correct: Number.isInteger(record.correct) ? Math.max(0, record.correct) : 0,
          answered: Number.isInteger(record.answered) ? Math.max(0, record.answered) : 0,
          performance: Number.isFinite(performance?.accuracy) && Number.isFinite(performance.tempo) ?
            { accuracy: clamp(performance.accuracy, 0, 1), tempo: performance.tempo } : null
        };
      }
      return saved?.lesson;
    } catch {
      return null;
    }
  },

  save() {
    try {
      localStorage.setItem(this.progressKey, JSON.stringify({ lesson: this.lesson.id, progress: this.progress }));
    } catch {
      // 存储不可用时仍保存本次会话的进度。
    }
  },

  record() {
    return this.progress[this.lesson.id] ??= { best: 0, correct: 0, answered: 0, performance: null };
  },

  rank(accuracy) {
    if (accuracy >= 0.9) return 'S';
    if (accuracy >= 0.75) return 'A';
    return accuracy >= 0.55 ? 'B' : 'C';
  },

  showProgress() {
    let count = 0;
    const currentTrack = this.track(this.lesson);
    this.trackButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(this.tracks[i] === currentTrack)));
    this.courseButtons.forEach(({ button, grade }, i) => {
      const lesson = RhythmLessons[i];
      const entry = this.progress[lesson.id];
      const complete = (entry?.best ?? 0) >= this.finishedAt || (entry?.performance?.accuracy ?? 0) >= this.finishedAt;
      if (complete) count++;
      button.hidden = this.track(lesson) !== currentTrack;
      button.setAttribute('aria-current', i === this.lessonIndex ? 'step' : 'false');
      grade.textContent = entry?.performance ? this.rank(entry.performance.accuracy) : complete ? '达标' : '';
      grade.hidden = !grade.textContent;
    });
    this.ui['course-progress'].textContent = count + ' / ' + RhythmLessons.length + ' 达标';
    const best = this.progress[this.lesson.id]?.performance;
    this.ui['challenge-best'].hidden = !best;
    if (best) {
      this.ui['challenge-best'].textContent = '最佳演出 ' + this.rank(best.accuracy) + ' · ' +
        Math.round(best.accuracy * 100) + '% · ' + best.tempo + ' BPM';
    }
  },

  bind() {
    const bind = (id, action) => this.ui[id].addEventListener('click', action);
    bind('practice-tab', () => this.showMode('practice'));
    bind('quiz-tab', () => this.showMode('quiz'));
    bind('demo', () => this.begin('demo'));
    bind('stop-demo', () => this.stop('已停止播放。'));
    bind('start-practice', () => this.begin('practice'));
    bind('start-challenge', () => this.begin('challenge'));
    bind('retry-practice', () => this.begin(this.lastRound));
    bind('stop-practice', () => this.stop('已结束本轮，可重新开始。'));
    bind('next-lesson', () => {
      this.selectLesson(this.lessonIndex + 1);
      this.ui['lesson-title'].focus();
    });
    bind('play-quiz', () => this.begin('quiz'));
    bind('stop-quiz', () => this.stop('已停止播放。'));
    bind('next-quiz', () => this.newQuestion());
    this.answers.forEach(button => button.addEventListener('click', () => this.answer(Number(button.dataset.answer))));
    this.ui.tempo.addEventListener('input', () => this.showTempo());
    this.ui['play-session'].addEventListener('cancel', event => {
      event.preventDefault();
      this.stop('已结束本轮，可重新开始。');
    });
    for (const pad of this.pads) {
      pad.addEventListener('pointerdown', event => this.pointerDown(event, pad));
      pad.addEventListener('lostpointercapture', event => this.release('pointer:' + event.pointerId, event.timeStamp, true));
      pad.addEventListener('contextmenu', event => event.preventDefault());
      pad.addEventListener('click', event => {
        if (event.detail) return;
        const source = 'activate:' + pad.dataset.pad;
        if (this.press(pad.dataset.pad, source, event.timeStamp)) this.release(source, event.timeStamp);
      });
    }
    window.addEventListener('pointerup', event => this.release('pointer:' + event.pointerId, event.timeStamp));
    window.addEventListener('pointercancel', event => this.release('pointer:' + event.pointerId, event.timeStamp, true));
    window.addEventListener('keydown', event => this.keyDown(event));
    window.addEventListener('keyup', event => this.release('key:' + event.code, event.timeStamp));
    window.addEventListener('resize', () => this.paint());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active) this.stop('页面切走，本轮已结束。');
    });
  },

  pointerDown(event, pad) {
    if (event.button !== 0 || !this.press(pad.dataset.pad, 'pointer:' + event.pointerId, event.timeStamp)) return;
    event.preventDefault();
    try {
      pad.setPointerCapture(event.pointerId);
    } catch (error) {
      if (error.name !== 'NotFoundError') throw error;
    }
  },

  keyDown(event) {
    if (!this.active || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!this.ui['play-session'].open) {
      if (event.code === 'Escape') this.stop('已停止播放。');
      return;
    }
    const pad = event.target.closest?.('[data-pad]');
    if (!pad && event.target.closest?.('button, input, a')) return;
    const key = event.code === 'Enter' && pad ? pad.dataset.pad : this.keys[event.code];
    if (!key || (key === 'alt' && this.ui['alt-pad'].hidden)) return;
    event.preventDefault();
    this.press(key, 'key:' + event.code, event.timeStamp);
  },

  canPress(timestamp) {
    const round = this.active;
    if (!round?.interactive || !round.level || !Game.running) return false;
    const time = AudioEngine.outputTime(timestamp) - Game.offset;
    return time >= Conductor.beatToTime(round.level.response) - Game.GOOD &&
      time <= Conductor.beatToTime(round.level.totalBeats) + Game.GOOD;
  },

  press(key, source, timestamp) {
    if (this.inputs.has(source) || !this.canPress(timestamp) || (key === 'alt' && !this.active.level.usesAlt)) return false;
    this.inputs.set(source, key);
    this.updatePads();
    Game.press(key, source, timestamp);
    return true;
  },

  release(source, timestamp, cancelled = false) {
    if (!this.inputs.delete(source)) return;
    this.updatePads();
    if (!cancelled) Game.release(source, timestamp);
    else if (Game.holding?.source === source) this.stop('触屏操作中断，可重新开始。');
  },

  updatePads() {
    const pressed = [...this.inputs.values()];
    const disabled = String(!this.canPress());
    for (const pad of this.pads) {
      pad.toggleAttribute('data-pressed', pressed.includes(pad.dataset.pad));
      if (pad.getAttribute('aria-disabled') !== disabled) pad.setAttribute('aria-disabled', disabled);
    }
  },

  selectLesson(index) {
    const lesson = RhythmLessons[index];
    if (!lesson) return;
    this.stop();
    this.lessonIndex = index;
    this.lesson = lesson;
    this.notes = lesson.patterns.map((_, i) => RhythmCourse.pattern(lesson, i));
    const scene = lesson.scene ?? 'taptrial';
    Stage.prepare(scene);
    const source = this.ui['lesson-source'];
    source.hidden = !lesson.source;
    if (lesson.source) {
      source.href = lesson.source[1];
      source.setAttribute('aria-label', '乐理参考 · ' + lesson.source[0]);
    }
    this.ui['lesson-art'].src = 'assets/stages/' + scene + '.webp';
    this.ui['lesson-title'].textContent = lesson.title;
    this.ui['lesson-meter'].textContent = lesson.meter + ' 拍';
    this.ui['lesson-venue'].textContent = lesson.venue ?? '跟拍教室';
    this.ui['lesson-concept'].textContent = lesson.concept;
    this.ui['lesson-focus'].textContent = lesson.focus;
    this.ui['beat-unit'].textContent = lesson.meter === '6/8' ? '附点四分为一大拍' :
      lesson.meter === '7/8' ? '八分细分保持等长' : '四分音符为一拍';
    this.ui['pattern-name'].textContent = lesson.patternNames?.[0] ?? '练习谱';
    this.ui['count-label'].textContent = lesson.part === 'pulse' ? '谱下圆点标记低声部的四分拍。' :
      lesson.swing === 0 ? '谱上两枚八分音符等距书写，播放时第二声落在拍内的 2/3。' :
        lesson.sustain ? '延音线上只起音一次，连线后的休止前松手。' :
          '先听领奏，再照谱上的重音和休止练习。';
    this.ui['challenge-summary'].textContent = lesson.challenge ?? '听完示范，接住四小节节奏。演出会记录连击和等级。';
    this.ui['practice-status'].textContent = '';
    this.ui['practice-result'].hidden = true;
    this.ui['next-lesson'].hidden = index === RhythmLessons.length - 1;
    const eighthTempo = lesson.meter === '7/8';
    this.tempoScale = eighthTempo ? 2 : 1;
    this.ui['tempo-label'].textContent = eighthTempo ? '八分速度' : '速度';
    this.ui.tempo.min = String(44 * this.tempoScale);
    this.ui.tempo.max = String(116 * this.tempoScale);
    this.ui.tempo.value = String(lesson.bpm * this.tempoScale);
    this.showTempo();

    const canvases = ['rhythm-score', 'quiz-score-a', 'quiz-score-b'];
    canvases.forEach((id, i) => {
      const pattern = i === 2 ? 1 : 0;
      this.ui[id].style.setProperty('--score-bars', lesson.bars ?? 1);
      this.ui[id].setAttribute('aria-label', RhythmScore.describe(lesson, this.notes[pattern], pattern));
    });
    ['a', 'b'].forEach((letter, i) => {
      const name = lesson.patternNames?.[i];
      this.ui['quiz-label-' + letter].textContent = letter.toUpperCase() + (name ? ' · ' + name : '');
    });

    this.showProgress();
    this.newQuestion();
    this.showMode('practice');
    this.save();
  },

  showTempo() {
    this.ui['tempo-value'].textContent = this.ui.tempo.value + ' BPM';
    this.ui.tempo.setAttribute('aria-valuetext', this.ui['tempo-value'].textContent);
  },

  showMode(mode) {
    if (mode !== this.mode) this.stop();
    this.mode = mode;
    const practice = mode === 'practice';
    this.ui['practice-panel'].hidden = !practice;
    this.ui['quiz-panel'].hidden = practice;
    this.ui['practice-tab'].setAttribute('aria-pressed', String(practice));
    this.ui['quiz-tab'].setAttribute('aria-pressed', String(!practice));
    this.paint();
    this.updateQuiz();
  },

  paint(beat = null) {
    if (!this.lesson) return;
    if (this.mode === 'practice') {
      RhythmScore.draw(this.ui['rhythm-score'], this.lesson, this.notes[0], { beat });
    } else {
      RhythmScore.draw(this.ui['quiz-score-a'], this.lesson, this.notes[0]);
      RhythmScore.draw(this.ui['quiz-score-b'], this.lesson, this.notes[1], { patternIndex: 1 });
    }
  },

  newQuestion() {
    if (this.active) return;
    this.question = { pattern: null, answer: null, heard: false, feedback: '' };
    this.ui['quiz-status'].textContent = '';
    this.updateQuiz();
  },

  updateQuiz() {
    if (!this.question) return;
    const { answer, pattern, heard } = this.question;
    this.answers.forEach((button, index) => {
      button.disabled = Boolean(this.active) || !heard || answer !== null;
      button.dataset.state = answer === null ? '' : index === pattern ? 'correct' : index === answer ? 'incorrect' : '';
    });
    this.ui['next-quiz'].hidden = answer === null;
    this.ui['next-quiz'].disabled = Boolean(this.active);
    this.ui['play-quiz'].textContent = heard ? '重听题目' : '播放题目';
  },

  answer(index) {
    const question = this.question;
    if (!question.heard || question.answer !== null || this.active) return;
    question.answer = index;
    const correct = index === question.pattern;
    const record = this.record();
    record.answered++;
    if (correct) record.correct++;
    question.feedback = (correct ? '听对了。' : '答案是 ' + (question.pattern === 0 ? 'A' : 'B') + '。') +
      this.lesson.listenTip + ' 本课听辨 ' + record.correct + ' / ' + record.answered + '。';
    this.ui['quiz-status'].textContent = question.feedback;
    this.updateQuiz();
    this.save();
  },

  controls() {
    const busy = Boolean(this.active);
    for (const id of ['tempo', 'guide', 'demo', 'start-practice', 'start-challenge', 'retry-practice', 'play-quiz']) {
      this.ui[id].disabled = busy;
    }
    this.ui['stop-demo'].hidden = this.active?.kind !== 'demo';
    this.ui['stop-quiz'].hidden = this.active?.kind !== 'quiz';
    this.updateQuiz();
  },

  async begin(kind) {
    if (this.active) return;
    const isQuiz = kind === 'quiz';
    const interactive = kind === 'practice' || kind === 'challenge';
    const status = this.ui[isQuiz ? 'quiz-status' : 'practice-status'];
    const tempo = Number(this.ui.tempo.value);
    const round = { kind, interactive, status, tempo, level: null };
    this.active = round;
    this.controls();
    status.textContent = '正在准备音频…';
    if (interactive) this.ui['practice-result'].hidden = true;
    try {
      if (!AudioEngine.ctx) {
        AudioEngine.init();
        AudioEngine.ctx.addEventListener('statechange', () => {
          if (AudioEngine.ctx.state !== 'running' && this.active?.level) this.stop('音频已暂停，可重新开始。');
        });
      }
      await AudioEngine.resume();
      if (this.active !== round) return;
      if (document.hidden) {
        this.stop('页面切走，可重新开始。');
        return;
      }

      if (isQuiz && this.question.pattern === null) this.question.pattern = Math.random() < 0.5 ? 0 : 1;
      round.level = RhythmCourse.session(this.lesson, tempo / this.tempoScale, {
        practice: kind === 'practice', challenge: kind === 'challenge',
        guide: this.ui.guide.checked, patternIndex: isQuiz ? this.question.pattern : 0
      });
      Game.start(round.level, stats => this.onFinish(round, stats), 'lesson', {
        offset: Profile.offset, reducedMotion: this.reducedMotion.matches
      });
      if (interactive) this.openRound(round);
      status.textContent = isQuiz ? '题目播放中。' : '听预备拍。';
      this.animate(round);
    } catch (error) {
      if (this.active === round) this.stop('本轮启动失败，请再试一次。');
      console.error(error);
    }
  },

  openRound(round) {
    const { usesAlt } = round.level;
    const challenge = round.kind === 'challenge';
    this.ui['round-title'].textContent = this.lesson.title + (challenge ? ' · 演出' : ' · 跟谱');
    this.ui['round-notation'].hidden = challenge;
    this.ui['round-score'].setAttribute('aria-label', RhythmScore.describe(this.lesson, this.notes[0]));
    this.ui['pad-main-label'].textContent = (usesAlt || this.lesson.sustain) ? this.lesson.keys[0] : '演奏';
    this.ui['pad-alt-label'].textContent = usesAlt ? this.lesson.keys[1] : '';
    this.ui['alt-pad'].hidden = !usesAlt;
    this.ui['round-help'].textContent = this.lesson.sustain ? '圆形起音，长线保持，菱形处松开。' :
      usesAlt ? '圆形用空格 / J，菱形用 F / K。也可同时点按两个触区。' : '听完领奏，对准击打圈演奏。';
    this.ui['play-session'].showModal();
    this.ui['tap-pad'].focus({ preventScroll: true });
  },

  stop(message = '') {
    const round = this.active;
    this.active = null;
    if (round) {
      Game.stop();
      round.status.textContent = message;
    }
    if (this.ui['play-session'].open) this.ui['play-session'].close();
    this.inputs.clear();
    this.updatePads();
    this.controls();
    this.paint();
  },

  animate(round) {
    if (this.active !== round) return;
    Game.update();
    if (this.active !== round) return;
    const beat = Conductor.songBeat();
    if (round.interactive) {
      this.paintRound(round, beat);
    } else if (round.kind === 'demo') {
      const position = beat - round.level.demoStart;
      this.paint(position >= 0 && beat < round.level.totalBeats ? position : null);
      if (position >= 0) this.setText(round.status, '正在领奏。');
    }
    requestAnimationFrame(() => this.animate(round));
  },

  setText(element, value) {
    const text = String(value);
    if (element.textContent !== text) element.textContent = text;
  },

  paintRound(round, beat) {
    const { level } = round;
    const { beats, divisions, bars = 1 } = this.lesson;
    const phase = beat < level.demoStart ? 'count' : beat < level.response ? 'listen' : 'play';
    let measure = 0;
    let position = null;
    let label = '正在结算';
    if (phase === 'count') {
      const subdivision = this.lesson.groups || this.lesson.subdivision ? divisions : 1;
      const count = Math.floor(Math.max(0, beat) * subdivision) + 1;
      label = '预备 ' + count + ' / ' + (beats * subdivision);
    } else if (phase === 'listen') {
      position = beat - level.demoStart;
      measure = Math.floor(position / beats);
      label = '听领奏 · ' + (measure + 1) + ' / ' + bars + ' 小节';
    } else if (beat < level.totalBeats) {
      measure = Math.floor((beat - level.response) / beats);
      position = (beat - level.response) % (beats * bars);
      label = '演奏 · ' + (measure + 1) + ' / ' + level.repetitions + ' 小节';
    }
    this.setText(this.ui['round-phase'], label);
    this.setText(this.ui['round-combo'], Game.combo);
    this.setText(this.ui['round-progress'], (Game.judges.perfect + Game.judges.good) + ' / ' + Game.chart.length + ' 命中');
    this.updatePads();
    Game.draw(this.stage);
    if (!this.ui['round-notation'].hidden) {
      RhythmScore.draw(this.ui['round-score'], this.lesson, this.notes[0], { beat: position, bar: measure % bars });
    }
  },

  onFinish(round, stats) {
    if (this.active !== round) return;
    this.stop();
    if (round.kind === 'quiz') {
      this.question.heard = true;
      this.updateQuiz();
      round.status.textContent = this.question.feedback || '选出你刚听到的节奏型。';
    } else if (round.kind === 'demo') {
      round.status.textContent = '领奏结束，可以跟谱练习。';
    } else {
      this.showResult(round, stats);
    }
  },

  bias(samples) {
    if (!samples.length) return '无有效样本';
    const milliseconds = Math.round(samples.reduce((sum, value) => sum + value, 0) * 1000 / samples.length);
    return milliseconds === 0 ? '正拍' : (milliseconds < 0 ? '偏早 ' : '偏晚 ') + Math.abs(milliseconds) + ' ms';
  },

  showResult(round, stats) {
    const accuracy = Math.max(0, stats.score - 2 * stats.whiffs) / stats.max;
    const challenge = round.kind === 'challenge';
    const record = this.record();
    const rank = this.rank(accuracy);
    if (challenge) {
      const best = record.performance;
      if (!best || accuracy > best.accuracy || (accuracy === best.accuracy && round.tempo > best.tempo)) {
        record.performance = { accuracy, tempo: round.tempo };
      }
    } else {
      record.best = Math.max(record.best, accuracy);
    }
    this.save();
    this.showProgress();
    this.lastRound = round.kind;
    this.ui['result-title'].textContent = challenge ? '演出成绩' : '跟谱成绩';
    this.ui['result-rank'].hidden = !challenge;
    this.ui['result-rank'].textContent = rank;
    this.ui['result-rank'].dataset.rank = rank;
    this.ui['result-accuracy'].textContent = Math.round(accuracy * 100) + '% 准确率';
    const onset = Game.chart.map(note => note.pressDelta).filter(Number.isFinite);
    const release = Game.chart.map(note => note.releaseDelta).filter(Number.isFinite);
    const timing = '起音 ' + this.bias(onset) + (this.lesson.sustain ? ' · 收音 ' + this.bias(release) : '');
    this.ui['result-timing'].textContent = 'PERFECT ' + stats.judges.perfect + ' · GOOD ' +
      stats.judges.good + ' · MISS ' + stats.judges.miss + ' · 多敲 ' + stats.whiffs +
      ' · 最长连击 ' + stats.maxCombo + ' ｜ ' + timing;

    const bars = this.ui['result-bars'];
    bars.replaceChildren();
    let weakestBar = 0, weakest = 1;
    for (let bar = 0; bar < round.level.repetitions; bar++) {
      const notes = Game.chart.filter(note => note.bar === bar);
      const points = notes.reduce((sum, note) => sum + (note.result === 'perfect' ? 2 : note.result === 'good' ? 1 : 0), 0);
      const score = points / (2 * notes.length);
      if (score < weakest) { weakestBar = bar + 1; weakest = score; }
      const box = document.createElement('div');
      box.className = 'result-bar';
      const label = document.createElement('strong');
      label.textContent = '第 ' + (bar + 1) + ' 小节';
      const strip = document.createElement('span');
      strip.className = 'result-strip';
      const grades = notes.map(note => note.state === 'hit' ? note.result : 'miss');
      strip.setAttribute('role', 'img');
      strip.setAttribute('aria-label', grades.join('、').toUpperCase());
      for (const grade of grades) {
        const dot = document.createElement('span');
        dot.className = 'result-dot';
        dot.dataset.grade = grade;
        strip.append(dot);
      }
      box.append(label, strip);
      bars.append(box);
    }
    const tip = weakestBar ? '第 ' + weakestBar + ' 小节丢分最多。' + this.lesson.focus : '每小节的目标音都在正拍窗口内。';
    this.ui['result-coach'].textContent = (accuracy >= this.finishedAt ? '已达标。' : '准确率达到 85% 即可达标。') +
      tip + (stats.whiffs ? ' 遇到休止仍继续数拍，把击打留空。' : '');
    this.ui['retry-practice'].textContent = challenge ? '再演一次' : '再练一次';
    this.ui['practice-result'].hidden = false;
    this.ui['result-title'].focus();
  }
};

window.addEventListener('DOMContentLoaded', () => Learning.init());
