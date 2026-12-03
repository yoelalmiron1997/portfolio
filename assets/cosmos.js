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
  var nebula = null; // canvas offscreen con las nubes de cosmos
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
    rk.sats = [];
    return rk;
  }

  // Nebulosas: nubes de color suaves, sobre todo en los márgenes donde
  // flotan los cráteres. Se pintan una sola vez en un canvas aparte.
  function buildNebula() {
    nebula = document.createElement("canvas");
    nebula.width = Math.round(W * dpr);
    nebula.height = Math.round(H * dpr);
    var n = nebula.getContext("2d");
    n.setTransform(dpr, 0, 0, dpr, 0, 0);
    var palette = [
      [95, 201, 141], // verde del sitio
      [127, 166, 201], // azul
      [150, 110, 210], // violeta
      [220, 174, 103], // ámbar
    ];
    var g = gutters();
    var clouds = W < 720 ? 4 : 9;
    for (var i = 0; i < clouds; i++) {
      var c = palette[i % palette.length];
      var side = i % 2 === 0 ? -1 : 1;
      var x = g ? (side < 0 ? rand(-40, g + 60) : rand(W - g - 60, W + 40)) : rand(0, W);
      var y = rand(-40, H + 40);
      var r = rand(140, 320);
      // Gradiente circular escalado: la nube se desvanece sin bordes duros
      n.save();
      n.translate(x, y);
      n.rotate(rand(0, Math.PI));
      n.scale(1, rand(0.45, 0.8));
      var grad = n.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, "rgba(" + c.join(",") + ", 0.16)");
      grad.addColorStop(0.45, "rgba(" + c.join(",") + ", 0.07)");
      grad.addColorStop(1, "rgba(" + c.join(",") + ", 0)");
      n.fillStyle = grad;
      n.beginPath();
      n.arc(0, 0, r, 0, Math.PI * 2);
      n.fill();
      n.restore();
    }
    // Polvo de estrellas dentro de las nubes
    for (var k = 0; k < (W * H) / 9000; k++) {
      n.fillStyle = "rgba(255, 255, 255," + rand(0.08, 0.3) + ")";
      n.beginPath();
      n.arc(rand(0, W), rand(0, H), rand(0.3, 0.7), 0, Math.PI * 2);
      n.fill();
    }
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
        r: layer < 0.65 ? rand(0.5, 1) : layer < 0.9 ? rand(1, 1.6) : rand(1.7, 2.6),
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
    // Satélites orbitando: 1 o 2 por luna, en la mitad de las lunas
    for (var q = 0; q < rocks.length; q++) {
      if (q % 2 === 1 && rocks.length > 2) continue;
      var nS = Math.random() < 0.5 ? 1 : 2;
      for (var m = 0; m < nS; m++) {
        var orb = rocks[q].r * rand(2.4, 3.6) + m * rocks[q].r * 1.1;
        if (g) orb = Math.min(orb, g * 0.42 + m * 8); // no invadir el contenido
        rocks[q].sats.push({
          a: orb, // semieje mayor
          b: orb * rand(0.28, 0.42), // perspectiva de la órbita
          tilt: rand(-0.5, 0.5),
          ang: rand(0, Math.PI * 2),
          speed: rand(0.35, 0.7) * (Math.random() < 0.5 ? -1 : 1),
          size: rand(1.25, 1.6),
          blink: rand(0, Math.PI * 2),
        });
      }
    }
    buildNebula();
  }

  function starColor(s, a, light) {
    if (light) return "rgba(44, 70, 60," + a * 0.55 + ")";
    if (s.hue === "warm") return "rgba(240, 214, 160," + a + ")";
    if (s.hue === "cool") return "rgba(170, 200, 235," + a + ")";
    return "rgba(242, 239, 230," + a + ")";
  }

  function rockY(rk, scrollY) {
    var y = rk.y - scrollY * rk.depth;
    return ((y % (H + 80)) + (H + 80)) % (H + 80) - 40;
  }

  // Satélite chiquito: cuerpo dorado, dos paneles solares y una luz que
  // titila. "front" dibuja la mitad de la órbita que pasa por delante de
  // la luna; "back" la de atrás (más tenue y apenas más chico).
  function drawSats(rk, y, light, t, layer) {
    var faint = gutters() ? 1 : 0.45;
    rk.sats.forEach(function (st) {
      var front = Math.sin(st.ang) > 0;
      if ((layer === "front") !== front) return;
      ctx.save();
      ctx.translate(rk.x, y);
      ctx.rotate(st.tilt);

      // Media órbita (línea punteada tenue)
      ctx.globalAlpha = (light ? 0.22 : 0.35) * faint;
      ctx.strokeStyle = light ? "#3f4c45" : "#9fb0a5";
      ctx.lineWidth = 0.7;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, st.a, st.b, 0, layer === "front" ? 0 : Math.PI, layer === "front" ? Math.PI : Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      var sx = Math.cos(st.ang) * st.a;
      var sy = Math.sin(st.ang) * st.b;
      var sc = st.size * (front ? 1 : 0.8);
      ctx.translate(sx, sy);
      ctx.rotate(-st.tilt + st.ang * 0.15);
      ctx.globalAlpha = (light ? 0.6 : 1) * (front ? 1 : 0.55) * faint;

      // Paneles solares
      ctx.fillStyle = light ? "#2c6690" : "#4f7fb8";
      ctx.strokeStyle = light ? "#1d4a6b" : "#9cc3ee";
      ctx.lineWidth = 0.5;
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        ctx.rect(side < 0 ? -11 * sc : 3.5 * sc, -2.6 * sc, 7.5 * sc, 5.2 * sc);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath(); // líneas de las celdas
        ctx.moveTo((side < 0 ? -7.25 : 7.25) * sc, -2.6 * sc);
        ctx.lineTo((side < 0 ? -7.25 : 7.25) * sc, 2.6 * sc);
        ctx.stroke();
      });
      // Brazo + cuerpo
      ctx.fillStyle = "#c9cfcb";
      ctx.fillRect(-3.5 * sc, -0.5 * sc, 7 * sc, 1 * sc);
      ctx.fillStyle = "#e3b45f";
      ctx.fillRect(-2.6 * sc, -3 * sc, 5.2 * sc, 6 * sc);
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillRect(-2.6 * sc, -3 * sc, 5.2 * sc, 1.2 * sc);
      // Antena
      ctx.strokeStyle = "#c9cfcb";
      ctx.beginPath();
      ctx.moveTo(0, -3 * sc);
      ctx.lineTo(0, -6.5 * sc);
      ctx.stroke();
      // Luz que titila
      var on = reduceMotion ? 1 : Math.max(0, Math.sin(t * 0.004 + st.blink));
      if (on > 0.2) {
        ctx.fillStyle = "rgba(255, 90, 80," + on + ")";
        ctx.shadowColor = "rgba(255, 90, 80, 0.9)";
        ctx.shadowBlur = light ? 0 : 6;
        ctx.beginPath();
        ctx.arc(0, -6.8 * sc, 1.1 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawRock(rk, scrollY, light) {
    var y = rockY(rk, scrollY);
    var r = rk.r;

    ctx.save();
    ctx.translate(rk.x, y);
    ctx.rotate(rk.rot);
    var faint = gutters() ? 1 : 0.45;
    // Halo de luz alrededor de la luna (iluminada por el "sol")
    if (!light) {
      var halo = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.6);
      halo.addColorStop(0, rk.tint === "moon" ? "rgba(170, 210, 255, 0.28)" : "rgba(255, 180, 120, 0.26)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = faint;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = (light ? 0.4 : 0.85) * faint;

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

    // Nebulosas (parallax muy lento)
    if (nebula) {
      ctx.save();
      ctx.globalAlpha = light ? 0.35 : 1;
      var ny = -((scrollY * 0.02) % H);
      ctx.drawImage(nebula, 0, ny, W, H);
      ctx.drawImage(nebula, 0, ny + H, W, H);
      ctx.restore();
    }

    // Estrellas (parallax + titileo)
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var y = s.y - scrollY * s.depth;
      y = ((y % H) + H) % H;
      var tw = reduceMotion ? 0.9 : 0.6 + 0.4 * Math.sin(t * 0.001 * s.speed + s.phase);
      // Resplandor suave alrededor de las estrellas medianas y grandes
      if (s.r > 1 && !light) {
        var gl = ctx.createRadialGradient(s.x, y, 0, s.x, y, s.r * 4.5);
        gl.addColorStop(0, starColor(s, tw * 0.55, light));
        gl.addColorStop(1, starColor(s, 0, light));
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = starColor(s, Math.min(1, tw * (light ? 0.7 : 1.1)), light);
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
      // Destello en cruz para las estrellas más grandes
      if (s.r > 1.6 && !light) {
        var len = s.r * (4 + 3 * tw);
        ctx.strokeStyle = starColor(s, tw * 0.6, light);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x - len, y);
        ctx.lineTo(s.x + len, y);
        ctx.moveTo(s.x, y - len);
        ctx.lineTo(s.x, y + len);
        ctx.stroke();
      }
    }

    // Mini lunas / asteroides con cráteres
    for (var k = 0; k < rocks.length; k++) {
      var ry = rockY(rocks[k], scrollY);
      drawSats(rocks[k], ry, light, t, "back");
      drawRock(rocks[k], scrollY, light);
      drawSats(rocks[k], ry, light, t, "front");
    }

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
      rk.sats.forEach(function (st) {
        st.ang += st.speed * dt;
      });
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
