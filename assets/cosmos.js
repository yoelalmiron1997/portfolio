/* ============================================================
   Cosmos — fondo animado del portfolio.
   - Campo de estrellas en tres capas con titileo y parallax suave
     al hacer scroll.
   - Mini lunas/asteroides con cráteres que flotan y giran lento.
   - Alguna estrella fugaz ocasional.
   - Respeta prefers-reduced-motion (dibuja una sola vez, estático)
     y el tema claro (colores y opacidad más suaves).
   - Se pausa cuando la pestaña no está visible.
   ============================================================ */
(function () {
  "use strict";

  var canvas = document.querySelector("[data-cosmos]");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");

  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var dpr = 1;
  var W = 0;
  var H = 0;
  var stars = [];
  var rocks = [];
  var shooting = null;
  var nextShootAt = 0;
  var rafId = null;
  var lastTs = 0;

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function isLight() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  // Cráteres precalculados por roca para que no "salten" entre frames.
  // Franjas laterales libres de contenido (fuera de --content-max), para
  // que los cráteres nunca pasen por detrás del texto.
  function gutters() {
    var g = (W - 1120) / 2 - 24;
    return g >= 50 ? g : 0;
  }

  function placeX(rk) {
    var g = gutters();
    if (!g) return rand(0, W);
    var inG = rand(rk.r + 6, g - rk.r - 6);
    return rk.side < 0 ? inG : W - inG;
  }

  function makeRock(r, side) {
    var craters = [];
    var n = Math.round(rand(3, 6));
    for (var i = 0; i < n; i++) {
      var ang = rand(0, Math.PI * 2);
      var dist = rand(0, r * 0.62);
      craters.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        r: rand(r * 0.1, r * 0.26),
      });
    }
    // Contorno levemente irregular (asteroide, no esfera perfecta)
    var bumps = [];
    for (var j = 0; j < 14; j++) bumps.push(rand(0.9, 1.06));
    var rk = {
      side: side,
      x: 0,
      y: rand(0, H),
      r: r,
      vx: rand(-6, 6),
      vy: rand(-4, 4),
      rot: rand(0, Math.PI * 2),
      vr: rand(-0.12, 0.12),
      depth: rand(0.15, 0.4),
      tint: Math.random() < 0.5 ? "moon" : "rust",
      craters: craters,
      bumps: bumps,
    };
    rk.x = placeX(rk);
    return rk;
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var count = Math.round((W * H) / 5200);
    stars = [];
    for (var i = 0; i < count; i++) {
      var layer = Math.random();
      stars.push({
        x: rand(0, W),
        y: rand(0, H),
        r: layer < 0.7 ? rand(0.4, 0.9) : layer < 0.95 ? rand(0.9, 1.4) : rand(1.4, 2),
        depth: layer < 0.7 ? 0.04 : layer < 0.95 ? 0.08 : 0.14,
        phase: rand(0, Math.PI * 2),
        speed: rand(0.6, 2.2),
        hue: Math.random() < 0.12 ? "warm" : Math.random() < 0.2 ? "cool" : "white",
      });
    }

    // Con márgenes amplios: varias lunas por lado. Sin márgenes (mobile,
    // pantallas angostas): solo un par, chicas y muy tenues.
    var g = gutters();
    var rockCount = g ? (g > 160 ? 6 : 4) : 2;
    var maxR = g ? Math.min(20, g / 2 - 8) : 9;
    rocks = [];
    for (var k = 0; k < rockCount; k++) {
      rocks.push(makeRock(rand(Math.min(7, maxR), maxR), k % 2 === 0 ? -1 : 1));
    }
  }

  function starColor(s, a, light) {
    if (light) return "rgba(44, 70, 60," + a * 0.55 + ")";
    if (s.hue === "warm") return "rgba(240, 214, 160," + a + ")";
    if (s.hue === "cool") return "rgba(170, 200, 235," + a + ")";
    return "rgba(242, 239, 230," + a + ")";
  }

  function drawRock(rk, scrollY, light) {
    var y = rk.y - scrollY * rk.depth;
    y = ((y % (H + 80)) + (H + 80)) % (H + 80) - 40;
    var r = rk.r;

    ctx.save();
    ctx.translate(rk.x, y);
    ctx.rotate(rk.rot);
    var faint = gutters() ? 1 : 0.45;
    ctx.globalAlpha = (light ? 0.35 : 0.55) * faint;

    // Cuerpo con contorno irregular
    var base = rk.tint === "moon" ? [150, 160, 155] : [168, 128, 104];
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, "rgb(" + (base[0] + 50) + "," + (base[1] + 50) + "," + (base[2] + 50) + ")");
    g.addColorStop(0.6, "rgb(" + base[0] + "," + base[1] + "," + base[2] + ")");
    g.addColorStop(1, "rgb(" + (base[0] - 70) + "," + (base[1] - 70) + "," + (base[2] - 70) + ")");
    ctx.fillStyle = g;
    ctx.beginPath();
    for (var i = 0; i < rk.bumps.length; i++) {
      var a = (i / rk.bumps.length) * Math.PI * 2;
      var rr = r * rk.bumps[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();

    // Cráteres: sombra interna + borde iluminado
    ctx.clip();
    rk.craters.forEach(function (c) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = Math.max(0.6, c.r * 0.22);
      ctx.beginPath();
      ctx.arc(c.x + c.r * 0.12, c.y + c.r * 0.12, c.r, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    });
    ctx.restore();
  }

  function draw(t) {
    var light = isLight();
    var scrollY = window.scrollY || 0;
    ctx.clearRect(0, 0, W, H);

    // Estrellas (parallax + titileo)
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var y = s.y - scrollY * s.depth;
      y = ((y % H) + H) % H;
      var tw = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(t * 0.001 * s.speed + s.phase);
      ctx.fillStyle = starColor(s, tw * (light ? 0.6 : 0.85), light);
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
      // Destello en cruz para las estrellas más grandes
      if (s.r > 1.5 && !light) {
        ctx.strokeStyle = starColor(s, tw * 0.35, light);
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(s.x - s.r * 3, y);
        ctx.lineTo(s.x + s.r * 3, y);
        ctx.moveTo(s.x, y - s.r * 3);
        ctx.lineTo(s.x, y + s.r * 3);
        ctx.stroke();
      }
    }

    // Mini lunas / asteroides con cráteres
    for (var k = 0; k < rocks.length; k++) drawRock(rocks[k], scrollY, light);

    // Estrella fugaz
    if (shooting && !light) {
      var p = shooting;
      var grad = ctx.createLinearGradient(p.x, p.y, p.x - p.vx * 0.12, p.y - p.vy * 0.12);
      grad.addColorStop(0, "rgba(242, 239, 230," + p.life + ")");
      grad.addColorStop(1, "rgba(242, 239, 230, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.12, p.y - p.vy * 0.12);
      ctx.stroke();
    }
  }

  function step(ts) {
    var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0;
    lastTs = ts;

    rocks.forEach(function (rk) {
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      rk.rot += rk.vr * dt;
      var g = gutters();
      if (g) {
        // Rebotan dentro de su margen lateral
        var lo = rk.side < 0 ? rk.r + 4 : W - g + rk.r;
        var hi = rk.side < 0 ? g - rk.r : W - rk.r - 4;
        if (rk.x < lo) { rk.x = lo; rk.vx = Math.abs(rk.vx); }
        if (rk.x > hi) { rk.x = hi; rk.vx = -Math.abs(rk.vx); }
      } else {
        if (rk.x < -40) rk.x = W + 40;
        if (rk.x > W + 40) rk.x = -40;
      }
    });

    if (!shooting && ts > nextShootAt) {
      var fromLeft = Math.random() < 0.5;
      shooting = {
        x: fromLeft ? rand(0, W * 0.4) : rand(W * 0.6, W),
        y: rand(0, H * 0.4),
        vx: (fromLeft ? 1 : -1) * rand(500, 750),
        vy: rand(180, 300),
        life: 1,
      };
    }
    if (shooting) {
      shooting.x += shooting.vx * dt;
      shooting.y += shooting.vy * dt;
      shooting.life -= dt * 1.1;
      if (shooting.life <= 0) {
        shooting = null;
        nextShootAt = ts + rand(6000, 14000);
      }
    }

    draw(ts);
    rafId = window.requestAnimationFrame(step);
  }

  function start() {
    if (reduceMotion || rafId) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(step);
  }

  function stop() {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = null;
  }

  build();
  nextShootAt = performance.now() + 3000;

  if (reduceMotion) {
    draw(0);
    window.addEventListener("resize", function () {
      build();
      draw(0);
    });
    window.addEventListener("scroll", function () { draw(0); }, { passive: true });
    // Redibujar al cambiar de tema
    new MutationObserver(function () { draw(0); }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  } else {
    window.addEventListener("resize", build);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });
    start();
  }
})();
