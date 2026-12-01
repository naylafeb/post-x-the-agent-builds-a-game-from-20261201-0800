// Star Rocket — pilot a tiny rocket through an asteroid field.
// Dodge the rocks, catch the stars. Arrows/WASD or mouse to fly.
// Score: +10 per star, +1 per second survived. 3 lives. Speed ramps up.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;

  var state = 'title'; // title | playing | paused | over
  var score = 0, best = 0, lives = 3, starsCaught = 0;
  var elapsed = 0, spawnT = 0, starT = 0, shake = 0, flash = 0;
  var asteroids = [], stars = [], particles = [], bgStars = [];
  var keys = {};
  var mouse = { x: W / 2, y: H - 140, active: false };

  var rocket = { x: W / 2, y: H - 140, vx: 0, vy: 0, r: 16, tilt: 0 };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // Twinkling background starfield
  for (var i = 0; i < 130; i++) {
    bgStars.push({ x: rand(0, W), y: rand(0, H), r: rand(0.6, 2.2), p: rand(0, 6.28), s: rand(0.5, 2) });
  }

  function reset() {
    score = 0; lives = 3; starsCaught = 0; elapsed = 0;
    spawnT = 0; starT = 0; shake = 0; flash = 0;
    asteroids = []; stars = []; particles = [];
    rocket.x = W / 2; rocket.y = H - 140; rocket.vx = 0; rocket.vy = 0; rocket.tilt = 0;
    mouse.x = rocket.x; mouse.y = rocket.y; mouse.active = false;
  }

  function startGame() { reset(); state = 'playing'; }

  function speed() { return 150 + Math.min(elapsed * 9, 260); } // px/s, ramps with time

  function spawnAsteroid() {
    var r = rand(18, 52);
    var verts = [];
    var n = 9;
    for (var i = 0; i < n; i++) verts.push(rand(0.72, 1.18));
    asteroids.push({
      x: rand(r, W - r), y: -r - 10, r: r, verts: verts,
      rot: rand(0, 6.28), vr: rand(-1.4, 1.4),
      vx: rand(-40, 40), vy: speed() * rand(0.75, 1.25),
      shade: Math.floor(rand(110, 165))
    });
  }

  function spawnStar() {
    stars.push({ x: rand(40, W - 40), y: -24, r: 15, vy: speed() * 0.9, p: rand(0, 6.28), taken: false });
  }

  function burst(x, y, color, n, power) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, 6.28), sp = rand(40, power);
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.4, 0.9), max: 0.9, color: color, r: rand(2, 5) });
    }
  }

  function update(dt) {
    elapsed += dt;
    score += dt; // survival points

    // --- rocket control: keyboard + mouse (mouse steers toward pointer) ---
    var ax = 0, ay = 0;
    if (keys.ArrowLeft || keys.KeyA) ax -= 1;
    if (keys.ArrowRight || keys.KeyD) ax += 1;
    if (keys.ArrowUp || keys.KeyW) ay -= 1;
    if (keys.ArrowDown || keys.KeyS) ay += 1;
    if (ax || ay) {
      var len = Math.sqrt(ax * ax + ay * ay);
      rocket.vx += (ax / len) * 2400 * dt;
      rocket.vy += (ay / len) * 2400 * dt;
      mouse.active = false;
    } else if (mouse.active) {
      var dx = mouse.x - rocket.x, dy = mouse.y - rocket.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 6) { rocket.vx += (dx / d) * 1800 * dt; rocket.vy += (dy / d) * 1800 * dt; }
    }
    rocket.vx *= Math.pow(0.12, dt); // drag
    rocket.vy *= Math.pow(0.12, dt);
    var v = Math.sqrt(rocket.vx * rocket.vx + rocket.vy * rocket.vy);
    var vmax = 560;
    if (v > vmax) { rocket.vx *= vmax / v; rocket.vy *= vmax / v; }
    rocket.x = clamp(rocket.x + rocket.vx * dt, 24, W - 24);
    rocket.y = clamp(rocket.y + rocket.vy * dt, 24, H - 24);
    rocket.tilt = clamp(rocket.vx / 900, -0.45, 0.45);

    // flame trail
    if (Math.random() < 0.85) {
      particles.push({ x: rocket.x + rand(-4, 4), y: rocket.y + 20, vx: rand(-20, 20), vy: rand(90, 180), life: rand(0.2, 0.45), max: 0.45, color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f', r: rand(2, 4.5) });
    }

    // --- spawns ---
    spawnT -= dt;
    if (spawnT <= 0) { spawnAsteroid(); spawnT = Math.max(0.16, 0.62 - elapsed * 0.012); }
    starT -= dt;
    if (starT <= 0) { spawnStar(); starT = rand(0.9, 1.7); }

    // --- asteroids ---
    for (var i = asteroids.length - 1; i >= 0; i--) {
      var a = asteroids[i];
      a.y += a.vy * dt; a.x += a.vx * dt; a.rot += a.vr * dt;
      if (a.y > H + a.r + 20 || a.x < -a.r - 20 || a.x > W + a.r + 20) { asteroids.splice(i, 1); continue; }
      var ddx = a.x - rocket.x, ddy = a.y - rocket.y;
      var rr = a.r * 0.82 + rocket.r * 0.8;
      if (ddx * ddx + ddy * ddy < rr * rr) {
        asteroids.splice(i, 1);
        lives -= 1; shake = 14; flash = 0.35;
        burst(rocket.x, rocket.y, '#ff5a4e', 26, 320);
        burst(rocket.x, rocket.y, '#ffd166', 14, 200);
        if (lives <= 0) {
          state = 'over';
          if (score > best) best = score;
        } else {
          rocket.x = W / 2; rocket.y = H - 140; rocket.vx = 0; rocket.vy = 0;
        }
      }
    }

    // --- stars ---
    for (var j = stars.length - 1; j >= 0; j--) {
      var s = stars[j];
      s.y += s.vy * dt; s.p += dt * 4;
      if (s.y > H + 30) { stars.splice(j, 1); continue; }
      var sdx = s.x - rocket.x, sdy = s.y - rocket.y;
      var srr = s.r + rocket.r + 4;
      if (sdx * sdx + sdy * sdy < srr * srr) {
        stars.splice(j, 1);
        score += 10; starsCaught += 1;
        burst(s.x, s.y, '#ffd94a', 16, 220);
      }
    }

    // --- particles ---
    for (var k = particles.length - 1; k >= 0; k--) {
      var p = particles[k];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(k, 1);
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 40);
    if (flash > 0) flash -= dt;
  }

  function drawBackground(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#070a1e'); g.addColorStop(0.6, '#0a1030'); g.addColorStop(1, '#12082e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // nebula blobs
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#5b4bd6';
    ctx.beginPath(); ctx.arc(220, 180, 190, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#d64b8c';
    ctx.beginPath(); ctx.arc(1080, 560, 210, 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
    for (var i = 0; i < bgStars.length; i++) {
      var b = bgStars[i];
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * b.s + b.p));
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRocket() {
    ctx.save();
    ctx.translate(rocket.x, rocket.y);
    ctx.rotate(rocket.tilt);
    // flame
    var fl = 16 + Math.random() * 14;
    var fg = ctx.createLinearGradient(0, 14, 0, 14 + fl);
    fg.addColorStop(0, '#ffe08a'); fg.addColorStop(0.5, '#ff9a3d'); fg.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-7, 14); ctx.lineTo(0, 14 + fl); ctx.lineTo(7, 14); ctx.closePath(); ctx.fill();
    // body
    ctx.fillStyle = '#e8ecf7';
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(11, -6, 11, 8); ctx.lineTo(11, 14); ctx.lineTo(-11, 14); ctx.lineTo(-11, 8); ctx.quadraticCurveTo(-11, -6, 0, -22); ctx.closePath(); ctx.fill();
    // nose + window
    ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(7, -12, 6, -4); ctx.lineTo(-6, -4); ctx.quadraticCurveTo(-7, -12, 0, -22); ctx.fill();
    ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.arc(0, 2, 5.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,60,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    // fins
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-21, 18); ctx.lineTo(-11, 16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(21, 18); ctx.lineTo(11, 16); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawAsteroid(a) {
    ctx.save();
    ctx.translate(a.x, a.y); ctx.rotate(a.rot);
    ctx.fillStyle = 'rgb(' + a.shade + ',' + (a.shade - 12) + ',' + (a.shade - 28) + ')';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < a.verts.length; i++) {
      var ang = (i / a.verts.length) * 6.283;
      var rr = a.r * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // craters
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.arc(-a.r * 0.3, -a.r * 0.15, a.r * 0.22, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(a.r * 0.35, a.r * 0.3, a.r * 0.16, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  function drawStar(s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    var pulse = 1 + 0.18 * Math.sin(s.p);
    ctx.scale(pulse, pulse);
    ctx.rotate(Math.sin(s.p * 0.5) * 0.25);
    ctx.shadowColor = '#ffd94a'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = (i / 10) * 6.283 - Math.PI / 2;
      var rr = (i % 2 === 0) ? 15 : 6.5;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD() {
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
    ctx.fillText('SCORE ' + Math.floor(score), 24, 20);
    ctx.fillText('STARS ' + starsCaught, 24, 58);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('BEST ' + Math.floor(best), W - 24, 20);
    ctx.shadowBlur = 0;
    // lives as little hearts
    for (var i = 0; i < 3; i++) {
      var x = W - 40 - i * 36, y = 74;
      ctx.fillStyle = i < lives ? '#ff5a6e' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.bezierCurveTo(x - 11, y - 3, x - 5, y - 12, x, y - 4);
      ctx.bezierCurveTo(x + 5, y - 12, x + 11, y - 3, x, y + 8);
      ctx.fill();
    }
    ctx.textAlign = 'left';
  }

  function centerText(text, y, size, color, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 10;
    ctx.fillText(text, W / 2, y);
    ctx.shadowBlur = 0;
  }

  function drawTitle(t) {
    centerText('STAR ROCKET', 250, 84, '#ffffff', 800);
    centerText('dodge the rocks  ·  catch the stars', 320, 30, '#ffd94a', 600);
    centerText('Pilot a tiny rocket through an asteroid field,', 420, 26, '#dfe6ff', 400);
    centerText('dodge the rocks and catch the stars.', 452, 26, '#dfe6ff', 400);
    var blink = 0.55 + 0.45 * Math.sin(t * 4);
    ctx.globalAlpha = blink;
    centerText('Press SPACE or CLICK to launch', 540, 30, '#7fd4ff', 700);
    ctx.globalAlpha = 1;
    centerText('Arrows / WASD or mouse to fly  ·  P pause  ·  3 lives', 600, 20, '#8b93b8', 400);
    if (best > 0) centerText('BEST SCORE ' + Math.floor(best), 650, 22, '#ffd94a', 700);
  }

  function drawOver() {
    ctx.fillStyle = 'rgba(5,6,15,0.62)'; ctx.fillRect(0, 0, W, H);
    centerText('GAME OVER', 260, 76, '#ff5a4e', 800);
    centerText('The asteroid field wins this time.', 330, 26, '#dfe6ff', 400);
    centerText('SCORE  ' + Math.floor(score), 420, 44, '#ffffff', 800);
    centerText('STARS  ' + starsCaught + '    ·    BEST  ' + Math.floor(best), 480, 26, '#ffd94a', 600);
    var blink = 0.55 + 0.45 * Math.sin(Date.now() / 250);
    ctx.globalAlpha = blink;
    centerText('Press R or CLICK to fly again', 560, 28, '#7fd4ff', 700);
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5,6,15,0.55)'; ctx.fillRect(0, 0, W, H);
    centerText('PAUSED', 330, 64, '#ffffff', 800);
    centerText('Press P to keep flying', 410, 26, '#7fd4ff', 600);
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    var t = now / 1000;
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5);
    drawBackground(t);
    if (state === 'playing') update(dt);
    for (var i = 0; i < asteroids.length; i++) drawAsteroid(asteroids[i]);
    for (var j = 0; j < stars.length; j++) drawStar(stars[j]);
    drawParticles();
    if (state !== 'title') drawRocket();
    if (state === 'playing' || state === 'paused') drawHUD();
    if (state === 'title') drawTitle(t);
    if (state === 'over') drawOver();
    if (state === 'paused') drawPaused();
    ctx.restore();
    if (flash > 0) {
      ctx.fillStyle = 'rgba(255,60,50,' + (flash * 0.5) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    requestAnimationFrame(frame);
  }

  // --- input ---
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (state === 'title' || state === 'over') startGame();
    }
    if (e.code === 'KeyR' && (state === 'over' || state === 'paused')) startGame();
    if (e.code === 'KeyP') {
      if (state === 'playing') state = 'paused';
      else if (state === 'paused') state = 'playing';
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  function pointerPos(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
  }
  canvas.addEventListener('pointerdown', function (e) {
    var p = pointerPos(e);
    if (state === 'title' || state === 'over') { startGame(); return; }
    mouse.x = p.x; mouse.y = p.y; mouse.active = true;
  });
  canvas.addEventListener('pointermove', function (e) {
    if (mouse.active) { var p = pointerPos(e); mouse.x = p.x; mouse.y = p.y; }
  });
  window.addEventListener('pointerup', function () { mouse.active = false; });

  // expose a tiny hook for automated play-testing
  window.__starRocket = {
    state: function () { return state; },
    score: function () { return Math.floor(score); },
    lives: function () { return lives; },
    stars: function () { return starsCaught; },
    start: startGame
  };

  requestAnimationFrame(frame);
})();
