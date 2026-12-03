/* 单线节奏谱，按谱面位置画音符、休止符、延音线及三连音组。 */
'use strict';

const RhythmScore = {
  describe(lesson, notes) {
    return '拍号 ' + lesson.meter + '，' + notes.map(note => note.label).join('、');
  },

  draw(canvas, lesson, notes, beat = null) {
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
    const left = 46, right = width - 17, y = 57;
    const step = (right - left) / lesson.beats;
    const point = at => left + at * step + 6;
    if (beat !== null && beat >= 0 && beat < lesson.beats) {
      const at = point(beat);
      ctx.fillStyle = '#dca78849';
      ctx.fillRect(at - 5, 16, 10, 76);
      ctx.strokeStyle = '#9c5056';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(at, 16); ctx.lineTo(at, 91); ctx.stroke();
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#aa8990';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, y); ctx.lineTo(right, y);
    ctx.moveTo(right - 2, y - 13); ctx.lineTo(right - 2, y + 13);
    ctx.stroke();

    const [upper, lower] = lesson.meter.split('/');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '750 18px system-ui';
    ctx.fillStyle = '#654454';
    ctx.fillText(upper, 23, 42);
    ctx.fillText(lower, 23, 70);

    const ink = '#413049';
    for (const note of notes) {
      const start = note.tick / RhythmCourse.units;
      const end = (note.tick + note.ticks) / RhythmCourse.units;
      const color = beat !== null && beat >= start && beat < end ? '#943d4f' : ink;
      if (note.kind === 'tie') {
        const x = point(start), next = point(start + 0.5);
        this.note(ctx, x, y, 'eighth', color);
        this.note(ctx, next, y, 'eighth', color);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(x + 1, y + 9); ctx.quadraticCurveTo((x + next) / 2, y + 21, next, y + 9); ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = '750 13px system-ui';
        ctx.fillText('>', x, y + 22);
      } else if (note.rest) {
        this.rest(ctx, point(start), y, note.kind, color);
      } else {
        this.note(ctx, point(start), y, note.kind, color);
      }
      if (note.kind === 'triplet' && note.tick % RhythmCourse.units === 0) {
        const a = point(start) - 5, b = point(start + 2 / 3) + 8;
        const mid = (a + b) / 2;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a, 26); ctx.lineTo(a, 18); ctx.lineTo(mid - 7, 18);
        ctx.moveTo(mid + 7, 18); ctx.lineTo(b, 18); ctx.lineTo(b, 26);
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.font = '700 13px system-ui';
        ctx.fillText('3', mid, 17);
      }
    }

    ctx.font = '650 12px system-ui';
    for (let i = 0; i < lesson.beats * lesson.divisions; i++) {
      const part = i % lesson.divisions;
      const number = Math.floor(i / lesson.divisions) + 1;
      let label;
      if (lesson.meter === '6/8') label = String(i + 1);
      else if (part === 0) label = String(number);
      else if (lesson.divisions === 4) label = ['','e','&','a'][part];
      else if (lesson.divisions === 3) label = ['','la','li'][part];
      else label = '&';
      ctx.fillStyle = part === 0 ? '#59364d' : '#7b5965';
      ctx.fillText(label, point(i / lesson.divisions), 92);
    }
  },

  note(ctx, x, y, kind, color) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 4.1, -0.34, 0, Math.PI * 2);
    if (kind === 'half') ctx.stroke();
    else ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 5, y - 1); ctx.lineTo(x + 5, y - 26); ctx.stroke();
    if (['eighth', 'sixteenth', 'triplet'].includes(kind)) {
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
