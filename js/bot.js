/* 自動駕駛：標題畫面的示範、開場的導航箭頭、還有平衡測試都用它。
 * 只透過跟玩家一樣的搖桿輸入開車，沒有外掛。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.Bot = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  'use strict';
  const { NODES, ADJ, DIST, pathNodes } = Sim;

  // 卡車目前靠近哪一段路，回傳兩端節點與距離
  function snap(x, y) {
    let best = null, bd = 1e9;
    for (let i = 0; i < NODES.length; i++) for (const [j] of ADJ[i]) {
      if (j < i) continue;
      const a = NODES[i], b = NODES[j];
      const qx = Sim.clamp(x, Math.min(a.x, b.x), Math.max(a.x, b.x)), qy = Sim.clamp(y, Math.min(a.y, b.y), Math.max(a.y, b.y));
      const d = Math.hypot(x - qx, y - qy);
      if (d < bd) { bd = d; best = { i, j, qx, qy }; }
    }
    return best;
  }
  const ends = (p, x, y) => [[p.i, Math.hypot(NODES[p.i].x - x, NODES[p.i].y - y)], [p.j, Math.hypot(NODES[p.j].x - x, NODES[p.j].y - y)]];

  // 哪一站最值得去
  function choose(S, look) {
    const T = S.truck, e = ends(snap(T.x, T.y), T.x, T.y);
    let best = null, bv = -1;
    for (const s of S.stations) {
      const want = s.target - s.bikes, room = T.cap - T.bikes;
      const crisis = S.isCrisis(s);
      let amt = want > 0 || (s.bikes === 0 && s.wait.length) ? Math.min(Math.max(want, 3), T.bikes) : Math.min(Math.max(-want, s.ret.length ? 3 : 0), room);
      if (amt < 2) continue;
      const d = Math.min(e[0][1] + DIST[e[0][0]][s.node], e[1][1] + DIST[e[1][0]][s.node]);
      const v = (amt + (crisis ? look : 0)) / (d / 330 + 1.6);
      if (v > bv) { bv = v; best = s; }
    }
    return best;
  }

  // mode: 'smart' 會挑站；'random' 隨便挑站；'mash' 亂按
  function create(mode, seed) {
    const rng = Sim.makeRng((seed || 1) * 7919 + 13);
    let goal = null, still = 0, dwell = 0, unstick = 0, ux = 0, uy = 0, mashT = 0, think = 0;
    return function (S, dt) {
      const T = S.truck;
      if (mode === 'none') return { x: 0, y: 0 };
      if (mode === 'mash') {
        if ((mashT -= dt) <= 0) { mashT = 0.3 + rng(); const a = Math.floor(rng() * 5) * Math.PI / 2; ux = Math.cos(a); uy = Math.sin(a); if (rng() < 0.15) ux = uy = 0; }
        return { x: ux, y: uy, dash: rng() < 0.01 };
      }
      const sp = Math.hypot(T.vx, T.vy);
      if (unstick > 0) { unstick -= dt; return { x: ux, y: uy }; }
      const inRing = goal && Math.hypot(goal.x - T.x, goal.y - T.y) < 70;
      if (inRing) {
        dwell += dt;
        if (dwell > 0.25 && (!S.visit || S.visit.state !== 'busy')) goal = null;
        else if (dwell > 4) goal = null;
        else return { x: 0, y: 0 };
      }
      if ((think -= dt) <= 0 && mode === 'smart') { think = 1; const g = choose(S, 6); if (g && g !== goal) { goal = g; dwell = 0; } }
      if (!goal) { goal = mode === 'smart' ? choose(S, 6) : S.stations[Math.floor(rng() * S.stations.length)]; dwell = 0; if (!goal) return { x: 0, y: 0 }; }
      const p = snap(T.x, T.y), e = ends(p, T.x, T.y);
      const from = e[0][1] + DIST[e[0][0]][goal.node] < e[1][1] + DIST[e[1][0]][goal.node] ? e[0][0] : e[1][0];
      const path = pathNodes(from, goal.node); let k = 0;
      while (k < path.length - 1 && Math.hypot(NODES[path[k]].x - T.x, NODES[path[k]].y - T.y) < 62) k++;
      const n = NODES[path[k]]; let dx = n.x - T.x, dy = n.y - T.y; const d = Math.hypot(dx, dy) || 1;
      // 離路中間太遠先靠回來
      if (Math.abs(dx) > Math.abs(dy)) dy *= 2.2; else dx *= 2.2;
      const m = Math.hypot(dx, dy) || 1;
      still = sp < 25 ? still + dt : 0;
      if (still > 0.9) { still = 0; unstick = 0.45; const a = rng() * 6.28; ux = Math.cos(a); uy = Math.sin(a); }
      const slow = d < 150 && sp > 330 ? 0.15 : 1;
      return { x: dx / m * slow, y: dy / m * slow, dash: d > 420 && Math.abs(Math.cos(T.a) * dx / m + Math.sin(T.a) * dy / m) > 0.97 && mode === 'smart' };
    };
  }
  return { create, choose };
});
