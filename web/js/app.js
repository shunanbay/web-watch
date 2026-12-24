/* 画面の制御: 設定の保存、焼付き対策、時計の更新、設定シート */
(() => {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement, stage = $('#stage'), drift = $('#drift'), clock = $('#clock'), panel = $('#panel');
  const view = new URLSearchParams(location.search).get('view');
  const host = window.chrome && window.chrome.webview;
  const isWidget = view === 'widget', isHostSet = view === 'settings';
  const post = (t, x) => host && host.postMessage({ t, ...x });

  /* ---------- 設定 ---------- */
  const KEY = 'web-watch';
  const PRESETS = {
    off: { shift: 'off', shiftEvery: 60, colorEvery: 0, designEvery: 0, night: false },
    std: { shift: 'std', shiftEvery: 60, colorEvery: 30, designEvery: 0, night: false },
    max: { shift: 'wide', shiftEvery: 30, colorEvery: 10, designEvery: 30, night: true },
  };
  const DEF = {
    design: 'monolith', pal: 'std', scale: 90, h24: true, sec: true, date: true,
    smooth: !matchMedia('(prefers-reduced-motion:reduce)').matches,
    bright: 100, nightFrom: '22:00', nightTo: '06:00', nightBright: 45,
    darkOnly: true, scope: 'kind', awake: true, card: true, opacity: 100, anchor: Date.now(), ...PRESETS.std,
  };
  const load = () => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { ...DEF }; } };
  const localStorageHas = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 保存できない環境でも動かす */ } };
  if (!localStorageHas()) save();   /* 巡回の起点を固定する */
  const set = (patch) => {
    /* 手で選び直したら、巡回はその時点から数え直す */
    if (['design', 'pal', 'colorEvery', 'designEvery', 'scope', 'darkOnly'].some((k) => k in patch)) patch.anchor = Date.now();
    S = { ...S, ...patch }; save(); apply();
  };
  addEventListener('storage', (e) => { if (e.key === KEY) { S = load(); apply(); if (isOpen()) renderPanel(true); } });

  /* ---------- 今どのデザイン・配色か（時刻だけで決まるので複数画面でも揃う） ---------- */
  const byId = (id) => WW.designs.find((d) => d.id === id) || WW.designs[0];
  const steps = (min) => min ? Math.max(0, Math.floor((Date.now() - S.anchor) / (min * 60000))) : 0;
  const nowDesign = () => {
    const base = byId(S.design), pool = S.scope === 'all' ? WW.designs : WW.designs.filter((d) => d.kind === base.kind);
    return pool[(pool.indexOf(base) + steps(S.designEvery)) % pool.length];
  };
  const palOf = (d, id) => (WW.palettes.find((p) => p.id === id) || {}).c || d.pal;
  const nowPal = (d) => {
    const pool = [S.pal, ...WW.palettes.filter((p) => p.id !== S.pal && p.c && (p.dark || !S.darkOnly)).map((p) => p.id)];
    return palOf(d, pool[steps(S.colorEvery) % pool.length]);
  };
  const isNight = () => {
    if (!S.night) return false;
    const mins = (s) => { const [h, m] = s.split(':'); return h * 60 + +m; };
    const n = new Date(), v = n.getHours() * 60 + n.getMinutes(), a = mins(S.nightFrom), b = mins(S.nightTo);
    return a <= b ? v >= a && v < b : v >= a || v < b;
  };

  /* ---------- 表示への反映 ---------- */
  let cur = null, curKey = '', lastRatio = 0;
  const opts = (x) => ({ sec: S.sec, date: S.date, h24: S.h24, smooth: S.smooth, ...x });
  const SHIFT = { off: 0, std: 0.01, wide: 0.13 };

  function layout() {
    if (!cur) return;
    const W = stage.clientWidth, H = stage.clientHeight, A = SHIFT[S.shift];
    const pad = isWidget ? (cur.kind === 'digital' && S.card ? 0.92 : 1) : S.scale / 100;
    const aw = W * (1 - 2 * A) * pad, ah = H * (1 - 2 * A) * pad;
    const w = Math.min(aw, ah * cur.ratio), h = w / cur.ratio;
    clock.style.width = w + 'px'; clock.style.height = h + 'px';
    /* 位置は少しずつ動く曲線の上を進む。同じ場所へは当分戻らない */
    const k = S.shiftEvery ? Math.floor(Date.now() / (S.shiftEvery * 1000)) : 0;
    const x = A ? Math.sin(k * 0.71) * Math.min((W - w) / 2, W * A * 1.6) : 0;
    const y = A ? Math.sin(k * 0.43 + 1) * Math.min((H - h) / 2, H * A * 1.6) : 0;
    drift.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }

  function apply() {
    const d = nowDesign(), key = [d.id, S.sec, S.date, S.h24, S.smooth].join();
    if (key !== curKey) {
      curKey = key;
      cur = { ...WW.mount(clock, d, opts()), kind: d.kind, id: d.id };
      $('#barName').textContent = d.name;
      $('#openBtn').setAttribute('aria-label', `${d.name}、設定を開く`);
    }
    const c = nowPal(d);
    WW.applyPalette(document.body, c);
    if (!isWidget) $('meta[name=theme-color]').content = c[0];
    const b = Math.min(S.bright, isNight() ? S.nightBright : 100) / 100;
    if (isWidget) {
      stage.classList.toggle('card', d.kind === 'digital' && S.card);
      stage.style.filter = b < 1 ? `brightness(${b})` : '';
      stage.style.opacity = S.opacity / 100;
      if (Math.abs(cur.ratio - lastRatio) > 0.001) { lastRatio = cur.ratio; post('ratio', { v: cur.ratio }); }
    } else $('#dim').style.opacity = 1 - b;
    layout(); wake(); loop();
  }

  /* ---------- 時計を進める ---------- */
  let timer = 0, raf = 0, lastFrame = 0, lastSec = -1;
  const SMOOTH = new Set(['outline', 'tape', 'serif']);
  function loop() {
    clearTimeout(timer); cancelAnimationFrame(raf);
    const now = new Date();
    if (cur) cur.tick(now);
    const sec = Math.floor(now / 1000);
    if (sec !== lastSec) { lastSec = sec; everySecond(now); }
    if (document.hidden) { timer = setTimeout(loop, 1000); return; }
    if (cur && S.sec && S.smooth && (cur.kind === 'analog' || SMOOTH.has(cur.id))) {
      raf = requestAnimationFrame(function f(ts) {
        if (ts - lastFrame < 31) { raf = requestAnimationFrame(f); return; }   /* 約30fpsで十分滑らか */
        lastFrame = ts; loop();
      });
    } else timer = setTimeout(loop, 1003 - (Date.now() % 1000));
  }
  let slot = '';
  function everySecond(now) {
    if (isOpen()) thumbs.forEach((t) => t.tick(now));
    if (now.getSeconds() === 0 || !$('#sr').textContent) $('#sr').textContent = `${now.getHours()}時${now.getMinutes()}分`;
    /* 切替の時刻が来たときだけ反映する */
    const s = [steps(S.designEvery), steps(S.colorEvery), isNight(), Math.floor(now / 1000 / S.shiftEvery)].join();
    if (s !== slot) { const first = !slot; slot = s; if (!first) setTimeout(apply); }
  }
  addEventListener('resize', layout);
  new ResizeObserver(layout).observe(stage);

  /* ---------- 画面を消さない ---------- */
  let lock = null, asking = false;
  async function wake() {
    if (isWidget || isHostSet || !('wakeLock' in navigator)) return;
    if (!S.awake) { if (lock) { lock.release(); lock = null; } return; }
    if (lock || asking || document.hidden) return;
    asking = true;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* 省電力時など */ }
    asking = false;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });

  /* ---------- 操作 ---------- */
  const step = (n) => {
    const i = WW.designs.indexOf(nowDesign()), len = WW.designs.length;
    set({ design: WW.designs[(i + n + len) % len].id }); if (isOpen()) renderPanel(true);
  };
  const isOpen = () => root.classList.contains('sheet');
  let opener = null;
  const open = () => {
    if (isWidget) { post('settings'); return; }
    opener = document.activeElement;
    root.classList.add('sheet'); $('#sheet').inert = false; renderPanel();
  };
  const close = () => {
    if (isHostSet) return;
    root.classList.remove('sheet'); $('#sheet').inert = true; thumbs = []; if (opener) opener.focus(); poke();
  };
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const fsReq = root.requestFullscreen || root.webkitRequestFullscreen;
  const full = () => {
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (fsReq) Promise.resolve(fsReq.call(root)).catch(() => {});
  };
  if (!fsReq || matchMedia('(display-mode:standalone)').matches || navigator.standalone) $('#fullBtn').hidden = true;

  let idleT = 0;
  const poke = () => { root.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => root.classList.add('idle'), 3500); };
  const acts = { prev: () => step(-1), next: () => step(1), open, close, full };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { acts[b.dataset.act](); if (!isOpen()) poke(); } });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { close(); return; }
    if (e.target.closest('input,select,#sheet') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'f') full(); else if (e.key === 's') open(); else { poke(); return; }
    poke();
  });

  if (isWidget) {
    root.classList.add('widget'); $('#gear').hidden = $('#grip').hidden = false;
    let down = null;
    stage.addEventListener('pointerdown', (e) => { if (e.button === 0) down = [e.clientX, e.clientY]; });
    addEventListener('pointermove', (e) => {
      if (down && e.buttons & 1 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 3) { down = null; post('drag'); }
    });
    addEventListener('pointerup', () => { down = null; });
    $('#grip').addEventListener('pointerdown', () => post('resize'));
    $('#gear').addEventListener('click', () => post('settings'));
    stage.addEventListener('dblclick', () => post('settings'));
    addEventListener('contextmenu', (e) => { e.preventDefault(); post('menu'); });
    host && host.addEventListener('message', (e) => { if (e.data.t === 'step') step(e.data.n); });
  } else {
    let p = null;
    stage.addEventListener('pointerdown', (e) => { p = { x: e.clientX, y: e.clientY, idle: root.classList.contains('idle') }; });
    stage.addEventListener('pointerup', (e) => {
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, wasIdle = p.idle; p = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { step(dx < 0 ? 1 : -1); poke(); }
      else if (isOpen()) close();
      else if (wasIdle) poke(); else if (e.pointerType !== 'mouse') root.classList.add('idle');
    });
    stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') poke(); });
    poke();
  }

  /* ---------- 設定シート ---------- */
  const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
  const label = (name, hint) => h('span', {}, name, hint ? h('small', { textContent: hint }) : null);
  const row = (name, ctl, hint) => { const r = h('label', { className: 'row' }, label(name, hint), ctl); return r; };
  const toggle = (k, name, hint) => row(name, h('input', { type: 'checkbox', className: 'sw', checked: S[k], onchange: (e) => pick({ [k]: e.target.checked }) }), hint);
  const range = (k, name, min, hint) => {
    const out = h('output', { textContent: S[k] + '%' });
    return row(name, h('div', { className: 'rng' }, h('input', { type: 'range', min, max: 100, step: 5, value: S[k], oninput: (e) => { out.textContent = e.target.value + '%'; set({ [k]: +e.target.value }); } }), out), hint);
  };
  const select = (k, name, list, hint) => row(name, h('select', { onchange: (e) => pick({ [k]: list.find((x) => String(x[0]) === e.target.value)[0] }) },
    ...list.map(([v, t]) => h('option', { value: v, textContent: t, selected: v === S[k] }))), hint);
  const time = (k, name) => row(name, h('input', { type: 'time', value: S[k], onchange: (e) => e.target.value && set({ [k]: e.target.value }) }));
  const press = (n, on) => { n.setAttribute('aria-pressed', on); return n; };
  const pick = (patch) => { set(patch); renderPanel(true); };
  const every = (list) => list.map((m) => [m, m ? (m < 60 ? `${m}分ごと` : `${m / 60}時間ごと`) : 'しない']);

  let tab = 'design', thumbs = [];
  const TABS = {
    design: ['デザイン', () => {
      const now = nowDesign(), out = [];
      thumbs = [];
      for (const [kind, name] of [['digital', 'デジタル'], ['analog', 'アナログ']]) {
        out.push(h('h2', { textContent: name }), h('div', { className: 'grid' + (kind === 'analog' ? ' ana' : '') }, ...WW.designs.filter((d) => d.kind === kind).map((d) => {
          const th = h('div', { className: 'th' }); WW.applyPalette(th, palOf(d, S.pal));
          thumbs.push(WW.mount(th, d, opts({ smooth: false, thumb: true })));
          return press(h('button', { type: 'button', className: 'pick', onclick: () => pick({ design: d.id }) }, th, d.name), d === now);
        })));
      }
      out.push(h('h2', { textContent: '配色' }), h('div', { className: 'pals' }, ...WW.palettes.map((p) => {
        const i = h('i'); (p.c || now.pal).forEach((c) => { const b = h('b'); b.style.background = c; i.append(b); });
        return press(h('button', { type: 'button', className: 'pal', onclick: () => pick({ pal: p.id }) }, i, p.name), p.id === S.pal);
      })));
      return out;
    }],
    care: ['焼付き対策', () => [
      h('h2', { textContent: 'おまかせ設定' }),
      h('div', { className: 'presets' }, ...[
        ['off', 'オフ', '何も動かしません。液晶画面で短時間使うとき向けです。'],
        ['std', '標準', '1分ごとに位置をわずかにずらし、30分ごとに配色を変えます。'],
        ['max', '強め（有機EL向け）', '画面を大きく漂い、10分ごとに配色、30分ごとにデザインを変え、夜は暗くします。'],
      ].map(([id, n, t]) => press(h('button', { type: 'button', onclick: () => pick({ ...PRESETS[id] }) }, n, h('small', { textContent: t })),
        Object.entries(PRESETS[id]).every(([k, v]) => S[k] === v)))),
      h('h2', { textContent: '位置' }),
      select('shift', '表示位置を動かす', [['off', 'しない'], ['std', '少し'], ['wide', '大きく']], '「少し」は気づかない程度。「大きく」は中心から離れて漂います'),
      S.shift !== 'off' ? select('shiftEvery', '動かす間隔', [[15, '15秒'], [30, '30秒'], [60, '1分'], [180, '3分'], [300, '5分']]) : null,
      h('h2', { textContent: '色とデザイン' }),
      select('colorEvery', '配色を変える', every([0, 1, 5, 10, 30, 60, 180])),
      S.colorEvery ? toggle('darkOnly', '暗い配色だけを巡る', '選んだ配色と、暗い6色を順に使います') : null,
      select('designEvery', 'デザインを変える', every([0, 5, 10, 30, 60, 180, 360])),
      S.designEvery ? select('scope', '変える範囲', [['kind', '同じ種類だけ'], ['all', '全20種']]) : null,
      h('h2', { textContent: '明るさ' }),
      range('bright', '明るさ', 10),
      toggle('night', '夜は暗くする'),
      ...(S.night ? [time('nightFrom', '開始'), time('nightTo', '終了'), range('nightBright', '夜の明るさ', 5)] : []),
      h('p', { className: 'hint', textContent: '端末本体の輝度は変えられないため、画面に暗い幕を重ねて調整します。本体の輝度も下げておくと、より効果があります。' }),
    ]],
    show: ['表示', () => [
      host ? null : range('scale', '時計の大きさ', 30),
      toggle('h24', '24時間表示'), toggle('sec', '秒を表示'), toggle('date', '日付を表示'),
      toggle('smooth', '秒針をなめらかに動かす', 'オフにすると1秒ずつ進み、電池の消費も減ります'),
      ...(host ? [
        h('h2', { textContent: 'ウィジェット' }),
        toggle('card', 'デジタルに背景をつける', 'オフにすると数字だけが壁紙の上に浮かびます'),
        range('opacity', '不透明度', 20),
        h('p', { className: 'hint', textContent: '常に手前・クリックを通す・自動起動などは、タスクバー右端の時計アイコンを右クリックして切り替えます。' }),
      ] : ['wakeLock' in navigator
        ? toggle('awake', '画面を消さない', '開いている間、自動スリープを止めます')
        : h('p', { className: 'hint', textContent: 'この開き方では自動スリープを止められません。HTTPSで開くか、端末の設定で自動ロックを「なし」にしてください。' }),
      h('h2', { textContent: '操作' }),
      h('p', { className: 'hint', textContent: '左右にスワイプするとデザインが変わります。タブレットでは、ブラウザの共有メニューから「ホーム画面に追加」すると全画面で使えます。' }),
      h('p', { className: 'hint', textContent: 'キーボード: ← → デザイン / F 全画面 / S 設定 / Esc 閉じる' })]),
    ]],
  };
  const tabs = $('.tabs');
  for (const [id, [name]] of Object.entries(TABS)) tabs.append(h('button', { type: 'button', textContent: name, role: 'tab', id: 'tab-' + id, onclick: () => { tab = id; renderPanel(); } }));
  function renderPanel(keep) {
    const y = panel.scrollTop, f = [...panel.querySelectorAll('button,input,select')].indexOf(document.activeElement);
    for (const b of tabs.children) b.setAttribute('aria-selected', b.id === 'tab-' + tab);
    panel.setAttribute('aria-labelledby', 'tab-' + tab);
    thumbs = [];
    panel.replaceChildren(...TABS[tab][1]().filter(Boolean));
    panel.scrollTop = keep ? y : 0;
    if (keep && f >= 0) { const n = panel.querySelectorAll('button,input,select')[f]; if (n) n.focus({ preventScroll: true }); }
  }

  if (isHostSet) { root.classList.add('hostset'); open(); }
  apply();
  if (!host && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
