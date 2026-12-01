// Sunnybrook Garden — an original 2D gardening game.
// Plant seeds, water crops, squash pests, harvest through four seasons.
// Vanilla JS + canvas, no network, keyboard + mouse. Original art, drawn in code.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 1280, H = 800;

  // ---------- deterministic RNG (mulberry32) ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var params = new URLSearchParams(location.search);
  var rng = mulberry32(parseInt(params.get('seed') || '20261201', 10));
  function rand(a, b) { return a + rng() * (b - a); }
  function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }

  // ---------- crops ----------
  // stage: 0 empty, 1 seed, 2 sprout, 3 growing, 4 mature (ready to harvest)
  var CROPS = [
    { id: 'tomato',     name: 'Tomato',    color: '#e23b2e', leaf: '#2f7d32', value: 12, need: 3, days: 3 },
    { id: 'carrot',     name: 'Carrot',    color: '#ef7d1a', leaf: '#3d9b4f', value: 8,  need: 2, days: 2 },
    { id: 'pumpkin',    name: 'Pumpkin',   color: '#f28c13', leaf: '#2f7d32', value: 20, need: 4, days: 4 },
    { id: 'sunflower',  name: 'Sunflower', color: '#f7c948', leaf: '#3d7a2e', value: 15, need: 3, days: 3 },
    { id: 'strawberry', name: 'Strawberry', color: '#d81e4f', leaf: '#2f9e44', value: 10, need: 3, days: 3 },
    { id: 'lettuce',    name: 'Lettuce',   color: '#7ac74f', leaf: '#5aa843', value: 6,  need: 2, days: 2 },
  ];
  var SEASONS = [
    { name: 'SPRING', color: '#7ec850', sky: ['#aee3f5', '#dff7e3'], grass: '#69b455' },
    { name: 'SUMMER', color: '#f2b705', sky: ['#8fd0f2', '#fff3c4'], grass: '#57a83e' },
    { name: 'AUTUMN', color: '#e2722c', sky: ['#f2c184', '#f7e3c0'], grass: '#a8893c' },
    { name: 'WINTER', color: '#7fb3d5', sky: ['#c9d9e8', '#eef3f7'], grass: '#8fae8a' },
  ];
  var DAY_SECONDS = 24;          // one game day in real seconds
  var DAYS_PER_SEASON = 10;

  // ---------- state ----------
  var state = null;
  function newPlot() { return { crop: -1, stage: 0, growth: 0, water: 0.4, pest: false, pestAge: 0, wobble: rand(0, 6.28) }; }
  function freshState() {
    var plots = [];
    for (var b = 0; b < 3; b++) { plots.push([]); for (var i = 0; i < 8; i++) plots[b].push(newPlot()); }
    return {
      day: 1, dayT: 0, coins: 0, score: 0, harvested: 0, squashed: 0,
      seeds: [8, 8, 8, 8, 8, 8], harvest: [0, 0, 0, 0, 0, 0],
      plots: plots, tool: 'seed', seedSel: 0,
      player: { x: 460, y: 640, tx: 460, ty: 640, face: 1, watering: 0, walking: 0 },
      weather: 'sunny', msg: 'Welcome to Sunnybrook Garden! Pick a seed, click a bed to plant.',
      msgT: 0, pestTimer: 14, paused: false, over: false, rainT: 0, clouds: [],
    };
  }
  function seasonOf(day) { return SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % 4]; }
  function seasonDay(day) { return ((day - 1) % DAYS_PER_SEASON) + 1; }

  function setPlot(b, i, crop, stage, water, pest) {
    var p = state.plots[b][i];
    p.crop = crop; p.stage = stage; p.growth = stage >= 4 ? 1 : stage / 4;
    p.water = (water === undefined ? 0.6 : water); p.pest = !!pest; p.pestAge = 0;
  }

  // ---------- demo states (frozen mid-game scenes for screenshots; still real renders) ----------
  function applyDemo(kind) {
    state.paused = true; // frozen so screenshots are stable
    if (kind === 'start') {
      state.day = 1; state.coins = 0; state.score = 0;
      setPlot(0, 1, 0, 1, 0.5); setPlot(0, 4, 3, 1, 0.5);
      setPlot(1, 2, 1, 2, 0.7); setPlot(2, 6, 5, 1, 0.5);
      state.player.x = 470; state.player.y = 685; state.player.tx = 470; state.player.ty = 685;
      state.msg = 'Day 1 of Spring — plant your first seeds!';
    } else if (kind === 'mid') {
      state.day = 14; state.coins = 320; state.score = 415; state.harvested = 19; state.squashed = 3;
      state.seeds = [5, 4, 6, 3, 5, 7]; state.harvest = [6, 4, 2, 3, 3, 1];
      setPlot(0, 0, 0, 4, 0.7); setPlot(0, 1, 0, 3, 0.8); setPlot(0, 2, 1, 2, 0.6);
      setPlot(0, 3, 1, 4, 0.7); setPlot(0, 4, 3, 3, 0.9); setPlot(0, 5, 3, 1, 0.5);
      setPlot(0, 6, 5, 2, 0.6); setPlot(0, 7, 5, 4, 0.7);
      setPlot(1, 0, 2, 3, 0.8); setPlot(1, 1, 2, 4, 0.7, true); setPlot(1, 2, 4, 4, 0.7);
      setPlot(1, 3, 4, 2, 0.6); setPlot(1, 4, 0, 4, 0.7); setPlot(1, 5, 1, 3, 0.8, true);
      setPlot(1, 6, 3, 4, 0.7); setPlot(1, 7, 5, 3, 0.6);
      setPlot(2, 0, 5, 4, 0.7); setPlot(2, 1, 5, 1, 0.5); setPlot(2, 2, 1, 4, 0.7);
      setPlot(2, 3, 2, 2, 0.6); setPlot(2, 4, 4, 3, 0.8); setPlot(2, 5, 0, 2, 0.6);
      setPlot(2, 6, 3, 3, 0.9); setPlot(2, 7, 4, 4, 0.7);
      state.player.x = 560; state.player.y = 478; state.player.tx = 560; state.player.ty = 478;
      state.player.watering = 0.6;
      state.weather = 'sunny';
      state.msg = 'Summer Day 14 — aphids on the pumpkins! Click them to squash.';
    } else if (kind === 'end') {
      state.day = 28; state.coins = 1480; state.score = 1875; state.harvested = 74; state.squashed = 11;
      state.seeds = [3, 2, 4, 2, 3, 5]; state.harvest = [18, 14, 9, 12, 11, 10];
      setPlot(0, 0, 0, 4, 0.7); setPlot(0, 1, 0, 4, 0.7); setPlot(0, 2, 2, 4, 0.8);
      setPlot(0, 3, 2, 3, 0.8); setPlot(0, 4, 3, 4, 0.7); setPlot(0, 5, 3, 4, 0.7);
      setPlot(0, 6, 1, 4, 0.7); setPlot(0, 7, 4, 4, 0.7);
      setPlot(1, 0, 4, 4, 0.7); setPlot(1, 1, 4, 3, 0.8); setPlot(1, 2, 5, 4, 0.7);
      setPlot(1, 3, 5, 4, 0.7); setPlot(1, 4, 0, 4, 0.7); setPlot(1, 5, 2, 4, 0.8);
      setPlot(1, 6, 1, 3, 0.6); setPlot(1, 7, 3, 4, 0.7);
      setPlot(2, 0, 2, 4, 0.8); setPlot(2, 1, 3, 4, 0.7); setPlot(2, 2, 0, 3, 0.8);
      setPlot(2, 3, 4, 4, 0.7); setPlot(2, 4, 5, 2, 0.6); setPlot(2, 5, 1, 4, 0.7);
      setPlot(2, 6, 3, 4, 0.7); setPlot(2, 7, 0, 4, 0.7);
      state.player.x = 700; state.player.y = 300; state.player.tx = 700; state.player.ty = 300;
      state.weather = 'cloudy';
      state.msg = 'Autumn Day 28 — a bumper harvest! Nearly time to count the season.';
    } else if (kind === 'winter') {
      state.day = 35; state.coins = 1920; state.score = 2340; state.harvested = 96; state.squashed = 14;
      state.seeds = [4, 3, 2, 4, 2, 6]; state.harvest = [24, 19, 12, 15, 14, 12];
      setPlot(0, 0, 0, 4, 0.6); setPlot(0, 2, 2, 3, 0.5); setPlot(0, 3, 2, 4, 0.6);
      setPlot(0, 5, 3, 4, 0.6); setPlot(0, 6, 1, 2, 0.5); setPlot(0, 7, 4, 3, 0.5);
      setPlot(1, 1, 4, 4, 0.6); setPlot(1, 2, 5, 4, 0.6); setPlot(1, 4, 0, 4, 0.6);
      setPlot(1, 5, 1, 3, 0.5); setPlot(1, 7, 3, 2, 0.5);
      setPlot(2, 0, 2, 4, 0.6); setPlot(2, 3, 3, 4, 0.6); setPlot(2, 4, 5, 3, 0.5);
      setPlot(2, 6, 0, 4, 0.6); setPlot(2, 7, 4, 4, 0.6);
      state.player.x = 420; state.player.y = 478; state.player.tx = 420; state.player.ty = 478;
      state.player.watering = 0.6;
      state.weather = 'cloudy';
      state.msg = 'Winter Day 35 — growth is slow in the cold, but the storehouse is full.';
    }
  }

  // ---------- layout ----------
  // Garden: 3 beds stacked, 8 plots each. Sidebar on the right.
  var BED_X = 28, BED_W = 856, PLOT = 96, GAP = 8;
  var BED_Y = [118, 312, 506];
  function plotRect(b, i) {
    return { x: BED_X + 8 + i * (PLOT + GAP), y: BED_Y[b] + 10, w: PLOT, h: 128 };
  }
  function plotAt(mx, my) {
    for (var b = 0; b < 3; b++) for (var i = 0; i < 8; i++) {
      var r = plotRect(b, i);
      if (mx >= r.x && mx < r.x + r.w && my >= r.y && my < r.y + r.h) return { b: b, i: i };
    }
    return null;
  }

  // ---------- tiny sound (WebAudio blips, guarded) ----------
  var audioCtx = null;
  function blip(freq, dur) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* sound is optional */ }
  }

  function say(t) { state.msg = t; state.msgT = 5; }

  // ---------- actions ----------
  function actOnPlot(b, i) {
    var p = state.plots[b][i];
    if (p.pest) { // squash first, whatever the tool
      p.pest = false; p.pestAge = 0; state.squashed++; state.score += 5;
      say('Squashed an aphid! +5 points.'); blip(220, 0.12); return;
    }
    if (state.tool === 'seed') {
      if (p.stage !== 0) { say('That bed is already planted — water it or wait for harvest.'); return; }
      if (state.seeds[state.seedSel] <= 0) { say('Out of ' + CROPS[state.seedSel].name + ' seeds! Harvests earn coins to buy more.'); return; }
      state.seeds[state.seedSel]--;
      p.crop = state.seedSel; p.stage = 1; p.growth = 0.05; p.water = 0.5;
      say('Planted ' + CROPS[state.seedSel].name + ' — keep it watered!'); blip(520, 0.1);
    } else if (state.tool === 'water') {
      if (p.stage === 0) { say('Nothing planted here yet — pick a seed first.'); return; }
      if (p.stage >= 4) { say('Fully grown! Switch to the harvest basket (E).'); return; }
      p.water = 1; state.player.watering = 1;
      say('Watered the ' + CROPS[p.crop].name + '.'); blip(660, 0.08);
    } else { // harvest
      if (p.stage < 4) {
        if (p.stage === 0) say('Nothing to harvest here.');
        else say('Not ripe yet — ' + CROPS[p.crop].name + ' needs more sun and water.');
        return;
      }
      var c = CROPS[p.crop];
      state.harvest[p.crop]++; state.harvested++;
      state.coins += c.value; state.score += c.value + 5;
      state.seeds[p.crop] += 1; // a harvested plant drops a seed
      p.crop = -1; p.stage = 0; p.growth = 0; p.water = 0.4;
      say('Harvested ' + c.name + '! +' + c.value + ' coins (and a seed).'); blip(880, 0.15);
    }
  }

  function buySeeds(idx) {
    var cost = 5;
    if (state.coins < cost) { say('Seeds cost 5 coins each — harvest something first!'); return; }
    state.coins -= cost; state.seeds[idx] += 3; state.score += 1;
    say('Bought 3 ' + CROPS[idx].name + ' seeds for 5 coins.');
  }

  // ---------- update ----------
  function nextDay() {
    state.day++;
    var s = seasonOf(state.day);
    var r = rng();
    state.weather = r < 0.55 ? 'sunny' : (r < 0.8 ? 'cloudy' : 'rainy');
    if (state.weather === 'rainy') {
      for (var b = 0; b < 3; b++) for (var i = 0; i < 8; i++) state.plots[b][i].water = 1;
      say('Rain in ' + s.name + ' — every bed is watered for free!');
    } else {
      say('Day ' + state.day + ' of ' + s.name + ' — ' + state.weather + '.');
    }
    // seasons turn: a new season refreshes the seed stall a little
    if (seasonDay(state.day) === 1) {
      for (var k = 0; k < 6; k++) state.seeds[k] += 2;
      say('A new season begins! The seed stall gifted you 2 of each seed.');
    }
  }

  function spawnPest() {
    var grown = [];
    for (var b = 0; b < 3; b++) for (var i = 0; i < 8; i++) {
      var p = state.plots[b][i];
      if (p.stage >= 2 && p.stage < 4 && !p.pest) grown.push({ b: b, i: i });
    }
    if (!grown.length) return;
    var g = pick(grown);
    state.plots[g.b][g.i].pest = true; state.plots[g.b][g.i].pestAge = 0;
    say('Aphids! Pests are eating a crop — click the bug to squash it.');
  }

  function update(dt) {
    if (state.paused || state.over) return;
    var pl = state.player;
    // walk toward target
    var dx = pl.tx - pl.x, dy = pl.ty - pl.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 4) {
      var sp = 260 * dt;
      pl.x += dx / d * Math.min(sp, d); pl.y += dy / d * Math.min(sp, d);
      pl.face = dx >= 0 ? 1 : -1; pl.walking += dt * 10;
    } else pl.walking = 0;
    if (pl.watering > 0) pl.watering = Math.max(0, pl.watering - dt * 1.5);

    // day clock
    state.dayT += dt;
    if (state.dayT >= DAY_SECONDS) { state.dayT = 0; nextDay(); }
    if (state.msgT > 0) state.msgT -= dt;

    // growth: needs water; pests halt it
    var s = seasonOf(state.day);
    var mult = state.weather === 'rainy' ? 1.25 : (state.weather === 'cloudy' ? 0.9 : 1);
    if (s.name === 'WINTER') mult *= 0.6; // slow winter growth
    for (var b = 0; b < 3; b++) for (var i = 0; i < 8; i++) {
      var p = state.plots[b][i];
      p.water = Math.max(0, p.water - dt * 0.012);
      if (p.stage > 0 && p.stage < 4 && !p.pest && p.water > 0.25) {
        p.growth += dt * mult / (CROPS[p.crop].days * DAY_SECONDS * 0.9);
        var ns = Math.min(4, 1 + Math.floor(p.growth * 4));
        if (ns > p.stage) { p.stage = ns; if (ns === 4) say(CROPS[p.crop].name + ' is ripe — harvest it!'); }
      }
      if (p.pest) p.pestAge += dt;
    }

    // pests arrive
    state.pestTimer -= dt;
    if (state.pestTimer <= 0) { spawnPest(); state.pestTimer = rand(12, 22); }
  }

  // ---------- input ----------
  var keys = {};
  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  function seedRowAt(mx, my) {
    for (var k = 0; k < 6; k++) {
      var y = 128 + k * 44;
      if (mx >= 920 && mx < 1252 && my >= y && my < y + 40) return k;
    }
    return -1;
  }
  function toolButtonAt(mx, my) {
    var tools = ['seed', 'water', 'harvest'];
    for (var t = 0; t < 3; t++) {
      var x = 920 + t * 112;
      if (mx >= x && mx < x + 104 && my >= 566 && my < 606) return tools[t];
    }
    return null;
  }

  canvas.addEventListener('click', function (e) {
    var pos = canvasPos(e), mx = pos.x, my = pos.y;
    var sr = seedRowAt(mx, my);
    if (sr >= 0) {
      if (state.seedSel === sr && state.tool === 'seed') { buySeeds(sr); return; }
      state.seedSel = sr; state.tool = 'seed';
      say(CROPS[sr].name + ' seeds selected — click a bed to plant. (Click again to buy 3 for 5 coins.)');
      return;
    }
    var tb = toolButtonAt(mx, my);
    if (tb) { state.tool = tb; say(tb === 'seed' ? 'Seeds ready — pick a seed, then click a bed.' : tb === 'water' ? 'Watering can ready — click a planted bed.' : 'Harvest basket ready — click a ripe crop.'); return; }
    var pl = plotAt(mx, my);
    if (pl) {
      var r = plotRect(pl.b, pl.i);
      state.player.tx = r.x + r.w / 2; state.player.ty = r.y + r.h + 26;
      actOnPlot(pl.b, pl.i);
      return;
    }
    state.player.tx = Math.max(60, Math.min(880, mx));
    state.player.ty = Math.max(120, Math.min(730, my));
  });

  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    keys[k] = true;
    var pl = state.player, step = 34;
    if (k === 'arrowup' || k === 'w') { pl.ty = Math.max(120, pl.ty - step); pl.tx = pl.x; e.preventDefault(); }
    if (k === 'arrowdown' || k === 's') { pl.ty = Math.min(730, pl.ty + step); pl.tx = pl.x; e.preventDefault(); }
    if (k === 'arrowleft' || k === 'a') { pl.tx = Math.max(60, pl.tx - step); pl.ty = pl.y; e.preventDefault(); }
    if (k === 'arrowright' || k === 'd') { pl.tx = Math.min(880, pl.tx + step); pl.ty = pl.y; e.preventDefault(); }
    if (k >= '1' && k <= '6') { state.seedSel = +k - 1; state.tool = 'seed'; say(CROPS[state.seedSel].name + ' seeds selected.'); }
    if (k === 'q') { state.tool = 'water'; say('Watering can ready.'); }
    if (k === 'e') { state.tool = 'harvest'; say('Harvest basket ready.'); }
    if (k === ' ') {
      var best = null, bd = 1e9;
      for (var b = 0; b < 3; b++) for (var i = 0; i < 8; i++) {
        var r = plotRect(b, i), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        var dd = (cx - pl.x) * (cx - pl.x) + (cy - pl.y) * (cy - pl.y);
        if (dd < bd) { bd = dd; best = { b: b, i: i }; }
      }
      if (best && bd < 220 * 220) actOnPlot(best.b, best.i);
      e.preventDefault();
    }
    if (k === 'p') { state.paused = !state.paused; say(state.paused ? 'Paused. Press P to keep gardening.' : 'Back to the garden!'); }
    if (k === 'r') { state = freshState(); initClouds(); say('A fresh garden — new season, new luck.'); }
  });

  // ---------- drawing ----------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = fill; ctx.fill(); }
  function text(s, x, y, size, color, align, bold) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px Verdana, sans-serif';
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }

  function initClouds() {
    state.clouds = [];
    for (var i = 0; i < 5; i++) state.clouds.push({ x: rand(0, W), y: rand(8, 90), s: rand(0.7, 1.3), v: rand(4, 10) });
  }

  function drawBackground() {
    var s = seasonOf(state.day);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, s.sky[0]); g.addColorStop(0.45, s.sky[1]); g.addColorStop(0.46, s.grass); g.addColorStop(1, shade(s.grass, -18));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // clouds drift over the sky strip above the garden
    for (var i = 0; i < state.clouds.length; i++) {
      var c = state.clouds[i];
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      circle(c.x, c.y, 18 * c.s, 'rgba(255,255,255,0.9)');
      circle(c.x + 20 * c.s, c.y + 4, 14 * c.s, 'rgba(255,255,255,0.9)');
      circle(c.x - 20 * c.s, c.y + 5, 13 * c.s, 'rgba(255,255,255,0.9)');
    }
    // distant hills + fence
    ctx.fillStyle = shade(s.grass, 12);
    ctx.beginPath(); ctx.moveTo(0, 120); ctx.quadraticCurveTo(300, 60, 640, 112);
    ctx.quadraticCurveTo(980, 150, 1280, 96); ctx.lineTo(1280, 130); ctx.lineTo(0, 130); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6b46';
    ctx.fillRect(16, 96, 880, 6);
    for (var fx = 24; fx < 900; fx += 52) ctx.fillRect(fx, 82, 8, 26);
    // garden lawn + paths
    ctx.fillStyle = s.grass; ctx.fillRect(16, 108, 880, 636);
    ctx.fillStyle = shade(s.grass, -10);
    ctx.fillRect(16, 288, 880, 16); ctx.fillRect(16, 482, 880, 16); // paths between beds
    // flowers along the bottom edge
    for (var f = 0; f < 14; f++) {
      var fx2 = 40 + f * 62, fy2 = 724 + (f % 2) * 8;
      ctx.strokeStyle = '#2f7d32'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx2, fy2); ctx.lineTo(fx2, fy2 - 12); ctx.stroke();
      circle(fx2, fy2 - 15, 5, ['#ff6b9d', '#ffd93b', '#c084fc', '#ff8c42'][f % 4]);
      circle(fx2, fy2 - 15, 2, '#fff');
    }
  }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }

  function drawBeds() {
    for (var b = 0; b < 3; b++) {
      rr(BED_X, BED_Y[b], BED_W, 148, 14);
      ctx.fillStyle = '#6b4a2f'; ctx.fill();
      ctx.strokeStyle = '#54371f'; ctx.lineWidth = 3; ctx.stroke();
      for (var i = 0; i < 8; i++) {
        var r = plotRect(b, i), p = state.plots[b][i];
        // soil: wet = dark, dry = light
        var wet = p.water;
        ctx.fillStyle = wet > 0.55 ? '#4a3220' : (wet > 0.3 ? '#6b4a2f' : '#8a6a45');
        rr(r.x, r.y, r.w, r.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
        // furrows
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
        for (var fl = 1; fl < 4; fl++) {
          ctx.beginPath(); ctx.moveTo(r.x + 10, r.y + fl * 32); ctx.lineTo(r.x + r.w - 10, r.y + fl * 32); ctx.stroke();
        }
        drawCrop(p, r);
        if (p.pest) drawPest(r);
        if (p.stage === 4) { // ripe glow
          ctx.strokeStyle = 'rgba(255,217,59,0.9)'; ctx.lineWidth = 3;
          rr(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 9); ctx.stroke();
          text('READY', r.x + r.w / 2, r.y + 14, 10, '#ffe14d', 'center', true);
        }
      }
    }
  }

  function drawCrop(p, r) {
    if (p.stage === 0 || p.crop < 0) return;
    var c = CROPS[p.crop], cx = r.x + r.w / 2, base = r.y + r.h - 16;
    var sway = Math.sin(p.wobble + Date.now() / 900) * 2;
    if (p.stage === 1) { // seeds in a row
      for (var s = 0; s < 3; s++) circle(cx - 18 + s * 18, base - 6, 4, '#3a2a18');
      text('seeds', cx, r.y + 22, 10, 'rgba(255,255,255,0.75)', 'center');
      return;
    }
    // stem
    ctx.strokeStyle = c.leaf; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx + sway, base - 34, cx + sway, base - 52); ctx.stroke();
    if (p.stage === 2) { // sprout: two leaves
      ctx.fillStyle = c.leaf;
      ctx.beginPath(); ctx.ellipse(cx - 10, base - 26, 11, 6, -0.5, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 10, base - 26, 11, 6, 0.5, 0, 6.2832); ctx.fill();
      return;
    }
    // leaves
    ctx.fillStyle = c.leaf;
    for (var L = 0; L < 5; L++) {
      var a = -0.9 + L * 0.45;
      ctx.beginPath(); ctx.ellipse(cx + Math.sin(a) * 20, base - 34 - Math.cos(a) * 8, 13, 7, a, 0, 6.2832); ctx.fill();
    }
    if (p.stage === 3) { // growing: buds
      circle(cx + sway - 8, base - 52, 5, '#fff8d6'); circle(cx + sway + 9, base - 48, 5, '#fff8d6');
      return;
    }
    // mature: crop-specific fruit
    if (c.id === 'tomato') {
      circle(cx + sway - 10, base - 50, 10, c.color); circle(cx + sway + 11, base - 44, 9, c.color);
      circle(cx + sway, base - 60, 10, c.color);
      circle(cx + sway - 12, base - 53, 3, '#ff8a7a'); circle(cx + sway - 2, base - 63, 3, '#ff8a7a');
    } else if (c.id === 'carrot') {
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.moveTo(cx - 8, base - 18); ctx.lineTo(cx + 8, base - 18); ctx.lineTo(cx, base - 52); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3d9b4f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, base - 50); ctx.lineTo(cx - 8, base - 66); ctx.moveTo(cx, base - 50); ctx.lineTo(cx + 8, base - 66); ctx.stroke();
    } else if (c.id === 'pumpkin') {
      circle(cx + sway, base - 34, 22, c.color);
      ctx.strokeStyle = '#c96a0a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + sway, base - 34, 14, -1.2, 1.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + sway, base - 54); ctx.quadraticCurveTo(cx + sway + 6, base - 66, cx + sway + 12, base - 62); ctx.stroke();
    } else if (c.id === 'sunflower') {
      ctx.strokeStyle = '#3d7a2e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx, base); ctx.lineTo(cx + sway, base - 62); ctx.stroke();
      for (var pt = 0; pt < 8; pt++) {
        var pa = pt * 0.785;
        ctx.fillStyle = '#f7c948';
        ctx.beginPath(); ctx.ellipse(cx + sway + Math.cos(pa) * 15, base - 66 + Math.sin(pa) * 15, 8, 5, pa, 0, 6.2832); ctx.fill();
      }
      circle(cx + sway, base - 66, 11, '#7a4a12');
    } else if (c.id === 'strawberry') {
      circle(cx + sway - 11, base - 46, 7, c.color); circle(cx + sway + 10, base - 40, 7, c.color);
      circle(cx + sway, base - 56, 7, c.color);
      circle(cx + sway - 12, base - 48, 1.5, '#fff'); circle(cx + sway - 1, base - 58, 1.5, '#fff');
    } else { // lettuce
      ctx.fillStyle = c.color;
      circle(cx + sway - 9, base - 34, 12, c.color); circle(cx + sway + 9, base - 34, 12, c.color);
      circle(cx + sway, base - 44, 14, '#8ed081');
    }
  }

  function drawPest(r) {
    var cx = r.x + r.w / 2, cy = r.y + 58;
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.ellipse(cx, cy, 12, 8, 0, 0, 6.2832); ctx.fill();
    circle(cx + 9, cy - 2, 5, '#333');
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    for (var l = -1; l <= 1; l++) {
      ctx.beginPath(); ctx.moveTo(cx - 6, cy + l * 5); ctx.lineTo(cx - 16, cy + l * 8 - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 6, cy + l * 5); ctx.lineTo(cx + 16, cy + l * 8 - 4); ctx.stroke();
    }
    circle(cx + 10, cy - 4, 1.5, '#ff5252'); circle(cx + 10, cy, 1.5, '#ff5252');
    text('PEST!', cx, r.y + 96, 11, '#ff5252', 'center', true);
  }

  function drawPlayer() {
    var pl = state.player, x = pl.x, y = pl.y;
    var bob = pl.walking ? Math.sin(pl.walking) * 2 : 0;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 26, 22, 7, 0, 0, 6.2832); ctx.fill();
    // legs
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    var lp = pl.walking ? Math.sin(pl.walking) * 6 : 0;
    ctx.beginPath(); ctx.moveTo(x - 6, y + 6); ctx.lineTo(x - 6 + lp, y + 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + 6 - lp, y + 26); ctx.stroke();
    // body: green apron overalls
    ctx.fillStyle = '#3f7d3a'; rr(x - 13, y - 16 + bob, 26, 24, 8); ctx.fill();
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(x - 13, y - 16 + bob, 26, 5); // shirt stripe
    // arm + WATERING CAN (held in hand, always visible)
    var cxp = x + 20 * pl.face, cyp = y - 4 + bob;
    ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x + 8 * pl.face, y - 10 + bob); ctx.lineTo(cxp, cyp); ctx.stroke();
    ctx.fillStyle = '#3a9bd4'; // can body
    rr(cxp - 4, cyp - 8, 26, 18, 5); ctx.fill();
    ctx.strokeStyle = '#2b7cb0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cxp + 22, cyp - 2); ctx.lineTo(cxp + 34, cyp + 6); ctx.stroke(); // spout
    ctx.beginPath(); ctx.moveTo(cxp - 4, cyp - 6); ctx.quadraticCurveTo(cxp - 14, cyp - 12, cxp - 12, cyp + 2); ctx.stroke(); // handle
    circle(cxp + 36, cyp + 8, 4, '#7ec8f0'); // rose head
    if (pl.watering > 0.3) { // droplets
      ctx.fillStyle = '#7ec8f0';
      for (var d = 0; d < 5; d++) circle(cxp + 34 + d * 4, cyp + 16 + d * 7, 2.5, '#7ec8f0');
    }
    // head + straw hat
    circle(x, y - 26 + bob, 11, '#f2c99b');
    ctx.fillStyle = '#f7d774';
    ctx.beginPath(); ctx.ellipse(x, y - 32 + bob, 19, 6, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.arc(x, y - 33 + bob, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 9, y - 36 + bob, 18, 3);
    // face
    ctx.fillStyle = '#222';
    circle(x - 4 + 2 * pl.face, y - 26 + bob, 1.5, '#222');
    circle(x + 4 + 2 * pl.face, y - 26 + bob, 1.5, '#222');
    // tool label above player
    text(state.tool === 'seed' ? CROPS[state.seedSel].name + ' seeds' : state.tool === 'water' ? 'Watering can' : 'Harvest basket',
      x, y - 52 + bob, 11, '#fff', 'center', true);
  }

  // ---------- HUD ----------
  function drawTopBar() {
    ctx.fillStyle = 'rgba(30,48,28,0.92)'; rr(8, 8, 1264, 52, 12); ctx.fill();
    text('SUNNYBROOK GARDEN', 24, 34, 20, '#ffe14d', 'left', true);
    // season calendar: 4 seasons x 10 day-dots
    var s = seasonOf(state.day), cur = Math.floor((state.day - 1) / DAYS_PER_SEASON) % 4;
    var cx0 = 330;
    text('SEASON CALENDAR', cx0, 22, 10, '#cfe8c0', 'left', true);
    for (var si = 0; si < 4; si++) {
      var x = cx0 + si * 128, y = 30;
      ctx.fillStyle = si === cur ? SEASONS[si].color : 'rgba(255,255,255,0.14)';
      rr(x, y, 120, 22, 6); ctx.fill();
      if (si === cur) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(x, y, 120, 22, 6); ctx.stroke(); }
      text(SEASONS[si].name, x + 60, y + 11, 10, si === cur ? '#1e301c' : '#dfe9d8', 'center', true);
      for (var d = 0; d < 10; d++) {
        var dotX = x + 8 + d * 11, dotY = y + 20;
        var done = si < cur || (si === cur && d < seasonDay(state.day) - 1);
        var isToday = si === cur && d === seasonDay(state.day) - 1;
        circle(dotX, dotY, isToday ? 4.5 : 3, isToday ? '#fff' : done ? SEASONS[si].color : 'rgba(255,255,255,0.3)');
      }
    }
    text('DAY ' + state.day + ' / 40', 860, 34, 15, '#fff', 'left', true);
    text(state.weather === 'rainy' ? 'Rain' : state.weather === 'cloudy' ? 'Cloudy' : 'Sunny', 968, 34, 13, '#bfe3ff', 'left', true);
    text('COINS ' + state.coins, 1055, 34, 14, '#ffd93b', 'left', true);
    text('SCORE ' + state.score, 1262, 34, 14, '#fff', 'right', true);
  }

  function drawSidebar() {
    ctx.fillStyle = 'rgba(30,48,28,0.92)'; rr(908, 70, 364, 672, 14); ctx.fill();
    // --- seed inventory ---
    text('SEED INVENTORY  (click: select, again: buy 3 for 5 coins)', 922, 92, 11, '#cfe8c0', 'left', true);
    for (var k = 0; k < 6; k++) {
      var y = 128 + k * 44, c = CROPS[k];
      var sel = state.tool === 'seed' && state.seedSel === k;
      ctx.fillStyle = sel ? 'rgba(255,225,77,0.28)' : 'rgba(255,255,255,0.07)';
      rr(920, y, 332, 40, 8); ctx.fill();
      if (sel) { ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2; rr(920, y, 332, 40, 8); ctx.stroke(); }
      drawSeedIcon(c, 942, y + 20);
      text(c.name, 962, y + 13, 13, '#fff', 'left', true);
      text('grows in ' + c.days + 'd  ·  sells ' + c.value + 'c', 962, y + 29, 10, '#b9d3ae', 'left');
      text('x' + state.seeds[k], 1232, y + 20, 16, state.seeds[k] === 0 ? '#ff8a7a' : '#ffe14d', 'right', true);
      text('[' + (k + 1) + ']', 1210, y + 20, 10, '#8fae8a', 'right');
    }
    // --- harvest inventory ---
    text('HARVEST INVENTORY  —  ' + state.harvested + ' picked', 922, 412, 11, '#cfe8c0', 'left', true);
    for (var h2 = 0; h2 < 6; h2++) {
      var col = h2 % 3, row = Math.floor(h2 / 3);
      var hx = 920 + col * 112, hy = 428 + row * 52;
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(hx, hy, 104, 46, 8); ctx.fill();
      drawSeedIcon(CROPS[h2], hx + 18, hy + 23, true);
      text('x' + state.harvest[h2], hx + 38, hy + 23, 15, '#fff', 'left', true);
      text(CROPS[h2].name, hx + 52, hy + 14, 9, '#b9d3ae', 'left');
      text(CROPS[h2].value + 'c', hx + 52, hy + 30, 9, '#ffd93b', 'left');
    }
    // --- tools ---
    text('TOOLS', 922, 552, 11, '#cfe8c0', 'left', true);
    var tools = [
      { id: 'seed', label: 'Seeds', key: '1-6' },
      { id: 'water', label: 'Water can', key: 'Q' },
      { id: 'harvest', label: 'Harvest', key: 'E' },
    ];
    for (var t = 0; t < 3; t++) {
      var tx = 920 + t * 112;
      var on = state.tool === tools[t].id;
      ctx.fillStyle = on ? '#ffe14d' : 'rgba(255,255,255,0.12)';
      rr(tx, 566, 104, 40, 8); ctx.fill();
      text(tools[t].label, tx + 52, 578, 12, on ? '#1e301c' : '#fff', 'center', true);
      text('[' + tools[t].key + ']', tx + 52, 596, 10, on ? '#5a4a00' : '#b9d3ae', 'center');
    }
    // --- tips ---
    text('HOW TO PLAY', 922, 632, 11, '#cfe8c0', 'left', true);
    text('1. Pick a seed, click a bed to plant.', 922, 652, 11, '#dfe9d8', 'left');
    text('2. Water with the can (Q) — dry crops stall.', 922, 670, 11, '#dfe9d8', 'left');
    text('3. Squash aphids the moment they appear.', 922, 688, 11, '#dfe9d8', 'left');
    text('4. Harvest ripe crops (E) for coins. Winter is slow!', 922, 706, 11, '#dfe9d8', 'left');
    text('Move: WASD / arrows / click  ·  Action: Space  ·  P pause  ·  R restart', 922, 728, 10, '#8fae8a', 'left');
  }

  function drawSeedIcon(c, x, y, harvested) {
    if (c.id === 'tomato') { circle(x, y, 8, c.color); circle(x - 2, y - 2, 2, '#ff8a7a'); }
    else if (c.id === 'carrot') {
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.moveTo(x - 6, y + 2); ctx.lineTo(x + 6, y + 2); ctx.lineTo(x, y + 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.leaf; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x - 4, y - 6); ctx.moveTo(x, y + 2); ctx.lineTo(x + 4, y - 6); ctx.stroke();
    }
    else if (c.id === 'pumpkin') { circle(x, y, 9, c.color); ctx.strokeStyle = '#c96a0a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5, -1.2, 1.2); ctx.stroke(); }
    else if (c.id === 'sunflower') {
      for (var p = 0; p < 8; p++) { var a = p * 0.785; circle(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 3, '#f7c948'); }
      circle(x, y, 5, '#7a4a12');
    }
    else if (c.id === 'strawberry') { circle(x, y + 2, 7, c.color); circle(x - 2, y, 1.5, '#fff'); }
    else { circle(x - 4, y, 6, c.color); circle(x + 4, y, 6, '#8ed081'); circle(x, y - 4, 6, c.color); }
  }

  function drawBottomBar() {
    ctx.fillStyle = 'rgba(30,48,28,0.92)'; rr(8, 752, 1264, 40, 10); ctx.fill();
    text(state.msg, 24, 772, 14, '#fff', 'left');
    var pests = 0;
    for (var b = 0; b < 3; b++) for (var i = 0; i < 8; i++) if (state.plots[b][i].pest) pests++;
    if (pests > 0) text('PESTS: ' + pests + ' — click the bug!', 900, 772, 13, '#ff8a7a', 'left', true);
    else text('No pests right now', 900, 772, 13, '#8fae8a', 'left');
    text('Harvested ' + state.harvested + '  ·  Squashed ' + state.squashed, 1252, 772, 12, '#b9d3ae', 'right');
  }

  function draw() {
    drawBackground();
    drawBeds();
    drawPlayer();
    drawTopBar();
    drawSidebar();
    drawBottomBar();
    if (state.paused && !params.get('demo')) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
      text('PAUSED', W / 2, H / 2 - 10, 42, '#fff', 'center', true);
      text('Press P to keep gardening', W / 2, H / 2 + 30, 16, '#ffe14d', 'center');
    }
    var status = document.getElementById('status');
    if (status) status.textContent = 'Day ' + state.day + ' of ' + seasonOf(state.day).name +
      '. Coins ' + state.coins + ', score ' + state.score + '. ' + state.msg;
  }

  // ---------- main loop ----------
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0);
    last = ts;
    if (!state.paused) {
      for (var i = 0; i < state.clouds.length; i++) {
        state.clouds[i].x += state.clouds[i].v * dt;
        if (state.clouds[i].x > W + 40) state.clouds[i].x = -40;
      }
    }
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- boot ----------
  state = freshState();
  initClouds();
  var demo = params.get('demo');
  if (demo === 'start' || demo === 'mid' || demo === 'end' || demo === 'winter') applyDemo(demo);
  requestAnimationFrame(frame);
})();
