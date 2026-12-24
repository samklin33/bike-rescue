/* 補車俠：所有畫面。只讀模擬狀態，不改它。 */
(function (root) {
  'use strict';
  const Sim = root.Sim, { W, H, X, Y, NODES } = Sim;
  const TAU = Math.PI * 2, clamp = Sim.clamp;
  const FONT = '"Huninn","jf-openhuninn-2.1","PingFang TC","Microsoft JhengHei","Noto Sans TC","Heiti TC",sans-serif';
  const INK = '#2a211c', PINK = '#ff4d93', RED = '#e0342b', BLUE = '#1f63c6', GREEN = '#1d9a54', YEL = '#ffc928', PAPER = '#fff7e2';

  let cv, c, vw = 0, vh = 0, dpr = 1, zoom = 1, baseZoom = 1, calm = false, time = 0;
  const cam = { x: 850, y: 1420, lx: 0, ly: 0 }, shake = { p: 0 };
  let fx = [], skids = [], bubbles = [], ink = {};
  let rain = [], flash = 0, tipLoad = 0;

  /* ───── 小工具 ───── */
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgbCache = {};
  function shade(h, k) { const key = h + k; if (rgbCache[key]) return rgbCache[key]; const q = hex(h); return (rgbCache[key] = `rgb(${q.map(v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255)).join()})`); }
  function rr(g, x, y, w, h, r) { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); }
  function sprite(w, h, k, fn) { const s = document.createElement('canvas'); s.width = w * k; s.height = h * k; const g = s.getContext('2d'); g.scale(k, k); fn(g); s.lw = w; s.lh = h; return s; }
  function text(g, str, x, y, size, fill, stroke, lw, align) {
    g.font = `900 ${size}px ${FONT}`; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || size * 0.28; g.strokeText(str, x, y); }
    g.fillStyle = fill; g.fillText(str, x, y);
  }

  /* ───── 腳踏車貼圖（桃紅色，全台北最醒目） ───── */
  function drawBike(g, x, y, s, col) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = g.lineJoin = 'round';
    const line = (w, st, f) => { g.lineWidth = w; g.strokeStyle = st; g.beginPath(); f(); g.stroke(); };
    const frame = () => { g.moveTo(-10, 0); g.lineTo(-4, -11); g.lineTo(8, -11); g.lineTo(0, 0); g.closePath(); g.moveTo(-10, 0); g.lineTo(0, 0); g.moveTo(8, -13); g.lineTo(11, 0); };
    for (const wx of [-10, 11]) { circ(g, wx, 0, 6.5); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3.4; g.strokeStyle = INK; g.stroke(); }
    line(6.5, INK, frame); line(3.6, col || PINK, frame);
    line(4, INK, () => { g.moveTo(-7.5, -14); g.lineTo(-1.5, -14); });
    line(3, INK, () => { g.moveTo(5, -16); g.lineTo(9, -16); g.lineTo(8, -12); });
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.6; rr(g, 9.5, -16, 8, 6, 1.5); g.fill(); g.stroke();
    g.restore();
  }
  let SP = {};
  function makeSprites() {
    SP.bike = sprite(46, 32, 3, g => drawBike(g, 22, 23, 1));
    SP.glow = {};
    for (const [n, col] of [['warm', '255,196,96'], ['pink', '255,77,147'], ['blue', '90,170,255'], ['red', '255,80,50'], ['white', '255,244,214']])
      SP.glow[n] = sprite(128, 128, 1, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${col},.75)`); q.addColorStop(0.35, `rgba(${col},.3)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    SP.beam = sprite(300, 200, 1, g => { const q = g.createRadialGradient(0, 100, 10, 0, 100, 290); q.addColorStop(0, 'rgba(255,240,190,.75)'); q.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 82); g.lineTo(300, 0); g.lineTo(300, 200); g.lineTo(0, 118); g.fill(); });
    SP.tree = [0, 1, 2].map(i => sprite(76, 76, 2, g => {
      const cols = ['#4fa648', '#3c9450', '#7ab83c'][i];
      const blob = r => { g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + i; g.moveTo(38 + Math.cos(a) * 15 + r, 38 + Math.sin(a) * 15); g.arc(38 + Math.cos(a) * 15, 38 + Math.sin(a) * 15, r, 0, TAU); } };
      blob(17); g.fillStyle = INK; g.fill(); blob(14.5); g.fillStyle = cols; g.fill(); circ(g, 38, 38, 18); g.fill();
      g.fillStyle = shade(cols, 0.25); circ(g, 31, 29, 9); g.fill(); circ(g, 45, 34, 5); g.fill();
    }));
    SP.palm = sprite(70, 70, 2, g => { g.lineCap = 'round'; for (const [w, col] of [[9, INK], [5, '#58ad45']]) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(35, 35); g.quadraticCurveTo(35 + Math.cos(a) * 18, 35 + Math.sin(a) * 18, 35 + Math.cos(a + 0.35) * 28, 35 + Math.sin(a + 0.35) * 28); g.stroke(); } circ(g, 35, 35, 4); g.fillStyle = '#a8743c'; g.fill(); });
  }

  /* ───── 城市佈景 ───── */
  const ROOF = ['#d9503c', '#3f9a78', '#4d8fc4', '#e8a13a', '#c9beb0', '#d9503c', '#7cae9c', '#ded3bf'];
  const WALL = ['#f0d9b5', '#e9b9a0', '#d8dcc8', '#f3e6cf', '#c8d8dc', '#e6c36a'];
  const SIGNS = ['珍奶', '排骨飯', '補習班', '影印', '鎖印', '檳榔', '當鋪', '眼鏡行', '藥局', '早餐店', '鹹酥雞', 'KTV', '修機車', '牛肉麵', '滷肉飯', '夾娃娃', '算命', '自助洗', '刮刮樂', '永和豆漿', '蚵仔煎', '水電行', '手搖飲', '麻將館', '房屋仲介'];
  const SIGNC = [['#e0342b', '#fff3c4'], ['#ffc928', '#c21d1d'], ['#1d9a54', '#fff'], ['#1f63c6', '#fff'], ['#ff4d93', '#fff'], ['#fff7e2', '#c21d1d']];
  const props = [], trees = [], lamps = [];
  function buildScenery() {
    const r = Sim.makeRng(20), pick = a => a[Math.floor(r() * a.length)];
    let sg = 0;
    const box = (x0, y0, x1, y1, h, o) => { const b = Object.assign({ k: 'box', x0, y0, x1, y1, h, wall: pick(WALL), roof: pick(ROOF), deco: Math.floor(r() * 6), ph: r() }, o); b.cx = (x0 + x1) / 2; b.cy = (y0 + y1) / 2; props.push(b); return b; };
    const special = (k, x0, y0, x1, y1, o) => props.push(Object.assign({ k, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }, o));
    const tree = (x, y, k) => trees.push({ x, y, k: k === undefined ? Math.floor(r() * 3) : k, s: 0.75 + r() * 0.5 });
    const fill = (a, sx, sy, hmin, hmax, o, signP) => {
      const [x0, y0, x1, y1] = a, p = 14, w = x1 - x0 - 2 * p, h = y1 - y0 - 2 * p, n = Math.max(1, Math.round(w / sx)), m = Math.max(1, Math.round(h / sy));
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const g = 4, bx = x0 + p + w * i / n + g, by = y0 + p + h * j / m + g, bw = w / n - 2 * g, bh = h / m - 2 * g;
        const edge = j === 0 || j === m - 1;
        const b = box(bx, by, bx + bw, by + bh, mix(hmin, hmax, r()), o ? o(r) : 0);
        if (edge && r() < signP && bw > 40) { b.sign = SIGNS[sg++ % SIGNS.length]; b.sc = pick(SIGNC); b.sd = j === 0 && (m > 1 || r() < 0.5) ? -1 : 1; b.sx = r() < 0.5 ? 0.2 : 0.8; }
      }
    };
    for (const a of Sim.AREAS) {
      const [x0, y0, x1, y1, th] = a, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (th === 'home') fill(a, 96, 104, 0.07, 0.15, 0, 0.45);
      else if (th === 'old') fill(a, 74, 74, 0.05, 0.1, q => ({ roof: q() < 0.6 ? '#b8543f' : '#8f6a55', wall: '#d98f6c', deco: 9 }), 0.6);
      else if (th === 'office') fill(a, 145, 115, 0.17, 0.3, q => ({ wall: q() < 0.5 ? '#9cc7d1' : '#c5cfd8', roof: q() < 0.5 ? '#b9c2c6' : '#8fa3ad', glass: 1 }), 0.3);
      else if (th === 'tech') fill(a, 140, 130, 0.14, 0.22, q => ({ wall: '#7fc4c9', roof: q() < 0.5 ? '#d7e4e0' : '#9fb8b8', glass: 1 }), 0.2);
      else if (th === 'neon') fill(a, 98, 114, 0.1, 0.2, q => ({ wall: pick(['#ef8fb0', '#f7c948', '#7fc8c2', '#e9674f']), neon: 1 }), 1);
      else if (th === 'market') {
        const w = x1 - x0;
        fill([x0, y0, x1, y0 + (y1 - y0) * 0.5], 100, 80, 0.07, 0.12, 0, 0.3);
        for (let i = 0; i < Math.floor(w / 44); i++) special('stall', x0 + 16 + i * 44, y1 - 58, x0 + 54 + i * 44, y1 - 18, { col: pick(['#e0342b', '#1f63c6', '#1d9a54', '#ff8a1f']), h: 0.05, t: pick(['雞排', '蚵煎', '豆花', '滷味', '串烤', '芋圓', '射氣球']) });
      } else if (th === 'hill') { const n = (x1 - x0) * (y1 - y0) / 4200; for (let i = 0; i < n; i++) tree(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)); }
      else if (th === 'hotel') { for (let i = 0; i < 60; i++) { const tx = x0 + r() * (x1 - x0), ty = y0 + r() * (y1 - y0); if (tx < 700 || ty < 130) tree(tx, ty); } special('hotel', 750, 190, 960, 310); }
      else if (th === 'bank') { for (let i = 0; i < (y1 - y0) / 70; i++) tree(cx + (r() - 0.5) * 30, y0 + 40 + i * 70); }
      else if (th === 'park') { for (let i = 0; i < 26; i++) { const e = r() * TAU; tree(cx + Math.cos(e) * 118, cy + Math.sin(e) * 88); } }
      else if (th === 't101') { special('t101', cx - 52, cy - 52, cx + 52, cy + 52); }
      else if (th === 'cks') special('cks', cx - 62, cy - 55, cx + 62, cy + 55);
      else if (th === 'dome') special('dome', cx - 120, cy - 95, cx + 120, cy + 95);
      else if (th === 'main') special('main', x0 + 26, y0 + 26, x1 - 26, y1 - 26);
      else if (th === 'temple') { special('temple', cx - 95, cy - 60, cx + 95, cy + 60, { t: y0 < 1000 ? '行天宮' : '龍山寺' }); for (const q of [-1, 1]) for (const p of [-1, 1]) tree(cx + q * 122, cy + p * 88); }
      else if (th === 'airport') special('plane', cx - 90, cy - 60, cx + 90, cy + 60);
      else if (th === 'campus') { fill([x0, y0, x1, cy + 10], 140, 120, 0.09, 0.13, () => ({ wall: '#c46b4d', roof: '#e7d7b8', deco: 9 }), 0); for (let i = 0; i < 6; i++) tree(x0 + 30 + i * 48, y1 - 40); }
      else if (th === 'ntu') { box(cx - 80, y0 + 18, cx + 80, y0 + 88, 0.13, { wall: '#c9835c', roof: '#a5502f', deco: 9 }); box(cx - 20, y0 + 30, cx + 20, y0 + 76, 0.2, { wall: '#c9835c', roof: '#d9b98a', deco: 8 }); for (let i = 0; i < 4; i++) for (const q of [-34, 34]) tree(cx + q, y0 + 112 + i * 30, 9); for (let i = 0; i < 3; i++) for (const q of [-110, 110]) tree(cx + q, y0 + 50 + i * 60); }
      else if (th === 'zoo') { for (let i = 0; i < 22; i++) { const q = r() * TAU; tree(cx + Math.cos(q) * 122, cy + Math.sin(q) * 84); } special('panda', cx - 60, cy - 50, cx + 60, cy + 50); }
    }
    for (const rd of Sim.ROADS) for (let q = rd.a + 110; q < rd.b - 60; q += 180) {
      const s = (q / 180 | 0) % 2 ? 1 : -1; const x = rd.v ? rd.p + s * 66 : q, y = rd.v ? q : rd.p + s * 66;
      if (!Sim.RIVERS.some(v => x > v.x && x < v.x + v.w && y > v.y && y < v.y + v.h)) lamps.push({ x, y });
    }
    props.push(...trees.map(t => Object.assign(t, { k2: t.k, k: 'tree', cx: t.x, cy: t.y, x0: t.x - 30, x1: t.x + 30, y0: t.y - 30, y1: t.y + 30 })));
  }

  const P = (x, y, h) => [cam.x + (x - cam.x) * (1 + h), cam.y + (y - cam.y) * (1 + h)];
  function quad(a, b, d, e, fill) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); }
  // 一個有高度的盒子；只畫鏡頭看得到的牆
  function box3(x0, y0, x1, y1, h0, h1, wall, roof, windows, night) {
    c.strokeStyle = INK; c.lineWidth = 2.2; c.lineJoin = 'round';
    const lo = [P(x0, y0, h0), P(x1, y0, h0), P(x1, y1, h0), P(x0, y1, h0)], hi = [P(x0, y0, h1), P(x1, y0, h1), P(x1, y1, h1), P(x0, y1, h1)];
    const face = (i, j, k, len) => {
      quad(lo[i], lo[j], hi[j], hi[i], shade(wall, k));
      if (!windows) return;
      const dx = hi[i][0] - lo[i][0], dy = hi[i][1] - lo[i][1]; if (dx * dx + dy * dy < 150) return;
      const n = Math.max(1, Math.round(len / 24)), rows = h1 - h0 > 0.15 ? 3 : 2;
      c.beginPath();
      for (let a = 0; a < n; a++) for (let b = 0; b < rows; b++) {
        const u0 = (a + 0.25) / n, u1 = (a + 0.75) / n, v0 = (b + 0.3) / rows, v1 = (b + 0.75) / rows;
        const q = (u, v) => { const lx = mix(lo[i][0], lo[j][0], u), ly = mix(lo[i][1], lo[j][1], u), hx = mix(hi[i][0], hi[j][0], u), hy = mix(hi[i][1], hi[j][1], u); return [mix(lx, hx, v), mix(ly, hy, v)]; };
        const A = q(u0, v0), B = q(u1, v0), C = q(u1, v1), D = q(u0, v1);
        c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(C[0], C[1]); c.lineTo(D[0], D[1]); c.closePath();
      }
      c.fillStyle = night > 0.4 ? '#ffe27a' : windows === 2 ? '#e6fbff' : '#5d7f8c'; c.fill();
    };
    if (cam.y < y0) face(0, 1, -0.12, x1 - x0);
    if (cam.y > y1) face(3, 2, 0, x1 - x0);
    if (cam.x < x0) face(0, 3, -0.24, y1 - y0);
    if (cam.x > x1) face(1, 2, -0.24, y1 - y0);
    if (roof) quad(hi[0], hi[1], hi[2], hi[3], roof);
    return hi;
  }
  function hip(x0, y0, x1, y1, h0, h1, col, up) { // 廡殿頂
    c.strokeStyle = INK; c.lineWidth = 2.4; const d = (y1 - y0) / 2, m = (y0 + y1) / 2;
    const a = P(x0, y0, h0), b = P(x1, y0, h0), e = P(x1, y1, h0), f = P(x0, y1, h0), l = P(x0 + d * 0.8, m, h1), r = P(x1 - d * 0.8, m, h1);
    quad(a, b, r, l, shade(col, -0.18)); quad(f, e, r, l, col);
    for (const [p, q, s, k] of [[a, f, l, -0.08], [b, e, r, -0.28]]) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(s[0], s[1]); c.closePath(); c.fillStyle = shade(col, k); c.fill(); c.stroke(); }
    c.strokeStyle = shade(col, -0.35); c.lineWidth = 1.2; c.beginPath();
    for (let i = 1; i < 12; i++) { const t = i / 12; c.moveTo(mix(f[0], e[0], t), mix(f[1], e[1], t)); c.lineTo(mix(l[0], r[0], t), mix(l[1], r[1], t)); c.moveTo(mix(a[0], b[0], t), mix(a[1], b[1], t)); c.lineTo(mix(l[0], r[0], t), mix(l[1], r[1], t)); } c.stroke();
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(r[0], r[1]); c.stroke(); c.strokeStyle = up || '#ffd94a'; c.lineWidth = 3; c.stroke();
    if (up) for (const [p, s] of [[a, -1], [b, 1], [e, 1], [f, -1]]) { c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0] + s * 12, p[1], p[0] + s * 16, p[1] - 13); c.stroke(); c.lineWidth = 2.4; c.strokeStyle = up; c.stroke(); }
  }
  function signAt(p, str, sc, s, vert) {
    const n = str.length, f = 15 * s, w = vert ? f * 1.5 : f * n + f * 0.7, h = vert ? f * 1.12 * n + f * 0.5 : f * 1.5;
    c.fillStyle = sc[0]; c.strokeStyle = INK; c.lineWidth = 2.4; rr(c, p[0] - w / 2, p[1] - h / 2, w, h, 3); c.fill(); c.stroke();
    if (!vert) text(c, str, p[0], p[1] + f * 0.05, f, sc[1]); else for (let i = 0; i < n; i++) text(c, str[i], p[0], p[1] - h / 2 + f * (0.82 + i * 1.12), f, sc[1]);
  }

  function drawProp(b, night) {
    if (b.k === 'tree') {
      const s = b.k2 === 9 ? SP.palm : SP.tree[b.k2], p = P(b.x, b.y, b.k2 === 9 ? 0.09 : 0.05), z = s.lw * b.s * (b.k2 === 9 ? 0.85 : 1);
      c.fillStyle = 'rgba(40,40,60,.22)'; circ(c, b.x + 5, b.y + 6, z * 0.36); c.fill();
      if (b.k2 === 9) { c.strokeStyle = '#8a5f38'; c.lineWidth = 5; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(p[0], p[1]); c.stroke(); }
      const w = calm ? 0 : Math.sin(time * 1.6 + b.x) * 1.4; c.drawImage(s, p[0] - z / 2 + w, p[1] - z / 2, z, z); return;
    }
    if (b.k === 'box') {
      const hi = box3(b.x0, b.y0, b.x1, b.y1, 0, b.h, b.wall, b.roof, b.glass ? 2 : 1, night);
      const w = hi[1][0] - hi[0][0], h = hi[2][1] - hi[1][1], x = hi[0][0], y = hi[0][1];
      if (b.deco < 5 && !b.glass) { // 鐵皮浪板
        c.strokeStyle = shade(b.roof, -0.18); c.lineWidth = 2; c.beginPath();
        if (b.deco % 2) for (let i = 9; i < w - 3; i += 10) { c.moveTo(x + i, y + 3); c.lineTo(x + i, y + h - 3); } else for (let i = 9; i < h - 3; i += 10) { c.moveTo(x + 3, y + i); c.lineTo(x + w - 3, y + i); } c.stroke();
        c.fillStyle = shade(b.roof, 0.18); c.fillRect(x + 2, y + 2, b.deco % 2 ? w - 4 : 5, b.deco % 2 ? 5 : h - 4);
      } else if (b.glass) { c.strokeStyle = shade(b.roof, -0.25); c.lineWidth = 2; c.strokeRect(x + 8, y + 8, w - 16, h - 16); if (b.ph < 0.35) { circ(c, x + w / 2, y + h / 2, 17); c.stroke(); text(c, 'H', x + w / 2, y + h / 2 + 1, 19, shade(b.roof, -0.35)); } }
      if (b.deco < 3 || b.glass) { // 不鏽鋼水塔
        const tx = x + w * (0.25 + b.ph * 0.5), ty = y + h * 0.34; c.strokeStyle = INK; c.lineWidth = 2;
        c.fillStyle = 'rgba(30,30,40,.25)'; circ(c, tx + 5, ty + 6, 10); c.fill(); c.fillStyle = '#dfe8ec'; circ(c, tx, ty, 10); c.fill(); c.stroke(); c.fillStyle = '#fff'; circ(c, tx - 3, ty - 3, 3.5); c.fill();
      } else if (b.deco === 5) { // 頂樓曬衣服
        c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 8, y + h * 0.5); c.lineTo(x + w - 8, y + h * 0.5); c.stroke();
        for (let i = 0; i < 4; i++) { c.fillStyle = ['#fff', '#5fb0e8', '#ff7aa8', '#ffd04a'][i]; const sx = x + 13 + i * (w - 28) / 4, d = calm ? 0 : Math.sin(time * 3 + i) * 1.5; c.fillRect(sx + d, y + h * 0.5, 10, 13); c.strokeRect(sx + d, y + h * 0.5, 10, 13); }
      }
      if (b.neon) { c.strokeStyle = ['#fff', '#ffe14a', '#7ff', '#ff9de0'][Math.floor(b.ph * 4 + time * 1.5) % 4]; c.lineWidth = 3; c.strokeRect(x + 5, y + 5, w - 10, h - 10); }
      if (b.sign) { const p = P(mix(b.x0, b.x1, b.sx), b.sd < 0 ? b.y0 : b.y1, b.h * 0.75); signAt([p[0], p[1] + b.sd * 6], b.sign, b.sc, b.neon ? 1.2 : 1, b.sign.length < 4 && b.ph > 0.45); }
      return;
    }
    if (b.k === 'stall') {
      const p = P(b.x0, b.y0, b.h), q = P(b.x1, b.y1, b.h), w = q[0] - p[0], h = q[1] - p[1];
      c.fillStyle = 'rgba(40,30,40,.3)'; c.fillRect(b.x0 + 4, b.y0 + 5, w, h + 4);
      c.strokeStyle = INK; c.lineWidth = 2.2; c.fillStyle = '#fff'; c.fillRect(p[0], p[1], w, h); c.fillStyle = b.col; for (let i = 0; i < 4; i += 2) c.fillRect(p[0] + w * i / 4, p[1], w / 4, h); c.strokeRect(p[0], p[1], w, h);
      text(c, b.t, p[0] + w / 2, q[1] - 7, 12, '#fff', INK, 4); return;
    }
    if (b.k === 't101') {
      box3(b.x0 - 24, b.y0 - 18, b.x1 + 24, b.y1 + 18, 0, 0.09, '#b9d4c4', '#d7e6d6', 1, night);
      const m = 38; let h = 0.09;
      for (let i = 0; i < 6; i++) { box3(b.cx - m * 0.82, b.cy - m * 0.82, b.cx + m * 0.82, b.cy + m * 0.82, h, h + 0.05, i % 2 ? '#4fb3a0' : '#58c0aa', 0, 0, night); h += 0.05; box3(b.cx - m, b.cy - m, b.cx + m, b.cy + m, h, h + 0.018, '#8fe0c8', i === 5 ? '#a9efd8' : '#6fd0b8', 0, night); h += 0.018; }
      box3(b.cx - 17, b.cy - 17, b.cx + 17, b.cy + 17, h, h + 0.08, '#58c0aa', '#d8fff0', 0, night);
      const a = P(b.cx, b.cy, h + 0.08), t = P(b.cx, b.cy, h + 0.2); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(t[0], t[1]); c.stroke(); c.strokeStyle = '#ffe07a'; c.lineWidth = 5; c.stroke(); circ(c, t[0], t[1], 5); c.fillStyle = RED; c.fill();
      text(c, '101', a[0], a[1] + 1, 21, '#fff', '#1c6b5c', 6); return;
    }
    if (b.k === 'hotel') { box3(b.x0, b.y0, b.x1, b.y1, 0, 0.14, '#d5372c', '#f1c04a', 1, night); hip(b.x0 - 14, b.y0 - 10, b.x1 + 14, b.y1 + 10, 0.14, 0.22, '#f0a92e', '#ffe27a'); signAt(P(b.cx, b.y1 + 6, 0.08), '圓山大飯店', ['#c21d1d', '#ffe27a'], 1); return; }
    if (b.k === 'temple') {
      c.fillStyle = '#d9c9a8'; c.fillRect(b.x0 - 30, b.y0 - 34, b.x1 - b.x0 + 60, b.y1 - b.y0 + 68);
      box3(b.x0 + 12, b.y0 + 10, b.x1 - 12, b.y1 - 10, 0, 0.07, '#c93a2c', '#c93a2c', 0, night); hip(b.x0, b.y0, b.x1, b.y1, 0.07, 0.14, '#ef7f2d', '#36b39a');
      const m = P(b.cx, b.cy, 0.14); for (const s of [-1, 1]) { c.fillStyle = '#36b39a'; c.strokeStyle = INK; c.lineWidth = 2; circ(c, m[0] + s * 20, m[1] - 5, 6); c.fill(); c.stroke(); } circ(c, m[0], m[1] - 8, 7); c.fillStyle = '#ffd94a'; c.fill(); c.stroke();
      signAt(P(b.cx, b.y1 + 8, 0.05), b.t, ['#7a1a14', '#ffd94a'], 1.1);
      if (!calm) for (let i = 0; i < 3; i++) { const q = (time * 0.3 + i / 3) % 1; c.fillStyle = `rgba(255,255,255,${0.5 * (1 - q)})`; circ(c, b.cx + Math.sin(q * 6 + i) * 9, b.y1 + 18 - q * 60, 5 + q * 10); c.fill(); }
      return;
    }
    if (b.k === 'cks') { c.fillStyle = '#f3ecdc'; c.strokeStyle = '#cbbfa6'; c.lineWidth = 3; c.fillRect(b.x0 - 60, b.y0 - 42, 244, 194); c.strokeRect(b.x0 - 60, b.y0 - 42, 244, 194); box3(b.x0, b.y0, b.x1, b.y1, 0, 0.13, '#ffffff', '#f4f4f0', 0, night); hip(b.x0 - 6, b.y0 - 6, b.x1 + 6, b.y1 + 6, 0.13, 0.17, '#2f6fd0', '#ffd94a'); hip(b.x0 + 24, b.y0 + 22, b.x1 - 24, b.y1 - 22, 0.17, 0.27, '#3b82e6', '#ffd94a'); signAt(P(b.cx, b.y1 + 20, 0.02), '中正紀念堂', ['#fff', '#1f63c6'], 0.95); return; }
    if (b.k === 'dome') {
      c.fillStyle = '#e6dcc8'; c.fillRect(b.x0 - 16, b.y0 - 10, 272, 210); c.strokeStyle = INK; c.lineWidth = 2.6;
      for (let i = 0; i <= 7; i++) { const t = i / 7, p = P(b.cx, b.cy, 0.02 + 0.13 * Math.sin(t * Math.PI / 2)), k = Math.cos(t * Math.PI / 2) * 0.93 + 0.07; c.beginPath(); c.ellipse(p[0], p[1], 116 * k, 92 * k, 0, 0, TAU); c.fillStyle = i < 2 ? '#8fa9b8' : shade('#c3d6de', (i - 2) * 0.12); c.fill(); if (i < 3 || i === 7) c.stroke(); }
      signAt(P(b.cx, b.y1 - 12, 0.06), '小巨蛋', ['#ff4d93', '#fff'], 1.3); return;
    }
    if (b.k === 'main') { box3(b.x0, b.y0, b.x1, b.y1, 0, 0.14, '#d98b5f', '#c06a42', 1, night); hip(b.x0 - 12, b.y0 - 12, b.x1 + 12, b.y1 + 12, 0.14, 0.2, '#c9623c', '#8a3b22'); box3(b.cx - 32, b.cy - 24, b.cx + 32, b.cy + 24, 0.19, 0.2, '#8a3b22', '#f6e3b4', 0, night); signAt(P(b.cx, b.y1 + 4, 0.09), '台北車站', ['#fff7e2', '#a33b1c'], 1.35); return; }
    if (b.k === 'plane') {
      c.fillStyle = '#7d828b'; c.fillRect(b.x0 - 44, b.cy - 44, 268, 88); c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) c.fillRect(b.x0 - 30 + i * 44, b.cy - 3, 26, 6);
      const y = b.cy, q = P(b.cx, y, 0.03); c.save(); c.translate(q[0], q[1]); c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = '#ff8a1f';
      c.beginPath(); c.moveTo(12, 0); c.lineTo(-22, -74); c.lineTo(-42, -74); c.lineTo(-18, 0); c.lineTo(-42, 74); c.lineTo(-22, 74); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-62, 0); c.lineTo(-86, -28); c.lineTo(-96, -28); c.lineTo(-86, 28); c.lineTo(-96, 28); c.closePath(); c.fill(); c.stroke();
      rr(c, -88, -13, 176, 26, 13); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.fillStyle = '#5d7f8c'; for (let i = 0; i < 8; i++) c.fillRect(-52 + i * 14, -3, 6, 6); c.restore(); signAt([b.cx - 60, b.cy + 78], '松山機場', ['#1f63c6', '#fff'], 0.95); return;
    }
    if (b.k === 'panda') {
      const p = P(b.cx, b.cy, 0.05); c.save(); c.translate(p[0], p[1]); c.strokeStyle = INK; c.lineWidth = 3;
      c.fillStyle = '#8bcf6a'; circ(c, 0, 8, 66); c.fill(); c.fillStyle = INK; circ(c, -30, -34, 15); c.fill(); circ(c, 30, -34, 15); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, -4, 46, 40, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = INK; for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.ellipse(17, -5, 9, 13, 0.5, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#fff'; circ(c, -16, -7, 3.4); c.fill(); circ(c, 16, -7, 3.4); c.fill(); c.fillStyle = INK; circ(c, 0, 8, 5); c.fill(); c.beginPath(); c.arc(0, 11, 8, 0.3, Math.PI - 0.3); c.stroke(); c.restore();
      signAt([p[0], p[1] + 58], '動物園', ['#1d9a54', '#fff'], 1.05);
    }
  }

  /* ───── 地面 ───── */
  const GROUND = { hill: '#5fae55', hotel: '#5fae55', bank: '#83c95f', park: '#8ed066', zoo: '#7cc25a', airport: '#a7d17c', ntu: '#9ad070', campus: '#b9d98c' };
  function ground(v) {
    c.fillStyle = '#ecd9b2'; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    const vis = (x0, y0, x1, y1) => x1 > v.x0 && x0 < v.x1 && y1 > v.y0 && y0 < v.y1;
    for (const a of Sim.AREAS) if (vis(a[0], a[1], a[2], a[3]) && GROUND[a[4]]) { c.fillStyle = GROUND[a[4]]; if (a[4] === 'hill' || a[4] === 'hotel') c.fillRect(a[0], a[1], a[2] - a[0], a[3] - a[1]); else { rr(c, a[0] + 8, a[1] + 8, a[2] - a[0] - 16, a[3] - a[1] - 16, 14); c.fill(); } }
    { const x = 1690, y = 1960; if (vis(x - 100, y - 80, x + 100, y + 80)) { c.fillStyle = '#4fc0cf'; c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, 62, 46, 0.1, 0, TAU); c.fill(); c.stroke(); for (let i = 0; i < 3; i++) duck(x - 30 + i * 26, y + Math.sin(time + i * 2) * 14); text(c, '大安森林公園', x, y + 82, 15, '#fff', '#3c8b3c', 5); } }
    for (const r of Sim.RIVERS) if (vis(r.x, r.y, r.x + r.w, r.y + r.h)) {
      c.fillStyle = '#d9c79a'; c.fillRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12); c.fillStyle = '#37b6c6'; c.fillRect(r.x, r.y, r.w, r.h);
      c.strokeStyle = '#8fe3e6'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); const off = calm ? 0 : time * 14;
      for (let i = 0; i < 90; i++) { const a = (i * 197.3) % 1, wx = r.x + 20 + ((i * 211 + off * (r.w > r.h ? 1 : 0.2)) % (r.w - 60)), wy = r.y + 16 + ((i * 137 + (r.w > r.h ? 0 : off)) % (r.h - 32)); if (!vis(wx, wy, wx + 40, wy + 10)) continue; c.moveTo(wx, wy); c.quadraticCurveTo(wx + 9, wy - 8 - a, wx + 18, wy); c.quadraticCurveTo(wx + 27, wy + 8, wx + 36, wy); } c.stroke();
      if (r.w < r.h) { for (const [y, n] of [[1050, 1], [1800, 1]]) text(c, '淡水河', r.x + 85, y, 26, 'rgba(255,255,255,.75)'); } else for (const x of [1480, 2320]) text(c, '基隆河', x, r.y + 80, 26, 'rgba(255,255,255,.75)');
    }
    c.fillStyle = '#37b6c6'; c.fillRect(480, 376, 40, 148);
    // 馬路
    const R = 60; const roads = Sim.ROADS;
    const rect = (r, g, col) => { c.fillStyle = col; if (r.v) c.fillRect(r.p - g, r.a - g, 2 * g, r.b - r.a + 2 * g); else c.fillRect(r.a - g, r.p - g, r.b - r.a + 2 * g, 2 * g); };
    for (const b of Sim.BRIDGES) { c.fillStyle = 'rgba(20,60,80,.35)'; c.fillRect(b.x + 8, b.y + 12, b.w, b.h); }
    for (const r of roads) rect(r, R + 3, '#b9a98a');
    for (const r of roads) rect(r, R, '#757a88');
    c.strokeStyle = '#ffc928'; c.lineWidth = 3; c.beginPath();
    for (const r of roads) for (const d of [-3.5, 3.5]) if (r.v) { c.moveTo(r.p + d, r.a); c.lineTo(r.p + d, r.b); } else { c.moveTo(r.a, r.p + d); c.lineTo(r.b, r.p + d); } c.stroke();
    // 路口 + 斑馬線
    for (const v0 of roads) if (v0.v) for (const h0 of roads) if (!h0.v && h0.p >= v0.a && h0.p <= v0.b && v0.p >= h0.a && v0.p <= h0.b) {
      const x = v0.p, y = h0.p; if (!vis(x - 100, y - 100, x + 100, y + 100)) continue;
      c.fillStyle = '#757a88'; c.fillRect(x - R, y - R, 2 * R, 2 * R); c.fillStyle = '#f7f2e4';
      const arms = [[x > h0.a, -1, 0], [x < h0.b, 1, 0], [y > v0.a, 0, -1], [y < v0.b, 0, 1]];
      for (const [ok, dx, dy] of arms) if (ok) for (let i = 0; i < 7; i++) { const o = -48 + i * 16 - 4.5; if (dx) c.fillRect(x + dx * 78 - 12, y + o, 24, 9); else c.fillRect(x + o, y + dy * 78 - 12, 9, 24); }
      // 機車待轉格
      c.strokeStyle = '#f7f2e4'; c.lineWidth = 3; c.strokeRect(x + 26, y + 30, 28, 22);
    }
    for (const b of Sim.BRIDGES) if (vis(b.x, b.y, b.x + b.w, b.y + b.h)) {
      c.fillStyle = RED; c.strokeStyle = INK; c.lineWidth = 2.4;
      const rail = (x, y, w, h) => { c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); };
      if (b.v) { rail(b.x - 8, b.y - 6, 9, b.h + 12); rail(b.x + b.w - 1, b.y - 6, 9, b.h + 12); } else { rail(b.x - 6, b.y - 8, b.w + 12, 9); rail(b.x - 6, b.y + b.h - 1, b.w + 12, 9); }
      text(c, b.name, b.x + b.w / 2, b.y + (b.v ? b.h / 2 : -22), 15, '#fff', RED, 5);
    }
    // 路名
    for (const r of roads) for (let q = r.a + 300; q < r.b; q += 700) { const x = r.v ? r.p : q, y = r.v ? q : r.p; if (!vis(x - 60, y - 60, x + 60, y + 60)) continue; c.save(); c.translate(x, y); if (r.v) c.rotate(Math.PI / 2); text(c, r.name, 0, 26, 17, 'rgba(255,255,255,.5)'); c.restore(); }
  }
  function duck(x, y) { c.fillStyle = '#ffd94a'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, 7, 5, 0, 0, TAU); c.fill(); c.stroke(); circ(c, x + 6, y - 5, 4); c.fill(); c.stroke(); c.fillStyle = '#ff8a1f'; c.fillRect(x + 9, y - 5, 4, 2.4); }

  /* ───── 人 ───── */
  const SHIRT = ['#1f63c6', '#1d9a54', '#e8892b', '#7b56b8', '#f2f2ee', '#2a9fb0', '#d83f6b', '#59606d'], HAIR = ['#2a211c', '#4b3323', '#2a211c', '#8a5a2b', '#c9c5bd', '#2a211c'];
  function person(x, y, look, anger, o) { // anger 0..1
    o = o || {}; const hop = calm ? 0 : Math.abs(Math.sin(time * (4 + anger * 9) + look)) * (1 + anger * 6);
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(30,25,40,.28)'; c.beginPath(); c.ellipse(0, 1, 9, 4, 0, 0, TAU); c.fill(); c.translate(0, -hop);
    c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round'; const sh = SHIRT[look % SHIRT.length];
    c.lineWidth = 4.5; c.beginPath(); c.moveTo(-3.5, -7); c.lineTo(-3.5, 0); c.moveTo(3.5, -7); c.lineTo(3.5, 0); c.stroke();
    const arm = anger > 0.35 ? -24 - Math.sin(time * 16 + look) * 3 : -9;
    for (const [w, k] of [[5.5, INK], [2.6, sh]]) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(-6, -15); c.lineTo(-11, arm); c.moveTo(6, -15); c.lineTo(11, arm); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = sh; rr(c, -7.5, -18, 15, 13, 4); c.fill(); c.stroke();
    const f = anger; c.fillStyle = `rgb(255,${Math.round(214 - f * 110)},${Math.round(178 - f * 110)})`; circ(c, 0, -25, 9); c.fill(); c.stroke();
    c.fillStyle = HAIR[look % HAIR.length]; c.beginPath(); c.arc(0, -26, 9, Math.PI * 1.02, -0.05); if (look % 3 === 0) { c.lineTo(10, -18); c.lineTo(6, -25); c.lineTo(-6, -25); c.lineTo(-10, -18); } c.closePath(); c.fill();
    c.fillStyle = INK; circ(c, -3, -24, 1.4); c.fill(); circ(c, 3, -24, 1.4); c.fill(); c.lineWidth = 1.6;
    if (f > 0.35) { c.beginPath(); c.moveTo(-6, -28); c.lineTo(-1.5, -26); c.moveTo(6, -28); c.lineTo(1.5, -26); c.stroke(); c.beginPath(); c.ellipse(0, -19.5, 2.6, 2.2, 0, 0, TAU); c.fill(); } else { c.beginPath(); c.moveTo(-2, -20); c.lineTo(2, -20); c.stroke(); }
    if (f > 0.6) { c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(10 + a * 1.6, -33 + b * 5); c.quadraticCurveTo(10 + a * 1.6, -33 + b * 1.6, 10 + a * 5, -33 + b * 1.6); } c.stroke(); }
    if (o.umb > 0.3) { c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = ['#e0342b', '#ffc928', '#1f63c6', '#ffffff'][look % 4]; c.beginPath(); c.arc(0, -33, 16, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); }
    c.restore();
  }
  function rider(r, storm) {
    const f = r.dir < 0 ? -1 : 1, bob = calm ? 0 : Math.sin(time * 12 + r.id) * 1.2;
    c.save(); c.translate(r.x, r.y); c.fillStyle = 'rgba(30,25,40,.25)'; c.beginPath(); c.ellipse(0, 7, 17, 4, 0, 0, TAU); c.fill(); c.scale(f, 1);
    c.drawImage(SP.bike, -22, -23, 46, 32); const sh = SHIRT[r.look % SHIRT.length]; c.strokeStyle = INK; c.lineCap = 'round';
    c.lineWidth = 4; c.beginPath(); c.moveTo(-3, -15); c.lineTo(2 + bob, -7); c.lineTo(0, 0 + bob); c.stroke();
    c.lineWidth = 11; c.beginPath(); c.moveTo(-3, -17); c.lineTo(1, -25); c.stroke(); c.strokeStyle = sh; c.lineWidth = 7.5; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(1, -24); c.lineTo(8, -17); c.stroke();
    c.lineWidth = 2; c.fillStyle = '#ffd6b2'; circ(c, 3, -33 + bob * 0.5, 7.5); c.fill(); c.stroke();
    if (storm > 0.4) { c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(2, -34, 9, Math.PI * 0.85, -0.2); c.closePath(); c.fill(); c.stroke(); } else { c.fillStyle = HAIR[r.look % HAIR.length]; c.beginPath(); c.arc(2.4, -34 + bob * 0.5, 7.5, Math.PI * 0.8, -0.35); c.closePath(); c.fill(); }
    c.fillStyle = INK; circ(c, 6, -33 + bob * 0.5, 1.3); c.fill(); c.restore();
  }

  /* ───── 車 ───── */
  function car(o) {
    c.save(); c.translate(o.x, o.y); c.rotate(o.a + o.spin * 0.3); const bus = o.type === 'bus', L = bus ? 50 : 32, B = bus ? 18 : 15;
    c.fillStyle = 'rgba(30,25,40,.3)'; rr(c, -L + 5, -B + 6, 2 * L, 2 * B, 8); c.fill();
    c.fillStyle = INK; for (const x of [-L * 0.6, L * 0.6]) c.fillRect(x - 7, -B - 3, 14, 2 * B + 6);
    const col = bus ? ['#3a9ad9', '#58b368', '#e8892b', '#3a9ad9'][o.hue] : o.type === 'taxi' ? '#ffc61a' : ['#f4f1ea', '#c63d3d', '#5b7f95', '#dfe3e6'][o.hue];
    c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = col; rr(c, -L, -B, 2 * L, 2 * B, bus ? 5 : 9); c.fill(); c.stroke();
    c.fillStyle = '#4b6b7a'; if (bus) { rr(c, L - 12, -B + 4, 8, 2 * B - 8, 2); c.fill(); c.fillStyle = '#fff'; c.fillRect(-L + 12, -7, 60, 14); c.strokeRect(-L + 12, -7, 60, 14); text(c, '公車', -L + 42, 1, 12, INK); } else { rr(c, 6, -B + 4, 9, 2 * B - 8, 3); c.fill(); rr(c, -L + 8, -B + 4, 6, 2 * B - 8, 3); c.fill(); c.fillStyle = shade(col, 0.25); rr(c, -14, -B + 4, 18, 2 * B - 8, 4); c.fill(); if (o.type === 'taxi') { c.fillStyle = '#fff'; c.fillRect(-9, -6, 9, 12); c.lineWidth = 1.6; c.strokeRect(-9, -6, 9, 12); } }
    c.restore();
  }
  function scooter(k) {
    c.save(); c.translate(k.x, k.y); c.rotate(k.a + (k.down ? k.down * 9 : 0)); c.strokeStyle = INK; c.lineWidth = 2.2;
    c.fillStyle = 'rgba(30,25,40,.28)'; c.beginPath(); c.ellipse(3, 5, 19, 9, 0, 0, TAU); c.fill(); c.fillStyle = INK; rr(c, -20, -3, 40, 6, 3); c.fill();
    c.fillStyle = ['#e0342b', '#fff', '#1f63c6', '#8bd3c7', '#ffc928'][k.hue]; rr(c, -15, -6, 28, 12, 6); c.fill(); c.stroke();
    c.lineWidth = 3.4; c.beginPath(); c.moveTo(9, -11); c.lineTo(9, 11); c.stroke(); c.lineWidth = 2.2; c.fillStyle = SHIRT[(k.hue * 3 + 1) % 8]; c.beginPath(); c.ellipse(-3, 0, 7, 10, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = ['#fff', '#ffc928', '#ff4d93', '#2f2f36', '#e0342b'][k.hue]; circ(c, 1, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#9ad4e6'; c.beginPath(); c.arc(1, 0, 5.4, -0.8, 0.8); c.fill(); c.restore();
    if (k.down > 0.2) text(c, '哎喲', k.x, k.y - 28, 17, '#fff', INK, 5);
  }
  function garbage(g) {
    for (let i = 0; i < 6; i++) { person(g.x - 88 - i * 25, g.y + Math.sin(i * 2.3) * 22 + 10, i * 13 + 3, 0.2); c.fillStyle = i % 2 ? '#ff9ec4' : '#8ec7f0'; c.strokeStyle = INK; c.lineWidth = 2; circ(c, g.x - 77 - i * 25, g.y + Math.sin(i * 2.3) * 22 - 2, 7); c.fill(); c.stroke(); }
    c.save(); c.translate(g.x, g.y); c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = 'rgba(30,25,40,.3)'; rr(c, -56, -18, 120, 48, 8); c.fill(); c.fillStyle = INK; for (const x of [-34, -14, 38]) c.fillRect(x - 8, -28, 16, 56);
    c.fillStyle = '#ffd21f'; rr(c, -60, -24, 86, 48, 6); c.fill(); c.stroke(); c.fillStyle = '#e8b80c'; for (let i = 0; i < 4; i++) c.fillRect(-46 + i * 17, -22, 5, 44); rr(c, 28, -21, 30, 42, 7); c.fillStyle = '#ffe36b'; c.fill(); c.stroke(); c.fillStyle = '#4b6b7a'; rr(c, 44, -16, 9, 32, 3); c.fill(); c.fillStyle = INK; rr(c, -70, -18, 12, 36, 3); c.fill(); text(c, '垃圾車', -18, 1, 19, '#c21d1d', '#fff', 5); c.restore();
    for (let i = 0; i < 3; i++) { const q = (time * 0.7 + i / 3) % 1; c.globalAlpha = 1 - q; note(g.x + 30 + Math.sin(q * 7 + i * 2) * 14, g.y - 34 - q * 50, i); c.globalAlpha = 1; }
  }
  function note(x, y, i) { c.fillStyle = [RED, BLUE, GREEN][i % 3]; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 6, 4.5, -0.4, 0, TAU); c.fill(); c.fillRect(x + 3.6, y - 17, 2.6, 17); c.fillRect(x + 3.6, y - 17, 9, 4); }

  function truckDraw(T, S) {
    const sp = Math.hypot(T.vx, T.vy);
    c.save(); c.translate(T.x, T.y); c.rotate(T.a);
    c.fillStyle = 'rgba(30,25,40,.32)'; rr(c, -40, -17, 88, 48, 9); c.fill();
    // 披風
    const n = 7, len = 26 + Math.min(44, sp * 0.09), w = i => (calm ? 0 : Math.sin(time * (6 + sp * 0.02) - i * 0.9) * i * 1.7) - clamp(T.slip * 0.03, -4, 4) * i * 0.5;
    c.beginPath(); c.moveTo(-40, -13); for (let i = 1; i <= n; i++) c.lineTo(-40 - len * i / n, -13 - i * 1.3 + w(i)); for (let i = n; i >= 1; i--) c.lineTo(-40 - len * i / n + (i === n ? 5 : 0), 13 + i * 1.3 + w(i)); c.lineTo(-40, 13); c.closePath(); c.fillStyle = RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#a81d1a'; c.lineWidth = 2; c.beginPath(); for (const q of [-5, 5]) { c.moveTo(-42, q); for (let i = 1; i < n; i++) c.lineTo(-40 - len * i / n, q + w(i)); } c.stroke();
    c.fillStyle = INK; for (const x of [-26, 27]) { rr(c, x - 9, -25, 18, 50, 4); c.fill(); }
    // 車斗
    c.strokeStyle = INK; c.lineWidth = 3.2; c.fillStyle = '#2f7de0'; rr(c, -44, -21, 58, 42, 4); c.fill(); c.stroke(); c.fillStyle = '#1b57ab'; rr(c, -38, -15, 47, 30, 2); c.fill();
    for (let i = 0; i < T.bikes; i++) { const row = i % 7, lay = Math.floor(i / 7); c.save(); c.translate(-35 + row * 6.6, (lay ? 1 : -2) - lay * 3); c.rotate(Math.PI / 2 + (row % 2 ? 0.12 : -0.1)); c.drawImage(SP.bike, -20, -14 - lay * 2, 40, 28); c.restore(); }
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(-42, -20); c.lineTo(12, -20); c.moveTo(-42, 20); c.lineTo(12, 20); c.stroke(); c.strokeStyle = '#7fb8ff'; c.lineWidth = 2.6; c.stroke();
    // 車頭
    c.strokeStyle = INK; c.lineWidth = 3.2; c.fillStyle = '#2f7de0'; rr(c, 14, -21, 31, 42, 9); c.fill(); c.stroke(); c.fillStyle = '#5ba1f5'; rr(c, 17, -14, 11, 28, 4); c.fill();
    c.fillStyle = '#15110f'; c.beginPath(); c.moveTo(30, -19); c.quadraticCurveTo(43, -16, 41, 0); c.quadraticCurveTo(43, 16, 30, 19); c.quadraticCurveTo(27, 0, 30, -19); c.fill();
    c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(35.5, s * 8.5, 3.8, 6, s * 0.25, 0, TAU); c.fill(); }
    c.fillStyle = INK; const ey = clamp(T.slip * -0.02, -2, 2); for (const s of [-1, 1]) { circ(c, 37, s * 8 + ey, 2); c.fill(); }
    c.fillStyle = '#fff3b0'; c.lineWidth = 2; for (const s of [-1, 1]) { rr(c, 42, s * 15 - 4, 6, 8, 2); c.fill(); c.stroke(); } c.restore();
  }

  /* ───── 站點 ───── */
  const SIDE = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
  function dockPos(s, i) { const [dx, dy] = SIDE[s.side], q = (i - (s.cap - 1) / 2) * 12.5; return dx ? [s.x + dx * 44, s.y + q] : [s.x + q, s.y + dy * 46 + 6]; }
  function station(s, S) {
    const [dx, dy] = SIDE[s.side], want = s.target - s.bikes, crisis = S.isCrisis(s), here = S.visit && S.visit.st === s.i;
    const col = want > 1 ? RED : want < -1 ? BLUE : GREEN, R = Sim.CFG.ring - 6 + (here ? 4 : 0);
    c.save(); c.translate(s.x, s.y); circ(c, 0, 0, R); c.fillStyle = col; c.globalAlpha = 0.2 + (crisis ? 0.14 * (1 + Math.sin(time * 7)) : 0); c.fill(); c.globalAlpha = 1;
    c.setLineDash([22, 11]); c.lineDashOffset = calm ? 0 : -time * 30; c.lineWidth = 9; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 5; c.strokeStyle = col; c.stroke(); c.setLineDash([]); c.restore();
    // 車柱
    const a = dockPos(s, 0), b = dockPos(s, s.cap - 1); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 19; c.beginPath(); c.moveTo(a[0] + dx * 4, a[1] + dy * 4); c.lineTo(b[0] + dx * 4, b[1] + dy * 4); c.stroke(); c.strokeStyle = '#f4ead2'; c.lineWidth = 14; c.stroke();
    s.pulse = Math.max(0, s.pulse - 0.06);
    for (let i = 0; i < s.cap; i++) {
      const p = dockPos(s, i);
      if (i < s.bikes) { const k = 1 + (i === s.bikes - 1 ? s.pulse * 0.5 : 0); c.drawImage(SP.bike, p[0] - 19 * k, p[1] - 21 * k, 38 * k, 27 * k); }
      else { c.fillStyle = '#8b8478'; circ(c, p[0] + dx * 4, p[1] + dy * 4, 3.4); c.fill(); }
    }
  }
  // 排隊的人畫在建築物之後，才不會被屋頂蓋掉
  function queue(s, S) {
    const [dx, dy] = SIDE[s.side], n = s.wait.length;
    const place = i => dx ? [s.x + dx * (72 + (i % 2) * 24), s.y - 50 + Math.floor(i / 2) * 25 + (i % 2) * 9] : [s.x - 88 + (i % 9) * 22, s.y + (dy < 0 ? -56 + Math.floor(i / 9) * -22 : 92 + Math.floor(i / 9) * 24) + (i % 2) * 5];
    for (let i = 0; i < n; i++) { const p = place(i); person(p[0], p[1], s.wait[i].look, s.bikes ? 0 : clamp(s.wait[i].t / 9, 0, 1), { umb: S.storm }); }
    for (let i = 0; i < s.ret.length; i++) { const p = place(n + i), q = s.ret[i]; c.save(); c.translate(p[0], p[1]); c.drawImage(SP.bike, -22, -23, 46, 32); c.restore(); person(p[0] - 9, p[1] + 3, q.look, clamp(q.t / 7, 0.15, 1), { umb: S.storm }); }
  }
  function tag(s, S, big) {
    const [dx, dy] = SIDE[s.side], k = big, want = s.target - s.bikes, crisis = S.isCrisis(s);
    const p = [s.x + dx * 148, s.y + dy * (dy < 0 ? 142 : 158)]; if (dx) p[0] += dx * 14;
    const state = s.bikes === 0 ? '沒車！' : s.bikes >= s.cap ? '塞爆！' : want > 1 ? '缺 ' + want : want < -1 ? '多 ' + -want : '剛好', col = want > 1 ? RED : want < -1 ? BLUE : GREEN;
    c.save(); c.translate(p[0], p[1]); c.scale(k, k); if (crisis && !calm) c.rotate(Math.sin(time * 18) * 0.03);
    c.font = `900 17px ${FONT}`; const w1 = c.measureText(s.name).width + 18, w2 = c.measureText(state).width + 16, w = w1 + w2;
    c.fillStyle = INK; rr(c, -w / 2 - 3, -17, w + 6, 44, 9); c.fill(); c.fillStyle = PAPER; rr(c, -w / 2, -14, w, 38, 7); c.fill(); c.fillStyle = col; rr(c, w / 2 - w2, -14, w2, 26, 7); c.fill();
    text(c, s.name, -w / 2 + w1 / 2, 0, 17, INK); text(c, state, w / 2 - w2 / 2, 0, 17, '#fff');
    c.fillStyle = '#d8ccb0'; c.fillRect(-w / 2 + 6, 15, w - 12, 5); c.fillStyle = PINK; c.fillRect(-w / 2 + 6, 15, (w - 12) * s.bikes / s.cap, 5); c.fillStyle = INK; c.fillRect(-w / 2 + 5 + (w - 12) * s.target / s.cap, 12.5, 2.6, 10);
    c.restore();
  }

  const LINES = {
    out: { home: ['要遲到了啦！', '車呢？？', '公車又過站不停', '老闆在群組點名了'], office: ['我只想回家', '準時下班也不行？', '車咧！', '同事都騎走了'], campus: ['教授會當我', '早八已經夠慘了', '我要去吃飯啦', '學貸還沒還完…'], mrt: ['出站沒車，傻眼', '又要用走的？', '最後一哩咧？', '說好的轉乘呢'], night: ['腳好痠喔', '吃太飽走不動', '雞排都冷了', '我還有一杯奶茶'], dome: ['安可唱到末班車', '喉嚨沒了車也沒了', '粉專說有車的！', '我要坐計程車了喔'] },
    ret: ['還不了啦！', '沒位子？？', '超時要加錢耶', '我繞第三圈了', '誰把車塞滿的', '我停你家喔'],
  };
  function addBubble(st, txt) { bubbles = bubbles.filter(b => b.st !== st); bubbles.push({ st, txt, t: 2.4 }); }
  function stepBubbles(S, dt) {
    for (const b of bubbles) b.t -= dt; bubbles = bubbles.filter(b => b.t > 0);
    for (const s of S.stations) if (S.isCrisis(s) && !bubbles.some(b => b.st === s.i) && Math.random() < dt * 0.55) { const L = s.ret.length ? LINES.ret : LINES.out[s.kind]; addBubble(s.i, L[Math.floor(Math.random() * L.length)]); }
  }
  function drawBubble(b, S, k) {
    const s = S.stations[b.st], dy = SIDE[s.side][1], dx = SIDE[s.side][0], x = s.x + dx * 70, y = s.y + (dx ? -104 : dy < 0 ? -66 : 70), a = Math.min(1, b.t * 4, (2.4 - b.t) * 8);
    c.save(); c.translate(x, y); c.scale(k * a, k * a); c.font = `900 16px ${FONT}`; const w = c.measureText(b.txt).width + 22;
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.6; rr(c, -w / 2, -36, w, 29, 13); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-8, -8); c.lineTo(-2, 5); c.lineTo(6, -8); c.fill(); c.beginPath(); c.moveTo(-8, -7); c.lineTo(-2, 5); c.lineTo(6, -7); c.stroke(); text(c, b.txt, 0, -21, 16, INK); c.restore();
  }

  /* ───── 特效 ───── */
  function puff(x, y, n, col, sp, life, r) { for (let i = 0; i < (calm ? n / 3 : n); i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); fx.push({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, d: life * (0.6 + Math.random() * 0.5), col: Array.isArray(col) ? col[i % col.length] : col, r: r * (0.6 + Math.random() * 0.7), sq: Array.isArray(col) }); } }
  const pop = (x, y, str, col, size, d) => fx.push({ k: 'txt', x, y, str, col, size, t: 0, d: d || 1.1 });
  function onEvent(e, S) {
    const s = e.st !== undefined ? S.stations[e.st] : null, T = S.truck;
    if (e.type === 'xfer') { const p = dockPos(s, clamp(e.dir > 0 ? s.bikes - 1 : s.bikes, 0, s.cap - 1)); fx.push({ k: 'fly', x: p[0], y: p[1], to: e.dir < 0, t: 0, d: 0.28, r: Math.random() * 6 }); tipLoad = 1; }
    else if (e.type === 'rescue') { pop(s.x, s.y - 132, ['救到了！', '漂亮！', '太神啦！', '這才叫專業！', '補車俠！！'][Math.min(4, e.combo - 1)], YEL, 38 + e.combo * 2, 1.5); pop(s.x, s.y - 92, '+' + e.v, '#fff', 26, 1.4); puff(s.x, s.y, 34, [RED, BLUE, GREEN, YEL, PINK], 380, 0.9, 8); addShake(0.25); }
    else if (e.type === 'pre') { pop(s.x, s.y - 112, '超前部署 +' + e.v, '#9df0c0', 26, 1.2); puff(s.x, s.y, 10, [GREEN, '#fff'], 220, 0.6, 6); }
    else if (e.type === 'served') pop(s.x + (Math.random() - 0.5) * 90, s.y + SIDE[s.side][1] * 60, '+' + e.v, '#fff', 18, 0.7);
    else if (e.type === 'angry') { pop(s.x + (Math.random() - 0.5) * 100, s.y + SIDE[s.side][1] * 80, '氣走', '#ff8d7a', 21, 1.1); }
    else if (e.type === 'bump') { addShake(clamp(e.p, 0.15, 0.9)); pop(e.x, e.y - 10, ['碰！', '叩！', '哐！', '拍謝！'][Math.floor(Math.random() * 4)], '#fff', 26, 0.6); puff(e.x, e.y, 9, '#fff4d0', 200, 0.4, 6); }
    else if (e.type === 'scooter') { addShake(0.3); puff(e.x, e.y, 6, [YEL, '#fff'], 200, 0.5, 6); }
    else if (e.type === 'honk') { fx.push({ k: 'ring', x: e.x, y: e.y, t: 0, d: 0.55 }); pop(e.x, e.y - 46, '叭——！', YEL, 30, 0.8); }
    else if (e.type === 'tea') { pop(e.x, e.y - 20, '請大家喝珍奶 耐心+6', '#ffe0b0', 26, 1.4); puff(e.x, e.y, 18, ['#5a3420', '#e9c39a', '#fff'], 260, 0.7, 7); }
    else if (e.type === 'flee') { for (let i = 0; i < Math.min(5, e.n); i++) fx.push({ k: 'run', x: s.x - 40 + i * 20, y: s.y + SIDE[s.side][1] * 80, vx: (i % 2 ? 1 : -1) * 170, t: 0, d: 1.2, look: i * 7 + s.i }); }
    else if (e.type === 'storm') { flash = calm ? 0 : 1; }
  }
  function addShake(p) { if (!calm) shake.p = Math.min(1, shake.p + p); }
  function drawFx(dt, S) {
    const T = S.truck; let w = 0;
    for (const f of fx) {
      f.t += dt; const q = f.t / f.d; if (q >= 1) continue; fx[w++] = f;
      if (f.k === 'dot') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.exp(-3 * dt); f.vy *= Math.exp(-3 * dt); c.globalAlpha = 1 - q * q; c.fillStyle = f.col; if (f.sq) { c.save(); c.translate(f.x, f.y); c.rotate(f.t * 8 + f.r); c.fillRect(-f.r, -f.r * 0.6, f.r * 2, f.r * 1.2); c.restore(); } else { circ(c, f.x, f.y, f.r * (1 + q)); c.fill(); } c.globalAlpha = 1; }
      else if (f.k === 'fly') { const a = f.to ? [f.x, f.y] : [T.x, T.y], b = f.to ? [T.x, T.y] : [f.x, f.y], z = Math.sin(q * Math.PI); c.save(); c.translate(mix(a[0], b[0], q), mix(a[1], b[1], q) - z * 52); c.rotate((calm ? 0 : q * TAU) * (f.to ? 1 : -1)); const k = 1 + z * 0.6; c.drawImage(SP.bike, -23 * k, -18 * k, 46 * k, 32 * k); c.restore(); }
      else if (f.k === 'ring') { c.strokeStyle = YEL; for (let i = 0; i < 3; i++) { c.globalAlpha = (1 - q) * (1 - i * 0.25); c.lineWidth = 9 - i * 2; circ(c, f.x, f.y, 40 + q * 270 - i * 34); c.stroke(); } c.globalAlpha = 1; }
      else if (f.k === 'run') { f.x += f.vx * dt; c.globalAlpha = 1 - q; person(f.x, f.y, f.look, 0.5, { umb: 0 }); c.globalAlpha = 1; }
    }
    fx.length = w;
  }
  function drawPops() { for (const f of fx) if (f.k === 'txt') { const q = f.t / f.d, s = (q < 0.15 ? 0.4 + q / 0.15 * 0.75 : 1.15 - Math.min(0.15, (q - 0.15) * 2)); c.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; c.save(); c.translate(f.x, f.y - q * 44); c.rotate(-0.05); c.scale(s / zoom * Math.min(1, 0.72 + zoom * 0.25), s / zoom * Math.min(1, 0.72 + zoom * 0.25)); text(c, f.str, 0, 0, f.size, f.col, INK, f.size * 0.3); c.restore(); c.globalAlpha = 1; } }

  /* ───── 天光 ───── */
  const SKY = [[7, '#ffdcae'], [8.6, '#fff6e6'], [10, '#ffffff'], [15.5, '#ffffff'], [17, '#ffeac4'], [18.3, '#ffc19c'], [19.3, '#b59bd6'], [20.5, '#7f82d0'], [24, '#7076c6']];
  function ambient(h, storm) { let i = 1; while (i < SKY.length - 1 && h > SKY[i][0]) i++; const [a, ca] = SKY[i - 1], [b, cb] = SKY[i], t = clamp((h - a) / (b - a), 0, 1), A = hex(ca), B = hex(cb), Q = [112, 130, 168]; return A.map((v, k) => Math.round(mix(mix(v, B[k], t), Q[k], storm * 0.8))); }

  /* ───── 主畫面 ───── */
  function resize() {
    dpr = Math.min(2, root.devicePixelRatio || 1); vw = cv.clientWidth || root.innerWidth; vh = cv.clientHeight || root.innerHeight; cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    baseZoom = clamp(Math.sqrt(vw * vh) / 900, 0.56, 1.25); if (!zoom) zoom = baseZoom;
  }
  function reset(S) { fx = []; skids = []; bubbles = []; shake.p = 0; flash = 0; cam.x = S.truck.x; cam.y = S.truck.y; cam.lx = cam.ly = 0; }

  function draw(S, dt, ui) {
    time += dt; const T = S.truck, sp = Math.hypot(T.vx, T.vy), night = clamp((S.clock() - 17.9) / 1.6, 0, 1), dark = Math.max(night, S.storm * 0.45);
    const lead = calm ? 0.12 : 0.26; cam.lx += (T.vx * lead - cam.lx) * Math.min(1, 2.2 * dt); cam.ly += (T.vy * lead - cam.ly) * Math.min(1, 2.2 * dt);
    cam.x = T.x + cam.lx; cam.y = T.y + cam.ly;
    zoom += (baseZoom * (calm ? 1 : 1 - clamp(sp / 700, 0, 1) * 0.12) - zoom) * Math.min(1, 2 * dt);
    const hw = vw / 2 / zoom, hh = vh / 2 / zoom;
    cam.x = hw * 2 > W ? W / 2 : clamp(cam.x, hw - 40, W - hw + 40); cam.y = hh * 2 > H ? H / 2 : clamp(cam.y, hh - 90 / zoom, H - hh + 60);
    shake.p = Math.max(0, shake.p - dt * 2.4); const sk = shake.p * shake.p * 22, sx = (Math.random() - 0.5) * sk, sy = (Math.random() - 0.5) * sk;
    const world = () => c.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (vw / 2 - cam.x * zoom + sx), dpr * (vh / 2 - cam.y * zoom + sy));
    const v = { x0: cam.x - hw - 20, x1: cam.x + hw + 20, y0: cam.y - hh - 20, y1: cam.y + hh + 20 }, inV = (o, m) => o.x > v.x0 - m && o.x < v.x1 + m && o.y > v.y0 - m && o.y < v.y1 + m;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#4d9a4d'; c.fillRect(0, 0, cv.width, cv.height); world();
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); ground(v); c.restore();
    // 胎痕
    if (Math.abs(T.slip) > 95 || T.dashT > 0) { const n = [-Math.sin(T.a), Math.cos(T.a)]; for (const s of [-1, 1]) skids.push([T.x - Math.cos(T.a) * 28 + n[0] * s * 17, T.y - Math.sin(T.a) * 28 + n[1] * s * 17, 1, T.a]); if (Math.random() < 0.5) puff(T.x - Math.cos(T.a) * 36, T.y - Math.sin(T.a) * 36, 1, S.storm > 0.5 ? '#bfe6f2' : '#efe6d6', 60, 0.5, 9); }
    if (skids.length > 260) skids.splice(0, skids.length - 260);
    for (const k of skids) { k[2] -= dt * 0.3; if (k[2] <= 0) continue; c.save(); c.translate(k[0], k[1]); c.rotate(k[3]); c.fillStyle = `rgba(35,32,38,${k[2] * 0.4})`; c.fillRect(-6, -3, 12, 6); c.restore(); }
    for (const s of S.stations) if (inV(s, 180)) station(s, S);
    if (S.tea && inV(S.tea, 60)) tea(S.tea);
    for (const r of S.riders) if (inV(r, 40)) rider(r, S.storm);
    for (const o of S.cars) if (inV(o, 80)) car(o);
    for (const o of S.scooters) if (inV(o, 40)) scooter(o);
    if (S.garbage && inV(S.garbage, 260)) garbage(S.garbage);
    truckDraw(T, S); drawFx(dt, S);
    // 建築物：離鏡頭遠的先畫
    const vis = []; for (const b of props) if (b.x1 > v.x0 - 60 && b.x0 < v.x1 + 60 && b.y1 > v.y0 - 60 && b.y0 < v.y1 + 60) { b.dd = (b.cx - cam.x) ** 2 + (b.cy - cam.y) ** 2; vis.push(b); }
    vis.sort((a, b) => b.dd - a.dd); for (const b of vis) drawProp(b, dark);
    for (const s of S.stations) if (inV(s, 180)) queue(s, S);
    // 光線
    const am = ambient(S.clock(), S.storm); c.setTransform(1, 0, 0, 1, 0, 0);
    if (am[0] + am[1] + am[2] < 760) { c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${am})`; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'source-over'; }
    world();
    if (dark > 0.08) {
      c.globalCompositeOperation = 'lighter'; const glow = (n, x, y, r, a) => { c.globalAlpha = a * dark; c.drawImage(SP.glow[n], x - r, y - r, 2 * r, 2 * r); };
      for (const l of lamps) if (inV(l, 90)) glow('warm', l.x, l.y, 88, 0.6);
      c.save(); c.translate(T.x, T.y); c.rotate(T.a); c.globalAlpha = 0.75 * dark; c.drawImage(SP.beam, 44, -100); c.restore();
      for (const o of S.cars) if (inV(o, 80)) { glow('white', o.x + Math.cos(o.a) * 46, o.y + Math.sin(o.a) * 46, 40, 0.7); glow('red', o.x - Math.cos(o.a) * 36, o.y - Math.sin(o.a) * 36, 22, 0.8); }
      for (const o of S.scooters) if (inV(o, 40)) glow('white', o.x + Math.cos(o.a) * 28, o.y + Math.sin(o.a) * 28, 28, 0.7);
      for (const b of vis) { if (b.k === 'stall') { const p = P(b.cx, b.y1, b.h); glow('warm', p[0], p[1], 46, 0.75); } else if (b.neon) { const p = P(b.cx, b.cy, b.h); glow(b.ph < 0.5 ? 'pink' : 'blue', p[0], p[1], 110, 0.55); } else if (b.sign && b.ph > 0.3) { const p = P(mix(b.x0, b.x1, b.sx), b.sd < 0 ? b.y0 : b.y1, b.h * 0.75); glow('warm', p[0], p[1], 52, 0.5); } else if (b.k === 't101') { for (let i = 0; i < 4; i++) { const p = P(b.cx, b.cy, 0.1 + i * 0.13); glow('blue', p[0], p[1], 80, 0.45); } } else if (b.k === 'dome') glow('pink', b.cx, b.cy, 190, 0.6); }
      for (const s of S.stations) if (inV(s, 150)) glow('white', s.x, s.y, 130, 0.35);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    // 士林、饒河的燈籠串
    for (const [x0, x1, y] of [[1130, 1840, 132], [2380, 2680, 1128]]) if (x1 > v.x0 && x0 < v.x1 && y > v.y0 - 60 && y < v.y1 + 60) for (let x = x0; x < x1; x += 30) { const y2 = y + (y < 500 ? 0 : -8) + Math.sin((x - x0) / 90 * Math.PI) * 7 + (calm ? 0 : Math.sin(time * 2 + x) * 1.5); c.fillStyle = '#ff3b26'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.ellipse(x, y2, 7.5, 9, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffd94a'; c.fillRect(x - 3.5, y2 - 11, 7, 3); c.fillRect(x - 3.5, y2 + 8, 7, 3); }
    // 雨
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (S.storm > 0.05) {
      const n = Math.round((calm ? 40 : 150) * S.storm * Math.min(1.4, vw * vh / 500000 + 0.5)); c.strokeStyle = 'rgba(215,238,255,.6)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < n; i++) { const p = calm ? 0 : time * (900 + i % 7 * 60), x = ((i * 173.3 - p * 0.22 - cam.x * zoom) % vw + vw * 2) % vw, y = ((i * 97.7 + p - cam.y * zoom) % vh + vh * 2) % vh; c.moveTo(x, y); c.lineTo(x - 5, y + 21); } c.stroke();
      if (!calm && Math.random() < dt * 0.14 * S.storm) flash = 1;
    }
    if (flash > 0) { c.fillStyle = `rgba(255,255,240,${flash * 0.35})`; c.fillRect(0, 0, vw, vh); flash -= dt * 2.4; }
    if (T.dashT > 0 && !calm) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + time * 3, r0 = Math.hypot(vw, vh) * 0.4; c.moveTo(vw / 2 + Math.cos(a) * r0, vh / 2 + Math.sin(a) * r0); c.lineTo(vw / 2 + Math.cos(a) * r0 * 1.3, vh / 2 + Math.sin(a) * r0 * 1.3); } c.stroke(); }

    world(); const k = clamp(0.92 / zoom, 0.8, 1.35);
    for (const s of S.stations) if (inV(s, 200)) tag(s, S, k);
    stepBubbles(S, dt); for (const b of bubbles) if (inV(S.stations[b.st], 100)) drawBubble(b, S, k);
    drawPops();
    if (ui.hud) { truckHud(S, k, dt, ui); c.setTransform(dpr, 0, 0, dpr, 0, 0); edges(S, ui); minimap(S, ui); if (ui.joy) joystick(ui.joy); }
  }
  function tea(o) {
    const b = calm ? 0 : Math.sin(time * 4) * 5; c.save(); c.translate(o.x, o.y); c.fillStyle = YEL; c.globalAlpha = 0.35; circ(c, 0, 0, 40 + b); c.fill(); c.globalAlpha = 1; c.translate(0, -b); c.rotate(0.12); c.strokeStyle = INK; c.lineWidth = 3;
    c.fillStyle = PINK; c.fillRect(1, -44, 6, 24); c.strokeRect(1, -44, 6, 24); c.fillStyle = '#e7bd8c'; c.beginPath(); c.moveTo(-15, -22); c.lineTo(15, -22); c.lineTo(11, 22); c.lineTo(-11, 22); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#4a2817'; for (const [x, y] of [[-6, 16], [0, 17], [6, 15], [-3, 10], [4, 9], [-7, 7]]) { circ(c, x, y, 3); c.fill(); } c.fillStyle = '#fff'; rr(c, -18, -28, 36, 8, 4); c.fill(); c.stroke(); c.restore();
  }
  function truckHud(S, k, dt, ui) {
    const T = S.truck; tipLoad = Math.max(0, tipLoad - dt * 5); c.save(); c.translate(T.x, T.y + 52); c.scale(k * (1 + tipLoad * 0.15), k * (1 + tipLoad * 0.15)); const full = T.bikes >= T.cap;
    c.fillStyle = INK; rr(c, -48, -10, 96, 24, 12); c.fill(); for (let i = 0; i < T.cap; i++) { c.fillStyle = i < T.bikes ? PINK : '#6b5f56'; c.fillRect(-41 + i * 6, -4, 4.4, 12); } c.restore();
    c.save(); c.translate(T.x, T.y - 60); c.scale(k, k); let y = 0;
    if (S.combo > 0) { text(c, `連擊 ×${S.combo}`, 0, y, 22 + Math.min(8, S.combo), YEL, INK, 7); c.fillStyle = INK; c.fillRect(-32, y + 16, 64, 7); c.fillStyle = YEL; c.fillRect(-30, y + 18, 60 * S.comboT / S.cfg.comboTime, 3); y -= 34; }
    const V = S.visit, low = 142 / k + 4; if (V && V.state === 'noBike') text(c, '車斗空了！先去藍色站搬車', 0, low, 19, '#ffd0c8', INK, 6); else if (V && V.state === 'noRoom') text(c, '車斗滿了！先去紅色站放車', 0, low, 19, '#cfe2ff', INK, 6); else if (full && !V) text(c, '滿載', 0, y, 16, '#fff', INK, 5);
    c.restore();
    if (ui.guide) { const g = ui.guide, a = Math.atan2(g.y - T.y, g.x - T.x), d = Math.hypot(g.x - T.x, g.y - T.y); if (d > 100) { c.save(); c.translate(T.x + Math.cos(a) * 92, T.y + Math.sin(a) * 92); c.rotate(a); const b = calm ? 0 : Math.sin(time * 8) * 6; c.translate(b, 0); c.fillStyle = YEL; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(26, 0); c.lineTo(-4, -22); c.lineTo(-4, -9); c.lineTo(-24, -9); c.lineTo(-24, 9); c.lineTo(-4, 9); c.lineTo(-4, 22); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
  }
  function edges(S, ui) { // 畫面外快爆掉的站
    const list = S.stations.filter(s => S.isCrisis(s)).map(s => ({ s, x: (s.x - cam.x) * zoom + vw / 2, y: (s.y - cam.y) * zoom + vh / 2, n: s.wait.length + s.ret.length }))
      .filter(o => o.x < 10 || o.x > vw - 10 || o.y < 70 || o.y > vh - 10).sort((a, b) => b.n - a.n).slice(0, vw < 600 ? 4 : 6);
    const top = ui.top + 24, bot = vh - 34, used = [];
    for (const o of list) {
      const a = Math.atan2(o.y - vh / 2, o.x - vw / 2), full = o.s.ret.length > 0, col = full ? BLUE : RED; c.font = `900 15px ${FONT}`; const w = c.measureText(o.s.name).width + 40;
      let x = clamp(o.x, w / 2 + 8, vw - w / 2 - 8), y = clamp(o.y, top, bot);
      if (x > vw - ui.mini - w / 2 - 16 && y < ui.top + ui.mini + 26) { if (Math.abs(o.y - vh / 2) > Math.abs(o.x - vw / 2)) x = vw - ui.mini - w / 2 - 18; else y = ui.top + ui.mini + 30; }
      if (vw < 700 && x > vw - 120 - w / 2 && y > vh - 130) y = vh - 140;
      for (const u of used) if (Math.abs(u.x - x) < (u.w + w) / 2 && Math.abs(u.y - y) < 34) y += (y > vh / 2 ? -36 : 36); used.push({ x, y, w });
      const j = calm ? 0 : Math.sin(time * 14 + o.s.i) * 1.5; c.save(); c.translate(x + j, y); c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 3; rr(c, -w / 2, -15, w, 30, 15); c.fill(); c.stroke(); text(c, o.s.name, 10, 1, 15, '#fff');
      c.translate(-w / 2 + 17, 0); c.rotate(a); c.fillStyle = YEL; c.beginPath(); c.moveTo(12, 0); c.lineTo(-7, -7); c.lineTo(-3, 0); c.lineTo(-7, 7); c.closePath(); c.fill(); c.restore();
    }
  }
  function minimap(S, ui) {
    const w = ui.mini, h = w * H / W, x = vw - w - 10, y = ui.top, k = w / W; c.save(); c.translate(x, y);
    c.fillStyle = INK; rr(c, -4, -4, w + 8, h + 8, 12); c.fill(); rr(c, 0, 0, w, h, 9); c.save(); c.clip(); c.fillStyle = '#f7ecd0'; c.fillRect(0, 0, w, h); c.fillStyle = '#6fd0da'; for (const r of Sim.RIVERS) c.fillRect(r.x * k, r.y * k, r.w * k, r.h * k);
    c.strokeStyle = '#c9b88f'; c.lineWidth = Math.max(2, 70 * k); c.beginPath(); for (const r of Sim.ROADS) if (r.v) { c.moveTo(r.p * k, r.a * k); c.lineTo(r.p * k, r.b * k); } else { c.moveTo(r.a * k, r.p * k); c.lineTo(r.b * k, r.p * k); } c.stroke();
    if (S.tea) { c.fillStyle = '#7a4526'; c.fillRect(S.tea.x * k - 3, S.tea.y * k - 4, 6, 8); }
    c.strokeStyle = '#fff'; c.lineWidth = 1.5;
    for (const s of S.stations) { const want = s.target - s.bikes, cr = S.isCrisis(s); const r = (cr ? 6 + (calm ? 0 : Math.sin(time * 9) * 1.6) : 2.8 + Math.min(3, Math.abs(want) * 0.35)) * (w < 120 ? 0.8 : 1), px = s.x * k, py = s.y * k; c.fillStyle = want > 1 ? RED : want < -1 ? BLUE : GREEN; c.beginPath(); if (want > 1) { c.moveTo(px, py + r * 1.2); c.lineTo(px - r * 1.15, py - r * 0.8); c.lineTo(px + r * 1.15, py - r * 0.8); c.closePath(); } else if (want < -1) c.rect(px - r * 0.95, py - r * 0.95, r * 1.9, r * 1.9); else c.arc(px, py, r, 0, TAU); c.fill(); c.stroke(); }
    c.translate(S.truck.x * k, S.truck.y * k); c.rotate(S.truck.a); c.fillStyle = YEL; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(8, 0); c.lineTo(-6, -6); c.lineTo(-3, 0); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); c.restore();
  }
  function joystick(j) { c.fillStyle = 'rgba(255,247,226,.25)'; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 4; circ(c, j.ox, j.oy, 54); c.fill(); c.stroke(); c.fillStyle = YEL; c.strokeStyle = INK; circ(c, j.ox + j.x * 46, j.oy + j.y * 46, 24); c.fill(); c.stroke(); }

  /* ───── 標題的主角：側面的補車俠 ───── */
  function hero(g, w, h, t) {
    const s = Math.min(w / 420, h / 230), save = c; c = g; g.save(); g.clearRect(0, 0, w, h); g.translate(w / 2, h / 2 + 12 * s); g.scale(s, s); const b = calm ? 0 : Math.abs(Math.sin(t * 7)) * 4; g.lineJoin = g.lineCap = 'round';
    g.fillStyle = 'rgba(30,20,20,.3)'; g.beginPath(); g.ellipse(0, 84, 170, 13, 0, 0, TAU); g.fill(); g.translate(0, -b);
    // 披風
    g.beginPath(); g.moveTo(-118, -26); for (let i = 1; i <= 6; i++) g.lineTo(-118 - i * 13, -30 - i * 3 + Math.sin((calm ? 1 : t * 7) - i * 0.9) * i * 2.4); for (let i = 6; i >= 0; i--) g.lineTo(-118 - i * 12, 34 + i * 4 + Math.sin((calm ? 1 : t * 7) - i * 0.9) * i * 2.4); g.closePath(); g.fillStyle = RED; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
    // 一整車腳踏車
    for (const [x, y, r] of [[-96, -26, -0.2], [-62, -30, 0.15], [-28, -26, -0.1], [2, -30, 0.2], [-80, -62, 0.25], [-44, -66, -0.18], [-10, -60, 0.1], [-60, -96, -0.1]]) { g.save(); g.translate(x, y + (calm ? 0 : Math.sin(t * 7 + x) * 1.5)); g.rotate(r); drawBike(g, 0, 8, 1.75); g.restore(); }
    // 車身
    g.lineWidth = 6; g.strokeStyle = INK; g.fillStyle = '#2f7de0'; rr(g, -122, -14, 150, 58, 6); g.fill(); g.stroke(); g.fillStyle = '#1b57ab'; g.fillRect(-116, 26, 138, 15); g.strokeStyle = '#1b57ab'; g.lineWidth = 4; g.beginPath(); for (let i = 1; i < 5; i++) { g.moveTo(-122 + i * 30, -8); g.lineTo(-122 + i * 30, 22); } g.stroke();
    g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = '#2f7de0'; g.beginPath(); g.moveTo(32, 48); g.lineTo(32, -58); g.quadraticCurveTo(32, -70, 46, -70); g.lineTo(98, -70); g.quadraticCurveTo(112, -70, 118, -54); g.lineTo(134, -8); g.lineTo(134, 48); g.closePath(); g.fill(); g.stroke();
    // 面罩與眼睛
    g.fillStyle = '#15110f'; g.beginPath(); g.moveTo(44, -50); g.lineTo(114, -54); g.lineTo(130, -10); g.quadraticCurveTo(108, 2, 88, -12); g.quadraticCurveTo(66, 4, 44, -14); g.closePath(); g.fill();
    const blink = !calm && t % 3.4 > 3.25 ? 0.12 : 1; g.fillStyle = '#fff'; for (const x of [70, 104]) { g.beginPath(); g.ellipse(x, -31, 12.5, 14 * blink, 0, 0, TAU); g.fill(); } g.fillStyle = INK; for (const x of [75, 109]) { circ(g, x, -30, 5.6 * blink); g.fill(); } g.strokeStyle = '#15110f'; g.lineWidth = 7; g.beginPath(); g.moveTo(56, -51); g.lineTo(84, -41); g.moveTo(118, -50); g.lineTo(94, -41); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(94, 18); g.quadraticCurveTo(110, 32, 126, 16); g.stroke(); g.fillStyle = '#ffe07a'; g.lineWidth = 4; circ(g, 124, 36, 8); g.fill(); g.stroke(); g.fillStyle = '#fff'; rr(g, 40, 8, 34, 17, 3); g.fill(); g.stroke(); text(g, '小發財', 57, 17, 10.5, RED);
    g.translate(0, b); for (const x of [-82, 84]) { circ(g, x, 58, 25); g.fillStyle = INK; g.fill(); circ(g, x, 58, 12); g.fillStyle = '#e8e2d4'; g.fill(); g.save(); g.translate(x, 58); g.rotate(calm ? 0 : t * 9); g.fillStyle = INK; for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.fillRect(-2, 4, 4, 8); } g.restore(); }
    g.restore(); c = save;
  }

  root.Render = {
    init(canvas, isCalm) { cv = canvas; c = cv.getContext('2d', { alpha: false }); calm = isCalm; makeSprites(); buildScenery(); resize(); zoom = baseZoom; },
    setCalm(v) { calm = v; }, resize, reset, draw, onEvent, hero, FONT,
  };
})(self);
