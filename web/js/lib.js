/* 共通の下回り: SVG生成・時刻の分解・配色 */
window.WW = { designs: [] };
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  WW.uid = () => 'w' + ++uid;
  WW.el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  WW.text = (parent, x, y, str, size, font, fill = 'var(--fg)', extra = {}) => {
    const n = WW.el('text', { x, y, 'text-anchor': 'middle', fill, ...extra }, parent);
    n.style.fontFamily = `"${font}","Zen Kaku Gothic New",system-ui,sans-serif`;
    n.style.fontSize = size + 'px';
    n.textContent = str;
    return n;
  };
  /* 変化したときだけ書き換える（常時表示なので無駄な再描画を避ける） */
  WW.put = (n, s) => { if (n._v !== s) { n._v = s; n.textContent = s; } };
  WW.attr = (n, k, v) => { const p = '_' + k; if (n[p] !== v) { n[p] = v; n.setAttribute(k, v); } };
  WW.rot = (n, deg, cx = 200, cy = 200) => WW.attr(n, 'transform', `rotate(${deg.toFixed(2)} ${cx} ${cy})`);
  WW.polar = (deg, r, cx = 200, cy = 200) => {
    const a = (deg - 90) * Math.PI / 180;
    return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
  };
  WW.p2 = (n) => String(n).padStart(2, '0');

  const WD = '日月火水木金土';
  const EN_D = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const EN_M = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

  /* o = { sec, date, h24, smooth, thumb } */
  WW.time = (date, o) => {
    const H = date.getHours(), m = date.getMinutes(), s = date.getSeconds();
    const h12 = H % 12, sf = o.smooth ? s + date.getMilliseconds() / 1000 : s;
    const t = {
      H, h12, m, s, sf, pm: H >= 12,
      hh: o.h24 ? WW.p2(H) : String(h12 || 12).padStart(2, ' '),
      mm: WW.p2(m), ss: WW.p2(s),
      y: date.getFullYear(), mo: date.getMonth() + 1, d: date.getDate(), w: date.getDay(),
      aS: sf * 6, aM: (m + s / 60) * 6, aH: (h12 + m / 60) * 30,
    };
    t.wd = WD[t.w]; t.enD = EN_D[t.w]; t.enM = EN_M[t.mo - 1];
    const ap = o.h24 ? '' : t.pm ? 'PM' : 'AM';
    t.line = [ap, o.date ? `${t.y}.${WW.p2(t.mo)}.${WW.p2(t.d)} ${t.wd}` : ''].filter(Boolean).join('  ');
    t.lineEn = [ap, o.date ? `${t.enD}, ${t.d} ${t.enM}` : ''].filter(Boolean).join('  ');
    return t;
  };

  const DIG = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  WW.kanji = (n) => n === 0 ? '零' : (n >= 20 ? DIG[Math.floor(n / 10)] : '') + (n >= 10 ? '十' : '') + (n % 10 ? DIG[n % 10] : '');

  /* 配色 = [背景, 文字盤, 主, 補助, 差し色]。dark は巡回対象の判定に使う */
  WW.palettes = [
    { id: 'std', name: 'デザイン標準', c: null },
    { id: 'sumi', name: '墨', dark: 1, c: ['#000000', '#101113', '#d9d6cf', '#77756f', '#e0563f'] },
    { id: 'kohaku', name: '琥珀', dark: 1, c: ['#0d0803', '#1b1108', '#f2a33c', '#8f6431', '#ffd79a'] },
    { id: 'matsu', name: '松', dark: 1, c: ['#04100c', '#0a1d16', '#9fd8b4', '#4f8168', '#f0c05a'] },
    { id: 'gunjo', name: '群青', dark: 1, c: ['#050a1c', '#0c1533', '#b9cbff', '#5f74b5', '#ff9d6b'] },
    { id: 'budo', name: '葡萄', dark: 1, c: ['#11060f', '#210d1d', '#e9b3cf', '#8b5877', '#8fd6cf'] },
    { id: 'akari', name: '赤灯', dark: 1, c: ['#080000', '#150303', '#c93a2b', '#6f231c', '#ff7a5c'] },
    { id: 'kiri', name: '霧', c: ['#e4e8ea', '#f3f5f6', '#23303a', '#73828c', '#d9532f'] },
    { id: 'wakaba', name: '若葉', c: ['#d3e2c4', '#e5efda', '#1f3a24', '#668060', '#c4482e'] },
    { id: 'asagi', name: '浅葱', c: ['#1f7f86', '#19696f', '#f2fbf8', '#a5d3d1', '#ffd45e'] },
    { id: 'shu', name: '朱', c: ['#c93f26', '#b23420', '#fff1e2', '#f5b39f', '#1d1a1a'] },
  ];
  WW.applyPalette = (node, c) => ['bg', 'face', 'fg', 'sub', 'ac'].forEach((k, i) => node.style.setProperty('--' + k, c[i]));

  WW.mount = (host, design, o) => {
    /* x, y は、描いた形の中心を表示の中心に合わせるための補正 */
    const [w, h, x = 0, y = 0] = design.size(o);
    const svg = WW.el('svg', { viewBox: `${x} ${y} ${w} ${h}`, 'aria-hidden': 'true' });
    const update = design.build(svg, o);
    host.replaceChildren(svg);
    const tick = (d) => update(WW.time(d, o));
    tick(new Date());
    return { svg, tick, ratio: w / h };
  };
})();
