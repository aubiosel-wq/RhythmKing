/* 课程谱面以每拍 12 个单位记时，十六分、三连音和复拍子都能整除。 */
'use strict';

const RhythmFigures = {
  q: { ticks: 12, label: '四分音符', kind: 'quarter' },
  e: { ticks: 6, label: '八分音符', kind: 'eighth' },
  s: { ticks: 3, label: '十六分音符', kind: 'sixteenth' },
  h: { ticks: 24, label: '二分音符', kind: 'half' },
  d: { ticks: 18, label: '附点四分音符', kind: 'dotted' },
  rq: { ticks: 12, label: '四分休止符', kind: 'rest', rest: true },
  re: { ticks: 6, label: '八分休止符', kind: 'rest-eighth', rest: true },
  tie: { ticks: 12, label: '连起来的两个八分音符', kind: 'tie', accent: true },
  t: { ticks: 4, label: '三连音中的一音', kind: 'triplet' },
  c: { ticks: 4, label: '八分音符', kind: 'eighth' },
  cd: { ticks: 12, label: '附点四分音符', kind: 'dotted' }
};

const RhythmLessons = [
  {
    id: 'pulse', title: '稳住拍点', meter: '4/4', beats: 4, bpm: 76, divisions: 1,
    concept: '每小节有四拍，四分音符占一拍。听第一拍的重音，用均匀的间隔敲出 1、2、3、4。',
    focus: '先找到每拍等长的感觉。遇到休止，手停一拍，心里继续数。',
    patterns: [['q', 'q', 'q', 'q'], ['q', 'q', 'rq', 'q']],
    listenTip: '留意第三拍有没有一个新的音头。'
  },
  {
    id: 'eighths', title: '八分音符与休止', meter: '4/4', beats: 4, bpm: 70, divisions: 2,
    concept: '两个八分音符平分一拍，数成「1 和、2 和」。八分休止符也占半拍，数到它时把敲击留空。',
    focus: '把半拍数稳，再看哪些位置需要敲，哪些位置要留白。',
    patterns: [['q', 'e', 'e', 're', 'e', 'q'], ['q', 'e', 're', 'e', 'e', 'q']],
    listenTip: '一条谱在第 2 拍的后半留空，另一条在第 3 拍的前半留空。'
  },
  {
    id: 'sixteenths', title: '十六分音符', meter: '4/4', beats: 4, bpm: 64, divisions: 4,
    concept: '一拍可以均分成四个十六分音符。用「1 e & a」数四个位置，八分音符正好占其中两个。',
    focus: '第二拍四连击后保持相同的细分速度，第三拍才有长短变化。',
    patterns: [['q', 's', 's', 's', 's', 'e', 's', 's', 'q'], ['q', 's', 's', 's', 's', 's', 's', 'e', 'q']],
    listenTip: '专心听第 3 拍，长音是在这一拍的前半还是后半。'
  },
  {
    id: 'dotted', title: '附点时值', meter: '4/4', beats: 4, bpm: 70, divisions: 2,
    concept: '附点把时值增加原来的二分之一。附点四分音符占一拍半，后面加一个八分音符，合起来是两拍。',
    focus: '第一声保持一拍半，下一次敲击落在第 2 拍的后半。',
    patterns: [['d', 'e', 'h'], ['q', 'q', 'h']],
    listenTip: '听第二个音是落在第 2 拍，还是落在第 2 拍的「和」。'
  },
  {
    id: 'syncopation', title: '切分与延音线', meter: '4/4', beats: 4, bpm: 68, divisions: 2,
    concept: '切分把重音移到较弱的位置。谱上的延音线把同一音的时值连起来，只在第一个音头敲击。',
    focus: '在第 1 拍的后半敲出重音，让它跨过第 2 拍的拍点。',
    patterns: [['e', 'tie', 'e', 'q', 'q'], ['q', 'e', 'e', 'q', 'q']],
    listenTip: '注意开头的重音位于整拍，还是提前落在「和」的位置。'
  },
  {
    id: 'triplets', title: '三连音', meter: '4/4', beats: 4, bpm: 64, divisions: 3,
    concept: '八分三连音把一个四分拍均分成三份。带数字 3 的三音组要在同一拍里敲得均匀。',
    focus: '用「1、la、li」数一拍。第 1、3 拍都有三下，第 2、4 拍只有一下。',
    patterns: [['t', 't', 't', 'q', 't', 't', 't', 'q'], ['e', 'e', 'q', 't', 't', 't', 'q']],
    listenTip: '两条谱的第 3 拍都一样，区别在第 1 拍有两声还是三声。'
  },
  {
    id: 'triple', title: '三拍子', meter: '3/4', beats: 3, bpm: 76, divisions: 2,
    concept: '每小节三拍，四分音符占一拍。第 1 拍是重拍，接着数两个轻拍，然后回到第 1 拍。',
    focus: '每小节数「1 和、2 和、3 和」，下一小节的「1」重新落稳。',
    patterns: [['q', 'e', 'e', 'q'], ['q', 'q', 'e', 'e']],
    listenTip: '留意小节中有两下的那一拍发生在中间还是结尾。'
  },
  {
    id: 'compound', title: '六八拍', meter: '6/8', beats: 2, bpm: 58, divisions: 3,
    concept: '每小节有六个八分音符，通常分成两个大拍，每个大拍有三个八分音符。这一课的速度以附点四分音符为单位。',
    focus: '用「1 2 3｜4 5 6」数细分，跟着第 1、4 个八分音符所在的大拍。',
    patterns: [['c', 'c', 'c', 'cd'], ['cd', 'c', 'c', 'c']],
    listenTip: '同样是两大拍，三个短音在第一大拍还是第二大拍。'
  }
];

const RhythmCourse = {
  units: 12,

  pattern(lesson, index = 0) {
    let tick = 0;
    return lesson.patterns[index].map(name => {
      const figure = RhythmFigures[name];
      const note = { ...figure, tick };
      tick += note.ticks;
      return note;
    });
  },

  session(lesson, tempo, { practice = false, guide = true, patternIndex = 0 } = {}) {
    const notes = this.pattern(lesson, patternIndex);
    const barTicks = lesson.beats * this.units;
    const response = lesson.beats * 2;
    const repetitions = practice ? 4 : 0;
    const totalBeats = (2 + repetitions) * lesson.beats;
    const schedule = new Map();
    const chart = [];
    const add = (tick, event) => {
      const step = Math.floor(tick / (this.units / 2));
      if (!schedule.has(step)) schedule.set(step, []);
      schedule.get(step).push({ tick, ...event });
    };

    for (let beat = 0; beat < totalBeats; beat++) {
      add(beat * this.units, { meterAccent: beat % lesson.beats === 0 });
    }
    for (let bar = 1; bar < 2 + repetitions; bar++) {
      for (const note of notes) {
        if (note.rest) continue;
        const tick = bar * barTicks + note.tick;
        if (bar === 1 || guide) add(tick, { note, demonstration: bar === 1 });
        if (bar > 1) chart.push({ beat: tick / this.units, bar: bar - 2, tick: note.tick });
      }
    }

    return {
      id: 'rhythm-course',
      bpm: tempo,
      totalBeats,
      response,
      repetitions,
      buildChart() { return chart.map(note => ({ ...note })); },
      init() {},
      scheduleStep(step) {
        for (const event of schedule.get(step) ?? []) {
          const time = Conductor.beatToTime(event.tick / RhythmCourse.units);
          if (!event.note) {
            AudioEngine.pluck(time, event.meterAccent ? 560 : 390, 0.057, event.meterAccent ? 0.27 : 0.18);
            continue;
          }
          const { note, demonstration } = event;
          if (demonstration) {
            const length = note.ticks / RhythmCourse.units * Conductor.secPerBeat();
            AudioEngine.tone(time, 784, length * 0.94, 'triangle', note.accent ? 0.31 : 0.21);
          } else {
            AudioEngine.pluck(time, note.accent ? 1450 : 1180, 0.071, 0.12);
          }
        }
      },
      onJudge(_game, _note, result) {
        if (result !== 'miss') AudioEngine.tick(AudioEngine.now(), 1850);
      },
      onWhiff() {}
    };
  }
};
