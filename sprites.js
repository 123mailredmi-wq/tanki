// ===========================================================================
// sprites.js — Классический 8-битный пиксель-арт Battle City (NES / Dendy 1985)
// Танки 16x16 строго в 3 контрастных тонах (плотный монолитный корпус x=4..11,
// частые 1px траки гусениц x=1..3 / x=12..14, круглый рельефный люк, 2px ствол),
// металлический серо-белый орёл на чёрном фоне с 2 тёмно-красными пикселями.
// Жёсткий пиксельный рендер (Nearest Neighbor, Math.floor, без мыла).
// ===========================================================================
(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // 1. ПАЛИТРЫ СТРОГО В 3 КОНТРАСТНЫХ ОТТЕНКА (КАК НА NES / DENDY)
  //    d = тёмный контур / тень траков
  //    m = основной средний тон
  //    l = яркий светлый блик
  //    (k и s сохранены как алиасы d/l для полной совместимости иконок HUD)
  // -------------------------------------------------------------------------
  const TANK_COLORS = [
    { key: "yellow", name: "ЖЕЛТЫЙ",     css: "#f4f090", border: "#c8a418",
      pal: { d: "#846400", m: "#c8a418", l: "#f4f090", k: "#846400", s: "#f4f090" } },
    { key: "green",  name: "ЗЕЛЕНЫЙ",    css: "#94e870", border: "#009c00",
      pal: { d: "#004c00", m: "#009c00", l: "#94e870", k: "#004c00", s: "#94e870" } },
    { key: "blue",   name: "СИНИЙ",      css: "#a8d8ff", border: "#2868e8",
      pal: { d: "#002888", m: "#2868e8", l: "#a8d8ff", k: "#002888", s: "#a8d8ff" } },
    { key: "red",    name: "КРАСНЫЙ",    css: "#ffb090", border: "#d03418",
      pal: { d: "#741000", m: "#d03418", l: "#ffb090", k: "#741000", s: "#ffb090" } },
    { key: "purple", name: "ФИОЛЕТОВЫЙ", css: "#e8b8ff", border: "#983cd8",
      pal: { d: "#4c0c78", m: "#983cd8", l: "#e8b8ff", k: "#4c0c78", s: "#e8b8ff" } },
    { key: "white",  name: "БЕЛЫЙ",      css: "#f8f8f8", border: "#a8a8a8",
      pal: { d: "#585858", m: "#a8a8a8", l: "#f8f8f8", k: "#585858", s: "#f8f8f8" } }
  ];

  // Стандартные враги: строго 3 классических серых/серебристых тона NES
  const PAL_ENEMY_SILVER = { d: "#585858", m: "#a8a8a8", l: "#f0f0f0" };

  // Тяжёлый бронетанк (4 HP): зелёный -> жёлтый -> светло-жёлтый -> серый (по 3 тона)
  const PAL_ENEMY_HEAVY = [
    { d: "#505050", m: "#a0a0a0", l: "#ececec" }, // 1 HP: серый
    { d: "#5c5428", m: "#b0a868", l: "#f4f0c0" }, // 2 HP: светло-жёлтый
    { d: "#7c5800", m: "#cca018", l: "#fcf088" }, // 3 HP: жёлтый
    { d: "#004c00", m: "#289818", l: "#b0f080" }  // 4 HP: зелёный
  ];

  // Бонусные (призовые) танки: яркое мигание красным и пурпурным
  const PAL_ENEMY_FLASH_RED = { d: "#780018", m: "#dc1c3c", l: "#ff9cb0" };
  const PAL_ENEMY_FLASH_MAG = { d: "#580068", m: "#b820b8", l: "#ffa8ff" };

  // Вспышка попадания по бронетанку
  const PAL_HIT_WHITE = { d: "#bcbcbc", m: "#dcdcdc", l: "#fcfcfc" };

  // -------------------------------------------------------------------------
  // 2. ЖЁСТКИЙ ПИКСЕЛЬНЫЙ РЕНДЕР (NEAREST NEIGHBOR + Math.floor)
  // -------------------------------------------------------------------------
  function disableSmoothing(g) {
    g.imageSmoothingEnabled = false;
    g.webkitImageSmoothingEnabled = false;
    g.mozImageSmoothingEnabled = false;
    g.msImageSmoothingEnabled = false;
  }

  function makeOffscreen(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.floor(w);
    c.height = Math.floor(h);
    const g = c.getContext("2d");
    disableSmoothing(g);
    return { canvas: c, ctx: g };
  }

  function buildSprite(rows, palette, rot) {
    const h = rows.length;
    const w = rows[0].length;
    const out = makeOffscreen(w, h);
    const g = out.ctx;
    disableSmoothing(g);
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        const col = palette[ch];
        if (!col) continue;
        let rx = x, ry = y;
        if (rot === 1) { rx = h - 1 - y; ry = x; }
        else if (rot === 2) { rx = w - 1 - x; ry = h - 1 - y; }
        else if (rot === 3) { rx = y; ry = w - 1 - x; }
        g.fillStyle = col;
        g.fillRect(Math.floor(rx), Math.floor(ry), 1, 1);
      }
    }
    return out.canvas;
  }

  // Сдвигает траки гусениц ровно на 1 пиксель для 2-кадровой анимации движения
  function shiftTreads(rows, leftCols, rightCols, startRow, endRow) {
    const grid = rows.map(function (r) { return r.split(""); });
    const h = endRow - startRow + 1;
    function shiftCol(col) {
      const saved = [];
      for (let y = startRow; y <= endRow; y++) saved.push(grid[y][col]);
      for (let i = 0; i < h; i++) {
        grid[startRow + i][col] = saved[(i - 1 + h) % h];
      }
    }
    for (let i = 0; i < leftCols.length; i++) shiftCol(leftCols[i]);
    for (let i = 0; i < rightCols.length; i++) shiftCol(rightCols[i]);
    return grid.map(function (r) { return r.join(""); });
  }

  function buildTankSet(rows0, palette, leftTreads, rightTreads, rStart, rEnd) {
    const rows1 = shiftTreads(rows0, leftTreads, rightTreads, rStart, rEnd);
    const frames = [rows0, rows1];
    const out = [[], []];
    for (let f = 0; f < 2; f++) {
      for (let d = 0; d < 4; d++) {
        out[f][d] = buildSprite(frames[f], palette, d);
      }
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // 3. ТАНКИ ИГРОКА 16x16 (0, 1, 2, 3 ЗВЕЗДЫ — ПЛОТНЫЙ СИЛУЭТ NES 1985)
  // -------------------------------------------------------------------------
  const PLAYER_T0 = [
    "................",
    "......lmmd......",
    ".lll...lm...llm.",
    ".mmm...lm...mmd.",
    ".dddllmmmlmdddd.",
    ".lllmmllllmdllm.",
    ".mmmmllmmmddmmd.",
    ".dddmlmlmmddddd.",
    ".lllmlmmmdddllm.",
    ".mmmmmmmddddmmd.",
    ".dddmmddddmdddd.",
    ".lllllmmmmmdllm.",
    ".mmmmdmdmdmdmmd.",
    ".dddddddddddddd.",
    ".lll........llm.",
    "................"
  ];

  const PLAYER_T1 = [
    "......lmmd......",
    ".......lm.......",
    ".lll...lm...llm.",
    ".mmm..dlmd..mmd.",
    ".dddllllllllddd.",
    ".lllmmllllmdllm.",
    ".mmmmllmmmddmmd.",
    ".dddmlmlllddddd.",
    ".lllmlmmmdddllm.",
    ".mmmmmmmddddmmd.",
    ".dddmlmmmmmdddd.",
    ".lllllmmmmmdllm.",
    ".mmmmdmdmdmdmmd.",
    ".dddddddddddddd.",
    ".llldmmmmmddllm.",
    "................"
  ];

  const PLAYER_T2 = [
    "......lmmd......",
    "......lmml......",
    ".lll...lm...llm.",
    ".mmm..lmmd..mmd.",
    ".dddllllllllddd.",
    ".lllmlllllmdllm.",
    ".mmmllmmmmddmmd.",
    ".dddllmllmddddd.",
    ".lllllmmmdddllm.",
    ".mmmmmmmddddmmd.",
    ".dddmlmmmmmdddd.",
    ".lllllllllllllm.",
    ".mmmlmdmmdmdmmd.",
    ".dddddddddddddd.",
    ".lllddmmmmddllm.",
    "................"
  ];

  const PLAYER_T3 = [
    "......lmml......",
    "......lmml......",
    "llld..lmml..llmd",
    "mmmd.dllmmd.mmmd",
    "ddddlllllllldddd",
    "llldmlllllmdllmd",
    "mmmdllmmmmddmmmd",
    "ddddllmllmdddddd",
    "llldllmmmdddllmd",
    "mmmdmmmmddddmmmd",
    "ddddmllmmmdddddd",
    "llldllllllllllmd",
    "mmmdlmdmmdldmmmd",
    "dddddddddddddddd",
    "lllddmmmmmddllmd",
    "................"
  ];

  // -------------------------------------------------------------------------
  // 4. 4 ВИДА ВРАЖЕСКИХ ТАНКОВ 16x16 (КЛАССИЧЕСКИЕ ПРОПОРЦИИ NES 1985)
  // -------------------------------------------------------------------------
  const ENEMY_BASIC = [
    "................",
    "......lmmd......",
    ".lll...lm...llm.",
    ".mmm...lm...mmd.",
    ".dddlmmmmmmdddd.",
    ".lllmmllllmdllm.",
    ".mmmmllmmmddmmd.",
    ".dddmlmlmmddddd.",
    ".lllmlmmmdddllm.",
    ".mmmmmmmddddmmd.",
    ".dddmdmmmmmdddd.",
    ".lllmmmmmmmdllm.",
    ".mmmmdmdmdmdmmd.",
    ".dddddddddddddd.",
    ".lll........llm.",
    "................"
  ];

  const ENEMY_FAST = [
    "................",
    "................",
    ".......lm.......",
    "......lmml......",
    ".....llllmd.....",
    ".lllllllllllllm.",
    ".mmmmmllmmmdmmd.",
    ".dddmllmmmddddd.",
    ".lllmlmlmmddllm.",
    ".mmmmlmmmdddmmd.",
    ".dddmmmmddddddd.",
    ".lllmmmmmmmdllm.",
    ".mmmmdmldmmdmmd.",
    ".dddddddddddddd.",
    ".lll........llm.",
    "................"
  ];

  const ENEMY_RAPID = [
    "......lmml......",
    ".......lm.......",
    ".lll...lm...llm.",
    ".mmm...lm...mmd.",
    ".dddlllmmdmdddd.",
    ".lllmlllllmdllm.",
    ".mmmllmmmmddmmd.",
    ".dddlmllmmddddd.",
    ".llllmmmmdmdllm.",
    ".mmmmmmmddddmmd.",
    ".dddmdllmmmdddd.",
    ".lllllmmmmmdllm.",
    ".mmmmdmldmddmmd.",
    ".dddddddddddddd.",
    ".lll........llm.",
    "................"
  ];

  const ENEMY_HEAVY = [
    "......lmml......",
    "......lmml......",
    "llld..lmml..llmd",
    "mmmd.dllmmd.mmmd",
    "ddddlllllllldddd",
    "llldmlllllmdllmd",
    "mmmdllmmmmddmmmd",
    "ddddllmllmdddddd",
    "llldllmmmdddllmd",
    "mmmdmmmmddddmmmd",
    "ddddmdmmmmmddddd",
    "llldllllllllllmd",
    "mmmdlmdmmdmdmmmd",
    "dddddddddddddddd",
    "lllddmmmmmddllmd",
    "................"
  ];

  // -------------------------------------------------------------------------
  // 5. ТЕКСТУРЫ КАРТЫ (КИРПИЧ, БЕТОН, ВОДА, КУСТЫ, ЛЁД — БЕЗ ИЗМЕНЕНИЙ)
  // -------------------------------------------------------------------------
  const BRICK_PAL = {
    m: "#000000",
    d: "#781c08",
    b: "#bc4014",
    l: "#f09044"
  };
  const BRICK_ROWS = [
    "lllllllmlllllllm",
    "lbbbbbbdlbbbbbbd",
    "lbbbbddmlbbbbddm",
    "mmmmmmmmmmmmmmmm",
    "lllmlllllllmllll",
    "bbdmbbbbbbdmbbbb",
    "bddmbbbbbbdmbbbb",
    "mmmmmmmmmmmmmmmm",
    "lllllllmlllllllm",
    "lbbbbbbdlbbbbbbd",
    "lbbbbddmlbbbbddm",
    "mmmmmmmmmmmmmmmm",
    "lllmlllllllmllll",
    "bbdmbbbbbbdmbbbb",
    "bddmbbbbbbdmbbbb",
    "mmmmmmmmmmmmmmmm"
  ];

  const BRICK_FULL = buildSprite(BRICK_ROWS, BRICK_PAL, 0);
  const BRICK_CELLS = [];
  for (let i = 0; i < 4; i++) {
    const out = makeOffscreen(4, 4);
    const sx = (i & 1) ? 4 : 0;
    const sy = (i & 2) ? 4 : 0;
    disableSmoothing(out.ctx);
    out.ctx.drawImage(BRICK_FULL, sx, sy, 4, 4, 0, 0, 4, 4);
    BRICK_CELLS.push(out.canvas);
  }

  const STEEL_SUB = buildSprite([
    "sssssssm",
    "slllllld",
    "slssssmd",
    "slsmmmkd",
    "slsmmmkd",
    "slsmddkd",
    "sldddddk",
    "mkkkkkkk"
  ], {
    s: "#ffffff",
    l: "#dcdce4",
    m: "#a0a0ac",
    d: "#585864",
    k: "#282830"
  }, 0);

  const STEEL_FULL = (() => {
    const out = makeOffscreen(16, 16);
    disableSmoothing(out.ctx);
    out.ctx.drawImage(STEEL_SUB, 0, 0);
    out.ctx.drawImage(STEEL_SUB, 8, 0);
    out.ctx.drawImage(STEEL_SUB, 0, 8);
    out.ctx.drawImage(STEEL_SUB, 8, 8);
    return out.canvas;
  })();

  const WATER_PAL = { d: "#143494", m: "#2870e4", l: "#5cb4ff", s: "#c4f4ff" };
  const WATER_FRAMES = [
    buildSprite([
      "mmmmmmllssmmmmmm","mddmmmmllmmddmmm","ddddmmmmmmmddddm","mmmmmmmmmmmmmllm",
      "llssmmmmmmmmmmll","mmmmdddssmmmmmmm","mmmmmmddddmmmmmm","mmmmmmmmmmmllssm",
      "mmddmmmmmmmmmmll","mddddmmmmmmmmmmm","mmmmmmmmmmllmmmm","mmllssmmmmmmmmdd",
      "mmmmmmmmmddddddd","mddmmmmmmmmmmmmm","mllmmddmmmmmmllm","mmmmmmmmmmmmmmmm"
    ], WATER_PAL, 0),
    buildSprite([
      "mmmmddmmmmmmllss","llssmmmmmmmddmmm","mmmmllmmmmddddmm","ddmmmmmmmmmmmmmm",
      "ddddmmmmllssmmmm","mmmmmmmmmmmmmddm","mllmmddmmmmmmddd","mmmmmmmmmmmmmmmm",
      "mmllssmmmmddmmmm","mmmmmmmmmddddmmm","mddmmmmmmmmmmllm","ddddmmmmllssmmmm",
      "mmmmmmmmmmmmmmmm","mmllmmmmmmddmmmm","mmmmmmmmmmddddmm","mmllssmmmmmmmmmm"
    ], WATER_PAL, 0)
  ];

  const BUSH_TILE = buildSprite([
    "..ll..mm.ll..m..",".lsml.mmlsm.lmd.","lmmlmmldmmmlmmmd","mldmmlmmldmlmddm",
    "dmmldmmlsmmmdmml",".dmmdlmmldmldml.","llsmmdmllmmmmlmm","lmdmlmdmmldmmlmd",
    "dmmlmmmdmmllsmml",".lmmlmdmmmdmmld.","lmmlmllsmmdmlmml","mmldmmmdmmlmmldm",
    "dmmlmmldmmmdmmd.",".dmldmmlsmmlmd..","..mmdmmlmmdmm...","...dd...dd..d..."
  ], { d: "#003c00", m: "#148018", l: "#4cd028", s: "#98f458" }, 0);

  const ICE_TILE = buildSprite([
    "mmmmmmwmmmmmddmm","mmmmmwwmmmmddmmm","mmmmwwsmmmddmmmw","mmmwwmmmmddmmmww",
    "mmwwmmmmddmmmwws","mwwmmmmddmmmwwmm","wwsmmmddmmmwwmmm","wmmmmddmmmwwmmmm",
    "mmmmddmmmwwmmmmd","mmmddmmmwwsmmmdd","mmddmmmwwmmmmddm","mddmmmwwmmmmddmm",
    "ddmmmwwmmmmddmmm","dmmmwwsmmmddmmmm","mmmwwmmmmddmmmwm","mmwwmmmmddmmmwwm"
  ], { d: "#6898c0", m: "#9ccce8", w: "#d8f0ff", s: "#ffffff" }, 0);

  // -------------------------------------------------------------------------
  // 6. КЛАССИЧЕСКИЙ МЕТАЛЛИЧЕСКИЙ ОРЁЛ NES (16x16, ЧЁТКИЙ ЧЁРНЫЙ ФОН)
  //    Голова влево, ступенчатые крылья, 2 тёмно-красных пикселя на груди,
  //    узкая талия и широкие когтистые лапы на постаменте.
  // -------------------------------------------------------------------------
  const EAGLE_PAL = {
    b: "#000000", // чистый чёрный фон
    d: "#606060", // тёмно-серые тени
    m: "#a8a8a8", // металлический серый
    l: "#f8f8f8", // светло-серые / белые перья
    r: "#a81818"  // два тёмно-красных пикселя на груди
  };

  const EAGLE_ALIVE_ROWS = [
    "bbbbbbbbbbbbbbbb",
    "bbbbbblllbbbbbbb",
    "bbbbmldllbbbbbbb",
    "bllbbbllmmbbbllb",
    "bllmmblmmlbmmllb",
    "bllmmbmllmbmmllb",
    "bllmmmlrrlmmmllb",
    "bmmmmmlmmlmmmmmb",
    "bdmmmmllllmmmmdb",
    "bbddmmllllmmddbb",
    "bbbddbbllbbddbbb",
    "bbbbbbmllmbbbbbb",
    "bbbblbmllmblbbbb",
    "bbbllmdmmdmllbbb",
    "bbddddmmmmddddbb",
    "bbbbbbbbbbbbbbbb"
  ];

  const EAGLE_DEAD_ROWS = [
    "bbbbbbbbbbbbbbbb",
    "bbbbddbbbddbbbbb",
    "bbbbdlllllbbbbbb",
    "bbbbdlllllldbbbb",
    "bbbbdllllmmbbbbb",
    "bbbbdmmbbbbbbbbb",
    "bbbbdbbblllbbbbb",
    "bbbbdbblldllbbbb",
    "bbbbdbbdlmdbbdbb",
    "bbdbdbbbllbbbbdb",
    "bbddmbbdmmdbmddb",
    "bbdmmdmdddmdmmdb",
    "bbddmddmmdmdddbb",
    "bbbddddmmmmddddb",
    "bbddddddddddddbb",
    "bbbbbbbbbbbbbbbb"
  ];

  const EAGLE_ALIVE = buildSprite(EAGLE_ALIVE_ROWS, EAGLE_PAL, 0);
  const EAGLE_DEAD  = buildSprite(EAGLE_DEAD_ROWS,  EAGLE_PAL, 0);

  // -------------------------------------------------------------------------
  // 7. ЭФФЕКТЫ: ЗВЕЗДА СПАВНА, ВЗРЫВЫ (16x16 И 32x32), ПУЛИ (8x8)
  // -------------------------------------------------------------------------
  const STAR_PAL = { w: "#ffffff", y: "#fcfc74", o: "#f8a820" };
  const SPAWN_STAR = [
    buildSprite([
      "................","................","................","................",
      "................",".......ww.......","......wyyw......",".....wywwyw.....",
      ".....wywwyw.....","......wyyw......",".......ww.......","................",
      "................","................","................","................"
    ], STAR_PAL, 0),
    buildSprite([
      "................","................",".......oo.......",".......ww.......",
      "......wyyw......",".....wywwyw.....","...wwywwwwyww...","..oyywwwwwwyyo..",
      "..oyywwwwwwyyo..","...wwywwwwyww...",".....wywwyw.....","......wyyw......",
      ".......ww.......",".......oo.......","................","................"
    ], STAR_PAL, 0),
    buildSprite([
      ".......oo.......",".......ww.......","...o...ww...o...","..oww.wyyw.wwo..",
      "...wywywwywyw...","....ywwwwwwy....","..wwywwwwwwyww..","ooyywwwwwwwwyyoo",
      "ooyywwwwwwwwyyoo","..wwywwwwwwyww..","....ywwwwwwy....","...wywywwywyw...",
      "..oww.wyyw.wwo..","...o...ww...o...",".......ww.......",".......oo......."
    ], STAR_PAL, 0),
    buildSprite([
      "................",".......oo.......","..o....ww....o..","...o..wyyw..o...",
      "......ywwy......","....wwywwyww....","..oyywwwwwwyyo..",".oywwwwwwwwwwyo.",
      ".oywwwwwwwwwwyo.","..oyywwwwwwyyo..","....wwywwyww....","......ywwy......",
      "...o..wyyw..o...","..o....ww....o..",".......oo.......","................"
    ], STAR_PAL, 0)
  ];

  const EXP_PAL = { w: "#ffffff", y: "#fcfc74", o: "#f88018", r: "#c82810" };
  const EXP_SMALL = [
    buildSprite([
      "................","................","................","................",
      ".......yy.......","......ywwy......","....yywwwwyy....","....ywwwwwwy....",
      "....ywwwwwwy....","....yywwwwyy....","......ywwy......",".......yy.......",
      "................","................","................","................"
    ], EXP_PAL, 0),
    buildSprite([
      "................","................","...o...yy...o...","....y.ywwy.y....",
      "..o..yywwyy..o..","...yywwyywwyy...","..oywyyoooywyo..","..yywoowwoowyy..",
      "..yywoowwoowyy..","..oywyyoooywyo..","...yywwyywwyy...","..o..yywwyy..o..",
      "....y.ywwy.y....","...o...yy...o...","................","................"
    ], EXP_PAL, 0),
    buildSprite([
      "................",".r.....oo.....r.","..o...r..r...o..","...r.o....o.r...",
      "......y..y......","..r..o....o..r..",".o....r..r....o.","..r..........r..",
      "..r..........r..",".o....r..r....o.","..r..o....o..r..","......y..y......",
      "...r.o....o.r...","..o...r..r...o..",".r.....oo.....r.","................"
    ], EXP_PAL, 0)
  ];

  function buildBigExplosionFrame(phase) {
    const out = makeOffscreen(32, 32);
    const g = out.ctx;
    disableSmoothing(g);
    function plotCircle(cx, cy, r, col) {
      g.fillStyle = col;
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          if (x * x + y * y <= r * r + (r > 3 ? 2 : 0)) {
            g.fillRect(Math.floor(cx + x), Math.floor(cy + y), 1, 1);
          }
        }
      }
    }
    if (phase === 0) {
      plotCircle(16, 16, 6, "#c82810"); plotCircle(16, 16, 4, "#f88018");
      plotCircle(16, 16, 2, "#fcfc74"); g.fillStyle = "#fff"; g.fillRect(15, 15, 2, 2);
    } else if (phase === 1) {
      plotCircle(16, 16, 10, "#c82810"); plotCircle(14, 13, 6, "#f88018");
      plotCircle(18, 18, 6, "#f88018"); plotCircle(16, 16, 5, "#fcfc74");
      plotCircle(16, 16, 2, "#ffffff");
    } else if (phase === 2) {
      plotCircle(16, 16, 13, "#7c1c10"); plotCircle(12, 12, 7, "#c82810");
      plotCircle(20, 12, 7, "#c82810"); plotCircle(13, 20, 7, "#c82810");
      plotCircle(20, 20, 7, "#c82810"); plotCircle(16, 16, 8, "#f88018");
      plotCircle(16, 15, 5, "#fcfc74"); plotCircle(16, 15, 3, "#ffffff");
    } else if (phase === 3) {
      plotCircle(11, 11, 6, "#c82810"); plotCircle(21, 12, 6, "#c82810");
      plotCircle(12, 21, 6, "#c82810"); plotCircle(21, 20, 5, "#c82810");
      plotCircle(16, 16, 6, "#f88018"); plotCircle(13, 13, 3, "#fcfc74");
      plotCircle(20, 14, 3, "#fcfc74"); plotCircle(15, 20, 3, "#fcfc74");
      g.fillStyle = "#fcfc74";
      g.fillRect(5, 5, 2, 2); g.fillRect(25, 6, 2, 2);
      g.fillRect(4, 24, 2, 2); g.fillRect(26, 25, 2, 2);
    } else {
      g.fillStyle = "#7c1c10";
      g.fillRect(8, 7, 3, 3); g.fillRect(22, 8, 3, 3);
      g.fillRect(7, 22, 3, 3); g.fillRect(21, 22, 3, 3);
      g.fillStyle = "#f88018";
      g.fillRect(14, 6, 2, 2); g.fillRect(25, 16, 2, 2);
      g.fillRect(5, 15, 2, 2); g.fillRect(15, 24, 2, 2);
      g.fillStyle = "#fcfc74";
      g.fillRect(11, 11, 2, 2); g.fillRect(19, 12, 2, 2);
      g.fillRect(12, 19, 2, 2); g.fillRect(18, 19, 2, 2);
      g.fillStyle = "#ffffff";
      g.fillRect(16, 15, 1, 1); g.fillRect(10, 8, 1, 1); g.fillRect(22, 21, 1, 1);
    }
    return out.canvas;
  }

  const EXP_BIG = [0, 1, 2, 3, 4].map(buildBigExplosionFrame);

  const BULLET_NORMAL_UP = [
    "...ww...","..wwww..","..wllw..","..llll..","...ll...","...dd...","...dd...","........"
  ];
  const BULLET_POWER_UP = [
    "...ww...","..wyyw..","..yyyy..","..ywwy..","...yy...","...oo...","...ro...","...r...."
  ];

  function buildBulletDirs(rows, pal) {
    return [0, 1, 2, 3].map(function (d) { return buildSprite(rows, pal, d); });
  }

  const BULLETS = [
    buildBulletDirs(BULLET_NORMAL_UP, { w: "#ffffff", l: "#dce4f4", d: "#7c88a0" }),
    buildBulletDirs(BULLET_POWER_UP,  { w: "#ffffff", y: "#fcfc74", o: "#f88820", r: "#c83010" })
  ];

  // -------------------------------------------------------------------------
  // 8. ИКОНКИ БОНУСОВ (16x16 В КЛАССИЧЕСКОЙ СИНЕ-БЕЛОЙ РАМКЕ)
  // -------------------------------------------------------------------------
  function makeRetroBonus(iconRows, iconPal, altBlink) {
    const out = makeOffscreen(16, 16);
    const g = out.ctx;
    disableSmoothing(g);

    const frameOuter = altBlink ? "#183898" : "#081030";
    const frameLight = altBlink ? "#ffffff" : "#e8f4ff";
    const frameShade = altBlink ? "#98d4ff" : "#3c84f0";
    const innerBg    = altBlink ? "#1c3478" : "#101c40";

    g.fillStyle = frameOuter; g.fillRect(0, 0, 16, 16);
    g.fillStyle = frameLight; g.fillRect(1, 1, 14, 1); g.fillRect(1, 1, 1, 14);
    g.fillStyle = frameShade; g.fillRect(1, 14, 14, 1); g.fillRect(14, 1, 1, 14);
    g.fillStyle = frameLight; g.fillRect(14, 1, 1, 1);
    g.fillStyle = innerBg;    g.fillRect(2, 2, 12, 12);

    for (let y = 0; y < 12; y++) {
      const row = iconRows[y];
      for (let x = 0; x < 12; x++) {
        const col = iconPal[row[x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(Math.floor(2 + x), Math.floor(2 + y), 1, 1);
      }
    }
    return out.canvas;
  }

  const ICON_BONUS_STAR = [
    ".....yy.....",".....yw.....","....yyyy....",".yyyywwyyyy.",
    "yywywwwwyyyy",".yyywwwwyyy.","..yyyyyyyy..","..yywooyyy..",
    ".yyyoooooyy.",".yy..oo..yy.","yy........oo","............"
  ];
  const PAL_BONUS_STAR = { y: "#f8c020", w: "#ffffa8", o: "#c86c08" };

  const ICON_BONUS_HELMET = [
    "............","...gggggg...","..ggwwwwgg..",".gwwgwwwggg.",
    ".gggggggggg.","ggddddddddgg","ggmmwwwwmmgg","gmmddwwddmmg",
    "gmmdd..ddmmg","gkk......kkg","..g......g..","............"
  ];
  const PAL_BONUS_HELMET = { w: "#ffffff", g: "#b8c8e8", m: "#6880a8", d: "#384868", k: "#1c2438" };

  const ICON_BONUS_BOMB = [
    ".....rr..yy.","....rkkryy..","....k..kk...","...kggggk...",
    "..kggwwggk..",".kgkggkgkgk.",".kggwgggggk.",".kgkggkgkgk.",
    ".kggggggggk.","..kgkggkgk..","...kkkkkk...","............"
  ];
  const PAL_BONUS_BOMB = { k: "#20242c", g: "#6c7888", w: "#c8d8f0", r: "#e83820", y: "#fcfc74" };

  const ICON_BONUS_CLOCK = [
    "..yy....yy..",".yyyy..yyyy.","...kwwwwk...","..kwkwwkwk..",
    ".kwwkwwkwwk.",".kwwwkkwwwk.",".kwwwwkwwwk.",".kwwwwwkwwk.",
    "..kwwwwwwk..","...kkkkkk...","..yy....yy..","............"
  ];
  const PAL_BONUS_CLOCK = { y: "#f8b420", w: "#ffffff", k: "#3c2410" };

  const ICON_BONUS_SHOVEL = [
    "........kkk.",".......kwwk.","......kkkwk.",".....kwwkk..",
    "....kwwk....","...kwwk.....","..kggg......",".kgssgg.....",
    ".kgsggg.....",".kgggg......",".kggg.......","..kk........"
  ];
  const PAL_BONUS_SHOVEL = { k: "#202028", w: "#e8a84c", g: "#98a4b8", s: "#f0f4ff" };

  const ICON_BONUS_LIFE = [
    ".....ww.....",".....yy.....","..k..yy..k..",".kdk.yy.kdk.",
    ".kydkyykdyk.",".kydyyyykdk.",".kykyssykyk.",".kydyyyykdk.",
    ".kydyyyykdk.",".kdkddddkdk.","..k......k..","............"
  ];
  const PAL_BONUS_LIFE = { k: "#4c2400", d: "#b06000", y: "#f8b820", s: "#fcfc74", w: "#ffffff" };

  const BONUS_SPRITES = {
    star:   makeRetroBonus(ICON_BONUS_STAR,   PAL_BONUS_STAR,   false),
    shield: makeRetroBonus(ICON_BONUS_HELMET, PAL_BONUS_HELMET, false),
    bomb:   makeRetroBonus(ICON_BONUS_BOMB,   PAL_BONUS_BOMB,   false),
    clock:  makeRetroBonus(ICON_BONUS_CLOCK,  PAL_BONUS_CLOCK,  false),
    shovel: makeRetroBonus(ICON_BONUS_SHOVEL, PAL_BONUS_SHOVEL, false),
    life:   makeRetroBonus(ICON_BONUS_LIFE,   PAL_BONUS_LIFE,   false)
  };

  const BONUS_SPRITES_ALT = {
    star:   makeRetroBonus(ICON_BONUS_STAR,   PAL_BONUS_STAR,   true),
    shield: makeRetroBonus(ICON_BONUS_HELMET, PAL_BONUS_HELMET, true),
    bomb:   makeRetroBonus(ICON_BONUS_BOMB,   PAL_BONUS_BOMB,   true),
    clock:  makeRetroBonus(ICON_BONUS_CLOCK,  PAL_BONUS_CLOCK,  true),
    shovel: makeRetroBonus(ICON_BONUS_SHOVEL, PAL_BONUS_SHOVEL, true),
    life:   makeRetroBonus(ICON_BONUS_LIFE,   PAL_BONUS_LIFE,   true)
  };

  // -------------------------------------------------------------------------
  // 9. МИНИ-СИЛУЭТЫ ТАНКОВ ДЛЯ HUD (8x8 И 10x10) И ФЛАГ
  // -------------------------------------------------------------------------
  const ICON_ENEMY = buildSprite([
    "...ll...",".k.lm.k.",".kmmmmk.",".kmlmmk.",
    ".kmmmmk.",".kmdmmk.",".k.dd.k.","........"
  ], { k: "#101014", d: "#24242c", m: "#383844", l: "#5c5c6c" }, 0);

  const ICON_ENEMY_10 = buildSprite([
    "....ll....","....mm....",".kk.mm.kk.",".kdmmmmkd.",
    ".kdmllmkk.",".kdmlmmkd.",".kdmmmmkd.",".kmdmmmkk.",
    ".kk.dd.kk.",".........."
  ], { k: "#0c0c10", d: "#202028", m: "#383844", l: "#646474" }, 0);

  const ICON_PLAYER_LIFE = TANK_COLORS.map(function (c) {
    return buildSprite([
      "...ss...",".k.lm.k.",".kmmmmk.",".kmlmmk.",
      ".kmmmmk.",".kmdmmk.",".k.dd.k.","........"
    ], c.pal, 0);
  });

  const ICON_PLAYER_LIFE_10 = TANK_COLORS.map(function (c) {
    return buildSprite([
      "....ss....","....lm....",".kk.lm.kk.",".kdmmmmkd.",
      ".kdmllmkk.",".kdmsmmkd.",".kdmmmmkd.",".kmdmmmkk.",
      ".kk.dd.kk.",".........."
    ], c.pal, 0);
  });

  const ICON_FLAG = buildSprite([
    "kk..............","kkrrrrrrr.......","kkrrrwrrrrr.....","kkrrrrrrrrrrr...",
    "kkrrrwrrrrrrrr..","kkrrrrrrrrrrr...","kkrrrrrrrrr.....","kkrrrrrrr.......",
    "kkrrrrr.........","kk..............","kk..............","kk..............",
    "kk..............","kkkkkk..........","kkkkkkkk........","................"
  ], { k: "#141418", r: "#e03818", w: "#fcfc74" }, 0);

  // -------------------------------------------------------------------------
  // 10. ПИКСЕЛЬНЫЙ ШРИФТ 5x7
  // -------------------------------------------------------------------------
  const FONT5 = {
    "0": ["01110","10001","10011","10101","11001","10001","01110"],
    "1": ["00100","01100","00100","00100","00100","00100","01110"],
    "2": ["01110","10001","00001","00110","01000","10000","11111"],
    "3": ["11110","00001","00001","01110","00001","00001","11110"],
    "4": ["00010","00110","01010","10010","11111","00010","00010"],
    "5": ["11111","10000","10000","11110","00001","00001","11110"],
    "6": ["01110","10000","10000","11110","10001","10001","01110"],
    "7": ["11111","00001","00010","00100","01000","01000","01000"],
    "8": ["01110","10001","10001","01110","10001","10001","01110"],
    "9": ["01110","10001","10001","01111","00001","00001","01110"],
    "A": ["01110","10001","10001","11111","10001","10001","10001"],
    "B": ["11110","10001","10001","11110","10001","10001","11110"],
    "C": ["01110","10001","10000","10000","10000","10001","01110"],
    "D": ["11110","10001","10001","10001","10001","10001","11110"],
    "E": ["11111","10000","10000","11110","10000","10000","11111"],
    "F": ["11111","10000","10000","11110","10000","10000","10000"],
    "G": ["01110","10001","10000","10111","10001","10001","01110"],
    "H": ["10001","10001","10001","11111","10001","10001","10001"],
    "I": ["01110","00100","00100","00100","00100","00100","01110"],
    "J": ["00111","00010","00010","00010","10010","10010","01100"],
    "K": ["10001","10010","10100","11000","10100","10010","10001"],
    "L": ["10000","10000","10000","10000","10000","10000","11111"],
    "M": ["10001","11011","10101","10101","10001","10001","10001"],
    "N": ["10001","11001","10101","10011","10001","10001","10001"],
    "O": ["01110","10001","10001","10001","10001","10001","01110"],
    "P": ["11110","10001","10001","11110","10000","10000","10000"],
    "Q": ["01110","10001","10001","10001","10101","10010","01101"],
    "R": ["11110","10001","10001","11110","10100","10010","10001"],
    "S": ["01111","10000","10000","01110","00001","00001","11110"],
    "T": ["11111","00100","00100","00100","00100","00100","00100"],
    "U": ["10001","10001","10001","10001","10001","10001","01110"],
    "V": ["10001","10001","10001","10001","10001","01010","00100"],
    "W": ["10001","10001","10001","10101","10101","11011","10001"],
    "X": ["10001","10001","01010","00100","01010","10001","10001"],
    "Y": ["10001","10001","01010","00100","00100","00100","00100"],
    "Z": ["11111","00001","00010","00100","01000","10000","11111"],
    "-": ["00000","00000","00000","11111","00000","00000","00000"],
    "+": ["00000","00100","00100","11111","00100","00100","00000"],
    ":": ["00000","00100","00100","00000","00100","00100","00000"],
    "!": ["00100","00100","00100","00100","00100","00000","00100"],
    ".": ["00000","00000","00000","00000","00000","01100","01100"],
    "/": ["00001","00010","00010","00100","01000","01000","10000"],
    "*": ["00100","10101","01110","11111","01110","10101","00100"],
    " ": ["00000","00000","00000","00000","00000","00000","00000"]
  };

  function drawPixelText(targetCtx, text, x, y, color, scale) {
    disableSmoothing(targetCtx);
    const s = Math.max(1, Math.floor(scale || 1));
    const str = String(text).toUpperCase();
    targetCtx.fillStyle = color;
    let cx = Math.floor(x);
    const cy = Math.floor(y);
    for (let i = 0; i < str.length; i++) {
      const glyph = FONT5[str[i]] || FONT5[" "];
      for (let r = 0; r < 7; r++) {
        const row = glyph[r];
        for (let c = 0; c < 5; c++) {
          if (row[c] === "1") targetCtx.fillRect(cx + c * s, cy + r * s, s, s);
        }
      }
      cx += 6 * s;
    }
  }

  function pixelTextWidth(text, scale) {
    const s = Math.max(1, Math.floor(scale || 1));
    const str = String(text);
    return str.length ? (str.length * 6 - 1) * s : 0;
  }

  // -------------------------------------------------------------------------
  // 11. СБОРКА И ЭКСПОРТ В window
  // -------------------------------------------------------------------------
  const PLAYER_TIERS = [
    { rows: PLAYER_T0, lt: [1, 2, 3],    rt: [12, 13, 14],     r0: 2, r1: 14 },
    { rows: PLAYER_T1, lt: [1, 2, 3],    rt: [12, 13, 14],     r0: 2, r1: 14 },
    { rows: PLAYER_T2, lt: [1, 2, 3],    rt: [12, 13, 14],     r0: 2, r1: 14 },
    { rows: PLAYER_T3, lt: [0, 1, 2, 3], rt: [12, 13, 14, 15], r0: 2, r1: 14 }
  ];

  const playersSprites = TANK_COLORS.map(function (c) {
    return PLAYER_TIERS.map(function (t) {
      return buildTankSet(t.rows, c.pal, t.lt, t.rt, t.r0, t.r1);
    });
  });

  const enemySprites = {
    basic: buildTankSet(ENEMY_BASIC, PAL_ENEMY_SILVER, [1, 2, 3],    [12, 13, 14],     2, 14),
    fast:  buildTankSet(ENEMY_FAST,  PAL_ENEMY_SILVER, [1, 2, 3],    [12, 13, 14],     5, 14),
    rapid: buildTankSet(ENEMY_RAPID, PAL_ENEMY_SILVER, [1, 2, 3],    [12, 13, 14],     2, 14),
    heavy: PAL_ENEMY_HEAVY.map(function (pal) {
      return buildTankSet(ENEMY_HEAVY, pal, [0, 1, 2, 3], [12, 13, 14, 15], 2, 14);
    }),
    flash: {
      basic: buildTankSet(ENEMY_BASIC, PAL_ENEMY_FLASH_RED, [1, 2, 3],    [12, 13, 14],     2, 14),
      fast:  buildTankSet(ENEMY_FAST,  PAL_ENEMY_FLASH_RED, [1, 2, 3],    [12, 13, 14],     5, 14),
      rapid: buildTankSet(ENEMY_RAPID, PAL_ENEMY_FLASH_RED, [1, 2, 3],    [12, 13, 14],     2, 14),
      heavy: buildTankSet(ENEMY_HEAVY, PAL_ENEMY_FLASH_RED, [0, 1, 2, 3], [12, 13, 14, 15], 2, 14)
    },
    flashAlt: {
      basic: buildTankSet(ENEMY_BASIC, PAL_ENEMY_FLASH_MAG, [1, 2, 3],    [12, 13, 14],     2, 14),
      fast:  buildTankSet(ENEMY_FAST,  PAL_ENEMY_FLASH_MAG, [1, 2, 3],    [12, 13, 14],     5, 14),
      rapid: buildTankSet(ENEMY_RAPID, PAL_ENEMY_FLASH_MAG, [1, 2, 3],    [12, 13, 14],     2, 14),
      heavy: buildTankSet(ENEMY_HEAVY, PAL_ENEMY_FLASH_MAG, [0, 1, 2, 3], [12, 13, 14, 15], 2, 14)
    },
    hitWhite: buildTankSet(ENEMY_HEAVY, PAL_HIT_WHITE, [0, 1, 2, 3], [12, 13, 14, 15], 2, 14)
  };

  function getEnemySprite(type, hp, frame, dir, isBonus, animTime, hitFlash) {
    if (hitFlash > 0) return enemySprites.hitWhite[frame][dir];
    if (isBonus) {
      const phase = Math.floor((animTime || 0) * 10) % 3;
      if (phase === 0) return enemySprites.flash[type][frame][dir];
      if (phase === 1) return enemySprites.flashAlt[type][frame][dir];
    }
    if (type === "heavy") {
      return enemySprites.heavy[Math.max(0, Math.min(3, hp - 1))][frame][dir];
    }
    return enemySprites[type][frame][dir];
  }

  const SPR = {
    players: playersSprites,
    enemies: enemySprites,
    getEnemySprite: getEnemySprite,
    disableSmoothing: disableSmoothing,
    brickCells: BRICK_CELLS,
    brickFull: BRICK_FULL,
    steelSub: STEEL_SUB,
    steelFull: STEEL_FULL,
    water: WATER_FRAMES,
    bush: BUSH_TILE,
    ice: ICE_TILE,
    eagleAlive: EAGLE_ALIVE,
    eagleDead: EAGLE_DEAD,
    spawnStar: SPAWN_STAR,
    expSmall: EXP_SMALL,
    expBig: EXP_BIG,
    bullets: BULLETS,
    bonuses: BONUS_SPRITES,
    bonusesAlt: BONUS_SPRITES_ALT,
    icons: {
      enemy: ICON_ENEMY,
      enemy10: ICON_ENEMY_10,
      flag: ICON_FLAG,
      playerLife: ICON_PLAYER_LIFE,
      playerLife10: ICON_PLAYER_LIFE_10
    }
  };

  window.TANK_COLORS = TANK_COLORS;
  window.FONT5 = FONT5;
  window.drawPixelText = drawPixelText;
  window.pixelTextWidth = pixelTextWidth;
  window.SPR = SPR;
})();
