/* 入口のミニゲーム（共通部分）。
   ゲームそのものは gate-kemari.js / gate-taru.js / gate-masu.js にあり、K.gateGames に登録される。
   このファイルは、画面の組み立て・押す/離すの受け付け・判定・閉じる動き・タイマーだけを持つ。
   ゲームに渡す ctx：{ status, later, loop, win, lose, img, reduced, rand }
   ゲームが返すもの：{ ask, main?, mount(play), start(), down?, up?, digit?, demo? } */
(() => {
  'use strict';
  const K = (window.Kippoushi = window.Kippoushi || {});
  const cfg = (K.config && K.config.gate) || {};
  const REG = K.gateGames || {};
  const GAMES = ['kemari', 'masu', 'taru'].filter(n => typeof REG[n] === 'function');
  const KEY = 'kippoushi-gate';
  const EXEMPT = ['#/legal', '#/alcohol', '#/privacy', '#/terms', '#/contact'];
  const TEXT = { clear: '判定：人間です。どうぞお入りください。', fail: '判定：ロボットかもしれません。もう一度どうぞ。' };
  const html = document.documentElement;
  const query = new URLSearchParams(location.search);
  const testState = query.get('gatestate'); // 画面確認用：fail / clear / mid
  const exempt = () => EXEMPT.some(h => location.hash.startsWith(h));
  const rand = n => Math.floor(Math.random() * n);
  const pickGame = () => GAMES[rand(GAMES.length)];
  const imgOf = key => (K.images && K.images[key]) || null;
  const img = key => { const i = imgOf(key); return (i && i.src) || ''; };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stored = () => { try { return sessionStorage.getItem(KEY) === 'cleared'; } catch { return false; } };
  const remember = () => { try { sessionStorage.setItem(KEY, 'cleared'); } catch { /* 保存できなくても進める */ } };

  const param = query.get('gate');
  let name = null;
  if (!GAMES.length) name = null;
  else if (GAMES.includes(param)) name = param;
  else if (param === 'random') name = pickGame();
  else if (param !== 'off' && cfg.enabled && !stored()) name = GAMES.includes(cfg.game) ? cfg.game : pickGame();

  let gate = null, els = null, cur = null, cleared = false, fails = 0, testDone = false;
  let run = 0, loopId = 0, timers = [];
  const later = (fn, ms) => { const r = run; timers.push(setTimeout(() => { if (r === run) fn(); }, ms)); };
  const stopAll = () => { run++; timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(loopId); };
  const loop = fn => {
    const r = run;
    let last = performance.now();
    const step = now => {
      if (r !== run) return;
      const dt = Math.min(64, now - last);
      last = now;
      if (fn(dt, now) === false) return;
      loopId = requestAnimationFrame(step);
    };
    loopId = requestAnimationFrame(step);
  };

  // ---- ロック ----
  function lock() {
    html.classList.add('gate-locked');
    for (const el of document.body.children) {
      if (el === gate || el.hasAttribute('inert')) continue;
      el.setAttribute('inert', '');
      el.dataset.gateInert = '1';
    }
  }
  function unlock() {
    html.classList.remove('gate-locked');
    document.querySelectorAll('[data-gate-inert]').forEach(el => {
      el.removeAttribute('inert');
      delete el.dataset.gateInert;
    });
  }

  // 舞台の奥に立てる絵（花見の絵の空と桜）
  function backdrop() {
    const b = imgOf('gameBackdrop');
    if (!b) return '';
    const set = b.srcset ? ` srcset="${b.srcset}" sizes="(min-aspect-ratio: 5/4) 60vw, 92vw"` : '';
    return `<img class="gate__backdrop" src="${b.src}"${set} width="${b.width}" height="${b.height}" alt="" draggable="false" decoding="async">`;
  }

  // ---- 画面 ----
  function build() {
    gate = document.createElement('div');
    gate.className = 'gate';
    gate.tabIndex = -1;
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'gate-title');
    gate.innerHTML = `
      <h1 class="gate__title" id="gate-title"><span>あなたが</span><span>ロボットでないことを</span><span>判定します。</span></h1>
      <p class="gate__ask" data-ask></p>
      <div class="gate__stagewrap"><div class="gate__stage" data-stage>
        <div class="gate__set" aria-hidden="true">${backdrop()}</div>
        <div class="gate__play" data-play></div>
      </div></div>
      <p class="gate__status" aria-live="polite" data-status></p>
      <div class="gate__actions">
        <button class="gate__btn is-primary" type="button" data-main hidden></button>
        <button class="gate__btn is-primary" type="button" data-enter hidden>入る</button>
        <button class="gate__btn is-primary" type="button" data-retry hidden>もう一度</button>
        <button class="gate__skip" type="button" data-skip hidden>ゲームをせずに入る</button>
      </div>
      <nav class="gate__foot" aria-label="法令に基づく表示"><a href="../index.html#/legal">販売者情報・特定商取引法に基づく表記</a><a href="../index.html#/alcohol">酒類販売管理者標識</a></nav>`;
    document.body.appendChild(gate);
    const q = s => gate.querySelector(s);
    els = { ask: q('[data-ask]'), stage: q('[data-stage]'), play: q('[data-play]'), status: q('[data-status]'), main: q('[data-main]'), retry: q('[data-retry]'), enter: q('[data-enter]'), skip: q('[data-skip]') };

    // 押す・離す（マウスも指も同じ）。舞台のボタン（おちょこ）の上では、ふつうのクリックに任せる。
    [els.stage, els.main].forEach(el => {
      el.addEventListener('pointerdown', e => {
        if (e.button > 0 || !cur || !cur.down) return;
        if (el === els.stage && e.target.closest('button')) return;
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch { /* 無くても動く */ }
        cur.down();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, () => cur && cur.up && cur.up()));
      el.addEventListener('contextmenu', e => e.preventDefault());
    });
    els.retry.addEventListener('click', startGame);
    els.skip.addEventListener('click', dismiss);
    els.enter.addEventListener('click', dismiss);

    // キーボード：Space / Enter が主な操作。リンクや他のボタンの上では本来の動きに任せる。
    const keyed = e => e.key === ' ' || e.key === 'Enter';
    const native = t => t.closest('a') || (t.closest('button') && !t.matches('[data-main]'));
    gate.addEventListener('keydown', e => {
      if (!cur) return;
      if (keyed(e) && !native(e.target)) {
        e.preventDefault(); // Spaceでページが動かないように
        if (!e.repeat && cur.down) cur.down();
      } else if (/^[1-3]$/.test(e.key) && cur.digit) cur.digit(+e.key);
    });
    gate.addEventListener('keyup', e => {
      if (cur && keyed(e) && !native(e.target)) { e.preventDefault(); if (cur.up) cur.up(); }
    });
  }

  const setStatus = text => { els.status.textContent = text; };

  function startGame() {
    stopAll();
    const r = run;
    const ctx = {
      status: setStatus, later, loop, img, rand, reduced,
      win(res) { if (r === run) win(res); },
      lose() { if (r === run) lose(); }
    };
    els.play.innerHTML = '';
    gate.querySelector('.gate__result')?.remove();
    loadMincho();
    gate.classList.remove('is-result');
    els.retry.hidden = true;
    els.retry.classList.add('is-primary');
    els.enter.hidden = true;
    els.skip.hidden = true;
    els.status.classList.remove('has-score');
    setStatus('');
    cur = REG[name](ctx);
    els.ask.textContent = cur.ask;
    els.main.hidden = !cur.main;
    els.main.textContent = cur.main || '';
    cur.mount(els.play);
    cur.start();
    if (cur.main) els.main.focus({ preventScroll: true });
    if (testState && !testDone) { // 画面確認用
      testDone = true;
      later(() => {
        if (testState === 'fail') ctx.lose();
        else if (testState === 'clear') ctx.win();
        else if (testState === 'score') ctx.win(name === 'kemari'
          ? { score: 94, title: '蹴鞠', value: '1.2', unit: '秒', line: '六度の入れ替えを、見抜く', note: '画面確認用です。' }
          : name === 'masu'
          ? { score: 92, title: 'なみなみ', value: 98, unit: '%', line: '升のふちまで、3.4秒', note: '画面確認用です。' }
          : { score: 88, title: '樽割り', value: '3.5', unit: '秒', line: '二十六打で、樽を割る', note: '画面確認用です。' });
        else if (cur && cur.demo) cur.demo();
      }, 400);
    }
  }

  // res = { score, note } を渡すゲーム（樽・升）は、判定の文ではなく点数を出し、「入る」で進む（2026-12-01 依頼）
  // 2026-12-13：舞台の上に結果の札を出す。地は瓶の表ラベルから題字を消した絵、題字のあった紙の余白に
  // 何%・何秒を大きく書く。2026-12-22 から画面いっぱいの結果画面（res = { score, title, value, unit, line, note }）
  // 結果画面（2026-12-22 A案「墨と金」）：画面いっぱいの墨の地に金の月、その前に5人のドット絵から1人が立つ。
  // 下に称号・大きな数字・ひとこと・スコア。押すか少し待てば入る
  const RANKS = [[95, '天下人'], [85, '名将'], [70, '侍大将'], [50, '足軽大将'], [0, '足軽']];
  const rankOf = s => RANKS.find(r => s >= r[0])[1];
  const MINCHO = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho+B1:wght@800&display=swap&text=' +
    encodeURIComponent('0123456789.秒%点樽割りなみなみ蹴鞠天下人名将侍大足軽吉法師入口の遊び―');
  function loadMincho() {
    if (document.querySelector('link[data-gate-mincho]')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = MINCHO; l.dataset.gateMincho = '';
    document.head.appendChild(l);
  }
  function scoreCard(res) {
    const list = imgOf('gameCharas') || [];
    const ch = list.length ? list[rand(list.length)] : null;
    const card = document.createElement('div');
    card.className = 'gate__result';
    card.setAttribute('role', 'status');
    card.tabIndex = 0;
    card.setAttribute('aria-label', `${res.title}　${rankOf(res.score)}　${res.value}${res.unit}。${res.line || ''}。スコア${res.score}点。押すと入ります`);
    card.innerHTML = `<div class="gate__card" aria-hidden="true">
        <p class="gate__res-brand">吉法師　入口の遊び</p>
        <p class="gate__res-game" data-t></p>
        <div class="gate__res-moon"></div>
        ${ch ? `<img class="gate__res-chara${ch.short ? ' is-short' : ''}" src="${ch.src}" width="${ch.width}" height="${ch.height}" alt="" draggable="false">` : ''}
        <p class="gate__res-rank">―　<span data-r></span>　―</p>
        <p class="gate__res-main"><b data-v></b><span data-u></span></p>
        <p class="gate__res-line" data-l></p>
        <p class="gate__res-pts"><span>スコア</span><b data-p></b></p>
        <p class="gate__res-tap">タップして入る</p>
      </div>`;
    const set = (k, v) => { card.querySelector(`[data-${k}]`).textContent = v == null ? '' : v; };
    set('t', res.title); set('r', rankOf(res.score)); set('v', res.value); set('u', res.unit); set('l', res.line); set('p', res.score);
    if (!reduced()) countUp(card.querySelector('[data-v]'), String(res.value));
    return card;
  }
  // 数字を 0 から数え上げる（小数の桁はそのまま）
  function countUp(el, to) {
    const end = parseFloat(to), dp = (to.split('.')[1] || '').length;
    if (!isFinite(end)) return;
    const t0 = performance.now(), D = 700;
    el.textContent = (0).toFixed(dp);
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (end * e).toFixed(dp);
      if (k < 1 && el.isConnected) requestAnimationFrame(step); else el.textContent = to;
    };
    setTimeout(() => requestAnimationFrame(step), 350);
  }

  function win(res) {
    els.main.hidden = true;
    if (res && res.score != null) {
      if (res.value != null) {
        // 結果は札だけで伝える。見出し・説明・ボタンも隠し、札をタップするか少し待てば入る（2026-12-13 依頼）
        const card = scoreCard(res);
        gate.appendChild(card);
        setStatus('');
        gate.classList.add('is-result');
        card.addEventListener('click', dismiss);
        card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dismiss(); } });
        card.focus({ preventScroll: true });
        if (!testState) later(dismiss, 4000);
        return;
      } else {
        const s = document.createElement('span'), n = document.createElement('span');
        s.className = 'gate__score';
        s.innerHTML = '<span>スコア</span><b></b><span>点</span>';
        s.querySelector('b').textContent = res.score;
        n.className = 'gate__note';
        n.textContent = res.note || '';
        els.status.replaceChildren(s, n);
        els.status.classList.add('has-score');
      }
      els.enter.hidden = false;
      els.retry.hidden = false;
      els.retry.classList.remove('is-primary');
      els.enter.focus({ preventScroll: true });
      return;
    }
    setStatus(TEXT.clear);
    if (testState === 'clear') return;
    later(dismiss, 900);
  }

  function lose() {
    fails++;
    els.main.hidden = true;
    setStatus(TEXT.fail);
    els.retry.hidden = false;
    if (cfg.skipAfterFails > 0 && fails >= cfg.skipAfterFails) els.skip.hidden = false;
    els.retry.focus({ preventScroll: true });
  }

  // 幕のように上へ上がって消える
  function dismiss() {
    stopAll();
    cur = null;
    cleared = true;
    remember();
    unlock();
    const g = gate;
    gate = null;
    g.classList.add('is-leaving');
    const main = document.getElementById('main');
    if (main) main.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent('kippoushi:gate-cleared'));
    setTimeout(() => g.remove(), 800);
  }

  // 法律まわりのページは、ゲームなしで見られる
  function hide() {
    stopAll();
    cur = null;
    gate.classList.add('is-off');
    unlock();
  }
  function show() {
    gate.classList.remove('is-off');
    lock();
    startGame();
    gate.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', () => {
    if (!gate || cleared) return;
    if (exempt()) hide(); else if (gate.classList.contains('is-off')) show();
  });

  // ---- 起動 ----
  function open(n) {
    if (!GAMES.length) return;
    name = GAMES.includes(n) ? n : pickGame();
    cleared = false;
    const go = () => {
      if (!gate) build();
      gate.classList.remove('is-off', 'is-leaving');
      show();
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go, { once: true });
  }

  K.gate = Object.freeze({ open, games: GAMES });

  if (name) {
    if (!exempt()) html.classList.add('gate-locked'); // 最初から隠して、サイトがちらつかないように
    const boot = () => { build(); if (exempt()) hide(); else show(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
    else boot();
  }
})();
