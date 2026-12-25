// Shared engine: TV screen, remote, terminal, task list. Each TV folder calls startTV(config).
function startTV(C) {
  const $ = (s, r = document) => r.querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const icons = {
    power: I('<path d="M12 3v8M6.5 6.5a8 8 0 1 0 11 0"/>'), mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
    back: I('<path d="M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3"/>'), home: I('<path d="m4 11 8-7 8 7v9H4z"/>'), play: I('<path d="M5 5v14l8-7zM16.5 5v14M20.5 5v14" />'),
    settings: I('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>'),
    search: I('<circle cx="11" cy="11" r="6"/><path d="m20 20-4.500-4.500"/>'), apps: I('<rect x="4" y="4" width="6" height="6" rx="1.500"/><rect x="14" y="4" width="6" height="6" rx="1.500"/><rect x="4" y="14" width="6" height="6" rx="1.500"/><rect x="14" y="14" width="6" height="6" rx="1.500"/>'),
    live: I('<rect x="3" y="7" width="18" height="12" rx="2"/><path d="m8 3 4 4 4-4"/>'), check: I('<path d="m5 12 5 5 9-10"/>'),
  };

  // ---------- page ----------
  const pages = [['samsung', 'Samsung'], ['sony', 'Sony'], ['insignia', 'Insignia'], ['android_tv', 'Android TV']];
  const key = (k, html, cls = '', label = k) => `<button data-key="${k}" class="${cls}" aria-label="${label}">${html}</button>`;
  document.body.innerHTML = `<div class="page">
  <section class="panel">
    <nav aria-label="TV types">${pages.map(([p, n]) => `<a href="../${p}/index.html" ${p === C.id ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
    <h1>${C.title}</h1><p>${C.intro}</p>
    <div class="cmds" id="cmds"></div><pre class="term" id="term" tabindex="0" aria-label="Terminal"></pre>
    ${C.options || ''}
    <h2>${C.tasksTitle}</h2><ul class="tasks" id="tasks"></ul>
    <h2>What the TV is contacting</h2>
    <div class="tally"><div><b id="ok">0</b><span>got through</span></div><div><b id="no">0</b><span>blocked</span></div></div>
    <ul class="net" id="net"></ul>
    <p class="note">${C.note} Simulated TV, traffic and shows; not tested on a real one. Unofficial mock-up, not affiliated with any TV maker or app shown.</p>
  </section>
  <main class="room" id="room"><div class="halo"></div><div class="bench"></div><div class="bar"></div>
    <div class="tv"><div class="screen"><div class="stage ${C.look}" id="stage"><canvas id="vid" width="640" height="360"></canvas><div id="layers"></div>
      <div class="vol" id="vol"><div><u></u></div><span></span></div><div class="toast" id="toast" role="status"></div>
      <div class="black"><div class="logo" id="logo">${C.logo}</div></div></div><div class="sheen"></div></div>
      <div class="brand">${C.brand}</div><div class="led" id="led"></div></div>
    <div class="view" role="group" aria-label="Jump to"><button class="btn" id="before">Before</button><button class="btn" id="after">After</button></div>
  </main></div>
  <aside class="remote ${C.remote}" id="remote" aria-label="TV remote"><div class="beam" id="beam"></div>
    <div class="rr">${key('power', icons.power, 'pw', 'Power')}<span class="hole"></span>${key('mic', icons.mic, '', 'Voice')}</div>
    <div class="rr mid">${key('settings', C.look === 'samsung' ? '<span style="font-size:.95em;font-weight:700">123</span>' : icons.settings, '', 'Settings')}${key('apps', icons.apps, '', 'Apps')}</div>
    <div class="ring">${key('up', '', 'u', 'Up')}${key('left', '', 'l', 'Left')}${key('ok', '', 'o', 'Select')}${key('right', '', 'r', 'Right')}${key('down', '', 'd', 'Down')}</div>
    <div class="rr">${key('back', icons.back, '', 'Back')}${key('home', icons.home, '', 'Home')}${key('play', icons.play, '', 'Play or pause')}</div>
    <div class="rr" style="padding:0 .6em"><div class="rock">${key('volup', '+', '', 'Volume up')}${key('mute', 'VOL', 'mu', 'Mute')}${key('voldn', '−', '', 'Volume down')}</div>
      <div class="rock">${key('chup', '⌃', '', 'Channel up')}<small>CH</small>${key('chdn', '⌄', '', 'Channel down')}</div></div>
    <div class="quickapps">${C.quick.map(a => `<button data-key="app:${a}" style="color:${C.apps[a].rc || '#fff'}" aria-label="Open ${a}">${C.apps[a].short || a}</button>`).join('')}</div>
    <div class="mark">${C.brand}</div></aside><button class="btn fold" id="fold">Remote</button>`;

  const S = { on: true, vol: 18, mute: false, busy: false, ...structuredClone(C.start) };
  const stage = $('#stage'), room = $('#room'), layers = $('#layers');
  new ResizeObserver(([e]) => stage.style.transform = `scale(${e.contentRect.width / 1280})`).observe($('.screen'));

  // ---------- video ----------
  let scene = 'coast', playing = true, clock = 7, last = 0;
  const ctx = $('#vid').getContext('2d'), tiny = document.createElement('canvas'); tiny.width = tiny.height = 1;
  const tctx = tiny.getContext('2d', { willReadFrequently: true }); let glowAt = 0;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  (function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (S.on) {
      if (playing && !calm) clock += dt;
      Scenes[scene](ctx, 640, 360, clock);
      if (now > glowAt) { glowAt = now + 500; tctx.drawImage($('#vid'), 0, 0, 1, 1); const d = tctx.getImageData(0, 0, 1, 1).data; document.documentElement.style.setProperty('--glow', `rgb(${d[0]},${d[1]},${d[2]})`); }
    }
    requestAnimationFrame(frame);
  })(0);

  // ---------- layers and focus ----------
  let foc = null, onBack = null, onNum = null, n = 0, acts = {}, screenName = '', timer = 0;
  const f = (k, cls, html, fn, style = '') => { const id = 'f' + ++n; acts[id] = fn; return `<div data-f data-k="${k}" id="${id}" class="${cls}" style="${style}">${html}</div>`; };
  function open(name, cls, html, back, first) {
    clearTimeout(timer); [...layers.children].forEach(l => { l.classList.add('out'); setTimeout(() => l.remove(), 260); });
    const l = document.createElement('div'); l.className = 'layer ' + cls; l.innerHTML = html; layers.append(l);
    screenName = name; onBack = back; onNum = null; foc = null;
    focus(first && find(first) || $('[data-f]', l), true); return l;
  }
  const top = () => layers.lastElementChild, find = k => [...top().querySelectorAll('[data-f]')].find(e => e.dataset.k === k);
  function focus(e, jump) {
    if (!e) return; foc?.classList.remove('f'); foc = e; e.classList.add('f');
    const z = stage.getBoundingClientRect().width / 1280;
    for (let p = e.parentElement; p && p !== layers; p = p.parentElement) if (p.dataset.sc) {
      const a = e.getBoundingClientRect(), b = p.getBoundingClientRect(), x = p.dataset.sc === 'x';
      p.scrollTo(x ? { left: p.scrollLeft + (a.left - b.left) / z - 200, behavior: jump ? 'auto' : 'smooth' }
        : { top: p.scrollTop + (a.top + a.height / 2 - b.top) / z - 430, behavior: jump ? 'auto' : 'smooth' });
    }
  }
  function move(d) {
    if (!foc) return; const a = foc.getBoundingClientRect(), v = d === 'up' || d === 'down', s = d === 'down' || d === 'right' ? 1 : -1; let best = null, bs = 1e9;
    for (const e of top().querySelectorAll('[data-f]')) {
      if (e === foc) continue; const b = e.getBoundingClientRect();
      const main = v ? (b.top + b.height / 2 - a.top - a.height / 2) * s : (b.left + b.width / 2 - a.left - a.width / 2) * s;
      if (main < (v ? Math.min(a.height, b.height) : Math.min(a.width, b.width)) * .45) continue;
      const gap = v ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
      const side = v ? Math.abs(b.left - a.left) * .15 : 0, score = main + gap * (v ? 1 : 8) + side;
      if (score < bs) { bs = score; best = e; }
    }
    focus(best);
  }
  const toast = (t, ms = 2600) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); };
  const time = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  // ---------- screens ----------
  const shows = [['Northline', 'peaks', 3], ['Low Tide', 'coast', 20], ['Night Shift', 'city', 9], ['Far Station', 'space', 5], ['Cup Final', 'match', 2], ['Glass Harbour', 'coast', 61], ['Seventh Floor', 'city', 44]];
  const appTile = (a, fn, extra = '') => f(a, 'app', extra + a, fn, `background:${C.apps[a].bg};color:${C.apps[a].fg || '#fff'}`);
  const strip = h => `<div class="strip" data-sc="x">${h}</div>`;
  const cards = (list, bar) => list.map(([t, k, at], i) => f(t, 'card', `<span>${t}</span>${bar ? `<u style="width:${[62, 25, 80, 40][i % 4]}%"></u>` : ''}`, () => watch(t, k), `background-image:url(${Scenes.still(k, at)})`)).join('');
  function home(first) {
    playing = true; const ads = C.ads(S);
    if (S.clean) { scene = 'peaks'; return open('home', 'clean', `<div class="big">${time()}<small>${new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</small></div><div class="grid">${strip(S.apps.map(a => appTile(a, () => launch(a))).join(''))}</div>`, null, first); }
    scene = ads ? C.ad.scene : 'peaks';
    const hero = ads ? `<span class="adtag">Sponsored</span><h3>${C.ad.title}</h3><p>${C.ad.text}</p>${f('hero', 'pill', C.ad.button, () => toast('That was an ad'))}`
      : `<h3>Northline</h3><p>Continue episode 4, 23 minutes left</p>${f('hero', 'pill', 'Resume', () => watch('Northline', 'peaks'))}`;
    const apps = `<div class="row">${strip((ads ? f('ad', 'app ad', '<i>Ad</i>Norda E4', () => toast('That was an ad'), `background:center/cover url(${Scenes.still('car', 4)})`) : '') + S.apps.map(a => appTile(a, () => launch(a))).join(''))}</div>`;
    const nav = [['Search', 'search', () => toast('Search is not part of this demo')], ['Home', 'home', () => home()], ['Live', 'live', () => live()], ['Apps', 'apps', () => appsScreen()], ['Settings', 'settings', () => settings()]];
    const tabs = `<div class="tabs">${nav.map(x => f(x[0], 'tab', x[0], x[2])).join('')}<span class="clock">${time()}</span></div>`;
    open('home', '', `<div class="shade"></div>${C.look === 'samsung' ? `<div class="rail">${nav.map(x => f(x[0], 'ic', icons[x[1]], x[2])).join('')}</div><div class="clk">${time()}</div>` : C.look === 'google' ? tabs : ''}
      <div class="feed" data-sc="y"><div class="hero">${hero}</div>${C.look === 'fire' ? tabs : ''}${apps}
      ${ads ? `<div class="row"><h4>Sponsored</h4>${strip(['soda', 'car', 'soda', 'car'].map((k, i) => f('sp' + i, 'card', `<span>${k === 'car' ? 'Test drive the Norda E4' : 'Fizzo, two for one'}</span>`, () => toast('That was an ad'), `background-image:url(${Scenes.still(k, i * 3 + 1)})`)).join(''))}</div>` : ''}
      <div class="row"><h4>Continue watching</h4>${strip(cards(shows.slice(0, 5), true))}</div><div class="row"><h4>${C.rowName}</h4>${strip(cards(shows.slice(2).reverse()))}</div></div>`, null, first || S.apps[0]);
  }
  function launch(a) {
    if (!S.apps.includes(a)) return toast(`${a} is not installed`);
    const app = C.apps[a]; if (app.live) return live(a);
    open('app', 'splash', a, () => home(a)).style.cssText = `background:${app.bg};color:${app.fg || '#fff'}`;
    timer = setTimeout(() => watch({ YouTube: 'Mountain railways, part 2', Netflix: 'Far Station' }[a] || 'Low Tide', { YouTube: 'peaks', Netflix: 'space' }[a] || 'coast', a), 1300);
  }
  function watch(title, k, app) {
    playing = true; const ad = app === 'YouTube'; scene = ad ? 'soda' : k;
    const l = open('app', 'play', `<div class="pause">❚❚</div>${ad ? '<div class="inad">Ad inside YouTube. This tool cannot block it.</div>' : ''}<div class="meta"><h3>${title}</h3><div class="prog"><u style="width:38%"></u></div></div>`, () => home(app));
    if (ad) timer = setTimeout(() => { scene = k; $('.inad', l)?.remove(); }, 5000);
  }
  const channels = [['101', 'Match Day', 'match'], ['102', 'City After Dark', 'city'], ['103', 'Slow Coast', 'coast'], ['104', 'Orbit', 'space']]; let ch = 0;
  function live(name, auto) { playing = true; const c = channels[ch]; scene = c[2]; open('live', '', `<div class="ch">${c[0]} ${c[1]}<br><small>${name || C.liveName}</small></div>`, () => home()); if (auto) toast(`${C.liveName} started by itself`, 3800); }

  // settings: nested menus described by plain objects
  function menu(node, up, first) {
    const items = (typeof node.items === 'function' ? node.items() : node.items).filter(Boolean), again = k => menu(node, up, k);
    open('settings', 'set', `<aside><h3>${node.t}</h3><p>${node.d || ''}</p></aside><div class="list" data-sc="y">${node.top || ''}${items.map(i => f(i.t, 'it', `<div>${i.t}${i.s ? `<small>${i.s}</small>` : ''}</div>${i.key ? `<span class="sw ${S[i.key] ? 'on' : ''}"></span>` : `<em>${i.v ? i.v() : i.items ? '›' : ''}</em>`}`,
      i.key ? () => { S[i.key] = !S[i.key]; $('.sw', find(i.t)).classList.toggle('on', S[i.key]); update(); } : i.items ? () => menu(i, () => again(i.t)) : i.go ? () => i.go(() => again(i.t)) : () => toast('Not part of this demo'))).join('')}</div>`, up, first);
  }
  function settings() {
    if (!C.quickbar) return menu(C.settings, () => home());
    open('quick', 'quick', strip([['All Settings', '', () => menu(C.settings, settings)], ['Picture Mode', 'Standard'], ['Sound Mode', 'Standard'], ['Sleep Timer', 'Off'], ['Network', 'Connected', () => menu(C.settings, settings, 'Connection')]].map(q => f(q[0], 'q', `${q[0]}<small>${q[1]}</small>`, q[2] || (() => toast('Not part of this demo')))).join('')), () => home());
  }
  function keypad(title, done, up) {
    let buf = ''; const l = open('keypad', 'pad', `<div><h3>${title}</h3><div class="entry"></div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0, 'Delete'].map(k => f(String(k), 'k', k, () => type(String(k)))).join('')}<span></span>${f('Done', 'k', 'Done', () => {
      if (buf.split('.').length === 4 && buf.split('.').every(p => /^\d{1,3}$/.test(p) && p < 256)) return done(buf);
      const e = $('.entry', l); e.classList.remove('bad'); void e.offsetWidth; e.classList.add('bad'); toast('Enter an address like 94.140.14.14'); })}</div></div>`, up, '1');
    const type = k => { buf = k === 'Delete' ? buf.slice(0, -1) : (buf + k).slice(0, 15); $('.entry', l).textContent = buf; }; onNum = type;
  }
  function dialog(title, text, buttons, back) { open('dialog', 'dlg', `<div><h3>${title}</h3><p>${text}</p>${buttons.map(b => f(b[0], 'pill' + (b[2] ? ' dim' : ''), b[0], b[1])).join('')}</div>`, back); }
  let manage = false;
  function appsScreen(first) {
    open('apps', 'apps' + (manage ? ' manage' : ''), `<header><h3>${manage ? 'Choose an app to delete' : 'Apps'}</h3>${f('gear', 'ic', icons.settings, () => { manage = !manage; appsScreen('gear'); })}</header><div class="wrap">${S.apps.map(a => appTile(a, () => manage ? ask(a) : launch(a))).join('')}</div>`, () => { if (manage) { manage = false; appsScreen(); } else home(); }, first || S.apps[0]);
  }
  function ask(a) {
    const builtin = C.apps[a].builtin, back = () => appsScreen(a);
    dialog(a, builtin ? 'This app is built in. The TV does not let you delete it.' : 'Delete this app? You can install it again from Apps.', [['Delete', () => {
      if (builtin) return toast('Built-in apps stay'); appsScreen(a); const e = find(a); setTimeout(() => e.classList.add('gone'), 300);
      setTimeout(() => { S.apps = S.apps.filter(x => x !== a); update(); appsScreen(); }, 820); }, builtin], ['Cancel', back]], back);
  }

  // ---------- power ----------
  const logo = $('#logo');
  async function boot(bad) {
    S.on = true; S.busy = true; room.classList.remove('isoff'); room.classList.add('booting'); logo.className = 'logo'; void logo.offsetWidth; logo.className = 'logo ' + (bad ? 'bad' : 'go');
    await sleep(bad ? 1500 : 2300); if (bad) return;
    C.booted?.(S); update(); S.autorun ? live(C.liveName, true) : home(); room.classList.remove('booting'); S.busy = false;
  }
  function off() { S.on = false; room.classList.add('isoff'); room.classList.remove('booting'); manage = false; $('#vol').classList.remove('on'); }
  async function restart(loops = 0) { S.busy = true; off(); await sleep(900); for (let i = 0; i < loops; i++) { await boot(true); off(); await sleep(450); } if (!loops) await boot(); }

  // ---------- remote ----------
  function volume(d) { if (d) { S.vol = Math.max(0, Math.min(100, S.vol + d)); S.mute = false; } const v = $('#vol'); $('u', v).style.height = (S.mute ? 0 : S.vol) + '%'; $('span', v).textContent = S.mute ? 'Mute' : S.vol; v.classList.add('on'); clearTimeout(volume.t); volume.t = setTimeout(() => v.classList.remove('on'), 1600); }
  function press(k) {
    const b = document.querySelector(`[data-key="${CSS.escape(k)}"]`);
    if (b) { b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), 150); }
    const beam = $('#beam'); beam.classList.remove('go'); void beam.offsetWidth; beam.classList.add('go'); $('#led').classList.add('hit'); setTimeout(() => $('#led').classList.remove('hit'), 120);
    if (S.busy) return; if (k === 'power') return S.on ? off() : boot(); if (!S.on) return;
    if (['up', 'down', 'left', 'right'].includes(k)) return move(k);
    if (k === 'ok') { const e = foc; if (!e) return; e.animate([{ scale: 1 }, { scale: .93 }, { scale: 1 }], 170); return setTimeout(() => foc === e && acts[e.id]?.(), 90); }
    if (k === 'back') return onBack?.(); if (k === 'volup') return volume(2); if (k === 'voldn') return volume(-2); if (k === 'mute') { S.mute = !S.mute; return volume(0); }
    if (/^\d$/.test(k) || k === '.') return onNum?.(k);
    if (k !== 'play') manage = false;
    if (k === 'home') return home(); if (k === 'settings') return settings(); if (k === 'apps') return appsScreen(); if (k.startsWith('app:')) return launch(k.slice(4));
    if (k === 'chup' || k === 'chdn') { ch = (ch + (screenName !== 'live' ? 0 : k === 'chup' ? 1 : 3)) % 4; return live(); }
    if (k === 'play' && screenName === 'app') { playing = !playing; $('.pause', top())?.classList.toggle('on', !playing); }
    if (k === 'mic') { open('mic', 'mic', `<div style="text-align:center"><div class="waves">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i style="animation-delay:${-i * .17}s"></i>`).join('')}</div>Listening</div>`, () => home()); timer = setTimeout(() => home(), 2600); }
  }
  let run = 0; const user = k => { run++; press(k); };
  $('#remote').addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) user(b.dataset.key); });
  layers.addEventListener('click', e => { const t = e.target.closest('.layer:last-child [data-f]'); if (t && !S.busy) { run++; focus(t); press('ok'); } });
  const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back', Backspace: 'back', h: 'home', p: 'power', s: 'settings', m: 'mute', '+': 'volup', '=': 'volup', '-': 'voldn', ' ': 'play' };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const k = map[e.key] || (/^[\d.]$/.test(e.key) ? e.key : '');
    const inPanel = e.target.closest('.panel,.view,.fold'); if (!k || inPanel || ((e.key === 'Enter' || e.key === ' ') && e.target.closest('button'))) return;
    e.preventDefault(); user(k);
  });
  $('#fold').onclick = () => $('#remote').classList.toggle('shut'); if (innerWidth <= 1080) $('#remote').classList.add('shut');

  // ---------- driving the remote automatically ----------
  function driver() {
    const mine = ++run, live = () => { if (mine !== run) throw new Error('stopped'); };
    const d = {
      async wait(ms) { await sleep(ms); live(); }, async tap(k, ms = 230) { live(); press(k); await d.wait(ms); },
      async ready() { if (!S.on && !S.busy) press('power'); while (S.busy || !S.on) await d.wait(150); },
      async pick(k) {
        let t; for (let i = 0; i < 25 && !(t = find(k)); i++) await d.wait(100); if (!t) throw new Error('missing ' + k);
        await d.wait(260);
        for (let i = 0; i < 16 && foc !== t; i++) {
          const a = foc.getBoundingClientRect(), b = t.getBoundingClientRect(), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, was = foc;
          const vert = dy > 0 ? 'down' : 'up', hor = dx > 0 ? 'right' : 'left', first = Math.abs(dy) > b.height * .5;
          await d.tap(first ? vert : hor); if (foc === was) await d.tap(first ? hor : vert); if (foc === was) focus(t);
        }
        if (foc !== t) focus(t); await d.tap('ok', 480);
      },
    }; return d;
  }
  async function auto(fn) { const d = driver(); try { await d.ready(); await fn(d); } catch (e) { if (e.message !== 'stopped') console.error(e); } }

  // ---------- terminal ----------
  const term = $('#term'); let working = false;
  const say = (t, cls = '') => { const s = document.createElement('span'); s.className = cls; s.textContent = t + '\n'; term.append(s); term.scrollTop = 1e6; };
  const tty = {
    async cmd(args) { const b = document.createElement('b'); term.append(b); b.textContent = '$ '; for (const c of `python3 tvclean.py 192.0.2.10${args}`) { b.textContent += c; term.scrollTop = 1e6; await sleep(11); } b.textContent += '\n'; await sleep(350); },
    async out(lines, ms = 60) { for (const l of lines) { Array.isArray(l) ? say(l[0], l[1]) : say(l); await sleep(ms); } }, sleep,
  };
  async function command(fn) { if (working) return; working = true; run++; lock(); try { while (S.busy) await sleep(100); await fn(api); say(''); } finally { working = false; lock(); update(); } }
  const lock = () => document.querySelectorAll('.cmds button,.tasks button,.view button').forEach(b => b.disabled = working);
  const api = { S, tty, home, restart, boot, off, sleep, toast, keypad, dialog, menu, say, auto, command, update, ready: async () => { if (!S.on) await boot(); } };

  $('#cmds').innerHTML = C.commands.map((c, i) => `<button class="btn ${i ? '' : 'main'}" id="c${i}">${c.t}</button>`).join('');
  C.commands.forEach((c, i) => $('#c' + i).onclick = () => command(c.run));
  $('#tasks').innerHTML = C.tasks.map((t, i) => `<li id="t${i}"><span class="tick">${icons.check}</span><div><strong>${t.t}</strong><small>${t.d}</small></div>${t.act ? `<button class="btn" id="b${i}">${t.b || 'Show me'}</button>` : ''}</li>`).join('');
  C.tasks.forEach((t, i) => { if (t.act) $('#b' + i).onclick = () => { if (!working) t.cmd ? command(t.act) : auto(t.act); }; });
  function update() {
    C.tasks.forEach((t, i) => $('#t' + i).classList.toggle('done', !!t.done(S))); const all = C.tasks.filter(t => t.act).every(t => t.done(S)), none = !C.tasks.some(t => t.done(S));
    $('#after').setAttribute('aria-pressed', all); $('#before').setAttribute('aria-pressed', none); stage.style.setProperty('--spd', S.fast ? .5 : 1);
  }
  const jump = to => { if (working || S.busy) return; run++; Object.assign(S, structuredClone(to)); S.on = true; room.classList.remove('isoff'); manage = false; update(); home(); };
  $('#before').onclick = () => jump(C.start); $('#after').onclick = () => jump({ ...C.start, ...C.end });

  // ---------- traffic ----------
  const tally = { ok: 0, no: 0 }; let ti = 0;
  function traffic() {
    if (S.on && !S.busy) {
      const list = C.traffic(S), h = list[ti++ % list.length], no = C.blocked(S, h), li = document.createElement('li');
      li.className = no ? 'no' : ''; li.innerHTML = `<span>${h}</span><em>${no ? 'blocked' : 'reached'}</em>`; $('#net').prepend(li); while ($('#net').children.length > 7) $('#net').lastChild.remove();
      $(no ? '#no' : '#ok').textContent = ++tally[no ? 'no' : 'ok'];
    }
  }
  for (let i = 0; i < 6; i++) traffic(); setInterval(traffic, 1300);
  update(); home(); say('Press a button above to run the tool on this simulated TV.\n');
  const ask2 = (title, text, back) => dialog(title, text, [['Restart now', () => restart()], ['Later', back]], back);
  window.demo = { S, keypad, ask: ask2, press, find, get screen() { return screenName; }, get focus() { return foc?.dataset.k; }, get working() { return working; } }; // for testing
}
