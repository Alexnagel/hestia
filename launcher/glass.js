// Glass that bends what is behind it. For each panel size this draws a map of a
// rounded lens edge once; the browser then uses it to shift the backdrop's pixels.
var Glass = (function () {
  var NS = 'http://www.w3.org/2000/svg', made = {}, mode = 'full';
  function el(name, attrs) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  // Red moves a pixel sideways, green up or down; 128 leaves it in place.
  function map(w, h, r, bezel) {
    var s = 0.5, W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s)), c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), im = x.createImageData(W, H), d = im.data, hw = w / 2, hh = h / 2;
    for (var j = 0, o = 0; j < H; j++) for (var i = 0; i < W; i++, o += 4) {
      var px = (i + 0.5) / s - hw, py = (j + 0.5) / s - hh;
      var qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r), nx, ny, dist;
      if (qx > 0 && qy > 0) { var l = Math.sqrt(qx * qx + qy * qy) || 1; nx = qx / l; ny = qy / l; dist = r - l; }
      else if (qx > qy) { nx = 1; ny = 0; dist = r - qx; } else { nx = 0; ny = 1; dist = r - qy; }
      var t = Math.max(0, Math.min(1, 1 - dist / bezel)), m = 1 - Math.sqrt(1 - t * t);
      d[o] = 128 - 127 * m * nx * (px < 0 ? -1 : 1); d[o + 1] = 128 - 127 * m * ny * (py < 0 ? -1 : 1); d[o + 2] = 128; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL();
  }
  function lens(w, h, r) {
    var id = 'lens-' + w + '-' + h + '-' + r;
    if (made[id]) return id;
    made[id] = true;
    var f = el('filter', { id: id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
    f.appendChild(el('feImage', { href: map(w, h, r, Math.min(34, h / 2.4)), x: 0, y: 0, width: w, height: h, result: 'm', preserveAspectRatio: 'none' }));
    f.appendChild(el('feGaussianBlur', { 'in': 'SourceGraphic', stdDeviation: 5, result: 'b' }));
    f.appendChild(el('feDisplacementMap', { 'in': 'b', in2: 'm', scale: 96, xChannelSelector: 'R', yChannelSelector: 'G' }));
    /** @type {Element} */ (document.getElementById('lenses')).appendChild(f);
    return id;
  }
  function apply(e) {
    var v = 'none', w = e.offsetWidth, h = e.offsetHeight;
    if (mode === 'blur') v = 'blur(16px) saturate(1.6)';
    if (mode === 'full' && w && h) v = 'url(#' + lens(w, h, Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, h / 2)) + ') saturate(1.55) brightness(1.06)';
    e.style.backdropFilter = v;
  }
  return {
    apply: apply,
    set: function (m) {
      mode = m;
      document.documentElement.className = 'g-' + m;
      var all = document.querySelectorAll('.glass');
      for (var i = 0; i < all.length; i++) apply(all[i]);
    }
  };
})();
