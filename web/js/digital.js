/* デジタル時計 10種 */
(() => {
  const { el, text, put, attr, uid, kanji } = WW;
  const add = (id, name, pal, size, build) =>
    WW.designs.push({ id, name, kind: 'digital', pal, size: typeof size === 'function' ? size : () => size, build });
  const FG = 'var(--fg)', SUB = 'var(--sub)', AC = 'var(--ac)', FACE = 'var(--face)';

  /* 桁ごとに固定位置へ置く。数字の幅が違う書体でも揺れない */
  const slots = (parent, xs, y, size, font, fill, extra) => {
    const ns = xs.map((x) => text(parent, x, y, '', size, font, fill, extra));
    return (str) => ns.forEach((n, i) => put(n, str[i] === ' ' ? '' : str[i]));
  };

  /* 1. モノリス */
  add('monolith', 'モノリス', ['#e8eaec', '#f6f7f8', '#1b2430', '#76808b', '#d9532f'], (o) => o.sec ? [850, 340, -10.5, 9] : [700, 340, 0, 9], (svg) => {
    const f = { 'font-weight': 600 };
    const big = slots(svg, [90, 232, 468, 610], 220, 236, 'Outfit', FG, f);
    for (const y of [104, 188]) el('circle', { cx: 350, cy: y, r: 17, fill: FG }, svg);
    const wide = svg.viewBox.baseVal.width > 800;
    const sec = wide ? slots(svg, [728, 778], 220, 82, 'Outfit', AC, f) : null;
    const line = text(svg, wide ? 414.5 : 350, 306, '', 34, 'Outfit', SUB, { ...f, 'letter-spacing': 3 });
    return (t) => { big(t.hh + t.mm); sec && sec(t.ss); put(line, t.line); };
  });

  /* 2. パタパタ */
  add('flap', 'パタパタ', ['#17181a', '#292b2f', '#f3efe6', '#8d8b85', '#f0b429'], (o) => [o.sec ? 860 : 580, 360], (svg, o) => {
    const top = uid(), bot = uid(), defs = el('defs', {}, svg);
    el('rect', { x: 0, y: 0, width: 260, height: 129 }, el('clipPath', { id: top }, defs));
    el('rect', { x: 0, y: 131, width: 260, height: 129 }, el('clipPath', { id: bot }, defs));
    const half = (g, clip) => {
      const outer = el('g', {}, g), c = el('g', { 'clip-path': `url(#${clip})` }, outer);
      el('rect', { width: 260, height: 260, rx: 18, fill: FACE }, c);
      const n = text(c, 130, 215, '', 238, 'Barlow Condensed', FG, { 'font-weight': 700 });
      if (clip === bot) el('rect', { y: 131, width: 260, height: 129, fill: '#000', opacity: 0.14 }, c);
      outer.style.transformOrigin = '130px 150px';
      return { outer, n };
    };
    const card = (x) => {
      const g = el('g', { transform: `translate(${x} 20)` }, svg);
      const a = half(g, top), b = half(g, bot), fa = half(g, top), fb = half(g, bot);
      fa.outer.style.display = fb.outer.style.display = 'none';
      let cur = null;
      return (v) => {
        if (v === cur) return;
        const old = cur; cur = v;
        put(a.n, v);
        if (old === null || o.thumb || !a.outer.animate) { put(b.n, v); return; }
        put(fa.n, old); put(fb.n, v);
        fa.outer.style.display = ''; fb.outer.style.display = 'none';
        fa.outer.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: 190, easing: 'ease-in' }).onfinish = () => {
          fa.outer.style.display = 'none'; fb.outer.style.display = '';
          fb.outer.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 190, easing: 'ease-out' }).onfinish = () => {
            put(b.n, cur); fb.outer.style.display = 'none';
          };
        };
      };
    };
    const cards = (o.sec ? [20, 300, 580] : [20, 300]).map(card);
    const line = text(svg, o.sec ? 430 : 290, 334, '', 34, 'Barlow Condensed', SUB, { 'font-weight': 500, 'letter-spacing': 4 });
    return (t) => { cards[0](t.hh.trim()); cards[1](t.mm); cards[2] && cards[2](t.ss); put(line, t.line); };
  });

  /* 3. 液晶（7セグメント） */
  const SEG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
  const POLY = [
    '14,0 96,0 80,20 30,20', '100,5 110,16 110,92 100,100 88,90 88,24', '100,104 110,112 110,188 100,199 88,180 88,114',
    '14,204 96,204 80,184 30,184', '10,104 22,114 22,180 10,199 0,188 0,112', '10,5 22,24 22,90 10,100 0,92 0,16',
    '14,102 28,92 82,92 96,102 82,112 28,112'];
  add('lcd', '液晶', ['#a9b59b', '#b6c1a8', '#1d251c', '#59654f', '#1d251c'], (o) => [o.sec ? 850 : 690, 370], (svg, o) => {
    const root = el('g', { transform: 'translate(74 84) skewX(-6)' }, svg);
    const digit = (x, y, k) => {
      const g = el('g', { transform: `translate(${x} ${y}) scale(${k})` }, root);
      const ps = POLY.map((points) => el('polygon', { points, fill: FG }, g));
      return (c) => ps.forEach((p, i) => attr(p, 'opacity', c !== ' ' && SEG[+c][i] === '1' ? 1 : 0.06));
    };
    const big = [0, 134, 320, 454].map((x) => digit(x, 0, 1));
    const sm = o.sec ? [606, 676].map((x) => digit(x, 98, 0.52)) : [];
    for (const y of [62, 128]) el('rect', { x: 270, y, width: 22, height: 22, fill: FG }, root);
    const cx = o.sec ? 425 : 345;
    const days = o.date ? ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d, i) =>
      text(svg, cx + (i - 3) * 84, 50, d, 30, 'Barlow Condensed', FG, { 'font-weight': 700, 'letter-spacing': 2 })) : [];
    const line = text(svg, cx, 344, '', 32, 'Barlow Condensed', FG, { 'font-weight': 500, 'letter-spacing': 4 });
    return (t) => {
      [...(t.hh + t.mm)].forEach((c, i) => big[i](c));
      sm.forEach((f, i) => f(t.ss[i]));
      days.forEach((n, i) => attr(n, 'opacity', i === t.w ? 1 : 0.16));
      put(line, t.line.replace(/ .$/, ''));
    };
  });

  /* 4. ニキシー管 */
  add('nixie', 'ニキシー管', ['#0c0806', '#1a110c', '#ff9b45', '#7d5237', '#ffe0ae'], (o) => o.sec ? [960, 380, -11, 3] : [660, 380, -17, 3], (svg, o) => {
    const defs = el('defs', {}, svg), gl = uid(), mesh = uid();
    const f = el('filter', { id: gl, x: '-60%', y: '-40%', width: '220%', height: '180%' }, defs);
    el('feGaussianBlur', { stdDeviation: 11 }, f);
    const p = el('pattern', { id: mesh, width: 9, height: 9, patternUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: 'M0 0H9M0 0V9', stroke: SUB, 'stroke-width': 0.7, fill: 'none', opacity: 0.4 }, p);
    const tube = (x) => {
      const g = el('g', { transform: `translate(${x} 24)` }, svg);
      const shape = 'M8 262V64Q8 8 64 4Q120 8 120 64V262Z';
      el('path', { d: shape, fill: FACE, stroke: SUB, 'stroke-width': 2 }, g);
      el('path', { d: shape, fill: `url(#${mesh})` }, g);
      el('rect', { x: 2, y: 262, width: 124, height: 24, rx: 5, fill: SUB, opacity: 0.55 }, g);
      const o1 = { 'font-weight': 400 };
      text(g, 64, 208, '8', 176, 'Nixie One', SUB, { ...o1, opacity: 0.22 });
      const ns = [
        text(g, 64, 208, '', 176, 'Nixie One', FG, { ...o1, filter: `url(#${gl})`, stroke: FG, 'stroke-width': 7 }),
        text(g, 64, 208, '', 176, 'Nixie One', FG, { ...o1, stroke: FG, 'stroke-width': 5, 'stroke-linejoin': 'round' }),
        text(g, 64, 208, '', 176, 'Nixie One', AC, o1)];
      el('path', { d: 'M24 230V72Q24 34 46 24', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none', opacity: 0.1 }, g);
      return (c) => ns.forEach((n) => put(n, c === ' ' ? '' : c));
    };
    const xs = o.sec ? [24, 162, 336, 474, 648, 786] : [24, 162, 336, 474];
    const ts = xs.map(tube);
    for (const x of o.sec ? [313, 625] : [313]) for (const y of [128, 206]) {
      el('circle', { cx: x, cy: y, r: 9, fill: FG, filter: `url(#${gl})` }, svg);
      el('circle', { cx: x, cy: y, r: 6, fill: FG }, svg);
    }
    const line = text(svg, o.sec ? 469 : 313, 358, '', 28, 'Jost', SUB, { 'letter-spacing': 5 });
    return (t) => { [...(t.hh + t.mm + t.ss)].forEach((c, i) => ts[i] && ts[i](c)); put(line, t.line); };
  });

  /* 5. 電光ドット */
  const F57 = ['0e11131519110e', '040c040404040e', '0e11010204081f', '1f02040201110e', '02060a121f0202', '1f101e0101110e', '0608101e11110e', '1f010204080808', '0e11110e11110e', '0e11110f01020c']
    .map((h) => h.match(/../g).map((x) => parseInt(x, 16)));
  add('dots', '電光ドット', ['#070907', '#0e120f', '#ffb52e', '#5c5a4a', '#ff5a36'], (o) => [840, o.sec ? 330 : 290, 0, 5], (svg, o) => {
    const P = 30, X = 30, dot = (c, r) => el('circle', { cx: X + c * P, cy: 36 + r * P, r: 11.5, fill: FG }, svg);
    const digit = (c0) => {
      const ds = []; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) ds.push([dot(c0 + c, r), r, c]);
      return (ch) => ds.forEach(([n, r, c]) => attr(n, 'opacity', ch !== ' ' && F57[+ch][r] >> (4 - c) & 1 ? 1 : 0.07));
    };
    const ds = [0, 6, 16, 22].map(digit);
    for (const r of [2, 4]) dot(13, r);
    const bar = o.sec ? [...Array(60)].map((_, i) => el('circle', { cx: 30 + i * 13.2, cy: 262, r: 4.6, fill: AC }, svg)) : [];
    const line = text(svg, 420, o.sec ? 314 : 276, '', 30, 'Barlow Condensed', SUB, { 'font-weight': 500, 'letter-spacing': 6 });
    return (t) => {
      [...(t.hh + t.mm)].forEach((c, i) => ds[i](c));
      bar.forEach((n, i) => attr(n, 'opacity', i <= t.s ? 1 : 0.13));
      put(line, t.line);
    };
  });

  /* 6. 縦書き */
  add('tategaki', '縦書き', ['#efe9dc', '#f7f2e7', '#26211c', '#8a7f70', '#b8321f'], (o) => [o.sec ? 560 : 450, 560, 6, -4], (svg, o) => {
    const col = (x, y, size, step, fill = FG, font = 'Shippori Mincho') => {
      const ns = [...Array(9)].map((_, i) => text(svg, x, y + i * step, '', size, font, fill, { 'font-weight': 600 }));
      return (s) => ns.forEach((n, i) => put(n, s[i] || ''));
    };
    const W = o.sec ? 560 : 450;
    const h = col(W - 80, 116, 98, 102), m = col(W - 200, 116, 98, 102);
    const s = o.sec ? col(W - 306, 86, 60, 66, SUB) : null;
    const d = o.date ? col(74, 74, 31, 38, SUB) : null;
    if (o.date) el('rect', { x: 46, y: 460, width: 56, height: 56, rx: 7, fill: AC }, svg);
    const w = o.date ? text(svg, 74, 501, '', 38, 'Shippori Mincho', FACE, { 'font-weight': 600 }) : null;
    return (t) => {
      h(o.h24 ? kanji(t.H) + '時' : (t.pm ? '午後' : '午前') + kanji(t.h12) + '時');
      m(kanji(t.m) + '分'); s && s(kanji(t.s) + '秒');
      if (d) { d(kanji(t.mo) + '月' + kanji(t.d) + '日'); put(w, t.wd); }
    };
  });

  /* 7. 輪郭: 分の数字が、秒とともに下から満ちていく */
  add('outline', '輪郭', ['#1c3d5a', '#17334c', '#f4efe3', '#8fabc0', '#ff8a5b'], [880, 500, 2.5, -4.5], (svg, o) => {
    const clip = uid(), r = el('rect', { x: 430, y: 0, width: 450, height: 400 }, el('clipPath', { id: clip }, el('defs', {}, svg)));
    const h = slots(svg, [130, 324], 398, 430, 'Anton', FG);
    const g = el('g', { 'clip-path': `url(#${clip})` }, svg);
    const fill = slots(g, [556, 750], 398, 430, 'Anton', AC);
    const m = slots(svg, [556, 750], 398, 430, 'Anton', 'none', { stroke: FG, 'stroke-width': 5, 'stroke-linejoin': 'round' });
    const line = text(svg, 440, 468, '', 36, 'Barlow Condensed', SUB, { 'font-weight': 500, 'letter-spacing': 6 });
    const T = 26, B = 402;
    return (t) => {
      h(t.hh); m(t.mm); fill(t.mm); put(line, t.line);
      attr(r, 'y', o.sec ? (B - (B - T) * t.sf / 60).toFixed(1) : B);
    };
  });

  /* 8. ことば時計: 36文字だけで全時刻を読める */
  const WORDS = '只今午前後零十一二三四五六七八九時二三四五十一二三四五六七八九分丁度です';
  add('kotoba', 'ことば時計', ['#101418', '#181e24', '#f5e9c8', '#59636d', '#e8a33d'], (o) => o.sec ? [560, 590, 1, 13] : [560, 560, 1, 4.5], (svg, o) => {
    const cells = [...WORDS].map((c, i) => text(svg, 65 + (i % 6) * 86, 92 + Math.floor(i / 6) * 86, c, 58, 'Zen Kaku Gothic New', FG, { 'font-weight': 700 }));
    const bar = o.sec ? [...Array(60)].map((_, i) => el('rect', { x: 36 + i * 8.24, y: 562, width: 3.6, height: 12, fill: AC }, svg)) : [];
    return (t) => {
      const on = new Set([0, 1, 2, t.pm ? 4 : 3, 16, 34, 35]);
      if (t.h12 === 0) on.add(5);
      else if (t.h12 >= 10) { on.add(6); if (t.h12 === 11) on.add(7); }
      else on.add(6 + t.h12);
      if (t.m === 0) { on.add(32); on.add(33); }
      else {
        const a = Math.floor(t.m / 10), b = t.m % 10;
        if (a) on.add(21); if (a > 1) on.add(15 + a);
        if (b) on.add(21 + b);
        on.add(31);
      }
      cells.forEach((n, i) => { attr(n, 'opacity', on.has(i) ? 1 : 0.13); });
      bar.forEach((n, i) => attr(n, 'opacity', i <= t.s ? 1 : 0.18));
    };
  });

  /* 9. テープ: 目盛りが中央線を流れていく */
  add('tape', 'テープ', ['#23201d', '#2d2925', '#f1e6d2', '#9b8d78', '#ff6b4a'], (o) => [840, o.sec ? 520 : 420, 0, -8], (svg, o) => {
    const row = (y, h, size, pitch, mod, lab) => {
      const K = Math.ceil(420 / pitch) + 1, g = el('g', { 'clip-path': `url(#${clip})` }, svg);
      el('rect', { x: 0, y, width: 840, height: h, rx: 10, fill: FACE }, under);
      const items = [];
      for (let i = -K; i <= K; i++) items.push([i,
        text(g, 0, y + h / 2 + size * 0.36, '', size, 'Barlow Condensed', FG, { 'font-weight': 700 }),
        el('path', { d: `M0 ${y + 8}v14M0 ${y + h - 22}v14`, stroke: SUB, 'stroke-width': 3 }, g)]);
      return (v) => {
        const b = Math.floor(v), f = v - b;
        for (const [i, n, k] of items) {
          /* 数字は目盛りと目盛りの間に置く。中央線は必ず現在の値の区画にある */
          const e = 420 + (i - f) * pitch, x = e + pitch / 2, fade = Math.max(0, 1 - Math.abs(x - 420) / 410);
          put(n, lab((b + i + mod * 4) % mod));
          attr(n, 'transform', `translate(${x.toFixed(1)} 0)`); attr(k, 'transform', `translate(${e.toFixed(1)} 0)`);
          attr(n, 'opacity', i === 0 ? 1 : (fade * 0.42).toFixed(2)); attr(k, 'opacity', fade.toFixed(2));
        }
      };
    };
    const under = el('g', {}, svg), clip = uid();
    el('rect', { x: 0, y: 0, width: 840, height: 520 }, el('clipPath', { id: clip }, el('defs', {}, svg)));
    const h = row(20, 170, 138, 230, 24, (n) => o.h24 ? WW.p2(n) : String(n % 12 || 12));
    const m = row(206, 130, 100, 170, 60, WW.p2);
    const s = o.sec ? row(352, 84, 54, 110, 60, WW.p2) : null;
    const end = o.sec ? 446 : 346;
    el('path', { d: `M420 20V${end}`, stroke: AC, 'stroke-width': 4 }, under);
    el('path', { d: `M406 2h28l-14 18zM406 ${end + 8}h28l-14 -18z`, fill: AC }, svg);
    const line = text(svg, 420, end + 54, '', 34, 'Barlow Condensed', SUB, { 'font-weight': 500, 'letter-spacing': 5 });
    return (t) => { h(t.H + t.m / 60); m(t.m + t.s / 60); s && s(t.sf); put(line, t.line); };
  });

  /* 10. 誌面 */
  add('serif', '誌面', ['#f1e4e1', '#f8efed', '#3a1420', '#9a6b74', '#a8324a'], [800, 450], (svg, o) => {
    const line = text(svg, 400, 62, '', 27, 'Bodoni Moda', SUB, { 'font-weight': 500, 'letter-spacing': 6 });
    el('path', { d: 'M40 90H760M40 96H760', stroke: FG, 'stroke-width': 1.6 }, svg);
    const f = { 'font-weight': 500 };
    const h = slots(svg, [120, 278], 350, 270, 'Bodoni Moda', FG, f);
    const m = slots(svg, [522, 680], 350, 270, 'Bodoni Moda', FG, f);
    el('path', { d: 'M400 124V384', stroke: AC, 'stroke-width': 2 }, svg);
    el('path', { d: 'M40 408H760', stroke: SUB, 'stroke-width': 1.2 }, svg);
    const p = o.sec ? el('rect', { x: 40, y: 405, width: 0, height: 6, fill: AC }, svg) : null;
    return (t) => { h(t.hh); m(t.mm); put(line, t.lineEn); p && attr(p, 'width', (t.sf * 12).toFixed(1)); };
  });
})();
