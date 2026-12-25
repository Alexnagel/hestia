(function () {
  'use strict';
  var G = window.Glasshouse, PLEX = 'cdp-30', COLS = 6, HOLD = 550, REFRESH = 2 * 60e3;
  var FIRST = [PLEX, 'youtube.leanback.v4', 'com.tvweb.iptv', 'com.apple.appletv', 'nlziet', 'videoland2021', 'sbs.eu.temp'];
  var SKIP = { 'com.webos.app.voice': 1, 'com.webos.app.discovery': 1 };
  var $ = function (/** @type {string} */ id) { return /** @type {HTMLElement} */ (document.getElementById(id)); };
  var stage = $('stage'), page = $('page'), info = $('info'), dots = $('dots'), menu = $('menu'), toast = $('toast');
  var conf = { service: '', sounds: true, glass: 'full', autoplay: true }, saved = /** @type {{ order: string[] | null, hidden: string[] }} */ ({ order: null, hidden: [] });
  /** @type {GlasshouseApp[]} */ var apps = [];
  /** @type {GlasshouseApp[]} */ var hiddenApps = [];
  /** @type {GlasshouseInput[]} */ var inputs = [];
  /** @type {{ state: string, items: Title[], tv: Title[], films: Title[], at: number }} */
  var list = { state: 'loading', items: [], tv: [], films: [], at: 0 };
  var colours = {};
  /** @type {[string, () => void][]} */ var menuItems = [];
  /** @type {Title | null} */ var detail = null;
  var rows = [], zone = 'row', r = 0, cols = {}, shelfAt = 0, shown = '', act = 0, menuAt = 0, moving = false;
  var covered = false, busy = false, rotate = 0, idleTimer = 0, toastTimer = 0;

  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function url(path) { return conf.service.replace(/\/+$/, '') + path; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function row() { return rows[r]; }
  function col() { return cols[row().key] || 0; }

  // ---- What is on the TV
  function loadApps() {
    G.catalogue(function (err, c) {
      if (err) { if (!apps.length) setTimeout(loadApps, 3000); return; }
      var all = c.apps.filter(function (a) { return !a.hidden && !SKIP[a.id]; });
      var rank = saved.order || FIRST;
      all = all.map(function (a, i) { var k = rank.indexOf(a.id); return { a: a, k: k < 0 ? 1000 + i : k }; }).sort(function (x, y) { return x.k - y.k; }).map(function (x) { return x.a; });
      apps = all.filter(function (a) { return saved.hidden.indexOf(a.id) < 0; });
      hiddenApps = all.filter(function (a) { return saved.hidden.indexOf(a.id) >= 0; });
      inputs = c.inputs.filter(function (i) { return !i.hidden && !i.unused; });
      build();
    });
  }
  function save() {
    G.storage.set('order', saved.order, function () {}); G.storage.set('hidden', saved.hidden, function () {});
  }

  // ---- What Plex has: Continue Watching and what was added lately
  var asked = 0;
  function loadList() {
    if (!conf.service) return setList('error', []);
    var mine = ++asked, stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 15000);
    fetch(url('/v1/continue'), { signal: stop.signal }).then(function (x) { return x.json(); }).then(function (b) {
      if (mine !== asked) return;
      if (b.items) setList(b.items.length ? 'ok' : 'empty', b.items, b.tv, b.films); else fail(b.error);
    }).catch(function () { if (mine === asked) fail('unreachable'); }).then(function () { clearTimeout(t); });
  }
  var retry = 0;
  function fail(why) {
    clearTimeout(retry); retry = setTimeout(function () { if (!covered) loadList(); }, 60000);
    if (list.items.length + list.tv.length + list.films.length && why !== 'token_rejected' && why !== 'no_token') return; // keep showing the last list
    setList(why === 'no_token' || why === 'token_rejected' ? 'signin' : 'error', []);
  }
  function setList(state, items, tv, films) {
    tv = tv || []; films = films || [];
    var was = shelfAt ? list.items[shelfAt] : null, same = state === list.state && JSON.stringify([items, tv, films]) === JSON.stringify([list.items, list.tv, list.films]);
    list = { state: state, items: items, tv: tv, films: films, at: Date.now() };
    if (!same) { shelfAt = Math.max(0, was ? items.map(function (x) { return x.id; }).indexOf(was.id) : 0); if (detail) { var id = detail.id; detail = items.concat(tv, films).filter(function (x) { return x.id === id; })[0] || detail; } else if (zone === 'shelf' && !items.length) zone = 'row'; build(); }
  }
  var NOTES = { empty: 'Nothing on the go. Start something in Plex and it shows up here.', error: 'Can’t reach the Plex service. Trying again every minute.', signin: 'The Plex service needs a new sign-in.' };

  // ---- Drawing
  function build(keepId) {
    if (!apps.length) return;
    var keep = rows.length ? row().key : 'dock', top = 762; keepId = keepId || focusId();
    page.textContent = ''; rows = [];
    add({ key: 'dock', cls: 'app', items: apps.slice(0, COLS), top: top }); top += 262;
    add({ key: 'plex', cls: 'wide', list: true, title: 'Continue Watching', items: list.items, top: top, pad: 60, step: 438, fit: 4, note: list.state === 'loading' ? null : NOTES[list.state] }); top += list.items.length || list.state === 'loading' ? 420 : 250;
    [['tv', 'Recently Added TV'], ['films', 'Recently Added Films']].forEach(function (x) {
      if (!list[x[0]].length) return;
      add({ key: x[0], cls: 'wide', list: true, added: true, title: x[1], items: list[x[0]], top: top, pad: 60, step: 438, fit: 4 }); top += 420;
    });
    for (var i = COLS, n = 0; i < apps.length; i += COLS, n++) { add({ key: 'apps' + n, cls: 'app', grid: true, title: n ? '' : 'Apps', items: apps.slice(i, i + COLS), top: top, pad: n ? 0 : 62 }); top += n ? 232 : 294; }
    if (inputs.length) add({ key: 'inputs', cls: 'input', title: 'Inputs', items: inputs, top: top + 10, pad: 60 });
    r = Math.max(0, rows.findIndex(function (x) { return x.key === keep; }));
    if (!row().items.length) r = 0;
    if (keepId) { var at = row().items.findIndex(function (x) { return x.id === keepId; }); if (at >= 0) cols[row().key] = at; }
    Glass.apply($('plate'));
    draw();
  }
  function add(R) {
    var e = mk('div', 'row' + (R.grid ? ' grid' : '')), t = mk('div', 'track');
    e.style.top = R.top + 'px'; t.style.top = (R.pad || 0) + 'px';
    if (R.key === 'dock') { var p = mk('div', 'glass'); p.id = 'plate'; e.appendChild(p); }
    if (R.title) e.appendChild(mk('h2', '', R.title));
    R.index = rows.length; R.el = e; R.track = t;
    R.tiles = R.items.map(function (x, i) { var c = tile(R, x); c.dataset.r = R.index; c.dataset.c = i; t.appendChild(c); return c; });
    if (R.key === 'plex' && list.state === 'loading') for (var i = 0; i < 5; i++) { var g = mk('div', 'tile wide ghost'); g.appendChild(mk('div', 'face')); t.appendChild(g); }
    if (R.note) e.appendChild(mk('div', 'note', R.note));
    e.appendChild(t); page.appendChild(e); rows.push(R);
  }
  function tile(R, x) {
    var e = mk('div', 'tile ' + R.cls), f = mk('div', 'face'), im;
    e.appendChild(f);
    if (R.cls === 'input') { f.textContent = x.title; return e; }
    var word = function () { f.textContent = ''; f.appendChild(mk('div', 'word', x.title)); };
    if (R.cls === 'app') {
      if (colours[x.id]) f.style.background = colours[x.id].tile;
      if (x.icon) { im = mk('img'); im.alt = ''; im.onload = function () { tint(x.id, im, f); }; im.onerror = word; im.src = x.icon; f.appendChild(im); } else word();
    } else if (x.wide || x.poster) { im = mk('img'); im.alt = ''; im.onerror = word; im.dataset.src = url(x.wide || x.poster); f.appendChild(im); } else word();
    if (R.cls === 'wide' && x.progress) { var bar = mk('div', 'bar'), fill = mk('i'); fill.style.width = Math.max(3, x.progress * 100) + '%'; bar.appendChild(fill); f.appendChild(bar); }
    e.appendChild(mk('div', 'name', x.title));
    if (R.cls === 'wide') e.appendChild(mk('div', 'sub', under(x, R.added)));
    return e;
  }
  // An icon's own edge colour fills its wide tile, so a square icon reads as one drawn wide.
  function tint(id, im, f) {
    if (!colours[id]) try {
      var c = document.createElement('canvas'), x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })); c.width = c.height = 16; x.drawImage(im, 0, 0, 16, 16);
      var d = x.getImageData(0, 0, 16, 16).data, edge = [], glow = [0, 0, 0, 0.001];
      for (var i = 0; i < 256; i++) {
        var o = i * 4, a = d[o + 3] / 255, cx = i % 16, cy = i >> 4, k;
        if ((cx === 1 || cx === 14 || cy === 1 || cy === 14) && a > 0.9) edge.push([d[o], d[o + 1], d[o + 2]]);
        var sat = Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]), w = a * sat;
        for (k = 0; k < 3; k++) glow[k] += d[o + k] * w; glow[3] += w;
      }
      var rgb = function (s) { return 'rgb(' + s.slice(0, 3).map(function (v) { return Math.round(v / s[3]); }).join(',') + ')'; };
      // The middle value ignores a logo that touches the edge.
      var mid = [0, 1, 2].map(function (n) { return edge.map(function (p) { return p[n]; }).sort(function (p, q) { return p - q; })[edge.length >> 1]; });
      colours[id] = { tile: edge.length > 24 ? 'rgb(' + mid.join(',') + ')' : '#2a2d34', glow: glow[3] > 1500 ? rgb(glow) : 'rgb(96,112,140)' };
    } catch (e) { colours[id] = { tile: '#2a2d34', glow: 'rgb(96,112,140)' }; }
    f.style.background = colours[id].tile;
    if (zone === 'row' && row().key === 'dock' && focusId() === id) shelf();
  }
  function epCode(x) { return [x.season == null ? '' : 'S' + x.season, x.number == null ? '' : 'E' + x.number].filter(Boolean).join(' '); }
  function len(n) { return (n >= 60 ? Math.floor(n / 60) + ' h ' : '') + n % 60 + ' min'; }
  function group(g) { return [g.season == null ? '' : g.season ? 'Season ' + g.season : 'Specials', g.episodes ? g.episodes + (g.episodes === 1 ? ' episode' : ' episodes') : ''].filter(Boolean).join('   '); }
  // Pictures load as focus gets near them, which saves memory on the TV.
  function near(x, n) {
    if (x.list && n <= r + 1) x.tiles.forEach(function (t, i) { var im = i <= (cols[x.key] || 0) + 5 && t.querySelector('img[data-src]'); if (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); } });
  }
  function under(x, added) {
    if (added && !x.left) return x.group ? group(x.group) : x.episode ? [epCode(x.episode), x.episode.title].filter(Boolean).join('   ') : x.year ? String(x.year) : '';
    return [x.episode && epCode(x.episode), x.left ? len(x.left) + ' left' : x.episode ? 'Next episode' : ''].filter(Boolean).join('   ');
  }
  function focusId() { var x = rows.length && row().items[col()]; return x ? x.id : null; }
  function focused() { return rows.length ? row().tiles[col()] : null; }

  function draw(dx, dy) {
    var old = page.querySelectorAll('.tile.on'), i, R = row();
    for (i = 0; i < old.length; i++) old[i].classList.remove('on', 'lifted');
    var plex = !!R.list, below = r > 0 && !plex;
    stage.className = (below ? 'below' : plex ? 'rows' : '') + (moving ? ' moving' : '') + (detail ? ' detail' : '');
    page.style.transform = 'translateY(' + -(below ? Math.max(0, R.top - 330) : plex ? R.top - 690 : 0) + 'px)';
    rows.forEach(function (x, n) { x.el.classList.toggle('away', n < r - (below ? 2 : 0) || (n === 0 && r > 0)); near(x, n); });
    if (R.step) R.track.style.transform = 'translateX(' + -clamp(col() - R.fit + 2, 0, Math.max(0, R.items.length - R.fit)) * R.step + 'px)';
    var t = focused();
    if (t && zone === 'row') {
      t.classList.add('on'); if (moving) t.classList.add('lifted');
      if (dx || dy) lean(t, dx, dy);
    }
    shelf();
  }
  // Tiles start tilted away from where focus came from and settle on a spring.
  function lean(t, dx, dy) {
    var f = t.firstChild, s = f.style;
    s.transition = 'none'; s.setProperty('--ry', dx * 11 + 'deg'); s.setProperty('--rx', -dy * 11 + 'deg');
    s.setProperty('--lx', (dx > 0 ? 8 : dx < 0 ? 92 : 40) + '%'); f.offsetWidth; s.transition = '';
    s.setProperty('--ry', '0deg'); s.setProperty('--rx', '0deg');
  }
  function nudge(dx, dy) {
    var t = zone === 'row' && focused(); if (!t) return;
    t.style.translate = dx * 9 + 'px ' + dy * 7 + 'px'; setTimeout(function () { t.style.translate = ''; }, 90); Sound.edge(x0(t));
  }
  function x0(t) { var b = t && t.getBoundingClientRect(), z = stage.getBoundingClientRect(); return b ? (b.left + b.width / 2 - z.left) / z.width * 1920 : 960; }

  // ---- The shelf behind everything
  function current() {
    if (detail) return detail;
    if (!rows.length) return null;
    if (row().list) return row().items[col()];
    return onPlex() ? list.items[shelfAt] : null;
  }
  function onPlex() { return row().key === 'dock' && focusId() === PLEX && list.items.length > 0; }
  var layer = 0, swap = 0, free = 0;
  function shelf() {
    if (!rows.length || (r && !row().list)) { plan(); return; }
    var m = current(), id = m ? row().key + 'm' + m.id + (detail ? 'd' : '') : 'a' + focusId() + ((colours[focusId()] || {}).glow || '');
    dots.textContent = '';
    if (onPlex() && !detail) list.items.forEach(function (_, i) { dots.appendChild(mk('i', i === shelfAt ? 'on' : '')); });
    if (id !== shown) {
      var artSame = shown.replace(/d$/, '') === id.replace(/d$/, '');
      shown = id;
      clearTimeout(swap); info.classList.add('swap');
      swap = setTimeout(function () { write(m); info.classList.remove('swap'); }, artSame ? 60 : 160);
      if (!artSame) backdrop(m, id);
    } else if (detail) marks();
    plan();
  }
  function backdrop(m, id) {
    var glow = (colours[focusId()] || {}).glow || 'rgb(96,112,140)';
    var wash = 'radial-gradient(90% 120% at 72% 8%, ' + glow + ', rgba(0,0,0,0) 72%), linear-gradient(160deg, #1a1e29, #06070a)';
    var show = function (css, im) {
      if (shown.replace(/d$/, '') !== id.replace(/d$/, '')) return;
      var b = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.bg')); layer = 1 - layer;
      b[layer].style.background = css; b[layer].classList.add('on'); b[1 - layer].classList.remove('on');
      var c = /** @type {CanvasRenderingContext2D} */ (/** @type {HTMLCanvasElement} */ ($('soft')).getContext('2d')), old = b[1 - layer];
      if (im) c.drawImage(im, 0, 0, 64, 36);
      else { c.fillStyle = '#0c0e14'; c.fillRect(0, 0, 64, 36); var g = c.createRadialGradient(46, 3, 0, 46, 3, 48); g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 36); }
      clearTimeout(free); free = setTimeout(function () { if (!old.classList.contains('on')) old.style.background = ''; }, 900); // give the old picture's memory back
    };
    if (!m || !m.art) return show(wash);
    var im = new Image();
    im.onload = function () { show('url("' + im.src + '") center / cover', im); };
    im.onerror = function () { show(wash); };
    im.src = url(m.art);
  }
  function write(m) {
    info.textContent = ''; if (!m) return;
    info.appendChild(mk('div', 'from', row().list ? row().title : 'Continue Watching'));
    var h = mk('h1', '', m.title);
    if (m.logo) { var im = mk('img'); im.alt = m.title; im.onerror = function () { im.replaceWith(h); }; im.src = url(m.logo); info.appendChild(im); } else info.appendChild(h);
    info.appendChild(mk('div', 'meta', (m.group ? [group(m.group), m.year] : m.episode ? [epCode(m.episode), m.episode.title] : [m.year]).concat(m.left ? len(m.left) + ' left' : m.minutes ? len(m.minutes) : '').filter(Boolean).join('   ')));
    info.appendChild(mk('p', '', m.summary));
    if (detail) {
      var a = mk('div'); a.id = 'acts';
      acts().forEach(function (x, i) { var b = mk('div', 'act', x[0]); b.dataset.act = i; a.appendChild(b); });
      info.appendChild(a); marks();
    }
  }
  /** @returns {[string, () => void][]} */
  function acts() { return [[detail && detail.progress ? 'Resume' : 'Play', playIt], ['Open Plex', function () { openApp(PLEX); }]]; }
  function marks() { var b = info.querySelectorAll('.act'); for (var i = 0; i < b.length; i++) b[i].classList.toggle('on', i === act); }
  function plan() {
    clearTimeout(rotate);
    if (conf.autoplay && !covered && zone === 'row' && rows.length && onPlex() && list.items.length > 1 && !stage.classList.contains('idle'))
      rotate = setTimeout(function () { page_(1); }, 9000);
  }
  function page_(d) { shelfAt = (shelfAt + d + list.items.length) % list.items.length; shelf(); }

  // ---- Opening
  function openApp(id, after) { go(function (cb) { G.open('app', id, cb); }, after); }
  function go(fn, after) {
    if (busy) return; busy = true;
    var t = zone === 'row' && focused(); if (t) t.classList.add('press');
    Sound.select(x0(t));
    // Let the click finish, then free the audio output before the app needs one.
    setTimeout(function () {
      Promise.resolve(Sound.close()).catch(function () {}).then(function () {
        fn(function (err) {
          busy = false; if (t) t.classList.remove('press');
          if (err) { say('That didn’t open. Try again.'); return; }
          if (after) after();
        });
      });
    }, 190);
  }
  function playIt() {
    var m = detail; if (!m) return;
    var id = m.id, title = m.title;
    openApp(PLEX, function () {
      fetch(url('/v1/play/' + id), { method: 'POST', headers: { 'X-Marquee': '1' } }).then(function (x) {
        if (!x.ok) say('Plex is open, but “' + title + '” couldn’t be started from here.');
      }).catch(function () { say('Plex is open, but “' + title + '” couldn’t be started from here.'); });
    });
  }
  function say(t) { toast.textContent = t; Glass.apply(toast); toast.classList.add('open'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('open'); }, 6000); }

  // ---- Options and moving apps
  function openMenu() {
    var R = row(), a = R.items[col()]; if (R.cls !== 'app') return ok();
    menuItems = [['Move', function () { moving = true; }], ['Hide', function () { hide(a); }]];
    if (hiddenApps.length) menuItems.push(['Show hidden apps (' + hiddenApps.length + ')', function () { saved.hidden = []; save(); loadApps(); }]);
    menu.textContent = ''; menuItems.forEach(function (m, i) { var e = mk('div', i ? '' : 'on', m[0]); e.dataset.menu = i; e.setAttribute('role', 'menuitem'); menu.appendChild(e); });
    var z = stage.getBoundingClientRect(), b = focused().getBoundingClientRect(), k = 1920 / z.width, h = 28 + 72 * menuItems.length;
    var x = (b.left - z.left) * k, y = (b.top - z.top) * k;
    menu.style.left = clamp(x + b.width * k / 2 - 200, 40, 1480) + 'px'; menu.style.top = (y - h - 26 > 20 ? y - h - 26 : y + b.height * k + 26) + 'px';
    menu.style.transformOrigin = y - h - 26 > 20 ? '50% 100%' : '50% 0';
    Glass.apply(menu); menu.classList.add('open'); menuAt = 0; zone = 'menu'; Sound.select(x0(focused()));
  }
  function closeMenu() { menu.classList.remove('open'); zone = 'row'; }
  function hide(a) {
    saved.hidden.push(a.id); hiddenApps.push(a); apps.splice(apps.indexOf(a), 1); save(); build();
    if (col() >= row().items.length) { cols[row().key] = Math.max(0, row().items.length - 1); draw(); }
    say(a.title + ' is hidden. Hold OK on any app to show it again.');
  }
  function shift(dx, dy) {
    var ar = rows.filter(function (x) { return x.cls === 'app'; }), at = ar.indexOf(row()) * COLS + col(), to = at + dx + dy * COLS;
    if (to < 0 || to >= apps.length || (dy && Math.floor(to / COLS) === Math.floor(at / COLS))) return nudge(dx, dy);
    var a = apps.splice(at, 1)[0]; apps.splice(to, 0, a);
    var R = ar[Math.floor(to / COLS)]; r = R.index; cols[R.key] = to % COLS;
    build(a.id); Sound.move(x0(focused()), 'small');
  }
  function drop() { moving = false; saved.order = apps.map(function (a) { return a.id; }); save(); draw(); Sound.select(x0(focused())); }

  // ---- Remote control
  function ok() {
    if (zone === 'menu') { var m = menuItems[menuAt]; closeMenu(); m[1](); draw(); return; }
    if (moving) return drop();
    if (detail) return acts()[act][1]();
    if (zone === 'shelf') return openDetail(list.items[shelfAt]);
    var R = row(), x = R.items[col()]; if (!x) return;
    if (R.list) return openDetail(x);
    if (R.key === 'inputs') return go(function (cb) { G.open('input', x.id, cb); });
    openApp(x.id);
  }
  var from = 'row';
  function openDetail(m) { from = zone; detail = m; act = 0; zone = 'detail'; Sound.select(); draw(); }
  function back() {
    if (zone === 'menu') { closeMenu(); draw(); return Sound.back(); }
    if (moving) { moving = false; loadApps(); return Sound.back(); }
    if (detail) { detail = null; zone = from; draw(); return Sound.back(); }
    if (zone === 'shelf') { zone = 'row'; draw(); return Sound.back(); }
    if (r || col()) { r = 0; cols = { dock: 0 }; draw(0, -1); return Sound.back(); }
    nudge(0, 0);
  }
  function move(dx, dy) {
    if (!rows.length) return;
    if (zone === 'menu') { var n = clamp(menuAt + dy, 0, menuItems.length - 1); if (n !== menuAt) { menuAt = n; Array.prototype.forEach.call(menu.children, function (e, i) { e.classList.toggle('on', i === n); }); Sound.move(960, 'small'); } return; }
    if (moving) return shift(dx, dy);
    if (detail) { var a = clamp(act + dx, 0, acts().length - 1); if (a !== act) { act = a; marks(); Sound.move(300, 'small'); } else Sound.edge(300); return; }
    if (zone === 'shelf') { if (dy > 0) { zone = 'row'; draw(0, 1); Sound.move(x0(focused())); } else if (dx) { page_(dx); Sound.move(960 + dx * 500, 'large'); } return; }
    if (dy) {
      if (dy < 0 && r === 0 && onPlex()) { zone = 'shelf'; draw(); return Sound.move(960, 'large'); }
      var next = r + dy; while (rows[next] && !rows[next].items.length) next += dy;
      if (!rows[next]) return nudge(0, dy);
      // Keep the column between app rows, so moving down a grid goes straight down.
      if (rows[next].cls === 'app') cols[rows[next].key] = clamp(row().cls === 'app' ? col() : cols[rows[next].key] || 0, 0, rows[next].items.length - 1);
      r = next;
    } else {
      var c = col() + dx; if (c < 0 || c >= row().items.length) return nudge(dx, 0);
      cols[row().key] = c;
    }
    draw(dx, dy); Sound.move(x0(focused()), row().cls === 'wide' ? 'large' : row().cls === 'input' ? 'small' : 'normal');
  }
  var ARROWS = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] }, hold = 0, down = false;
  function wake() {
    var was = stage.classList.contains('idle'); idle = false; stage.classList.remove('idle'); clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { idle = true; stage.classList.add('idle'); clearTimeout(rotate); }, 4 * 60e3);
    if (was) plan(); return was;
  }
  var idle = false;
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode, a = ARROWS[k];
    if (!a && k !== 13 && k !== 461 && k !== 27) return;
    e.preventDefault(); if (busy) return;
    if (wake()) return; // the first press only brings the picture back
    if (a) { cancelHold(); return move(a[0], a[1]); }
    if (k !== 13) { if (!e.repeat) back(); return; }
    if (e.repeat || down) return;
    down = true; hold = setTimeout(function () { hold = 0; if (zone === 'row' && !moving) openMenu(); }, HOLD);
  });
  function cancelHold() { clearTimeout(hold); hold = 0; }
  document.addEventListener('keyup', function (e) {
    if (e.keyCode !== 13 || !down) return; down = false;
    if (hold) { cancelHold(); if (!busy) ok(); }
  });

  // ---- Pointer and wheel
  /** @param {MouseEvent} e @param {string} what @returns {HTMLElement | null} */
  function at(e, what) { return e.target instanceof Element ? e.target.closest(what) : null; }
  var px = -1, py = -1;
  document.addEventListener('mousemove', function (e) {
    if (px >= 0 && Math.abs(e.clientX - px) + Math.abs(e.clientY - py) < 4) return; px = e.clientX; py = e.clientY;
    wake(); if (busy || moving) return;
    var t = at(e, '.tile,.act,[data-menu]'); if (!t) return;
    if (t.dataset.menu && zone === 'menu') return move(0, +t.dataset.menu - menuAt);
    if (t.dataset.act && detail) { if (+t.dataset.act !== act) { act = +t.dataset.act; marks(); Sound.move(300, 'small'); } return; }
    if (t.dataset.r && !detail && zone !== 'menu' && (+t.dataset.r !== r || Number(t.dataset.c) !== col() || zone !== 'row')) { zone = 'row'; r = +t.dataset.r; cols[row().key] = Number(t.dataset.c); draw(); Sound.move(x0(focused())); }
  });
  document.addEventListener('click', function (e) { if (!busy && at(e, '.tile.on,.act,[data-menu]')) ok(); });
  if (G.onWheel) G.onWheel(function (step, dir) { if (wake() || busy) return; dir === 'vertical' ? move(0, step) : move(step, 0); });

  // ---- Clock, settings and coming back
  var minute = 0;
  function tick() { $('time').textContent = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); clearTimeout(minute); if (!covered) minute = setTimeout(tick, 60000 - Date.now() % 60000 + 50); }
  function weather() { G.weather(function (err, w) { $('weather').textContent = !err && w && w.temp != null ? Math.round(w.temp) + '°' : ''; Glass.apply($('clock')); }); }
  var shiftAt = 0;
  setInterval(function () { if (covered) return; shiftAt = (shiftAt + 1) % 4; stage.style.translate = [0, 1, 1, 0][shiftAt] + 'px ' + [0, 0, 1, 1][shiftAt] + 'px'; }, 120000); // OLED care
  function settings(v) {
    var old = conf.service;
    ['service', 'sounds', 'glass', 'autoplay'].forEach(function (k) { if (v[k] !== undefined) conf[k] = v[k]; });
    Sound.enable(conf.sounds !== false); Glass.set(conf.glass); plan();
    if (conf.service !== old) loadList();
  }
  G.onCovered(function (c) {
    covered = c; tick(); clearTimeout(rotate); Sound.close();
    if (c) { clearTimeout(idleTimer); cancelHold(); down = false; if (moving) { moving = false; loadApps(); } return; }
    busy = false; wake(); weather(); plan(); if (Date.now() - list.at > REFRESH || list.state !== 'ok') loadList();
  });
  G.onHome(function () { if (zone === 'menu') closeMenu(); moving = false; detail = null; zone = 'row'; r = 0; cols = { dock: 0 }; if (rows.length) draw(); });
  G.onChanged(loadApps);
  G.storage.onChange(function () { G.storage.all(function (err, v) { if (!err) settings(v); }); });
  setInterval(function () { if (!covered) { weather(); if (Date.now() - list.at > REFRESH) loadList(); } }, 5 * 60e3);
  function fit() { var z = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = Math.abs(z - 1) < 0.002 ? '' : 'scale(' + z + ')'; }
  addEventListener('resize', fit); fit(); tick(); wake();
  G.storage.all(function (err, v) {
    v = v || {}; if (Array.isArray(v.order)) saved.order = v.order; if (Array.isArray(v.hidden)) saved.hidden = v.hidden;
    settings(v); if (!conf.service) loadList(); loadApps(); weather();
  });
  window.Iris = { state: function () { return { zone: zone, row: rows.length ? row().key : null, col: rows.length ? col() : null, focus: focusId(), detail: detail && detail.id, moving: moving, shelfAt: shelfAt, list: list.state, menu: menuAt }; } };
})();
