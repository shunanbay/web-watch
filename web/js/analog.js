/* アナログ時計 10種（すべて 400x400、中心 200,200） */
(() => {
  const { el, text, put, attr, rot, polar, uid, kanji } = WW;
  const FG = 'var(--fg)', SUB = 'var(--sub)', AC = 'var(--ac)', FACE = 'var(--face)', BG = 'var(--bg)';
  const add = (id, name, pal, build) => WW.designs.push({
    id, name, kind: 'analog', pal, size: () => [400, 400],
    build(svg, o) { el('circle', { cx: 200, cy: 200, r: 198, fill: FACE }, svg); return build(svg, o); },
  });

  const ticks = (p, n, r1, r2, w, color, skip, extra = {}) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      if (skip && i % skip === 0) continue;
      const a = i * 360 / n; d += `M${polar(a, r1)}L${polar(a, r2)}`;
    }
    return el('path', { d, stroke: color, 'stroke-width': w, fill: 'none', ...extra }, p);
  };
  const nums = (p, labels, r, size, font, fill, extra = {}, turn) => labels.forEach((s, i) => {
    if (s === '') return;
    const a = i * 360 / labels.length, [x, y] = polar(a, r);
    text(p, x, y, s, size, font, fill, { dy: '0.35em', ...(turn ? { transform: `rotate(${a} ${x} ${y})` } : {}), ...extra });
  });
  const hand = (p, d, fill, extra) => el('path', { d, fill, ...extra }, p);
  const ap = (o, t) => o.h24 ? '' : t.pm ? 'PM' : 'AM';
  const three = (o, h, m, s) => (t) => { rot(h, t.aH); rot(m, t.aM); s && rot(s, t.aS); };
  const H12 = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];

  /* 1. 造形: 細い線だけで読ませる */
  add('line', '造形', ['#e9e6df', '#f7f5f0', '#22252a', '#8b8c8a', '#e0a100'], (svg, o) => {
    ticks(svg, 60, 184, 172, 1.4, FG, 5); ticks(svg, 12, 184, 156, 2.2, FG);
    nums(svg, H12, 134, 27, 'Jost', FG, { 'font-weight': 400 });
    const d = text(svg, 200, 270, '', 17, 'Jost', SUB, { 'letter-spacing': 1.5 });
    const h = hand(svg, 'M197 214L198 104H202L203 214Z', FG), m = hand(svg, 'M197.6 218L198.6 38H201.4L202.4 218Z', FG);
    const s = o.sec ? el('g', {}, svg) : null;
    if (s) hand(s, 'M199.2 236L199.5 26H200.5L200.8 236Z', AC);
    el('circle', { cx: 200, cy: 200, r: 6, fill: o.sec ? AC : FG }, svg);
    const u = three(o, h, m, s);
    return (t) => { u(t); put(d, [ap(o, t), o.date ? `${t.d} ${t.enM.slice(0, 3)}` : ''].filter(Boolean).join('  ')); };
  });

  /* 2. 駅 */
  add('station', '駅', ['#2b3138', '#f4f5f3', '#15181b', '#8d959c', '#d6301f'], (svg, o) => {
    el('circle', { cx: 200, cy: 200, r: 193, fill: 'none', stroke: SUB, 'stroke-width': 8 }, svg);
    ticks(svg, 60, 182, 170, 5, FG, 5); ticks(svg, 12, 182, 140, 14, FG);
    const d = o.date ? text(svg, 200, 278, '', 20, 'Jost', SUB, { 'font-weight': 600 }) : null;
    const h = hand(svg, 'M190 238L192 88H208L210 238Z', FG), m = hand(svg, 'M192 240L194 30H206L208 240Z', FG);
    const s = o.sec ? el('g', {}, svg) : null;
    if (s) { hand(s, 'M198 250V92H202V250Z', AC); el('circle', { cx: 200, cy: 78, r: 13, fill: 'none', stroke: AC, 'stroke-width': 7 }, s); el('circle', { cx: 200, cy: 200, r: 8, fill: AC }, s); }
    const u = three(o, h, m, s);
    return (t) => { u(t); d && put(d, `${t.mo}/${t.d} ${t.wd}`); };
  });

  /* 3. 潜水 */
  add('diver', '潜水', ['#04131c', '#082433', '#d8f7e4', '#4f8296', '#ff8b2c'], (svg, o) => {
    el('circle', { cx: 200, cy: 200, r: 181, fill: 'none', stroke: BG, 'stroke-width': 34 }, svg);
    el('circle', { cx: 200, cy: 200, r: 163, fill: 'none', stroke: SUB, 'stroke-width': 2 }, svg);
    nums(svg, ['', '10', '20', '30', '40', '50'], 180, 21, 'Jost', FG, { 'font-weight': 600 }, true);
    ticks(svg, 12, 188, 173, 3.5, SUB, 2);
    hand(svg, 'M187 9H213L200 32Z', AC);
    el('circle', { cx: 200, cy: 200, r: 196.5, fill: 'none', stroke: SUB, 'stroke-width': 3 }, svg);
    ticks(svg, 60, 157, 150, 2, SUB, 5);
    for (let i = 1; i < 12; i++) {
      if (i === 3 && o.date) continue;
      if (i % 3) { const [cx, cy] = polar(i * 30, 134); el('circle', { cx, cy, r: 11.5, fill: FG }, svg); }
      else el('rect', { x: 193, y: 54, width: 14, height: 34, rx: 3, fill: FG, transform: `rotate(${i * 30} 200 200)` }, svg);
    }
    hand(svg, 'M182 54H218L200 88Z', FG);
    if (o.date) el('rect', { x: 306, y: 184, width: 42, height: 32, rx: 4, fill: FG }, svg);
    const d = o.date ? text(svg, 327, 200, '', 24, 'Jost', FACE, { 'font-weight': 600, dy: '0.35em' }) : null;
    const st = { stroke: FACE, 'stroke-width': 3, 'stroke-linejoin': 'round' };
    const h = hand(svg, 'M191 214V120L180 118L200 88L220 118L209 120V214Z', FG, st), m = hand(svg, 'M192 218V70L200 50L208 70V218Z', FG, st);
    const s = o.sec ? el('g', {}, svg) : null;
    if (s) { hand(s, 'M198.6 240V46H201.4V240Z', AC); el('circle', { cx: 200, cy: 92, r: 9, fill: AC }, s); }
    el('circle', { cx: 200, cy: 200, r: 9, fill: o.sec ? AC : SUB }, svg);
    const u = three(o, h, m, s);
    return (t) => { u(t); d && put(d, String(t.d)); };
  });

  /* 4. ローマ数字 */
  add('roman', 'ローマ数字', ['#2a1b17', '#f3ead8', '#1f2d4d', '#9c8b6e', '#9b2d23'], (svg, o) => {
    for (const r of [190, 172]) el('circle', { cx: 200, cy: 200, r, fill: 'none', stroke: FG, 'stroke-width': 1.4 }, svg);
    ticks(svg, 60, 190, 172, 1.4, FG, 5); ticks(svg, 12, 190, 172, 5, FG);
    nums(svg, ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], 144, 40, 'Bodoni Moda', FG, { 'font-weight': 500 }, true);
    el('circle', { cx: 200, cy: 200, r: 114, fill: 'none', stroke: SUB, 'stroke-width': 1 }, svg);
    const d = o.date ? text(svg, 200, 264, '', 16, 'Bodoni Moda', SUB, { 'font-weight': 500, 'letter-spacing': 1 }) : null;
    const breguet = (tip, ring, r) => {
      const g = el('g', {}, svg);
      hand(g, `M197.4 222L198 ${ring + r}H202L202.6 222ZM198.4 ${ring - r}L200 ${tip}L201.6 ${ring - r}Z`, FG);
      el('circle', { cx: 200, cy: ring, r, fill: 'none', stroke: FG, 'stroke-width': 3.4 }, g); return g;
    };
    const h = breguet(92, 122, 10), m = breguet(34, 74, 8);
    const s = o.sec ? hand(svg, 'M199 240L199.5 30H200.5L201 240Z', AC) : null;
    el('circle', { cx: 200, cy: 200, r: 6.5, fill: FG }, svg);
    const u = three(o, h, m, s);
    return (t) => { u(t); d && put(d, `${t.enD.slice(0, 3)} ${t.d} ${t.enM.slice(0, 3)}`); };
  });

  /* 5. 蒔絵: 漢数字と青海波 */
  add('makie', '蒔絵', ['#0b0706', '#170d0b', '#d9b25f', '#7c5f30', '#c8402b'], (svg, o) => {
    const id = uid(), p = el('pattern', { id, width: 40, height: 20, patternUnits: 'userSpaceOnUse' }, el('defs', {}, svg));
    for (const [x, y] of [[0, 20], [40, 20], [20, 30], [20, 10], [0, 40], [40, 40]].sort((a, b) => a[1] - b[1])) for (const r of [20, 14, 8]) el('circle', { cx: x, cy: y, r, fill: FACE, stroke: SUB, 'stroke-width': 1.1 }, p);
    el('circle', { cx: 200, cy: 200, r: 102, fill: `url(#${id})`, opacity: 0.6 }, svg);
    el('circle', { cx: 200, cy: 200, r: 102, fill: 'none', stroke: FG, 'stroke-width': 1.5 }, svg);
    el('circle', { cx: 200, cy: 200, r: 190, fill: 'none', stroke: FG, 'stroke-width': 3 }, svg);
    for (let i = 0; i < 60; i++) { const [cx, cy] = polar(i * 6, 180); el('circle', { cx, cy, r: i % 5 ? 1.3 : 3, fill: FG }, svg); }
    for (let i = 0; i < 12; i++) {
      const s = kanji(i || 12), [x, y] = polar(i * 30, 142);
      [...s].forEach((c, k) => text(svg, x, y + (k - (s.length - 1) / 2) * 26, c, s.length > 1 ? 27 : 36, 'Shippori Mincho', FG, { 'font-weight': 600, dy: '0.36em' }));
    }
    const e = { stroke: FACE, 'stroke-width': 2 };
    const h = hand(svg, 'M195 216L191 128L200 96L209 128L205 216Z', FG, e), m = hand(svg, 'M196 220L193 90L200 34L207 90L204 220Z', FG, e);
    const s = o.sec ? hand(svg, 'M199 238L199.4 28H200.6L201 238Z', AC) : null;
    el('circle', { cx: 200, cy: 200, r: 8, fill: AC }, svg);
    return three(o, h, m, s);
  });

  /* 6. 円盤: 針の代わりに、濃淡のついた盤が回る */
  add('disc', '円盤', ['#2f2a4a', '#282340', '#ffb8a1', '#8d82b8', '#fff3dc'], (svg, o) => {
    const disc = (r1, r2, color) => {
      const g = el('g', {}, svg), N = 72, st = 360 / N;
      for (let i = 0; i < N; i++) {
        const a = -(i + 1) * st, b = -i * st + (i ? 0.35 : 0);
        el('path', { d: `M${polar(a, r2)}A${r2} ${r2} 0 0 1 ${polar(b, r2)}L${polar(b, r1)}A${r1} ${r1} 0 0 0 ${polar(a, r1)}Z`, fill: color, opacity: (0.95 * Math.pow(1 - i / N, 1.5) + 0.03).toFixed(3) }, g);
      }
      el('path', { d: `M${polar(0, r1)}L${polar(0, r2)}`, stroke: AC, 'stroke-width': 4 }, g);
      return g;
    };
    nums(svg, H12, 180, 22, 'Outfit', SUB, { 'font-weight': 600 });
    const m = disc(94, 162, FG), h = disc(0.01, 88, SUB);
    const s = o.sec ? el('circle', { cx: 200, cy: 34, r: 5, fill: AC }, svg) : null;
    return three(o, h, m, s);
  });

  /* 7. 円弧 */
  add('arc', '円弧', ['#0a0c10', '#12151b', '#6fd0c4', '#f2c14e', '#ef6a5a'], (svg, o) => {
    const arc = (r, color, w) => {
      const L = 2 * Math.PI * r, q = { cx: 200, cy: 200, r, fill: 'none', stroke: color, 'stroke-width': w };
      el('circle', { ...q, opacity: 0.14 }, svg);
      const a = el('circle', { ...q, 'stroke-linecap': 'round', transform: 'rotate(-90 200 200)' }, svg);
      const lab = text(svg, 200, 200 - r, '', w * 0.62, 'Outfit', FACE, { 'font-weight': 600, dy: '0.36em' });
      return (f, str) => {
        attr(a, 'stroke-dasharray', `${Math.max(0.01, L * f).toFixed(2)} ${L.toFixed(2)}`);
        const [x, y] = polar(f * 360, r); attr(lab, 'x', x); attr(lab, 'y', y); put(lab, str);
      };
    };
    const s = o.sec ? arc(174, AC, 24) : null, m = arc(136, FG, 34), h = arc(92, SUB, 34);
    ticks(svg, 12, 194, 190, 2, SUB, 0, { opacity: 0.6 });
    const d = text(svg, 200, 200, '', 38, 'Outfit', FG, { 'font-weight': 600, dy: '0.1em' });
    const w = text(svg, 200, 230, '', 18, 'Outfit', SUB, { 'font-weight': 600 });
    return (t) => {
      h((t.h12 + t.m / 60) / 12, String(o.h24 ? t.H : t.h12 || 12)); m((t.m + t.s / 60) / 60, String(t.m)); s && s(t.sf / 60, String(t.s));
      put(d, o.date ? `${t.mo}/${t.d}` : ''); put(w, [o.date ? t.wd : '', ap(o, t)].filter(Boolean).join(' '));
    };
  });

  /* 8. 標準時計: 時・分・秒の軸を分ける */
  add('regulator', '標準時計', ['#cfd6d3', '#eef1ee', '#1e3a38', '#7b9390', '#c2571a'], (svg, o) => {
    el('circle', { cx: 200, cy: 200, r: 192, fill: 'none', stroke: FG, 'stroke-width': 3 }, svg);
    ticks(svg, 60, 184, 174, 1.6, FG, 5); ticks(svg, 12, 184, 168, 4, FG);
    nums(svg, ['60', '5', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'], 151, 22, 'Jost', FG, { 'font-weight': 600 });
    const sub = (cy, r, labels) => {
      el('circle', { cx: 200, cy, r, fill: BG, opacity: 0.55 }, svg);
      el('circle', { cx: 200, cy, r, fill: 'none', stroke: SUB, 'stroke-width': 1.5 }, svg);
      labels.forEach((s, i) => { const [x, y] = polar(i * 360 / labels.length, r - 11, 200, cy); text(svg, x, y, s, labels.length > 6 ? 12.5 : 13, 'Jost', FG, { 'font-weight': 600, dy: '0.35em' }); });
    };
    sub(127, 53, H12);
    if (o.sec) sub(273, 53, ['60', '10', '20', '30', '40', '50']);
    const d = o.date ? text(svg, 106, 206, '', 17, 'Jost', SUB, { 'font-weight': 600 }) : null;
    const w = o.date ? text(svg, 294, 206, '', 17, 'Jost', SUB, { 'font-weight': 600 }) : null;
    const h = hand(svg, 'M196 134L198 97H202L204 134Z', FG); el('circle', { cx: 200, cy: 127, r: 5, fill: FG }, svg);
    const s = o.sec ? hand(svg, 'M199 283L199.4 234H200.6L201 283Z', AC) : null;
    if (s) el('circle', { cx: 200, cy: 273, r: 3.5, fill: AC }, svg);
    const m = hand(svg, 'M197 226L198.4 30H201.6L203 226Z', FG); el('circle', { cx: 200, cy: 200, r: 7, fill: FG }, svg);
    return (t) => { rot(h, t.aH, 200, 127); rot(m, t.aM); s && rot(s, t.aS, 200, 273); if (d) { put(d, `${t.mo}/${t.d}`); put(w, t.enD.slice(0, 3)); } };
  });

  /* 9. 一日: 24時間で一周。上が正午、下が真夜中 */
  add('day', '一日', ['#0d1730', '#f3d9a4', '#14213f', '#a8763e', '#e4572e'], (svg, o) => {
    hand(svg, `M${polar(90, 198)}A198 198 0 0 1 ${polar(270, 198)}Z`, FG);
    const lab = [...Array(24)].map((_, i) => (i + 12) % 24);
    lab.forEach((n, i) => {
      const night = i > 6 && i < 18, [x, y0] = polar(i * 15, 150), major = n % 3 === 0, y = i % 12 === 6 ? y0 - 18 : y0;
      if (major) text(svg, x, y, String(n), 26, 'Outfit', night ? FACE : FG, { 'font-weight': 600, dy: '0.35em' });
      else el('circle', { cx: x, cy: y, r: 2.6, fill: night ? FACE : FG }, svg);
    });
    for (let i = 0; i < 60; i++) { const [cx, cy] = polar(i * 6, 184); el('circle', { cx, cy, r: i % 5 ? 1.3 : 3.2, fill: SUB }, svg); }
    el('circle', { cx: 200, cy: 200, r: 118, fill: SUB, opacity: 0.22 }, svg);
    const d = text(svg, 200, 262, '', 19, 'Outfit', FACE, { 'font-weight': 600 });
    const m = hand(svg, 'M198 200V24H202V200Z', SUB);
    const h = el('g', {}, svg); hand(h, 'M196 200V116H204V200Z', AC); el('circle', { cx: 200, cy: 100, r: 17, fill: AC }, h);
    const s = o.sec ? el('circle', { cx: 200, cy: 16, r: 5.5, fill: AC }, svg) : null;
    el('circle', { cx: 200, cy: 200, r: 10, fill: AC }, svg);
    return (t) => { rot(h, (t.H + t.m / 60 - 12) * 15); rot(m, t.aM); s && rot(s, t.aS); put(d, o.date ? `${t.mo}/${t.d} ${t.wd}` : '');
      /* 日付は太陽の針と反対側に置く */
      const up = t.H < 6 || t.H >= 18; attr(d, 'y', up ? 160 : 252); attr(d, 'fill', up ? FG : FACE); };
  });

  /* 10. 軌道: 数字を載せた星が時と分の位置を回る */
  add('orbit', '軌道', ['#07070f', '#0e0e1c', '#e8e4ff', '#6a66a3', '#ffcf5c'], (svg, o) => {
    for (const r of [84, 146]) el('circle', { cx: 200, cy: 200, r, fill: 'none', stroke: SUB, 'stroke-width': 1.4, opacity: 0.8 }, svg);
    ticks(svg, 12, 192, 184, 2.5, SUB); ticks(svg, 60, 192, 188, 1.2, SUB, 5);
    const orb = (r, size, fill, fs) => {
      const c = el('circle', { r: size, fill }, svg), n = text(svg, 0, 0, '', fs, 'Outfit', FACE, { 'font-weight': 600, dy: '0.35em' });
      return (deg, s) => { const [x, y] = polar(deg, r); attr(c, 'cx', x); attr(c, 'cy', y); attr(n, 'x', x); attr(n, 'y', y); put(n, s); };
    };
    el('circle', { cx: 200, cy: 200, r: 24, fill: SUB, opacity: 0.35 }, svg);
    const d = text(svg, 200, 200, '', 24, 'Outfit', FG, { 'font-weight': 600, dy: '0.35em' });
    const h = orb(84, 34, AC, 36), m = orb(146, 26, FG, 27);
    const s = o.sec ? el('circle', { r: 5, fill: AC }, svg) : null;
    return (t) => {
      h(t.aH, String(o.h24 ? t.H : t.h12 || 12)); m(t.aM, WW.p2(t.m));
      if (s) { const [x, y] = polar(t.aS, 188); attr(s, 'cx', x); attr(s, 'cy', y); }
      put(d, o.date ? String(t.d) : '');
    };
  });
})();
