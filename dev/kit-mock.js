// Stands in for the script Glasshouse adds on the TV.
(function () {
  var q = new URLSearchParams(location.search), store = { service: q.get('service') || location.origin.replace(/:\d+$/, ':8099'), sounds: true, glass: q.get('glass') || 'full', autoplay: q.get('autoplay') !== '0' };
  var A = [['com.webos.app.discovery', 'Apps'], ['cdp-30', 'Plex'], ['com.apple.appletv', 'Apple TV'], ['youtube.leanback.v4', 'YouTube'], ['com.webos.app.multiviewsettings', 'Multi View'], ['com.webos.app.homeconnect', 'Home Hub'], ['com.webos.app.browser', 'Web Browser'], ['com.webos.app.mediadiscovery', 'Media Player'], ['nlziet', 'NLZIET'], ['videoland2021', 'Videoland'], ['sbs.eu.temp', 'KIJK'], ['org.webosbrew.hbchannel', 'Homebrew Channel'], ['com.tvweb.dashboard', 'Glasshouse'], ['com.tvweb.iptv', 'Glasshouse IPTV'], ['com.webos.app.voice', 'Voice']];
  var covered = [], home = [], log = window.kitLog = [];
  window.kit = { cover: function (v) { covered.forEach(function (f) { f(v); }); }, home: function () { home.forEach(function (f) { f(); }); }, store: store };
  /** @param {Function} cb @param {...any} rest */
  function later(cb, ...rest) { setTimeout(function () { cb.apply(null, rest); }, 30); }
  window.Glasshouse = {
    version: 8,
    catalogue: function (cb) { later(cb, null, { apps: A.map(function (a) { return { id: a[0], title: a[1], icon: '/icons/' + a[0] + '.png', hidden: false }; }), inputs: [{ id: 'i0', title: 'Live TV' }, { id: 'i1', title: 'PlayStation 5' }, { id: 'i2', title: 'HDMI 2' }, { id: 'i3', title: 'HDMI 3', unused: true }] }); },
    open: function (kind, id, cb) { log.push(['open', kind, id, Sound.state().open]); later(cb, q.get('open') === 'fail' ? new Error('no') : null); },
    weather: function (cb) { later(cb, null, { temp: 4.2, unit: 'C' }); },
    storage: { all: function (cb) { later(cb, null, Object.assign({}, store)); }, get: function (k, cb) { later(cb, null, store[k]); }, set: function (k, v, cb) { store[k] = v; log.push(['set', k, JSON.stringify(v)]); later(cb, null); }, onChange: function () {} },
    onCovered: function (f) { covered.push(f); }, onHome: function (f) { home.push(f); }, onChanged: function () {}, onWheel: function () {}
  };
})();
