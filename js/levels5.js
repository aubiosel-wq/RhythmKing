/* levels5.js — 第五批关卡：音频先行的高级玩法
 *   第 15 关 · 魔法使（Mahou Tsukai）：听咒语 pi-ko-pon，咒停瞬间开花
 *   第 16 关 · 企鹅跳台（Showtime）：听铃声高低，数 1/2 拍后起跳
 *   第 17 关 · 老鼠冲刺（Rat Race）：「预备」按住蓄力，哨声松开冲刺（长按）
 *   第 18 关 · DJ 学校（DJ School）：按住搓碟停音乐，「YO!」松开放回（长按）
 * 关卡接口与 levels.js 相同；长按音符额外实现 onPress / onRelease。
 * 三模式：easy=原谱（静态值）；normal=setup 提供 bpm×1.1 与更长谱面 + 新花样；
 * hard=bpm 更高 + mulberry32(Date.now()) 种子随机谱面（每次不同）。
 * 结构性数据统一在 buildChart(mode) 生成后存入 this._cur，scheduleStep/draw 读 _cur。
 */
'use strict';

/* ================================================================
 * 第 15 关 · 魔法使
 * 咒语 3 个音节 pi-ko-pon，咒停瞬间花开——按键！
 * 慢咒：音节间隔 1 拍（花在 c+3）；快咒：间隔半拍（花在 c+1.5）。
 * 间隔本身即预告：保持音节的速度「脑内续一拍」就是开花时机。
 * 三模式：normal 加入特慢咒 trance（间隔 2 拍，花在 c+6）；hard 种子随机咒序。
 * ============================================================== */
const LevelMahou = {
  id: 'mahou',
  name: '第 15 关 · 魔法使',
  desc: '听咒语「pi-ko-pon!」，咒停瞬间花开——按！慢咒 3 拍，快咒 1.5 拍。',
  hint: '空格 / 点击 = 开花 · Esc = 退出',
  bpm: 100,
  totalBeats: 46,

  // [咒语起始拍, 类型]（easy：与初版完全一致）
  commands: [
    [4, 'slow'], [8, 'slow'], [12, 'fast'], [15, 'slow'], [18, 'fast'], [21, 'fast'],
    [24, 'slow'], [28, 'fast'], [31, 'slow'], [34, 'fast'], [37, 'fast'], [40, 'fast']
  ],
  // normal：16 咒，加入特慢咒 trance（音节间隔 2 拍，花在 c+6）
  normalCommands: [
    [4, 'slow'], [8, 'fast'], [11, 'slow'], [15, 'trance'], [22, 'fast'], [25, 'slow'],
    [29, 'fast'], [32, 'trance'], [39, 'slow'], [43, 'fast'], [46, 'slow'], [50, 'fast'],
    [53, 'trance'], [60, 'slow'], [64, 'fast'], [67, 'fast']
  ],
  SYL: ['pi', 'ko', 'pon'],
  SYL_FREQ: [659, 740, 831],
  FLOWER_COLORS: ['#ff8fb3', '#ffd94d', '#b39dff', '#7de3a8', '#ff9a3d', '#8be9fd'],

  // 类型 → [音节间隔拍数, 咒停→开花拍数]
  KINDS: { slow: [1, 3], fast: [0.5, 1.5], trance: [2, 6] },
  ivlOf(kind) { return this.KINDS[kind][0]; },
  bloomBeat(c, kind) { return c + this.KINDS[kind][1]; },

  // 三模式：easy 用静态值；normal 110bpm/73 拍；hard 112bpm（长度按生成谱面再收紧）
  setup(mode) {
    if (mode === 'normal') return { bpm: 110, totalBeats: 73 };
    if (mode === 'hard') return { bpm: 112, totalBeats: 180 };
    return null;
  },

  buildChart(mode) {
    let commands;
    if (mode === 'normal') {
      commands = this.normalCommands;
    } else if (mode === 'hard') {
      // 种子随机：18 咒；slow/fast/trance 随机序列 + 随机间隙（1~2 拍）+ 随机休止
      const rnd = mulberry32(Date.now() % 100000);
      const bag = ['fast', 'slow', 'fast', 'slow', 'trance']; // 40% / 40% / 20%
      commands = [];
      let c = 4;
      for (let i = 0; i < 18; i++) {
        const kind = bag[Math.floor(rnd() * bag.length)];
        commands.push([c, kind]);
        const gap = 1 + Math.floor(rnd() * 3) * 0.5;                 // 间隙 1 / 1.5 / 2
        const rest = rnd() < 0.22 ? 1 + Math.floor(rnd() * 2) * 0.5 : 0; // 随机休止 1 / 1.5
        c += this.KINDS[kind][1] + gap + rest;
      }
      // 谱面长度每次不同：按生成结果收紧结束拍（Game.start 在调度启动前调用本函数）
      const [lc, lk] = commands[commands.length - 1];
      Game.totalBeats = this.bloomBeat(lc, lk) + 2;
    } else {
      commands = this.commands; // easy：现状
    }
    this._cur = { commands };
    return commands.map(([c, kind], i) => ({
      beat: this.bloomBeat(c, kind), cmd: c, kind, idx: i
    }));
  },

  init(game) {
    game.mahou = { bloomT: -9, sadT: -9 };
  },

  scheduleStep(step, t, game) {
    const beat = step / 2;
    const spb = Conductor.secPerBeat();
    if (step % 2 === 0) {
      // 神秘夜晚伴奏：分解和弦（Am → F → C → G，每小节一换）
      const chords = [
        [220, 261.63, 329.63],
        [174.61, 220, 261.63],
        [196, 261.63, 329.63],
        [196, 246.94, 293.66]
      ];
      const b = ((beat % 4) + 4) % 4;
      const ch = chords[Math.floor(beat / 4) % 4];
      AudioEngine.instrument(t, ch[[0, 1, 2, 1][b]], spb * 0.5, 'triangle', 0.07);
      if (b === 0) AudioEngine.instrument(t, ch[0] / 2, spb * 3.2, 'sine', 0.07); // 低音垫底
      // 预备拍（前 4 拍滴答）
      if (beat < 4) AudioEngine.blok(t, beat === 3 ? 1320 : 880);
    }
    // 咒语音节：pi-ko-pon（间隔 = 速度：慢 1 拍 / 快半拍 / trance 2 拍）
    for (const [c, kind] of this._cur.commands) this.scheduleCues(beat, t, c, kind);
  },

  scheduleCues(beat, t, start, kind) {
    const interval = this.ivlOf(kind);
    if (beat === start) AudioEngine.blok(t, this.SYL_FREQ[0]);
    if (beat === start + interval) AudioEngine.blok(t, this.SYL_FREQ[1]);
    if (beat === start + 2 * interval) {
      const duration = (this.bloomBeat(start, kind) - beat) * Conductor.secPerBeat();
      AudioEngine.blok(t, this.SYL_FREQ[2]);
      AudioEngine.tone(t, this.SYL_FREQ[2], duration, 'choir', 0.13);
    }
  },

  onJudge(game, note, res) {
    const st = Conductor.songTime();
    if (res === 'miss') {
      game.mahou.sadT = st;
    } else {
      game.mahou.bloomT = st;
      note.bloomT = st;
      AudioEngine.sparkle(AudioEngine.now()); // 花开！
      const [fx, fy] = this.flowerPos(note.idx, game.chart.length);
      game.burst(fx, fy - 36, this.FLOWER_COLORS[note.idx % 6], 18);
    }
  },

  onWhiff(game) {
    game.mahou.sadT = Conductor.songTime();
  },

  // 花坛位置：两排均分（easy 12 朵 = 上 6 + 下 6；normal/hard 更多时收窄间距）
  flowerPos(i, total) {
    const perRow = Math.ceil((total || 12) / 2);
    const dx = perRow > 6 ? 520 / (perRow - 1) : 104;
    return [400 + (i % perRow) * dx, i < perRow ? 448 : 500];
  },

  // 四角小星星（魔杖尖 / 装饰用）
  star(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : r * 0.4;
      const a = -Math.PI / 2 + i * Math.PI / 4;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  },

  // 画一朵花：open 0=花苞 1=盛开；wilt=凋谢
  drawFlower(ctx, x, y, open, color, wilt, sway) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    const stemH = 34;
    // 花茎（凋谢时弯曲垂头）
    ctx.strokeStyle = wilt ? '#5a5a66' : '#4e9e4e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    if (wilt) ctx.quadraticCurveTo(6, -stemH * 0.6, 10, -stemH + 8);
    else ctx.lineTo(0, -stemH);
    ctx.stroke();
    if (!wilt) {
      ctx.fillStyle = '#4e9e4e';
      ctx.beginPath(); ctx.ellipse(-7, -12, 7, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    // 花头
    ctx.translate(wilt ? 10 : 0, wilt ? -stemH + 8 : -stemH);
    if (wilt) ctx.rotate(1.1);
    if (open <= 0.12) {
      // 花苞：萼片抱住的闭合骨朵
      const r = 6 + open * 10;
      ctx.fillStyle = wilt ? '#7a7a88' : color;
      ctx.beginPath(); ctx.ellipse(0, -3, r * 0.62, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = wilt ? '#5a5a66' : '#3e8e3e';
      ctx.beginPath();
      ctx.moveTo(-5, 2); ctx.lineTo(0, 6); ctx.lineTo(5, 2); ctx.lineTo(0, -1);
      ctx.closePath(); ctx.fill();
    } else {
      // 盛开：5 瓣 + 花心
      const r = 6 + open * 12;
      ctx.fillStyle = wilt ? '#8a8a99' : color;
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate(i * Math.PI * 2 / 5);
        ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.34, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = wilt ? '#6a6a78' : '#fff3c4';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  draw(game, ctx) {
    const st = Conductor.songTime();
    const beat = Conductor.songBeat();
    const k = game.mahou;

    Stage.paint(ctx, this.id, beat, game.reducedMotion);

    // 当前进行中的咒语（含即将开花的瞬间）
    let active = null;
    for (const [c, kind] of this._cur.commands) {
      const bb = this.bloomBeat(c, kind);
      if (beat >= c - 0.02 && beat < bb + 0.25) { active = { c, kind, bb }; break; }
    }
    // 音节发声时刻 → 杖尖闪光
    let wandGlow = 0;
    for (const [c, kind] of this._cur.commands) {
      const ivl = this.ivlOf(kind);
      for (let i = 0; i < 3; i++) {
        const sb = c + i * ivl;
        if (beat >= sb && beat - sb < 0.2) wandGlow = Math.max(wandGlow, 1 - (beat - sb) / 0.2);
      }
    }

    // 花园（先上排后下排，idx 顺序即绘制顺序）
    for (const n of game.chart) {
      const [fx, fy] = this.flowerPos(n.idx, game.chart.length);
      const color = this.FLOWER_COLORS[n.idx % 6];
      let open = 0.06, wilt = false, sway = Math.sin(st * 1.6 + n.idx) * 0.04;
      if (n.state === 'miss') {
        wilt = true;
      } else if (n.bloomT != null) {
        const p = Math.min(1, (st - n.bloomT) / 0.35);
        open = 0.06 + 0.94 * (1 - Math.pow(1 - p, 3)); // 绽放动画
      } else if (n.state === 'pending' && beat >= n.cmd) {
        // 咒语进行中：花苞颤动 + 微光（就要开了！）
        sway = Math.sin(st * 26) * 0.05;
        ctx.fillStyle = 'rgba(255,240,180,' + (0.22 + 0.16 * Math.sin(st * 8)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(fx, fy - 34, 16, 0, Math.PI * 2); ctx.fill();
      }
      this.drawFlower(ctx, fx, fy, open, color, wilt, sway);
    }

    // 兔子巫师（持杖）
    const bx = 170, bob = Math.sin(beat * Math.PI) * 3, by = 380 + bob;
    let mood = 'idle';
    if (st - k.sadT < 0.7) mood = 'sad';
    else if (st - k.bloomT < 0.6) mood = 'happy';
    Animals.bunny(ctx, bx, by, 34, {
      color: '#c5b3f0',
      mood,
      earFlop: active ? 0.3 : 0,
      armL: 0.5,
      armR: -0.9
    });
    // 巫师帽（歪戴）
    ctx.save();
    ctx.translate(bx + 4, by - 64);
    ctx.rotate(-0.12);
    ctx.fillStyle = '#5b3fa8';
    ctx.beginPath();
    ctx.moveTo(-22, -2); ctx.lineTo(10, -58); ctx.lineTo(26, -2);
    ctx.closePath(); ctx.fill();
    this.star(ctx, 2, -22, 5, '#ffd94d');
    this.star(ctx, 10, -38, 4, '#ffd94d');
    ctx.fillStyle = '#4a3590';
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 魔杖（开花瞬间高举）
    const tipUp = st - k.bloomT < 0.4;
    const wx = bx + 34, wy = by - 8;
    const tx = bx + 64, ty = tipUp ? by - 76 : by - 44;
    ctx.strokeStyle = '#8a5a3b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(tx, ty); ctx.stroke();
    if (wandGlow > 0) {
      ctx.fillStyle = 'rgba(255,217,77,' + (wandGlow * 0.35).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(tx, ty, 14 + wandGlow * 10, 0, Math.PI * 2); ctx.fill();
    }
    this.star(ctx, tx, ty, 9 * (1 + wandGlow * 0.5), '#ffd94d');

    // 咒语气泡：pi ko pon 逐个亮起
    if (active) {
      const ivl = this.ivlOf(active.kind);
      const due = beat >= active.bb - 0.12; // 开花在即：气泡描边变金
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = due ? '#ffd94d' : 'rgba(38,35,46,0.85)';
      ctx.lineWidth = due ? 5 : 3;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(208, 78, 250, 78, 14);
      else ctx.rect(208, 78, 250, 78, 14);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(240, 152); ctx.lineTo(216, 182); ctx.lineTo(268, 154);
      ctx.closePath(); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const lit = beat >= active.c + i * ivl - 0.02;
        Draw.text(ctx, this.SYL[i], 333 + (i - 1) * 72, 118, lit ? 32 : 28,
          lit ? '#e8a13d' : 'rgba(38,35,46,0.3)');
      }
      if (beat >= active.c + 2 * ivl) Draw.text(ctx, '→ 🌸', 410, 118, 24, '#e85d8a');
    }

    // 教学提示（开头）
    if (beat >= 0 && beat < 4) {
      const action = game.touch ? '点按' : '按空格';
      Stage.cueText(ctx, '听咒语「pi-ko-pon」，咒停时' + action + '开花', 480, 40, 26, 'rgba(255,255,255,0.95)');
    }
  }
};

/* ================================================================
 * 第 16 关 · 企鹅跳台
 * 听铃声起跳：高音铃 = 1 拍后跳，中音铃 = 1.5 拍后跳，低音铃 = 2 拍后跳。
 * 铃声在音符前 wait 拍响起，铃声音高本身就是「数几拍」的提示。
 * 三模式：normal 加入 1.5 拍等待（中音铃 1568Hz）；hard 等待拍数种子随机。
 * ============================================================== */
const LevelShowtime = {
  id: 'showtime',
  name: '第 16 关 · 企鹅跳台',
  desc: '听铃声起跳：高音铃后等 1 拍，低音铃后等 2 拍。进阶谱面的中音铃等 1.5 拍。',
  hint: '空格 / 点击 = 起跳 · Esc = 退出',
  bpm: 108,
  totalBeats: 40,

  PLANK_X: 366, PLANK_Y: 384, // 跳板端站位
  POD_X: 650, POD_Y: 312,     // 领奖台顶站位

  // [起跳拍, 等待拍数]（easy：与初版完全一致）
  specs: [
    [4, 1], [6, 1], [8, 2], [11, 1], [13, 2], [16, 1], [18, 1],
    [20, 2], [23, 1], [25, 1], [27, 2], [30, 1], [32, 2], [35, 1]
  ],
  // normal：18 跳，加入 1.5 拍等待（中音铃）
  normalSpecs: [
    [4, 1], [6.5, 1.5], [9.5, 1], [12, 2], [15.5, 1], [18, 1.5], [21, 1], [23.5, 2],
    [27, 1], [29.5, 1.5], [32.5, 2], [36, 1], [38.5, 1], [41, 1.5], [44, 2], [47.5, 1],
    [50, 1.5], [53, 1]
  ],

  // 等待拍数 → 铃声音高（1.5 拍取中间值 1568）
  freqOf(wait) { return wait === 1 ? 2093 : (wait === 1.5 ? 1568 : 1046); },

  // 三模式：easy 用静态值；normal 108×1.1/62 拍；hard 120bpm（长度按生成谱面再收紧）
  setup(mode) {
    if (mode === 'normal') return { bpm: 108 * 1.1, totalBeats: 62 };
    if (mode === 'hard') return { bpm: 120, totalBeats: 90 };
    return null;
  },

  buildChart(mode) {
    let specs;
    if (mode === 'normal') {
      specs = this.normalSpecs;
    } else if (mode === 'hard') {
      // 种子随机：18 跳；每 3 跳一组（1 / 1.5 / 2 各一）组内随机顺序，间隙 2.5~3.5 拍
      const rnd = mulberry32(Date.now() % 100000);
      specs = [];
      let b = 4 + Math.floor(rnd() * 2) * 0.5;
      for (let g = 0; g < 6; g++) {
        const waits = [1, 1.5, 2];
        for (let i = waits.length - 1; i > 0; i--) { // Fisher–Yates 洗牌
          const j = Math.floor(rnd() * (i + 1));
          const tmp = waits[i]; waits[i] = waits[j]; waits[j] = tmp;
        }
        for (const w of waits) {
          specs.push([b, w]);
          b += w + 1.5 + Math.floor(rnd() * 3) * 0.5;
        }
      }
      // 谱面长度每次不同：按生成结果收紧结束拍（Game.start 在调度启动前调用本函数）
      Game.totalBeats = specs[specs.length - 1][0] + 4;
    } else {
      specs = this.specs; // easy：现状
    }
    this._cur = { specs };
    return specs.map(([b, w]) => ({ beat: b, wait: w }));
  },

  init(game) {
    game.showtime = { jumpT: -9, sadT: -9 };
  },

  scheduleStep(step, t, game) {
    const beat = step / 2;
    const spb = Conductor.secPerBeat();
    if (step % 2 === 0) {
      const b = ((beat % 4) + 4) % 4;
      // 马戏伴奏：oom-pah + 轻快旋律
      if (b === 0 || b === 2) AudioEngine.kick(t);
      if (b === 1 || b === 3) AudioEngine.snare(t);
      AudioEngine.instrument(t, [130.81, 98, 110, 98][b], spb * 0.4, 'triangle', 0.2);
      AudioEngine.instrument(t, [659.25, 783.99, 659.25, 587.33][b], spb * 0.25, 'triangle', 0.05);
      if (beat < 4) AudioEngine.blok(t, beat === 3 ? 1320 : 880);
    } else {
      AudioEngine.hihat(t, false);
      AudioEngine.instrument(t, [261.63, 329.63, 349.23, 329.63][Math.floor(beat) % 4], 0.1, 'square', 0.05);
    }
    // 铃声预告：高音 = 1 拍 / 中音 = 1.5 拍 / 低音 = 2 拍后跳（与生成谱面严格对齐）
    for (const n of game.chart) {
      if (n.beat - n.wait === beat) AudioEngine.bell(t, this.freqOf(n.wait));
    }
  },

  onJudge(game, note, res) {
    const st = Conductor.songTime();
    if (res === 'miss') {
      game.showtime.sadT = st;
      note.missT = st;
    } else {
      game.showtime.jumpT = st;
      note.hitT = st;
      note.result = res; // 供庆祝/失落区分
      AudioEngine.sfxCue(AudioEngine.now()); // 起跳上升滑音
      game.burst(this.PLANK_X, this.PLANK_Y, '#ffffff', 8);
    }
  },

  onWhiff(game) {
    game.showtime.sadT = Conductor.songTime();
  },

  // 金色铃铛（ring 时摇摆 + 声波）
  drawBell(ctx, x, y, s, ring, st) {
    ctx.save();
    ctx.translate(x, y);
    if (ring) ctx.rotate(Math.sin(st * 30) * 0.22);
    ctx.fillStyle = '#a8720e';
    ctx.fillRect(-2 * s, -22 * s, 4 * s, 8 * s);
    ctx.fillStyle = ring ? '#ffe680' : '#e8b93b';
    ctx.beginPath();
    ctx.moveTo(-14 * s, 10 * s);
    ctx.quadraticCurveTo(-16 * s, -12 * s, 0, -16 * s);
    ctx.quadraticCurveTo(16 * s, -12 * s, 14 * s, 10 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-17 * s, 8 * s, 34 * s, 5 * s);
    ctx.fillStyle = '#a8720e';
    ctx.beginPath(); ctx.arc(0, 15 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
    if (ring) {
      ctx.strokeStyle = 'rgba(255,230,128,0.8)';
      ctx.lineWidth = 2.5;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.arc(side * 20 * s, 0, 8 * s, side > 0 ? -0.9 : Math.PI - 0.9, side > 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(side * 20 * s, 0, 13 * s, side > 0 ? -0.7 : Math.PI - 0.7, side > 0 ? 0.7 : Math.PI + 0.7); ctx.stroke();
      }
    }
    ctx.restore();
  },

  draw(game, ctx) {
    const st = Conductor.songTime();
    const beat = Conductor.songBeat();
    Stage.paint(ctx, this.id, beat, game.reducedMotion);

    // 领奖台（2 / 1 / 3）
    ctx.fillStyle = '#c9ccd6'; ctx.fillRect(520, 385, 80, 85);
    ctx.fillStyle = '#e8b93b'; ctx.fillRect(600, 345, 100, 125);
    ctx.fillStyle = '#cd8f5a'; ctx.fillRect(700, 405, 80, 65);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(520, 385, 80, 4);
    ctx.fillRect(600, 345, 100, 4);
    ctx.fillRect(700, 405, 80, 4);
    Draw.text(ctx, '2', 560, 430, 26, '#7a7a88');
    Draw.text(ctx, '1', 650, 415, 34, '#8a6d1f');
    Draw.text(ctx, '3', 740, 445, 22, '#8a5a3b');

    // 当前蓄力中的音符（铃已响、跳未到）→ 跳板压弯
    let armed = null;
    for (const n of game.chart) {
      if (n.state === 'pending' && beat >= n.beat - n.wait && beat <= n.beat) { armed = n; break; }
    }
    const sag = armed ? 13 : 0;
    // 支点 + 跳板
    ctx.fillStyle = '#8d8d99';
    ctx.beginPath();
    ctx.moveTo(300, 404); ctx.lineTo(284, 432); ctx.lineTo(316, 432);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c98d5e';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(226, 406);
    ctx.quadraticCurveTo(312, 406 + sag, 394, 406 + sag * 0.9);
    ctx.stroke();

    // 企鹅状态机：每只企鹅对应一个音符（全部只读时钟推导）
    // ① 已了结的企鹅：perfect 高举双翅欢跳庆祝 / good 原地开心 / miss 跌落沮丧，随后离场消失
    for (const n of game.chart) {
      if (n.state === 'hit' && n.hitT != null) {
        const f = st - n.hitT;
        if (f > 2.2) continue;
        let px, py, prot = 0, wingUp = false, alpha = 1;
        if (f < 0.5) { // 飞行
          const p = f / 0.5;
          px = this.PLANK_X + (this.POD_X - this.PLANK_X) * p;
          py = this.PLANK_Y + (this.POD_Y - this.PLANK_Y) * p - Math.sin(p * Math.PI) * 120;
          prot = -0.25 + p * 0.5;
        } else if (f < 1.7) { // 台上庆祝
          const c = f - 0.5;
          px = this.POD_X; py = this.POD_Y;
          wingUp = n.result === 'perfect';
          if (n.result === 'perfect') py -= Math.abs(Math.sin(c * 9)) * 16;
        } else { // 谢幕离场
          const q = (f - 1.7) / 0.5;
          px = this.POD_X + q * 130; py = this.POD_Y;
          alpha = 1 - q;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(px, py);
        ctx.rotate(prot);
        Animals.penguin(ctx, 0, 0, 28, { mood: 'happy', wingUp });
        ctx.restore();
      } else if (n.state === 'miss' && n.missT != null) {
        const f = st - n.missT;
        if (f > 0.9) continue;
        ctx.save();
        ctx.globalAlpha = 1 - f / 0.9;
        ctx.translate(this.PLANK_X - f * 30, this.PLANK_Y + f * f * 300);
        ctx.rotate(f * 2);
        Animals.penguin(ctx, 0, 0, 28, { mood: 'sad' });
        ctx.restore();
      }
    }

    // ② 跳板上的企鹅（铃已响、蓄力等跳）
    if (armed) {
      ctx.save();
      ctx.translate(this.PLANK_X, this.PLANK_Y + sag * 0.8);
      ctx.scale(1.11, 0.78); // 压板蓄力
      Animals.penguin(ctx, 0, 0, 28, { mood: 'idle' });
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath(); ctx.ellipse(this.PLANK_X, this.PLANK_Y + 26, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    }

    // ③ 排队的企鹅（最多露 4 只，摇摇摆摆等着上板）
    const queue = game.chart.filter(n => n.state === 'pending' && beat < n.beat - n.wait);
    for (let i = 0; i < Math.min(4, queue.length); i++) {
      const wob = Math.sin(beat * Math.PI * 2 + i) * 0.08;
      Animals.penguin(ctx, 130 + i * 52, this.PLANK_Y + 4, 24, {
        rotate: wob,
        legPhase: Math.floor(beat * 2 + i) % 2 === 0 ? 1 : -1
      });
    }

    // 登台闪光灯（有企鹅在台上庆祝时）
    const celebrating = game.chart.some(n => n.state === 'hit' && n.hitT != null && st - n.hitT >= 0.5 && st - n.hitT < 1.7);
    if (celebrating) {
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        const fx2 = this.POD_X + Math.cos(a) * 74, fy2 = this.POD_Y - 20 + Math.sin(a) * 52;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * Math.abs(Math.sin(st * 10 + i * 1.6))).toFixed(3) + ')';
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const rr = j % 2 === 0 ? 9 : 3.5;
          const aa = -Math.PI / 2 + j * Math.PI / 4;
          const jx = fx2 + Math.cos(aa) * rr, jy = fy2 + Math.sin(aa) * rr;
          if (j === 0) ctx.moveTo(jx, jy); else ctx.lineTo(jx, jy);
        }
        ctx.closePath(); ctx.fill();
      }
    }

    // 等待拍数提示点（逐个亮起，亮满即跳）
    if (armed) {
      for (let j = 0; j < armed.wait; j++) {
        const lit = beat >= armed.beat - armed.wait + j;
        ctx.fillStyle = lit ? '#ffd94d' : 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(this.PLANK_X + (j - (armed.wait - 1) / 2) * 22, 330, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 大小铃铛（铃响时摇摆发声）；谱面含 1.5 拍等待时加挂中音铃
    const hasMid = this._cur.specs.some(([, w]) => w === 1.5);
    let ringHi = false, ringMid = false, ringLo = false;
    for (const n of game.chart) {
      const bb = n.beat - n.wait;
      if (beat >= bb && beat - bb < 0.35) {
        if (n.wait === 1) ringHi = true;
        else if (n.wait === 1.5) ringMid = true;
        else ringLo = true;
      }
    }
    this.drawBell(ctx, 130, 96, 0.85, ringHi, st);
    this.drawBell(ctx, 224, 108, 1.2, ringLo, st);
    Draw.text(ctx, '高音=1拍', 130, 140, 15, 'rgba(255,255,255,0.85)');
    Draw.text(ctx, '低音=2拍', 224, 152, 15, 'rgba(255,255,255,0.85)');
    if (hasMid) {
      this.drawBell(ctx, 177, 92, 1.0, ringMid, st);
      Draw.text(ctx, '中音=1.5拍', 177, 128, 15, 'rgba(255,255,255,0.85)');
    }

    // 按键图例（右下角常驻；含 1.5 拍等待时加一行中音说明）
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    if (hasMid) {
      if (ctx.roundRect) ctx.roundRect(706, 458, 240, 78, 10);
      else ctx.rect(706, 458, 240, 78, 10);
    } else {
      if (ctx.roundRect) ctx.roundRect(706, 470, 240, 56, 10);
      else ctx.rect(706, 470, 240, 56, 10);
    }
    ctx.fill();
    if (hasMid) {
      Draw.text(ctx, '高音铃 = 1 拍后跳', 826, 480, 17, '#1565c0');
      Draw.text(ctx, '中音铃 = 1.5 拍后跳', 826, 502, 17, '#e8a13d');
      Draw.text(ctx, '低音铃 = 2 拍后跳', 826, 524, 17, '#c62828');
    } else {
      Draw.text(ctx, '高音铃 = 1 拍后跳', 826, 490, 17, '#1565c0');
      Draw.text(ctx, '低音铃 = 2 拍后跳', 826, 512, 17, '#c62828');
    }

    // 教学提示（开头）
    if (beat >= 0 && beat < 4) {
      Stage.cueText(ctx, '听铃声：高音铃 1 拍后跳，低音铃 2 拍后跳！', 480, 40, 26, 'rgba(255,255,255,0.95)');
    }
  }
};

/* ================================================================
 * 第 17 关 · 老鼠冲刺（长按音符）
 * 口令链：「蹲！」（提前 1 拍）→ 按下蹲下蓄力（蓄力音上升）→
 * 真哨声 GO → 松开冲刺。蓄力较久时中途有低音假哨声——忍住别松！
 * 三模式：normal 加入 2.5/3.5 拍蓄力与更多假哨；hard 蓄力/假哨位置种子随机。
 * ============================================================== */
const LevelRatRace = {
  id: 'ratrace',
  name: '第 17 关 · 老鼠冲刺',
  desc: '「蹲！」一响就准备：按下蹲下蓄力，听到真哨声 GO 才松开！中途的低音假哨声要忍住！',
  hint: '按住空格 = 蓄力 · 真哨声松开 · 假哨声忍住 · Esc = 退出',
  bpm: 100,
  totalBeats: 42,

  START_X: 210, CHEESE_X: 760, // 起跑线 / 奶酪位置

  // [预备拍, 蓄力拍数]（easy：与初版完全一致）
  specs: [
    [4, 1], [8, 2], [12, 1], [16, 3], [21, 2], [25, 1], [29, 2.5], [34, 1.5]
  ],
  // normal：10 跑，加入 2.5 / 3.5 拍蓄力
  normalSpecs: [
    [4, 1], [8, 2.5], [13, 1], [17, 3.5], [23, 2], [27, 1.5], [31, 3], [36, 1], [39, 2.5], [44, 2]
  ],

  // 三模式：easy 用静态值；normal 110bpm/61 拍；hard 112bpm（长度按生成谱面再收紧）
  setup(mode) {
    if (mode === 'normal') return { bpm: 110, totalBeats: 61 };
    if (mode === 'hard') return { bpm: 112, totalBeats: 75 };
    return null;
  },

  // 假哨声偏移表（相对预备拍）：easy 维持原规则（dur≥2 → dur-1 处一声）；
  // normal 更多（dur≥3 → 两声）；hard 由种子随机（1~2 声，不在最后 0.5 拍内）
  buildChart(mode) {
    let specs;
    if (mode === 'normal') {
      specs = this.normalSpecs.map(([b, d]) =>
        [b, d, d >= 3 ? [d - 2, d - 1] : (d >= 2 ? [d - 1] : [])]);
    } else if (mode === 'hard') {
      // 种子随机：10 跑，dur 1~3.5（步进 0.5）；dur≥2 时随机 1~2 个假哨
      const rnd = mulberry32(Date.now() % 100000);
      specs = [];
      let b = 4;
      for (let i = 0; i < 10; i++) {
        const dur = 1 + Math.floor(rnd() * 6) * 0.5;
        const fakes = [];
        if (dur >= 2) {
          // 可选位置共 2*dur-3 个（1 ~ dur-1，0.5 整格）：dur=2 时只能放 1 个
          const cnt = Math.min(1 + Math.floor(rnd() * 2), 2 * dur - 3);
          while (fakes.length < cnt) {
            const f = 1 + Math.floor(rnd() * (2 * dur - 3)) * 0.5;
            if (!fakes.includes(f)) fakes.push(f);
          }
          fakes.sort((x, y) => x - y);
        }
        specs.push([b, dur, fakes]);
        b += dur + 2.5 + Math.floor(rnd() * 3) * 0.5; // 跑间恢复 2.5~3.5 拍
      }
      // 谱面长度每次不同：按生成结果收紧结束拍（Game.start 在调度启动前调用本函数）
      const last = specs[specs.length - 1];
      Game.totalBeats = last[0] + last[1] + 3;
    } else {
      specs = this.specs.map(([b, d]) => [b, d, d >= 2 ? [d - 1] : []]); // easy：现状
    }
    this._cur = { specs };
    return specs.map(([b, d, fakes]) => ({ beat: b, dur: d, fakes }));
  },

  init(game) {
    game.rat = { goT: -9, sadT: -9, crouchT: -9 };
  },

  scheduleStep(step, t, game) {
    const beat = step / 2;
    if (step % 2 === 0) {
      const b = ((beat % 4) + 4) % 4;
      if (b === 0 || b === 2) AudioEngine.kick(t);
      if (b === 1 || b === 3) AudioEngine.snare(t);
      if (beat < 4) AudioEngine.blok(t, beat === 3 ? 1320 : 880);
    } else {
      AudioEngine.hihat(t, false);
    }
    // 赛跑伴奏：紧张感八分贝斯脉冲
    AudioEngine.instrument(t, [82.41, 82.41, 82.41, 87.31, 82.41, 82.41, 98, 110][step % 8],
      0.12, 'sawtooth', 0.11);
    // 口令链：「蹲！」→ 哨声 GO；蓄力较久时中途插低音假哨声（忍住别松）
    for (const note of game.chart) this.scheduleCues(beat, t, note);
  },

  scheduleCues(beat, t, note) {
    if (beat === note.beat - 1) AudioEngine.tone(t, 392, Conductor.secPerBeat() * 0.3, 'square', 0.24);
    if (beat === note.beat) AudioEngine.blok(t, 494);
    if (beat === note.beat + note.dur) AudioEngine.whistle(t);
    if (note.fakes.some(offset => beat === note.beat + offset)) AudioEngine.whistle(t, true);
  },

  // 按下 = 蹲下蓄力（蓄力音开始上升）
  onPress(game, note, res) {
    game.rat.crouchT = Conductor.songTime();
    AudioEngine.tone(AudioEngine.now(), 196, 0.1, 'sine', 0.2); // 蹲下闷响
    AudioEngine.fillStart(Conductor.beatToTime(note.beat + note.dur));
  },

  // 松开 = 冲刺 / 摔倒
  onRelease(game, note, res) {
    const st = Conductor.songTime();
    AudioEngine.fillStop();
    if (res === 'miss' || res === 'over') {
      game.rat.sadT = st;
      note.tripT = st;
    } else {
      game.rat.goT = st;
      note.goT = st;
      AudioEngine.swish(AudioEngine.now()); // 冲刺破空
      game.burst(this.START_X, 420, '#c9b08a', 10);
    }
  },

  onJudge(game, note, res) {
    if (res === 'miss') game.rat.sadT = Conductor.songTime(); // 压根没蹲下
  },

  onWhiff(game) {
    game.rat.sadT = Conductor.songTime();
  },

  draw(game, ctx) {
    const st = Conductor.songTime();
    const beat = Conductor.songBeat();
    const k = game.rat;

    Stage.paint(ctx, this.id, beat, game.reducedMotion);

    // 跑道 + 白色分道虚线
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let x = 20; x < 960; x += 60) ctx.fillRect(x, 470, 30, 4);
    // 起跑线（棋盘格）
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#26232e' : '#fff';
      ctx.fillRect(204, 402 + i * 10, 6, 10);
      ctx.fillStyle = i % 2 === 0 ? '#fff' : '#26232e';
      ctx.fillRect(210, 402 + i * 10, 6, 10);
    }

    // —— 兔子状态机（全部只读时钟推导） ——
    const holding = game.chart.find(n => n.state === 'holding');
    let cur = null;
    for (const n of game.chart) if (n.state !== 'pending') cur = n;
    const next = game.chart.find(n => n.state === 'pending');

    let bx = this.START_X, by = 402, squash = 0, rotate = 0, mood = 'idle';
    let speed = 0, legPhase = 0, phase = 'idle', cheeseGone = false;
    if (holding) {
      // 蹲踞蓄力：压低 + 高频颤动
      phase = 'hold';
      squash = 0.3;
      bx = this.START_X + Math.sin(st * 55) * 1.6;
    } else if (cur && cur.goT != null) {
      const f = st - cur.goT;
      if (f < 0.34) {
        // 冲刺：加速冲出 + 快速倒腾腿
        phase = 'run';
        const p = f / 0.34;
        bx = this.START_X + 550 * p * p;
        speed = 1;
        rotate = 0.18;
        legPhase = Math.floor(st * 24) % 2 === 0 ? 1 : -1;
      } else if (next && beat >= next.beat - 0.5) {
        // 下一跑开始前冲回起点
        phase = 'back';
        const q = Math.min(1, (beat - (next.beat - 0.5)) / 0.5);
        bx = this.CHEESE_X - 550 * q;
        speed = q < 1 ? 0.7 : 0;
        rotate = q < 1 ? -0.12 : 0;
        cheeseGone = q < 1;
      } else {
        // 在奶酪旁开心进食
        phase = 'eat';
        bx = this.CHEESE_X - 18;
        mood = f < 1.3 ? 'happy' : 'idle';
        cheeseGone = true;
      }
    } else if (cur && cur.state === 'miss') {
      // 摔倒 / 没跑成：懊恼地杵在起点附近
      phase = 'trip';
      mood = 'sad';
      const f = st - k.sadT;
      if (f < 0.5) {
        const p = f / 0.5;
        bx = this.START_X + 40 * p;
        rotate = Math.sin(p * Math.PI) * 0.35;
      } else {
        bx = this.START_X + 40;
        if (next && beat >= next.beat - 0.5) {
          const q = Math.min(1, (beat - (next.beat - 0.5)) / 0.5);
          bx = this.START_X + 40 - 40 * q;
          if (q >= 1) mood = 'idle';
        }
      }
    }
    if (phase !== 'run' && phase !== 'eat' && st - k.sadT < 0.6) mood = 'sad';

    // 奶酪（被吃掉前一直在终点等着）
    if (!cheeseGone) {
      ctx.fillStyle = '#e8e8ee';
      ctx.beginPath(); ctx.ellipse(790, 432, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(762, 428); ctx.lineTo(818, 428); ctx.lineTo(790, 396);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8b93b';
      ctx.beginPath(); ctx.arc(786, 420, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(800, 424, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(778, 425, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    // 速度线
    if (speed > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * speed).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const ly = by - 34 + i * 16;
        const ll = 30 + (i * 37) % 40;
        const lx = bx - 44 - (i * 53) % 50;
        ctx.beginPath(); ctx.moveTo(lx - ll, ly); ctx.lineTo(lx, ly); ctx.stroke();
      }
    }

    // 兔子选手（蹲踞式起跑）
    Animals.bunny(ctx, bx, by, 32, {
      color: '#ff9a3d',
      mood,
      squash,
      rotate,
      legPhase,
      earFlop: phase === 'run' || phase === 'back' ? 1 : 0,
      headband: '#e85d5d',
      armL: 0.6,
      armR: 0.6
    });
    // 蓄力汗滴
    if (phase === 'hold') {
      ctx.fillStyle = '#8be9fd';
      const sy2 = by - 58 + ((st * 90) % 24);
      ctx.beginPath(); ctx.ellipse(bx + 26, sy2, 3.5, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    // 到达奶酪的开心花花
    if (phase === 'eat' && st - cur.goT < 1.3) {
      Draw.text(ctx, '♥', this.CHEESE_X - 6, by - 70 - (st - cur.goT) * 20, 24, '#ff8fb3');
    }

    // 发令旗：蓄力期红旗，哨响瞬间变绿旗
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(168, 322); ctx.lineTo(168, 402); ctx.stroke();
    let flagCol = '#b9b3c8';
    for (const n of game.chart) {
      if (beat >= n.beat && beat < n.beat + n.dur) flagCol = '#e85d5d';
      else if (beat >= n.beat + n.dur && beat < n.beat + n.dur + 0.5) flagCol = '#2e9e4e';
    }
    ctx.fillStyle = flagCol;
    ctx.beginPath();
    ctx.moveTo(168, 322); ctx.lineTo(196, 331); ctx.lineTo(168, 340);
    ctx.closePath(); ctx.fill();

    // 口令文字
    if (next && beat >= next.beat - 1 && beat < next.beat) {
      Draw.text(ctx, '蹲！', 330, 300, 40, '#e85d5d');
    }
    if (phase === 'hold') {
      Draw.text(ctx, '按住！', 330, 300, 36, '#e85d5d');
    }
    // 假哨声期间：忍住！
    for (const n of game.chart) {
      if (n.state === 'holding' && n.fakes.some(f => beat >= n.beat + f && beat < n.beat + f + 1)) {
        Draw.text(ctx, '忍住！', 480, 190, 34, '#8e24aa');
      }
    }
    if (cur && cur.goT != null && st - cur.goT < 0.5) {
      Draw.text(ctx, 'GO!!', 330, 300, 40, '#2e9e4e');
    }
    // 赛段计数
    const total = game.chart.length;
    const raceNo = Math.min(total,
      game.chart.filter(n => n.beat <= beat).length + (game.chart.some(n => n.beat > beat) ? 1 : 0));
    Draw.text(ctx, '第 ' + raceNo + ' / ' + total + ' 跑', 930, 30, 19, 'rgba(38,35,46,0.6)', 'right');

    // 教学提示（开头）
    if (beat >= 0 && beat < 4) {
      Draw.text(ctx, '「蹲！」后按住蓄力，真哨声 GO 才松开！', 480, 40, 26, '#fff');
    }
  }
};

/* ================================================================
 * 第 18 关 · DJ 学校（长按音符）
 * 按住 = 搓碟：由伴奏总线即时静音，口令和音效继续播放；
 * 「YO!」= 松开提示，音乐回来。
 * 三模式：normal 加入 0.5 拍短搓、长短穿插；hard 持续拍数种子随机。
 * ============================================================== */
const LevelDJ = {
  id: 'dj',
  name: '第 18 关 · DJ 学校',
  desc: '按住空格搓碟（音乐停），听「YO!」松开让音乐回来！',
  hint: '按住=搓碟 · YO!松开 · Esc = 退出',
  bpm: 110,
  totalBeats: 38,

  // [搓碟起始拍, 持续拍数]（easy：与初版完全一致）
  specs: [
    [4, 2], [8, 1], [12, 2], [16, 1], [20, 2], [26, 1], [28, 2], [32, 2]
  ],
  // normal：12 段，长短穿插（含 0.5 拍短搓）
  normalSpecs: [
    [4, 2], [9, 0.5], [12.5, 1], [16, 2], [21.5, 0.5], [25, 1.5],
    [29, 0.5], [33, 2], [38, 0.5], [41, 1.5], [46, 0.5], [49.5, 2]
  ],

  // 三模式：easy 用静态值；normal 121bpm/56 拍；hard 120bpm（长度按生成谱面再收紧）
  setup(mode) {
    if (mode === 'normal') return { bpm: 121, totalBeats: 56 };
    if (mode === 'hard') {
      this._hardSpecs = this.genHardSpecs();
      const [lastBeat, lastLength] = this._hardSpecs[this._hardSpecs.length - 1];
      return { bpm: 120, totalBeats: lastBeat + lastLength + 3 };
    }
    return null;
  },

  genHardSpecs() {
    const rnd = mulberry32(Date.now() % 100000);
    const specs = [];
    let beat = 4;
    for (let i = 0; i < 14; i++) {
      const duration = 0.5 + Math.floor(rnd() * 4) * 0.5;
      specs.push([beat, duration]);
      beat += duration + 2 + Math.floor(rnd() * 2) * 0.5;
    }
    return specs;
  },

  buildChart(mode) {
    const specs = mode === 'hard' ? (this._hardSpecs ?? this.genHardSpecs())
      : mode === 'normal' ? this.normalSpecs : this.specs;
    this._hardSpecs = null;
    this._cur = { specs };
    return specs.map(([b, d]) => ({ beat: b, dur: d }));
  },

  init(game) {
    game.dj = { dropT: -9, sadT: -9, freezeT: 0 };
    AudioEngine.setMusicMuted(false);
  },

  scheduleStep(step, t, game) {
    const beat = step / 2;
    const spb = Conductor.secPerBeat();
    const b = ((beat % 4) + 4) % 4;
    if (step % 2 === 0) {
      if (b === 0 || b === 2) AudioEngine.kick(t);
      if (b === 1 || b === 3) AudioEngine.snare(t);
      AudioEngine.instrument(t, [82.4, 82.4, 98, 110][b], spb * 0.3, 'sawtooth', 0.16);
      AudioEngine.instrument(t, [659.25, 587.33, 783.99, 587.33][b], spb * 0.18, 'square', 0.05);
    } else {
      AudioEngine.hihat(t, false);
      AudioEngine.instrument(t, [82.4, 82.4, 98, 110][Math.floor(beat) % 4], spb * 0.25, 'sawtooth', 0.1);
    }
    // 预备拍（前 4 拍滴答）
    if (beat < 4 && step % 2 === 0) AudioEngine.blok(t, beat === 3 ? 1320 : 880);
    for (const note of game.chart) this.scheduleCues(beat, t, note);
  },

  scheduleCues(beat, t, note) {
    if (note.beat - 1 === beat) AudioEngine.blok(t, 587); // 准备
    if (note.beat === beat) AudioEngine.blok(t, 1568); // 搓碟
    if (this.releaseWarningBeat(note) === beat) AudioEngine.blok(t, 740);
    if (note.beat + note.dur === beat) AudioEngine.releaseCue(t, 988); // YO，松开
  },

  releaseWarningBeat(note) {
    return note.dur > 0.5 ? note.beat + note.dur - 0.5 : null;
  },

  releasePrompt(beat, note, tail) {
    const end = note.beat + note.dur;
    if (beat >= end) return beat < end + tail ? 'YO!' : null;
    const warning = this.releaseWarningBeat(note);
    return warning !== null && beat >= warning ? '准备松手' : null;
  },

  // 按住开始 = 搓碟（音乐随之静止）
  onPress(game, note, res) {
    game.dj.freezeT = Conductor.songTime();
    AudioEngine.setMusicMuted(true);
    AudioEngine.scratch(AudioEngine.now());
  },

  // 松开 = 音乐回来
  onRelease(game, note, res) {
    const st = Conductor.songTime();
    AudioEngine.setMusicMuted(false);
    if (res === 'miss' || res === 'over') {
      game.dj.sadT = st;
    } else {
      game.dj.dropT = st;
      AudioEngine.tone(AudioEngine.now(), 1568, 0.35, 'sine', 0.22); // 高光音
      game.burst(480, 300, '#ff5da2', 16);
    }
  },

  onJudge(game, note, res) {
    if (res === 'miss') game.dj.sadT = Conductor.songTime();
  },

  onWhiff(game) {
    game.dj.sadT = Conductor.songTime();
  },

  // 碟盘（θ 为唱针标记角度；scratch 时加运动弧线）
  drawPlatter(ctx, x, y, r, theta, scratch) {
    ctx.fillStyle = '#16161e';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(theta) * r * 0.92, y + Math.sin(theta) * r * 0.92);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, Math.PI * 2); ctx.fill();
    if (scratch) {
      ctx.strokeStyle = 'rgba(139,233,253,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + 8, -0.6, 0.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r + 8, Math.PI - 0.6, Math.PI + 0.6); ctx.stroke();
    }
  },

  draw(game, ctx) {
    const st = Conductor.songTime();
    const beat = Conductor.songBeat();
    const spb = Conductor.secPerBeat();
    const k = game.dj;
    const scratching = game.chart.some(n => n.state === 'holding');
    // 搓碟时画面里的「音乐时间」冻结：音符停飞、声波拉平、灯球停转
    const tAnim = scratching ? k.freezeT : st;
    const beatAnim = scratching ? k.freezeT / spb : beat;

    Stage.paint(ctx, this.id, beatAnim, game.reducedMotion);

    // 碟球光束
    for (let i = 0; i < 3; i++) {
      const a = tAnim * 0.5 + i * (Math.PI * 2 / 3);
      ctx.save();
      ctx.translate(480, 92);
      ctx.rotate(a);
      const lg = ctx.createLinearGradient(0, 0, 0, 400);
      lg.addColorStop(0, 'rgba(139,233,253,' + (scratching ? 0.04 : 0.12) + ')');
      lg.addColorStop(1, 'rgba(139,233,253,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-60, 400); ctx.lineTo(60, 400);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 碟球
    ctx.fillStyle = '#c9ccd6';
    ctx.beginPath(); ctx.arc(480, 92, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,90,110,0.7)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(480 - 24, 92 + i * 9); ctx.lineTo(480 + 24, 92 + i * 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(480 + i * 9, 92 - 24); ctx.lineTo(480 + i * 9, 92 + 24); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,' + (scratching ? 0.2 : (0.4 + 0.4 * Math.abs(Math.sin(tAnim * 6)))).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(470, 82, 6, 0, Math.PI * 2); ctx.fill();

    // 悬浮音符（搓碟时静止灰暗，播放时彩色飞舞）
    for (let i = 0; i < 8; i++) {
      const nx = (i * 140 + tAnim * 36) % 1000 - 20;
      const ny = 118 + i * 24 + Math.sin(tAnim * 1.5 + i * 2) * 10;
      const col = scratching
        ? 'rgba(150,150,160,0.45)'
        : 'hsl(' + Math.floor((i * 47 + tAnim * 40) % 360) + ',85%,65%)';
      Draw.text(ctx, i % 2 === 0 ? '♪' : '♫', nx, ny, 24, col);
    }

    // 地面 + 霓虹网格
    ctx.strokeStyle = 'rgba(255,93,162,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const gy = 478 + i * 14;
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(960, gy); ctx.stroke();
    }
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath(); ctx.moveTo(480 + i * 60, 470); ctx.lineTo(480 + i * 160, 540); ctx.stroke();
    }

    // 两侧音箱（随节拍鼓动，搓碟时静止）
    for (const sx of [64, 896]) {
      ctx.fillStyle = '#241634';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(sx - 34, 360, 68, 110, 8);
      else ctx.rect(sx - 34, 360, 68, 110, 8);
      ctx.fill();
      const pulse = scratching ? 0 : Math.max(0, Math.sin(beatAnim * Math.PI * 2)) * 4;
      ctx.fillStyle = '#3a2a5e';
      ctx.beginPath(); ctx.arc(sx, 392, 20 + pulse, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, 444, 14 + pulse * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#16101f';
      ctx.beginPath(); ctx.arc(sx, 392, 9 + pulse * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, 444, 6, 0, Math.PI * 2); ctx.fill();
    }

    // DJ 台
    ctx.fillStyle = '#3a2a5e';
    ctx.strokeStyle = scratching ? 'rgba(255,93,162,0.4)' : '#ff5da2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(350, 330, 260, 140, 12);
    else ctx.rect(350, 330, 260, 140, 12);
    ctx.fill(); ctx.stroke();
    // 台面 EQ 灯（搓碟时冻结）
    const eqCols = ['#ff5da2', '#ffd94d', '#7de3a8', '#8be9fd', '#b39dff', '#ff9a3d'];
    for (let j = 0; j < 6; j++) {
      const h = scratching ? 4 : 4 + ((Math.floor(beatAnim * 2) + j) % 4) * 7;
      ctx.fillStyle = eqCols[j];
      ctx.fillRect(382 + j * 36, 452 - h, 18, h);
    }
    // 碟盘 ×2（右边是搓碟盘：搓碟时狂转）
    this.drawPlatter(ctx, 420, 336, 34, tAnim * 2, false);
    this.drawPlatter(ctx, 540, 336, 34, scratching ? st * 16 : tAnim * 2, scratching);

    // 狗 DJ（戴帽 + 耳机，搓碟时摇摆）
    let mood = 'idle';
    if (st - k.sadT < 0.7) mood = 'sad';
    else if (st - k.dropT < 0.5) mood = 'happy';
    const dogRot = scratching ? Math.sin(st * 12) * 0.06 : Math.sin(beatAnim * Math.PI) * 0.04;
    Animals.dog(ctx, 480, 295, 32, {
      color: '#c98d5e',
      mood,
      outfit: 'dj',
      rotate: dogRot,
      tailWag: scratching ? 0.2 : 0.5 + 0.5 * Math.sin(beatAnim * Math.PI * 2)
    });
    // 搓碟爪（按住时搭在右盘上）
    if (scratching) {
      ctx.fillStyle = '#c98d5e';
      ctx.beginPath(); ctx.ellipse(536, 322, 10, 7, -0.4, 0, Math.PI * 2); ctx.fill();
      Draw.text(ctx, 'WIKI-WIKI!', 480, 168, 28,
        Math.floor(st * 6) % 2 === 0 ? '#8be9fd' : '#ff5da2');
    }
    // 音乐回来的高光
    if (st - k.dropT < 0.5) {
      Draw.text(ctx, 'DROP!', 480, 168, 42, '#ffd94d');
    }

    // 半拍预告与正式松开使用不同声画提示。
    for (const n of game.chart) {
      const prompt = this.releasePrompt(beat, n, 0.25);
      const ready = beat < n.beat + n.dur;
      if (prompt) {
        ctx.fillStyle = ready ? '#4a2a58' : '#a63375';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(596, 168, 96, 56, 12);
        else ctx.rect(596, 168, 96, 56, 12);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(620, 222); ctx.lineTo(606, 244); ctx.lineTo(644, 224);
        ctx.closePath(); ctx.fill();
        Draw.text(ctx, prompt, 644, 196, ready ? 20 : 30, '#fff');
      }
    }

    // 等幅声波条（随音乐跳动；搓碟时拉平）
    for (let i = 0; i < 30; i++) {
      const wx = 18 + i * 32;
      const h = scratching ? 3
        : 4 + 26 * Math.abs(Math.sin(beatAnim * Math.PI * 2 + i * 0.9)) *
          (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + beatAnim * Math.PI)));
      ctx.fillStyle = scratching ? '#4a4a58' : 'hsl(' + (i * 12) + ',80%,60%)';
      ctx.fillRect(wx, 520 - h, 20, h);
    }

    // 教学提示（开头）
    if (beat >= 0 && beat < 4) {
      Draw.text(ctx, '按住 = 搓碟（音乐停！），听「YO!」松开！', 480, 128, 26, '#fff');
    }
  }
};

/* ---------- 注册第五批关卡 ---------- */
Levels.push(LevelMahou, LevelShowtime, LevelRatRace, LevelDJ);
