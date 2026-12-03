/* 节奏课堂：课程进度、示范、跟拍和听辨。 */
'use strict';

const lessonElement = id => document.getElementById(id);

const Learning = {
  progressKey: 'rhythmking.learning.v1',
  finishedAt: 0.85,
  generation: 0,
  active: null,
  mode: 'practice',

  init() {
    this.ui = {};
    for (const id of ['course-list', 'course-progress', 'lesson-title', 'lesson-meter', 'lesson-concept',
      'lesson-focus', 'beat-unit', 'count-label', 'practice-tab', 'quiz-tab', 'tempo', 'tempo-value', 'guide',
      'practice-panel', 'quiz-panel', 'demo', 'start-practice', 'stop-practice', 'tap-pad', 'tap-message',
      'practice-status', 'rhythm-score', 'practice-result', 'result-accuracy', 'result-timing', 'result-bars',
      'retry-practice', 'next-lesson', 'quiz-score-a', 'quiz-score-b', 'play-quiz', 'stop-quiz', 'next-quiz',
      'quiz-status']) this.ui[id] = lessonElement(id);
    this.answers = [...document.querySelectorAll('.quiz-choice')];
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    Profile.load([]);
    AudioEngine.setVolume(Profile.volume);
    const savedLesson = this.load();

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
      meter.textContent = lesson.meter + ' 拍';
      description.append(title, meter);
      const badge = document.createElement('span');
      badge.className = 'course-complete';
      badge.hidden = true;
      button.append(description, badge);
      button.addEventListener('click', () => this.selectLesson(index));
      this.ui['course-list'].append(button);
      return { button, badge };
    });

    this.bind();
    this.selectLesson(Math.max(0, RhythmLessons.findIndex(lesson => lesson.id === savedLesson)));
  },

  load() {
    this.progress = {};
    try {
      const saved = JSON.parse(localStorage.getItem(this.progressKey));
      for (const { id } of RhythmLessons) {
        const record = saved?.progress?.[id];
        if (!record) continue;
        this.progress[id] = {
          best: Number.isFinite(record.best) ? clamp(record.best, 0, 1) : 0,
          correct: Number.isInteger(record.correct) ? Math.max(0, record.correct) : 0,
          answered: Number.isInteger(record.answered) ? Math.max(0, record.answered) : 0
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
      // 本次会话仍可练习。
    }
  },

  record() {
    return this.progress[this.lesson.id] ??= { best: 0, correct: 0, answered: 0 };
  },

  showProgress() {
    let count = 0;
    this.courseButtons.forEach(({ button, badge }, i) => {
      const entry = this.progress[RhythmLessons[i].id];
      const complete = (entry?.best ?? 0) >= this.finishedAt;
      if (complete) count++;
      button.setAttribute('aria-current', i === this.lessonIndex ? 'step' : 'false');
      badge.hidden = !complete;
      badge.textContent = complete ? '达标' : '';
    });
    this.ui['course-progress'].textContent = count + ' / ' + RhythmLessons.length + ' 达标';
  },

  bind() {
    const bind = (id, action) => this.ui[id].addEventListener('click', action);
    bind('practice-tab', () => this.showMode('practice'));
    bind('quiz-tab', () => this.showMode('quiz'));
    bind('demo', () => this.begin('demo'));
    bind('start-practice', () => this.begin('practice'));
    bind('retry-practice', () => this.begin('practice'));
    bind('stop-practice', () => this.stop('已结束本轮，可重新开始。'));
    bind('next-lesson', () => {
      this.selectLesson(this.lessonIndex + 1);
      this.ui['lesson-title'].focus({ preventScroll: true });
    });
    bind('play-quiz', () => this.begin('quiz'));
    bind('stop-quiz', () => this.stop('已停止播放。'));
    bind('next-quiz', () => this.newQuestion());
    this.answers.forEach(button => button.addEventListener('click', () => this.answer(Number(button.dataset.answer))));
    this.ui.tempo.addEventListener('input', () => this.showTempo());
    this.ui['tap-pad'].addEventListener('pointerdown', event => {
      if (event.button !== 0 || !this.active) return;
      event.preventDefault();
      this.tap(event.timeStamp);
    });
    this.ui['tap-pad'].addEventListener('click', event => {
      if (!event.detail) this.tap(event.timeStamp);
    });
    window.addEventListener('keydown', event => {
      if (event.code === 'Escape' && this.active) {
        event.preventDefault();
        this.stop('已结束本轮，可重新开始。');
      }
      const target = event.target;
      const isControl = target.closest?.('button, input, a') && target !== this.ui['tap-pad'];
      if (!this.active || this.active.kind !== 'practice' || isControl || event.repeat ||
          event.ctrlKey || event.metaKey || event.altKey || event.isComposing ||
          !['Space', 'KeyJ'].includes(event.code)) return;
      event.preventDefault();
      this.tap(event.timeStamp);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.active) this.stop('页面切走，本轮已结束。');
    });
    window.addEventListener('resize', () => this.paint());
  },

  selectLesson(index) {
    const lesson = RhythmLessons[index];
    if (!lesson) return;
    this.stop();
    this.lessonIndex = index;
    this.lesson = lesson;
    this.notes = lesson.patterns.map((_, i) => RhythmCourse.pattern(lesson, i));
    this.ui['lesson-title'].textContent = lesson.title;
    this.ui['lesson-title'].tabIndex = -1;
    this.ui['lesson-meter'].textContent = lesson.meter + ' 拍';
    this.ui['lesson-concept'].textContent = lesson.concept;
    this.ui['lesson-focus'].textContent = lesson.focus;
    this.ui['beat-unit'].textContent = lesson.meter === '6/8' ? '大拍单位 · 附点四分音符' : '拍单位 · 四分音符';
    this.ui['count-label'].textContent = lesson.meter === '6/8' ? '1、4 是两个大拍的起点' : '只敲音头，遇到休止继续数拍';
    this.ui.tempo.value = lesson.bpm;
    this.showTempo();
    this.ui['practice-result'].hidden = true;
    this.ui['next-lesson'].hidden = index === RhythmLessons.length - 1;
    this.ui['rhythm-score'].setAttribute('aria-label', RhythmScore.describe(lesson, this.notes[0]));
    this.ui['quiz-score-a'].setAttribute('aria-label', RhythmScore.describe(lesson, this.notes[0]));
    this.ui['quiz-score-b'].setAttribute('aria-label', RhythmScore.describe(lesson, this.notes[1]));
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
      RhythmScore.draw(this.ui['rhythm-score'], this.lesson, this.notes[0], beat);
    } else {
      RhythmScore.draw(this.ui['quiz-score-a'], this.lesson, this.notes[0]);
      RhythmScore.draw(this.ui['quiz-score-b'], this.lesson, this.notes[1]);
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
      button.dataset.state = answer === null ? '' : index === pattern ? 'correct' :
        index === answer ? 'incorrect' : '';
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
    const name = question.pattern === 0 ? 'A' : 'B';
    question.feedback = (correct ? '听对了。' : '这一题的答案是 ' + name + '。') +
      this.lesson.listenTip + ' 本课听辨 ' + record.correct + ' / ' + record.answered + '。';
    this.ui['quiz-status'].textContent = question.feedback;
    this.updateQuiz();
    this.save();
  },

  controls() {
    const busy = Boolean(this.active);
    this.ui.tempo.disabled = busy;
    this.ui.guide.disabled = busy;
    this.ui.demo.disabled = busy;
    this.ui['start-practice'].disabled = busy;
    this.ui['retry-practice'].disabled = busy;
    this.ui['play-quiz'].disabled = busy;
    this.ui['stop-practice'].hidden = !busy || this.active.kind === 'quiz';
    this.ui['stop-quiz'].hidden = !busy || this.active.kind !== 'quiz';
    this.updateQuiz();
  },

  async begin(kind) {
    if (this.active) return;
    const isQuiz = kind === 'quiz';
    const status = this.ui[isQuiz ? 'quiz-status' : 'practice-status'];
    const version = ++this.generation;
    const round = { kind, level: null, status };
    this.active = round;
    this.controls();
    status.textContent = '正在准备音频…';
    if (kind === 'practice') this.ui['practice-result'].hidden = true;
    try {
      if (!AudioEngine.ctx) {
        AudioEngine.init();
        AudioEngine.ctx.addEventListener('statechange', () => {
          if (AudioEngine.ctx.state !== 'running' && this.active?.level) {
            this.stop('音频已暂停，可重新开始。');
          }
        });
      }
      await AudioEngine.resume();
      if (version !== this.generation) return;
      if (document.hidden) {
        this.stop('页面切走，可重新开始。');
        return;
      }
      if (isQuiz && this.question.pattern === null) this.question.pattern = Math.random() < 0.5 ? 0 : 1;
      round.level = RhythmCourse.session(this.lesson, Number(this.ui.tempo.value), {
        practice: kind === 'practice', guide: this.ui.guide.checked, patternIndex: isQuiz ? this.question.pattern : 0
      });
      Game.start(round.level, stats => this.onFinish(round, stats), 'lesson', {
        offset: Profile.offset, reducedMotion: this.reducedMotion.matches
      });
      if (kind === 'practice') this.ui['tap-pad'].focus({ preventScroll: true });
      status.textContent = isQuiz ? '题目播放中。' : '听预备拍。';
      this.animate(round);
    } catch (error) {
      if (version === this.generation) this.stop('音频启动失败，请再试一次。');
      console.error(error);
    }
  },

  stop(message = '') {
    this.generation++;
    if (this.active) {
      this.active.status.textContent = message;
      Game.stop();
    }
    this.active = null;
    this.ui['tap-pad'].dataset.active = 'false';
    this.ui['tap-pad'].dataset.pulse = 'false';
    this.ui['tap-pad'].dataset.hit = '';
    this.ui['tap-pad'].setAttribute('aria-disabled', 'true');
    this.ui['tap-message'].textContent = '先听一小节，再敲四小节';
    this.controls();
    this.paint();
  },

  tap(timestamp) {
    const round = this.active;
    if (round?.kind !== 'practice' || !round.level || !Game.running) return;
    if (AudioEngine.outputTime(timestamp) - Game.offset < Conductor.beatToTime(round.level.response) - Game.GOOD) return;
    Game.press('main', 'lesson-tap', timestamp);
  },

  animate(round) {
    if (this.active !== round) return;
    Game.update();
    if (this.active !== round) return;
    const beat = Math.max(0, Conductor.songBeat());
    const meter = this.lesson.beats;
    const pad = this.ui['tap-pad'];
    if (round.kind !== 'quiz') this.paint(beat >= meter && beat < round.level.totalBeats ? beat % meter : null);
    if (round.kind === 'practice') {
      const listening = beat >= meter && beat < round.level.response;
      const responding = beat >= round.level.response && beat < round.level.totalBeats;
      const active = AudioEngine.outputTime() - Game.offset >= Conductor.beatToTime(round.level.response) - Game.GOOD;
      pad.dataset.active = String(responding);
      pad.dataset.pulse = String(beat % 1 < 0.15 && !this.reducedMotion.matches);
      pad.setAttribute('aria-disabled', String(!active));
      let label = '预备  ' + Math.min(meter, Math.floor(beat) + 1) + ' / ' + meter;
      let result = '';
      if (listening) label = '听示范';
      if (responding) {
        label = '第 ' + (Math.floor((beat - round.level.response) / meter) + 1) + ' / ' + round.level.repetitions + ' 小节';
        const effect = Game.effect;
        if (effect && Conductor.songTime() - effect.at < 0.36) {
          result = effect.text === 'PERFECT' ? 'perfect' : effect.text === 'GOOD' ? 'good' : 'miss';
          label += ' · ' + effect.text + (effect.detail ? '  ' + effect.detail : '');
        }
      }
      if (beat >= round.level.totalBeats) label = '本轮结束';
      if (this.ui['tap-message'].textContent !== label) this.ui['tap-message'].textContent = label;
      pad.dataset.hit = result;
      const status = listening ? '示范小节，先听完整节奏。' :
        responding ? '轮到你，敲出同样的节奏。' : beat >= round.level.totalBeats ? '正在结算。' : '听预备拍。';
      if (round.status.textContent !== status) round.status.textContent = status;
    } else if (round.kind === 'demo' && beat >= meter && round.status.textContent !== '正在示范。') {
      round.status.textContent = '正在示范。';
    }
    requestAnimationFrame(() => this.animate(round));
  },

  onFinish(round, stats) {
    if (this.active !== round) return;
    this.stop();
    if (round.kind === 'quiz') {
      this.question.heard = true;
      this.updateQuiz();
      round.status.textContent = this.question.feedback || '选出你刚听到的谱面。';
      return;
    }
    if (round.kind === 'demo') {
      round.status.textContent = '示范结束，可以开始跟拍。';
      return;
    }
    const accuracy = Math.max(0, stats.score - 2 * stats.whiffs) / stats.max;
    const record = this.record();
    record.best = Math.max(record.best, accuracy);
    this.save();
    this.showProgress();
    round.status.textContent = accuracy >= this.finishedAt ? '本课跟拍已达标。' : '准确率达到 85% 即可达标。可调慢速度再练。';
    this.ui['result-accuracy'].textContent = '准确率 ' + (accuracy * 100).toFixed(0) + '%';
    const bias = stats.averageTiming === null ? '无有效偏差' : '平均 ' + Math.round(Math.abs(stats.averageTiming) * 1000) +
      ' ms' + (stats.averageTiming < -0.0005 ? ' 偏早' : stats.averageTiming > 0.0005 ? ' 偏晚' : '');
    this.ui['result-timing'].textContent = 'PERFECT ' + stats.judges.perfect + ' · GOOD ' + stats.judges.good +
      ' · MISS ' + stats.judges.miss + ' · 多敲 ' + stats.whiffs + ' · ' + bias;
    this.ui['result-bars'].replaceChildren();
    for (let bar = 0; bar < round.level.repetitions; bar++) {
      const container = document.createElement('div');
      container.className = 'result-bar';
      const eventNotes = Game.chart.filter(note => note.bar === bar);
      const grades = eventNotes.map(note => note.state === 'hit' ? note.result : 'miss');
      container.setAttribute('role', 'img');
      container.setAttribute('aria-label', '第 ' + (bar + 1) + ' 小节，' + grades.join('、').toUpperCase());
      for (const grade of grades) {
        const dot = document.createElement('span');
        dot.className = 'result-dot';
        dot.dataset.grade = grade;
        container.append(dot);
      }
      this.ui['result-bars'].append(container);
    }
    this.ui['practice-result'].hidden = false;
  }
};

window.addEventListener('DOMContentLoaded', () => Learning.init());
