/* stage.js — 场景底图、环境动画和节拍特效 */
'use strict';

const Stage = {
  // 背景色在图片加载期间使用。光点颜色与每关的场景照明对应。
  scenes: {
    echo:      ['#423557', '#211934', '#f4bbad', 'dust'],
    pong:      ['#285e5d', '#152d37', '#b0e7d3', 'dust'],
    march:     ['#457d88', '#546946', '#e7f0b0', 'leaves'],
    fill:      ['#3f4b58', '#241f2d', '#ffc883', 'dust'],
    birds:     ['#458d98', '#426549', '#ecf39a', 'leaves'],
    clappy:    ['#463560', '#251934', '#fbc988', 'dust'],
    spaceball: ['#252952', '#15192f', '#a9dcf6', 'stars'],
    crop:      ['#9d7750', '#664333', '#f3d088', 'leaves'],
    shooter:   ['#192e51', '#16162e', '#a2e8ff', 'stars'],
    taptrial:  ['#593451', '#301825', '#ffc4a2', 'dust'],
    glee:      ['#4c5a42', '#372933', '#ffdca7', 'dust'],
    monk:      ['#765c44', '#614834', '#f8d6a1', 'dust'],
    packing:   ['#34535a', '#302436', '#ffb5ce', 'dust'],
    mahou:     ['#2b2b58', '#252039', '#e8e7a6', 'petals'],
    showtime:  ['#344f74', '#3b425b', '#f8eeff', 'snow'],
    ratrace:   ['#7b7758', '#624142', '#ffd8a0', 'dust'],
    dj:        ['#411f51', '#201730', '#e0b8ff', 'stars'],
    ringside:  ['#3a4166', '#2a233d', '#c5ddff', 'dust'],
    frisbee:   ['#51756b', '#566b42', '#ffde95', 'leaves'],
    remix:     ['#4a345d', '#2a1b38', '#ffd38f', 'dust']
  },
  backdrops: new Map(),

  prepare(id) {
    if (!this.scenes[id] || typeof Image === 'undefined' || this.backdrops.has(id)) return;
    const image = new Image();
    image.decoding = 'async';
    image.src = 'assets/stages/' + id + '.webp';
    this.backdrops.set(id, image);
  },

  paint(ctx, id, beat, reducedMotion) {
    this.prepare(id);
    const [top, bottom, accent, atmosphere] = this.scenes[id];
    const image = this.backdrops.get(id);
    if (image?.complete && image.naturalWidth) {
      ctx.drawImage(image, 0, 0, 960, 540);
    } else {
      const fallback = ctx.createLinearGradient(0, 0, 0, 540);
      fallback.addColorStop(0, top);
      fallback.addColorStop(1, bottom);
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, 960, 540);
    }

    if (reducedMotion) return;
    const snow = atmosphere === 'snow';
    const stars = atmosphere === 'stars';
    const leaves = atmosphere === 'leaves';
    const count = snow ? 22 : stars ? 26 : 14;
    ctx.save();
    ctx.fillStyle = accent;
    for (let i = 0; i < count; i++) {
      const x = (((i * 181 + beat * (stars ? -12 : 5)) % 984) + 984) % 984 - 12;
      const y = snow ? ((i * 83 + Math.max(0, beat) * 14) % 540) :
        48 + (i * 89) % 398 + Math.sin(beat * 0.45 + i) * 12;
      const radius = i % 5 === 0 ? 2.6 : 1.3;
      ctx.globalAlpha = (snow ? 0.39 : 0.22) + Math.sin(beat * 0.42 + i * 1.7) * 0.14;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * (leaves || stars ? 1.65 : 1), radius, .55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  // 动作快速到达峰值，再平滑收回。时间源与谱面共用。
  motion(age, duration) {
    if (age < 0 || age >= duration) return 0;
    const progress = age / duration;
    return progress < 0.16 ? progress / 0.16 : ((1 - progress) / 0.84) ** 2;
  },

  ring(ctx, x, y, radius, color, progress) {
    if (progress < 0 || progress >= 1) return;
    ctx.save();
    ctx.globalAlpha = (1 - progress) * 0.8;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 - progress * 2;
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.85 + 0.7 * progress), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  shadow(ctx, x, y, width, depth, opacity = 0.24) {
    ctx.fillStyle = 'rgba(27,19,35,' + opacity + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, width, depth, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  cueText(ctx, text, x, y, size, color = '#fff3df') {
    ctx.save();
    ctx.font = 'bold ' + size + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, size * 0.12);
    ctx.strokeStyle = '#1f1628dc';
    ctx.fillStyle = color;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }
};
