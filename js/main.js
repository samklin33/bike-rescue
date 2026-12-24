/* 接線：輸入、迴圈、HUD、選單。 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), R = window.Render, clamp = Sim.clamp;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)'), touch = window.matchMedia('(pointer: coarse)').matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 沙箱裡存不了就算了 */ } } };
  let best = +store.get('bcx-best') || 0, state = 'title', S, demo, speed = 1, last = 0, visits = 0, seen = +store.get('bcx-seen') || 0;
  const keys = {}, joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }; let dashReq = false;
  const ui = { hud: false, joy: null, guide: null, top: 90, mini: 150 };

  // 字型：有網路就載粉圓體，沒有就用系統字
  { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Huninn&display=swap'; document.head.appendChild(l); }
  $('ctrl').textContent = touch ? '按住畫面任何地方拖曳開車，右下按「叭」衝刺' : '方向鍵或 WASD 開車，空白鍵按喇叭衝刺';

  /* ── 輸入 ── */
  const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', e => {
    if (MAP[e.code]) { keys[MAP[e.code]] = 1; if (state === 'play') e.preventDefault(); }
    else if (e.code === 'Space') { if (state === 'play') { e.preventDefault(); if (!e.repeat) dashReq = true; } }
    else if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'paused') resume(); }
    else if (e.code === 'KeyM') toggleSound();
    else if (e.code === 'KeyR' && state === 'end') start();
  });
  addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = 0; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  const cv = $('game');
  cv.addEventListener('pointerdown', e => { if (state !== 'play' || joy.id !== null) return; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 合成事件 */ } });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy);
    if (d > 62) { joy.ox += dx * (1 - 62 / d); joy.oy += dy * (1 - 62 / d); dx *= 62 / d; dy *= 62 / d; } // 手指拖太遠，搖桿跟著走
    const m = Math.hypot(dx, dy), k = m < 9 ? 0 : Math.min(1, m / 40) / m; joy.x = dx * k; joy.y = dy * k;
  });
  const joyEnd = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; } };
  cv.addEventListener('pointerup', joyEnd); cv.addEventListener('pointercancel', joyEnd); cv.addEventListener('lostpointercapture', joyEnd);
  addEventListener('contextmenu', e => e.preventDefault());
  $('dash').addEventListener('pointerdown', e => { e.preventDefault(); dashReq = true; $('dash').classList.add('down'); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('dash').addEventListener(t, () => $('dash').classList.remove('down'));

  function input() {
    let x = (keys.r || 0) - (keys.l || 0), y = (keys.d || 0) - (keys.u || 0);
    if (joy.id !== null) { x = joy.x; y = joy.y; }
    const o = { x, y, dash: dashReq }; dashReq = false; return o;
  }

  /* ── 流程 ── */
  const screens = ['title', 'paused', 'end'];
  function show(id) {
    for (const s of screens) $(s).hidden = s !== id; const play = !id; $('hud').hidden = !(play || id === 'paused'); $('dash').hidden = !play; ui.hud = play || id === 'paused';
    if (id) { const b = $(id).firstElementChild; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } layout();
  }
  function start() {
    S = Sim.create((Math.random() * 1e9) | 0); R.reset(S); state = 'play'; visits = 0; led.q.length = 0; led.t = 0; led.cur = null; joy.id = null; joy.x = joy.y = 0; dashReq = false; for (const k in keys) keys[k] = 0; document.activeElement && document.activeElement.blur();
    show(null); hud(true);
  }
  function pause() { if (state !== 'play') return; state = 'paused'; joy.id = null; joy.x = joy.y = 0; show('paused'); $('resume').focus({ preventScroll: true }); }
  function resume() { if (state === 'paused') { state = 'play'; show(null); document.activeElement && document.activeElement.blur(); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  $('start').onclick = $('again').onclick = $('quit').onclick = start; $('resume').onclick = resume; $('pause').onclick = pause;
  function toggleSound() { const on = Sound.toggle(); $('snd').setAttribute('aria-pressed', on); $('snd').setAttribute('aria-label', on ? '關閉聲音' : '開啟聲音'); }
  $('snd').onclick = () => { toggleSound(); $('snd').blur(); };

  function finish() {
    state = 'end'; const r = Sim.rating(S), st = S.stats, isBest = S.score > best; Sound.end(S.won);
    if (isBest) { best = S.score; store.set('bcx-best', best); } store.set('bcx-seen', seen = 1);
    $('r-kind').textContent = S.won ? '今日考績單' : '提早收工單'; $('r-title').textContent = r.title; $('r-line').textContent = r.line;
    const rows = [['搬了幾台', st.moved], ['救援 / 超前部署', `${st.rescues} / ${st.pre}`], ['最高連擊', '×' + S.bestCombo], ['氣走市民', st.angry], ['碰碰撞撞', st.bumps + st.scooters]];
    if (st.tea) rows.push(['請客珍奶', st.tea + ' 杯']); rows.push(S.won ? ['剩餘耐心獎金', '+' + S.bonus] : ['撐到', fmt(S.clock())]);
    const dl = $('r-list'); dl.textContent = ''; for (const [a, b] of rows) { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; dl.append(x, y); }
    $('r-score').textContent = S.score.toLocaleString(); $('r-best').textContent = isBest ? '新紀錄！貼在冰箱上' : '最高 ' + best.toLocaleString(); $('r-best').classList.toggle('yes', isBest);
    $('stamp').textContent = ['慘', '慘', '可惜', '及格', '甲等', '優等', '特優', '封神'][r.id]; show('end');
  }

  /* ── LED 跑馬燈 ── */
  const led = { q: [], t: 0, cur: null, w: 0, box: 0 };
  function ledStep(dt) {
    if (led.t > 0) { led.t -= dt; if (led.over > 0) { const k = clamp(1 - (led.t - 1) / (led.d - 1.8), 0, 1); $('ledtxt').style.transform = `translateX(${-led.over * k}px)`; } if (led.t <= 0 || (led.q.length && led.t < led.d - 3.2)) { led.t = 0; $('led').classList.add('off'); } }
    if (led.t <= 0 && led.q.length) { const n = led.q.shift(), el = $('led'); $('ledtxt').textContent = n.text; $('ledtxt').style.transform = ''; el.className = 'led ' + n.tone; led.over = Math.max(0, $('ledtxt').offsetWidth + 26 - el.clientWidth); led.d = led.t = led.over ? 5.4 : 4.4; }
  }

  /* ── HUD ── */
  const fmt = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 6) * 10).padStart(2, '0');
  let shownScore = 0, faceKey = ''; const cache = {};
  const put = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
  function hud(force) {
    if (force) shownScore = 0; shownScore += (S.score - shownScore) * 0.2; if (S.score - shownScore < 1) shownScore = S.score;
    put('time', fmt(S.clock())); put('phase', S.phase().name); put('score', Math.round(shownScore).toLocaleString()); put('best', '最高 ' + best.toLocaleString());
    const p = S.patience; $('pfill').style.transform = `scaleX(${p / 100})`; $('pfill').style.background = p > 55 ? '#35b566' : p > 28 ? '#ffb01f' : '#ff4a38'; $('pbar').setAttribute('aria-valuenow', Math.round(p)); $('day').style.transform = `scaleX(${S.t / Sim.DUR})`;
    $('dash').style.setProperty('--cd', (S.truck.dashCd / S.cfg.dashCd).toFixed(2));
    const m = p > 70 ? 0 : p > 45 ? 1 : p > 22 ? 2 : 3, k = m + (m === 3 && !mq.matches ? '' + (Math.floor(S.t * 8) % 2) : ''); if (k !== faceKey) { faceKey = k; face(m, k.length > 1 && k[1] === '1'); }
  }
  function face(m, alt) {
    const g = $('face').getContext('2d'), I = '#2a211c'; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 96, 96); g.translate(48 + (alt ? 3 : 0), 48); g.lineWidth = 6; g.strokeStyle = I; g.lineCap = 'round';
    g.fillStyle = ['#ffd84d', '#ffc06b', '#ff9358', '#ff5a45'][m]; g.beginPath(); g.arc(0, 0, 41, 0, 7); g.fill(); g.stroke(); g.fillStyle = I; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 15, -6, 5, m ? 6 : 8, 0, 0, 7); g.fill(); if (m > 1) { g.beginPath(); g.moveTo(s * 25, -24); g.lineTo(s * 8, -16); g.stroke(); } }
    g.beginPath(); if (m === 0) { g.arc(0, 8, 16, 0.15, Math.PI - 0.15); g.stroke(); } else if (m === 1) { g.moveTo(-12, 18); g.lineTo(12, 18); g.stroke(); } else if (m === 2) { g.arc(0, 28, 13, Math.PI + 0.3, -0.3); g.stroke(); } else { g.ellipse(0, 20, 13, 10, 0, 0, 7); g.fill(); }
  }

  /* ── 新手提示 ── */
  function tips() {
    let msg = ''; ui.guide = null;
    if (S.t < 45 && visits < 3) { ui.guide = Bot.choose(S, 6); const V = S.visit;
      if (V && V.state === 'busy') msg = '停著別走，自動搬車中'; else if (S.t < 5 && S.stats.dist < 260) msg = touch ? '按住畫面拖曳開車' : '方向鍵或 WASD 開車'; else if (ui.guide && !seen) msg = `跟著黃箭頭去「${ui.guide.name}」` + (ui.guide.target > ui.guide.bikes ? '放車' : '搬車'); }
    const el = $('tip'); if (el.dataset.m !== msg) { el.dataset.m = msg; el.textContent = msg; el.hidden = !msg; }
  }

  /* ── 迴圈 ── */
  function layout() {
    R.resize(); const n = $('hud').getBoundingClientRect(), low = innerHeight <= 480, sm = innerWidth <= 760 && !low; ui.mini = low ? 118 : sm ? 104 : 178;
    ui.top = $('hud').hidden ? 90 : sm ? n.bottom + 10 : n.top + (low ? 74 : 84);
    const h = $('hero'), d = Math.min(2, devicePixelRatio || 1); if (h.clientWidth) { h.width = h.clientWidth * d; h.height = h.clientHeight * d; }
  }
  addEventListener('resize', layout);
  let paid = null;
  function advance(sim, dt, ctl) {
    let left = dt; while (left > 1e-6) { const h = Math.min(left, 1 / 60); sim.step(h, ctl(h)); left -= h;
      for (const e of sim.events) { R.onEvent(e, sim); if (state === 'play') { Sound.event(e); if (e.type === 'news') led.q.push(e); if (e.type === 'xfer' && e.n === 1) paid = sim.visit; } } sim.events.length = 0; }
    if (paid && sim.visit !== paid) { if (paid.moved >= 3) visits++; paid = null; }
  }
  function frame(now) {
    requestAnimationFrame(frame); const real = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (state === 'play') {
      const inp = input(); let first = true; ui.joy = joy.id !== null ? joy : null;
      advance(S, real * speed, h => { if (api.auto) return api.auto(S, h); const o = first ? inp : { x: inp.x, y: inp.y }; first = false; return o; });
      tips(); hud(); ledStep(real); R.draw(S, real, ui); Sound.frame(S, true); if (S.over) { ui.joy = null; $('tip').hidden = true; $('tip').dataset.m = ''; finish(); }
    } else if (state === 'title') {
      if (!demo || demo.S.over) { demo = { S: Sim.create(8), bot: Bot.create('smart', 8) }; R.reset(demo.S); }
      if (!mq.matches) advance(demo.S, real, h => demo.bot(demo.S, h)); R.draw(demo.S, real, ui); const h = $('hero'); R.hero(h.getContext('2d'), h.width, h.height, now / 1000);
    } else { R.draw(S, state === 'end' ? real * 0.6 : 0, ui); Sound.frame(S, false); }
  }
  mq.addEventListener && mq.addEventListener('change', () => R.setCalm(mq.matches));

  // 測試用後門：__bcx.speed = 8 加速；__bcx.auto = Bot.create('smart', 1) 自動開
  const api = window.__bcx = { auto: null, get speed() { return speed; }, set speed(v) { speed = v; }, get sim() { return S; }, get state() { return state; }, start };
  R.init(cv, mq.matches); show('title'); requestAnimationFrame(frame);
})();
