/* 单线节奏谱。小节分行，八分音符按重音分组，谱面位置与播放位置共用同一份数据。 */
'use strict';

const RhythmScore = {
  describe(lesson, notes, index = 0) {
    const barTicks = lesson.beats * RhythmCourse.units;
    const measures = Array.from({ length: lesson.bars ?? 1 }, (_, bar) => {
      const labels = notes.filter(note => Math.floor(note.tick / barTicks) === bar)
        .map(note => note.accent ? '重音' + note.label : note.label);
      return '第 ' + (bar + 1) + ' 小节，' + labels.join('、');
    });
    return ['拍号 ' + lesson.meter, lesson.patternNames?.[index], ...measures].filter(Boolean).join('。');
  },

  draw(canvas, lesson, notes, { beat = null, bar = null, patternIndex = 0 } = {}) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const rows = bar === null ? lesson.bars ?? 1 : 1;
    const rowHeight = height / rows;
    const marks = RhythmCourse.counts(lesson, patternIndex);
    const barTicks = lesson.beats * RhythmCourse.units;
    for (let row = 0; row < rows; row++) {
      const measure = bar ?? row;
      const start = measure * barTicks;
      const sounds = notes.filter(note => note.tick >= start && note.tick < start + barTicks);
      const playing = beat !== null && beat >= measure * lesson.beats && beat < (measure + 1) * lesson.beats;
      ctx.save();
      ctx.translate(0, row * rowHeight);
      this.measure(ctx, lesson, sounds, marks, width, rowHeight, start, playing ? beat : null);
      ctx.restore();
    }
  },

  measure(ctx, lesson, notes, marks, width, height, start, beat) {
    const left = 51, right = width - 17, y = height - 46;
    const barTicks = lesson.beats * RhythmCourse.units;
    const point = tick => left + tick / barTicks * (right - left - 4);
    const played = beat === null ? null : beat * RhythmCourse.units;
    if (played !== null) {
      const at = point(played - start);
      ctx.fillStyle = '#dca78849';
      ctx.fillRect(at - 5, 9, 10, height - 22);
      ctx.strokeStyle = '#9c5056';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(at, 9); ctx.lineTo(at, height - 13); ctx.stroke();
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#aa8990';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, y); ctx.lineTo(right, y);
    ctx.moveTo(right - 1, y - 14); ctx.lineTo(right - 1, y + 14);
    ctx.stroke();

    const [upper, lower] = lesson.meter.split('/');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '750 18px system-ui';
    ctx.fillStyle = '#654454';
    ctx.fillText(upper, 24, y - 14);
    ctx.fillText(lower, 24, y + 13);

    const ink = '#413049';
    const beamed = this.beams(ctx, notes, marks, point, y, start, ink);
    for (const note of notes) {
      const tick = note.tick - start;
      const x = point(tick);
      const active = played !== null && played >= note.playedTick && played < note.playedTick + note.playedTicks;
      const color = active ? '#943d4f' : ink;
      if (note.kind === 'tie') {
        const next = point(tick + RhythmCourse.units / 2);
        this.note(ctx, x, y, 'eighth', color);
        this.note(ctx, next, y, 'eighth', color);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(x + 1, y + 9); ctx.quadraticCurveTo((x + next) / 2, y + 21, next, y + 9); ctx.stroke();
      } else if (note.rest) {
        this.rest(ctx, x, y, note.kind, color);
      } else {
        this.note(ctx, x, y, note.kind, color, beamed.has(note));
      }
      if (note.accent && !note.rest) {
        ctx.fillStyle = color;
        ctx.font = '750 13px system-ui';
        ctx.fillText('>', x, y + 22);
      }
      if ((note.kind === 'triplet' || note.kind === 'quarter-triplet') && tick % (note.ticks * 3) === 0) {
        this.tuplet(ctx, x - 5, point(tick + note.ticks * 2) + 8, y - 38, ink);
      }
    }

    ctx.font = '650 12px system-ui';
    for (const mark of marks) {
      const x = point(mark.tick);
      ctx.fillStyle = mark.accent ? '#59364d' : '#876671';
      if (lesson.part === 'pulse' && mark.accent) {
        ctx.beginPath(); ctx.arc(x, y + 24, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillText(mark.label, x, height - 12);
    }
  },

  beams(ctx, notes, marks, point, y, start, ink) {
    const beamed = new Set();
    let run = [];
    let group = null;
    const finish = () => {
      if (run.length > 1) {
        const from = point(run[0].tick - start) + 5;
        const to = point(run[run.length - 1].tick - start) + 5;
        ctx.fillStyle = ink;
        ctx.fillRect(from, y - 27, to - from, 3.5);
        run.forEach(note => beamed.add(note));
      }
      run = [];
    };
    for (const note of notes) {
      const mark = marks.find(cell => cell.tick === note.tick - start);
      if (note.kind !== 'eighth' || mark?.group !== group) finish();
      if (note.kind === 'eighth' && mark) run.push(note);
      group = mark?.group;
    }
    finish();
    return beamed;
  },

  tuplet(ctx, left, right, y, ink) {
    const mid = (left + right) / 2;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, y + 7); ctx.lineTo(left, y); ctx.lineTo(mid - 7, y);
    ctx.moveTo(mid + 7, y); ctx.lineTo(right, y); ctx.lineTo(right, y + 7);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '700 13px system-ui';
    ctx.fillText('3', mid, y);
  },

  note(ctx, x, y, kind, color, beamed) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 4.1, -0.34, 0, Math.PI * 2);
    if (kind === 'half') ctx.stroke();
    else ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 5, y - 1); ctx.lineTo(x + 5, y - 26); ctx.stroke();
    if (!beamed && ['eighth', 'sixteenth', 'triplet'].includes(kind)) {
      ctx.beginPath(); ctx.moveTo(x + 5, y - 26); ctx.quadraticCurveTo(x + 15, y - 22, x + 10, y - 15); ctx.stroke();
      if (kind === 'sixteenth') {
        ctx.beginPath(); ctx.moveTo(x + 5, y - 20); ctx.quadraticCurveTo(x + 15, y - 16, x + 10, y - 9); ctx.stroke();
      }
    }
    if (kind === 'dotted') {
      ctx.beginPath(); ctx.arc(x + 12, y - 3, 2, 0, Math.PI * 2); ctx.fill();
    }
  },

  rest(ctx, x, y, kind, color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (kind === 'rest-eighth') {
      ctx.arc(x - 2, y - 6, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 1, y - 4); ctx.quadraticCurveTo(x + 3, y - 3, x + 7, y - 9);
      ctx.lineTo(x + 1, y + 11);
    } else {
      ctx.moveTo(x - 3, y - 13); ctx.lineTo(x + 3, y - 5); ctx.lineTo(x - 2, y + 1);
      ctx.quadraticCurveTo(x + 8, y + 7, x, y + 7); ctx.quadraticCurveTo(x - 6, y + 8, x + 2, y + 13);
    }
    ctx.stroke();
  }
};
