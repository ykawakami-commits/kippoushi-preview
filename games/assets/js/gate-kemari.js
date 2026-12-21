/* 入口のミニゲーム：伏せたおちょこ3つの、どれかに蹴鞠の球を隠す。入れ替えたあと、どれに入っているか当てる。
   おちょこは実物の写真（game-ochoko-brush）を逆さにして伏せたように見せる。
   球は蹴鞠の鞠を SVG で描く（白い鹿革と、腰に寄った細かいひだ）。写真が届いたら .gk-cup__ball の中身を差し替えてもよい。 */
(() => {
  'use strict';
  const kan = n => { const d = '〇一二三四五六七八九'; return n < 10 ? d[n] : (n >= 20 ? d[Math.floor(n / 10)] : '') + '十' + (n % 10 ? d[n % 10] : ''); }; // 漢数字（99まで）
  const K = (window.Kippoushi = window.Kippoushi || {});
  K.gateGames = K.gateGames || {};

  const X = [20, 50, 80];            // おちょこの横位置（舞台の幅に対する%）
  // 蹴鞠の鞠（2026-12-13 実物の写真に合わせて描き直し）：白い鹿革を2枚、口を合わせて腰で綴じたもの。
  // 帯は茶色ではなく同じ白い革。腰の上に細かい縦のひだがぎっしり寄り、下には細い綴じ目の溝が1本。
  // 少しつぶれた丸に、革のきめ・浅いしわ・左上からの光と右下の青みがかった影。
  const BALL = (() => {
    const r = n => Math.round(n * 10) / 10;
    const seam = t => 55 + 16 * t * (1 - t);           // 腰の綴じ目（少し見下ろした曲がり）
    let hi = '', lo = '', under = '';
    for (let i = 1; i < 44; i++) {
      const t = i / 44, x = 4 + 92 * t, k = Math.sin(Math.PI * t), y = seam(t), lean = (x - 50) * 0.03;
      const len = (3.5 + 6 * k) * (0.8 + 0.4 * ((i * 7) % 5) / 4);
      lo += `M${r(x)} ${r(y - 1.2)}l${r(lean)} ${r(-len)}`;              // ひだの谷（影）
      hi += `M${r(x + 0.9)} ${r(y - 1.4)}l${r(lean)} ${r(-len * 0.85)}`; // ひだの山（光）
      if (i % 3 === 0) under += `M${r(x)} ${r(y + 2.2)}l${r(lean * 0.5)} ${r(1.2 + 1.8 * k)}`;
    }
    const body = 'M4 50C4 21 25 7 50 7S96 21 96 50C96 79 76 94 50 94S4 79 4 50Z';
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><defs>' +
      '<radialGradient id="gk-skin" gradientUnits="userSpaceOnUse" cx="38" cy="30" r="74"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f1f1ee"/><stop offset=".82" stop-color="#d3d5d4"/><stop offset="1" stop-color="#a9aeb0"/></radialGradient>' +
      '<filter id="gk-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .46  0 0 0 0 .47  0 0 0 .32 -.12"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="gk-soft"><feGaussianBlur stdDeviation="2.4"/></filter>' +
      '<filter id="gk-blur1"><feGaussianBlur stdDeviation=".5"/></filter>' +
      `<clipPath id="gk-body"><path d="${body}"/></clipPath></defs>` +
      '<g clip-path="url(#gk-body)">' +
      '<rect width="100" height="100" fill="url(#gk-skin)"/>' +
      '<rect width="100" height="100" fill="#fff" filter="url(#gk-grain)"/>' +
      // 浅いしわ（革のもみ跡）
      '<path d="M30 22q5 3 9 1M56 16q4 4 9 3M70 30q3 3 2 7M24 38q4-2 7 1M62 78q5 2 9-1M36 82q4 3 8 1M78 66q2 3 0 6" fill="none" stroke="#9aa0a3" stroke-opacity=".35" stroke-width=".7" stroke-linecap="round" filter="url(#gk-blur1)"/>' +
      // 右下の影と左上の光
      '<ellipse cx="62" cy="86" rx="44" ry="16" fill="#8d969b" opacity=".28" filter="url(#gk-soft)"/>' +
      '<ellipse cx="36" cy="26" rx="17" ry="10" fill="#fff" opacity=".85" filter="url(#gk-soft)"/>' +
      // 腰の上のひだ
      `<path d="${lo}" fill="none" stroke="#7f878b" stroke-opacity=".5" stroke-width="1" stroke-linecap="round" filter="url(#gk-blur1)"/>` +
      `<path d="${hi}" fill="none" stroke="#ffffff" stroke-opacity=".9" stroke-width=".9" stroke-linecap="round"/>` +
      // 綴じ目の溝（暗い線と、その下の光る縁）と、下側の小さなひだ
      '<path d="M2 55Q50 63 98 55" fill="none" stroke="#6f777b" stroke-opacity=".7" stroke-width="1.3" filter="url(#gk-blur1)"/>' +
      '<path d="M2 56.6Q50 64.6 98 56.6" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width=".9"/>' +
      `<path d="${under}" fill="none" stroke="#8a9296" stroke-opacity=".35" stroke-width=".7" stroke-linecap="round"/>` +
      `</g><path d="${body}" fill="none" stroke="#7e878c" stroke-opacity=".4" stroke-width=".7"/></svg>`;
  })();

  K.gateGames.kemari = ctx => {
    let play, cups = [], ballSlot = 0, picking = false, moves = 0, t0 = 0;
    const at = slot => cups.find(c => c.pos === slot);

    // 2つを入れ替える。一方は奥を、もう一方は手前を通る。
    function swap(sa, sb, dur) {
      const a = at(sa), b = at(sb);
      const w = play.clientWidth;
      const dx = (X[sa] - X[sb]) / 100 * w;
      const lift = ctx.reduced() ? 0 : w * 0.035;
      a.pos = sb; b.pos = sa;
      a.style.left = X[sb] + '%';
      b.style.left = X[sa] + '%';
      a.style.zIndex = 1; b.style.zIndex = 3;
      const opt = { duration: dur, easing: 'cubic-bezier(.45,0,.55,1)' };
      a.animate([
        { transform: `translate(${dx}px,0) scale(1)` },
        { transform: `translate(${dx / 2}px,${-lift}px) scale(.95)` },
        { transform: 'translate(0,0) scale(1)' }
      ], opt);
      b.animate([
        { transform: `translate(${-dx}px,0) scale(1)` },
        { transform: `translate(${-dx / 2}px,${lift}px) scale(1.05)` },
        { transform: 'translate(0,0) scale(1)' }
      ], opt);
    }

    // 目で追える速さと回数（2026-12-01：8〜10回・280→190ms → 2026-12-13 さらにやさしく：5〜6回・460→360ms）。
    function shuffle(i, n, prev) {
      if (i >= n) return ctx.later(ready, 260);
      let a, b, key;
      do {
        if (Math.random() < 0.55) { a = ballSlot; b = (a + 1 + ctx.rand(2)) % 3; }
        else { a = ctx.rand(3); b = (a + 1 + ctx.rand(2)) % 3; }
        key = [a, b].sort().join();
      } while (key === prev && Math.random() < 0.7);
      const dur = Math.round(460 - (100 * i) / Math.max(1, n - 1)); // 460ms → 360ms
      if (a === ballSlot) ballSlot = b; else if (b === ballSlot) ballSlot = a;
      swap(a, b, dur);
      ctx.later(() => shuffle(i + 1, n, key), dur + 20);
    }

    function ready() {
      cups.sort((p, q) => p.pos - q.pos);
      cups.forEach((c, i) => {
        c.parentNode.appendChild(c); // 見た目の順とTabの順をそろえる
        c.style.zIndex = '';
        c.disabled = false;
        c.setAttribute('aria-label', `${i + 1}番目のおちょこ`);
      });
      play.classList.remove('is-moving');
      ctx.status('どれでしょう。');
      picking = true;
      t0 = performance.now();
    }

    function pick(slot) {
      if (!picking) return;
      picking = false;
      cups.forEach(c => { c.disabled = true; });
      at(slot).classList.add('is-up');
      ctx.later(() => cups.forEach(c => c.classList.add('is-up')), 600);
      // 当たりは樽・升と同じ札で：選ぶまでの秒数と入れ替えの回数（2026-12-14 依頼）
      const sec = Math.max(0.1, (performance.now() - t0) / 1000);
      const score = Math.max(60, Math.min(100, Math.round(100 - sec * 6)));
      ctx.later(() => (slot === ballSlot ? ctx.win({
        score, title: '蹴鞠', value: sec.toFixed(1), unit: '秒', line: `${kan(moves)}度の入れ替えを、見抜く`,
        note: `${moves}回の入れ替えを、${sec.toFixed(1)}秒で見抜きました。`
      }) : ctx.lose()), 1400);
    }

    return {
      ask: '球の入ったおちょこを当ててください。',
      mount(el) {
        play = el;
        play.classList.add('gk');
        ballSlot = ctx.rand(3);
        cups = [0, 1, 2].map(i => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'gk-cup';
          b.disabled = true;
          b.style.left = X[i] + '%';
          b.setAttribute('aria-label', `${i + 1}番目のおちょこ`);
          b.innerHTML = (i === ballSlot ? `<span class="gk-cup__ball">${BALL}</span>` : '') +
            `<span class="gk-cup__lift"><img class="gk-cup__img" src="${ctx.img('gameOchokoBrush')}" alt="" draggable="false"></span>`;
          b.pos = i;
          b.addEventListener('click', () => pick(b.pos));
          play.appendChild(b);
          return b;
        });
        at(ballSlot).classList.add('is-up');
      },
      start() {
        ctx.status('見ていてください。');
        ctx.later(() => at(ballSlot).classList.remove('is-up'), 1700); // 最初に球を長めに見せる
        ctx.later(() => { ctx.status('入れ替えます。'); play.classList.add('is-moving'); }, 2300);
        ctx.later(() => { moves = 5 + ctx.rand(2); shuffle(0, moves, ''); }, 2700);
      },
      digit(n) { pick(n - 1); },
      demo() {} // 画面確認用：入れ替えの途中で止めない
    };
  };
})();
