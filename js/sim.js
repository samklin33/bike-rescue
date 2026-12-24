/* 補車俠：城市模擬（完全不碰畫面，Node 也能跑）
 * 地圖、需求、數字全部是手工捏的，不是任何真實營運資料。
 *
 * 單車守恆：每一台車永遠在「站點 / 騎士 / 卡車」三者之一。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Sim = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ───────── 地圖 ───────── */
  const W = 2940, H = 2660, HALF = 60; // HALF = 路寬的一半
  const X = { A: 170, B: 640, C: 1060, D: 1480, E: 1900, F: 2320, G: 2740 };
  const Y = [0, 200, 700, 1060, 1420, 1780, 2140, 2480];

  // v: 南北向。a / b 是起訖座標
  const ROADS = [
    { v: 1, p: X.A, a: Y[2], b: Y[6], name: '重新路' },
    { v: 1, p: X.B, a: Y[2], b: Y[7], name: '中華路' },
    { v: 1, p: X.C, a: Y[1], b: Y[7], name: '中山北路' },
    { v: 1, p: X.D, a: Y[2], b: Y[7], name: '新生南路' },
    { v: 1, p: X.E, a: Y[1], b: Y[7], name: '復興南路' },
    { v: 1, p: X.F, a: Y[2], b: Y[7], name: '基隆路' },
    { v: 1, p: X.G, a: Y[1], b: Y[7], name: '成功路' },
    { v: 0, p: Y[1], a: X.C, b: X.G, name: '中正路' },
    { v: 0, p: Y[2], a: X.A, b: X.G, name: '民權東西路' },
    { v: 0, p: Y[3], a: X.B, b: X.G, name: '南京東路' },
    { v: 0, p: Y[4], a: X.A, b: X.G, name: '忠孝東路' },
    { v: 0, p: Y[5], a: X.B, b: X.G, name: '信義路' },
    { v: 0, p: Y[6], a: X.A, b: X.G, name: '和平東路' },
    { v: 0, p: Y[7], a: X.B, b: X.G, name: '羅斯福路' },
  ];

  const RIVERS = [
    { x: 330, y: 0, w: 170, h: H, name: '淡水河' },
    { x: 500, y: 370, w: W - 500, h: 160, name: '基隆河' },
  ];
  const BRIDGES = [
    { x: 330, y: Y[2] - 60, w: 170, h: 120, v: 0, name: '台北橋' },
    { x: 330, y: Y[4] - 60, w: 170, h: 120, v: 0, name: '忠孝橋' },
    { x: 330, y: Y[6] - 60, w: 170, h: 120, v: 0, name: '華江橋' },
    { x: X.C - 60, y: 370, w: 120, h: 160, v: 1, name: '中山橋' },
    { x: X.E - 60, y: 370, w: 120, h: 160, v: 1, name: '大直橋' },
    { x: X.G - 60, y: 370, w: 120, h: 160, v: 1, name: '成功橋' },
  ];

  // 街廓：[x0,y0,x1,y1,主題]
  const AREAS = [
    [0, 0, 330, 640, 'hill'], [0, 2200, 330, H, 'hill'], [500, 0, 1000, 370, 'hotel'],
    [0, 640, 110, 1360, 'home'], [230, 760, 330, 1360, 'home'],
    [0, 1360, 110, 2200, 'home'], [230, 1480, 330, 2080, 'home'],
    [500, 760, 580, 1360, 'bank'], [500, 1480, 580, 2080, 'bank'], [500, 2200, 580, H, 'bank'],
    [500, 530, 1000, 640, 'home'], [1120, 530, 1840, 640, 'home'], [1960, 530, 2680, 640, 'home'],
    [1120, 0, 1840, 140, 'market'], [1120, 260, 1840, 370, 'home'],
    [1960, 0, 2260, 140, 'home'], [2260, 0, 2680, 140, 'tech'], [1960, 260, 2260, 370, 'home'], [2260, 260, 2680, 370, 'tech'],
    [2800, 0, W, 370, 'hill'], [2800, 530, W, 1360, 'home'], [2800, 1360, W, H, 'hill'],
    [700, 760, 1000, 1000, 'old'], [1120, 760, 1420, 1000, 'office'], [1540, 760, 1840, 1000, 'temple'],
    [1960, 760, 2680, 1000, 'airport'],
    [700, 1120, 1000, 1360, 'main'], [1120, 1120, 1420, 1360, 'office'], [1540, 1120, 1840, 1360, 'home'],
    [1960, 1120, 2260, 1360, 'dome'], [2380, 1120, 2680, 1360, 'market'],
    [700, 1480, 1000, 1720, 'neon'], [1120, 1480, 1420, 1720, 'cks'], [1540, 1480, 1840, 1720, 'office'],
    [1960, 1480, 2260, 1720, 'neon'], [2380, 1480, 2680, 1720, 't101'],
    [700, 1840, 1000, 2080, 'temple'], [1120, 1840, 1420, 2080, 'old'], [1540, 1840, 1840, 2080, 'park'],
    [1960, 1840, 2260, 2080, 'home'], [2380, 1840, 2680, 2080, 'office'],
    [700, 2200, 1000, 2420, 'home'], [1120, 2200, 1420, 2420, 'campus'], [1540, 2200, 1840, 2420, 'ntu'],
    [1960, 2200, 2260, 2420, 'home'], [2380, 2200, 2680, 2420, 'zoo'],
    [580, 2540, 2800, H, 'home'],
  ];
  // E 線把機場切開：機場其實只在 E 右邊，F 線從中間穿過會很怪，所以拆兩塊
  AREAS.splice(AREAS.findIndex(a => a[4] === 'airport'), 1, [1960, 760, 2260, 1000, 'airport'], [2380, 760, 2680, 1000, 'tech']);

  // 可碰撞的矩形
  const SOLIDS = [];
  const solid = (x0, y0, x1, y1) => SOLIDS.push({ x0, y0, x1, y1 });
  for (const [x0, y0, x1, y1, th] of AREAS) {
    const p = 10;
    if (th === 'park') solid(x0 + 105, y0 + 85, x1 - 105, y1 - 85); // 只有池塘擋路，草皮可以抄近路
    else if (th === 't101') solid(x0 + 60, y0 + 40, x1 - 60, y1 - 40);
    else if (th === 'cks') solid(x0 + 75, y0 + 55, x1 - 75, y1 - 55);
    else solid(x0 + (x0 ? p : 0), y0 + (y0 ? p : 0), x1 - (x1 < W ? p : 0), y1 - (y1 < H ? p : 0));
  }
  solid(330, 0, 500, Y[2] - 60); solid(330, Y[2] + 60, 500, Y[4] - 60);
  solid(330, Y[4] + 60, 500, Y[6] - 60); solid(330, Y[6] + 60, 500, H);
  solid(500, 370, X.C - 60, 530); solid(X.C + 60, 370, X.E - 60, 530);
  solid(X.E + 60, 370, X.G - 60, 530); solid(X.G + 60, 370, W, 530);

  /* kind: home 住宅 / office 上班 / mrt 捷運 / campus 學校 / night 夜市 / dome 場館
   * x,y 在馬路中間（卡車停的圈圈），side 是車柱靠哪一側 */
  const STATION_DEFS = [
    { name: '三重', kind: 'home', cap: 18, x: X.A, y: 880, side: 'w', k: 1.15 },
    { name: '板橋', kind: 'home', cap: 18, x: X.A, y: 1960, side: 'w', k: 1.15 },
    { name: '萬華', kind: 'home', cap: 16, x: X.B, y: 1960, side: 'e', k: 0.9 },
    { name: '天母', kind: 'home', cap: 16, x: 2110, y: Y[1], side: 'n', k: 0.95 },
    { name: '大安', kind: 'home', cap: 16, x: 1690, y: Y[5], side: 's', k: 0.9 },
    { name: '木柵', kind: 'home', cap: 16, x: 2530, y: Y[7], side: 'n', k: 1.0 },
    { name: '台北車站', kind: 'mrt', cap: 20, x: 850, y: Y[4], side: 'n', k: 1.2 },
    { name: '忠孝復興', kind: 'mrt', cap: 18, x: X.E, y: 1600, side: 'e', k: 1.0 },
    { name: '中山', kind: 'office', cap: 16, x: X.C, y: 880, side: 'e', k: 0.8 },
    { name: '內科', kind: 'office', cap: 18, x: 2480, y: Y[1], side: 'n', k: 1.1 },
    { name: '信義區', kind: 'office', cap: 18, x: X.F, y: 1600, side: 'e', k: 1.1 },
    { name: '台大公館', kind: 'campus', cap: 20, x: 1690, y: Y[7], side: 'n', k: 1.1 },
    { name: '師大', kind: 'campus', cap: 14, x: 1270, y: Y[6], side: 's', k: 0.75 },
    { name: '士林夜市', kind: 'night', cap: 18, x: 1370, y: Y[1], side: 'n', k: 1.1 },
    { name: '饒河夜市', kind: 'night', cap: 16, x: 2530, y: Y[3], side: 's', k: 1.0 },
    { name: '西門町', kind: 'night', cap: 16, x: X.B, y: 1600, side: 'e', k: 0.9 },
    { name: '小巨蛋', kind: 'dome', cap: 20, x: 2110, y: Y[3], side: 's', k: 0.7 },
  ];

  /* ───────── 路網圖 ───────── */
  const NODES = []; // {x,y,st?}
  const ADJ = [];
  (function buildGraph() {
    const id = {};
    const node = (x, y) => {
      const k = x + ',' + y;
      if (id[k] === undefined) { id[k] = NODES.length; NODES.push({ x, y }); ADJ.push([]); }
      return id[k];
    };
    for (const r of ROADS) {
      const ps = new Set([r.a, r.b]);
      for (const q of ROADS) if (q.v !== r.v && q.p >= r.a && q.p <= r.b && r.p >= q.a && r.p <= q.b) ps.add(q.p);
      for (const s of STATION_DEFS) if ((r.v ? s.x : s.y) === r.p) { const o = r.v ? s.y : s.x; if (o >= r.a && o <= r.b) ps.add(o); }
      const arr = [...ps].sort((a, b) => a - b);
      for (let i = 1; i < arr.length; i++) {
        const a = r.v ? node(r.p, arr[i - 1]) : node(arr[i - 1], r.p);
        const b = r.v ? node(r.p, arr[i]) : node(arr[i], r.p);
        const d = arr[i] - arr[i - 1];
        ADJ[a].push([b, d]); ADJ[b].push([a, d]);
      }
    }
    STATION_DEFS.forEach((s, i) => { s.node = id[s.x + ',' + s.y]; NODES[s.node].st = i; });
  })();
  // 全點對最短路（節點很少，直接 Floyd）
  const N = NODES.length, DIST = [], NEXT = [];
  for (let i = 0; i < N; i++) { DIST.push(new Float64Array(N).fill(1e9)); NEXT.push(new Int16Array(N).fill(-1)); DIST[i][i] = 0; for (const [j, d] of ADJ[i]) { DIST[i][j] = d; NEXT[i][j] = j; } }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const d = DIST[i][k] + DIST[k][j];
    if (d < DIST[i][j] - 1e-6) { DIST[i][j] = d; NEXT[i][j] = NEXT[i][k]; }
  }
  function pathNodes(a, b) { const out = [a]; while (a !== b) { a = NEXT[a][b]; out.push(a); } return out; }

  /* ───────── 一天的作息 ───────── */
  const DUR = 210;
  const CLOCK = [[0, 7], [50, 9.8], [84, 14], [114, 16.6], [164, 20], [210, 23.5]];
  function clockAt(t) {
    for (let i = 1; i < CLOCK.length; i++) if (t <= CLOCK[i][0]) {
      const [a, x] = CLOCK[i - 1], [b, y] = CLOCK[i];
      return x + (y - x) * (t - a) / (b - a);
    }
    return 23.5;
  }
  const PHASES = [
    { id: 'morning', from: 0, to: 50, name: '早八地獄' },
    { id: 'lunch', from: 50, to: 84, name: '午餐放風' },
    { id: 'storm', from: 84, to: 114, name: '午後雷陣雨' },
    { id: 'evening', from: 114, to: 164, name: '下班大逃亡' },
    { id: 'night', from: 164, to: 211, name: '夜市開吃' },
  ];
  const phaseAt = t => PHASES.find(p => t < p.to) || PHASES[4];

  // 每種站在每個時段「借出」與「還入」的權重
  const OUT = {
    home:   { morning: 0.300, lunch: 0.050, storm: 0.020, evening: 0.030, night: 0.050 },
    mrt:    { morning: 0.140, lunch: 0.110, storm: 0.030, evening: 0.200, night: 0.140 },
    office: { morning: 0.020, lunch: 0.120, storm: 0.030, evening: 0.390, night: 0.050 },
    campus: { morning: 0.040, lunch: 0.190, storm: 0.030, evening: 0.250, night: 0.110 },
    night:  { morning: 0.050, lunch: 0.070, storm: 0.015, evening: 0.060, night: 0.150 },
    dome:   { morning: 0.050, lunch: 0.060, storm: 0.015, evening: 0.080, night: 0.070 },
  };
  const IN = {
    home:   { morning: 0.03, lunch: 0.20, storm: 0.25, evening: 1.00, night: 0.55 },
    mrt:    { morning: 0.75, lunch: 0.40, storm: 1.20, evening: 0.45, night: 0.35 },
    office: { morning: 1.15, lunch: 0.40, storm: 0.20, evening: 0.05, night: 0.05 },
    campus: { morning: 0.70, lunch: 0.60, storm: 0.30, evening: 0.15, night: 0.10 },
    night:  { morning: 0.10, lunch: 0.45, storm: 0.15, evening: 0.55, night: 1.05 },
    dome:   { morning: 0.15, lunch: 0.20, storm: 0.10, evening: 0.60, night: 0.10 },
  };
  function phaseMix(t) { // 時段之間 6 秒淡入淡出
    const p = phaseAt(t), i = PHASES.indexOf(p), n = PHASES[i + 1];
    const m = {}; const f = n ? clamp((t - (p.to - 6)) / 6, 0, 1) : 0;
    m[p.id] = 1 - f; if (n && f) m[n.id] = f;
    return m;
  }

  const CFG = {
    demand: 1.2, truckCap: 14, ring: 92, riderSpeed: 165,
    waitPatience: 11, retPatience: 9,
    drainWait: 0.1, leaveHit: 0.9, retHit: 0.7, serveHeal: 0.22, rescueHeal: 3.0, calmHeal: 0.1,
    comboTime: 15, maxSpeed: 440, dashSpeed: 700, accel: 760, dashTime: 0.75, dashCd: 4,
  };

  // 隨機大事件：out = 一堆人要借、in = 一堆人要還
  const POOL_DAY = [
    { st: '台大公館', dir: 'out', n: 13, warn: '台大期中考快考完了，等等會有一堆亡魂要騎車', go: '期中考結束！亡魂湧出' },
    { st: '西門町', dir: 'in', n: 15, warn: '西門町等一下有偶像快閃，粉絲正在路上', go: '偶像快閃！粉絲殺到西門町還車' },
    { st: '信義區', dir: 'out', n: 13, warn: '信義區主管說今天要請客，大家準備衝出去', go: '主管請客！信義區全員出動' },
    { st: '師大', dir: 'in', n: 12, warn: '師大路雞排買一送一即將開始', go: '雞排買一送一！全部騎去師大' },
  ];

  /* ───────── 模擬本體 ───────── */
  function create(seed, over) {
    const rng = makeRng(seed || 1), cfg = Object.assign({}, CFG, over || {});
    const jitter = (a, b) => a + (b - a) * rng();

    const START = { home: 0.72, mrt: 0.5, office: 0.3, campus: 0.38, night: 0.4, dome: 0.4 };
    const stations = STATION_DEFS.map((d, i) => ({
      i, name: d.name, kind: d.kind, cap: d.cap, x: d.x, y: d.y, side: d.side, k: d.k, node: d.node,
      bikes: clamp(Math.round(d.cap * (START[d.kind] + jitter(-0.08, 0.08))), 1, d.cap - 1),
      wait: [], ret: [], acc: rng(), serveT: 0, burstOut: 0, burstIn: 0, burstSoon: 0, help: 0, preCd: 0, target: 0, net: 0, pulse: 0,
    }));
    const truck = {
      x: 850, y: Y[4] + 25, a: 0, vx: 0, vy: 0, bikes: 6, cap: cfg.truckCap,
      dashT: 0, dashCd: 0, xferT: 0, slip: 0, hurt: 0,
    };
    const S = {
      seed, cfg, rng, t: 0, stations, riders: [], truck, patience: 100, score: 0, combo: 0, comboT: 0, bestCombo: 0,
      cars: [], scooters: [], garbage: null, tea: null, teaT: 14, visit: null,
      over: false, won: false, events: [], storm: 0, stormOn: false,
      stats: { moved: 0, rescues: 0, pre: 0, served: 0, rides: 0, angry: 0, bumps: 0, tea: 0, scooters: 0, dist: 0 },
      total: 0, uid: 1,
    };
    const emit = (type, o) => { S.events.push(Object.assign({ type }, o)); if (S.events.length > 300) S.events.splice(0, 100); };

    /* 劇本 */
    const d1 = POOL_DAY[Math.floor(rng() * POOL_DAY.length)];
    const script = [];
    const at = (t, fn) => script.push({ t, fn });
    const byName = n => stations.find(s => s.name === n);
    const news = (text, tone) => emit('news', { text, tone: tone || 'info' });
    const burst = (tt, ev) => {
      at(tt - 11, () => { byName(ev.st).burstSoon = ev.dir === 'out' ? ev.n : -ev.n; news('預告：' + ev.warn); });
      at(tt, () => { const s = byName(ev.st); if (ev.dir === 'out') s.burstOut += ev.n; else s.burstIn += ev.n; news(ev.go, 'bad'); emit('burst', { st: s.i }); });
      at(tt + 7, () => { byName(ev.st).burstSoon = 0; });
    };
    at(0.2, () => news('早安台北！住宅區的車快被騎光，公司那邊快塞爆'));
    at(jitter(17, 24), () => swarm(22));
    burst(jitter(64, 72), d1);
    const stormAt = 86 + jitter(-2, 4);
    at(stormAt - 7, () => news('西邊天空黑掉了，你最好想一下'));
    at(stormAt, () => startStorm());
    at(stormAt + 22, () => { S.stormOn = false; news('雨停了，大家假裝沒發生過', 'good'); });
    at(116, () => news('五點半了！公司的車要被騎光，家裡那邊要塞爆'));
    at(jitter(124, 130), () => startGarbage());
    at(jitter(139, 146), () => swarm(26));
    burst(jitter(176, 184), { st: '小巨蛋', dir: 'out', n: 17, warn: '小巨蛋演唱會安可曲了，快散場', go: '演唱會散場！小巨蛋爆出人潮' });
    at(195, () => news('最後一波！撐住就能收工吃鹹酥雞', 'good'));
    script.sort((a, b) => a.t - b.t);

    /* 路上的車 */
    const inter = [];
    for (let i = 0; i < N; i++) if (NODES[i].st === undefined || ADJ[i].length > 2) inter.push(i);
    for (let i = 0; i < 16; i++) {
      const a = inter[Math.floor(rng() * inter.length)], b = ADJ[a][Math.floor(rng() * ADJ[a].length)][0];
      const n = NODES[a];
      if (Math.hypot(n.x - truck.x, n.y - truck.y) < 260) continue;
      S.cars.push({ from: a, to: b, s: 0, x: n.x, y: n.y, a: 0, sp: 0, v: jitter(105, 150), kx: 0, ky: 0, spin: 0,
        type: i % 5 === 0 ? 'bus' : i % 2 ? 'taxi' : 'car', hue: Math.floor(rng() * 4), stuck: 0 });
    }

    function countBikes() {
      let n = truck.bikes + S.riders.length;
      for (const s of stations) n += s.bikes + s.ret.length;
      return n;
    }
    S.countBikes = countBikes;

    /* 需求 */
    function flows(t) {
      const mix = phaseMix(t), out = [], inn = []; let so = 0, si = 0;
      const ramp = 0.75 + 0.35 * clamp(t / 25, 0, 1) + 0.15 * clamp((t - 110) / 60, 0, 1);
      for (const s of stations) {
        let o = 0, q = 0;
        for (const p in mix) { o += OUT[s.kind][p] * mix[p]; q += IN[s.kind][p] * mix[p]; }
        o *= s.k * ramp * cfg.demand; q *= s.k; so += o; si += q; out.push(o); inn.push(q);
      }
      return { out, inn, so, si };
    }
    S.flows = flows;
    function forecast() { // 接下來約 20 秒的淨流量；站點的 target 就是「現在該有幾台」
      const a = flows(Math.min(DUR, S.t + 4)), b = flows(Math.min(DUR, S.t + 14));
      for (const s of stations) {
        let net = 0;
        for (const f of [a, b]) net += (f.inn[s.i] / f.si * f.so - f.out[s.i]) * 11;
        net -= s.burstSoon;
        s.net = net;
        s.target = Math.round(clamp(s.cap * 0.5 - net, s.cap * 0.18, s.cap * 0.85));
      }
    }
    let foreT = 0;

    function pickDest(from) {
      const f = flows(S.t); let sum = 0; const w = [];
      for (const s of stations) {
        let q = s.i === from.i ? 0 : f.inn[s.i];
        if (q) { const d = DIST[from.node][s.node]; q *= 1 / (0.6 + d / 1800); }
        w.push(q); sum += q;
      }
      let r = rng() * sum;
      for (const s of stations) { r -= w[s.i]; if (r <= 0 && w[s.i] > 0) return s; }
      return stations[(from.i + 1) % stations.length];
    }
    function depart(s, dest) {
      if (s.bikes <= 0) throw new Error('no bike');
      s.bikes--;
      S.riders.push({ id: S.uid++, path: pathNodes(s.node, dest.node), seg: 0, s: 0, dest: dest.i, x: s.x, y: s.y, v: cfg.riderSpeed * jitter(0.85, 1.15), look: S.uid % 97 });
    }
    function reroute(r, node, scoreFn) {
      let best = null, bv = 1e9;
      for (const s of stations) {
        const v = scoreFn(s, DIST[node][s.node]);
        if (v < bv) { bv = v; best = s; }
      }
      r.path = pathNodes(node, best.node); r.dest = best.i; r.seg = 0; r.s = 0;
    }
    const hurt = v => { S.patience = clamp(S.patience - v, 0, 100); };
    const heal = v => { S.patience = clamp(S.patience + v, 0, 100); };

    function startStorm() {
      S.stormOn = true; news('下大雨了！！要借車的全跑光，騎到一半的衝去躲雨', 'bad'); emit('storm', {});
      for (const s of stations) { if (s.wait.length) emit('flee', { st: s.i, n: s.wait.length }); s.wait.length = 0; }
      for (const r of S.riders) {
        const node = r.path[Math.min(r.seg + 1, r.path.length - 1)], keep = r.path[r.seg], ss = r.s;
        reroute(r, node, (s, d) => d * (s.kind === 'mrt' ? 0.45 : 1) + 80);
        if (keep !== node) { r.path.unshift(keep); r.s = ss; }
      }
    }
    function swarm(n) {
      news('台北橋機車瀑布來了！按喇叭叫他們讓開', 'bad'); emit('swarm', {});
      const row = pathNodes(nodeAt(X.A, Y[2]), nodeAt(X.G, Y[2]));
      for (let i = 0; i < n; i++) {
        const turn = rng(), col = turn < 0.4 ? X.C : turn < 0.65 ? X.D : 0;
        const pts = col ? [[-60, Y[2]], [col, Y[2]], [col, Y[7]]] : [[-60, Y[2]], [X.G, Y[2]]];
        S.scooters.push({ pts, seg: 0, s: -i * 38 - rng() * 30, off: jitter(-44, 44), dodge: 0, v: jitter(225, 270), x: -99, y: -99, a: 0, down: 0, hue: Math.floor(rng() * 5), row: row.length });
      }
    }
    function startGarbage() {
      const y = Y[rng() < 0.5 ? 3 : 5];
      S.garbage = { x: X.B, y: y + 28, a: 0, v: 72, end: X.G };
      news('垃圾車來了～給愛麗絲響起，全民追垃圾車'); emit('garbage', {});
    }

    /* 物理 */
    function moveTruck(dt, inp) {
      const T = truck; let ix = inp.x || 0, iy = inp.y || 0; const m = Math.hypot(ix, iy);
      if (m > 1) { ix /= m; iy /= m; }
      const mag = Math.min(1, m);
      T.dashCd = Math.max(0, T.dashCd - dt); T.dashT = Math.max(0, T.dashT - dt); T.hurt = Math.max(0, T.hurt - dt);
      if (inp.dash && T.dashCd <= 0) {
        T.dashT = cfg.dashTime; T.dashCd = cfg.dashCd; emit('honk', { x: T.x, y: T.y });
        for (const k of S.scooters) if (!k.down && Math.hypot(k.x - T.x, k.y - T.y) < 330) k.dodge = (k.off >= 0 ? 1 : -1) * 34;
      }
      let sp = Math.hypot(T.vx, T.vy);
      if (mag > 0.12) {
        let da = Math.atan2(iy, ix) - T.a; da = Math.atan2(Math.sin(da), Math.cos(da));
        const rate = 7.4 - 2.6 * clamp(sp / cfg.maxSpeed, 0, 1);
        T.a += clamp(da, -rate * dt, rate * dt);
        const push = Math.cos(da);
        const acc = push > 0 ? cfg.accel * mag * (0.35 + 0.65 * push) : -cfg.accel * 0.5 * Math.min(1, sp / 80);
        T.vx += Math.cos(T.a) * acc * dt; T.vy += Math.sin(T.a) * acc * dt;
      }
      if (T.dashT > 0) { T.vx += Math.cos(T.a) * 1500 * dt; T.vy += Math.sin(T.a) * 1500 * dt; }
      const c = Math.cos(T.a), n = Math.sin(T.a);
      let f = T.vx * c + T.vy * n, l = -T.vx * n + T.vy * c;
      const grip = S.stormOn ? 2.6 : 6.2;
      l *= Math.exp(-grip * dt);
      f *= Math.exp(-(mag > 0.12 ? 0.35 : 3.4) * dt);
      const max = (T.dashT > 0 ? cfg.dashSpeed : cfg.maxSpeed) * (T.hurt > 0 ? 0.6 : 1);
      if (f > max) f += (max - f) * Math.min(1, 7 * dt);
      T.slip = l;
      T.vx = c * f - n * l; T.vy = n * f + c * l;
      T.x += T.vx * dt; T.y += T.vy * dt;
      S.stats.dist += Math.hypot(T.vx, T.vy) * dt;
      // 撞牆：圓形對矩形，沿牆滑
      const R = 23;
      for (const b of SOLIDS) {
        const qx = clamp(T.x, b.x0, b.x1), qy = clamp(T.y, b.y0, b.y1);
        let dx = T.x - qx, dy = T.y - qy, d = Math.hypot(dx, dy);
        if (d >= R) continue;
        if (d < 1e-6) { // 整個陷進去，從最近的邊推出來
          const e = [T.x - b.x0, b.x1 - T.x, T.y - b.y0, b.y1 - T.y], k = e.indexOf(Math.min(...e));
          dx = k === 0 ? -1 : k === 1 ? 1 : 0; dy = k === 2 ? -1 : k === 3 ? 1 : 0; T.x += dx * (e[k] + R); T.y += dy * (e[k] + R);
        } else { dx /= d; dy /= d; T.x += dx * (R - d); T.y += dy * (R - d); }
        const vn = T.vx * dx + T.vy * dy;
        if (vn < 0) {
          T.vx -= dx * vn * 1.3; T.vy -= dy * vn * 1.3;
          if (vn < -170) { S.stats.bumps++; emit('bump', { x: qx, y: qy, p: -vn / 400 }); }
        }
      }
      T.x = clamp(T.x, 20, W - 20); T.y = clamp(T.y, 20, H - 20);
    }

    function hitCircle(o, r, heavy) { // 卡車撞到圓形物體
      const dx = truck.x - o.x, dy = truck.y - o.y, d = Math.hypot(dx, dy) || 1;
      if (d >= r) return 0;
      const nx = dx / d, ny = dy / d, vn = truck.vx * nx + truck.vy * ny;
      truck.x += nx * (r - d) * heavy; truck.y += ny * (r - d) * heavy;
      if (vn < 0) { truck.vx -= nx * vn * 1.25 * heavy; truck.vy -= ny * vn * 1.25 * heavy; }
      return Math.max(1, -vn);
    }

    function moveCars(dt) {
      for (const c of S.cars) {
        const a = NODES[c.from], b = NODES[c.to], L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
        let go = 1;
        const look = (o, rr) => { const dx = o.x - c.x, dy = o.y - c.y, f = dx * ux + dy * uy, s = Math.abs(-dx * uy + dy * ux); if (f > 5 && f < rr && s < 26) go = 0; };
        look(truck, 95); if (S.garbage) look(S.garbage, 100);
        for (const o of S.cars) if (o !== c) { const p = NODES[o.from], q = NODES[o.to]; if ((q.x - p.x) * ux + (q.y - p.y) * uy > 0) look(o, 85); }
        c.stuck = go ? 0 : c.stuck + dt; if (c.stuck > 6) go = 1;
        c.sp += ((go ? c.v * (S.stormOn ? 0.75 : 1) : 0) - c.sp) * Math.min(1, 4 * dt);
        c.s += c.sp * dt;
        if (c.s >= L) {
          c.s -= L; const opts = ADJ[c.to].filter(e => e[0] !== c.from);
          const nx = opts.length ? opts[Math.floor(rng() * opts.length)][0] : c.from;
          c.from = c.to; c.to = nx;
        }
        const tx = a.x + ux * c.s - uy * 34, ty = a.y + uy * c.s + ux * 34; // 靠右行駛
        const k = Math.min(1, 7 * dt); c.x += (tx - c.x) * k + c.kx * dt; c.y += (ty - c.y) * k + c.ky * dt;
        c.kx *= Math.exp(-3 * dt); c.ky *= Math.exp(-3 * dt); c.spin *= Math.exp(-3 * dt);
        const ta = Math.atan2(uy, ux); let da = ta - c.a; da = Math.atan2(Math.sin(da), Math.cos(da)); c.a += da * Math.min(1, 7 * dt);
        const hit = hitCircle(c, c.type === 'bus' ? 36 : 32, 0.6);
        if (hit) {
          const d = Math.hypot(c.x - truck.x, c.y - truck.y) || 1;
          c.kx += (c.x - truck.x) / d * (60 + hit * 1.1); c.ky += (c.y - truck.y) / d * (60 + hit * 1.1);
          if (hit > 120) { c.spin = (rng() - 0.5) * 3; S.stats.bumps++; emit('bump', { x: (c.x + truck.x) / 2, y: (c.y + truck.y) / 2, p: hit / 420, car: 1 }); }
        }
      }
    }
    function moveScooters(dt) {
      for (const k of S.scooters) {
        if (k.down) { k.down -= dt; k.x += k.kx * dt; k.y += k.ky * dt; k.kx *= Math.exp(-3 * dt); k.ky *= Math.exp(-3 * dt); if (k.down <= 0) k.dead = 1; continue; }
        const p = k.pts[k.seg], q = k.pts[k.seg + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
        k.s += k.v * dt;
        if (k.s >= L) { k.s -= L; k.seg++; if (k.seg >= k.pts.length - 1) { k.dead = 1; continue; } }
        const o = clamp(k.off + k.dodge, -56, 56);
        const tx = p[0] + ux * k.s - uy * o, ty = p[1] + uy * k.s + ux * o;
        if (k.x < -90) { k.x = tx; k.y = ty; }
        const kk = Math.min(1, 9 * dt); k.x += (tx - k.x) * kk; k.y += (ty - k.y) * kk; k.a = Math.atan2(uy, ux);
        if (k.x < 0) continue;
        const hit = hitCircle(k, 33, 0.25);
        if (hit) {
          k.down = 1.1; const d = Math.hypot(k.x - truck.x, k.y - truck.y) || 1;
          k.kx = (k.x - truck.x) / d * 260; k.ky = (k.y - truck.y) / d * 260;
          S.stats.scooters++; hurt(0.5); truck.hurt = 0.3; emit('scooter', { x: k.x, y: k.y });
        }
      }
      if (S.scooters.length) S.scooters = S.scooters.filter(k => !k.dead);
    }
    function moveGarbage(dt) {
      const g = S.garbage; if (!g) return;
      g.x += g.v * dt;
      const hit = hitCircle(g, 56, 1);
      if (hit > 140) { S.stats.bumps++; emit('bump', { x: g.x, y: g.y, p: hit / 380, car: 1 }); }
      if (g.x > g.end) S.garbage = null;
    }

    function moveRiders(dt) {
      const boost = S.stormOn ? 1.35 : 1;
      let w = 0;
      for (const r of S.riders) {
        r.s += r.v * boost * dt; let arrived = false;
        for (;;) {
          if (r.seg >= r.path.length - 1) { arrived = true; break; }
          const a = NODES[r.path[r.seg]], b = NODES[r.path[r.seg + 1]], L = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
          if (r.s < L) {
            const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
            r.x = a.x + ux * r.s - uy * 47; r.y = a.y + uy * r.s + ux * 47; r.dir = ux || uy; break;
          }
          r.s -= L; r.seg++;
        }
        if (!arrived) { S.riders[w++] = r; continue; }
        const s = stations[r.dest];
        if (s.ret.length === 0 && s.bikes < s.cap) { s.bikes++; S.stats.rides++; emit('park', { st: s.i }); }
        else s.ret.push({ r, t: 0, look: r.look });
      }
      S.riders.length = w;
    }

    function stepStations(dt) {
      const f = flows(S.t); let anyWait = 0;
      for (const s of stations) {
        s.help = Math.max(0, s.help - dt); s.preCd = Math.max(0, s.preCd - dt); s.serveT -= dt;
        // 新來借車的人
        s.acc += f.out[s.i] * dt * (S.stormOn ? 0.5 : 1);
        if (s.burstOut > 0) { const n = Math.min(s.burstOut, 3.2 * dt); s.acc += n; s.burstOut -= n; }
        while (s.acc >= 1) {
          s.acc -= jitter(0.7, 1.3);
          if (s.wait.length < 12) s.wait.push({ t: 0, dest: pickDest(s).i, look: Math.floor(rng() * 97) });
          else { hurt(cfg.leaveHit * 0.5); S.stats.angry++; }
        }
        // 事件：大家騎去同一站。車從別站借出來，所以仍然守恆
        if (s.burstIn > 0) {
          s.burstIn -= 2.2 * dt; s.binAcc = (s.binAcc || 0) + 2.2 * dt;
          while (s.binAcc >= 1) {
            s.binAcc -= 1;
            const src = stations.filter(o => o !== s && o.bikes > o.cap * 0.25).sort((a, b) => DIST[a.node][s.node] - DIST[b.node][s.node]).slice(0, 5);
            if (src.length) depart(src[Math.floor(rng() * src.length)], s);
          }
        }
        // 還車排隊
        if (s.ret.length && s.bikes < s.cap && s.serveT <= 0) {
          s.ret.shift(); s.bikes++; s.serveT = 0.12; S.stats.rides++;
          if (s.help > 0) served(s);
          emit('park', { st: s.i });
        }
        // 借車排隊（前 0.35 秒是在掏卡）
        if (s.wait.length && s.bikes > 0 && s.serveT <= 0 && s.wait[0].t > 0.35) {
          const p = s.wait.shift(); s.serveT = 0.12; depart(s, stations[p.dest]);
          if (p.t > 1.5 && s.help > 0) served(s);
        }
        const bad = (s.bikes === 0 ? s.wait.length : 0) + s.ret.length; anyWait += bad;
        for (let i = s.wait.length - 1; i >= 0; i--) {
          const p = s.wait[i]; p.t += dt;
          if (p.t > cfg.waitPatience) { s.wait.splice(i, 1); hurt(cfg.leaveHit); S.stats.angry++; emit('angry', { st: s.i, look: p.look }); }
        }
        for (let i = s.ret.length - 1; i >= 0; i--) {
          const p = s.ret[i]; p.t += dt;
          if (p.t > cfg.retPatience) { // 還不了，氣到騎去別站
            s.ret.splice(i, 1); hurt(cfg.retHit); S.stats.angry++; emit('angry', { st: s.i, look: p.look });
            reroute(p.r, s.node, (o, d) => (o === s || o.bikes + o.ret.length >= o.cap ? 1e8 : 0) + d); S.riders.push(p.r);
          }
        }
      }
      hurt(anyWait * cfg.drainWait * dt);
      if (anyWait < 3) heal(cfg.calmHeal * dt);
      S.anyWait = anyWait;
    }
    function served(s) {
      S.stats.served++; heal(cfg.serveHeal); const v = 10 * Math.max(1, S.combo); S.score += v; emit('served', { st: s.i, v });
    }

    const isCrisis = s => (s.bikes === 0 && s.wait.length > 0) || s.ret.length > 0;
    S.isCrisis = isCrisis;
    function transfer(dt) {
      truck.xferT -= dt;
      let s = null;
      for (const o of stations) if (Math.hypot(o.x - truck.x, o.y - truck.y) < cfg.ring) { s = o; break; }
      if (!s) { S.visit = null; return; }
      if (!S.visit || S.visit.st !== s.i) S.visit = { st: s.i, dir: 0, moved: 0, crisis: false, paid: false, msg: 0, state: 'ok' };
      const V = S.visit;
      let dir = V.dir;
      const want = s.target - s.bikes;
      if (s.bikes === 0 && s.wait.length) dir = 1;
      else if (s.ret.length) dir = -1;
      else if (dir === 0) dir = want >= 2 ? 1 : want <= -2 ? -1 : 0;
      else if (want * dir <= 0) dir = Math.abs(want) >= 4 ? Math.sign(want) : 0;
      V.dir = dir;
      V.state = dir === 0 ? 'ok' : dir > 0 && truck.bikes === 0 ? 'noBike' : dir < 0 && truck.bikes >= truck.cap ? 'noRoom' : 'busy';
      if (V.state !== 'busy') return;
      if (isCrisis(s)) V.crisis = true;
      if (truck.xferT > 0) return;
      const sp = Math.hypot(truck.vx, truck.vy);
      truck.xferT = sp > 160 ? 0.14 : 0.085;
      if (dir > 0) { truck.bikes--; s.bikes++; } else { truck.bikes++; s.bikes--; }
      s.help = 8; V.moved++; S.stats.moved++; S.score += 5; s.pulse = 1;
      emit('xfer', { st: s.i, dir, n: V.moved });
      if (V.crisis && !V.paid && V.moved >= 3) {
        V.paid = true; S.combo = Math.min(9, S.combo + 1); S.comboT = cfg.comboTime; S.bestCombo = Math.max(S.bestCombo, S.combo);
        const v = 100 * S.combo; S.score += v; S.stats.rescues++; heal(cfg.rescueHeal); emit('rescue', { st: s.i, v, combo: S.combo });
      } else if (!V.crisis && !V.paid && V.moved >= 5 && s.preCd <= 0) {
        V.paid = true; s.preCd = 14; const v = 60 * Math.max(1, S.combo); S.score += v; S.stats.pre++; if (S.combo) S.comboT = cfg.comboTime; heal(0.8);
        emit('pre', { st: s.i, v });
      }
    }

    function tea(dt) {
      if (S.tea) {
        S.tea.t += dt;
        if (Math.hypot(S.tea.x - truck.x, S.tea.y - truck.y) < 52) { heal(6); S.stats.tea++; S.score += 50; truck.dashCd = 0; emit('tea', { x: S.tea.x, y: S.tea.y }); S.tea = null; S.teaT = jitter(16, 24); }
        else if (S.tea.t > 22) { S.tea = null; S.teaT = 8; }
      } else if ((S.teaT -= dt) <= 0) {
        for (let k = 0; k < 30; k++) {
          const e = Math.floor(rng() * N), o = ADJ[e][Math.floor(rng() * ADJ[e].length)][0], q = jitter(0.3, 0.7);
          const x = NODES[e].x + (NODES[o].x - NODES[e].x) * q, y = NODES[e].y + (NODES[o].y - NODES[e].y) * q, d = Math.hypot(x - truck.x, y - truck.y);
          if (d > 350 && d < 1100) { S.tea = { x, y, t: 0 }; break; }
        }
      }
    }

    S.step = function (dt, inp) {
      if (S.over) return;
      S.t += dt;
      while (script.length && script[0].t <= S.t) script.shift().fn();
      S.storm += ((S.stormOn ? 1 : 0) - S.storm) * Math.min(1, 1.6 * dt);
      if ((foreT -= dt) <= 0) { forecast(); foreT = 0.25; }
      moveTruck(dt, inp || {});
      moveCars(dt); moveScooters(dt); moveGarbage(dt); moveRiders(dt); transfer(dt); stepStations(dt); tea(dt);
      if (S.combo && (S.comboT -= dt) <= 0) { S.combo = 0; emit('comboEnd', {}); }
      if (S.patience <= 0) { S.over = true; S.won = false; emit('end', {}); }
      else if (S.t >= DUR) { S.over = true; S.won = true; S.bonus = Math.round(S.patience) * 20; S.score += S.bonus; emit('end', {}); }
    };
    S.phase = () => phaseAt(S.t);
    S.clock = () => clockAt(S.t);
    S.total = countBikes();
    forecast();
    return S;
  }
  function nodeAt(x, y) { return NODES.findIndex(n => n.x === x && n.y === y); }

  function rating(S) {
    if (!S.won) return S.t < 60 ? { id: 0, title: '早上就陣亡', line: '早餐店阿姨都還沒收攤，你就收工了。' }
      : S.t < 130 ? { id: 1, title: '1999 被打爆', line: '客服小姐說她認得你的車牌。' }
      : { id: 2, title: '倒在下班前', line: '就差一點，跟你搭捷運看到門關起來一樣。' };
    const s = S.score;
    if (s < 9000) return { id: 3, title: '有來上班', line: '人有到，車有動，薪水照領。' };
    if (s < 15000) return { id: 4, title: '里長伯按讚', line: '里長說要請你吃便當，加一顆滷蛋。' };
    if (s < 23000) return { id: 5, title: '騎樓老司機', line: '巷口阿伯看你倒車，默默點了點頭。' };
    if (s < 32000) return { id: 6, title: '補車俠本人', line: '全台北都有車騎，雖然沒人知道是你。' };
    return { id: 7, title: '雙北搬運之神', line: '廟口準備幫你立一尊，手上拿著腳踏車。' };
  }

  return { create, rating, makeRng, clamp, clockAt, phaseAt, PHASES, DUR, CFG, W, H, HALF, X, Y, ROADS, RIVERS, BRIDGES, AREAS, SOLIDS, STATION_DEFS, NODES, ADJ, DIST, pathNodes };
});
