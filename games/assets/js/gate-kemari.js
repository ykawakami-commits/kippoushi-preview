/* 入口のミニゲーム：伏せたおちょこ3つの、どれかに蹴鞠の球を隠す。入れ替えたあと、どれに入っているか当てる。
   おちょこは実物の写真（game-ochoko-brush）を逆さにして伏せたように見せる。
   球は仮の丸。蹴鞠の球の写真が届いたら .gk-cup__ball の中身を差し替える。 */
(() => {
  'use strict';
  const K = (window.Kippoushi = window.Kippoushi || {});
  K.gateGames = K.gateGames || {};

  const X = [20, 50, 80];            // おちょこの横位置（舞台の幅に対する%）
  const BALL = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#fcf9f1" stroke="#6b6963" stroke-width="2"/></svg>';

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

    // 目で追いきれない速さと回数。球の入ったおちょこを多めに動かす。
    function shuffle(i, n, prev) {
      if (i >= n) return ctx.later(ready, 260);
      let a, b, key;
      do {
        if (Math.random() < 0.65) { a = ballSlot; b = (a + 1 + ctx.rand(2)) % 3; }
        else { a = ctx.rand(3); b = (a + 1 + ctx.rand(2)) % 3; }
        key = [a, b].sort().join();
      } while (key === prev && Math.random() < 0.7);
      const dur = Math.round(200 - (80 * i) / Math.max(1, n - 1)); // 200ms → 120ms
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
        ctx.later(() => shuffle(0, 10 + ctx.rand(5), ''), 2300);
      },
      digit(n) { pick(n - 1); },
      demo() {} // 画面確認用：入れ替えの途中で止めない
    };
  };
})();
