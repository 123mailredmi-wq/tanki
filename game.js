// ===========================================================================
// game.js — Движок «Танчики» (Battle City — NES / Dendy 1985)
// Чистое 8-битное меню: кирпичный логотип из SPR.brickFull, танчик-курсор
// из SPR.players[0][0][frame][1], живая битва ботов на фоне.
// Оптимизация под PS4 (OrbisWeb): кэш слоёв, пулы объектов, Nearest Neighbor.
// ===========================================================================
(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // 1. КОНСТАНТЫ И НАСТРОЙКИ
  // -------------------------------------------------------------------------
  const FX = 16;
  const FY = 8;
  const HUD_W = 56;
  const BOTTOM_PAD = 8;
  const CELL_PX = 4;
  const TANK_SIZE = 16;

  let MACRO_N = 13;
  let SUB_N = 26;
  let CELL_N = 52;
  let FIELD_PX = 208;
  let CANVAS_W = FX + FIELD_PX + HUD_W;
  let CANVAS_H = FY + FIELD_PX + BOTTOM_PAD;
  let eagleMacroX = 6;
  let eagleMacroY = 12;
  let EAGLE_TX = 96;
  let EAGLE_TY = 192;
  let ENEMY_SPAWNS = [];
  let PLAYER_SPAWNS = [];

  const DIR_UP = 0, DIR_RIGHT = 1, DIR_DOWN = 2, DIR_LEFT = 3;
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];

  const C_EMPTY = 0;
  const C_BRICK = 1;
  const C_STEEL = 2;
  const C_BUSH  = 3;
  const C_WATER = 4;
  const C_EAGLE = 5;
  const C_ICE   = 6;

  const SETTINGS_DEF = [
    { key: "aiLevel",      values: ["normal", "smart", "hardcore"], labels: ["ОБЫЧНЫЙ", "УМНЫЙ", "ХАРДКОР"] },
    { key: "enemySpeed",   values: ["slow", "normal", "fast"],      labels: ["МЕДЛЕННО", "НОРМА", "БЫСТРО"] },
    { key: "bulletSpeed",  values: ["slow", "normal", "fast"],      labels: ["МЕДЛЕННО", "НОРМА", "БЫСТРО"] },
    { key: "mapSize",      values: [11, 13, 17],                    labels: ["11×11", "13×13", "17×17"] },
    { key: "friendlyFire", values: [false, true],                   labels: ["ВЫКЛ", "ВКЛ"] },
    { key: "mapMode",      values: ["classic", "random", "custom"], labels: ["КЛАССИКА", "СЛУЧАЙНАЯ", "МОЯ КАРТА"] },
    { key: "sound",        values: [true, false],                   labels: ["ВКЛ", "ВЫКЛ"] }
  ];

  const LIVES_CHOICES = [1, 3, 5, 7, 9];

  const settings = {
    aiLevel: "smart",
    enemySpeed: "normal",
    bulletSpeed: "normal",
    mapSize: 13,
    friendlyFire: false,
    mapMode: "classic",
    sound: true,
    showNames: true,
    lives: 3
  };

  const cheats = {
    godMode: false,
    infLives: false,
    maxGrade: false,
    freezeEnemies: false,
    steelBase: false
  };
  const CHEAT_KEYS = ["godMode", "infLives", "maxGrade", "freezeEnemies", "steelBase"];

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem("tanchiki_settings_v3") || "null");
      if (saved && typeof saved === "object") {
        for (const k in settings) {
          if (Object.prototype.hasOwnProperty.call(saved, k)) settings[k] = saved[k];
        }
      }
    } catch (e) {}
    if ([11, 13, 17].indexOf(settings.mapSize) === -1) settings.mapSize = 13;
  }

  function saveSettings() {
    try { localStorage.setItem("tanchiki_settings_v3", JSON.stringify(settings)); } catch (e) {}
  }

  loadSettings();

  let hiScore = 0;
  try { hiScore = parseInt(localStorage.getItem("tanchiki_hi") || "0", 10) || 0; } catch (e) {}

  // -------------------------------------------------------------------------
  // 2. CANVAS, КЭШ-СЛОИ И ПРИНУДИТЕЛЬНЫЙ NEAREST-NEIGHBOR
  // -------------------------------------------------------------------------
  function forceSharp(g) {
    g.imageSmoothingEnabled = false;
    g.webkitImageSmoothingEnabled = false;
    g.mozImageSmoothingEnabled = false;
    g.msImageSmoothingEnabled = false;
  }

  function createLayer(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.floor(w);
    c.height = Math.floor(h);
    const g = c.getContext("2d");
    forceSharp(g);
    return { canvas: c, ctx: g };
  }

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  forceSharp(ctx);

  const gameFrame = document.getElementById("game-frame");
  const editorCanvas = document.getElementById("editor-canvas");
  const ectx = editorCanvas.getContext("2d", { alpha: false });
  forceSharp(ectx);

  const logoCanvas = document.getElementById("logo-canvas");
  const cursorCanvases = Array.prototype.slice.call(document.querySelectorAll(".cursor-tank"));
  const cursorCtxs = cursorCanvases.map(function (c) {
    const g = c.getContext("2d");
    forceSharp(g);
    return g;
  });
  let lastCursorFrame = -1;

  // -------------------------------------------------------------------------
  // 3. ЛОГОТИП «ТАНЧИКИ» ИЗ КИРПИЧЕЙ (SPR.brickFull + 3D-ТЕНЬ NES)
  // -------------------------------------------------------------------------
  const LOGO_GLYPHS = {
    "Т": [
      "111111",
      "111111",
      "001100",
      "001100",
      "001100",
      "001100",
      "001100"
    ],
    "А": [
      "011110",
      "110011",
      "110011",
      "111111",
      "111111",
      "110011",
      "110011"
    ],
    "Н": [
      "110011",
      "110011",
      "110011",
      "111111",
      "110011",
      "110011",
      "110011"
    ],
    "Ч": [
      "110011",
      "110011",
      "110011",
      "111111",
      "000011",
      "000011",
      "000011"
    ],
    "И": [
      "1100011",
      "1100111",
      "1101111",
      "1111011",
      "1110011",
      "1100011",
      "1100011"
    ],
    "К": [
      "110011",
      "110110",
      "111100",
      "111000",
      "111100",
      "110110",
      "110011"
    ]
  };

  function drawBrickLogo() {
    if (!logoCanvas) return;
    const word = "ТАНЧИКИ";
    const cellPx = 8; // 2 полных ряда кирпичной кладки из sprites.js на каждый пиксель!
    const gapPx = 6;
    const padX = 4;
    const padY = 4;

    let totalW = padX * 2;
    for (let i = 0; i < word.length; i++) {
      totalW += LOGO_GLYPHS[word[i]][0].length * cellPx;
      if (i < word.length - 1) totalW += gapPx;
    }
    const totalH = 7 * cellPx + padY * 2;
    logoCanvas.width = totalW;
    logoCanvas.height = totalH;

    const lg = logoCanvas.getContext("2d");
    forceSharp(lg);
    lg.clearRect(0, 0, totalW, totalH);

    // Проход 1: глубокая объёмная тень снизу-справа (как на стартовом экране NES)
    let cx = padX;
    for (let i = 0; i < word.length; i++) {
      const g = LOGO_GLYPHS[word[i]];
      const cols = g[0].length;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < cols; c++) {
          if (g[r][c] === "1") {
            const x = cx + c * cellPx;
            const y = padY + r * cellPx;
            lg.fillStyle = "#000000";
            lg.fillRect(x + 4, y + 4, cellPx, cellPx);
            lg.fillStyle = "#481004";
            lg.fillRect(x + 2, y + 2, cellPx, cellPx);
          }
        }
      }
      cx += cols * cellPx + gapPx;
    }

    // Проход 2: заполняем буквы фирменной кирпичной текстурой SPR.brickFull!
    cx = padX;
    for (let i = 0; i < word.length; i++) {
      const g = LOGO_GLYPHS[word[i]];
      const cols = g[0].length;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < cols; c++) {
          if (g[r][c] === "1") {
            const x = cx + c * cellPx;
            const y = padY + r * cellPx;
            // Берём точный 8x8 фрагмент кирпича из 16x16 текстуры, чтобы швы сходились!
            const sx = (c & 1) * 8;
            const sy = (r & 1) * 8;
            lg.drawImage(SPR.brickFull, sx, sy, 8, 8, x, y, cellPx, cellPx);
          }
        }
      }
      // Тонкий светлый блик по верхней кромке каждой буквы для читаемости
      lg.fillStyle = "#ffbc6c";
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < cols; c++) {
          if (g[r][c] === "1" && (r === 0 || g[r - 1][c] === "0")) {
            lg.fillRect(cx + c * cellPx, padY + r * cellPx, cellPx, 1);
          }
        }
      }
      cx += cols * cellPx + gapPx;
    }
  }

  function updateCursorTanks() {
    const f = Math.floor(animTime * 8) & 1;
    if (f === lastCursorFrame) return;
    lastCursorFrame = f;
    // Классический жёлтый танчик-курсор из sprites.js, смотрит вправо (dir = 1)
    const spr = SPR.players[0][0][f][DIR_RIGHT];
    for (let i = 0; i < cursorCtxs.length; i++) {
      const g = cursorCtxs[i];
      g.clearRect(0, 0, 16, 16);
      g.drawImage(spr, 0, 0);
    }
  }

  // Статичные кэш-слои игрового поля
  const staticBgLayer = createLayer(CANVAS_W, CANVAS_H);
  const terrainLayer  = createLayer(FIELD_PX, FIELD_PX);
  const bushLayer     = createLayer(FIELD_PX, FIELD_PX);
  const hudLayer      = createLayer(HUD_W, CANVAS_H);
  let lastHudKey = "";
  let waterTiles = [];

  let screenState = "menu";

  function rebuildStaticBgCache() {
    const c = staticBgLayer.canvas;
    const g = staticBgLayer.ctx;
    c.width = CANVAS_W;
    c.height = CANVAS_H;
    forceSharp(g);

    g.fillStyle = "#636368";
    g.fillRect(0, 0, CANVAS_W, CANVAS_H);
    g.fillStyle = "#7a7a82";
    g.fillRect(0, 0, CANVAS_W, 2);
    g.fillRect(0, 0, 2, CANVAS_H);
    g.fillStyle = "#484850";
    g.fillRect(0, CANVAS_H - 2, CANVAS_W, 2);
    g.fillRect(CANVAS_W - 2, 0, 2, CANVAS_H);

    g.fillStyle = "#303038";
    g.fillRect(FX - 1, FY - 1, FIELD_PX + 2, 1);
    g.fillRect(FX - 1, FY - 1, 1, FIELD_PX + 2);
    g.fillStyle = "#9494a0";
    g.fillRect(FX - 1, FY + FIELD_PX, FIELD_PX + 2, 1);
    g.fillRect(FX + FIELD_PX, FY - 1, 1, FIELD_PX + 2);

    g.fillStyle = "#484852";
    g.fillRect(FX + FIELD_PX + 2, FY, 1, FIELD_PX);

    g.fillStyle = "#000000";
    g.fillRect(FX, FY, FIELD_PX, FIELD_PX);
  }

  function rebuildTerrainAndBushCache() {
    terrainLayer.canvas.width = FIELD_PX;
    terrainLayer.canvas.height = FIELD_PX;
    forceSharp(terrainLayer.ctx);
    terrainLayer.ctx.clearRect(0, 0, FIELD_PX, FIELD_PX);

    bushLayer.canvas.width = FIELD_PX;
    bushLayer.canvas.height = FIELD_PX;
    forceSharp(bushLayer.ctx);
    bushLayer.ctx.clearRect(0, 0, FIELD_PX, FIELD_PX);

    waterTiles.length = 0;

    for (let my = 0; my < MACRO_N; my++) {
      for (let mx = 0; mx < MACRO_N; mx++) {
        const cell = getCell(mx * 4, my * 4);
        const px = mx * 16;
        const py = my * 16;
        if (cell === C_WATER) waterTiles.push({ x: px, y: py });
        else if (cell === C_ICE) terrainLayer.ctx.drawImage(SPR.ice, px, py);
        else if (cell === C_BUSH) bushLayer.ctx.drawImage(SPR.bush, px, py);
      }
    }

    for (let sr = 0; sr < SUB_N; sr++) {
      for (let sc = 0; sc < SUB_N; sc++) {
        if (getCell(sc * 2, sr * 2) === C_STEEL) {
          terrainLayer.ctx.drawImage(SPR.steelSub, sc * 8, sr * 8);
        }
      }
    }

    for (let r = 0; r < CELL_N; r++) {
      for (let c = 0; c < CELL_N; c++) {
        if (grid[r * CELL_N + c] === C_BRICK) {
          terrainLayer.ctx.drawImage(SPR.brickCells[((r & 1) << 1) | (c & 1)], c * CELL_PX, r * CELL_PX);
        }
      }
    }
  }

  function redrawEagleWallCache(tileType) {
    const ex = eagleMacroX * 4;
    const ey = eagleMacroY * 4;
    const tc = terrainLayer.ctx;
    forceSharp(tc);

    const x0 = (ex - 2) * CELL_PX;
    const y0 = (ey - 2) * CELL_PX;
    tc.clearRect(x0, y0, 32, 8);
    tc.clearRect(x0, y0 + 8, 8, 16);
    tc.clearRect(x0 + 24, y0 + 8, 8, 16);

    if (tileType === C_STEEL) {
      for (let cy = ey - 2; cy <= ey + 3; cy += 2) {
        tc.drawImage(SPR.steelSub, (ex - 2) * CELL_PX, cy * CELL_PX);
        tc.drawImage(SPR.steelSub, (ex + 4) * CELL_PX, cy * CELL_PX);
      }
      for (let cx = ex; cx <= ex + 2; cx += 2) {
        tc.drawImage(SPR.steelSub, cx * CELL_PX, (ey - 2) * CELL_PX);
      }
    } else if (tileType === C_BRICK) {
      for (let cy = ey - 2; cy <= ey + 3; cy++) {
        tc.drawImage(SPR.brickCells[((cy & 1) << 1) | ((ex - 2) & 1)], (ex - 2) * CELL_PX, cy * CELL_PX);
        tc.drawImage(SPR.brickCells[((cy & 1) << 1) | ((ex - 1) & 1)], (ex - 1) * CELL_PX, cy * CELL_PX);
        tc.drawImage(SPR.brickCells[((cy & 1) << 1) | ((ex + 4) & 1)], (ex + 4) * CELL_PX, cy * CELL_PX);
        tc.drawImage(SPR.brickCells[((cy & 1) << 1) | ((ex + 5) & 1)], (ex + 5) * CELL_PX, cy * CELL_PX);
      }
      for (let cx = ex - 2; cx <= ex + 5; cx++) {
        tc.drawImage(SPR.brickCells[(((ey - 2) & 1) << 1) | (cx & 1)], cx * CELL_PX, (ey - 2) * CELL_PX);
        tc.drawImage(SPR.brickCells[(((ey - 1) & 1) << 1) | (cx & 1)], cx * CELL_PX, (ey - 1) * CELL_PX);
      }
    }
  }

  function applyMapSizeMetrics(size) {
    MACRO_N = size;
    SUB_N = MACRO_N * 2;
    CELL_N = MACRO_N * 4;
    FIELD_PX = MACRO_N * 16;
    CANVAS_W = FX + FIELD_PX + HUD_W;
    CANVAS_H = FY + FIELD_PX + BOTTOM_PAD;

    eagleMacroX = Math.floor(MACRO_N / 2);
    eagleMacroY = MACRO_N - 1;
    EAGLE_TX = eagleMacroX * 16;
    EAGLE_TY = eagleMacroY * 16;

    ENEMY_SPAWNS = [
      { x: 0, y: 0 },
      { x: eagleMacroX * 16, y: 0 },
      { x: (MACRO_N - 1) * 16, y: 0 }
    ];

    PLAYER_SPAWNS = [
      { x: Math.max(0, eagleMacroX - 2) * 16, y: eagleMacroY * 16 },
      { x: Math.min(MACRO_N - 1, eagleMacroX + 2) * 16, y: eagleMacroY * 16 },
      { x: Math.max(0, eagleMacroX - 4) * 16, y: eagleMacroY * 16 },
      { x: Math.min(MACRO_N - 1, eagleMacroX + 4) * 16, y: eagleMacroY * 16 }
    ];

    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    forceSharp(ctx);

    hudLayer.canvas.width = HUD_W;
    hudLayer.canvas.height = CANVAS_H;
    forceSharp(hudLayer.ctx);
    lastHudKey = "";

    editorCanvas.width = FIELD_PX;
    editorCanvas.height = FIELD_PX;
    forceSharp(ectx);

    grid = new Uint8Array(CELL_N * CELL_N);
    baseField = new Float32Array(SUB_N * SUB_N);
    hunterField = new Float32Array(SUB_N * SUB_N);
    heapNodes = new Int32Array(SUB_N * SUB_N + 16);
    heapDists = new Float32Array(SUB_N * SUB_N + 16);

    rebuildStaticBgCache();

    const edTitle = document.getElementById("ed-title");
    if (edTitle) edTitle.textContent = "КОНСТРУКТОР " + MACRO_N + "×" + MACRO_N;

    customMapData = loadCustomMap(MACRO_N).map(function (r) { return r.split(""); });
    editorX = Math.min(editorX, MACRO_N - 1);
    editorY = Math.min(editorY, MACRO_N - 1);
    editorDirty = true;
    fitCanvas();
  }

  function fitCanvas() {
    const isPlaying = (screenState === "playing" || screenState === "paused" || screenState === "gameover");
    gameFrame.classList.toggle("arcade-border", isPlaying);

    if (!isPlaying) {
      const scaleBg = Math.max(1, Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
      canvas.style.width = Math.floor(CANVAS_W * scaleBg) + "px";
      canvas.style.height = Math.floor(CANVAS_H * scaleBg) + "px";
    } else {
      const padX = 48;
      const padY = 48;
      const availW = Math.max(CANVAS_W, window.innerWidth - padX);
      const availH = Math.max(CANVAS_H, window.innerHeight - padY);
      const maxH = MACRO_N === 11 ? 600 : (MACRO_N === 13 ? 700 : 780);
      const maxW = MACRO_N === 11 ? 780 : (MACRO_N === 13 ? 880 : 960);
      const fitW = Math.min(availW, maxW);
      const fitH = Math.min(availH, maxH);
      const rawScale = Math.max(1, Math.min(fitW / CANVAS_W, fitH / CANVAS_H));
      const intScale = Math.floor(rawScale);
      const useScale = (intScale >= 2) ? intScale : rawScale;
      canvas.style.width = Math.floor(CANVAS_W * useScale) + "px";
      canvas.style.height = Math.floor(CANVAS_H * useScale) + "px";
    }

    const maxEd = Math.min(window.innerWidth * 0.56, window.innerHeight * 0.68, 416);
    const edSize = Math.max(MACRO_N * 14, Math.floor(maxEd / MACRO_N) * MACRO_N);
    editorCanvas.style.width = edSize + "px";
    editorCanvas.style.height = edSize + "px";
    forceSharp(ctx);
    forceSharp(ectx);
  }
  window.addEventListener("resize", fitCanvas);

  // -------------------------------------------------------------------------
  // 4. ЗВУКОВОЙ ДВИЖОК 8-BIT (Web Audio API)
  // -------------------------------------------------------------------------
  const SFX = {
    ctx: null,
    enabled: settings.sound,
    mutedForDemo: true,

    unlock() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
        }
        if (this.ctx.state === "suspended") this.ctx.resume();
      } catch (e) {}
    },

    canPlay(ignoreDemo) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return false;
      if (!ignoreDemo && this.mutedForDemo) return false;
      return true;
    },

    tone(type, f1, f2, dur, vol, delay, ignoreDemo) {
      if (!this.canPlay(ignoreDemo)) return;
      try {
        const now = this.ctx.currentTime + (delay || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f1, now);
        if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      } catch (e) {}
    },

    noise(dur, vol, delay, freq) {
      if (!this.canPlay(false)) return;
      try {
        const now = this.ctx.currentTime + (delay || 0);
        const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = "lowpass";
        flt.frequency.setValueAtTime(freq || 1200, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(flt);
        flt.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    },

    shoot()       { this.tone("square", 640, 165, 0.085, 0.06); },
    brick()       { this.noise(0.075, 0.075, 0, 900); this.tone("square", 150, 75, 0.055, 0.035); },
    steel()       { this.tone("square", 980, 1240, 0.04, 0.055); this.tone("triangle", 1520, 1180, 0.06, 0.04, 0.03); },
    armorHit()    { this.tone("square", 260, 140, 0.07, 0.06); this.tone("triangle", 520, 380, 0.05, 0.045); },
    explode()     { this.noise(0.28, 0.13, 0, 620); this.tone("sawtooth", 140, 36, 0.25, 0.08); },
    bigExplode()  { this.noise(0.55, 0.17, 0, 460); this.tone("sawtooth", 120, 28, 0.5, 0.11); },
    bonusSpawn()  { this.tone("triangle", 740, 988, 0.08, 0.055, 0); this.tone("triangle", 988, 1318, 0.10, 0.055, 0.07); },
    bonusExpire() { this.tone("triangle", 520, 200, 0.18, 0.05, 0); this.tone("square", 220, 120, 0.12, 0.03, 0.06); },
    bonus() {
      this.tone("square", 523, 523, 0.07, 0.07, 0.00);
      this.tone("square", 659, 659, 0.07, 0.07, 0.07);
      this.tone("square", 784, 784, 0.07, 0.07, 0.14);
      this.tone("square", 1046, 1046, 0.12, 0.07, 0.21);
    },
    start() {
      const n = [262, 330, 392, 523, 392, 523], t = [0, 0.1, 0.2, 0.3, 0.44, 0.54], d = [0.09, 0.09, 0.09, 0.12, 0.09, 0.26];
      for (let i = 0; i < n.length; i++) this.tone("square", n[i], n[i], d[i], 0.065, t[i]);
    },
    stageClear() {
      const n = [392, 523, 659, 784, 659, 1046], t = [0, 0.09, 0.18, 0.27, 0.38, 0.48];
      for (let i = 0; i < n.length; i++) this.tone("square", n[i], n[i], i === 5 ? 0.28 : 0.08, 0.065, t[i]);
    },
    gameOver() {
      const n = [392, 349, 330, 294, 262], t = [0, 0.16, 0.32, 0.48, 0.64];
      for (let i = 0; i < n.length; i++) this.tone("square", n[i], n[i] * 0.96, i === 4 ? 0.42 : 0.14, 0.075, t[i]);
    },
    menuMove()   { this.tone("square", 440, 520, 0.03, 0.04, 0, true); },
    menuSelect() { this.tone("square", 660, 880, 0.055, 0.05, 0, true); },
    join()       { this.tone("square", 523, 784, 0.08, 0.06, 0, true); this.tone("square", 784, 1046, 0.10, 0.06, 0.08, true); },
    placeTile()  { this.tone("square", 320, 420, 0.035, 0.04, 0, true); }
  };

  // -------------------------------------------------------------------------
  // 5. КАРТЫ: КЛАССИЧЕСКИЕ (11/13/17), СЛУЧАЙНЫЕ И ПОЛЬЗОВАТЕЛЬСКИЕ
  // -------------------------------------------------------------------------
  const CLASSIC_LEVELS_13 = [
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
    [
      "....T...T....",
      ".BB.T.S.T.BB.",
      ".B..T...T..B.",
      "..B.BBBBB.B..",
      "S.B..WWW..B.S",
      "..B..TTT..B..",
      ".BBB..S..BBB.",
      ".B..IB.BI..B.",
      ".B.B.BBB.B.B.",
      "...B..T..B...",
      ".BB..T.T..BB.",
      ".............",
      "............."
    ],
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
    ]
  ];

  function adaptTemplateToSize(base13, targetN) {
    if (targetN === 13) return base13.slice();
    const out = [];
    for (let y = 0; y < targetN; y++) {
      let row = "";
      for (let x = 0; x < targetN; x++) {
        if (targetN === 11) {
          const sy = y >= 5 ? y + 2 : y;
          const sx = x + 1;
          row += base13[Math.min(12, sy)][Math.min(12, sx)];
        } else {
          let sx = x < 2 ? x + 1 : (x >= targetN - 2 ? 11 - (targetN - 1 - x) : x - 2);
          let sy = (y >= 11 && y <= 14) ? (8 + (y % 3)) : (y > 14 ? 12 : y);
          sx = Math.max(0, Math.min(12, sx));
          sy = Math.max(0, Math.min(12, sy));
          row += base13[sy][sx];
        }
      }
      out.push(row);
    }
    return out;
  }

  function makeEmptyMapTemplate(n) {
    const arr = [];
    const emptyRow = ".".repeat(n);
    for (let y = 0; y < n; y++) arr.push(emptyRow);
    return arr;
  }

  function loadCustomMap(n) {
    try {
      const raw = JSON.parse(localStorage.getItem("tanchiki_custom_map_" + n) || "null");
      if (Array.isArray(raw) && raw.length === n) {
        return raw.map(function (r) { return String(r).padEnd(n, ".").slice(0, n); });
      }
      if (n === 13) {
        const legacy = JSON.parse(localStorage.getItem("tanchiki_custom_map") || "null");
        if (Array.isArray(legacy) && legacy.length === 13) {
          return legacy.map(function (r) { return String(r).padEnd(13, ".").slice(0, 13); });
        }
      }
    } catch (e) {}
    return adaptTemplateToSize(CLASSIC_LEVELS_13[0], n);
  }

  let customMapData = loadCustomMap(MACRO_N).map(function (r) { return r.split(""); });

  function saveCustomMap() {
    const rows = customMapData.map(function (r) { return r.join(""); });
    try { localStorage.setItem("tanchiki_custom_map_" + MACRO_N, JSON.stringify(rows)); } catch (e) {}
    return rows;
  }

  function generateRandomMapTemplate(n) {
    const gridT = [];
    for (let y = 0; y < n; y++) gridT.push(new Array(n).fill("."));
    const half = Math.floor(n / 2);
    for (let y = 1; y <= n - 3; y++) {
      for (let x = 0; x <= half; x++) {
        const r = Math.random();
        let ch = ".";
        if (r < 0.34) ch = "B";
        else if (r < 0.43) ch = "S";
        else if (r < 0.52) ch = "T";
        else if (r < 0.58 && y >= 2 && y <= n - 4 && x >= 1) ch = "W";
        else if (r < 0.65 && y >= 2 && y <= n - 3) ch = "I";
        gridT[y][x] = ch;
        gridT[y][n - 1 - x] = ch;
      }
    }
    for (let y = 0; y < n - 2; y++) {
      gridT[y][half] = (y === 3 || y === n - 5) ? "B" : ".";
    }
    gridT[0][0] = "."; gridT[0][half] = "."; gridT[0][n - 1] = ".";
    const spCols = [half - 2, half + 2, Math.max(0, half - 4), Math.min(n - 1, half + 4)];
    for (let i = 0; i < spCols.length; i++) {
      gridT[n - 1][spCols[i]] = ".";
      gridT[n - 2][spCols[i]] = ".";
    }
    return gridT.map(function (r) { return r.join(""); });
  }

  // -------------------------------------------------------------------------
  // 6. ПУЛЫ ОБЪЕКТОВ (LOW GC ДЛЯ 60 FPS НА PS4)
  // -------------------------------------------------------------------------
  const MAX_BULLETS = 40;
  const bulletPool = [];
  for (let i = 0; i < MAX_BULLETS; i++) {
    bulletPool.push({
      active: false, owner: null, fromPlayer: false, powered: 0,
      canBreakSteel: false, x: 0, y: 0, dir: 0, speed: 0
    });
  }

  const MAX_PARTICLES = 120;
  const particlePool = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    particlePool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, color: "#fff", size: 2 });
  }
  let particleCursor = 0;

  const MAX_EXPLOSIONS = 32;
  const explosionPool = [];
  for (let i = 0; i < MAX_EXPLOSIONS; i++) {
    explosionPool.push({ active: false, x: 0, y: 0, big: false, t: 0, dur: 0.2 });
  }

  const MAX_POPUPS = 16;
  const popupPool = [];
  for (let i = 0; i < MAX_POPUPS; i++) {
    popupPool.push({ active: false, x: 0, y: 0, text: "", color: "#fcfc74", t: 0, dur: 0.85 });
  }

  function clearPools() {
    for (let i = 0; i < MAX_BULLETS; i++) bulletPool[i].active = false;
    for (let i = 0; i < MAX_PARTICLES; i++) particlePool[i].active = false;
    for (let i = 0; i < MAX_EXPLOSIONS; i++) explosionPool[i].active = false;
    for (let i = 0; i < MAX_POPUPS; i++) popupPool[i].active = false;
  }

  function spawnParticle(x, y, vx, vy, life, color, size) {
    const pt = particlePool[particleCursor];
    particleCursor = (particleCursor + 1) % MAX_PARTICLES;
    pt.active = true;
    pt.x = x; pt.y = y; pt.vx = vx; pt.vy = vy;
    pt.life = life; pt.color = color; pt.size = size;
  }

  function spawnBrickParticles(x, y) {
    spawnParticle(x, y, (Math.random() - 0.5) * 58, (Math.random() - 0.5) * 58 - 14, 0.26, "#f09044", 2);
    spawnParticle(x, y, (Math.random() - 0.5) * 58, (Math.random() - 0.5) * 58 - 10, 0.30, "#bc4014", 2);
    spawnParticle(x, y, (Math.random() - 0.5) * 44, (Math.random() - 0.5) * 44 - 8,  0.22, "#781c08", 2);
  }

  function spawnSteelParticles(x, y) {
    spawnParticle(x, y, (Math.random() - 0.5) * 76, (Math.random() - 0.5) * 76, 0.20, "#ffffff", 1);
    spawnParticle(x, y, (Math.random() - 0.5) * 76, (Math.random() - 0.5) * 76, 0.22, "#98e4ff", 1);
    spawnParticle(x, y, (Math.random() - 0.5) * 64, (Math.random() - 0.5) * 64, 0.18, "#ffffff", 1);
  }

  function spawnBonusFadeParticles(x, y) {
    for (let i = 0; i < 8; i++) {
      const ang = 0.7853981633974483 * i;
      spawnParticle(x + 8, y + 8, Math.cos(ang) * 36, Math.sin(ang) * 36, 0.30, (i & 1) ? "#ffffff" : "#98d4ff", 2);
    }
  }

  function spawnExplosion(x, y, big) {
    for (let i = 0; i < MAX_EXPLOSIONS; i++) {
      const ex = explosionPool[i];
      if (!ex.active) {
        ex.active = true;
        ex.x = x; ex.y = y; ex.big = !!big; ex.t = 0; ex.dur = big ? 0.48 : 0.20;
        if (big && !isDemoMode && screenShake < 0.18) screenShake = 0.18;
        return;
      }
    }
  }

  function spawnPopup(x, y, text, color) {
    if (isDemoMode) return;
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = popupPool[i];
      if (!pop.active) {
        pop.active = true;
        pop.x = x; pop.y = y; pop.text = String(text); pop.color = color || "#fcfc74"; pop.t = 0; pop.dur = 0.85;
        return;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 7. ИГРОВОЕ СОСТОЯНИЕ И ЛОББИ
  // -------------------------------------------------------------------------
  const lobbySlots = [
    { idx: 0, active: true,  colorIdx: 0, kbScheme: "arrows", gpIndex: 0 },
    { idx: 1, active: false, colorIdx: 1, kbScheme: null,     gpIndex: null },
    { idx: 2, active: false, colorIdx: 2, kbScheme: null,     gpIndex: null },
    { idx: 3, active: false, colorIdx: 3, kbScheme: null,     gpIndex: null }
  ];

  let isDemoMode = true;
  let mainMenuFocus = 0;
  let lobbyFocusRow = 2;
  let settingsFocus = 0;
  let cheatsFocus = 0;
  let pauseFocus = 0;
  let goFocus = 0;
  let overlayLockTimer = 0;

  let stage = 1;
  let grid = new Uint8Array(CELL_N * CELL_N);
  let baseField = new Float32Array(SUB_N * SUB_N);
  let hunterField = new Float32Array(SUB_N * SUB_N);
  let heapNodes = new Int32Array(SUB_N * SUB_N + 16);
  let heapDists = new Float32Array(SUB_N * SUB_N + 16);
  let flowDirty = true;
  let flowTimer = 0;

  let players = [];
  let enemies = [];
  let bonuses = [];

  let enemiesLeftToSpawn = 20;
  let maxActiveEnemies = 4;
  let enemySpawnTimer = 0;
  let enemySpawnIndex = 0;
  let spawnedEnemyCount = 0;

  let eagleAlive = true;
  let shovelTimer = 0;
  let freezeTimer = 0;
  let stageBannerTimer = 0;
  let stageClearTimer = 0;
  let gameOverAnim = 0;
  let gameOverReason = "БАЗА УНИЧТОЖЕНА";
  let screenShake = 0;
  let animTime = 0;
  let demoResetTimer = 0;

  let editorTileIdx = 0;
  let editorX = 6, editorY = 5;
  let editorDrawing = false;
  let editorDirty = true;
  let lastEditorWaterFrame = -1;
  let lastEditorBlink = -1;
  let lastLobbyFrameKey = -1;

  function getCell(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= CELL_N || cy >= CELL_N) return C_STEEL;
    return grid[cy * CELL_N + cx];
  }

  function setCell(cx, cy, val) {
    if (cx < 0 || cy < 0 || cx >= CELL_N || cy >= CELL_N) return;
    grid[cy * CELL_N + cx] = val;
  }

  function fillMacroTile(mx, my, val) {
    if (mx < 0 || my < 0 || mx >= MACRO_N || my >= MACRO_N) return;
    for (let dy = 0; dy < 4; dy++) {
      for (let dx = 0; dx < 4; dx++) setCell(mx * 4 + dx, my * 4 + dy, val);
    }
  }

  function setEagleWall(tileType) {
    const ex = eagleMacroX * 4;
    const ey = eagleMacroY * 4;
    for (let cy = ey - 2; cy <= ey + 3; cy++) {
      setCell(ex - 2, cy, tileType);
      setCell(ex - 1, cy, tileType);
      setCell(ex + 4, cy, tileType);
      setCell(ex + 5, cy, tileType);
    }
    for (let cx = ex - 2; cx <= ex + 5; cx++) {
      setCell(cx, ey - 2, tileType);
      setCell(cx, ey - 1, tileType);
    }
    redrawEagleWallCache(tileType);
    flowDirty = true;
  }

  function buildLevelFromTemplate(tpl) {
    grid.fill(C_EMPTY);
    for (let my = 0; my < MACRO_N; my++) {
      const row = tpl[my] || "";
      for (let mx = 0; mx < MACRO_N; mx++) {
        const ch = row[mx];
        if (ch === "B") fillMacroTile(mx, my, C_BRICK);
        else if (ch === "S") fillMacroTile(mx, my, C_STEEL);
        else if (ch === "T") fillMacroTile(mx, my, C_BUSH);
        else if (ch === "W") fillMacroTile(mx, my, C_WATER);
        else if (ch === "I") fillMacroTile(mx, my, C_ICE);
      }
    }
    fillMacroTile(0, 0, C_EMPTY);
    fillMacroTile(eagleMacroX, 0, C_EMPTY);
    fillMacroTile(MACRO_N - 1, 0, C_EMPTY);

    for (let i = 0; i < PLAYER_SPAWNS.length; i++) {
      fillMacroTile(PLAYER_SPAWNS[i].x / 16, PLAYER_SPAWNS[i].y / 16, C_EMPTY);
    }
    fillMacroTile(eagleMacroX - 1, eagleMacroY, C_EMPTY);
    fillMacroTile(eagleMacroX + 1, eagleMacroY, C_EMPTY);
    fillMacroTile(eagleMacroX - 1, eagleMacroY - 1, C_EMPTY);
    fillMacroTile(eagleMacroX, eagleMacroY - 1, C_EMPTY);
    fillMacroTile(eagleMacroX + 1, eagleMacroY - 1, C_EMPTY);

    fillMacroTile(eagleMacroX, eagleMacroY, C_EAGLE);
    rebuildTerrainAndBushCache();
    setEagleWall((!isDemoMode && cheats.steelBase) ? C_STEEL : C_BRICK);
    eagleAlive = true;
    shovelTimer = 0;
    flowDirty = true;
    lastHudKey = "";
  }

  function pickStageTemplate(stageNum) {
    if (settings.mapMode === "random") return generateRandomMapTemplate(MACRO_N);
    if (settings.mapMode === "custom") return saveCustomMap();
    return adaptTemplateToSize(CLASSIC_LEVELS_13[(stageNum - 1) % CLASSIC_LEVELS_13.length], MACRO_N);
  }

  // -------------------------------------------------------------------------
  // 8. ВВОД: КЛАВИАТУРА (4 СХЕМЫ) + DUALSHOCK 4 (4 ГЕЙМПАДА)
  // -------------------------------------------------------------------------
  const keys = {};
  const keysPrev = {};
  const gpPrevButtons = [{}, {}, {}, {}];
  let menuKeyRepeat = 0;
  let lastGpCount = -1;

  window.addEventListener("keydown", function (e) {
    SFX.unlock();
    const c = e.code;
    if (c === "ArrowUp" || c === "ArrowDown" || c === "ArrowLeft" || c === "ArrowRight" || c === "Space") {
      e.preventDefault();
    }
    keys[c] = true;
  }, { passive: false });

  window.addEventListener("keyup", function (e) { keys[e.code] = false; });
  window.addEventListener("blur", function () { for (const k in keys) keys[k] = false; });
  window.addEventListener("gamepadconnected", function () { SFX.unlock(); updateGamepadStatus(); });
  window.addEventListener("gamepaddisconnected", function () { updateGamepadStatus(); });

  const gpBuffer = [];
  function getConnectedGamepads() {
    gpBuffer.length = 0;
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : null;
      if (list) {
        for (let i = 0; i < list.length; i++) {
          if (list[i] && list[i].connected) gpBuffer.push(list[i]);
        }
      }
    } catch (e) {}
    return gpBuffer;
  }

  function updateGamepadStatus() {
    const gps = getConnectedGamepads();
    const el = document.getElementById("gp-status");
    if (el) {
      if (gps.length > 0) {
        el.classList.add("connected");
        el.textContent = "DS4: " + gps.length;
      } else {
        el.classList.remove("connected");
        el.textContent = "";
      }
    }
    lastGpCount = gps.length;
  }

  function readGamepadDir(gp) {
    if (!gp) return -1;
    const b = gp.buttons || [];
    if (b[12] && b[12].pressed) return DIR_UP;
    if (b[13] && b[13].pressed) return DIR_DOWN;
    if (b[14] && b[14].pressed) return DIR_LEFT;
    if (b[15] && b[15].pressed) return DIR_RIGHT;
    const ax = gp.axes && gp.axes.length > 0 ? gp.axes[0] : 0;
    const ay = gp.axes && gp.axes.length > 1 ? gp.axes[1] : 0;
    if (Math.abs(ax) > 0.35 || Math.abs(ay) > 0.35) {
      if (Math.abs(ax) > Math.abs(ay)) return ax > 0 ? DIR_RIGHT : DIR_LEFT;
      return ay > 0 ? DIR_DOWN : DIR_UP;
    }
    return -1;
  }

  function readGamepadFire(gp) {
    if (!gp || !gp.buttons) return false;
    const b = gp.buttons;
    return !!(
      (b[0] && b[0].pressed) || (b[1] && b[1].pressed) ||
      (b[2] && b[2].pressed) || (b[5] && b[5].pressed) ||
      (b[7] && b[7].pressed)
    );
  }

  function gpJustPressed(gp, slot, btnIdx) {
    if (!gp || !gp.buttons || !gp.buttons[btnIdx]) return false;
    return !!(gp.buttons[btnIdx].pressed && !gpPrevButtons[slot][btnIdx]);
  }

  function syncGamepadPrev(gps) {
    for (let s = 0; s < 4; s++) {
      const gp = gps[s], prev = gpPrevButtons[s];
      if (!gp || !gp.buttons) continue;
      for (let i = 0; i < gp.buttons.length; i++) prev[i] = !!(gp.buttons[i] && gp.buttons[i].pressed);
    }
  }

  function keyJustPressed(code) { return !!keys[code] && !keysPrev[code]; }
  function syncKeysPrev() { for (const k in keys) keysPrev[k] = !!keys[k]; }

  function isKbSchemeTaken(scheme) {
    for (let i = 0; i < lobbySlots.length; i++) {
      if (lobbySlots[i].active && lobbySlots[i].kbScheme === scheme) return true;
    }
    return false;
  }

  function isGpTaken(gpIdx) {
    for (let i = 0; i < lobbySlots.length; i++) {
      if (lobbySlots[i].active && lobbySlots[i].gpIndex === gpIdx) return true;
    }
    return false;
  }

  function findFreeSlot() {
    for (let i = 1; i < lobbySlots.length; i++) {
      if (!lobbySlots[i].active) return lobbySlots[i];
    }
    return null;
  }

  function pickFreeColor(startIdx) {
    for (let k = 0; k < TANK_COLORS.length; k++) {
      const c = (startIdx + k) % TANK_COLORS.length;
      let used = false;
      for (let i = 0; i < lobbySlots.length; i++) {
        if (lobbySlots[i].active && lobbySlots[i].colorIdx === c) used = true;
      }
      if (!used) return c;
    }
    return startIdx % TANK_COLORS.length;
  }

  const inputTmp = { dir: -1, fire: false };
  function readPlayerInput(player, gps) {
    let dir = -1, fire = false;
    if (player.kbScheme === "arrows") {
      if (keys["ArrowUp"]) dir = DIR_UP;
      else if (keys["ArrowDown"]) dir = DIR_DOWN;
      else if (keys["ArrowLeft"]) dir = DIR_LEFT;
      else if (keys["ArrowRight"]) dir = DIR_RIGHT;
      fire = !!(keys["Space"] || keys["Enter"]);
      if (dir === -1 && !isKbSchemeTaken("wasd")) {
        if (keys["KeyW"]) dir = DIR_UP;
        else if (keys["KeyS"]) dir = DIR_DOWN;
        else if (keys["KeyA"]) dir = DIR_LEFT;
        else if (keys["KeyD"]) dir = DIR_RIGHT;
        if (keys["KeyF"]) fire = true;
      }
    } else if (player.kbScheme === "wasd") {
      if (keys["KeyW"]) dir = DIR_UP;
      else if (keys["KeyS"]) dir = DIR_DOWN;
      else if (keys["KeyA"]) dir = DIR_LEFT;
      else if (keys["KeyD"]) dir = DIR_RIGHT;
      fire = !!(keys["ShiftLeft"] || keys["KeyF"] || keys["KeyE"] || keys["ControlLeft"]);
    } else if (player.kbScheme === "ijkl") {
      if (keys["KeyI"]) dir = DIR_UP;
      else if (keys["KeyK"]) dir = DIR_DOWN;
      else if (keys["KeyJ"]) dir = DIR_LEFT;
      else if (keys["KeyL"]) dir = DIR_RIGHT;
      fire = !!(keys["KeyU"] || keys["KeyO"] || keys["KeyH"]);
    } else if (player.kbScheme === "numpad") {
      if (keys["Numpad8"]) dir = DIR_UP;
      else if (keys["Numpad5"]) dir = DIR_DOWN;
      else if (keys["Numpad4"]) dir = DIR_LEFT;
      else if (keys["Numpad6"]) dir = DIR_RIGHT;
      fire = !!(keys["Numpad0"] || keys["NumpadEnter"] || keys["Slash"]);
    }

    if (player.gpIndex !== null && gps[player.gpIndex]) {
      const gp = gps[player.gpIndex];
      const gd = readGamepadDir(gp);
      if (gd !== -1) dir = gd;
      if (readGamepadFire(gp)) fire = true;
    }
    inputTmp.dir = dir;
    inputTmp.fire = fire;
    return inputTmp;
  }

  // -------------------------------------------------------------------------
  // 9. ФИЗИКА БЕЗ ЗАСТРЕВАНИЙ И ТОЧЕЧНОЕ РАЗРУШЕНИЕ
  // -------------------------------------------------------------------------
  function isSolidForTank(cell) {
    return cell === C_BRICK || cell === C_STEEL || cell === C_WATER || cell === C_EAGLE;
  }

  function tankOnIce(tank) {
    return getCell(Math.floor((tank.x + 8) / CELL_PX), Math.floor((tank.y + 8) / CELL_PX)) === C_ICE;
  }

  function tankBlockedByMap(x, y) {
    const left = x + 1, top = y + 1, right = x + 14.99, bottom = y + 14.99;
    if (left < 0 || top < 0 || right >= FIELD_PX || bottom >= FIELD_PX) return true;
    const c0 = Math.floor(left / CELL_PX), r0 = Math.floor(top / CELL_PX);
    const c1 = Math.floor(right / CELL_PX), r1 = Math.floor(bottom / CELL_PX);
    for (let r = r0; r <= r1; r++) {
      const rowOff = r * CELL_N;
      for (let c = c0; c <= c1; c++) {
        if (isSolidForTank(grid[rowOff + c])) return true;
      }
    }
    return false;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function tankBlockedByTanks(self, x, y) {
    const ax = x + 1, ay = y + 1, cx = self.x + 1, cy = self.y + 1;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.alive || p.spawning || p === self) continue;
      if (rectsOverlap(ax, ay, 14, 14, p.x + 1, p.y + 1, 14, 14) &&
          !rectsOverlap(cx, cy, 14, 14, p.x + 1, p.y + 1, 14, 14)) return true;
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.spawning || e === self) continue;
      if (rectsOverlap(ax, ay, 14, 14, e.x + 1, e.y + 1, 14, 14) &&
          !rectsOverlap(cx, cy, 14, 14, e.x + 1, e.y + 1, 14, 14)) return true;
    }
    return false;
  }

  function tryCornerNudge(tank, dir, step) {
    if (dir === DIR_UP || dir === DIR_DOWN) {
      const near = Math.round(tank.x / 8) * 8;
      const alt = near > tank.x ? near - 8 : near + 8;
      for (let k = 0; k < 2; k++) {
        const cand = k === 0 ? near : alt;
        const diff = cand - tank.x;
        if (Math.abs(diff) > 0.1 && Math.abs(diff) <= 6.2) {
          const px = Math.max(0, Math.min(FIELD_PX - TANK_SIZE, cand));
          const py = Math.max(0, Math.min(FIELD_PX - TANK_SIZE, tank.y + DY[dir] * 1.2));
          if (!tankBlockedByMap(px, py)) {
            const slide = (diff > 0 ? 1 : -1) * Math.min(Math.abs(diff), step * 1.3);
            if (!tankBlockedByMap(tank.x + slide, tank.y)) { tank.x += slide; return true; }
          }
        }
      }
    } else {
      const near = Math.round(tank.y / 8) * 8;
      const alt = near > tank.y ? near - 8 : near + 8;
      for (let k = 0; k < 2; k++) {
        const cand = k === 0 ? near : alt;
        const diff = cand - tank.y;
        if (Math.abs(diff) > 0.1 && Math.abs(diff) <= 6.2) {
          const px = Math.max(0, Math.min(FIELD_PX - TANK_SIZE, tank.x + DX[dir] * 1.2));
          const py = Math.max(0, Math.min(FIELD_PX - TANK_SIZE, cand));
          if (!tankBlockedByMap(px, py)) {
            const slide = (diff > 0 ? 1 : -1) * Math.min(Math.abs(diff), step * 1.3);
            if (!tankBlockedByMap(tank.x, tank.y + slide)) { tank.y += slide; return true; }
          }
        }
      }
    }
    return false;
  }

  function moveTankSmooth(tank, newDir, dist, isPlayer) {
    const perpAxisChanged = (tank.dir & 1) !== (newDir & 1);
    tank.dir = newDir;

    if (perpAxisChanged) {
      if (newDir === DIR_UP || newDir === DIR_DOWN) {
        const tx = Math.round(tank.x / 8) * 8, diff = tx - tank.x;
        if (Math.abs(diff) <= 4.5 && !tankBlockedByMap(tx, tank.y)) tank.x = tx;
        else if (Math.abs(diff) <= 6) {
          const s = (diff > 0 ? 1 : -1) * Math.min(Math.abs(diff), dist * 1.5);
          if (!tankBlockedByMap(tank.x + s, tank.y)) tank.x += s;
        }
      } else {
        const ty = Math.round(tank.y / 8) * 8, diff = ty - tank.y;
        if (Math.abs(diff) <= 4.5 && !tankBlockedByMap(tank.x, ty)) tank.y = ty;
        else if (Math.abs(diff) <= 6) {
          const s = (diff > 0 ? 1 : -1) * Math.min(Math.abs(diff), dist * 1.5);
          if (!tankBlockedByMap(tank.x, tank.y + s)) tank.y += s;
        }
      }
    }

    let moved = 0, remaining = dist;
    const dx = DX[newDir], dy = DY[newDir];
    while (remaining > 0.001) {
      const step = remaining < 1 ? remaining : 1;
      let nx = tank.x + dx * step;
      let ny = tank.y + dy * step;
      if (nx < 0) nx = 0; else if (nx > FIELD_PX - TANK_SIZE) nx = FIELD_PX - TANK_SIZE;
      if (ny < 0) ny = 0; else if (ny > FIELD_PX - TANK_SIZE) ny = FIELD_PX - TANK_SIZE;
      if (!tankBlockedByMap(nx, ny) && !tankBlockedByTanks(tank, nx, ny)) {
        const delta = Math.abs(nx - tank.x) + Math.abs(ny - tank.y);
        tank.x = nx; tank.y = ny;
        moved += delta; remaining -= step;
        if (delta < 0.0001) break;
      } else {
        if (isPlayer && !tankBlockedByTanks(tank, nx, ny) && tryCornerNudge(tank, newDir, step)) {
          moved += step; remaining -= step; continue;
        }
        break;
      }
    }

    if (moved > 0.01) {
      tank.trackAnim += moved * 0.5;
      tank.frame = Math.floor(tank.trackAnim) & 1;
    }
    return moved;
  }

  function destroyBrickAtBullet(b, hitCx, hitCy) {
    let broke = false;
    const tc = terrainLayer.ctx;
    if (b.dir === DIR_UP || b.dir === DIR_DOWN) {
      const cMin = Math.max(0, Math.floor((b.x - 6) / CELL_PX));
      const cMax = Math.min(CELL_N - 1, Math.floor((b.x + 6) / CELL_PX));
      for (let c = cMin; c <= cMax; c++) {
        if (getCell(c, hitCy) === C_BRICK) {
          setCell(c, hitCy, C_EMPTY);
          tc.clearRect(c * CELL_PX, hitCy * CELL_PX, CELL_PX, CELL_PX);
          spawnBrickParticles(c * CELL_PX + 2, hitCy * CELL_PX + 2);
          broke = true;
        }
      }
    } else {
      const rMin = Math.max(0, Math.floor((b.y - 6) / CELL_PX));
      const rMax = Math.min(CELL_N - 1, Math.floor((b.y + 6) / CELL_PX));
      for (let r = rMin; r <= rMax; r++) {
        if (getCell(hitCx, r) === C_BRICK) {
          setCell(hitCx, r, C_EMPTY);
          tc.clearRect(hitCx * CELL_PX, r * CELL_PX, CELL_PX, CELL_PX);
          spawnBrickParticles(hitCx * CELL_PX + 2, r * CELL_PX + 2);
          broke = true;
        }
      }
    }
    if (broke) flowDirty = true;
  }

  function destroySteelAtBullet(b, hitCx, hitCy) {
    let broke = false;
    const tc = terrainLayer.ctx;
    if (b.dir === DIR_UP || b.dir === DIR_DOWN) {
      const subY = (hitCy >> 1) << 1;
      const cMin = Math.max(0, Math.floor((b.x - 6) / CELL_PX));
      const cMax = Math.min(CELL_N - 1, Math.floor((b.x + 6) / CELL_PX));
      for (let r = subY; r <= subY + 1; r++) {
        for (let c = cMin; c <= cMax; c++) {
          if (getCell(c, r) === C_STEEL) {
            setCell(c, r, C_EMPTY);
            tc.clearRect(c * CELL_PX, r * CELL_PX, CELL_PX, CELL_PX);
            spawnSteelParticles(c * CELL_PX + 2, r * CELL_PX + 2);
            broke = true;
          }
        }
      }
    } else {
      const subX = (hitCx >> 1) << 1;
      const rMin = Math.max(0, Math.floor((b.y - 6) / CELL_PX));
      const rMax = Math.min(CELL_N - 1, Math.floor((b.y + 6) / CELL_PX));
      for (let c = subX; c <= subX + 1; c++) {
        for (let r = rMin; r <= rMax; r++) {
          if (getCell(c, r) === C_STEEL) {
            setCell(c, r, C_EMPTY);
            tc.clearRect(c * CELL_PX, r * CELL_PX, CELL_PX, CELL_PX);
            spawnSteelParticles(c * CELL_PX + 2, r * CELL_PX + 2);
            broke = true;
          }
        }
      }
    }
    if (broke) flowDirty = true;
  }

  // -------------------------------------------------------------------------
  // 10. УМНЫЙ ПОИСК ПУТИ (DIJKSTRA БЕЗ АЛЛОКАЦИЙ В КУЧЕ)
  // -------------------------------------------------------------------------
  function subPosCost(gx, gy, brickCost) {
    if (gx < 0 || gy < 0 || gx > SUB_N - 2 || gy > SUB_N - 2) return 1e9;
    let hasBrick = false;
    const cx0 = gx << 1, cy0 = gy << 1;
    for (let dy = 0; dy < 4; dy++) {
      const rowOff = (cy0 + dy) * CELL_N;
      for (let dx = 0; dx < 4; dx++) {
        const cell = grid[rowOff + cx0 + dx];
        if (cell === C_STEEL || cell === C_WATER || cell === C_EAGLE) return 1e9;
        if (cell === C_BRICK) hasBrick = true;
      }
    }
    return hasBrick ? brickCost : 1;
  }

  function computeFlowField(outField, seeds, seedCount, brickCost) {
    const INF = 1e9;
    for (let i = 0; i < outField.length; i++) outField[i] = INF;
    let hSize = 0;

    function push(node, dist) {
      let i = hSize++;
      heapNodes[i] = node;
      heapDists[i] = dist;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapDists[p] <= heapDists[i]) break;
        const tn = heapNodes[p], td = heapDists[p];
        heapNodes[p] = heapNodes[i]; heapDists[p] = heapDists[i];
        heapNodes[i] = tn; heapDists[i] = td;
        i = p;
      }
    }

    for (let i = 0; i < seedCount; i++) {
      const sx = seeds[i * 2], sy = seeds[i * 2 + 1];
      if (sx < 0 || sy < 0 || sx > SUB_N - 2 || sy > SUB_N - 2) continue;
      if (subPosCost(sx, sy, brickCost) >= INF) continue;
      const idx = sy * SUB_N + sx;
      if (outField[idx] > 0) { outField[idx] = 0; push(idx, 0); }
    }

    while (hSize > 0) {
      const curN = heapNodes[0];
      const curD = heapDists[0];
      hSize--;
      if (hSize > 0) {
        heapNodes[0] = heapNodes[hSize];
        heapDists[0] = heapDists[hSize];
        let i = 0;
        while (true) {
          const l = (i << 1) + 1, r = l + 1;
          let s = i;
          if (l < hSize && heapDists[l] < heapDists[s]) s = l;
          if (r < hSize && heapDists[r] < heapDists[s]) s = r;
          if (s === i) break;
          const tn = heapNodes[i], td = heapDists[i];
          heapNodes[i] = heapNodes[s]; heapDists[i] = heapDists[s];
          heapNodes[s] = tn; heapDists[s] = td;
          i = s;
        }
      }

      if (curD > outField[curN]) continue;
      const gx = curN % SUB_N;
      const gy = (curN / SUB_N) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = gx + DX[d], ny = gy + DY[d];
        if (nx < 0 || ny < 0 || nx > SUB_N - 2 || ny > SUB_N - 2) continue;
        const sc = subPosCost(nx, ny, brickCost);
        if (sc >= INF) continue;
        const nIdx = ny * SUB_N + nx;
        const nd = curD + sc;
        if (nd < outField[nIdx]) { outField[nIdx] = nd; push(nIdx, nd); }
      }
    }
  }

  const seedBuf = new Int32Array(20);
  function rebuildFlowFields() {
    const esx = eagleMacroX << 1, esy = eagleMacroY << 1;
    let sc = 0;
    const candX = [esx, esx, esx, esx - 2, esx - 3, esx - 4, esx + 2, esx + 3, esx + 4];
    const candY = [esy - 2, esy - 3, esy - 4, esy, esy, esy, esy, esy, esy];
    for (let i = 0; i < 9; i++) {
      if (subPosCost(candX[i], candY[i], 2.5) < 1e8) {
        seedBuf[sc * 2] = candX[i];
        seedBuf[sc * 2 + 1] = candY[i];
        sc++;
      }
    }
    if (sc === 0) { seedBuf[0] = esx; seedBuf[1] = Math.max(0, esy - 6); sc = 1; }
    computeFlowField(baseField, seedBuf, sc, 2.8);

    let hc = 0;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.alive) continue;
      seedBuf[hc * 2] = Math.max(0, Math.min(SUB_N - 2, Math.round(p.x / 8)));
      seedBuf[hc * 2 + 1] = Math.max(0, Math.min(SUB_N - 2, Math.round(p.y / 8)));
      hc++;
    }
    if (hc === 0) {
      for (let i = 0; i < baseField.length; i++) hunterField[i] = baseField[i];
    } else {
      computeFlowField(hunterField, seedBuf, hc, 4.8);
    }
  }

  function checkLineOfSight(fromX, fromY, targetX, targetY, tw, th) {
    const fcx = fromX + 8, fcy = fromY + 8;
    const dx = (targetX + tw * 0.5) - fcx;
    const dy = (targetY + th * 0.5) - fcy;
    let dir = -1, steps = 0;
    if (Math.abs(dx) <= 9) { dir = dy > 0 ? DIR_DOWN : DIR_UP; steps = Math.floor(Math.abs(dy) / 4); }
    else if (Math.abs(dy) <= 9) { dir = dx > 0 ? DIR_RIGHT : DIR_LEFT; steps = Math.floor(Math.abs(dx) / 4); }
    else return -1;
    let hasBrick = false;
    const ddx = DX[dir] * 4, ddy = DY[dir] * 4;
    for (let s = 2; s < steps; s++) {
      const cell = getCell(Math.floor((fcx + ddx * s) / CELL_PX), Math.floor((fcy + ddy * s) / CELL_PX));
      if (cell === C_STEEL) return -1;
      if (cell === C_BRICK) hasBrick = true;
    }
    return hasBrick ? (dir + 4) : dir;
  }

  function brickAheadOfTank(tank, dir) {
    const tx = tank.x + 8 + DX[dir] * 10;
    const ty = tank.y + 8 + DY[dir] * 10;
    const px = DY[dir] !== 0 ? 4 : 0;
    const py = DX[dir] !== 0 ? 4 : 0;
    return (
      getCell(Math.floor((tx - px) / CELL_PX), Math.floor((ty - py) / CELL_PX)) === C_BRICK ||
      getCell(Math.floor(tx / CELL_PX), Math.floor(ty / CELL_PX)) === C_BRICK ||
      getCell(Math.floor((tx + px) / CELL_PX), Math.floor((ty + py) / CELL_PX)) === C_BRICK
    );
  }

  function chooseAIDirection(e) {
    const ai = isDemoMode ? "smart" : settings.aiLevel;
    const gx = Math.max(0, Math.min(SUB_N - 2, Math.round(e.x / 8)));
    const gy = Math.max(0, Math.min(SUB_N - 2, Math.round(e.y / 8)));
    const field = (e.role === "base") ? baseField : hunterField;

    let bestDir = -1, bestScore = 1e9;
    const curVal = field[gy * SUB_N + gx];

    for (let d = 0; d < 4; d++) {
      const nx = gx + DX[d], ny = gy + DY[d];
      if (nx < 0 || ny < 0 || nx > SUB_N - 2 || ny > SUB_N - 2) continue;
      let val = field[ny * SUB_N + nx];
      if (val >= 1e8) continue;

      const nxPx = nx * 8, nyPx = ny * 8;
      for (let i = 0; i < enemies.length; i++) {
        const o = enemies[i];
        if (!o.alive || o === e || o.spawning) continue;
        const odx = o.x - nxPx, ody = o.y - nyPx;
        if (odx * odx + ody * ody < 210) val += (ai === "hardcore" ? 3.8 : 2.0);
      }

      if (d === e.dir) val -= 0.16;
      if (ai === "normal") val += Math.random() * 1.1;
      else if (ai === "smart") val += Math.random() * 0.42;
      else val += Math.random() * 0.12;

      if (val < bestScore) { bestScore = val; bestDir = d; }
    }

    if (bestDir === -1 || (e.role === "base" && curVal === 0)) {
      const los = checkLineOfSight(e.x, e.y, EAGLE_TX, EAGLE_TY, 16, 16);
      if (los !== -1) return los & 3;
    }
    return bestDir === -1 ? (Math.random() * 4) | 0 : bestDir;
  }

  function updateDemoBotPlayer(p, dt) {
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.botTimer -= dt;
    let targetDir = -1;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.spawning) continue;
      const los = checkLineOfSight(p.x, p.y, e.x, e.y, 16, 16);
      if (los !== -1) {
        targetDir = los & 3;
        if (p.fireCooldown <= 0) { p.dir = targetDir; fireBullet(p); }
        break;
      }
    }
    if (p.botTimer <= 0) {
      if (targetDir !== -1 && Math.random() < 0.6) p.dir = targetDir;
      else {
        let openCount = 0;
        let pick = -1;
        for (let d = 0; d < 4; d++) {
          if (!tankBlockedByMap(p.x + DX[d] * 8, p.y + DY[d] * 8)) {
            openCount++;
            if (Math.random() * openCount < 1) pick = d;
          }
        }
        p.dir = pick !== -1 ? pick : ((Math.random() * 4) | 0);
      }
      p.botTimer = 0.5 + Math.random() * 0.7;
    }
    const moved = moveTankSmooth(p, p.dir, 40 * dt, true);
    if (moved < 0.25) {
      if (brickAheadOfTank(p, p.dir) && p.fireCooldown <= 0) fireBullet(p);
      p.botTimer = Math.min(p.botTimer, 0.15);
    } else if (p.fireCooldown <= 0 && Math.random() < 1.15 * dt) {
      fireBullet(p);
    }
  }

  // -------------------------------------------------------------------------
  // 11. БАЛАНС СКОРОСТЕЙ, СТРЕЛЬБЫ, ЗВЁЗДНОЙ ПРОКАЧКИ И БОНУСОВ
  // -------------------------------------------------------------------------
  const ENEMY_SPEED_BASE = { basic: 29, fast: 43, rapid: 33, heavy: 24 };
  const PLAYER_SPEED_BASE = 46;

  function getEnemySpeedMult() {
    if (isDemoMode) return 1.0;
    if (settings.enemySpeed === "slow") return 0.78;
    if (settings.enemySpeed === "fast") return 1.24;
    return 1.0;
  }

  function getBulletSpeedPx(owner) {
    const base = isDemoMode ? 110 : (
      settings.bulletSpeed === "slow" ? 78 :
      settings.bulletSpeed === "fast" ? 128 : 98
    );
    if (owner.isPlayer) {
      if (owner.stars >= 3) return base * 1.50;
      if (owner.stars >= 1) return base * 1.42;
      return base;
    }
    return owner.type === "rapid" ? base * 1.38 : base * 1.05;
  }

  function getMaxBulletsOnScreen(owner) {
    if (!owner.isPlayer) return 1;
    return owner.stars >= 2 ? 2 : 1;
  }

  function spawnBonus() {
    if (isDemoMode) return;
    const types = ["shield", "star", "clock", "bomb", "shovel", "life"];
    const type = types[(Math.random() * types.length) | 0];
    if (bonuses.length >= 2) bonuses.shift();

    for (let tries = 0; tries < 50; tries++) {
      const mx = 1 + Math.floor(Math.random() * Math.max(1, MACRO_N - 2));
      const my = 1 + Math.floor(Math.random() * Math.max(1, MACRO_N - 3));
      const px = mx * 16, py = my * 16;
      if (px >= EAGLE_TX - 16 && px <= EAGLE_TX + 16 && py >= EAGLE_TY - 16) continue;
      let bad = false;
      for (let r = 0; r < 4 && !bad; r++) {
        for (let c = 0; c < 4; c++) {
          const cell = getCell(mx * 4 + c, my * 4 + r);
          if (cell === C_WATER || cell === C_STEEL) { bad = true; break; }
        }
      }
      if (!bad) {
        bonuses.push({ type: type, x: px, y: py, life: 12 + Math.random() * 3 });
        SFX.bonusSpawn();
        return;
      }
    }
  }

  function createPlayerFromSlot(slot) {
    const sp = PLAYER_SPAWNS[slot.idx];
    return {
      idx: slot.idx,
      colorIdx: slot.colorIdx,
      kbScheme: slot.kbScheme,
      gpIndex: slot.gpIndex,
      isPlayer: true,
      x: sp.x, y: sp.y,
      dir: DIR_UP,
      iceDir: -1, iceTimer: 0,
      frame: 0, trackAnim: 0,
      alive: true,
      spawning: true,
      spawnTimer: isDemoMode ? 0.45 : 0.85,
      shieldTimer: isDemoMode ? 2.0 : 3.2,
      lives: settings.lives,
      score: 0,
      stars: (!isDemoMode && cheats.maxGrade) ? 3 : 0,
      fireCooldown: 0,
      respawnTimer: 0,
      botTimer: 0.2
    };
  }

  function respawnPlayer(p) {
    const sp = PLAYER_SPAWNS[p.idx];
    p.x = sp.x; p.y = sp.y;
    p.dir = DIR_UP;
    p.iceDir = -1; p.iceTimer = 0;
    p.alive = true;
    p.spawning = true;
    p.spawnTimer = isDemoMode ? 0.4 : 0.8;
    p.shieldTimer = isDemoMode ? 1.8 : 2.8;
    p.fireCooldown = 0;
    if (!isDemoMode && cheats.maxGrade) p.stars = 3;
  }

  function initDemoBattle() {
    isDemoMode = true;
    SFX.mutedForDemo = true;
    demoResetTimer = 0;
    clearPools();
    const tpl = Math.random() < 0.55
      ? adaptTemplateToSize(CLASSIC_LEVELS_13[(Math.random() * CLASSIC_LEVELS_13.length) | 0], MACRO_N)
      : generateRandomMapTemplate(MACRO_N);
    buildLevelFromTemplate(tpl);
    stage = 1;
    players = [];
    const mid = eagleMacroX * 16;
    const demoPosX = [Math.max(16, mid - 64), mid, Math.min(FIELD_PX - 32, mid + 64)];
    const demoPosY = [Math.max(32, EAGLE_TY - 48), Math.max(32, EAGLE_TY - 64), Math.max(32, EAGLE_TY - 48)];
    for (let i = 0; i < 3; i++) {
      const p = createPlayerFromSlot({ idx: i, colorIdx: i, kbScheme: null, gpIndex: null });
      p.lives = 99;
      p.stars = i;
      p.spawning = false;
      p.shieldTimer = 1.0;
      p.x = demoPosX[i];
      p.y = demoPosY[i];
      players.push(p);
    }
    enemies = [];
    bonuses = [];
    enemiesLeftToSpawn = 999;
    maxActiveEnemies = MACRO_N >= 17 ? 6 : 5;
    enemySpawnTimer = 0.25;
    spawnedEnemyCount = 0;
    freezeTimer = 0;
    stageBannerTimer = 0;
    stageClearTimer = 0;
    gameOverAnim = 0;
    for (let i = 0; i < 3; i++) spawnEnemy(true);
    rebuildFlowFields();
    lastHudKey = "";
  }

  function startNewGame() {
    isDemoMode = false;
    SFX.mutedForDemo = false;
    SFX.enabled = settings.sound;
    applyMapSizeMetrics(settings.mapSize);
    stage = 1;
    players = [];
    for (let i = 0; i < lobbySlots.length; i++) {
      if (lobbySlots[i].active) players.push(createPlayerFromSlot(lobbySlots[i]));
    }
    if (players.length === 0) {
      lobbySlots[0].active = true;
      players.push(createPlayerFromSlot(lobbySlots[0]));
    }
    startStage(1);
    showScreen("playing");
    SFX.start();
  }

  function startStage(num) {
    stage = num;
    clearPools();
    buildLevelFromTemplate(pickStageTemplate(stage));
    enemies = [];
    bonuses = [];

    const sizeBonus = MACRO_N === 17 ? 4 : (MACRO_N === 11 ? -4 : 0);
    const pBonus = Math.max(0, (players.length - 1) * 2);
    enemiesLeftToSpawn = Math.max(12, Math.min(20, 20 + sizeBonus + pBonus));
    maxActiveEnemies = Math.min(8, 4 + (MACRO_N === 17 ? 1 : 0) + (players.length >= 3 ? 2 : (players.length === 2 ? 1 : 0)) + (settings.aiLevel === "hardcore" ? 1 : 0));

    enemySpawnTimer = 0.7;
    enemySpawnIndex = 0;
    spawnedEnemyCount = 0;
    freezeTimer = 0;
    stageClearTimer = 0;
    gameOverAnim = 0;
    stageBannerTimer = 1.6;
    screenShake = 0;

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.lives > 0 || cheats.infLives) {
        if (cheats.infLives && p.lives < 1) p.lives = settings.lives;
        respawnPlayer(p);
      } else p.alive = false;
    }
    rebuildFlowFields();
    flowDirty = false;
    flowTimer = 0;
    lastHudKey = "";
  }

  function spawnEnemy(instant) {
    if (enemiesLeftToSpawn <= 0 || enemies.length >= maxActiveEnemies) return;
    let chosen = null;
    for (let a = 0; a < 3; a++) {
      const idx = (enemySpawnIndex + a) % ENEMY_SPAWNS.length;
      const sp = ENEMY_SPAWNS[idx];
      let blocked = false;
      for (let i = 0; i < players.length; i++) {
        if (players[i].alive && rectsOverlap(sp.x, sp.y, 16, 16, players[i].x, players[i].y, 16, 16)) { blocked = true; break; }
      }
      if (!blocked) {
        for (let i = 0; i < enemies.length; i++) {
          if (rectsOverlap(sp.x, sp.y, 16, 16, enemies[i].x, enemies[i].y, 16, 16)) { blocked = true; break; }
        }
      }
      if (!blocked) { chosen = sp; enemySpawnIndex = (idx + 1) % ENEMY_SPAWNS.length; break; }
    }
    if (!chosen) { enemySpawnTimer = 0.45; return; }

    spawnedEnemyCount++;
    if (!isDemoMode) enemiesLeftToSpawn--;
    const r = Math.random();
    const hc = (!isDemoMode && settings.aiLevel === "hardcore");
    const heavyChance = Math.min(0.36, (hc ? 0.22 : 0.14) + (stage - 1) * 0.04);
    let type = "basic";
    if (r < heavyChance) type = "heavy";
    else if (r < heavyChance + 0.22) type = "rapid";
    else if (r < heavyChance + 0.48) type = "fast";

    const isBonus = isDemoMode
      ? (spawnedEnemyCount % 5 === 0)
      : (spawnedEnemyCount === 4 || spawnedEnemyCount === 11 || spawnedEnemyCount === 18);

    enemies.push({
      isPlayer: false,
      type: type,
      role: (spawnedEnemyCount & 1) === 0 ? "base" : "hunter",
      x: chosen.x, y: chosen.y,
      dir: DIR_DOWN,
      frame: 0, trackAnim: 0,
      alive: true,
      spawning: !instant,
      spawnTimer: instant ? 0 : 0.9,
      hp: type === "heavy" ? 4 : 1,
      maxHp: type === "heavy" ? 4 : 1,
      hitFlash: 0,
      isBonus: isBonus,
      speed: ENEMY_SPEED_BASE[type] * getEnemySpeedMult() * (hc ? 1.08 : 1.0),
      scoreVal: type === "heavy" ? 400 : (type === "rapid" ? 300 : (type === "fast" ? 200 : 100)),
      fireCooldown: 0.7 + Math.random() * 0.8,
      decisionTimer: 0.1,
      stuckTimer: 0,
      overrideDir: -1,
      overrideTimer: 0
    });

    enemySpawnTimer = isDemoMode ? 1.6 : Math.max(1.1, (hc ? 2.1 : 3.0) - stage * 0.18);
  }

  function fireBullet(owner) {
    if (!owner.alive || owner.spawning) return false;
    const maxB = getMaxBulletsOnScreen(owner);
    let activeCount = 0;
    let freeSlot = null;
    for (let i = 0; i < MAX_BULLETS; i++) {
      const b = bulletPool[i];
      if (b.active) {
        if (b.owner === owner) activeCount++;
      } else if (freeSlot === null) {
        freeSlot = b;
      }
    }
    if (activeCount >= maxB || freeSlot === null) return false;

    const dir = owner.dir;
    freeSlot.active = true;
    freeSlot.owner = owner;
    freeSlot.fromPlayer = owner.isPlayer;
    freeSlot.powered = ((owner.isPlayer && owner.stars >= 2) || (!owner.isPlayer && owner.type === "rapid")) ? 1 : 0;
    freeSlot.canBreakSteel = owner.isPlayer && owner.stars >= 3;
    freeSlot.x = owner.x + 8 + DX[dir] * 7;
    freeSlot.y = owner.y + 8 + DY[dir] * 7;
    freeSlot.dir = dir;
    freeSlot.speed = getBulletSpeedPx(owner);

    if (owner.isPlayer) SFX.shoot();
    owner.fireCooldown = owner.isPlayer
      ? (owner.stars >= 2 ? 0.16 : 0.22)
      : (owner.type === "rapid" ? 0.30 : 0.52);
    return true;
  }

  function updateScore(player, pts) {
    if (isDemoMode || !player || !player.isPlayer) return;
    player.score += pts;
    if (player.score > hiScore) {
      hiScore = player.score;
      try { localStorage.setItem("tanchiki_hi", String(hiScore)); } catch (e) {}
    }
  }

  function killPlayer(p) {
    if (!p.alive) return;
    if ((!isDemoMode && cheats.godMode) || p.shieldTimer > 0) return;
    p.alive = false;
    if (!isDemoMode && !cheats.infLives) p.lives = Math.max(0, p.lives - 1);
    if (!isDemoMode && !cheats.maxGrade) p.stars = 0;
    spawnExplosion(p.x + 8, p.y + 8, true);
    SFX.bigExplode();

    if (isDemoMode) { p.respawnTimer = 1.6; return; }
    if (p.lives > 0 || cheats.infLives) p.respawnTimer = 1.5;

    let anyLeft = false;
    for (let i = 0; i < players.length; i++) {
      if (players[i].alive || players[i].lives > 0 || cheats.infLives) anyLeft = true;
    }
    if (!anyLeft && gameOverAnim === 0) triggerGameOver("ВСЕ ТАНКИ УНИЧТОЖЕНЫ");
  }

  function triggerGameOver(reason) {
    if (isDemoMode) { demoResetTimer = 1.8; return; }
    if (gameOverAnim > 0) return;
    gameOverReason = reason;
    gameOverAnim = 0.01;
    SFX.gameOver();
  }

  // -------------------------------------------------------------------------
  // 12. ОБНОВЛЕНИЕ СИМУЛЯЦИИ
  // -------------------------------------------------------------------------
  function updateSimulation(dt, gps) {
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt);
    if (stageBannerTimer > 0) stageBannerTimer = Math.max(0, stageBannerTimer - dt);

    if (isDemoMode && demoResetTimer > 0) {
      demoResetTimer -= dt;
      if (demoResetTimer <= 0) initDemoBattle();
    }

    if (!isDemoMode && cheats.steelBase) shovelTimer = 0;
    else if (shovelTimer > 0) {
      const prev = shovelTimer;
      shovelTimer = Math.max(0, shovelTimer - dt);
      if (shovelTimer === 0) setEagleWall(C_BRICK);
      else if (shovelTimer < 3.0) {
        const flashSteel = (Math.floor(shovelTimer * 6) & 1) === 0;
        if (flashSteel !== ((Math.floor(prev * 6) & 1) === 0)) setEagleWall(flashSteel ? C_STEEL : C_BRICK);
      }
    }

    if (freezeTimer > 0) freezeTimer = Math.max(0, freezeTimer - dt);

    flowTimer += dt;
    if (flowDirty || flowTimer >= 0.32) {
      rebuildFlowFields();
      flowDirty = false;
      flowTimer = 0;
    }

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.alive) {
        if ((isDemoMode || p.lives > 0 || cheats.infLives) && p.respawnTimer > 0) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) respawnPlayer(p);
        }
        continue;
      }
      if (p.spawning) {
        p.spawnTimer -= dt;
        if (p.spawnTimer <= 0) p.spawning = false;
        continue;
      }
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);

      if (isDemoMode) {
        updateDemoBotPlayer(p, dt);
      } else if (gameOverAnim === 0) {
        const inp = readPlayerInput(p, gps);
        const onIce = tankOnIce(p);
        if (inp.dir !== -1) {
          moveTankSmooth(p, inp.dir, PLAYER_SPEED_BASE * dt, true);
          if (onIce) { p.iceDir = inp.dir; p.iceTimer = 0.28; }
          else p.iceTimer = 0;
        } else if (onIce && p.iceTimer > 0 && p.iceDir !== -1) {
          p.iceTimer -= dt;
          moveTankSmooth(p, p.iceDir, 36 * (p.iceTimer / 0.28) * dt, true);
        }
        if (inp.fire && p.fireCooldown <= 0) fireBullet(p);
      }

      if (!isDemoMode) {
        for (let b = bonuses.length - 1; b >= 0; b--) {
          const bn = bonuses[b];
          if (rectsOverlap(p.x + 1, p.y + 1, 14, 14, bn.x + 1, bn.y + 1, 14, 14)) {
            applyBonus(p, bn);
            bonuses.splice(b, 1);
          }
        }
      }
    }

    if (enemiesLeftToSpawn > 0 && enemies.length < maxActiveEnemies) {
      enemySpawnTimer -= dt;
      if (enemySpawnTimer <= 0) spawnEnemy(false);
    }

    const frozen = freezeTimer > 0 || (!isDemoMode && cheats.freezeEnemies);
    const aiLevel = isDemoMode ? "smart" : settings.aiLevel;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.spawning) {
        e.spawnTimer -= dt;
        if (e.spawnTimer <= 0) e.spawning = false;
        continue;
      }
      if (frozen) continue;

      if (e.fireCooldown > 0) e.fireCooldown = Math.max(0, e.fireCooldown - dt);
      if (e.overrideTimer > 0) e.overrideTimer = Math.max(0, e.overrideTimer - dt);

      let aimDir = -1, aimUrgent = false;
      if (eagleAlive) {
        const elos = checkLineOfSight(e.x, e.y, EAGLE_TX, EAGLE_TY, 16, 16);
        if (elos !== -1 && (e.role === "base" || Math.abs(e.y - EAGLE_TY) <= 96)) {
          aimDir = elos & 3; aimUrgent = true;
        }
      }
      if (aimDir === -1) {
        for (let pi = 0; pi < players.length; pi++) {
          const p = players[pi];
          if (!p.alive || p.spawning) continue;
          const plos = checkLineOfSight(e.x, e.y, p.x, p.y, 16, 16);
          if (plos !== -1) {
            const hasBrick = (plos & 4) !== 0;
            if (!hasBrick) { aimDir = plos & 3; aimUrgent = (aiLevel !== "normal"); break; }
            else if (aiLevel === "hardcore") { aimDir = plos & 3; aimUrgent = true; break; }
          }
        }
      }

      e.decisionTimer -= dt;
      if (aimUrgent && aimDir !== -1 && e.fireCooldown <= 0) {
        e.dir = aimDir; fireBullet(e);
      } else if (e.overrideTimer > 0 && e.overrideDir !== -1) {
        moveTankSmooth(e, e.overrideDir, e.speed * dt, false);
      } else {
        const aligned = (Math.abs(e.x - Math.round(e.x / 8) * 8) < 1.5) &&
                        (Math.abs(e.y - Math.round(e.y / 8) * 8) < 1.5);
        if (e.decisionTimer <= 0 && (aligned || e.stuckTimer > 0.25)) {
          e.dir = chooseAIDirection(e);
          e.decisionTimer = aiLevel === "hardcore" ? 0.16 : (aiLevel === "smart" ? 0.28 : 0.65);
        }
        const moved = moveTankSmooth(e, e.dir, e.speed * dt, false);
        if (moved < e.speed * dt * 0.25) {
          e.stuckTimer += dt;
          if (brickAheadOfTank(e, e.dir) && e.fireCooldown <= 0) fireBullet(e);
          else if (e.stuckTimer > 0.5) {
            e.overrideDir = (e.dir + 1 + ((Math.random() * 3) | 0)) & 3;
            e.overrideTimer = 0.6;
            e.stuckTimer = 0;
            e.decisionTimer = 0.1;
          }
        } else {
          e.stuckTimer = Math.max(0, e.stuckTimer - dt * 2);
        }
      }

      if (e.fireCooldown <= 0) {
        const fireChance = (e.type === "rapid" ? 2.0 : 1.0) * (aiLevel === "hardcore" ? 1.55 : (aiLevel === "smart" ? 1.0 : 0.6));
        if (aimDir === e.dir || brickAheadOfTank(e, e.dir) || Math.random() < fireChance * dt) {
          fireBullet(e);
        }
      }
    }

    for (let i = 0; i < MAX_BULLETS; i++) {
      const b = bulletPool[i];
      if (!b.active) continue;
      let remaining = b.speed * dt;
      const bdx = DX[b.dir], bdy = DY[b.dir];
      const pxOff = bdy !== 0 ? 1.5 : 0;
      const pyOff = bdx !== 0 ? 1.5 : 0;

      while (remaining > 0 && b.active) {
        const step = remaining < 1 ? remaining : 1;
        b.x += bdx * step;
        b.y += bdy * step;
        remaining -= step;

        if (b.x < 1 || b.y < 1 || b.x >= FIELD_PX - 1 || b.y >= FIELD_PX - 1) {
          b.active = false; spawnExplosion(b.x, b.y, false);
          if (b.fromPlayer) SFX.steel();
          break;
        }

        const cxA = Math.floor((b.x - pxOff) / CELL_PX);
        const cyA = Math.floor((b.y - pyOff) / CELL_PX);
        const cxB = Math.floor((b.x + pxOff) / CELL_PX);
        const cyB = Math.floor((b.y + pyOff) / CELL_PX);
        const cA = getCell(cxA, cyA);
        const cB = getCell(cxB, cyB);

        if (cA === C_BRICK || cB === C_BRICK) {
          destroyBrickAtBullet(b, cA === C_BRICK ? cxA : cxB, cA === C_BRICK ? cyA : cyB);
          b.active = false; spawnExplosion(b.x, b.y, false);
          if (b.fromPlayer) SFX.brick();
          break;
        }
        if (cA === C_STEEL || cB === C_STEEL) {
          if (b.canBreakSteel) {
            destroySteelAtBullet(b, cA === C_STEEL ? cxA : cxB, cA === C_STEEL ? cyA : cyB);
            if (b.fromPlayer) SFX.brick();
          } else {
            spawnSteelParticles(b.x, b.y);
            if (b.fromPlayer) SFX.steel();
          }
          b.active = false; spawnExplosion(b.x, b.y, false);
          break;
        }
        if (cA === C_EAGLE || cB === C_EAGLE) {
          b.active = false; spawnExplosion(b.x, b.y, false);
          if (!b.fromPlayer && eagleAlive) {
            eagleAlive = false;
            spawnExplosion(EAGLE_TX + 8, EAGLE_TY + 8, true);
            SFX.bigExplode();
            triggerGameOver("БАЗА УНИЧТОЖЕНА");
          } else if (b.fromPlayer) SFX.steel();
          break;
        }

        if (b.fromPlayer) {
          for (let ei = enemies.length - 1; ei >= 0; ei--) {
            const e = enemies[ei];
            if (!e.alive || e.spawning) continue;
            if (b.x >= e.x && b.x <= e.x + 16 && b.y >= e.y && b.y <= e.y + 16) {
              b.active = false;
              e.hp--;
              if (e.isBonus) { e.isBonus = false; spawnBonus(); }
              if (e.hp <= 0) {
                e.alive = false;
                spawnExplosion(e.x + 8, e.y + 8, true);
                SFX.explode();
                updateScore(b.owner, e.scoreVal);
                spawnPopup(e.x + 8, e.y + 4, e.scoreVal, "#fcfc74");
                enemies.splice(ei, 1);
              } else {
                e.hitFlash = 0.14;
                spawnExplosion(b.x, b.y, false);
                SFX.armorHit();
              }
              break;
            }
          }
          if (b.active && !isDemoMode && settings.friendlyFire) {
            for (let pi = 0; pi < players.length; pi++) {
              const p = players[pi];
              if (!p.alive || p.spawning || p === b.owner) continue;
              if (b.x >= p.x + 1 && b.x <= p.x + 15 && b.y >= p.y + 1 && b.y <= p.y + 15) {
                b.active = false;
                if (cheats.godMode || p.shieldTimer > 0) { spawnSteelParticles(b.x, b.y); SFX.steel(); }
                else killPlayer(p);
                break;
              }
            }
          }
        } else {
          for (let pi = 0; pi < players.length; pi++) {
            const p = players[pi];
            if (!p.alive || p.spawning) continue;
            if (b.x >= p.x + 1 && b.x <= p.x + 15 && b.y >= p.y + 1 && b.y <= p.y + 15) {
              b.active = false;
              if ((!isDemoMode && cheats.godMode) || p.shieldTimer > 0) { spawnSteelParticles(b.x, b.y); SFX.steel(); }
              else killPlayer(p);
              break;
            }
          }
        }
      }
    }

    for (let i = 0; i < MAX_BULLETS; i++) {
      const a = bulletPool[i];
      if (!a.active) continue;
      for (let j = i + 1; j < MAX_BULLETS; j++) {
        const b = bulletPool[j];
        if (!b.active || a.fromPlayer === b.fromPlayer) continue;
        if (Math.abs(a.x - b.x) <= 4 && Math.abs(a.y - b.y) <= 4) {
          a.active = false; b.active = false;
          spawnExplosion((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, false);
          break;
        }
      }
    }

    for (let i = bonuses.length - 1; i >= 0; i--) {
      const bn = bonuses[i];
      bn.life -= dt;
      if (bn.life <= 0) {
        spawnBonusFadeParticles(bn.x, bn.y);
        SFX.bonusExpire();
        bonuses.splice(i, 1);
      }
    }
    for (let i = 0; i < MAX_EXPLOSIONS; i++) {
      const ex = explosionPool[i];
      if (!ex.active) continue;
      ex.t += dt;
      if (ex.t >= ex.dur) ex.active = false;
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = particlePool[i];
      if (!pt.active) continue;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 90 * dt; pt.life -= dt;
      if (pt.life <= 0) pt.active = false;
    }
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = popupPool[i];
      if (!pop.active) continue;
      pop.t += dt; pop.y -= 14 * dt;
      if (pop.t >= pop.dur) pop.active = false;
    }

    if (!isDemoMode && gameOverAnim === 0 && enemiesLeftToSpawn === 0 && enemies.length === 0) {
      if (stageClearTimer === 0) { stageClearTimer = 2.0; SFX.stageClear(); }
      else { stageClearTimer -= dt; if (stageClearTimer <= 0) startStage(stage + 1); }
    }

    if (!isDemoMode && gameOverAnim > 0) {
      gameOverAnim += dt;
      if (gameOverAnim >= 2.2) openGameOverOverlay();
    }
  }

  function applyBonus(p, bn) {
    SFX.bonus();
    updateScore(p, 500);
    spawnPopup(bn.x + 8, bn.y + 4, 500, "#98f0f8");
    if (bn.type === "shield") p.shieldTimer = 10.0;
    else if (bn.type === "star") p.stars = Math.min(3, p.stars + 1);
    else if (bn.type === "clock") freezeTimer = 8.0;
    else if (bn.type === "shovel") { shovelTimer = 12.0; setEagleWall(C_STEEL); }
    else if (bn.type === "life") p.lives = Math.min(9, p.lives + 1);
    else if (bn.type === "bomb") {
      SFX.bigExplode();
      for (let i = enemies.length - 1; i >= 0; i--) {
        spawnExplosion(enemies[i].x + 8, enemies[i].y + 8, true);
        updateScore(p, enemies[i].scoreVal);
      }
      enemies = [];
    }
  }

  // -------------------------------------------------------------------------
  // 13. ОТРИСОВКА КАДРА (КРИСТАЛЬНО ЧЁТКИЙ ПИКСЕЛЬ-АРТ)
  // -------------------------------------------------------------------------
  function refreshHudCacheIfNeeded() {
    const enemyCount = isDemoMode ? 12 : Math.min(20, enemiesLeftToSpawn + enemies.length);
    const cheatOn = !isDemoMode && anyCheatActive();
    let key = enemyCount + "|" + stage + "|" + (cheatOn ? 1 : 0) + "|" + (cheats.infLives ? 1 : 0) + "|" + players.length;
    for (let i = 0; i < players.length; i++) key += "," + players[i].colorIdx + ":" + players[i].lives;
    if (key === lastHudKey) return;
    lastHudKey = key;

    const hc = hudLayer.ctx;
    forceSharp(hc);
    hc.clearRect(0, 0, HUD_W, CANVAS_H);

    const useBig = MACRO_N >= 13;
    const eIcon = (useBig && SPR.icons.enemy10) ? SPR.icons.enemy10 : SPR.icons.enemy;
    const eColX = useBig ? 16 : 17;
    const eColStep = useBig ? 13 : 11;
    const eStartY = MACRO_N === 11 ? 6 : 8;
    const eStepY = MACRO_N === 11 ? 8 : (MACRO_N === 13 ? 10 : 11);

    for (let i = 0; i < enemyCount; i++) {
      hc.drawImage(eIcon, Math.floor(eColX + (i & 1) * eColStep), Math.floor(eStartY + (i >> 1) * eStepY));
    }

    const pStartY = MACRO_N === 11 ? 90 : (MACRO_N === 13 ? 114 : 132);
    const pStepY = MACRO_N === 11 ? 13 : (MACRO_N === 13 ? 15 : 17);
    const pIconSize = useBig ? 10 : 8;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const py = Math.floor(pStartY + i * pStepY);
      const col = TANK_COLORS[p.colorIdx].css;
      drawPixelText(hc, (p.idx + 1) + "P", 7, py + (useBig ? 2 : 1), col, 1);
      const pIcon = (useBig && SPR.icons.playerLife10) ? SPR.icons.playerLife10[p.colorIdx] : SPR.icons.playerLife[p.colorIdx];
      hc.drawImage(pIcon, 21, py);
      const lTxt = (!isDemoMode && cheats.infLives) ? "IN" : String(p.lives);
      drawPixelText(hc, lTxt, 21 + pIconSize + 4, py + (useBig ? 2 : 1), "#141418", 1);
    }

    if (cheatOn) drawPixelText(hc, "CHT", 18, CANVAS_H - 42, "#ff7858", 1);

    const flagY = CANVAS_H - 29;
    hc.drawImage(SPR.icons.flag, 10, flagY);
    const stStr = stage < 10 ? "0" + stage : String(stage);
    drawPixelText(hc, stStr, 29, flagY + 6, "#141418", 1);
  }

  function render() {
    forceSharp(ctx);
    ctx.drawImage(staticBgLayer.canvas, 0, 0);

    const shaking = screenShake > 0;
    let ox = FX, oy = FY;
    if (shaking) {
      ox = Math.floor(FX + (Math.random() - 0.5) * 4);
      oy = Math.floor(FY + (Math.random() - 0.5) * 4);
      ctx.save();
      ctx.beginPath();
      ctx.rect(FX, FY, FIELD_PX, FIELD_PX);
      ctx.clip();
      ctx.fillStyle = "#000000";
      ctx.fillRect(FX, FY, FIELD_PX, FIELD_PX);
    }

    if (waterTiles.length > 0) {
      const wFrame = SPR.water[Math.floor(animTime * 2) & 1];
      for (let i = 0; i < waterTiles.length; i++) {
        ctx.drawImage(wFrame, Math.floor(ox + waterTiles[i].x), Math.floor(oy + waterTiles[i].y));
      }
    }

    ctx.drawImage(terrainLayer.canvas, ox, oy);
    ctx.drawImage(eagleAlive ? SPR.eagleAlive : SPR.eagleDead, ox + EAGLE_TX, oy + EAGLE_TY);

    const enemiesFrozen = freezeTimer > 0 || (!isDemoMode && cheats.freezeEnemies);
    const freezeBlink = enemiesFrozen && ((Math.floor(animTime * 6) & 1) === 0);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      const ex = Math.floor(ox + e.x);
      const ey = Math.floor(oy + e.y);
      if (e.spawning) {
        const sIdx = Math.floor((0.9 - e.spawnTimer) * 14) & 3;
        ctx.drawImage(SPR.spawnStar[sIdx], ex, ey);
        continue;
      }
      ctx.drawImage(SPR.getEnemySprite(e.type, e.hp, e.frame, e.dir, e.isBonus, animTime, e.hitFlash), ex, ey);
      if (freezeBlink) {
        ctx.fillStyle = "rgba(150,230,255,0.32)";
        ctx.fillRect(ex + 1, ey + 1, 14, 14);
      }
    }

    const shieldBright = (Math.floor(animTime * 18) & 1) === 0;
    const godModeOn = !isDemoMode && cheats.godMode;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.alive) continue;
      const px = Math.floor(ox + p.x);
      const py = Math.floor(oy + p.y);
      if (p.spawning) {
        const sIdx = Math.floor((0.85 - p.spawnTimer) * 14) & 3;
        ctx.drawImage(SPR.spawnStar[sIdx], px, py);
        continue;
      }
      const tier = p.stars > 3 ? 3 : (p.stars < 0 ? 0 : p.stars);
      ctx.drawImage(SPR.players[p.colorIdx][tier][p.frame][p.dir], px, py);

      if (p.shieldTimer > 0 || godModeOn) {
        ctx.fillStyle = godModeOn ? (shieldBright ? "#fcfc74" : "#ff8844") : (shieldBright ? "#ffffff" : "#88e0ff");
        const sh = shieldBright ? 0 : 1;
        for (let k = 0; k < 16; k += 2) {
          const off = (k + sh) & 15;
          ctx.fillRect(px + off, py, 1, 1);
          ctx.fillRect(px + off, py + 15, 1, 1);
          ctx.fillRect(px, py + off, 1, 1);
          ctx.fillRect(px + 15, py + off, 1, 1);
        }
      }
    }

    for (let i = 0; i < MAX_BULLETS; i++) {
      const b = bulletPool[i];
      if (!b.active) continue;
      ctx.drawImage(SPR.bullets[b.powered][b.dir], Math.floor(ox + b.x - 4), Math.floor(oy + b.y - 4));
    }

    ctx.drawImage(bushLayer.canvas, ox, oy);

    if (!isDemoMode && settings.showNames) {
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive || p.spawning) continue;
        const lbl = "P" + (p.idx + 1);
        const tw = pixelTextWidth(lbl, 1);
        const lx = Math.floor(ox + p.x + 8 - tw * 0.5);
        const ly = Math.max(FY + 1, Math.floor(oy + p.y - 8));
        drawPixelText(ctx, lbl, lx + 1, ly + 1, "#000000", 1);
        drawPixelText(ctx, lbl, lx, ly, TANK_COLORS[p.colorIdx].css, 1);
      }
    }

    const bnAlt = (Math.floor(animTime * 5) & 1) === 1;
    const bnFastHide = (Math.floor(animTime * 14) & 1) === 0;
    for (let i = 0; i < bonuses.length; i++) {
      const bn = bonuses[i];
      if (bn.life < 4.0 && bnFastHide) continue;
      const spr = (bnAlt && SPR.bonusesAlt && SPR.bonusesAlt[bn.type]) ? SPR.bonusesAlt[bn.type] : SPR.bonuses[bn.type];
      ctx.drawImage(spr, Math.floor(ox + bn.x), Math.floor(oy + bn.y));
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = particlePool[i];
      if (!pt.active) continue;
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(ox + pt.x), Math.floor(oy + pt.y), pt.size, pt.size);
    }

    for (let i = 0; i < MAX_EXPLOSIONS; i++) {
      const ex = explosionPool[i];
      if (!ex.active) continue;
      let prog = ex.t / ex.dur;
      if (prog > 0.999) prog = 0.999;
      if (ex.big) {
        ctx.drawImage(SPR.expBig[Math.floor(prog * SPR.expBig.length)], Math.floor(ox + ex.x - 16), Math.floor(oy + ex.y - 16));
      } else {
        ctx.drawImage(SPR.expSmall[Math.floor(prog * SPR.expSmall.length)], Math.floor(ox + ex.x - 8), Math.floor(oy + ex.y - 8));
      }
    }

    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = popupPool[i];
      if (!pop.active) continue;
      drawPixelText(ctx, pop.text, Math.floor(ox + pop.x - pixelTextWidth(pop.text, 1) * 0.5), Math.floor(oy + pop.y), pop.color, 1);
    }

    if (!isDemoMode && stageBannerTimer > 0 && screenState === "playing") {
      const lbl = "STAGE " + stage;
      const tw = pixelTextWidth(lbl, 2);
      const bx = Math.floor(FX + (FIELD_PX - tw) * 0.5);
      const by = Math.floor(FY + FIELD_PX * 0.5 - 10);
      ctx.fillStyle = "#000000";
      ctx.fillRect(bx - 8, by - 5, tw + 16, 24);
      drawPixelText(ctx, lbl, bx, by, "#f4f090", 2);
    }
    if (!isDemoMode && stageClearTimer > 0 && gameOverAnim === 0) {
      const lbl = "CLEAR!";
      const tw = pixelTextWidth(lbl, 2);
      const bx = Math.floor(FX + (FIELD_PX - tw) * 0.5);
      const by = Math.floor(FY + FIELD_PX * 0.5 - 8);
      ctx.fillStyle = "#000000";
      ctx.fillRect(bx - 8, by - 5, tw + 16, 24);
      drawPixelText(ctx, lbl, bx, by, "#94e870", 2);
    }
    if (!isDemoMode && gameOverAnim > 0) {
      const p = gameOverAnim > 1.4 ? 1 : (gameOverAnim / 1.4);
      const targetY = Math.floor(FY + FIELD_PX * 0.5 - 16);
      const curY = Math.floor((FY + FIELD_PX) - p * ((FY + FIELD_PX) - targetY));
      const w1 = pixelTextWidth("GAME", 2), w2 = pixelTextWidth("OVER", 2);
      const x1 = Math.floor(FX + (FIELD_PX - w1) * 0.5);
      const x2 = Math.floor(FX + (FIELD_PX - w2) * 0.5);
      drawPixelText(ctx, "GAME", x1 + 1, curY + 1, "#400808", 2);
      drawPixelText(ctx, "GAME", x1, curY, "#e83820", 2);
      drawPixelText(ctx, "OVER", x2 + 1, curY + 19, "#400808", 2);
      drawPixelText(ctx, "OVER", x2, curY + 18, "#e83820", 2);
    }

    if (shaking) ctx.restore();

    refreshHudCacheIfNeeded();
    ctx.drawImage(hudLayer.canvas, FX + FIELD_PX, 0);
  }

  function anyCheatActive() {
    for (let i = 0; i < CHEAT_KEYS.length; i++) {
      if (cheats[CHEAT_KEYS[i]]) return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // 14. UI: ЧИСТЫЕ 8-БИТНЫЕ ЭКРАНЫ БЕЗ ПЛАШЕК И РАМОК
  // -------------------------------------------------------------------------
  const overlays = {
    menu: document.getElementById("menu-overlay"),
    lobby: document.getElementById("lobby-overlay"),
    settings: document.getElementById("settings-overlay"),
    editor: document.getElementById("editor-overlay"),
    cheats: document.getElementById("cheats-overlay"),
    paused: document.getElementById("pause-overlay"),
    gameover: document.getElementById("gameover-overlay")
  };

  function showScreen(name) {
    screenState = name;
    for (const k in overlays) overlays[k].classList.toggle("hidden", k !== name);
    lastLobbyFrameKey = -1;
    lastCursorFrame = -1;
    editorDirty = true;
    fitCanvas();
  }

  function openMainMenu() {
    if (!isDemoMode) initDemoBattle();
    mainMenuFocus = 0;
    refreshMainMenuUI();
    showScreen("menu");
    updateGamepadStatus();
  }

  function refreshMainMenuUI() {
    const btns = document.querySelectorAll("#main-nav .menu-item");
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle("active", i === mainMenuFocus);
    document.getElementById("menu-hi").textContent = "HI- " + String(hiScore).padStart(5, "0");
  }

  document.querySelectorAll("#main-nav .menu-item").forEach(function (btn) {
    const idx = parseInt(btn.getAttribute("data-midx"), 10);
    btn.addEventListener("mouseenter", function () { mainMenuFocus = idx; refreshMainMenuUI(); });
    btn.addEventListener("click", function () {
      SFX.unlock(); SFX.menuSelect(); activateMainMenuItem(idx);
    });
  });

  function activateMainMenuItem(idx) {
    if (idx === 0) openLobby();
    else if (idx === 1) openSettings();
    else if (idx === 2) openEditor();
    else if (idx === 3) openCheats();
  }

  // ---- ЛОББИ ----
  const slotCanvases = [];
  function buildLobbyDOM() {
    const gridEl = document.getElementById("lobby-grid");
    gridEl.innerHTML = "";
    slotCanvases.length = 0;

    for (let i = 0; i < 4; i++) {
      const card = document.createElement("div");
      card.className = "slot-card";
      card.setAttribute("data-slot", String(i));
      card.innerHTML =
        '<div class="slot-title"></div>' +
        '<canvas class="slot-preview" width="16" height="16"></canvas>' +
        '<div class="slot-body"></div>';
      gridEl.appendChild(card);

      const pCanvas = card.querySelector(".slot-preview");
      forceSharp(pCanvas.getContext("2d"));
      slotCanvases.push(pCanvas);

      card.addEventListener("click", function (e) {
        SFX.unlock();
        const slot = lobbySlots[i];
        const btn = e.target.closest(".slot-mini-btn");
        if (btn && slot.active) {
          const dir = parseInt(btn.getAttribute("data-cdir"), 10);
          slot.colorIdx = (slot.colorIdx + dir + TANK_COLORS.length) % TANK_COLORS.length;
          SFX.menuMove(); refreshLobbyUI(); return;
        }
        if (i > 0) {
          if (!slot.active) {
            slot.active = true;
            slot.colorIdx = pickFreeColor(i);
            const kbList = ["wasd", "ijkl", "numpad"];
            for (let k = 0; k < kbList.length; k++) {
              if (!isKbSchemeTaken(kbList[k])) { slot.kbScheme = kbList[k]; break; }
            }
            if (!isGpTaken(i)) slot.gpIndex = i;
            SFX.join();
          } else if (!e.target.closest(".slot-color-row")) {
            slot.active = false; slot.kbScheme = null; slot.gpIndex = null;
            SFX.menuMove();
          }
          refreshLobbyUI();
        }
      });
    }
  }
  buildLobbyDOM();

  function describeSlotDevice(slot) {
    const parts = [];
    if (slot.gpIndex !== null) parts.push("DS4 #" + (slot.gpIndex + 1));
    if (slot.kbScheme === "arrows") parts.push("СТРЕЛКИ");
    else if (slot.kbScheme === "wasd") parts.push("WASD");
    else if (slot.kbScheme === "ijkl") parts.push("IJKL");
    else if (slot.kbScheme === "numpad") parts.push("NUMPAD");
    return parts.join(" / ") || "";
  }

  function refreshLobbyUI() {
    const cards = document.querySelectorAll("#lobby-grid .slot-card");
    for (let i = 0; i < 4; i++) {
      const slot = lobbySlots[i], card = cards[i];
      const title = card.querySelector(".slot-title");
      const body = card.querySelector(".slot-body");
      const prev = slotCanvases[i];
      const col = TANK_COLORS[slot.colorIdx];
      title.textContent = (i + 1) + "P";

      if (slot.active) {
        title.style.color = col.css;
        prev.style.display = "block";
        body.innerHTML =
          '<div class="slot-color-row">' +
            '<button class="slot-mini-btn" data-cdir="-1" type="button">&lt;</button>' +
            '<span class="slot-color-name" style="color:' + col.css + ';">' + col.name + '</span>' +
            '<button class="slot-mini-btn" data-cdir="1" type="button">&gt;</button>' +
          '</div>' +
          '<div class="slot-device">' + describeSlotDevice(slot) + '</div>';
      } else {
        title.style.color = "#686878";
        prev.style.display = "none";
        const hk = i === 1 ? "SHIFT/F" : (i === 2 ? "I/U" : "NUM 0");
        body.innerHTML = '<div class="slot-join-msg"><b>X</b> DS4<br>или <b>' + hk + '</b></div>';
      }
    }

    const nm = document.getElementById("val-showNames");
    nm.textContent = settings.showNames ? "ВКЛ" : "ВЫКЛ";
    nm.className = "retro-val " + (settings.showNames ? "on" : "off");
    document.getElementById("val-lives").textContent = String(settings.lives);

    document.getElementById("lobby-names-row").classList.toggle("active", lobbyFocusRow === 0);
    document.getElementById("lobby-lives-row").classList.toggle("active", lobbyFocusRow === 1);
    document.getElementById("lobby-start").classList.toggle("active", lobbyFocusRow === 2);
    document.getElementById("lobby-back").classList.toggle("active", lobbyFocusRow === 3);

    const mapLbl = { classic: "КЛАССИКА", random: "СЛУЧАЙНАЯ", custom: "МОЯ КАРТА" };
    document.getElementById("lobby-map-badge").textContent =
      mapLbl[settings.mapMode] + " " + settings.mapSize + "×" + settings.mapSize;
    document.getElementById("lobby-cheat-badge").textContent = anyCheatActive() ? "ЧИТЫ ВКЛ" : "";
    lastLobbyFrameKey = -1;
  }

  function renderLobbyTankPreviews() {
    if (screenState !== "lobby") return;
    const rot = Math.floor(animTime * 2) & 3;
    const frm = Math.floor(animTime * 7) & 1;
    const tier = cheats.maxGrade ? 3 : 0;
    const key = (rot << 2) | (frm << 1) | (tier ? 1 : 0);
    if (key === lastLobbyFrameKey) return;
    lastLobbyFrameKey = key;

    for (let i = 0; i < 4; i++) {
      const slot = lobbySlots[i];
      if (!slot.active) continue;
      const pg = slotCanvases[i].getContext("2d");
      forceSharp(pg);
      pg.clearRect(0, 0, 16, 16);
      pg.drawImage(SPR.players[slot.colorIdx][tier][frm][rot], 0, 0);
    }
  }

  function openLobby() { lobbyFocusRow = 2; refreshLobbyUI(); showScreen("lobby"); }

  document.getElementById("lobby-names-row").addEventListener("mouseenter", function () { lobbyFocusRow = 0; refreshLobbyUI(); });
  document.getElementById("lobby-names-row").addEventListener("click", function () {
    SFX.unlock(); lobbyFocusRow = 0; settings.showNames = !settings.showNames; saveSettings(); SFX.menuMove(); refreshLobbyUI();
  });
  document.getElementById("lobby-lives-row").addEventListener("mouseenter", function () { lobbyFocusRow = 1; refreshLobbyUI(); });
  document.getElementById("lobby-lives-row").addEventListener("click", function (e) {
    SFX.unlock(); lobbyFocusRow = 1;
    const btn = e.target.closest(".retro-arrow");
    const dir = btn ? parseInt(btn.getAttribute("data-ldir"), 10) : 1;
    const ci = LIVES_CHOICES.indexOf(settings.lives);
    settings.lives = LIVES_CHOICES[(Math.max(0, ci) + dir + LIVES_CHOICES.length) % LIVES_CHOICES.length];
    saveSettings(); SFX.menuMove(); refreshLobbyUI();
  });
  document.getElementById("lobby-start").addEventListener("mouseenter", function () { lobbyFocusRow = 2; refreshLobbyUI(); });
  document.getElementById("lobby-start").addEventListener("click", function () { SFX.unlock(); startNewGame(); });
  document.getElementById("lobby-back").addEventListener("mouseenter", function () { lobbyFocusRow = 3; refreshLobbyUI(); });
  document.getElementById("lobby-back").addEventListener("click", function () { SFX.unlock(); SFX.menuSelect(); openMainMenu(); });

  // ---- НАСТРОЙКИ ----
  function refreshSettingsUI() {
    for (let i = 0; i < SETTINGS_DEF.length; i++) {
      const def = SETTINGS_DEF[i];
      const val = settings[def.key];
      const idx = def.values.indexOf(val);
      const el = document.getElementById("val-" + def.key);
      el.textContent = def.labels[Math.max(0, idx)];
      el.className = "retro-val";
      if (val === true) el.classList.add("on");
      else if (val === false) el.classList.add("off");
    }
    const rows = document.querySelectorAll("#settings-list .retro-row");
    for (let i = 0; i < rows.length; i++) rows[i].classList.toggle("active", i === settingsFocus);
    document.getElementById("settings-back").classList.toggle("active", settingsFocus === SETTINGS_DEF.length);
  }

  function cycleSetting(idx, dir) {
    const def = SETTINGS_DEF[idx];
    const ci = def.values.indexOf(settings[def.key]);
    settings[def.key] = def.values[(Math.max(0, ci) + dir + def.values.length) % def.values.length];
    SFX.enabled = settings.sound;
    saveSettings();
    if (def.key === "mapSize") {
      applyMapSizeMetrics(settings.mapSize);
      if (isDemoMode) initDemoBattle();
    }
    SFX.menuMove();
    refreshSettingsUI();
  }

  function openSettings() { settingsFocus = 0; refreshSettingsUI(); showScreen("settings"); }

  document.querySelectorAll("#settings-list .retro-row").forEach(function (row) {
    const idx = parseInt(row.getAttribute("data-sidx"), 10);
    row.addEventListener("mouseenter", function () { settingsFocus = idx; refreshSettingsUI(); });
    row.addEventListener("click", function (e) {
      SFX.unlock(); settingsFocus = idx;
      const btn = e.target.closest(".retro-arrow");
      cycleSetting(idx, btn ? parseInt(btn.getAttribute("data-dir"), 10) : 1);
    });
  });
  document.getElementById("settings-back").addEventListener("mouseenter", function () { settingsFocus = SETTINGS_DEF.length; refreshSettingsUI(); });
  document.getElementById("settings-back").addEventListener("click", function () {
    SFX.unlock(); SFX.menuSelect(); openMainMenu();
  });

  // ---- ЧИТЫ ----
  function refreshCheatsUI() {
    for (let i = 0; i < CHEAT_KEYS.length; i++) {
      const k = CHEAT_KEYS[i], el = document.getElementById("cheat-" + k);
      el.textContent = cheats[k] ? "ВКЛ" : "ВЫКЛ";
      el.className = "retro-val " + (cheats[k] ? "on" : "off");
    }
    const rows = document.querySelectorAll("#cheats-list .retro-row");
    for (let i = 0; i < rows.length; i++) rows[i].classList.toggle("active", i === cheatsFocus);
    document.getElementById("cheats-back").classList.toggle("active", cheatsFocus === CHEAT_KEYS.length);
  }

  function toggleCheat(idx) {
    cheats[CHEAT_KEYS[idx]] = !cheats[CHEAT_KEYS[idx]];
    SFX.menuMove(); refreshCheatsUI();
  }
  function openCheats() { cheatsFocus = 0; refreshCheatsUI(); showScreen("cheats"); }

  document.querySelectorAll("#cheats-list .retro-row").forEach(function (row) {
    const idx = parseInt(row.getAttribute("data-cidx"), 10);
    row.addEventListener("mouseenter", function () { cheatsFocus = idx; refreshCheatsUI(); });
    row.addEventListener("click", function () { SFX.unlock(); cheatsFocus = idx; toggleCheat(idx); });
  });
  document.getElementById("cheats-back").addEventListener("mouseenter", function () { cheatsFocus = CHEAT_KEYS.length; refreshCheatsUI(); });
  document.getElementById("cheats-back").addEventListener("click", function () {
    SFX.unlock(); SFX.menuSelect(); openMainMenu();
  });

  // ---- КОНСТРУКТОР КАРТ ----
  const EDITOR_TILES = ["B", "S", "W", "T", "I", "."];

  function drawSwatches() {
    document.querySelectorAll(".tile-swatch").forEach(function (sc) {
      const t = sc.getAttribute("data-swatch");
      const g = sc.getContext("2d");
      forceSharp(g);
      g.fillStyle = "#000000"; g.fillRect(0, 0, 16, 16);
      if (t === "B") g.drawImage(SPR.brickFull, 0, 0);
      else if (t === "S") g.drawImage(SPR.steelFull, 0, 0);
      else if (t === "W") g.drawImage(SPR.water[0], 0, 0);
      else if (t === "T") g.drawImage(SPR.bush, 0, 0);
      else if (t === "I") g.drawImage(SPR.ice, 0, 0);
    });
  }
  drawSwatches();

  function isEditorProtected(tx, ty) {
    if (ty === eagleMacroY && Math.abs(tx - eagleMacroX) <= 1) return true;
    if (ty === eagleMacroY - 1 && Math.abs(tx - eagleMacroX) <= 1) return true;
    return false;
  }

  function renderEditor() {
    if (screenState !== "editor") return;
    const wf = Math.floor(animTime * 2) & 1;
    const blink = Math.floor(animTime * 8) & 1;
    if (!editorDirty && wf === lastEditorWaterFrame && blink === lastEditorBlink) return;
    editorDirty = false;
    lastEditorWaterFrame = wf;
    lastEditorBlink = blink;

    forceSharp(ectx);
    ectx.fillStyle = "#000000";
    ectx.fillRect(0, 0, FIELD_PX, FIELD_PX);

    for (let y = 0; y < MACRO_N; y++) {
      for (let x = 0; x < MACRO_N; x++) {
        const ch = (customMapData[y] && customMapData[y][x]) || ".";
        const px = x * 16, py = y * 16;
        if (ch === "B") ectx.drawImage(SPR.brickFull, px, py);
        else if (ch === "S") ectx.drawImage(SPR.steelFull, px, py);
        else if (ch === "W") ectx.drawImage(SPR.water[wf], px, py);
        else if (ch === "T") ectx.drawImage(SPR.bush, px, py);
        else if (ch === "I") ectx.drawImage(SPR.ice, px, py);
        ectx.fillStyle = "rgba(255,255,255,0.12)";
        ectx.fillRect(px, py, 16, 1);
        ectx.fillRect(px, py, 1, 16);
      }
    }

    const ex = eagleMacroX * 16, ey = eagleMacroY * 16;
    ectx.fillStyle = "#bc4014";
    ectx.fillRect(ex - 8, ey - 8, 32, 8);
    ectx.fillRect(ex - 8, ey, 8, 16);
    ectx.fillRect(ex + 16, ey, 8, 16);
    ectx.drawImage(SPR.eagleAlive, ex, ey);

    drawPixelText(ectx, "E", 5, 5, "#ff7878", 1);
    drawPixelText(ectx, "E", ex + 5, 5, "#ff7878", 1);
    drawPixelText(ectx, "E", (MACRO_N - 1) * 16 + 5, 5, "#ff7878", 1);
    for (let i = 0; i < PLAYER_SPAWNS.length; i++) {
      const sp = PLAYER_SPAWNS[i];
      drawPixelText(ectx, String(i + 1), sp.x + 5, sp.y + 5, TANK_COLORS[i].css, 1);
    }

    ectx.strokeStyle = blink === 0 ? "#f4f090" : "#ff8820";
    ectx.lineWidth = 2;
    ectx.strokeRect(editorX * 16 + 1, editorY * 16 + 1, 14, 14);
  }

  function editorPlaceAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MACRO_N || ty >= MACRO_N || isEditorProtected(tx, ty)) return;
    const ch = EDITOR_TILES[editorTileIdx];
    if (customMapData[ty][tx] !== ch) {
      customMapData[ty][tx] = ch;
      editorDirty = true;
      SFX.placeTile();
    }
  }

  function refreshEditorPaletteUI() {
    document.querySelectorAll("#tile-palette .tile-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tile") === EDITOR_TILES[editorTileIdx]);
    });
  }

  function showEditorToast(msg) {
    const el = document.getElementById("ed-toast");
    el.textContent = msg;
    setTimeout(function () { if (el.textContent === msg) el.textContent = ""; }, 2000);
  }

  function openEditor() { editorDirty = true; refreshEditorPaletteUI(); showScreen("editor"); renderEditor(); }

  document.querySelectorAll("#tile-palette .tile-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      SFX.unlock();
      editorTileIdx = Math.max(0, EDITOR_TILES.indexOf(btn.getAttribute("data-tile")));
      SFX.menuMove(); refreshEditorPaletteUI();
    });
  });

  function editorCoordsFromPointer(e) {
    const rect = editorCanvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      tx: Math.floor(((cx - rect.left) / rect.width) * MACRO_N),
      ty: Math.floor(((cy - rect.top) / rect.height) * MACRO_N)
    };
  }

  editorCanvas.addEventListener("pointerdown", function (e) {
    SFX.unlock(); editorDrawing = true;
    const c = editorCoordsFromPointer(e);
    editorX = Math.max(0, Math.min(MACRO_N - 1, c.tx));
    editorY = Math.max(0, Math.min(MACRO_N - 1, c.ty));
    editorDirty = true;
    editorPlaceAt(editorX, editorY);
  });
  editorCanvas.addEventListener("pointermove", function (e) {
    if (!editorDrawing) return;
    const c = editorCoordsFromPointer(e);
    if (c.tx >= 0 && c.tx < MACRO_N && c.ty >= 0 && c.ty < MACRO_N) {
      if (editorX !== c.tx || editorY !== c.ty) {
        editorX = c.tx; editorY = c.ty; editorDirty = true;
      }
      editorPlaceAt(editorX, editorY);
    }
  });
  window.addEventListener("pointerup", function () { editorDrawing = false; });

  document.getElementById("ed-save").addEventListener("click", function () {
    SFX.unlock(); saveCustomMap(); settings.mapMode = "custom"; saveSettings(); SFX.menuSelect();
    showEditorToast("СОХРАНЕНО");
  });
  document.getElementById("ed-play").addEventListener("click", function () {
    SFX.unlock(); saveCustomMap(); settings.mapMode = "custom"; saveSettings(); SFX.menuSelect();
    openLobby();
  });
  document.getElementById("ed-clear").addEventListener("click", function () {
    SFX.unlock(); customMapData = makeEmptyMapTemplate(MACRO_N).map(function (r) { return r.split(""); });
    editorDirty = true; SFX.menuMove(); showEditorToast("ОЧИЩЕНО");
  });
  document.getElementById("ed-back").addEventListener("click", function () {
    SFX.unlock(); saveCustomMap(); SFX.menuSelect(); openMainMenu();
  });

  // ---- ПАУЗА И GAME OVER ----
  function togglePause() {
    if (screenState === "playing" && gameOverAnim === 0) {
      pauseFocus = 0; refreshPauseUI(); showScreen("paused"); SFX.menuSelect();
    } else if (screenState === "paused") {
      showScreen("playing"); SFX.menuSelect();
    }
  }
  function refreshPauseUI() {
    const btns = overlays.paused.querySelectorAll(".menu-item");
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle("active", i === pauseFocus);
  }
  document.querySelectorAll("#pause-overlay .menu-item").forEach(function (btn) {
    const idx = parseInt(btn.getAttribute("data-pidx"), 10);
    btn.addEventListener("mouseenter", function () { pauseFocus = idx; refreshPauseUI(); });
  });
  document.getElementById("pause-resume").addEventListener("click", function () { SFX.unlock(); togglePause(); });
  document.getElementById("pause-restart").addEventListener("click", function () { SFX.unlock(); startNewGame(); });
  document.getElementById("pause-menu").addEventListener("click", function () { SFX.unlock(); openMainMenu(); });

  function openGameOverOverlay() {
    goFocus = 0; overlayLockTimer = 0.55;
    document.getElementById("go-reason").textContent = gameOverReason;
    document.getElementById("go-stage").textContent = String(stage);
    let html = "";
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      html += '<div class="stat-line" style="color:' + TANK_COLORS[p.colorIdx].css + ';">' + (p.idx + 1) + 'P: <b>' + p.score + '</b></div>';
    }
    document.getElementById("go-scores").innerHTML = html;
    document.getElementById("go-hi").textContent = String(hiScore);
    refreshGoUI();
    showScreen("gameover");
  }
  function refreshGoUI() {
    const btns = overlays.gameover.querySelectorAll(".menu-item");
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle("active", i === goFocus);
  }
  document.querySelectorAll("#gameover-overlay .menu-item").forEach(function (btn) {
    const idx = parseInt(btn.getAttribute("data-gidx"), 10);
    btn.addEventListener("mouseenter", function () { goFocus = idx; refreshGoUI(); });
  });
  document.getElementById("go-retry").addEventListener("click", function () { SFX.unlock(); startNewGame(); });
  document.getElementById("go-menu").addEventListener("click", function () { SFX.unlock(); openMainMenu(); });

  // -------------------------------------------------------------------------
  // 15. УПРАВЛЕНИЕ ЭКРАНАМИ С КЛАВИАТУРЫ И DUALSHOCK 4
  // -------------------------------------------------------------------------
  function handleUIInput(dt, gps) {
    if (overlayLockTimer > 0) overlayLockTimer = Math.max(0, overlayLockTimer - dt);
    if (menuKeyRepeat > 0) menuKeyRepeat = Math.max(0, menuKeyRepeat - dt);

    const gp0 = gps[0], d0 = readGamepadDir(gp0);
    const gpUp    = gpJustPressed(gp0, 0, 12) || (d0 === DIR_UP && menuKeyRepeat <= 0);
    const gpDown  = gpJustPressed(gp0, 0, 13) || (d0 === DIR_DOWN && menuKeyRepeat <= 0);
    const gpLeft  = gpJustPressed(gp0, 0, 14) || (d0 === DIR_LEFT && menuKeyRepeat <= 0);
    const gpRight = gpJustPressed(gp0, 0, 15) || (d0 === DIR_RIGHT && menuKeyRepeat <= 0);
    const gpX     = gpJustPressed(gp0, 0, 0);
    const gpO     = gpJustPressed(gp0, 0, 1);
    const gpOpt   = gpJustPressed(gp0, 0, 9);
    const gpL1    = gpJustPressed(gp0, 0, 4);
    const gpR1    = gpJustPressed(gp0, 0, 5);

    if (!SFX.ctx && gps.length > 0) {
      for (let s = 0; s < gps.length && s < 4; s++) {
        const g = gps[s];
        if (!g || !g.buttons) continue;
        for (let b = 0; b < g.buttons.length; b++) {
          if (g.buttons[b] && g.buttons[b].pressed) { SFX.unlock(); break; }
        }
      }
    }

    if (screenState === "menu") {
      if (keyJustPressed("ArrowUp") || keyJustPressed("KeyW") || gpUp) {
        mainMenuFocus = (mainMenuFocus + 3) % 4; menuKeyRepeat = 0.22; SFX.menuMove(); refreshMainMenuUI();
      } else if (keyJustPressed("ArrowDown") || keyJustPressed("KeyS") || gpDown) {
        mainMenuFocus = (mainMenuFocus + 1) % 4; menuKeyRepeat = 0.22; SFX.menuMove(); refreshMainMenuUI();
      } else if (keyJustPressed("Enter") || keyJustPressed("Space") || gpX || gpOpt) {
        SFX.menuSelect(); activateMainMenuItem(mainMenuFocus);
      }
    } else if (screenState === "lobby") {
      for (let s = 1; s < gps.length && s < 4; s++) {
        if (gpJustPressed(gps[s], s, 0)) {
          if (!isGpTaken(s)) {
            const free = findFreeSlot();
            if (free) { free.active = true; free.gpIndex = s; free.colorIdx = pickFreeColor(free.idx); SFX.join(); refreshLobbyUI(); }
          }
        } else if (gpJustPressed(gps[s], s, 1)) {
          for (let li = 1; li < lobbySlots.length; li++) {
            if (lobbySlots[li].active && lobbySlots[li].gpIndex === s) {
              lobbySlots[li].active = false; lobbySlots[li].gpIndex = null; SFX.menuMove(); refreshLobbyUI(); break;
            }
          }
        } else if (gpJustPressed(gps[s], s, 14) || gpJustPressed(gps[s], s, 15)) {
          const dir = gpJustPressed(gps[s], s, 15) ? 1 : -1;
          for (let li = 1; li < lobbySlots.length; li++) {
            if (lobbySlots[li].active && lobbySlots[li].gpIndex === s) {
              lobbySlots[li].colorIdx = (lobbySlots[li].colorIdx + dir + TANK_COLORS.length) % TANK_COLORS.length;
              SFX.menuMove(); refreshLobbyUI(); break;
            }
          }
        }
      }

      if ((keyJustPressed("ShiftLeft") || keyJustPressed("KeyF") || keyJustPressed("KeyE")) && !isKbSchemeTaken("wasd")) {
        const free = findFreeSlot();
        if (free) { free.active = true; free.kbScheme = "wasd"; free.colorIdx = pickFreeColor(free.idx); SFX.join(); refreshLobbyUI(); }
      }
      if ((keyJustPressed("KeyI") || keyJustPressed("KeyU")) && !isKbSchemeTaken("ijkl")) {
        const free = findFreeSlot();
        if (free) { free.active = true; free.kbScheme = "ijkl"; free.colorIdx = pickFreeColor(free.idx); SFX.join(); refreshLobbyUI(); }
      }
      if ((keyJustPressed("Numpad0") || keyJustPressed("NumpadEnter")) && !isKbSchemeTaken("numpad")) {
        const free = findFreeSlot();
        if (free) { free.active = true; free.kbScheme = "numpad"; free.colorIdx = pickFreeColor(free.idx); SFX.join(); refreshLobbyUI(); }
      }
      for (let li = 1; li < lobbySlots.length; li++) {
        if (lobbySlots[li].active && lobbySlots[li].kbScheme === "wasd") {
          if (keyJustPressed("KeyA")) { lobbySlots[li].colorIdx = (lobbySlots[li].colorIdx + TANK_COLORS.length - 1) % TANK_COLORS.length; SFX.menuMove(); refreshLobbyUI(); }
          if (keyJustPressed("KeyD")) { lobbySlots[li].colorIdx = (lobbySlots[li].colorIdx + 1) % TANK_COLORS.length; SFX.menuMove(); refreshLobbyUI(); }
        }
      }

      if (keyJustPressed("ArrowUp") || gpUp) {
        lobbyFocusRow = (lobbyFocusRow + 3) % 4; menuKeyRepeat = 0.22; SFX.menuMove(); refreshLobbyUI();
      } else if (keyJustPressed("ArrowDown") || gpDown) {
        lobbyFocusRow = (lobbyFocusRow + 1) % 4; menuKeyRepeat = 0.22; SFX.menuMove(); refreshLobbyUI();
      } else if (keyJustPressed("ArrowLeft") || gpLeft) {
        menuKeyRepeat = 0.22;
        if (lobbyFocusRow === 0) { settings.showNames = !settings.showNames; saveSettings(); }
        else if (lobbyFocusRow === 1) {
          const ci = LIVES_CHOICES.indexOf(settings.lives);
          settings.lives = LIVES_CHOICES[(Math.max(0, ci) + LIVES_CHOICES.length - 1) % LIVES_CHOICES.length];
          saveSettings();
        } else lobbySlots[0].colorIdx = (lobbySlots[0].colorIdx + TANK_COLORS.length - 1) % TANK_COLORS.length;
        SFX.menuMove(); refreshLobbyUI();
      } else if (keyJustPressed("ArrowRight") || gpRight) {
        menuKeyRepeat = 0.22;
        if (lobbyFocusRow === 0) { settings.showNames = !settings.showNames; saveSettings(); }
        else if (lobbyFocusRow === 1) {
          const ci = LIVES_CHOICES.indexOf(settings.lives);
          settings.lives = LIVES_CHOICES[(Math.max(0, ci) + 1) % LIVES_CHOICES.length];
          saveSettings();
        } else lobbySlots[0].colorIdx = (lobbySlots[0].colorIdx + 1) % TANK_COLORS.length;
        SFX.menuMove(); refreshLobbyUI();
      } else if (keyJustPressed("Enter") || keyJustPressed("Space") || gpX || gpOpt) {
        if (lobbyFocusRow === 2 || gpOpt) startNewGame();
        else if (lobbyFocusRow === 3) { SFX.menuSelect(); openMainMenu(); }
        else if (lobbyFocusRow === 0) { settings.showNames = !settings.showNames; saveSettings(); SFX.menuMove(); refreshLobbyUI(); }
        else if (lobbyFocusRow === 1) {
          const ci = LIVES_CHOICES.indexOf(settings.lives);
          settings.lives = LIVES_CHOICES[(Math.max(0, ci) + 1) % LIVES_CHOICES.length];
          saveSettings(); SFX.menuMove(); refreshLobbyUI();
        }
      } else if (keyJustPressed("Escape") || gpO) {
        SFX.menuSelect(); openMainMenu();
      }
    } else if (screenState === "settings") {
      const total = SETTINGS_DEF.length + 1;
      if (keyJustPressed("ArrowUp") || keyJustPressed("KeyW") || gpUp) {
        settingsFocus = (settingsFocus + total - 1) % total; menuKeyRepeat = 0.22; SFX.menuMove(); refreshSettingsUI();
      } else if (keyJustPressed("ArrowDown") || keyJustPressed("KeyS") || gpDown) {
        settingsFocus = (settingsFocus + 1) % total; menuKeyRepeat = 0.22; SFX.menuMove(); refreshSettingsUI();
      } else if ((keyJustPressed("ArrowLeft") || keyJustPressed("KeyA") || gpLeft) && settingsFocus < SETTINGS_DEF.length) {
        cycleSetting(settingsFocus, -1); menuKeyRepeat = 0.22;
      } else if ((keyJustPressed("ArrowRight") || keyJustPressed("KeyD") || gpRight) && settingsFocus < SETTINGS_DEF.length) {
        cycleSetting(settingsFocus, 1); menuKeyRepeat = 0.22;
      } else if (keyJustPressed("Enter") || keyJustPressed("Space") || gpX) {
        if (settingsFocus === SETTINGS_DEF.length) { SFX.menuSelect(); openMainMenu(); }
        else cycleSetting(settingsFocus, 1);
      } else if (keyJustPressed("Escape") || gpO) {
        SFX.menuSelect(); openMainMenu();
      }
    } else if (screenState === "cheats") {
      const total = CHEAT_KEYS.length + 1;
      if (keyJustPressed("ArrowUp") || keyJustPressed("KeyW") || gpUp) {
        cheatsFocus = (cheatsFocus + total - 1) % total; menuKeyRepeat = 0.22; SFX.menuMove(); refreshCheatsUI();
      } else if (keyJustPressed("ArrowDown") || keyJustPressed("KeyS") || gpDown) {
        cheatsFocus = (cheatsFocus + 1) % total; menuKeyRepeat = 0.22; SFX.menuMove(); refreshCheatsUI();
      } else if ((keyJustPressed("ArrowLeft") || keyJustPressed("ArrowRight") || gpLeft || gpRight) && cheatsFocus < CHEAT_KEYS.length) {
        toggleCheat(cheatsFocus); menuKeyRepeat = 0.22;
      } else if (keyJustPressed("Enter") || keyJustPressed("Space") || gpX) {
        if (cheatsFocus === CHEAT_KEYS.length) { SFX.menuSelect(); openMainMenu(); }
        else toggleCheat(cheatsFocus);
      } else if (keyJustPressed("Escape") || gpO) {
        SFX.menuSelect(); openMainMenu();
      }
    } else if (screenState === "editor") {
      if (keyJustPressed("ArrowUp") || keyJustPressed("KeyW") || gpUp) {
        editorY = (editorY + MACRO_N - 1) % MACRO_N; menuKeyRepeat = 0.14; editorDirty = true;
      } else if (keyJustPressed("ArrowDown") || keyJustPressed("KeyS") || gpDown) {
        editorY = (editorY + 1) % MACRO_N; menuKeyRepeat = 0.14; editorDirty = true;
      } else if (keyJustPressed("ArrowLeft") || keyJustPressed("KeyA") || gpLeft) {
        editorX = (editorX + MACRO_N - 1) % MACRO_N; menuKeyRepeat = 0.14; editorDirty = true;
      } else if (keyJustPressed("ArrowRight") || keyJustPressed("KeyD") || gpRight) {
        editorX = (editorX + 1) % MACRO_N; menuKeyRepeat = 0.14; editorDirty = true;
      } else if (keyJustPressed("KeyQ") || gpL1) {
        editorTileIdx = (editorTileIdx + EDITOR_TILES.length - 1) % EDITOR_TILES.length;
        SFX.menuMove(); refreshEditorPaletteUI();
      } else if (keyJustPressed("KeyE") || keyJustPressed("Tab") || gpR1) {
        editorTileIdx = (editorTileIdx + 1) % EDITOR_TILES.length;
        SFX.menuMove(); refreshEditorPaletteUI();
      } else if (keyJustPressed("Space") || keyJustPressed("Enter") || gpX) {
        editorPlaceAt(editorX, editorY);
      } else if (keyJustPressed("Escape") || gpO) {
        saveCustomMap(); SFX.menuSelect(); openMainMenu();
      }
    } else if (screenState === "playing") {
      let anyPause = keyJustPressed("KeyP") || keyJustPressed("Escape");
      for (let s = 0; s < gps.length && s < 4; s++) {
        if (gpJustPressed(gps[s], s, 9)) anyPause = true;
      }
      if (anyPause) togglePause();
    } else if (screenState === "paused") {
      if (keyJustPressed("KeyP") || keyJustPressed("Escape") || gpOpt || gpO) togglePause();
      else if (keyJustPressed("ArrowUp") || keyJustPressed("KeyW") || gpUp) {
        pauseFocus = (pauseFocus + 2) % 3; menuKeyRepeat = 0.22; SFX.menuMove(); refreshPauseUI();
      } else if (keyJustPressed("ArrowDown") || keyJustPressed("KeyS") || gpDown) {
        pauseFocus = (pauseFocus + 1) % 3; menuKeyRepeat = 0.22; SFX.menuMove(); refreshPauseUI();
      } else if (keyJustPressed("Enter") || keyJustPressed("Space") || gpX) {
        if (pauseFocus === 0) togglePause();
        else if (pauseFocus === 1) startNewGame();
        else openMainMenu();
      }
    } else if (screenState === "gameover") {
      if (overlayLockTimer <= 0) {
        if (keyJustPressed("ArrowUp") || keyJustPressed("ArrowDown") || keyJustPressed("KeyW") || keyJustPressed("KeyS") || gpUp || gpDown) {
          goFocus = (goFocus + 1) % 2; menuKeyRepeat = 0.22; SFX.menuMove(); refreshGoUI();
        } else if (keyJustPressed("Enter") || keyJustPressed("Space") || gpX || gpOpt) {
          if (goFocus === 0) startNewGame();
          else openMainMenu();
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 16. ГЛАВНЫЙ ЦИКЛ
  // -------------------------------------------------------------------------
  let lastTime = performance.now();

  function frame(now) {
    let dt = (now - lastTime) * 0.001;
    if (dt > 0.05) dt = 0.05;
    else if (dt < 0.001) dt = 0.001;
    lastTime = now;
    animTime += dt;

    const gps = getConnectedGamepads();
    if (gps.length !== lastGpCount) updateGamepadStatus();

    handleUIInput(dt, gps);

    if (screenState === "playing" || isDemoMode) {
      if (screenState !== "paused" && screenState !== "gameover" && screenState !== "editor") {
        updateSimulation(dt, gps);
      }
    }

    render();
    updateCursorTanks();
    renderLobbyTankPreviews();
    renderEditor();

    syncKeysPrev();
    syncGamepadPrev(gps);
    requestAnimationFrame(frame);
  }

  // Инициализация
  applyMapSizeMetrics(settings.mapSize);
  drawBrickLogo();
  initDemoBattle();
  openMainMenu();
  requestAnimationFrame(frame);
})();
