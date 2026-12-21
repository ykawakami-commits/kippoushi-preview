/* ゲームの試遊ページ用の画像の一覧（kippoushi-site の assets/js/data/images.js からゲームの分だけ抜き出し） */
(() => {
  const K = (window.Kippoushi = window.Kippoushi || {});
  const dir = 'assets/images/';
  K.config = { gate: { enabled: false, game: 'random', skipAfterFails: 0 } };
  K.images = Object.freeze({
    gameTokkuri: { src: `${dir}game-tokkuri.webp`, width: 328, height: 900, alt: '吉法師の徳利。' },
    gameOchokoBrush: { src: `${dir}game-ochoko-brush.webp`, width: 480, height: 469, alt: '筆文字「吉法師」のおちょこ。' },
    gameOchokoLogo: { src: `${dir}game-ochoko-logo.webp`, width: 480, height: 471, alt: '丸い印のおちょこ。' },
    // ゲームの舞台の奥に立てる絵（花見の絵の右上、空と桜の枝だけ）
    gameBackdrop: {
      src: `${dir}game-sakura-768.webp`,
      srcset: `${dir}game-sakura-400.webp 400w, ${dir}game-sakura-768.webp 768w`,
      width: 768, height: 640, alt: ''
    },
    gameCharas: [
      { src: `${dir}game-chara-1.webp`, width: 321, height: 600, alt: '' },
      { src: `${dir}game-chara-2.webp`, width: 333, height: 600, alt: '' },
      { src: `${dir}game-chara-3.webp`, width: 298, height: 600, alt: '' },
      { src: `${dir}game-chara-4.webp`, width: 299, height: 600, alt: '' },
      { src: `${dir}game-chara-5.webp`, width: 400, height: 400, alt: '', short: true }
    ],
    // 以下の4つは試作用の仮。参考にもらった他社の菰樽の写真から作った（樽の文字は消して吉法師の題字とラベルの絵を刷り込み、木槌と升の木目はふたの上の檜の円柱から）。
    // 自前の写真（何も載せていない菰樽、木槌、升）が届いたら差し替える。
    gameTaru: { src: `${dir}game-taru.webp`, width: 900, height: 870, alt: '菰樽。正面に、瓶の表ラベルと同じ絵柄を巻いている。' },
    gameTaruLid: { src: `${dir}game-taru-lid.webp`, width: 671, height: 66, alt: '' },
    gameMallet: { src: `${dir}game-mallet.webp`, width: 200, height: 332, alt: '' },
    gameWood: { src: `${dir}game-wood.webp`, width: 672, height: 192, alt: '' }
  });
})();
