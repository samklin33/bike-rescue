/* node test/sim.test.js [種子數]
 * 不開瀏覽器，直接跑整座城市：檢查單車守恆與難度。 */
const Sim = require('../js/sim.js'), Bot = require('../js/bot.js');
const assert = require('assert');
const SEEDS = +process.argv[2] || 100, DT = 1 / 60;

function run(mode, seed) {
  const S = Sim.create(seed), bot = Bot.create(mode, seed); let low = 100, stuck = 0;
  while (!S.over) {
    S.step(DT, bot(S, DT)); S.events.length = 0; low = Math.min(low, S.patience);
    assert.strictEqual(S.countBikes(), S.total, `單車數量變了 mode=${mode} seed=${seed} t=${S.t}`);
    for (const s of S.stations) assert(s.bikes >= 0 && s.bikes <= s.cap && Number.isInteger(s.bikes), s.name);
    assert(S.truck.bikes >= 0 && S.truck.bikes <= S.truck.cap);
    assert(Number.isFinite(S.truck.x + S.truck.y + S.score + S.patience));
    for (const b of Sim.SOLIDS) if (S.truck.x > b.x0 + 2 && S.truck.x < b.x1 - 2 && S.truck.y > b.y0 + 2 && S.truck.y < b.y1 - 2) stuck++;
  }
  assert(stuck < 30, `卡車陷進建築物 seed=${seed} (${stuck} 格)`);
  return { S, low };
}

// 每一站都走得到
for (const a of Sim.STATION_DEFS) for (const b of Sim.STATION_DEFS) assert(Sim.DIST[a.node][b.node] < 1e8, `${a.name}→${b.name} 不通`);
// 尖峰方向：早上住宅淨流出、公司淨流入；傍晚相反；夜市晚上淨流入
{
  const S = Sim.create(1);
  const net = (kind, t) => { const f = S.flows(t); return S.stations.filter(s => s.kind === kind).reduce((n, s) => n + f.inn[s.i] / f.si * f.so - f.out[s.i], 0); };
  assert(net('home', 25) < 0 && net('office', 25) > 0, '早上方向錯了');
  assert(net('home', 140) > 0 && net('office', 140) < 0, '傍晚方向錯了');
  assert(net('night', 190) > 0, '夜市晚上應該塞滿');
}
// 同一顆種子要跑出同一天
{ const a = run('smart', 5).S, b = run('smart', 5).S; assert.strictEqual(a.score, b.score); assert.strictEqual(a.patience, b.patience); }

const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const res = {};
for (const mode of ['none', 'mash', 'random', 'smart']) {
  const r = []; for (let i = 1; i <= SEEDS; i++) r.push(run(mode, i));
  const win = r.filter(o => o.S.won).length, sc = r.map(o => o.S.score);
  res[mode] = { win: win / SEEDS };
  console.log(mode.padEnd(7), `撐完 ${win}/${SEEDS}`, `| 收工/陣亡時間中位 ${med(r.map(o => o.S.t)).toFixed(0)}s`, `| 分數 中位 ${med(sc)} (${Math.min(...sc)}–${Math.max(...sc)})`,
    `| 最後耐心 ${avg(r.map(o => o.S.patience)).toFixed(0)} 最低 ${avg(r.map(o => o.low)).toFixed(0)}`,
    `| 救援 ${avg(r.map(o => o.S.stats.rescues)).toFixed(1)} 超前 ${avg(r.map(o => o.S.stats.pre)).toFixed(1)} 搬 ${avg(r.map(o => o.S.stats.moved)).toFixed(0)} 氣走 ${avg(r.map(o => o.S.stats.angry)).toFixed(0)} 連擊 ${avg(r.map(o => o.S.bestCombo)).toFixed(1)} 撞 ${avg(r.map(o => o.S.stats.bumps)).toFixed(0)}`);
}
if (!process.env.TUNE) {
  assert(res.none.win === 0, '什麼都不做不該贏');
  assert(res.smart.win >= 0.7, '會挑站的 bot 應該通常撐得完');
  assert(res.random.win < res.smart.win - 0.3, '亂開不該跟認真開差不多');
}
console.log(`OK：${SEEDS} 顆種子 × 4 種玩法，每一格都檢查過單車總數（${Sim.create(1).total} 台上下）`);
