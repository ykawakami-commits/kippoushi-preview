/* 入口のミニゲーム：押しているあいだ徳利から升へ注ぎ、なみなみで止める。こぼしたら失格。
   徳利は写真（gameTokkuri）。升は檜の木目の写真（gameWood）を、立体の各面に貼って描く。
   升の中の酒は、沈んだ木肌の色の沈み・水面の映り込み・壁ぎわの光る線・注ぎ口の波紋で見せる。 */
(() => {
  'use strict';
  const K = (window.Kippoushi = window.Kippoushi || {});
  K.gateGames = K.gateGames || {};

  const PX = 78, PY = 158, NECK = PY - 8, ANGLE = 70;   // 徳利の回転の中心と傾き
  const SECONDS = 2.8, CURVE = 1.15, OK_FROM = 0.9;     // 満タンまでの秒数・加速・合格ライン
  // 升の形：外の半幅 A、内の半幅 B、高さ H、底板の厚み FL
  const A = 85, B = 77, H = 110, FL = 8;
  // 見る角度：28度見下ろし、20度ふった斜め。弱い遠近。S は徳利（一合）との大きさの比。
  const TH = 28 * Math.PI / 180, PH = 20 * Math.PI / 180, F = 900, S = 0.72, CX = 216, CY = 336;
  const cT = Math.cos(TH), sT = Math.sin(TH), cP = Math.cos(PH), sP = Math.sin(PH);
  const P = (x, y, z) => {
    const xr = x * cP + z * sP, zr = -x * sP + z * cP;
    const zv = zr * cT + y * sT, u = y * cT - zr * sT;
    const s = F / (F - zv) * S;
    return [CX + xr * s, CY - u * s];
  };
  const r1 = n => Math.round(n * 10) / 10;
  const pts = list => list.map(q => { const p = P(q[0], q[1], q[2]); return r1(p[0]) + ',' + r1(p[1]); }).join(' ');
  const ring = (cx, y, cz, rx, rz, n, j) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, k = j ? j(a) : 1;
      const p = P(cx + Math.cos(a) * rx * k, y, cz + Math.sin(a) * rz * k);
      d += (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1]);
    }
    return d + 'Z';
  };

  // 木目の写真を面に貼る（面の3つの角から、ゆがみの少ない平行四辺形として合わせる）
  const TEX_W = 672, TEX_H = 192, T = 0.5; // 写真1px = 0.5単位
  function woodPattern(id, href, o, u, v, ox) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    const O = P(...o), U = P(o[0] + u[0], o[1] + u[1], o[2] + u[2]), V = P(o[0] + v[0], o[1] + v[1], o[2] + v[2]);
    const a = (U[0] - O[0]) / lu * T, b = (U[1] - O[1]) / lu * T, c = (V[0] - O[0]) / lv * T, d = (V[1] - O[1]) / lv * T;
    const e = O[0] - a * ox, f = O[1] - b * ox;
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${TEX_W}" height="${TEX_H}" patternTransform="matrix(${[a, b, c, d, e, f].map(n => n.toFixed(4)).join(' ')})">` +
      `<image href="${href}" width="${TEX_W}" height="${TEX_H}" preserveAspectRatio="none"/></pattern>`;
  }

  // 面
  const OUT_FRONT = [[-A, H, A], [A, H, A], [A, 0, A], [-A, 0, A]];
  const OUT_LEFT = [[-A, H, -A], [-A, H, A], [-A, 0, A], [-A, 0, -A]];
  const RIM_OUT = [[-A, H, -A], [A, H, -A], [A, H, A], [-A, H, A]];
  const RIM_IN = [[-B, H, -B], [B, H, -B], [B, H, B], [-B, H, B]];
  const IN_BACK = [[-B, H, -B], [B, H, -B], [B, FL, -B], [-B, FL, -B]];
  const IN_RIGHT = [[B, H, -B], [B, H, B], [B, FL, B], [B, FL, -B]];
  const IN_FLOOR = [[-B, FL, -B], [B, FL, -B], [B, FL, B], [-B, FL, B]];
  const BASE = [[-A * 1.05, 0, -A * 1.05], [A * 1.05, 0, -A * 1.05], [A * 1.05, 0, A * 1.05], [-A * 1.05, 0, A * 1.05]];
  const polyPath = list => 'M' + pts(list).split(' ').join('L') + 'Z';

  K.gateGames.masu = ctx => {
    let tok, el = {}, ripplePaths = [];
    let holding = false, state = 'play', frozen = false, pourT = 0, level = 0, tilt = 0;
    let t0 = 0, wob = 0, wobT = 0, spillT = 0, clock = 0, lastRipple = -1e9, ripples = [];

    function draw(pouring) {
      const ang = ANGLE * tilt, rad = ang * Math.PI / 180;
      tok.setAttribute('transform', `rotate(${r1(ang)} ${PX} ${PY})`);

      const L = Math.min(level, 1);
      const brim = state === 'spill' || L > 0.97;
      const yL = FL + (H - FL) * L + (brim ? Math.min(1.6, Math.max(0, (L - 0.97) / 0.03) * 1.6) : 0);
      const w = wob * Math.sin(wobT);
      const y = (x, z) => Math.min(H + 1.6, yL + w * (x * 0.8 + z * 0.6) / B);
      const yc = (x, z) => Math.min(H, y(x, z));
      const has = L > 0.004;
      el.liquid.style.visibility = has ? 'visible' : 'hidden';
      if (has) {
        el.tintBack.setAttribute('points', pts([[-B, yc(-B, -B), -B], [B, yc(B, -B), -B], [B, FL, -B], [-B, FL, -B]]));
        el.tintRight.setAttribute('points', pts([[B, yc(B, -B), -B], [B, yc(B, B), B], [B, FL, B], [B, FL, -B]]));
        el.tintFloor.style.opacity = (0.45 + 0.55 * L).toFixed(3);
        el.surf.setAttribute('points', pts([[-B, y(-B, -B), -B], [B, y(B, -B), -B], [B, y(B, B), B], [-B, y(-B, B), B]]));
        const z1 = -B * 0.82 + w * 6, z2 = -B * 0.38 + w * 6;
        el.refl.setAttribute('points', pts([[-B, y(-B, z1), z1], [B, y(B, z1), z1], [B, y(B, z2), z2], [-B, y(-B, z2), z2]]));
        el.men.setAttribute('points', pts([[-B, yc(-B, -B), -B], [B, yc(B, -B), -B], [B, yc(B, B), B]]));
      }
      el.brim.style.visibility = brim ? 'visible' : 'hidden';
      if (brim) el.brim.setAttribute('points', pts([[-B, y(-B, -B), -B], [B, y(B, -B), -B], [B, y(B, B), B], [-B, y(-B, B), B]]));

      // 注ぎ口から水面まで
      el.stream.style.visibility = pouring ? 'visible' : 'hidden';
      let hitX = 0;
      if (pouring) {
        const mx = PX + NECK * Math.sin(rad), my = PY - NECK * Math.cos(rad);
        const lx = mx + 3;
        let x0 = (lx - CX) / (S * cP);
        for (let i = 0; i < 3; i++) x0 += (lx - P(x0, yL, 0)[0]) / (S * cP);
        hitX = x0;
        const ly = P(x0, yL, 0)[1];
        const d = `M${r1(mx)} ${r1(my)}Q${r1(mx + 2.5)} ${r1(my + (ly - my) * 0.3)} ${r1(lx)} ${r1(ly)}`;
        el.streamEdge.setAttribute('d', d);
        el.streamCore.setAttribute('d', d);
        if (clock - lastRipple > 150 && has) { ripples.push({ x: hitX, t: clock }); lastRipple = clock; }
      }
      // 波紋
      ripples = ripples.filter(rp => clock - rp.t < 900);
      ripplePaths.forEach((path, i) => {
        const rp = ripples[i];
        if (!rp || !has) { path.style.visibility = 'hidden'; return; }
        const age = clock - rp.t, rr = 2 + age * 0.032;
        path.style.visibility = 'visible';
        path.style.opacity = (0.55 * (1 - age / 900)).toFixed(3);
        path.setAttribute('d', ring(rp.x, yL, 0, rr, rr, 20));
      });

      // こぼれ
      el.spill.style.visibility = spillT > 0 ? 'visible' : 'hidden';
      if (spillT > 0) {
        const e = spillT;
        el.streaks.forEach((s, i) => {
          const [face, at, len, wd] = STREAKS[i];
          const l = Math.min(H, H * len * e), hw = wd / 2;
          // 上は縁から広く、下へ細くなって丸い雫で終わる濡れ跡
          const at3 = face === 'f' ? (u, h) => [at + u, h, A + 0.5] : (u, h) => [-A - 0.5, h, at + u];
          const [a, b, c, d, e2] = [at3(-hw, H), at3(hw, H), at3(hw * 0.55, H - l), at3(0, H - l - hw * 0.9), at3(-hw * 0.55, H - l)].map(q => P(...q).map(r1));
          s.setAttribute('d', `M${a}L${b}L${c}Q${d} ${e2}Z`);
        });
        el.puddle.setAttribute('d', ring(-A * 0.35, 0, A * 0.55, A * (0.9 + 0.7 * e), A * (0.8 + 0.6 * e), 28, a => 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5)));
      }
    }
    const STREAKS = [['f', -52, 0.92, 7], ['f', 8, 0.55, 5], ['f', 58, 1.05, 6], ['l', -28, 0.7, 6], ['l', 46, 1.0, 5]];

    function tick(dt) {
      clock += dt;
      const want = (holding || frozen) && state === 'play' ? 1 : 0;
      tilt += (want - tilt) * Math.min(1, dt / 90);
      const pouring = (holding || frozen) && state === 'play' && tilt > 0.85;
      if (holding && state === 'play' && tilt > 0.85 && !frozen) {
        pourT += dt / (SECONDS * 1000);
        level = Math.pow(pourT, CURVE);
        if (level > 1) { // こぼれた
          level = 1;
          state = 'spill';
          holding = false;
          wob = 2.4;
          ctx.later(ctx.lose, 800);
        }
      }
      // 水面の揺れ：注いでいる間は小さく揺れ、止めると収まる
      if (pouring && !frozen) wob = Math.max(wob, 0.7);
      else wob *= Math.exp(-dt / 650);
      wobT += dt / 380 * Math.PI * 2;
      if (ctx.reduced()) wob = 0;
      if (state === 'spill') spillT = Math.min(1, spillT + dt / 700);
      draw(pouring);
    }

    return {
      ask: '押しているあいだ注ぎます。升になみなみで止めてください。こぼしたら失格です。',
      main: '押して注ぐ',
      mount(play) {
        const wood = ctx.img('gameWood');
        const defs = [
          woodPattern('gm-w-front', wood, [-A, H, A], [2 * A, 0, 0], [0, -H, 0], 20),
          woodPattern('gm-w-left', wood, [-A, H, -A], [0, 0, 2 * A], [0, -H, 0], 300),
          woodPattern('gm-w-rim', wood, [-A, H, -A], [2 * A, 0, 0], [0, 0, 2 * A], 0),
          woodPattern('gm-w-back', wood, [-B, H, -B], [2 * B, 0, 0], [0, FL - H, 0], 200),
          woodPattern('gm-w-right', wood, [B, H, -B], [0, 0, 2 * B], [0, FL - H, 0], 120),
          woodPattern('gm-w-floor', wood, [-B, FL, -B], [2 * B, 0, 0], [0, 0, 2 * B], 60)
        ].join('');
        play.innerHTML = `<svg class="gate__svg gm" viewBox="0 0 400 400" role="img" aria-label="徳利から升へ酒を注ぐ絵">
          <defs>${defs}
            <clipPath id="gm-open"><polygon points="${pts(RIM_IN)}"/></clipPath>
            <filter id="gm-blur5" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
            <filter id="gm-blur2" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="2.2"/></filter>
          </defs>
          <polygon class="gm-shadow" points="${pts(BASE)}" filter="url(#gm-blur5)"/>
          <g class="gm-spill" data-spill style="visibility:hidden"><path class="gm-puddle" data-puddle d=""/></g>
          <g clip-path="url(#gm-open)">
            <polygon points="${pts(IN_FLOOR)}" fill="url(#gm-w-floor)"/><polygon class="gm-sh gm-sh-floor" points="${pts(IN_FLOOR)}"/>
            <polygon points="${pts(IN_BACK)}" fill="url(#gm-w-back)"/><polygon class="gm-sh gm-sh-back" points="${pts(IN_BACK)}"/>
            <polygon points="${pts(IN_RIGHT)}" fill="url(#gm-w-right)"/><polygon class="gm-sh gm-sh-right" points="${pts(IN_RIGHT)}"/>
            <g data-liquid style="visibility:hidden">
              <polygon class="gm-tint" data-tint-floor points="${pts(IN_FLOOR)}"/>
              <polygon class="gm-tint" data-tint-back points=""/>
              <polygon class="gm-tint" data-tint-right points=""/>
              <polygon class="gm-surf" data-surf points=""/>
              <polygon class="gm-refl" data-refl points="" filter="url(#gm-blur2)"/>
              <polyline class="gm-men" data-men points=""/>
              <g class="gm-ripples" data-ripples></g>
            </g>
          </g>
          <g data-stream style="visibility:hidden"><path class="gm-stream-edge" data-stream-edge d=""/><path class="gm-stream-core" data-stream-core d=""/></g>
          <polygon points="${pts(OUT_LEFT)}" fill="url(#gm-w-left)"/><polygon class="gm-sh gm-sh-left" points="${pts(OUT_LEFT)}"/>
          <polygon points="${pts(OUT_FRONT)}" fill="url(#gm-w-front)"/><polygon class="gm-sh gm-sh-front" points="${pts(OUT_FRONT)}"/>
          <path d="${polyPath(RIM_OUT)}${polyPath(RIM_IN)}" fill="url(#gm-w-rim)" fill-rule="evenodd"/>
          <path class="gm-sh gm-sh-rim" d="${polyPath(RIM_OUT)}${polyPath(RIM_IN)}" fill-rule="evenodd"/>
          <polyline class="gm-edge" points="${pts([[-A, H, -A], [-A, H, A], [A, H, A]])}"/>
          <polyline class="gm-edge" points="${pts([[-A, H, A], [-A, 0, A]])}"/>
          <polyline class="gm-edge is-low" points="${pts([[-A, 0, -A], [-A, 0, A], [A, 0, A]])}"/>
          <polygon class="gm-edge is-in" points="${pts(RIM_IN)}"/>
          <polygon class="gm-brim" data-brim points="" style="visibility:hidden"/>
          <g class="gm-spill" data-spill2 style="visibility:hidden">
            <path class="gm-sheet" d="${polyPath(RIM_OUT)}${polyPath(RIM_IN)}" fill-rule="evenodd"/>
            ${STREAKS.map(() => '<path class="gm-streak" d=""/>').join('')}
          </g>
          <image data-tok href="${ctx.img('gameTokkuri')}" x="40" y="8" width="76" height="208"/>
        </svg>`;
        const svg = play.firstElementChild;
        const q = s => svg.querySelector(s);
        tok = q('[data-tok]');
        const spillA = q('[data-spill]'), spillB = q('[data-spill2]');
        el = {
          liquid: q('[data-liquid]'), tintFloor: q('[data-tint-floor]'), tintBack: q('[data-tint-back]'), tintRight: q('[data-tint-right]'),
          surf: q('[data-surf]'), refl: q('[data-refl]'), men: q('[data-men]'), brim: q('[data-brim]'),
          stream: q('[data-stream]'), streamEdge: q('[data-stream-edge]'), streamCore: q('[data-stream-core]'),
          puddle: q('[data-puddle]'), streaks: [...spillB.querySelectorAll('.gm-streak')],
          spill: { style: { set visibility(v) { spillA.style.visibility = v; spillB.style.visibility = v; } } }
        };
        const rg = q('[data-ripples]');
        ripplePaths = Array.from({ length: 7 }, () => {
          const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          p.setAttribute('class', 'gm-ripple');
          p.style.visibility = 'hidden';
          rg.appendChild(p);
          return p;
        });
      },
      start() { draw(false); ctx.loop(tick); },
      down() {
        if (state !== 'play' || holding) return;
        holding = true;
        if (!t0) t0 = performance.now(); // 注ぎはじめから数える
        ctx.status('');
      },
      up() {
        if (!holding) return;
        holding = false;
        wob = Math.max(wob, 1.4);
        if (state !== 'play') return;
        if (level >= OK_FROM) { // なみなみ。少し置いてから判定
          state = 'settle';
          // 点数：合格ライン（90%）で60点、ふちぎりぎり（100%）で100点
          const pct = Math.min(100, Math.round(level * 100));
          const pts = Math.min(100, Math.round(60 + (Math.min(level, 1) - OK_FROM) * 400));
          const sec = (performance.now() - t0) / 1000;
          ctx.later(() => ctx.win({ score: pts, title: 'なみなみ', value: pct, unit: '%', caption: 'まで注げました', sub: `注いだ時間 ${sec.toFixed(1)}秒`, note: `升の${pct}%まで、${sec.toFixed(1)}秒で注げました。` }), 500);
        } else if (level > 0.02) {
          ctx.status('まだ注げます。なみなみまで。');
        }
      },
      demo() { pourT = Math.pow(0.72, 1 / CURVE); level = 0.72; tilt = 1; frozen = true; }
    };
  };
})();
