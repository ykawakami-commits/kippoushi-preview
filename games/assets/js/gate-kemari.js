/* 入口のミニゲーム：伏せたおちょこ3つの、どれかに蹴鞠の球を隠す。入れ替えたあと、どれに入っているか当てる。
   おちょこは実物の写真（game-ochoko-brush）を逆さにして伏せたように見せる。
   球は蹴鞠の鞠を SVG で描く（白い鹿革と腰の綴じ帯）。写真が届いたら .gk-cup__ball の中身を差し替えてもよい。 */
(() => {
  'use strict';
  const K = (window.Kippoushi = window.Kippoushi || {});
  K.gateGames = K.gateGames || {};

  const X = [20, 50, 80];            // おちょこの横位置（舞台の幅に対する%）
  // 蹴鞠の鞠：白い鹿革を2枚、口を合わせて腰に革ひもを通して綴じたもの。少しつぶれた丸に、
  // 腰の綴じ目の帯・その上下に寄ったひだ・革のきめ・左上からの光を描く。
  const BALL = (() => {
    const r = n => Math.round(n * 10) / 10;
    const topY = t => 49 + 24 * t * (1 - t), botY = t => 57 + 24 * t * (1 - t); // 帯の上下の線（少し見下ろした曲がり）
    let pleats = '', stitches = '';
    for (let i = 1; i < 24; i++) {
      const t = i / 24, x = 3 + 94 * t, k = Math.sin(Math.PI * t), lean = (x - 50) * 0.05;
      pleats += `M${r(x)} ${r(topY(t) - 0.4)}l${r(lean)} ${r(-(2 + 5 * k))}M${r(x + 1.6)} ${r(botY(t) + 0.4)}l${r(lean * 0.6)} ${r(1.5 + 3.5 * k)}`;
    }
    for (let i = 1; i < 16; i++) {
      const t = i / 16, x = 3 + 94 * t;
      stitches += `M${r(x - 1.4)} ${r(topY(t) + 1.2)}L${r(x + 1.4)} ${r(botY(t - 0.01) - 1.2)}`;
    }
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><defs>' +
      '<radialGradient id="gk-skin" gradientUnits="userSpaceOnUse" cx="34" cy="26" r="78"><stop offset="0" stop-color="#fffefa"/><stop offset=".45" stop-color="#f3eee2"/><stop offset=".8" stop-color="#d6cdb9"/><stop offset="1" stop-color="#b3a891"/></radialGradient>' +
      '<linearGradient id="gk-band" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5b3c24"/><stop offset=".4" stop-color="#9a6d45"/><stop offset=".6" stop-color="#8d6240"/><stop offset="1" stop-color="#4f331f"/></linearGradient>' +
      '<filter id="gk-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .4  0 0 0 0 .35  0 0 0 0 .28  0 0 0 .28 -.1"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="gk-soft"><feGaussianBlur stdDeviation="3"/></filter>' +
      '<clipPath id="gk-body"><path d="M3 49C3 20 25 7 50 7S97 20 97 49L96 57C94 81 74 94 50 94S6 81 4 57Z"/></clipPath></defs>' +
      '<g clip-path="url(#gk-body)">' +
      '<rect width="100" height="100" fill="url(#gk-skin)"/>' +
      '<rect width="100" height="100" fill="#fff" filter="url(#gk-grain)"/>' +
      '<ellipse cx="50" cy="88" rx="44" ry="14" fill="#8a7f6a" opacity=".25" filter="url(#gk-soft)"/>' +
      '<ellipse cx="33" cy="25" rx="15" ry="9" fill="#fff" opacity=".8" filter="url(#gk-soft)"/>' +
      `<path d="${pleats}" fill="none" stroke="#7d705c" stroke-opacity=".38" stroke-width=".8" stroke-linecap="round"/>` +
      '<path d="M3 49Q50 61 97 49L96 57Q50 69 4 57Z" fill="url(#gk-band)"/>' +
      '<path d="M3 49Q50 61 97 49" fill="none" stroke="#3c2716" stroke-opacity=".55" stroke-width=".7"/>' +
      '<path d="M4 57Q50 69 96 57" fill="none" stroke="#fff6e6" stroke-opacity=".35" stroke-width=".7"/>' +
      `<path d="${stitches}" fill="none" stroke="#f1e4cc" stroke-opacity=".75" stroke-width=".9" stroke-linecap="round"/>` +
      '</g><path d="M3 49C3 20 25 7 50 7S97 20 97 49L96 57C94 81 74 94 50 94S6 81 4 57Z" fill="none" stroke="#857a66" stroke-opacity=".45" stroke-width=".8"/></svg>';
  })();

  K.gateGames.kemari = ctx => {
    let play, cups = [], ballSlot = 0, picking = false;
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

    // 速めだが目で追える速さと回数（2026-12-01 少しやさしく：8〜10回・280→190ms・球のおちょこを動かすのは55%）。
    function shuffle(i, n, prev) {
      if (i >= n) return ctx.later(ready, 260);
      let a, b, key;
      do {
        if (Math.random() < 0.55) { a = ballSlot; b = (a + 1 + ctx.rand(2)) % 3; }
        else { a = ctx.rand(3); b = (a + 1 + ctx.rand(2)) % 3; }
        key = [a, b].sort().join();
      } while (key === prev && Math.random() < 0.7);
      const dur = Math.round(280 - (90 * i) / Math.max(1, n - 1)); // 280ms → 190ms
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
    }

    function pick(slot) {
      if (!picking) return;
      picking = false;
      cups.forEach(c => { c.disabled = true; });
      at(slot).classList.add('is-up');
      ctx.later(() => cups.forEach(c => c.classList.add('is-up')), 600);
      ctx.later(() => (slot === ballSlot ? ctx.win() : ctx.lose()), 1400);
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
        ctx.later(() => at(ballSlot).classList.remove('is-up'), 1300);
        ctx.later(() => { ctx.status('入れ替えます。'); play.classList.add('is-moving'); }, 1900);
        ctx.later(() => shuffle(0, 8 + ctx.rand(3), ''), 2300);
      },
      digit(n) { pick(n - 1); },
      demo() {} // 画面確認用：入れ替えの途中で止めない
    };
  };
})();
