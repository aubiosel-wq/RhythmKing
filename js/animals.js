/* Canvas 角色。局部坐标以身体半径为 1，关卡传入的原点、尺寸和动作参数保持一致。 */
'use strict';

const Animals = {
  paths: new Map(),
  palettes: new Map(),

  palette(color) {
    if (!this.palettes.has(color)) {
      const hex = /^#[0-9a-f]{3}$/i.test(color) ?
        '#' + [...color.slice(1)].map(char => char + char).join('') : color;
      const rgb = /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) : null;
      const mix = (tone, weight) => 'rgb(' + rgb.map((value, i) =>
        Math.round(value * (1 - weight) + tone[i] * weight)).join(',') + ')';
      this.palettes.set(color, rgb ? {
        base: color,
        light: mix([255, 238, 202], 0.42),
        shade: mix([62, 36, 67], 0.37),
        ink: mix([30, 24, 43], 0.78),
        rim: mix([255, 250, 225], 0.68)
      } : { base: color, light: color, shade: color, ink: '#392a40', rim: '#fff1dc' });
    }
    return this.palettes.get(color);
  },

  path(data) {
    if (!this.paths.has(data)) this.paths.set(data, new Path2D(data));
    return this.paths.get(data);
  },

  fill(ctx, data, color, outline) {
    const path = this.path(data);
    ctx.fillStyle = color;
    ctx.fill(path);
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 0.046;
      ctx.stroke(path);
    }
  },

  brush(ctx, data, color, width = 0.027) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(this.path(data));
  },

  light(ctx, palette, top, bottom) {
    const gradient = ctx.createLinearGradient(-0.36, top, 0.52, bottom);
    gradient.addColorStop(0, palette.light);
    gradient.addColorStop(0.48, palette.base);
    gradient.addColorStop(1, palette.shade);
    return gradient;
  },

  volume(ctx, data, palette, top, bottom) {
    this.fill(ctx, data, this.light(ctx, palette, top, bottom), palette.ink);
  },

  oval(ctx, x, y, rx, ry, color, angle = 0, outline) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) {
      ctx.lineWidth = 0.036;
      ctx.strokeStyle = outline;
      ctx.stroke();
    }
  },

  begin(ctx, x, y, s, pose) {
    const squash = pose.squash ?? 0;
    ctx.save();
    ctx.translate(x, y);
    if (pose.rotate) ctx.rotate(pose.rotate);
    ctx.scale(s * (1 + squash * 0.55), s * (1 - squash));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  },

  eye(ctx, x, y, r, mood, gaze = 0.12, iris = '#514855') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.lineCap = 'round';
    if (mood === 'sad') {
      this.brush(ctx, 'M-.94,-.05 Q0,.46 .86,.16', '#302537', 0.29);
    } else {
      this.oval(ctx, 0, 0, 1, mood === 'happy' ? 0.82 : 1.13, '#fff7e7', 0, '#302537');
      this.oval(ctx, gaze, 0.10, 0.64, 0.77, iris);
      this.oval(ctx, gaze + 0.035, 0.13, 0.39, 0.55, '#231e2d');
      this.oval(ctx, gaze - 0.24, -0.29, 0.24, 0.25, '#fffafd');
      this.oval(ctx, gaze + 0.24, 0.50, 0.11, 0.11, '#f5d9b893');
    }
    ctx.restore();
  },

  cheek(ctx, x, y, r) {
    this.oval(ctx, x, y, r, r * 0.52, '#eb99799c');
  },

  paw(ctx, side, x, y, angle, p, tip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    ctx.rotate(angle);
    this.fill(ctx, 'M-.11,-.15 C.08,-.19 .22,-.14 .34,-.11 C.48,-.13 .64,-.15 .66,-.02 C.72,.15 .55,.23 .43,.19 Q.15,.20 -.07,.12Z', p.base, p.ink);
    this.fill(ctx, 'M.45,-.08 Q.66,-.15 .67,.015 Q.68,.16 .51,.16 Q.38,.13 .45,-.08Z', tip);
    this.brush(ctx, 'M.58,-.045 L.55,.028 M.645,.006 L.61,.063', p.shade, 0.020);
    ctx.restore();
  },

  headband(ctx, color, cat = false) {
    const p = this.palette(color);
    ctx.save();
    if (!cat) ctx.translate(0, -0.12);
    this.fill(ctx, 'M.49,-1.08 Q.78,-1.13 1.04,-.95 L.91,-.92 L1,-.79 Q.72,-.82 .52,-.92Z', p.shade, p.ink);
    this.volume(ctx, 'M-.65,-1.02 C-.38,-1.16 .36,-1.16 .65,-1.02 L.64,-.86 Q0,-.99 -.65,-.86Z', p, -1.12, -0.84);
    this.brush(ctx, 'M-.57,-1.00 Q0,-1.13 .55,-1.01', p.rim, 0.017);
    ctx.restore();
  },

  cat(ctx, x, y, s, o = {}) {
    const p = this.palette(o.color ?? '#f5a35c');
    const uniform = o.outfit === 'gi';
    const apron = o.outfit === 'apron';
    const boxer = o.outfit === 'boxer';
    const pilot = o.outfit === 'pilot';
    const lp = o.legPhase ?? 0;

    this.begin(ctx, x, y, s, o);
    ctx.save();
    ctx.translate(-0.54, 0.52);
    ctx.rotate((o.tailUp ?? 0) * 0.32);
    this.volume(ctx, 'M.06,.08 C-.54,.05 -.91,-.20 -.94,-.68 C-.98,-.96 -.80,-1.12 -.68,-.97 C-.59,-.86 -.76,-.72 -.65,-.49 C-.59,-.26 -.32,-.15 .08,-.16Z', p, -0.99, 0.08);
    this.fill(ctx, 'M-.94,-.68 Q-.78,-.78 -.68,-.73 L-.66,-.60 Q-.81,-.64 -.92,-.55Z', p.shade);
    this.brush(ctx, 'M-.84,-.88 Q-.86,-.68 -.78,-.51', p.rim);
    ctx.restore();

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.36 - lp * 0.1, 0.73 + side * lp * 0.075);
      ctx.rotate(side * 0.12 - lp * 0.16);
      this.oval(ctx, 0, 0.08, 0.27, 0.20, p.shade, 0, p.ink);
      this.oval(ctx, 0.04, 0.08, 0.20, 0.12, '#ffe3bd');
      this.brush(ctx, 'M.02,.06 L.02,.16 M.12,.07 L.12,.15', p.shade, 0.018);
      ctx.restore();
    }

    const torso = this.palette(uniform ? '#ebe4cc' : pilot ? '#46728b' : p.base);
    this.volume(ctx, 'M-.52,-.29 Q-.75,-.12 -.70,.31 C-.68,.69 -.47,.91 -.03,.87 C.52,.92 .71,.68 .72,.34 Q.77,-.08 .52,-.29Z', torso, -0.3, 0.92);
    if (uniform) {
      this.fill(ctx, 'M-.53,-.21 L-.30,-.33 L.33,.49 L.15,.70 L-.08,.37Z M.42,-.31 L.60,-.20 L.12,.45 L-.07,.27Z', '#fff5dd', torso.shade);
      this.fill(ctx, 'M-.69,.46 Q-.08,.56 .69,.46 L.63,.62 Q-.04,.73 -.63,.63Z', '#432a39');
      this.fill(ctx, 'M.015,.51 L.18,.49 L.22,.62 L.05,.68 L.23,.83 L.04,.86 L-.05,.66 L-.26,.79 L-.33,.70 L-.06,.58Z', '#653d4d', '#3d2b40');
    } else if (apron || boxer || pilot) {
      const fabric = apron ? '#446d87' : boxer ? '#b14d61' : '#537f95';
      this.fill(ctx, 'M-.45,-.15 L-.25,-.21 L-.21,.05 L.23,.05 L.28,-.20 L.47,-.18 L.54,.59 Q0,.80 -.54,.59Z', fabric);
      this.fill(ctx, 'M-.26,.33 Q0,.39 .26,.33 L.20,.58 Q0,.67 -.20,.58Z', '#ffffff31');
      this.brush(ctx, 'M-.36,.13 L-.42,.52 M.40,.13 L.45,.52', '#fff1d77a', 0.023);
    } else {
      this.fill(ctx, 'M-.45,.08 C-.26,-.16 .27,-.16 .45,.09 Q.63,.55 .27,.73 Q0,.86 -.29,.71 Q-.57,.55 -.45,.08Z', '#ffe5be');
      this.brush(ctx, 'M-.32,.33 Q-.31,.53 -.16,.61', '#fff4d3', 0.038);
    }
    if (o.armL !== false) this.paw(ctx, -1, -0.55, 0.14, o.armL ?? 0.5, torso, '#ffe3bd');
    if (o.armR !== false) this.paw(ctx, 1, 0.55, 0.14, o.armR ?? 0.5, torso, '#ffe3bd');

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      this.volume(ctx, 'M.20,-1.11 C.35,-1.37 .52,-1.65 .66,-1.74 C.77,-1.76 .84,-1.29 .83,-.96Z', p, -1.75, -0.98);
      this.fill(ctx, 'M.38,-1.15 Q.51,-1.50 .65,-1.58 Q.74,-1.40 .72,-1.11Z', '#da958d');
      this.brush(ctx, 'M.66,-1.59 Q.54,-1.54 .41,-1.29', '#ffcbad', 0.026);
      ctx.restore();
    }

    this.volume(ctx, 'M-.06,-1.32 Q.17,-1.40 .37,-1.26 C.65,-1.25 .78,-1.04 .75,-.79 L.87,-.64 L.74,-.58 L.79,-.51 Q.67,-.48 .70,-.36 C.56,.01 -.49,.06 -.67,-.30 L-.83,-.48 L-.73,-.52 L-.86,-.64 L-.75,-.73 C-.78,-1.03 -.58,-1.22 -.38,-1.25 L-.25,-1.34 L-.18,-1.28Z', p, -1.34, -0.10);
    this.fill(ctx, 'M-.23,-1.25 Q-.18,-1.06 -.08,-1.00 Q-.13,-1.20 -.10,-1.34Z M.06,-1.33 Q.02,-1.16 .09,-1.04 Q.15,-1.13 .17,-1.33Z M.22,-1.30 Q.20,-1.19 .26,-1.09 L.34,-1.25Z M-.77,-.77 L-.56,-.65 L-.75,-.66Z M.75,-.77 L.55,-.66 L.77,-.68Z', p.shade);
    this.fill(ctx, 'M0,-.59 C.14,-.72 .45,-.69 .61,-.51 C.78,-.24 .46,-.10 .15,-.08 C-.24,-.08 -.68,-.16 -.66,-.39 C-.67,-.58 -.29,-.75 0,-.59Z', '#ffe9c9');
    this.brush(ctx, 'M-.62,-1.01 Q-.51,-1.18 -.33,-1.21', p.rim, 0.035);
    if (o.headband) this.headband(ctx, o.headband, true);

    this.eye(ctx, -0.28, -0.75, 0.145, o.mood, 0.18, '#755251');
    this.eye(ctx, 0.28, -0.75, 0.145, o.mood, 0.18, '#755251');
    this.cheek(ctx, -0.49, -0.53, 0.13);
    this.cheek(ctx, 0.50, -0.53, 0.13);
    this.fill(ctx, 'M-.11,-.52 Q0,-.59 .12,-.52 Q.11,-.44 0,-.40 Q-.09,-.42 -.11,-.52Z', '#a75d64');
    this.brush(ctx, o.mood === 'sad' ? 'M-.14,-.26 Q0,-.41 .14,-.26' :
      'M0,-.41 Q-.06,-.29 -.21,-.35 M0,-.41 Q.06,-.29 .21,-.35', '#583542', 0.030);
    if (s >= 22) {
      this.brush(ctx, 'M-.47,-.47 Q-.69,-.49 -.91,-.54 M-.48,-.39 Q-.72,-.35 -.89,-.32 M.48,-.47 Q.72,-.49 .93,-.54 M.48,-.39 Q.73,-.35 .89,-.32', p.ink, 0.021);
    }
    ctx.restore();
  },

  bunny(ctx, x, y, s, o = {}) {
    const p = this.palette(o.color ?? '#efe3ce');
    const flop = o.earFlop ?? 0;
    const phase = o.legPhase ?? 0;
    this.begin(ctx, x, y, s, o);

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.38, -1.05);
      ctx.scale(side, 1);
      ctx.rotate(0.18 + flop * (0.70 + side * 0.14));
      ctx.scale(1, 1 + (o.stretch ?? 0) * 0.14);
      this.volume(ctx, 'M-.18,.15 C-.28,-.22 -.24,-.75 -.10,-1.20 C.04,-1.63 .28,-1.48 .32,-1.15 Q.41,-.62 .11,.05Z', p, -1.43, 0.15);
      this.fill(ctx, 'M-.08,-.07 Q-.20,-.63 -.05,-1.15 C.04,-1.37 .16,-1.38 .19,-1.15 Q.24,-.66 .035,-.13Z', '#c68491');
      this.brush(ctx, 'M.025,-.32 Q.13,-.69 .095,-1.15', '#ffcbba', 0.043);
      ctx.restore();
    }
    this.oval(ctx, -0.71, 0.48, 0.25, 0.24, p.rim, -0.28, p.ink);
    for (const side of [-1, 1]) {
      this.oval(ctx, side * 0.41 - phase * 0.14, 0.81 + side * phase * 0.10, 0.32, 0.20, p.shade, side * 0.20, p.ink);
      this.oval(ctx, side * 0.47 - phase * 0.14, 0.82 + side * phase * 0.10, 0.19, 0.105, p.light);
    }
    this.volume(ctx, 'M-.43,-.36 C-.73,-.17 -.90,.25 -.70,.67 C-.57,.87 .52,.92 .70,.69 C.90,.40 .80,-.10 .47,-.36Z', p, -0.36, 0.88);
    this.fill(ctx, 'M-.33,.02 Q.02,-.16 .34,.04 C.61,.28 .49,.68 .15,.73 Q-.16,.83 -.43,.59 C-.60,.46 -.53,.22 -.33,.02Z', '#ffedda');
    this.paw(ctx, -1, -0.55, 0.14, o.armL ?? 0.68, p, p.rim);
    this.paw(ctx, 1, 0.55, 0.14, o.armR ?? 0.68, p, p.rim);

    this.volume(ctx, 'M-.52,-1.19 Q-.18,-1.48 .23,-1.35 Q.62,-1.28 .68,-.89 C.70,-.73 .91,-.59 .75,-.37 Q.57,-.13 .04,-.13 Q-.53,-.14 -.74,-.38 Q-.88,-.63 -.65,-.81 Q-.69,-1.00 -.52,-1.19Z', p, -1.42, -0.16);
    this.fill(ctx, 'M-.04,-.69 C.11,-.76 .42,-.73 .55,-.58 Q.73,-.35 .44,-.26 Q0,-.16 -.40,-.27 Q-.70,-.36 -.54,-.56 Q-.40,-.71 -.04,-.69Z', '#fbedde');
    this.brush(ctx, 'M-.57,-1.02 Q-.44,-1.24 -.20,-1.27', p.rim, 0.032);
    if (o.headband) this.headband(ctx, o.headband);
    this.eye(ctx, -0.27, -0.88, 0.13, o.mood, 0.14, '#6f5d66');
    this.eye(ctx, 0.27, -0.88, 0.13, o.mood, 0.14, '#6f5d66');
    this.cheek(ctx, -0.51, -0.59, 0.135);
    this.cheek(ctx, 0.51, -0.59, 0.135);
    this.fill(ctx, 'M-.103,-.63 Q0,-.70 .103,-.63 Q.087,-.53 0,-.50 Q-.09,-.53 -.103,-.63Z', '#b46f76');
    if (o.mood === 'sad') {
      this.brush(ctx, 'M-.14,-.39 Q0,-.52 .14,-.39', '#604051', 0.028);
    } else {
      this.fill(ctx, 'M-.21,-.47 Q0,-.36 .21,-.47 Q.16,-.26 0,-.27 Q-.15,-.27 -.21,-.47Z', '#603c46');
      this.fill(ctx, 'M-.089,-.43 Q0,-.40 .089,-.43 L.080,-.30 Q0,-.26 -.080,-.30Z', '#fffaf0');
      this.brush(ctx, 'M0,-.40 L0,-.29', '#c3a89b', 0.018);
    }
    ctx.restore();
  },

  bird(ctx, x, y, s, o = {}) {
    const p = this.palette(o.color ?? '#4a90d9');
    const beak = this.palette('#efae4f');
    const amount = o.poseAmount ?? 1;
    const peck = o.pose === 'peck' ? amount : 0;
    const stretch = o.pose === 'stretch' ? amount : 0;
    this.begin(ctx, x, y, s, o);
    this.brush(ctx, 'M-.43,.80 Q-.38,1.1 -.38,1.22 L-.12,1.22 M.17,.88 L.18,1.26 L.44,1.26', '#58424d', 0.11);
    this.brush(ctx, 'M-.43,.80 Q-.38,1.1 -.38,1.22 L-.12,1.22 M.17,.88 L.18,1.26 L.44,1.26', '#e5a65a', 0.067);
    this.volume(ctx, 'M-.48,.33 C-.96,.42 -1.29,.24 -1.46,-.08 L-1.24,-.08 L-1.5,-.37 Q-1.04,-.44 -.58,-.14Z', p, -0.38, 0.44);
    this.brush(ctx, 'M-1.32,-.21 Q-1.04,-.09 -.87,.06 M-1.21,.00 L-.91,.16', p.rim, 0.026);
    this.volume(ctx, 'M-.70,-.26 C-.54,-.51 .07,-.77 .52,-.56 Q.94,-.29 .82,.35 C.72,.76 .35,1 -.13,.96 Q-.75,.87 -.88,.45 Q-1,.11 -.70,-.26Z', p, -0.66, 0.98);
    this.fill(ctx, 'M.31,-.08 C.64,-.21 .89,-.01 .77,.45 Q.61,.87 .16,.88 C-.11,.83 -.19,.56 -.09,.38 Q-.07,.12 .31,-.08Z', '#c8e4e89e');
    ctx.save();
    ctx.translate(-0.22, 0.10);
    ctx.rotate(-0.28 - (o.wingFlap ?? 0) * 0.48 - stretch * 0.09);
    this.volume(ctx, 'M.28,-.21 C.60,.03 .30,.29 -.14,.45 Q-.53,.53 -.70,.31 L-.55,.24 Q-.76,.26 -.78,.11 L-.58,.05 Q-.79,-.05 -.64,-.16 C-.47,-.36 .04,-.39 .28,-.21Z', p, -0.34, 0.43);
    this.brush(ctx, 'M-.58,.04 Q-.25,.18 .06,.03 M-.54,.22 Q-.21,.33 .09,.16 M-.42,-.18 Q-.11,-.25 .10,-.13', p.rim, 0.025);
    ctx.restore();

    ctx.save();
    ctx.translate(0.28 + peck * 0.2, -0.31 + peck * 0.18 - stretch * 0.52);
    ctx.rotate(peck * 0.82 - stretch * 0.23);
    this.volume(ctx, 'M-.53,.45 C-.53,.23 -.62,.07 -.58,-.17 Q-.63,-.60 -.22,-.77 L-.31,-.99 Q-.09,-1.00 .03,-.84 Q.07,-1.02 .25,-.99 L.19,-.79 Q.62,-.74 .67,-.34 C.74,-.07 .58,.22 .36,.28 Q.13,.62 -.26,.65Z', p, -0.97, 0.66);
    this.fill(ctx, 'M-.12,-.28 C.10,-.56 .48,-.57 .59,-.28 Q.63,-.10 .40,.06 Q.06,.17 -.12,-.04Z', '#e0f1e5a6');
    this.eye(ctx, 0.26, -0.34, 0.165, o.mood, 0.22, '#42727b');
    this.cheek(ctx, 0.32, -0.06, 0.14);
    this.brush(ctx, 'M-.45,-.38 Q-.37,-.61 -.11,-.68', p.rim, 0.036);
    const open = o.beakOpen ?? 0;
    ctx.save();
    ctx.translate(0.54, -0.19);
    ctx.rotate(-0.17 * open);
    this.volume(ctx, 'M-.04,-.06 Q.29,-.24 .62,.02 Q.53,.14 .08,.12 Q-.02,.11 -.04,-.06Z', beak, -0.14, 0.13);
    this.brush(ctx, 'M.10,-.055 Q.26,-.09 .40,-.035', beak.rim);
    ctx.rotate(0.62 * open);
    this.fill(ctx, 'M.015,.10 Q.24,.17 .53,.07 Q.38,.28 .14,.26Z', beak.shade, beak.ink);
    ctx.restore();
    ctx.restore();
    ctx.restore();
  },

  alpaca(ctx, x, y, s, o = {}) {
    const p = this.palette(o.color ?? '#f0e6d2');
    const yHead = -1.30 - (o.stretch ?? 0) * 0.71;
    this.begin(ctx, x, y, s, o);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.44, 0.60);
      this.fill(ctx, 'M-.18,0 L.18,0 L.134,.50 Q.02,.63 -.16,.52Z', p.shade, p.ink);
      this.fill(ctx, 'M-.162,.42 L.136,.42 L.134,.50 Q.02,.63 -.16,.52Z', '#50434b');
      this.brush(ctx, 'M-.058,.45 L-.050,.54', '#e8d4bd', 0.016);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, yHead);
    ctx.scale(1, (0.30 - yHead) / 1.60);
    this.volume(ctx, 'M-.36,1.43 C-.46,1.09 -.28,.68 -.29,.29 Q-.34,-.05 .02,-.09 Q.33,-.13 .35,.21 C.35,.61 .18,1.04 .43,1.39 L.29,1.63 L-.26,1.62Z', p, -0.1, 1.58);
    this.brush(ctx, 'M-.22,.38 Q-.29,.67 -.18,.92', p.rim, 0.037);
    ctx.restore();

    this.volume(ctx, 'M-.97,.21 C-1.13,.01 -1.03,-.21 -.81,-.23 Q-.85,-.53 -.51,-.51 Q-.37,-.68 -.12,-.55 Q.16,-.67 .34,-.43 Q.61,-.56 .76,-.30 Q1.06,-.27 1.07,-.01 Q1.23,.19 1.02,.36 Q1.09,.66 .73,.72 Q.58,.97 .24,.85 Q-.03,.99 -.30,.86 Q-.58,.94 -.75,.72 Q-1.04,.70 -1.04,.44 Q-1.13,.28 -.97,.21Z', p, -0.64, 0.91);
    this.brush(ctx, 'M-.78,-.20 Q-.55,-.38 -.36,-.22 M-.50,-.04 Q-.28,-.21 -.10,-.02 M-.81,.33 Q-.59,.13 -.42,.30 M-.28,.38 Q-.07,.15 .13,.32 M.21,-.14 Q.44,-.29 .56,-.08 M.35,.47 Q.64,.32 .79,.45', p.shade, 0.027);
    this.brush(ctx, 'M-.84,-.08 Q-.71,-.22 -.61,-.18 M-.32,-.34 Q-.19,-.39 -.08,-.31 M-.37,.51 Q-.25,.43 -.15,.50 M.64,.04 Q.78,-.03 .85,.08', p.rim, 0.044);

    ctx.save();
    ctx.translate(0.02, yHead);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      this.volume(ctx, 'M.24,-.11 Q.24,-.49 .39,-.72 Q.59,-.76 .56,-.49 Q.54,-.21 .35,-.06Z', p, -0.76, -0.05);
      this.fill(ctx, 'M.35,-.27 Q.36,-.60 .46,-.61 Q.53,-.53 .41,-.29Z', '#c79892');
      ctx.restore();
    }
    this.volume(ctx, 'M-.41,-.31 C-.51,-.17 -.45,.34 -.11,.37 C.27,.43 .49,.20 .49,-.12 Q.41,-.36 .27,-.35 Q-.04,-.55 -.41,-.31Z', p, -0.45, 0.37);
    this.volume(ctx, 'M-.42,-.23 Q-.55,-.44 -.30,-.49 Q-.28,-.68 -.09,-.59 Q.14,-.70 .26,-.53 Q.50,-.53 .48,-.29 Q.32,-.13 .14,-.27 Q-.12,-.12 -.23,-.27Z', p, -0.60, -0.23);
    this.brush(ctx, 'M-.31,-.38 Q-.29,-.53 -.13,-.51 M.08,-.44 Q.21,-.53 .30,-.40', p.rim, 0.027);
    this.fill(ctx, 'M-.25,.02 Q-.04,-.10 .23,.01 C.42,.19 .24,.37 .02,.36 Q-.31,.40 -.33,.16Z', '#ffedda');
    this.eye(ctx, -0.21, -0.125, 0.10, o.mood, 0.09, '#7a6054');
    this.eye(ctx, 0.23, -0.125, 0.10, o.mood, 0.12, '#7a6054');
    this.oval(ctx, 0, 0.105, 0.067, 0.045, '#79595d');
    if ((o.mouthOpen ?? 0) > 0.06) {
      this.oval(ctx, 0, 0.218, 0.105, 0.109 * o.mouthOpen, '#5d3a4b');
      this.oval(ctx, 0, 0.23 + 0.02 * o.mouthOpen, 0.061, 0.040 * o.mouthOpen, '#d98d8b');
    } else {
      this.brush(ctx, o.mood === 'sad' ? 'M-.115,.25 Q0,.14 .12,.25' : 'M-.13,.19 Q0,.32 .13,.19', '#79595d', 0.027);
    }
    if (o.cap) {
      const cap = this.palette(o.cap);
      this.volume(ctx, 'M-.42,-.40 Q-.31,-.59 -.18,-.67 Q.13,-.80 .39,-.59 L.47,-.36 Q.07,-.29 -.42,-.40Z', cap, -0.71, -0.36);
      this.fill(ctx, 'M-.41,-.41 Q.06,-.44 .42,-.40 Q.81,-.34 .59,-.27 Q.29,-.27 -.41,-.35Z', cap.shade, cap.ink);
      this.brush(ctx, 'M-.29,-.52 Q-.10,-.68 .15,-.65', cap.rim, 0.027);
    }
    ctx.restore();
    ctx.restore();
  },

  dog(ctx, x, y, s, o = {}) {
    const p = this.palette(o.color ?? '#c98d5e');
    const ears = this.palette('#9a6250');
    this.begin(ctx, x, y, s, o);
    ctx.save();
    ctx.translate(-0.48, 0.45);
    ctx.rotate(((o.tailWag ?? 0) - 0.5) * 0.8);
    this.volume(ctx, 'M.11,.06 Q-.59,-.04 -.87,-.42 C-1.02,-.63 -.83,-.85 -.70,-.65 C-.46,-.35 -.27,-.26 .10,-.21Z', p, -0.75, 0.04);
    ctx.restore();
    this.volume(ctx, 'M-.72,.05 Q-.60,-.32 -.10,-.29 Q.54,-.43 .66,.26 Q.75,.73 .46,.83 Q.02,.98 -.46,.80 Q-.77,.64 -.72,.05Z', p, -0.35, 0.88);
    this.fill(ctx, 'M-.33,.13 C-.14,-.06 .22,-.09 .42,.18 Q.53,.56 .25,.72 Q-.10,.88 -.33,.55Z', '#f8dfc0');
    for (const side of [-1, 1]) {
      this.oval(ctx, side * 0.42, 0.75 - side * 0.036, 0.24, 0.17, p.shade, side * 0.15, p.ink);
      this.oval(ctx, side * 0.42 + 0.035, 0.76 - side * 0.036, 0.16, 0.10, p.light);
    }
    this.fill(ctx, 'M-.60,-.15 Q-.05,-.07 .59,-.25 L.59,-.07 Q.02,.16 -.60,.015Z', '#855666', '#402e3f');
    this.oval(ctx, 0.17, 0.05, 0.10, 0.11, '#ffd68c', 0, '#503045');

    this.volume(ctx, 'M-.51,-.93 C-.13,-1.26 .43,-1.19 .61,-.84 Q.66,-.72 .59,-.58 Q.89,-.55 .93,-.33 C.95,-.06 .64,.0 .28,.03 Q-.18,.12 -.44,-.13 C-.65,-.38 -.72,-.71 -.51,-.93Z', p, -1.12, 0.08);
    this.fill(ctx, 'M-.06,-1.06 Q.15,-1.12 .24,-.96 Q.13,-.74 .30,-.60 Q.43,-.54 .65,-.61 Q.89,-.55 .93,-.35 Q.86,-.06 .45,-.03 Q.08,.02 -.12,-.13 Q-.35,-.30 -.17,-.50 Q.02,-.63 -.06,-1.06Z', '#f9e2c4');
    this.volume(ctx, 'M-.56,-.98 C-.82,-.88 -.87,-.69 -.89,-.35 Q-.91,-.03 -.66,.01 C-.37,.08 -.32,-.26 -.37,-.45 Q-.39,-.79 -.23,-.87 Q-.34,-1.03 -.56,-.98Z', ears, -1.0, 0.06);
    this.brush(ctx, 'M-.66,-.80 Q-.79,-.65 -.77,-.42', ears.rim, 0.038);
    this.brush(ctx, 'M-.08,-1.05 Q.14,-1.12 .36,-1.015', p.rim, 0.033);
    this.eye(ctx, 0.05, -0.68, 0.153, o.mood, 0.22, '#745451');
    this.eye(ctx, 0.48, -0.71, 0.115, o.mood, 0.22, '#745451');
    this.oval(ctx, 0.73, -0.42, 0.18, 0.12, '#3f3041', 0.09);
    this.oval(ctx, 0.68, -0.465, 0.086, 0.030, '#ab7f86', 0.09);
    this.cheek(ctx, 0.14, -0.43, 0.13);
    this.brush(ctx, o.mood === 'sad' ? 'M.27,-.22 Q.50,-.37 .69,-.20' :
      'M.72,-.34 Q.56,-.19 .37,-.24 Q.28,-.27 .23,-.29', '#67434c', 0.034);
    if (o.mood === 'happy') {
      this.fill(ctx, 'M.39,-.23 Q.51,-.21 .64,-.27 Q.67,-.04 .53,-.05 Q.42,-.02 .39,-.23Z', '#df8790', '#5a3445');
      this.brush(ctx, 'M.52,-.19 L.54,-.10', '#b45973', 0.019);
    }
    if (o.outfit === 'dj') {
      this.brush(ctx, 'M-.65,-.53 C-.86,-1.38 .38,-1.55 .64,-.80', '#2c273d', 0.11);
      this.brush(ctx, 'M-.62,-.63 C-.67,-1.35 .30,-1.47 .60,-.85', '#a3b2d5', 0.029);
      const cap = this.palette('#b95272');
      this.volume(ctx, 'M-.52,-1.01 Q-.40,-1.44 .04,-1.40 Q.39,-1.37 .54,-1.08 L.43,-.97 Q0,-1.05 -.52,-1.01Z', cap, -1.40, -0.98);
      this.fill(ctx, 'M-.54,-1.07 Q-.84,-1.05 -.96,-.99 Q-.95,-.88 -.58,-.95 L-.23,-.99Z', cap.shade, cap.ink);
      this.oval(ctx, -0.65, -0.49, 0.19, 0.25, '#34314b', -0.14, '#181c38');
      this.oval(ctx, -0.667, -0.51, 0.13, 0.17, '#817ba5', -0.14);
      this.oval(ctx, -0.67, -0.52, 0.053, 0.067, '#e8abd0');
    }
    ctx.restore();
  },

  conductorDog(ctx, x, y, size, armAngle, beat) {
    const coat = this.palette('#394254');
    const fur = this.palette('#c59069');
    const ears = this.palette('#986653');
    this.begin(ctx, x, y, size, { rotate: Math.sin(beat * Math.PI) * 0.03 });
    ctx.save();
    ctx.translate(-0.74, 0.52);
    ctx.rotate(Math.sin(beat * Math.PI * 2) * 0.25);
    this.volume(ctx, 'M.05,.12 Q-.42,-.01 -.53,-.42 Q-.57,-.65 -.38,-.57 Q-.26,-.52 -.27,-.34 Q-.19,-.17 .16,-.10Z', fur, -0.6, 0.14);
    ctx.restore();
    this.volume(ctx, 'M-.72,.01 C-.55,-.17 -.31,-.22 .03,-.21 C.44,-.26 .86,-.07 1.00,.26 L.84,.89 L.50,1.51 L.10,1.09 L-.36,1.58 L-.69,1.03 Q-1.2,.56 -.72,.01Z', coat, -0.2, 1.52);
    this.fill(ctx, 'M-.31,-.24 Q0,-.37 .35,-.21 L.25,-.02 Q0,.07 -.28,-.055Z', '#f0e3d5', coat.ink);
    this.brush(ctx, 'M-.68,.12 Q-.52,.05 -.18,.10 M.08,.09 Q.41,.02 .69,.15 M.03,.12 L.08,.86', coat.rim, 0.030);
    this.volume(ctx, 'M-.65,-.74 C-.66,-1.11 -.45,-1.39 -.05,-1.39 Q.24,-1.50 .49,-1.23 Q.70,-1.00 .65,-.71 Q.60,-.35 .24,-.25 C-.10,-.14 -.58,-.31 -.65,-.74Z', fur, -1.40, -0.24);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      this.volume(ctx, 'M.40,-1.20 Q.75,-1.26 .81,-.85 Q.89,-.50 .68,-.44 Q.46,-.40 .48,-.68 Q.51,-.90 .35,-1.12Z', ears, -1.2, -0.43);
      this.brush(ctx, 'M.56,-1.11 Q.74,-1.07 .74,-.84', ears.rim, 0.032);
      ctx.restore();
    }
    this.brush(ctx, 'M-.43,-.96 Q-.32,-1.21 -.10,-1.26 M-.26,-.45 Q.03,-.31 .28,-.47', fur.rim, 0.033);
    ctx.translate(0.67, 0.07);
    ctx.rotate(armAngle);
    this.volume(ctx, 'M-.10,.11 Q.10,-.24 .45,-.31 L.55,-.51 L.73,-.42 Q.68,-.12 .39,.025 L.00,.22Z', coat, -0.52, 0.20);
    this.fill(ctx, 'M.48,-.38 L.61,-.52 L.77,-.41 L.66,-.27Z', '#eee2d6', coat.ink);
    this.oval(ctx, 0.69, -0.49, 0.147, 0.133, fur.light, -0.34, fur.ink);
    this.brush(ctx, 'M.72,-.54 L1.28,-1.02', '#f7e4bf', 0.052);
    ctx.restore();
  },

  penguin(ctx, x, y, s, o = {}) {
    const p = this.palette(o.color ?? '#34475b');
    const beak = this.palette('#eea44d');
    const steps = o.legPhase ?? 0;
    this.begin(ctx, x, y, s, o);

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.31 - steps * 0.12, 0.76 + side * steps * 0.05);
      ctx.scale(side, 1);
      this.volume(ctx, 'M-.21,.00 C-.11,-.14 .11,-.06 .23,.02 Q.44,.13 .29,.24 Q.11,.33 -.22,.24 Q-.34,.16 -.21,.00Z', beak, -0.03, 0.32);
      this.brush(ctx, 'M.12,.15 L.18,.23 M.22,.13 L.26,.20', beak.ink, 0.018);
      ctx.restore();
    }

    this.volume(ctx, 'M-.07,-.93 Q.16,-1.01 .31,-.83 Q.63,-.75 .68,-.38 Q.70,-.14 .78,.13 Q.87,.61 .59,.82 Q.34,1.02 .02,.95 Q-.47,.97 -.68,.72 Q-.87,.49 -.71,.02 C-.67,-.34 -.69,-.68 -.44,-.85 Q-.32,-.98 -.07,-.93Z', p, -0.94, 0.95);
    this.fill(ctx, 'M0,-.48 C.15,-.69 .45,-.57 .50,-.29 Q.47,-.12 .61,.19 C.77,.65 .42,.84 .04,.84 C-.37,.87 -.72,.67 -.58,.22 Q-.43,-.08 -.50,-.25 C-.55,-.60 -.16,-.67 0,-.48Z', this.light(ctx, this.palette('#eee6d9'), -0.57, 0.86));
    this.brush(ctx, 'M-.53,-.51 Q-.43,-.75 -.18,-.82', p.rim, 0.039);

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 0.59, -0.18);
      ctx.scale(side, 1);
      ctx.rotate(o.wingUp ? -2.18 : -0.48);
      this.volume(ctx, 'M-.08,-.15 Q.15,-.14 .26,.16 Q.36,.48 .11,.79 Q-.06,.80 -.20,.34 Q-.26,.01 -.08,-.15Z', p, -0.16, 0.78);
      this.brush(ctx, 'M.08,.01 Q.24,.31 .14,.57', p.rim, 0.025);
      ctx.restore();
    }
    this.eye(ctx, -0.27, -0.37, 0.135, o.mood, 0.12, '#547888');
    this.eye(ctx, 0.27, -0.37, 0.135, o.mood, 0.12, '#547888');
    this.cheek(ctx, -0.43, -0.15, 0.12);
    this.cheek(ctx, 0.43, -0.15, 0.12);
    this.volume(ctx, 'M-.21,-.23 Q0,-.33 .21,-.23 Q.16,-.04 0,.04 Q-.13,0 -.21,-.23Z', beak, -0.28, 0.04);
    this.brush(ctx, 'M-.15,-.17 Q0,-.105 .15,-.17', beak.shade, 0.024);
    ctx.restore();
  },

  monk(ctx, x, y, s, o = {}) {
    const skin = this.palette(o.color ?? '#f2c9a0');
    const robe = this.palette('#d97639');
    this.begin(ctx, x, y, s, o);
    this.volume(ctx, 'M-.90,.85 C-1.05,.72 -.92,.58 -.73,.54 Q-.73,-.03 -.34,-.25 Q0,-.45 .39,-.23 C.72,-.00 .76,.35 .79,.57 Q1.06,.65 .91,.89 Q.72,1.04 0,.95 Q-.73,1.08 -.90,.85Z', robe, -0.38, 1.0);
    this.fill(ctx, 'M-.38,-.24 Q-.22,-.30 -.03,-.28 Q-.24,.13 -.17,.28 Q.03,.56 .57,.65 L.43,.86 Q-.21,.75 -.45,.40 Q-.61,.18 -.38,-.24Z', '#9d4d46', robe.ink);
    this.brush(ctx, 'M-.37,-.16 C-.59,.28 -.41,.43 .07,.65 M-.79,.71 Q-.51,.82 -.18,.81 M.16,.84 Q.60,.87 .86,.73 M.45,.18 Q.55,.37 .62,.39', robe.rim, 0.031);
    this.oval(ctx, 0.11, 0.48, 0.29, 0.11, skin.base, 0.08, skin.ink);
    this.oval(ctx, -0.08, 0.39, 0.30, 0.13, skin.light, -0.10, skin.ink);
    this.brush(ctx, 'M-.18,.40 Q-.08,.43 .05,.41 M-.13,.45 L.03,.46', skin.shade, 0.022);

    this.oval(ctx, -0.51, -0.65, 0.16, 0.24, skin.shade, -0.2, skin.ink);
    this.oval(ctx, 0.51, -0.65, 0.16, 0.24, skin.shade, 0.2, skin.ink);
    this.volume(ctx, 'M-.55,-.65 Q-.65,-.99 -.44,-1.19 C-.21,-1.42 .29,-1.36 .50,-1.09 Q.63,-.87 .58,-.58 Q.54,-.23 .20,-.15 Q-.09,-.10 -.33,-.24 Q-.59,-.35 -.55,-.65Z', skin, -1.34, -0.14);
    this.brush(ctx, 'M-.41,-1.06 Q-.32,-1.23 -.08,-1.24', skin.rim, 0.037);
    this.cheek(ctx, -0.37, -0.51, 0.145);
    this.cheek(ctx, 0.38, -0.51, 0.145);
    this.brush(ctx, o.mood === 'sad' ? 'M-.37,-.73 Q-.23,-.68 -.084,-.72 M.086,-.72 Q.25,-.68 .37,-.73' :
      'M-.40,-.75 Q-.24,-.56 -.10,-.74 M.10,-.74 Q.25,-.56 .40,-.75', '#5f424b', 0.039);
    this.oval(ctx, 0.005, -0.55, 0.099, 0.071, skin.shade);
    this.oval(ctx, -0.015, -0.58, 0.073, 0.042, skin.light);
    const open = Math.min(1, Math.max(0, o.mouthOpen ?? 0));
    if (open > 0.06) {
      this.oval(ctx, 0, -0.40, 0.14 + open * 0.10, 0.197 * open, '#633141');
      this.oval(ctx, 0, -0.40 + open * 0.079, 0.126 * open, 0.080 * open, '#da8784');
    } else {
      this.brush(ctx, 'M-.18,-.44 Q0,-.26 .18,-.44', '#794b50', 0.034);
    }
    for (let i = -3; i <= 3; i++) {
      const beadX = i * 0.109;
      const beadY = 0.25 - Math.abs(i) * 0.049;
      this.oval(ctx, beadX, beadY, 0.059, 0.062, '#744751', 0, '#532f40');
      this.oval(ctx, beadX - 0.016, beadY - 0.017, 0.018, 0.016, '#ecb690');
    }
    ctx.restore();
  },

  glove(ctx, x, y, size, angle, color) {
    const p = this.palette(color);
    this.begin(ctx, x, y, size, { rotate: angle });
    this.volume(ctx, 'M-.86,-.49 L-.37,-.44 C-.20,-.79 .40,-.91 .66,-.63 Q.95,-.47 .87,.03 Q.84,.51 .39,.60 Q.07,.72 -.15,.53 L-.84,.49Z', p, -0.80, 0.66);
    this.fill(ctx, 'M-.89,-.49 L-.47,-.48 L-.44,.55 L-.88,.53Z', p.shade, p.ink);
    this.fill(ctx, 'M-.28,.31 C-.19,-.07 .12,-.19 .24,.02 Q.35,.28 .30,.53 Q.10,.65 -.13,.53Z', p.base, p.ink);
    this.brush(ctx, 'M-.17,-.43 Q.21,-.72 .58,-.48 M.49,.36 Q.66,.28 .70,.11', p.rim, 0.054);
    this.brush(ctx, 'M-.72,-.31 L-.73,.32', p.light, 0.080);
    ctx.restore();
  },

  robot(ctx, x, y, duration, fill, mood) {
    const steel = this.palette('#a5bfbe');
    const housing = this.palette('#577481');
    const lamp = fill >= 1.05 ? '#f5987d' : fill >= 1 ? '#b8f391' : '#7eb6c0';
    this.begin(ctx, x, y, 1, {});
    ctx.scale(52 + duration * 14, 64 + duration * 16);
    this.volume(ctx, 'M-.48,.37 L.48,.37 Q.59,.42 .51,.52 Q.49,.60 .38,.60 L-.40,.60 Q-.57,.54 -.55,.46Z', housing, 0.37, 0.60);
    for (const side of [-1, 1]) {
      this.oval(ctx, side * 0.34, 0.51, 0.117, 0.095, '#273845', 0, '#302c38');
      this.oval(ctx, side * 0.34, 0.51, 0.066, 0.056, '#84989c', 0, '#403c4d');
      this.oval(ctx, side * 0.34, 0.51, 0.023, 0.020, '#303b47');
    }
    this.brush(ctx, 'M-.29,.58 L.28,.58 M-.25,.48 L.25,.48', '#ced9d1', 0.012);
    this.volume(ctx, 'M-.41,-.48 Q-.49,-.40 -.47,-.22 L-.44,.31 Q-.43,.45 -.29,.47 L.28,.47 Q.45,.44 .46,.26 L.47,-.28 Q.46,-.48 .30,-.48Z', steel, -0.48, 0.46);
    this.fill(ctx, 'M-.42,-.38 Q-.33,-.48 -.27,-.43 L.29,-.43 Q.39,-.39 .41,-.34 L.40,-.23 L-.42,-.23Z', '#f3f2d2');
    this.brush(ctx, 'M-.39,-.24 L.39,-.24 M-.43,.367 L.40,.367', '#5c7280', 0.021);
    this.fill(ctx, 'M-.33,-.337 Q0,-.38 .33,-.337 L.33,-.125 Q0,-.088 -.33,-.125Z', '#2e4755', '#394651');
    this.brush(ctx, 'M-.29,-.321 Q0,-.35 .29,-.318', '#98d3ce', 0.019);
    for (const side of [-1, 1]) {
      this.oval(ctx, side * 0.164, -0.221, 0.046, mood === 'sad' ? 0.016 : 0.047, '#bff3c3');
      this.oval(ctx, side * 0.37, 0.285, 0.037, 0.032, '#e1e5ce', 0, '#4b6772');
    }
    this.brush(ctx, mood === 'happy' ? 'M-.085,-.177 Q0,-.114 .085,-.177' :
      mood === 'sad' ? 'M-.083,-.145 Q0,-.204 .083,-.145' :
      'M-.047,-.167 L.047,-.167', '#b6dcaa', 0.016);

    this.fill(ctx, 'M-.30,-.053 L.30,-.053 L.30,.325 L-.30,.325Z', '#293e4f', '#4d6374');
    const height = Math.max(0, Math.min(1, fill)) * 0.306;
    if (height > 0) {
      const fluid = ctx.createLinearGradient(0, 0.303, 0, -0.004);
      fluid.addColorStop(0, '#db9958');
      fluid.addColorStop(1, fill >= 1.05 ? '#ec7369' : '#bbec9c');
      ctx.fillStyle = fluid;
      ctx.fillRect(-0.254, 0.303 - height, 0.508, height);
      ctx.fillStyle = '#fff3c7';
      ctx.fillRect(-0.254, 0.303 - height, 0.508, Math.min(height, 0.015));
    }
    this.brush(ctx, 'M-.254,.069 L-.165,.069 M-.254,.147 L-.165,.147 M-.254,.225 L-.165,.225', '#d3ead49c', 0.015);
    this.brush(ctx, 'M.247,.022 L.247,.289', '#edfae574', 0.024);
    this.brush(ctx, 'M0,-.485 L.06,-.63 L.13,-.65', '#334958', 0.043);
    if (fill >= 1) this.oval(ctx, 0.143, -0.651, 0.155, 0.12, fill >= 1.05 ? '#f5987d44' : '#b8f39144');
    this.oval(ctx, 0.143, -0.651, 0.097, 0.076, lamp, 0, '#475a64');
    this.oval(ctx, 0.116, -0.682, 0.033, 0.023, '#edffe2');
    ctx.restore();
  }
};
