// Focus sounds, made here rather than sampled: a soft wooden knock whose pitch follows
// the size of what has focus and whose place follows it across the screen.
// The TV has few audio outputs and IPTV has failed on a busy one, so the output is let
// go after a short silence, and always before an app opens.
var Sound = (function () {
  /** @type {AudioContext | null} */ var ctx = null;
  var on = true, timer = 0, last = 0;
  var made = 0;
  function output() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ctx) { ctx = new C({ latencyHint: 'interactive' }); made++; }
    if (ctx.state === 'suspended') ctx.resume();
    clearTimeout(timer); timer = setTimeout(close, 8000);
    return ctx;
  }
  function close() { clearTimeout(timer); if (ctx) { var c = ctx; ctx = null; return c.close(); } return Promise.resolve(); }
  function voice(c, out, at, freq, level, ms, type) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq * 1.35, at); o.frequency.exponentialRampToValueAtTime(freq, at + 0.006);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + ms / 1000 + 0.01);
  }
  function play(notes, x, gap) {
    if (!on) return;
    var now = performance.now();
    if (now - last < (gap || 0)) return;
    var fast = now - last < 160 ? 0.6 : 1; last = now;
    try {
      var c = output(); if (!c) return;
      var pan = c.createStereoPanner(), low = c.createBiquadFilter();
      pan.pan.value = Math.max(-0.6, Math.min(0.6, ((x == null ? 960 : x) / 960 - 1) * 0.6));
      low.type = 'lowpass'; low.frequency.value = 3600;
      low.connect(pan); pan.connect(c.destination);
      var t = c.currentTime + 0.004;
      notes.forEach(function (n) { voice(c, low, t + (n[3] || 0), n[0], n[1] * fast, n[2], n[4]); });
    } catch (e) {}
  }
  var size = { small: 1.26, normal: 1, large: 0.8 };
  return {
    move: function (x, s) { var k = size[s] || 1; play([[415 * k, 0.09, 42], [1180 * k, 0.035, 16, 0, 'triangle']], x, 55); },
    select: function (x) { play([[262, 0.12, 80], [784, 0.04, 34, 0, 'triangle'], [392, 0.07, 95, 0.055]], x); },
    back: function (x) { play([[330, 0.08, 60], [220, 0.08, 90, 0.05]], x); },
    edge: function (x) { play([[150, 0.06, 45]], x, 180); },
    close: close,
    enable: function (v) { on = v; if (!v) close(); },
    state: function () { return { open: !!ctx, made: made }; }
  };
})();
