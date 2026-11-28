/* أطلس حركة البطل: كل صف حركة، وكل عمود إطار. الملف hero-sprites.webp يجب أن يكون بجانب index.html */
window.HERO_SPRITES = {
  src: "hero-sprites.webp", cw: 172, ch: 181, cols: 8, rows: 8,
  anims: {
    idle:    { row: 0, n: 6, fps: 6,  loop: true },
    walk:    { row: 1, n: 8, fps: 9,  loop: true },
    run:     { row: 2, n: 8, fps: 12, loop: true },
    attack:  { row: 3, n: 6, fps: 12 },
    hurt:    { row: 4, n: 3, fps: 8 },
    victory: { row: 5, n: 8, fps: 8 },
    think:   { row: 6, n: 6, fps: 5,  loop: true },
    point:   { row: 7, n: 6, fps: 6 }
  }
};
