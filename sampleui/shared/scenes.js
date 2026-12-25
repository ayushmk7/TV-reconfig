// Procedural "video" so the demo needs no image or video files.
const Scenes = {
  rnd: n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); },
  sky(c, w, h, a, b) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); },
  ridge(c, w, h, base, amp, shift, color, seed) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) {
      const p = (x + shift) / w;
      c.lineTo(x, h * base - h * amp * (Math.sin(p * 5 + seed) * .5 + Math.sin(p * 11 + seed * 2) * .3 + Math.sin(p * 23 + seed * 3) * .12));
    }
    c.lineTo(w, h); c.fill();
  },
  disc(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); },
  coast(c, w, h, t) {
    this.sky(c, w, h, '#21406b', '#f7a072');
    this.disc(c, w * .66, h * .47, h * .17, '#ffd9a0');
    this.ridge(c, w, h, .56, .09, 300, '#5a4a73', 2);
    ['#c9697a', '#8f5478', '#553f6b', '#2c2b52'].forEach((k, i) => {
      c.fillStyle = k; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, h * (.6 + i * .1) + Math.sin(x / w * (9 - i) + t * (.5 + i * .25)) * h * (.008 + i * .006));
      c.lineTo(w, h); c.fill();
    });
    c.fillStyle = '#ffe2b566';
    for (let i = 0; i < 16; i++) { const y = .61 + i * .022, s = (Math.sin(t * 1.6 + i * 2) + 1.3) * w * .03; c.fillRect(w * .66 - s / 2 + Math.sin(i * 9) * w * .02, h * y, s, h * .006); }
    c.strokeStyle = '#2b2647'; c.lineWidth = h * .005;
    for (let i = 0; i < 4; i++) { const x = (t * 14 + i * 90) % (w * 1.2) - w * .1, y = h * (.2 + i * .04), f = Math.sin(t * 6 + i) * h * .012; c.beginPath(); c.moveTo(x - 9, y - f); c.quadraticCurveTo(x - 4, y - 4, x, y); c.quadraticCurveTo(x + 4, y - 4, x + 9, y - f); c.stroke(); }
  },
  peaks(c, w, h, t) {
    this.sky(c, w, h, '#16324f', '#9fc9d6');
    this.disc(c, w * .74, h * .24, h * .07, '#fdf3d7');
    [['#7fa9bd', .55, .2], ['#527f98', .66, .19], ['#2c566f', .78, .15], ['#12303f', .92, .1]].forEach((r, i) => {
      this.ridge(c, w, h, r[1], r[2], t * (3 + i * 5), r[0], i * 3 + 1);
      c.fillStyle = 'rgba(215,235,240,.10)'; c.beginPath(); c.ellipse(w * ((t * .012 * (i + 1) + i * .37) % 1.6 - .3), h * r[1], w * .4, h * .05, 0, 0, 7); c.fill();
    });
    c.fillStyle = '#0a1e29';
    for (let i = 0; i < 26; i++) { const x = ((i * 53 - t * 24) % (w + 60) + w + 60) % (w + 60) - 30, s = h * (.13 + this.rnd(i) * .12); c.beginPath(); c.moveTo(x, h - s); c.lineTo(x + s * .22, h); c.lineTo(x - s * .22, h); c.fill(); }
  },
  city(c, w, h, t) {
    this.sky(c, w, h, '#0c1030', '#7a3b69');
    this.disc(c, w * .22, h * .2, h * .06, '#f6ead0');
    [['#3a2a55', .42, 9], ['#241d42', .55, 16], ['#110f28', .72, 28]].forEach((l, i) => {
      const bw = w * (.07 + i * .02), n = Math.ceil(w / bw) + 2, off = t * l[2] % bw, first = Math.floor(t * l[2] / bw);
      for (let b = 0; b < n; b++) {
        const id = first + b + i * 100, top = h * (l[1] - this.rnd(id) * .25), x = b * bw - off;
        c.fillStyle = l[0]; c.fillRect(x, top, bw * .9, h);
        for (let r = 0; r < 14; r++) for (let q = 0; q < 4; q++) if (this.rnd(id * 31 + r * 7 + q) > .62) {
          c.fillStyle = this.rnd(id + r + q + Math.floor(t / 4)) > .1 ? '#ffcf7dbb' : '#ffcf7d33'; c.fillRect(x + bw * (.12 + q * .19), top + h * (.03 + r * .045), bw * .09, h * .018);
        }
      }
    });
    c.fillStyle = '#07071a'; c.fillRect(0, h * .9, w, h);
    for (let i = 0; i < 12; i++) { const a = i % 2, x = a ? (t * 120 + i * 140) % (w + 80) - 40 : w - (t * 95 + i * 160) % (w + 80); c.fillStyle = a ? '#ff5a4a' : '#fff1c9'; c.fillRect(x, h * (a ? .945 : .925), w * .022, h * .009); }
  },
  space(c, w, h, t) {
    this.sky(c, w, h, '#070a1c', '#1d2350');
    for (let i = 0; i < 110; i++) { c.globalAlpha = .35 + .65 * Math.abs(Math.sin(t * .8 + i)); this.disc(c, (this.rnd(i) * w - t * (2 + i % 5) + w * 40) % w, this.rnd(i + 200) * h, h * (.0015 + this.rnd(i + 9) * .003), '#fff'); }
    c.globalAlpha = 1;
    const x = w * .7, y = h * .46, r = h * .25, g = c.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, '#ffc48a'); g.addColorStop(.6, '#c2527a'); g.addColorStop(1, '#3a1d55');
    c.strokeStyle = '#ffe0b3aa'; c.lineWidth = h * .018; c.beginPath(); c.ellipse(x, y, r * 1.8, r * .4, -.3, Math.PI, 7 - .72); c.stroke();
    this.disc(c, x, y, r, g);
    c.beginPath(); c.ellipse(x, y, r * 1.8, r * .4, -.3, 0, Math.PI); c.stroke();
    const s = (t * .03 % 1.3) - .15; c.fillStyle = '#dfe7ff'; c.beginPath(); c.moveTo(w * s, h * .7 - s * 40); c.lineTo(w * s - 16, h * .7 - 5 - s * 40); c.lineTo(w * s - 12, h * .7 + 4 - s * 40); c.fill();
  },
  match(c, w, h, t) {
    for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#2f8f46' : '#2a8240'; c.fillRect(i * w / 10, 0, w / 10 + 1, h); }
    c.strokeStyle = '#ffffffb0'; c.lineWidth = h * .006; c.strokeRect(w * .05, h * .08, w * .9, h * .84);
    c.beginPath(); c.moveTo(w / 2, h * .08); c.lineTo(w / 2, h * .92); c.moveTo(w / 2 + h * .14, h / 2); c.arc(w / 2, h / 2, h * .14, 0, 7); c.stroke();
    c.strokeRect(w * .05, h * .28, w * .13, h * .44); c.strokeRect(w * .82, h * .28, w * .13, h * .44);
    const bx = w * (.5 + .33 * Math.sin(t * .7)), by = h * (.5 + .27 * Math.sin(t * 1.13));
    for (let i = 0; i < 20; i++) {
      const x = w * (.12 + this.rnd(i) * .76) * .75 + bx * .25 + Math.sin(t * 1.2 + i) * w * .02, y = h * (.14 + this.rnd(i + 50) * .72) * .8 + by * .2 + Math.cos(t + i) * h * .03;
      c.fillStyle = '#0003'; c.beginPath(); c.ellipse(x + 4, y + 5, h * .022, h * .012, 0, 0, 7); c.fill();
      this.disc(c, x, y, h * .019, i % 2 ? '#f4f4f4' : '#e0332c');
    }
    this.disc(c, bx, by, h * .011, '#fff');
  },
  soda(c, w, h, t) {
    c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h);
    const x = w * .74, y = h * .5; c.fillStyle = '#ffbf0a';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + t * .12; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * w, y + Math.sin(a) * w); c.lineTo(x + Math.cos(a + .26) * w, y + Math.sin(a + .26) * w); c.fill(); }
    c.save(); c.translate(x, y + Math.sin(t * 1.5) * h * .012); c.rotate(.14 + Math.sin(t * .8) * .04);
    const cw = h * .17, ch = h * .36, g = c.createLinearGradient(-cw, 0, cw, 0);
    g.addColorStop(0, '#0b7a4b'); g.addColorStop(.3, '#2fd487'); g.addColorStop(.55, '#12a566'); g.addColorStop(1, '#065a37');
    c.fillStyle = g; c.beginPath(); c.roundRect(-cw, -ch, cw * 2, ch * 2, cw * .28); c.fill();
    c.fillStyle = '#dfe6e6'; c.beginPath(); c.ellipse(0, -ch, cw * .86, cw * .17, 0, 0, 7); c.fill();
    this.disc(c, 0, -ch * .1, cw * .72, '#fff7c2'); c.fillStyle = '#e8402a'; c.font = `900 ${cw * .52}px system-ui`; c.textAlign = 'center'; c.fillText('Fizzo', 0, ch * .02);
    c.restore();
    for (let i = 0; i < 24; i++) { const p = (t * .16 + this.rnd(i)) % 1; c.globalAlpha = 1 - p; this.disc(c, w * (.5 + this.rnd(i + 70) * .48), h * (1 - p), h * (.006 + this.rnd(i + 5) * .012), '#fff'); }
    c.globalAlpha = 1; c.textAlign = 'left';
  },
  car(c, w, h, t) {
    this.sky(c, w, h, '#ff8e5e', '#ffd9b8'); this.disc(c, w * .3, h * .45, h * .13, '#fff0d6');
    this.ridge(c, w, h, .6, .12, t * 20, '#c4566a', 4); this.ridge(c, w, h, .68, .07, t * 50, '#7d3557', 7);
    c.fillStyle = '#2b2233'; c.fillRect(0, h * .74, w, h); c.fillStyle = '#ffe9c9';
    for (let i = 0; i < 9; i++) c.fillRect(((i * w / 6 - t * 330) % (w * 1.5) + w * 1.5) % (w * 1.5) - w * .2, h * .9, w * .08, h * .012);
    const x = w * .7, y = h * .8 + Math.sin(t * 9) * h * .002, u = h * .1;
    c.fillStyle = '#0003'; c.beginPath(); c.ellipse(x, y + u * .42, u * 2.8, u * .16, 0, 0, 7); c.fill();
    c.fillStyle = '#f2f5f8'; c.beginPath(); c.moveTo(x - u * 2.6, y + u * .2); c.quadraticCurveTo(x - u * 2.7, y - u * .5, x - u * 1.8, y - u * .6); c.quadraticCurveTo(x - u * .8, y - u * 1.5, x + u * .3, y - u * 1.4); c.quadraticCurveTo(x + u * 1.2, y - u * 1.2, x + u * 1.6, y - u * .6); c.quadraticCurveTo(x + u * 2.7, y - u * .4, x + u * 2.6, y + u * .2); c.fill();
    c.fillStyle = '#34405a'; c.beginPath(); c.moveTo(x - u * 1.4, y - u * .62); c.quadraticCurveTo(x - u * .6, y - u * 1.3, x + u * .3, y - u * 1.22); c.quadraticCurveTo(x + u, y - u * 1.05, x + u * 1.3, y - u * .62); c.fill();
    [-1.6, 1.6].forEach(o => { this.disc(c, x + u * o, y + u * .15, u * .46, '#17131d'); this.disc(c, x + u * o, y + u * .15, u * .28, '#b9c1cc'); c.strokeStyle = '#17131d'; c.lineWidth = u * .06; for (let i = 0; i < 5; i++) { const a = t * 14 + i * 1.257; c.beginPath(); c.moveTo(x + u * o, y + u * .15); c.lineTo(x + u * o + Math.cos(a) * u * .28, y + u * .15 + Math.sin(a) * u * .28); c.stroke(); } });
  },
  still(kind, t, w = 320, h = 180) {
    const k = kind + t, cache = this.cache ||= {};
    if (!cache[k]) { const v = document.createElement('canvas'); v.width = w; v.height = h; this[kind](v.getContext('2d'), w, h, t); cache[k] = v.toDataURL('image/jpeg', .85); }
    return cache[k];
  },
};
