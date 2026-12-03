/* 课堂演出复用街机关卡的场景、角色、粒子和声卡时间轴。 */
'use strict';

const LearningStage = {
  colors: { main: '#ffcc85', alt: '#9cebd2' },
  performers: { dj: 'dog', clappy: 'cat', march: 'bunny', birds: 'bird', spaceball: 'alpaca', glee: 'alpaca' },

  target(level, key) {
    return [320, level.usesAlt ? (key === 'alt' ? 478 : 403) : 444];
  },

  draw(game, ctx, level) {
    const beat = Conductor.songBeat();
    const now = Conductor.songTime();
    const listening = beat >= level.demoStart && beat < level.response;
    const performing = beat >= level.response;
    Stage.paint(ctx, level.scene, beat, game.reducedMotion);

    const shade = ctx.createLinearGradient(0, 0, 0, 540);
    shade.addColorStop(0, '#16132336');
    shade.addColorStop(0.52, '#1b172732');
    shade.addColorStop(1, '#14101ee8');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 960, 540);

    let cueAge = Infinity;
    let leadHolding = false;
    if (listening) {
      for (const cue of level.demonstration) {
        if (cue.beat > beat) continue;
        cueAge = Math.min(cueAge, (beat - cue.beat) * Conductor.secPerBeat());
        if (cue.dur && beat < cue.beat + cue.dur) leadHolding = true;
      }
    } else if (!performing) {
      cueAge = (Math.max(0, beat) % 1) * Conductor.secPerBeat();
    }
    const lead = game.reducedMotion ? 0 : Stage.motion(cueAge, 0.24);
    const { main, alt } = level.reactions;
    const hit = (alt?.at ?? -Infinity) > (main?.at ?? -Infinity) ? alt : main;
    const age = hit ? now - hit.at : Infinity;
    const motion = game.reducedMotion ? 0 : Stage.motion(age, 0.3);
    const mood = age < 0.5 ? (hit.result === 'miss' ? 'sad' : 'happy') : 'idle';
    const holding = Boolean(game.holding);
    const performer = Animals[this.performers[level.scene] ?? 'cat'];

    Stage.shadow(ctx, 282, 321, 89, 16, 0.54);
    Stage.shadow(ctx, 670, 321, 104, 16, 0.54);
    performer.call(Animals, ctx, 282, 225 - lead * 10, 78, {
      color: '#f5ae72', headband: '#bc7058', cap: '#b05b75',
      mood: lead > 0.2 ? 'happy' : 'idle',
      squash: lead * 0.08, armL: -0.46 - lead * 0.75, armR: -0.26 + lead * 0.52,
      legPhase: lead, mouthOpen: leadHolding ? 1 : lead
    });
    performer.call(Animals, ctx, 670, 223 - motion * 12, 76, {
      color: '#c4dfdb', scarf: '#ab6687', mood,
      squash: motion * 0.10, armL: holding ? -0.62 : -0.55 + motion * 0.83,
      armR: holding ? -0.62 : -0.45 + motion * 0.66,
      legPhase: -motion, mouthOpen: holding ? 1 : motion
    });

    if (level.lesson.sustain) {
      this.stand(ctx, 282, 289, leadHolding);
      this.stand(ctx, 670, 289, holding);
    } else if (level.scene !== 'march') {
      this.drum(ctx, 282, 297, this.colors.main, lead);
      const mainMotion = game.reducedMotion ? 0 : Stage.motion(now - (main?.at ?? -Infinity), 0.3);
      const altMotion = game.reducedMotion ? 0 : Stage.motion(now - (alt?.at ?? -Infinity), 0.3);
      this.drum(ctx, level.usesAlt ? 642 : 670, 297, this.colors.main, mainMotion);
      if (level.usesAlt) this.drum(ctx, 728, 308, this.colors.alt, altMotion, 0.72);
    }
    Stage.cueText(ctx, '领奏', 282, 345, 24);
    Stage.cueText(ctx, '你', 670, 345, 24);

    const notes = listening ? level.demonstration : performing ? game.chart : [];
    this.lane(ctx, level, 'main', notes, beat, listening, now);
    if (level.usesAlt) this.lane(ctx, level, 'alt', notes, beat, listening, now);
  },

  drum(ctx, x, y, color, motion, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const body = ctx.createLinearGradient(-62, 0, 62, 30);
    body.addColorStop(0, '#50314d');
    body.addColorStop(0.47, '#a27364');
    body.addColorStop(1, '#342339');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-61, -4);
    ctx.lineTo(-50, 36);
    ctx.quadraticCurveTo(0, 59, 50, 36);
    ctx.lineTo(61, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#261c32';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 61, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = motion * 0.9;
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.ellipse(0, -1, 52, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  stand(ctx, x, y, sounding) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#392947';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(0, 30);
    ctx.moveTo(-22, 37); ctx.lineTo(0, 30); ctx.lineTo(22, 37);
    ctx.stroke();
    ctx.fillStyle = sounding ? '#ffe09a' : '#ecccac';
    ctx.beginPath();
    ctx.moveTo(-40, -24); ctx.lineTo(40, -24); ctx.lineTo(34, 8); ctx.lineTo(-34, 8); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#725469';
    ctx.fillRect(-19, -15, 39, 2);
    ctx.fillRect(-23, -8, 46, 2);
    ctx.restore();
  },

  lane(ctx, level, key, notes, beat, listening, now) {
    const [target, y] = this.target(level, key);
    const color = this.colors[key];
    const width = 222;
    ctx.fillStyle = '#181422ec';
    ctx.beginPath();
    ctx.roundRect(25, y - 29, 910, 58, 13);
    ctx.fill();
    ctx.strokeStyle = '#fff0d12c';
    ctx.stroke();

    const name = level.usesAlt ? level.lesson.keys[key === 'alt' ? 1 : 0] : '演奏';
    Draw.text(ctx, name, 51, y, 25, '#f9e7d7', 'left');
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(target, y, 21, 0, Math.PI * 2);
    ctx.stroke();
    const reaction = level.reactions[key];
    if (reaction && now - reaction.at < 0.20) {
      ctx.fillStyle = reaction.result === 'miss' ? '#e7838260' : color + '64';
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(187, y - 28, 727, 56);
    ctx.clip();
    for (const note of notes) {
      if (note.key !== key || (!listening && note.state === 'miss')) continue;
      const start = target + (note.beat - beat) * width;
      const end = start + (note.dur ?? 0) * width;
      if (start > 922 || end < 223 || (!listening && note.state === 'hit')) continue;
      ctx.fillStyle = color;
      if (note.dur) {
        const left = note.state === 'holding' ? Math.max(target, start) : start;
        if (end > left) {
          ctx.fillStyle = color + '6b';
          ctx.fillRect(left, y - 6, end - left, 12);
        }
        this.marker(ctx, end, y, color, true);
      }
      if (note.state !== 'holding') this.marker(ctx, start, y, color, key === 'alt', note.accent);
    }
    ctx.restore();
  },

  marker(ctx, x, y, color, diamond, accent = false) {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#422e43';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (diamond) {
      ctx.moveTo(x, y - 13);
      ctx.lineTo(x + 13, y);
      ctx.lineTo(x, y + 13);
      ctx.lineTo(x - 13, y);
      ctx.closePath();
    } else {
      ctx.arc(x, y, accent ? 16 : 13, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }
};
