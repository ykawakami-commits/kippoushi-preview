/* 入口のミニゲーム：菰樽のふたを木槌で連打して割る。
   樽・ふた板・木槌は写真（game-taru / game-taru-lid / game-mallet）。ふた板は左右2枚に分け、
   たたくほど真ん中が沈んでV字になり、割れると左右に跳ねる。 */
(() => {
  'use strict';
  const K = (window.Kippoushi = window.Kippoushi || {});
  K.gateGames = K.gateGames || {};

  const GAIN = 4, DECAY = 12, IDLE = 400, LIMIT = 10000; // 1打で+4%・放置で毎秒-12%・0.4秒後から・制限10秒
  const TILT = 7;                                        // 割れる直前のふた板の傾き（度）
  const REST = 'translate(10%,-42%) rotate(-12deg)';     // 木槌を振り上げた位置（gate-taru.css と同じ値）

  // 点数：速く割るほど高い。最短（25打を毎秒10打）でおよそ2.5秒→100点、制限の10秒→10点
  const kan = n => { const d = '〇一二三四五六七八九'; return n < 10 ? d[n] : (n >= 20 ? d[Math.floor(n / 10)] : '') + '十' + (n % 10 ? d[n % 10] : ''); }; // 漢数字（99まで）
  const score = sec => Math.max(10, Math.min(100, Math.round(100 - (sec - 2.5) * 12)));

  K.gateGames.taru = ctx => {
    let root, barrel, halves, swing, bar;
    let hits = 0, p = 0, started = false, t0 = 0, lastHit = 0, done = false, frozen = false;

    function drawLid() {
      const a = TILT * p / 100;
      halves[0].style.transform = `rotate(${a}deg)`;
      halves[1].style.transform = `rotate(${-a}deg)`;
    }
    function hit() {
      const now = performance.now();
      if (done) return;
      if (!started) { started = true; t0 = now; }
      hits++;
      p = Math.min(100, p + GAIN);
      lastHit = now;
      // 木槌を上から落とす（餅つきの杵のように）
      swing.animate([
        { transform: REST },
        { transform: 'translate(0,0) rotate(0deg)', offset: 0.42, easing: 'ease-out' },
        { transform: REST }
      ], { duration: 190, easing: 'ease-in' });
      if (!ctx.reduced()) {
        barrel.animate([
          { transform: 'translate(0,0)' }, { transform: 'translate(0.5%,0.3%)' },
          { transform: 'translate(-0.4%,0)' }, { transform: 'translate(0,0)' }
        ], { duration: 150, delay: 70 });
      }
      drawLid();
      if (p >= 100) { // ふたが割れる
        done = true;
        root.classList.add('is-split');
        const sec = (now - t0) / 1000;
        ctx.later(() => ctx.win({ score: score(sec), title: '樽割り', value: sec.toFixed(1), unit: '秒', line: `${kan(hits)}打で、樽を割る`, note: `${hits}回たたいて、${sec.toFixed(1)}秒で割れました。` }), 700);
      }
    }
    function tick(dt, now) {
      if (done) return false;
      if (started && !frozen) {
        if (now - lastHit > IDLE) p = Math.max(0, p - DECAY * dt / 1000);
        const left = Math.max(0, LIMIT - (now - t0));
        bar.style.transform = `scaleX(${left / LIMIT})`;
        if (left <= 0) { done = true; ctx.lose(); return false; }
      }
      drawLid();
    }

    return {
      ask: '樽をたたいて、ふたを割ってください。連打です。',
      main: 'たたく',
      mount(play) {
        const lid = ctx.img('gameTaruLid');
        play.innerHTML = `<div class="gt" role="img" aria-label="菰樽のふたを木槌でたたく絵">
            <span class="gate__contact gt-shadow"></span>
            <div class="gt-barrel" data-barrel>
              <img class="gt-body" src="${ctx.img('gameTaru')}" alt="" draggable="false">
              <span class="gt-lid">
                <span class="gt-half is-l"><img src="${lid}" alt="" draggable="false"></span>
                <span class="gt-half is-r"><img src="${lid}" alt="" draggable="false"></span>
              </span>
            </div>
            <div class="gt-swing" data-swing><img class="gt-mallet" src="${ctx.img('gameMallet')}" alt="" draggable="false"></div>
          </div>
          <div class="gt-bar" aria-hidden="true"><i data-bar></i></div>`;
        root = play.querySelector('.gt');
        barrel = play.querySelector('[data-barrel]');
        swing = play.querySelector('[data-swing]');
        halves = [...play.querySelectorAll('.gt-half')];
        bar = play.querySelector('[data-bar]');
        drawLid();
      },
      start() { ctx.loop(tick); },
      down() { hit(); },
      up() {},
      demo() { p = 65; started = true; t0 = performance.now(); frozen = true; drawLid(); }
    };
  };
})();
