/* 记谱与演出共用每拍 12 个单位的时间轴。摇摆音的记谱位置与演奏位置分开。 */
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
  cd: { ticks: 12, label: '附点四分音符', kind: 'dotted' },
  cq: { ticks: 8, label: '四分音符', kind: 'quarter' },
  qt: { ticks: 8, label: '四分三连音中的一音', kind: 'quarter-triplet' }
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
  },
  {
    id: 'swing', title: '摇摆八分', track: '律动进阶', meter: '4/4', beats: 4, bpm: 88, divisions: 2,
    scene: 'dj', venue: '爵士夜场', swing: 0,
    concept: '爵士乐的摇摆八分常写成等长的八分音符，演奏时读成长短交替。这里用 2:1 近似，把后一个音放在三连音的第三格。实际摇摆比例会随速度和风格变化。',
    focus: '数「一、空、搭」，每拍的第一声落稳，再让后半拍向下一拍靠近。第 2、4 拍的后拍重音保持在正拍上。',
    challenge: '听鼓组的后拍，把摇摆的长短比例保持四小节。',
    patternNames: ['摇摆八分 · 2:1', '直八分 · 1:1'],
    patterns: [['e', 'e', 'e', 'e', 'e', 'e', 'e', 'e'], ['e', 'e', 'e', 'e', 'e', 'e', 'e', 'e']],
    listenTip: '听每拍的第二声。摇摆把它向后移，整拍的落点保持一致。',
    source: ['Open Music Theory · Swing Rhythms', 'https://viva.pressbooks.pub/openmusictheory/chapter/swing-rhythms/']
  },
  {
    id: 'son-clave', title: '古巴 Son Clave', track: '律动进阶', meter: '4/4', beats: 4, bpm: 94, divisions: 2, bars: 2,
    scene: 'clappy', venue: '木击合奏',
    concept: 'Son Clave 是古巴 Son 音乐的两小节节奏骨架。3–2 的第一小节击三声，第二小节击两声。2–3 把这两个小节的次序对调。',
    focus: '3–2 数「1、2 的和、4｜2、3」。一直数底下的四拍，尤其留出第二小节的头一拍。',
    challenge: '用木击给乐队定方向，完整打两轮 3–2。',
    patternNames: ['3–2 方向', '2–3 方向'],
    patterns: [
      ['e', 're', 're', 'e', 'rq', 'e', 're', 'rq', 'q', 'q', 'rq'],
      ['rq', 'q', 'q', 'rq', 'e', 're', 're', 'e', 'rq', 'e', 're']
    ],
    listenTip: '从第一小节开始数：先听到三声是 3–2，先听到两声是 2–3。',
    source: ['University of Puget Sound · The 3–2 Son Clave', 'https://musictheory.pugetsound.edu/mt21c/ThreeTwoClave.html']
  },
  {
    id: 'hemiola', title: '六八拍重组', track: '律动进阶', meter: '6/8', beats: 2, bpm: 72, divisions: 3, bars: 2,
    scene: 'march', venue: '节拍行进', subdivision: true,
    concept: 'Hemiola 可以把六个等长的八分音符，从两组三个临时重组为三组两个。细分速度保持一致，听到的重拍间距发生变化。',
    focus: '第 1 小节在 1、4 落音，第 2 小节改在 1、3、5 落音。两小节都从 1 数到 6。',
    challenge: '跟着不变的六个细分切换步点，两大步接三小步。',
    patternNames: ['3+3 → 2+2+2', '3+3 → 3+3'],
    patterns: [['cd', 'cd', 'cq', 'cq', 'cq'], ['cd', 'cd', 'cd', 'cd']],
    listenTip: '两条谱的第一小节一样，听第二小节是两声还是三声。',
    source: ['Open Music Theory · Metrical Dissonance', 'https://viva.pressbooks.pub/openmusictheory/chapter/metrical-dissonance/']
  },
  {
    id: 'seven', title: '七八拍重音', track: '律动进阶', meter: '7/8', beats: 3.5, bpm: 84, divisions: 2,
    scene: 'birds', venue: '双鼓行进', groups: [[2, 2, 3], [3, 2, 2]], part: 'accents',
    concept: '七个八分音符可组成 2+2+3 或 3+2+2。每个八分音符等长，长组比短组多一个细分。谱上用连梁和重音标出组头。',
    focus: '把八分音符数成「1 2｜1 2｜1 2 3」，先跟谱敲齐七个音。登台后每个 1 用重鼓，其余位置用边鼓。',
    challenge: '短、短、长。用双键把组头和轻拍分开，过小节时继续数。',
    keys: ['重鼓', '边鼓'],
    patternNames: ['2+2+3 · 短短长', '3+2+2 · 长短短'],
    patterns: [['e', 'e', 'e', 'e', 'e', 'e', 'e'], ['e', 'e', 'e', 'e', 'e', 'e', 'e']],
    listenTip: '从第一声数起，最长的一组出现在小节开头还是结尾？',
    source: ['Open Music Theory · Asymmetrical Meter', 'https://viva.pressbooks.pub/openmusictheory/chapter/twentieth-century-rhythmic-techniques/']
  },
  {
    id: 'three-against-two', title: '三对二复节奏', track: '双手与时值', meter: '4/4', beats: 4, bpm: 68, divisions: 3,
    scene: 'spaceball', venue: '双声部合奏', part: 'pulse',
    concept: '三对二把同一段时长同时分成三等份和两等份。把两拍切成六格，高声部在第 1、3、5 格，低声部在第 1、4 格。',
    focus: '先跟着低声部敲高音。合奏时每两拍到头，两键同时敲第一格，其余三声按各自的位置落下。',
    challenge: '同一个周期里演奏两个声部。第一格双键齐击，接下来高、低、高。',
    keys: ['高声部', '低声部'],
    patternNames: ['三等分高声部', '两等分高声部'],
    patterns: [['qt', 'qt', 'qt', 'qt', 'qt', 'qt'], ['q', 'q', 'q', 'q']],
    listenTip: '低声部一直走两等分。高声部如果也跟它齐奏，就听不到交错的落点。',
    source: ['Open Music Theory · Metrical Dissonance', 'https://viva.pressbooks.pub/openmusictheory/chapter/metrical-dissonance/']
  },
  {
    id: 'sustained-syncopation', title: '切分长音与收拍', track: '双手与时值', meter: '4/4', beats: 4, bpm: 78, divisions: 2,
    scene: 'glee', venue: '合唱声部', sustain: true,
    concept: '弱位发音并延续过较强的拍点，听感会形成切分。延音线连起同音高的两段时值，演奏时只起音一次，直到两段时值都走完才收音。',
    focus: '每两拍先短敲一声，再在「和」上按住。保持过下一拍，数到那一拍的「和」再松开。',
    challenge: '接住领唱的切分长音，听到收拍铃时松手。',
    keys: ['唱奏'],
    patternNames: ['弱位起音并延长', '正拍起音'],
    patterns: [['e', 'tie', 're', 'e', 'tie', 're'], ['q', 'e', 're', 'q', 'e', 're']],
    listenTip: '听第二声在第 1 拍的后半出现，还是刚好落在第 2 拍。'
  }
];

const RhythmCourse = {
  units: 12,

  counts(lesson, index = 0) {
    const step = this.units / lesson.divisions;
    const groups = lesson.groups?.[index];
    const syllables = { 2: ['', '&'], 3: ['', 'la', 'li'], 4: ['', 'e', '&', 'a'] }[lesson.divisions];
    let group = 0, position = 0;
    return Array.from({ length: lesson.beats * lesson.divisions }, (_, i) => {
      const part = i % lesson.divisions;
      const tick = i * step;
      if (groups) {
        const cell = { tick, label: String(++position), accent: position === 1, group };
        if (position === groups[group]) { group++; position = 0; }
        return cell;
      }
      const label = lesson.meter === '6/8' ? String(i + 1) :
        part === 0 ? String(Math.floor(i / lesson.divisions) + 1) : syllables[part];
      return { tick, label, accent: part === 0, group: Math.floor(i / lesson.divisions) };
    });
  },

  pattern(lesson, index = 0) {
    const barTicks = lesson.beats * this.units;
    const groups = lesson.groups && this.counts(lesson, index).filter(mark => mark.accent);
    const performed = tick => lesson.swing === index && tick % this.units === this.units / 2 ? tick + 2 : tick;
    let tick = 0;
    return lesson.patterns[index].map(name => {
      const figure = RhythmFigures[name];
      const note = {
        ...figure, tick,
        playedTick: performed(tick),
        playedTicks: performed(tick + figure.ticks) - performed(tick),
        accent: figure.accent || Boolean(groups?.some(mark => mark.tick === tick % barTicks))
      };
      tick += note.ticks;
      return note;
    });
  },

  session(lesson, tempo, { practice = false, challenge = false, guide = true, patternIndex = 0 } = {}) {
    const interactive = practice || challenge;
    const usesAlt = challenge && lesson.keys?.length === 2;
    const barTicks = lesson.beats * this.units;
    const phraseBars = lesson.bars ?? 1;
    const firstResponseBar = 1 + phraseBars;
    const response = firstResponseBar * lesson.beats;
    const repetitions = interactive ? 4 : 0;
    const totalBars = firstResponseBar + repetitions;
    const totalBeats = totalBars * lesson.beats;
    const schedule = new Map();
    const chart = [];
    const demonstration = [];
    const add = (tick, event) => {
      const step = Math.floor(tick / (this.units / 2));
      if (!schedule.has(step)) schedule.set(step, []);
      schedule.get(step).push({ tick, ...event });
    };

    const meter = this.counts(lesson, patternIndex).filter(mark => mark.accent || lesson.groups || lesson.subdivision);
    for (let bar = 0; bar < totalBars; bar++) {
      for (const mark of meter) add(bar * barTicks + mark.tick, { mark });
    }

    const voices = this.pattern(lesson, patternIndex).filter(note => !note.rest).map(note => ({
      ...note,
      key: usesAlt && lesson.part === 'accents' && !note.accent ? 'alt' : 'main',
      dur: lesson.sustain && note.kind === 'tie' ? note.playedTicks / this.units : undefined
    }));
    if (lesson.part === 'pulse') {
      for (let tick = 0; tick < phraseBars * barTicks; tick += this.units) {
        voices.push({ tick, playedTick: tick, playedTicks: this.units, key: 'alt', backing: true });
      }
    }
    for (let bar = 1; bar < totalBars; bar += phraseBars) {
      const listening = bar === 1;
      for (const voice of voices) {
        const tick = bar * barTicks + voice.playedTick;
        const target = {
          beat: tick / this.units, bar: Math.floor(tick / barTicks) - firstResponseBar,
          tick: voice.playedTick % barTicks, key: voice.key, dur: voice.dur, accent: voice.accent
        };
        if (listening) demonstration.push(target);
        else if (!voice.backing || usesAlt) chart.push(target);
        if (listening || guide || (voice.backing && !usesAlt)) {
          add(tick, { voice, listening });
          if (voice.dur) add(tick + voice.playedTicks, { release: true });
        }
      }
    }

    return {
      id: 'rhythm-course',
      lesson,
      scene: lesson.scene ?? 'taptrial',
      bpm: tempo,
      totalBeats,
      demoStart: lesson.beats,
      response,
      repetitions,
      usesAlt,
      demonstration,
      patternIndex,
      reactions: {},
      buildChart() { return chart.map(note => ({ ...note })); },
      init() { Stage.prepare(this.scene); },
      scheduleStep(step) {
        for (const event of schedule.get(step) ?? []) {
          const time = Conductor.beatToTime(event.tick / RhythmCourse.units);
          if (event.mark) RhythmCourse.click(time, event.mark, lesson);
          else if (event.release) AudioEngine.releaseCue(time, 1480);
          else RhythmCourse.playVoice(time, event.voice, event.listening, lesson);
        }
      },
      draw(game, ctx) { LearningStage.draw(game, ctx, this); },
      react(game, note, result) {
        const { key } = note;
        this.reactions[key] = { at: Conductor.songTime(), result };
        if (result === 'miss') return;
        const [x, y] = LearningStage.target(this, key);
        game.burst(x, y, key === 'alt' ? '#a9f6d9' : '#ffd998', result === 'perfect' ? 10 : 5);
      },
      onJudge(game, note, result) {
        this.react(game, note, result);
        if (result !== 'miss') AudioEngine.tick(AudioEngine.now(), note.key === 'alt' ? 980 : 1850);
      },
      onPress(game, note, result) {
        this.react(game, note, result);
        AudioEngine.choirStart();
      },
      onRelease(game, note, result) {
        AudioEngine.choirStop();
        this.react(game, note, result === 'over' ? 'miss' : result);
      },
      onWhiff(game) { this.react(game, { key: 'main' }, 'miss'); }
    };
  },

  click(time, mark, lesson) {
    const downbeat = mark.tick === 0;
    AudioEngine.pluck(time, downbeat ? 560 : mark.accent ? 390 : 320, 0.057,
      downbeat ? 0.24 : mark.accent ? 0.15 : 0.07);
    if (lesson.id === 'swing') {
      AudioEngine.hihat(time, false);
      if (mark.tick % 24 === 12) AudioEngine.snare(time);
      else AudioEngine.instrument(time, downbeat ? 110 : 130.81, 0.23, 'triangle', 0.09);
    } else if (lesson.scene && mark.accent && lesson.part !== 'pulse') {
      AudioEngine.instrument(time, downbeat ? 110 : 146.83, 0.15, 'triangle', 0.09);
    }
  },

  playVoice(time, voice, listening, lesson) {
    const { key, playedTicks, accent, backing } = voice;
    const duration = playedTicks / this.units * Conductor.secPerBeat();
    if (backing || key === 'alt') {
      AudioEngine.tone(time, backing ? 330 : 510, Math.min(0.12, duration), 'triangle', 0.18);
    } else if (lesson.id === 'son-clave' && listening) {
      AudioEngine.blok(time, 930);
    } else if (listening) {
      AudioEngine.tone(time, accent ? 988 : 784, duration * 0.94,
        lesson.sustain ? 'choir' : 'triangle', accent ? 0.30 : 0.20);
    } else {
      AudioEngine.pluck(time, accent ? 1450 : 1180, 0.071, accent ? 0.20 : 0.14);
    }
  }
};
