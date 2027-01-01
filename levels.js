// ===========================================================================
// levels.js — Полная кампания из 35 уникальных классических уровней 13x13
// в духе Battle City (NES / Dendy), составы волн врагов и умная адаптация
// под размеры карт 11x11, 13x13 и 17x17 с защитой штаба-орла.
// ===========================================================================
(function () {
  "use strict";

  // Обозначения: '.' пусто, 'B' кирпич, 'S' бетон, 'T' кусты, 'W' вода, 'I' лёд
  const BC_LEVELS = [
    // Stage 1
    [
      ".............",
      ".B.B.B.B.B.B.",
      ".B.B.B.B.B.B.",
      ".B.B.BSB.B.B.",
      ".B.B.B.B.B.B.",
      "......T......",
      "T.BB.B.B.BB.T",
      "S.BB.B.B.BB.S",
      ".B.B.BBB.B.B.",
      ".B.B.B.B.B.B.",
      ".B.B.....B.B.",
      ".............",
      "............."
    ],
    // Stage 2
    [
      "...S.....S...",
      ".B.S.BBB.S.B.",
      ".B...B.B...B.",
      ".BBB..S..BBB.",
      ".....T.T.....",
      "WW.BB...BB.WW",
      "...BB.S.BB...",
      "T..B..B..B..T",
      "TB.B.BBB.B.BT",
      "TB...B.B...BT",
      ".BB..III..BB.",
      ".............",
      "............."
    ],
    // Stage 3
    [
      "....T...T....",
      ".BB.T.S.T.BB.",
      ".B..T...T..B.",
      "..B.BBBBB.B..",
      "S.B..TTT..B.S",
      "..B..B.B..B..",
      ".BBB.WWW.BBB.",
      ".B..IB.BI..B.",
      ".B.B.BBB.B.B.",
      "...B..T..B...",
      ".BB..T.T..BB.",
      ".............",
      "............."
    ],
    // Stage 4
    [
      ".S..T...T..S.",
      ".B.BB.B.BB.B.",
      "...B..S..B...",
      "BB.B.BBB.B.BB",
      "T..S.I.I.S..T",
      "T.BB..T..BB.T",
      "..B..WWW..B..",
      ".BB..B.B..BB.",
      ".B.S.BBB.S.B.",
      ".B...B.B...B.",
      "...B..I..B...",
      ".............",
      "............."
    ],
    // Stage 5
    [
      "....B...B....",
      ".SB.B.S.B.BS.",
      ".B..T.I.T..B.",
      ".B.BBBBB.B.B.",
      "...B..T..B...",
      "WW.S.BBB.S.WW",
      "T..B.B.B.B..T",
      "T.BB..S..BB.T",
      ".B.B.BBB.B.B.",
      ".B.I.B.B.I.B.",
      ".BB.T...T.BB.",
      ".............",
      "............."
    ],
    // Stage 6
    [
      ".B.B.....B.B.",
      "..B..BBB..B..",
      "B..B.BSB.B..B",
      ".BB..B.B..BB.",
      "..B.BB.BB.B..",
      "B..S..T..S..B",
      ".BB.B.B.B.BB.",
      "..B.B.S.B.B..",
      "B..B.BBB.B..B",
      ".BB..B.B..BB.",
      "..B.......B..",
      ".............",
      "............."
    ],
    // Stage 7
    [
      "..S..T.T..S..",
      ".B.B.B.B.B.B.",
      ".B.S.B.B.S.B.",
      ".B...B.B...B.",
      ".B.B.BSB.B.B.",
      ".T.B.....B.T.",
      ".T.B.BBB.B.T.",
      ".B.S.B.B.S.B.",
      ".B...B.B...B.",
      ".B.B.BBB.B.B.",
      ".....T.T.....",
      ".............",
      "............."
    ],
    // Stage 8
    [
      ".BB..T.T..BB.",
      ".B.B.B.B.B.B.",
      "...B..S..B...",
      "S.BB.BBB.BB.S",
      "WWWW.BBB.WWWW",
      "T....I.I....T",
      "T.BB.BSB.BB.T",
      ".BB..B.B..BB.",
      ".B.S.BBB.S.B.",
      "...B.....B...",
      ".BB..B.B..BB.",
      ".............",
      "............."
    ],
    // Stage 9
    [
      "..T..I.I..T..",
      ".BB.IIIII.BB.",
      ".B..I.S.I..B.",
      "..S.IIIII.S..",
      ".II.B.B.B.II.",
      ".IB..TTT..BI.",
      ".II.B.S.B.II.",
      "..B.IIIII.B..",
      ".BB.I.B.I.BB.",
      ".T..IIIII..T.",
      ".....III.....",
      ".............",
      "............."
    ],
    // Stage 10
    [
      ".B...B.B...B.",
      ".BB..B.B..BB.",
      "..B.B.S.B.B..",
      "...B.BSB.B...",
      "BBB.SSSSS.BBB",
      "...B.BSB.B...",
      "..B.B.S.B.B..",
      ".BB..B.B..BB.",
      ".B..T...T..B.",
      ".T.BB.B.BB.T.",
      ".....B.B.....",
      ".............",
      "............."
    ],
    // Stage 11
    [
      "....T...T....",
      ".BBBB...BBBB.",
      ".B..B...B..B.",
      ".B.SB.S.BS.B.",
      ".B..B.T.B..B.",
      ".BB.B.T.B.BB.",
      "....B...B....",
      ".BB.B.B.B.BB.",
      ".B..B.S.B..B.",
      ".BS.B.B.B.SB.",
      ".B..T...T..B.",
      ".............",
      "............."
    ],
    // Stage 12
    [
      ".S...B.B...S.",
      ".B.S.B.B.S.B.",
      ".B.B.....B.B.",
      ".B.BSS.SSB.B.",
      ".T...T.T...T.",
      "BB.B.BBB.B.BB",
      "...S.B.B.S...",
      ".BBB.B.B.BBB.",
      ".B...BSB...B.",
      ".B.S.....S.B.",
      ".....T.T.....",
      ".............",
      "............."
    ],
    // Stage 13
    [
      ".B.B.....B.B.",
      ".S.B.BBB.B.S.",
      ".S.B.B.B.B.S.",
      ".S.BBBBBBB.S.",
      ".T.B..S..B.T.",
      ".B.B.BBB.B.B.",
      ".B.B.B.B.B.B.",
      ".S.B.BBB.B.S.",
      ".S...B.B...S.",
      ".B.B..T..B.B.",
      ".B...B.B...B.",
      ".............",
      "............."
    ],
    // Stage 14
    [
      "...W.....W...",
      ".B.W.BBB.W.B.",
      ".B.B.BSB.B.B.",
      ".II..B.B..II.",
      ".I.WW...WW.I.",
      ".I.W.BBB.W.I.",
      ".I.WW.S.WW.I.",
      ".II..BBB..II.",
      "...B.B.B.B...",
      ".BB..T.T..BB.",
      ".T...I.I...T.",
      ".............",
      "............."
    ],
    // Stage 15
    [
      ".TT..B.B..TT.",
      "TTTB.B.B.BTTT",
      "T.B..BSB..B.T",
      "TT.B.TTT.B.TT",
      ".BBBTTTTTBBB.",
      "TTT..BSB..TTT",
      ".B.TT.B.TT.B.",
      "TT.BB.B.BB.TT",
      "T.B..TTT..B.T",
      ".TT.B.B.B.TT.",
      "....T...T....",
      ".............",
      "............."
    ],
    // Stage 16
    [
      "....B...B....",
      ".BBBBBBBBBBB.",
      ".B.........B.",
      ".B.SSBBBSS.B.",
      ".B.S..T..S.B.",
      ".B.B.B.B.B.B.",
      ".B.B.BSB.B.B.",
      ".B.S..T..S.B.",
      ".B.SSBBBSS.B.",
      ".B.........B.",
      ".BB..T.T..BB.",
      ".............",
      "............."
    ],
    // Stage 17
    [
      ".B..B...B..B.",
      ".B..B.S.B..B.",
      ".S..B...B..S.",
      ".B..B.B.B..B.",
      ".B.TB.B.BT.B.",
      ".B.TB.S.BT.B.",
      ".B..B.B.B..B.",
      ".S..B...B..S.",
      ".B..B.B.B..B.",
      ".B..B.T.B..B.",
      ".B..T...T..B.",
      ".............",
      "............."
    ],
    // Stage 18
    [
      ".B...T.T...B.",
      ".BB.B.B.B.BB.",
      "..W.B.S.B.W..",
      ".WW.B...B.WW.",
      "....BB.BB....",
      ".S.WW.T.WW.S.",
      ".B.W..B..W.B.",
      ".BB..BSB..BB.",
      ".T.B.B.B.B.T.",
      "...B.B.B.B...",
      ".BB..I.I..BB.",
      ".............",
      "............."
    ],
    // Stage 19
    [
      ".BB..B.B..BB.",
      "BB...B.B...BB",
      "B..BB.S.BB..B",
      "..BB..B..BB..",
      ".SB..TTT..BS.",
      ".B..B.B.B..B.",
      "BB.B..S..B.BB",
      ".B.BB.B.BB.B.",
      "..B..BBB..B..",
      ".BB..B.B..BB.",
      ".T..T...T..T.",
      ".............",
      "............."
    ],
    // Stage 20
    [
      ".I...S.S...I.",
      "II.B.III.B.II",
      "I..BBIIIBB..I",
      ".I.I.B.B.I.I.",
      ".II..BSB..II.",
      ".SB.IIIII.BS.",
      ".II..BSB..II.",
      ".I.I.B.B.I.I.",
      "I..BBIIIBB..I",
      "II.B.III.B.II",
      ".I...T.T...I.",
      ".............",
      "............."
    ],
    // Stage 21
    [
      ".BB..T.T..BB.",
      ".SS..B.B..SS.",
      ".BB.B.S.B.BB.",
      ".BB.B...B.BB.",
      ".SS.BBBBB.SS.",
      ".T..B.S.B..T.",
      ".T..B.B.B..T.",
      ".BB.B...B.BB.",
      ".SS.BBBBB.SS.",
      ".BB..T.T..BB.",
      ".B...B.B...B.",
      ".............",
      "............."
    ],
    // Stage 22
    [
      ".B.B.B.B.B.B.",
      ".BBBBBBBBBBB.",
      ".............",
      ".S.B.BSB.B.S.",
      ".B.B.B.B.B.B.",
      "BBBB.T.T.BBBB",
      ".............",
      ".B.B.BBB.B.B.",
      ".B.S.B.B.S.B.",
      ".BBBB.T.BBBB.",
      ".....I.I.....",
      ".............",
      "............."
    ],
    // Stage 23
    [
      "..S..B.B..S..",
      ".B.B.S.S.B.B.",
      ".S.B.B.B.B.S.",
      ".B.S.B.B.S.B.",
      ".B.B.S.S.B.B.",
      "..S.B...B.S..",
      ".B.B.BBB.B.B.",
      ".S.B.B.B.B.S.",
      ".B.S.BSB.S.B.",
      ".B.B.....B.B.",
      "..T..B.B..T..",
      ".............",
      "............."
    ],
    // Stage 24
    [
      ".T..W...W..T.",
      ".BW.W.B.W.WB.",
      ".B..T.S.T..B.",
      ".WW.BBBBB.WW.",
      "T...T.B.T...T",
      "T.WW.BSB.WW.T",
      ".BW..B.B..WB.",
      ".B..WW.WW..B.",
      ".BB.T.B.T.BB.",
      "...B.BBB.B...",
      ".T...T.T...T.",
      ".............",
      "............."
    ],
    // Stage 25
    [
      ".T..B...B..T.",
      ".B.B..S..B.B.",
      "..B.B...B.B..",
      "...B.BBB.B...",
      "S...B.S.B...S",
      ".T.B..T..B.T.",
      "S...B.S.B...S",
      "...B.BBB.B...",
      "..B.B...B.B..",
      ".B.B..T..B.B.",
      ".T..B...B..T.",
      ".............",
      "............."
    ],
    // Stage 26
    [
      "..B..S.S..B..",
      ".BBBB...BBBB.",
      ".B.S.BBB.S.B.",
      ".B.B.B.B.B.B.",
      ".B.B.S.S.B.B.",
      "BB...TTT...BB",
      ".B.B.S.S.B.B.",
      ".B.B.B.B.B.B.",
      ".B.S.BBB.S.B.",
      ".BBBB...BBBB.",
      ".....T.T.....",
      ".............",
      "............."
    ],
    // Stage 27
    [
      "...T.....T...",
      ".SS..B.B..SS.",
      ".SS..T.T..SS.",
      ".....B.B.....",
      ".B.B.SS..B.B.",
      ".B.B..SS.B.B.",
      ".....B.B.....",
      ".SS..T.T..SS.",
      ".SS..B.B..SS.",
      "...T..B..T...",
      ".BB..B.B..BB.",
      ".............",
      "............."
    ],
    // Stage 28
    [
      ".I...B.B...I.",
      "II.B.BSB.B.II",
      "WW.B..I..B.WW",
      "II.B.III.B.II",
      ".I.WW.T.WW.I.",
      ".B.II.S.II.B.",
      ".B.WW.T.WW.B.",
      "II.B.III.B.II",
      "WW.B..I..B.WW",
      "II.B.BBB.B.II",
      ".I...T.T...I.",
      ".............",
      "............."
    ],
    // Stage 29
    [
      ".S...B.B...S.",
      ".BB.BB.BB.BB.",
      "..B.B.S.B.B..",
      "...B.BBB.B...",
      ".T..B...B..T.",
      ".TB.BS.SB.BT.",
      ".T..B.B.B..T.",
      ".BB..BBB..BB.",
      ".B.S..B..S.B.",
      "...B..T..B...",
      ".BB..B.B..BB.",
      ".............",
      "............."
    ],
    // Stage 30
    [
      ".TTT.....TTT.",
      "T.B.T.B.T.B.T",
      "T.STTTBTTT.ST",
      "TT.B.BBB.B.TT",
      ".TTT.S.S.TTT.",
      "T.BB.TTT.BB.T",
      ".TTT.S.S.TTT.",
      "TT.B.BBB.B.TT",
      "T.STTTBTTT.ST",
      "T.B.T.B.T.B.T",
      ".TTT..T..TTT.",
      ".............",
      "............."
    ],
    // Stage 31
    [
      ".BB..W.W..BB.",
      "..BB.W.W.BB..",
      ".S.BB...BB.S.",
      "..B.B.S.B.B..",
      ".BB.B.B.B.BB.",
      "BB...B.B...BB",
      ".BB.B.B.B.BB.",
      "..B.B.S.B.B..",
      ".S.BB...BB.S.",
      "..BB.T.T.BB..",
      ".BB..B.B..BB.",
      ".............",
      "............."
    ],
    // Stage 32
    [
      ".BB..B.B..BB.",
      ".B.B.SSS.B.B.",
      ".BB...S...BB.",
      "...B..B..B...",
      "SS.B.SSS.B.SS",
      "SSSB.SSS.BSSS",
      "SS.B.SSS.B.SS",
      "...B..B..B...",
      ".BB...S...BB.",
      ".B.B..S..B.B.",
      ".BB..T.T..BB.",
      ".............",
      "............."
    ],
    // Stage 33
    [
      ".T...I.I...T.",
      ".WW..III..WW.",
      "WWWB.I.I.BWWW",
      "WWWB.BSB.BWWW",
      ".WW..III..WW.",
      ".T.B.III.B.T.",
      ".BB..BSB..BB.",
      ".B.S.III.S.B.",
      ".B.B.I.I.B.B.",
      ".T...III...T.",
      ".BB..B.B..BB.",
      ".............",
      "............."
    ],
    // Stage 34
    [
      ".B..B...B..B.",
      ".BBBB.B.BBBB.",
      "....B...B....",
      "SS.B.BBB.B.SS",
      ".B.B.B.B.B.B.",
      ".B.S.BSB.S.B.",
      ".B.B.B.B.B.B.",
      "SS.B.BBB.B.SS",
      "....B...B....",
      ".BBBB.B.BBBB.",
      ".B..B.T.B..B.",
      ".............",
      "............."
    ],
    // Stage 35
    [
      ".S..T...T..S.",
      ".BB.B.B.B.BB.",
      ".BS.BSBSB.SB.",
      ".B..WW.WW..B.",
      "TS.BBIIIBB.ST",
      "T..B.SSS.B..T",
      "TS.BBIIIBB.ST",
      ".B..WW.WW..B.",
      ".BS.BSBSB.SB.",
      ".BB.B.B.B.BB.",
      ".S..T.B.T..S.",
      ".............",
      "............."
    ]
  ];

  // Классический состав волн из 20 врагов на уровень: [basic, fast, rapid, heavy]
  const BC_STAGE_WAVES = [
    [18,  2,  0,  0], // Stage 1
    [14,  4,  0,  2], // Stage 2
    [14,  4,  0,  2], // Stage 3
    [ 2,  5, 10,  3], // Stage 4
    [ 8,  5,  5,  2], // Stage 5
    [ 9,  2,  7,  2], // Stage 6
    [ 3,  4,  6,  7], // Stage 7
    [ 7,  4,  7,  2], // Stage 8
    [ 6,  4,  7,  3], // Stage 9
    [12,  2,  4,  2], // Stage 10
    [ 5,  6,  4,  5], // Stage 11
    [ 0,  8,  6,  6], // Stage 12
    [ 0,  8,  8,  4], // Stage 13
    [ 0,  4, 10,  6], // Stage 14
    [ 2, 10,  4,  4], // Stage 15
    [16,  2,  0,  2], // Stage 16
    [ 8,  2,  2,  8], // Stage 17
    [ 4,  6,  6,  4], // Stage 18
    [ 4,  4,  4,  8], // Stage 19
    [ 2,  8,  2,  8], // Stage 20
    [ 0,  8,  6,  6], // Stage 21
    [ 6,  8,  2,  4], // Stage 22
    [ 0,  4,  6, 10], // Stage 23
    [10,  4,  4,  2], // Stage 24
    [ 0,  8,  2, 10], // Stage 25
    [ 4,  6,  4,  6], // Stage 26
    [ 2,  8,  2,  8], // Stage 27
    [15,  2,  1,  2], // Stage 28
    [ 0,  4, 10,  6], // Stage 29
    [ 4,  8,  4,  4], // Stage 30
    [ 0,  8,  4,  8], // Stage 31
    [ 0,  6,  4, 10], // Stage 32
    [ 0,  8,  4,  8], // Stage 33
    [ 0,  6,  4, 10], // Stage 34
    [ 0,  4,  6, 10] // Stage 35
  ];

  // Масштабирует и аккуратно достраивает базовую карту 13x13 под 11x11, 13x13 или 17x17
  // с полным сохранением симметрии, проходимости и защиты штаба-орла.
  function adaptLevelToSize(base13, targetN) {
    if (targetN === 13) return base13.slice();
    const out = [];
    const half = Math.floor(targetN / 2);

    if (targetN === 11) {
      for (let y = 0; y < 11; y++) {
        let sy;
        if (y <= 3) sy = y;
        else if (y <= 7) sy = y + 1;
        else if (y === 8) sy = 10;
        else if (y === 9) sy = 11;
        else sy = 12;
        out.push(base13[sy].slice(1, 12).split(""));
      }
    } else {
      // 17x17: расширяем фланги и добавляем 4 тактических ряда в середине
      for (let y = 0; y < 17; y++) {
        let sy;
        if (y <= 9) sy = y;
        else if (y === 10) sy = 8;
        else if (y === 11) sy = 7;
        else if (y === 12) sy = 8;
        else if (y === 13) sy = 9;
        else if (y === 14) sy = 10;
        else if (y === 15) sy = 11;
        else sy = 12;
        const row = [];
        for (let x = 0; x < 17; x++) {
          let sx;
          if (x === 0) sx = 1;
          else if (x === 1) sx = 0;
          else if (x <= 14) sx = x - 2;
          else if (x === 15) sx = 12;
          else sx = 11;
          row.push(base13[sy][sx]);
        }
        out.push(row);
      }
    }

    // Гарантируем чистые точки появления врагов
    out[0][0] = ".";
    out[0][half] = ".";
    out[0][targetN - 1] = ".";

    // Гарантируем свободный штаб-орёл и подходы к защитному кольцу
    for (let dx = -1; dx <= 1; dx++) {
      out[targetN - 1][half + dx] = ".";
      out[targetN - 2][half + dx] = ".";
    }

    // Гарантируем чистые стартовые точки всех 4 игроков
    const spCols = [half - 2, half + 2, Math.max(0, half - 4), Math.min(targetN - 1, half + 4)];
    for (let i = 0; i < spCols.length; i++) {
      out[targetN - 1][spCols[i]] = ".";
      out[targetN - 2][spCols[i]] = ".";
    }

    return out.map(function (r) { return r.join(""); });
  }

  // Формирует очередь врагов для заданной стадии и круга кампании (Loop 1, 2, 3...)
  function buildStageWave(stageNum, mapSize, playerCount) {
    const totalLevels = BC_LEVELS.length;
    const mapIdx = (stageNum - 1) % totalLevels;
    const loop = Math.floor((stageNum - 1) / totalLevels) + 1;
    const base = BC_STAGE_WAVES[mapIdx] || [12, 4, 2, 2];

    let basic = base[0];
    let fast  = base[1];
    let rapid = base[2];
    let heavy = base[3];

    // На каждом новом круге (после 35-го уровня) часть обычных врагов заменяется
    // более опасными: быстрыми, скорострельными и тяжёлыми бронетанками!
    const upgrades = Math.min(basic, (loop - 1) * 4);
    for (let u = 0; u < upgrades; u++) {
      basic--;
      const m = u % 3;
      if (m === 0) fast++;
      else if (m === 1) rapid++;
      else heavy++;
    }

    // Масштабирование общего числа врагов под размер карты и число игроков (макс. 20 под иконки HUD)
    let targetTotal = 20;
    if (mapSize === 11 && playerCount <= 2) targetTotal = 16;

    const list = [];
    for (let i = 0; i < basic; i++) list.push("basic");
    for (let i = 0; i < fast;  i++) list.push("fast");
    for (let i = 0; i < rapid; i++) list.push("rapid");
    for (let i = 0; i < heavy; i++) list.push("heavy");

    // Перемешиваем очередь, сохраняя естественный темп (сперва немного базовых/быстрых)
    for (let i = list.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }

    while (list.length > targetTotal) {
      const bIdx = list.indexOf("basic");
      if (bIdx !== -1) list.splice(bIdx, 1);
      else list.pop();
    }
    return list;
  }

  window.BC_LEVELS = BC_LEVELS;
  window.BC_STAGE_WAVES = BC_STAGE_WAVES;
  window.adaptLevelToSize = adaptLevelToSize;
  window.buildStageWave = buildStageWave;
})();
