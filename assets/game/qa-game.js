/* ============================================================
   QA DEFENSE — minijuego integrado al portfolio de Yoel Almirón
   ------------------------------------------------------------
   Concepto: la nave dispara "features/commits" contra el propio
   sitio. Mientras la Cobertura de Pruebas (Coverage %) se mantenga
   alta, la Suite de Pruebas (QA Coverage Shield) absorbe los
   impactos. Si la cobertura cae, los disparos dañan de verdad los
   elementos reales del DOM (tarjetas de proyecto, tags, títulos).

   Controles:
     - Rotar: A/D o flechas Izquierda/Derecha
     - Empuje: W/S o flechas Arriba/Abajo (adelante/atrás, con inercia)
     - Disparar: Espacio
     - Reforzar QA: click sobre un elemento del sitio, o el botón del HUD
     - Salir: Esc o botón "Salir"
   ============================================================ */
(function () {
  "use strict";

  var TARGET_SELECTOR =
    ".project-card, .edu-block, .tech-tag, h1, h2, .terminal, .hero-kicker";

  // Sprite de la nave (cohete). Se resuelve relativo a este script para
  // que funcione igual en GitHub Pages y en local.
  var SHIP_HEIGHT = 84; // alto en px del cohete en pantalla
  var SHIP_NOSE = SHIP_HEIGHT / 2; // distancia del centro a la punta
  // El cohete se dibuja en dos partes: el cuerpo y la llama por separado,
  // así la llama se anima según el empuje (antes venía "pegada" en el PNG
  // y se veía siempre encendida, con una segunda llama despegada abajo).
  var SHIP_IMG = new Image(); // cohete completo (ícono del botón)
  var SHIP_BODY = new Image(); // 160x248, sin llama
  var SHIP_FLAME = new Image(); // 48x72, arranca en la tobera
  var BODY_W = 160, BODY_H = 248, NOZZLE_Y = 236, FLAME_W = 48, FLAME_H = 72;
  (function () {
    var cur = document.currentScript;
    var base = cur && cur.src ? cur.src.replace(/[^/?]*(\?.*)?$/, "") : "assets/game/";
    SHIP_IMG.src = base + "rocket.png";
    SHIP_BODY.src = base + "rocket-body.png";
    SHIP_FLAME.src = base + "rocket-flame.png";
  })();

  // ---- Personalización de la nave ----
  var SHIP_MODELS = ["rocket", "fighter", "ufo", "classic"];
  var SHIP_COLORS = {
    green: "#5fc98d",
    blue: "#7fa6c9",
    amber: "#dcae67",
    red: "#d97757",
    violet: "#a98be0",
  };
  var SHIP_PREF_KEY = "portfolio_ship";

  function loadShipPref() {
    var pref = { model: "rocket", color: "green" };
    try {
      var raw = JSON.parse(localStorage.getItem(SHIP_PREF_KEY) || "{}");
      if (SHIP_MODELS.indexOf(raw.model) !== -1) pref.model = raw.model;
      if (SHIP_COLORS[raw.color]) pref.color = raw.color;
    } catch (e) {
      /* sin localStorage: usamos los valores por defecto */
    }
    return pref;
  }

  function saveShipPref(pref) {
    try {
      localStorage.setItem(SHIP_PREF_KEY, JSON.stringify(pref));
    } catch (e) {}
  }

  // Naves vectoriales: dibujadas apuntando a +X, con largo total = SHIP_HEIGHT.
  function drawVectorShip(ctx, model, color, thrusting) {
    var L = SHIP_NOSE; // mitad del largo
    var t = performance.now() / 1000;
    var flick = 0.5 + 0.5 * Math.sin(t * 38) * Math.sin(t * 23 + 1.3);

    function exhaust(x, y, w, len) {
      var f = len * (thrusting ? 1.6 + flick * 0.6 : 0.5 + flick * 0.2);
      var gr = ctx.createLinearGradient(x, 0, x - f, 0);
      gr.addColorStop(0, "rgba(255, 240, 190, 0.95)");
      gr.addColorStop(0.4, "rgba(255, 170, 60, 0.85)");
      gr.addColorStop(1, "rgba(217, 119, 87, 0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(x, y - w);
      ctx.quadraticCurveTo(x - f * 0.6, y, x - f, y);
      ctx.quadraticCurveTo(x - f * 0.6, y, x, y + w);
      ctx.closePath();
      ctx.fill();
    }

    ctx.lineJoin = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;

    if (model === "fighter") {
      exhaust(-L * 0.62, -L * 0.22, L * 0.09, L * 0.55);
      exhaust(-L * 0.62, L * 0.22, L * 0.09, L * 0.55);
      // Alas
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(L * 0.1, 0);
      ctx.lineTo(-L * 0.55, -L * 0.85);
      ctx.lineTo(-L * 0.75, -L * 0.85);
      ctx.lineTo(-L * 0.55, 0);
      ctx.lineTo(-L * 0.75, L * 0.85);
      ctx.lineTo(-L * 0.55, L * 0.85);
      ctx.closePath();
      ctx.fill();
      // Fuselaje
      ctx.fillStyle = "#e9ece8";
      ctx.beginPath();
      ctx.moveTo(L, 0);
      ctx.lineTo(L * 0.2, -L * 0.2);
      ctx.lineTo(-L * 0.62, -L * 0.3);
      ctx.lineTo(-L * 0.62, L * 0.3);
      ctx.lineTo(L * 0.2, L * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      // Cabina
      ctx.fillStyle = "#2f6db3";
      ctx.beginPath();
      ctx.ellipse(L * 0.3, 0, L * 0.22, L * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-L * 0.4, 0);
      ctx.lineTo(L * 0.05, 0);
      ctx.stroke();
    } else if (model === "ufo") {
      // El platillo no tiene "frente": un haz de luz indica hacia dónde va
      if (thrusting) exhaust(-L * 0.75, 0, L * 0.12, L * 0.45);
      ctx.fillStyle = "#c9cfcb";
      ctx.beginPath();
      ctx.ellipse(0, 0, L * 0.95, L * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, L * 0.72, L * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cúpula
      var dome = ctx.createRadialGradient(-L * 0.12, -L * 0.12, 0, 0, 0, L * 0.42);
      dome.addColorStop(0, "rgba(220, 240, 255, 0.95)");
      dome.addColorStop(1, "rgba(90, 150, 210, 0.9)");
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.arc(0, 0, L * 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Luces que giran
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * Math.PI * 2 + t * 2.5;
        ctx.fillStyle = i % 2 ? "rgba(255, 240, 160, 0.95)" : "rgba(255, 255, 255, 0.6)";
        ctx.beginPath();
        ctx.arc(Math.cos(a) * L * 0.84, Math.sin(a) * L * 0.84, L * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      // Indicador de dirección (cañón)
      ctx.fillStyle = "#e9ece8";
      ctx.beginPath();
      ctx.moveTo(L, 0);
      ctx.lineTo(L * 0.8, -L * 0.1);
      ctx.lineTo(L * 0.8, L * 0.1);
      ctx.closePath();
      ctx.fill();
    } else {
      // Clásica: la nave triangular original, más grande
      if (thrusting) exhaust(-L * 0.4, 0, L * 0.14, L * 0.6);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.fillStyle = "rgba(13, 21, 18, 0.6)";
      ctx.beginPath();
      ctx.moveTo(L, 0);
      ctx.lineTo(-L * 0.75, L * 0.6);
      ctx.lineTo(-L * 0.4, 0);
      ctx.lineTo(-L * 0.75, -L * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }

  var WIN_TIME_SECONDS = 60;
  var LOSE_HOLD_SECONDS = 6;
  var BURST_THRESHOLD = 4;

  var PASS_PHRASES = [
    "✓ PyTest Assertion Passed!",
    "✓ Selenium 4 ExplicitWait handled delay",
    "✓ Page Object Model (POM) Verified",
    "✓ CI/CD Regression Check OK",
    "✓ Flaky Test Guarded",
    "✓ Smoke Test Green",
    "✓ Contract Test Held",
    "✓ API Schema Valid",
  ];

  var SNIPPETS = [
    "assert response.status_code == 200",
    "@pytest.mark.regression",
    'driver.find_element(By.ID, "btn")',
    "WebDriverWait(driver, 10).until(...)",
    "robot --outputdir results suite.robot",
    "expect(locator).to_be_visible()",
  ];

  var CICD_PHRASES = {
    es: [
      "✓ Pipeline de CI/CD mejorado",
      "✓ Deploy automático estabilizado",
      "✓ Rollback disponible",
      "✓ Cobertura recuperada",
      "✓ Health check restaurado",
    ],
    en: [
      "✓ CI/CD pipeline improved",
      "✓ Automated deploy stabilized",
      "✓ Rollback available",
      "✓ Coverage recovered",
      "✓ Health check restored",
    ],
  };

  function currentLang() {
    return window.getLang ? window.getLang() : "es";
  }

  var GAME_I18N = {
    es: {
      launcherLabel: "Jugar",
      launcherAria: "Jugar: testeá la resistencia del portfolio",
      hudSystemLabel: "🛡 Sistema en defensa:",
      hudStatusEstable: "ESTABLE",
      hudStatusDegradado: "DEGRADADO",
      hudStatusCaido: "⚠ CAÍDO — reforzá el QA para recuperarlo",
      hudCoverage: "Cobertura",
      hudHealth: "Salud del Sistema",
      hudTestCases: "Casos de prueba:",
      hudFeatures: "Features lanzados:",
      hudBlocked: "Bloqueados:",
      hudImpacted: "Impactados:",
      hudTimer: "⏱ Sostené el sistema en pie:",
      hudBurst: "Próxima Issue Épica en:",
      hudBurstShots: "disparos",
      hudControls:
        "<kbd>A</kbd><kbd>D</kbd> rotar · <kbd>W</kbd><kbd>S</kbd> empuje · <kbd>Espacio</kbd> disparar feature · <kbd>R</kbd> disparar CI/CD (cura) · click en el sitio o \u2795 para reforzar QA",
      hudAddTc: "➕ Agregar Test Cases",
      hudExit: "Salir (Esc)",
      hudShip: "Nave:",
      hudShipColor: "Color:",
      shipNames: { rocket: "🚀 Cohete", fighter: "✈️ Caza", ufo: "🛸 OVNI", classic: "△ Clásica" },
      colorNames: { green: "Verde", blue: "Azul", amber: "Ámbar", red: "Rojo", violet: "Violeta" },
      burstWarning: "⚠ Nueva Issue Épica sin tests — deuda técnica",
      recoveredMsg: "✓ Sistema recuperado — contadores reiniciados",
      winTitle: "🏆 Sistema en producción, estable",
      winBody:
        "Sostuviste la cobertura y la salud del sistema durante {seconds} segundos bajo presión constante de features. Así se ve un buen pipeline de QA.",
      winRetry: "Jugar de nuevo",
      loseTitle: "💥 Sistema caído — Game Over",
      loseBody:
        "La deuda técnica ganó esta vez: la salud del sistema quedó en 0% sin repararse a tiempo. Reforzá el QA antes de que la próxima épica te vuelva a agarrar desprevenido.",
      loseRetry: "Reintentar",
      quit: "Salir",
      mobileControlsHint: "Tocá y arrastrá para mover · botones para disparar",
    },
    en: {
      launcherLabel: "Play",
      launcherAria: "Play: test the portfolio's resilience",
      hudSystemLabel: "🛡 System under defense:",
      hudStatusEstable: "STABLE",
      hudStatusDegradado: "DEGRADED",
      hudStatusCaido: "⚠ DOWN — reinforce QA to recover it",
      hudCoverage: "Coverage",
      hudHealth: "System Health",
      hudTestCases: "Test cases:",
      hudFeatures: "Features shipped:",
      hudBlocked: "Blocked:",
      hudImpacted: "Impacted:",
      hudTimer: "⏱ Keep the system up:",
      hudBurst: "Next Epic Issue in:",
      hudBurstShots: "shots",
      hudControls:
        "<kbd>A</kbd><kbd>D</kbd> rotate · <kbd>W</kbd><kbd>S</kbd> thrust · <kbd>Space</kbd> shoot feature · <kbd>R</kbd> shoot CI/CD (heal) · click the site or \u2795 to reinforce QA",
      hudAddTc: "➕ Add Test Cases",
      hudExit: "Exit (Esc)",
      hudShip: "Ship:",
      hudShipColor: "Color:",
      shipNames: { rocket: "🚀 Rocket", fighter: "✈️ Fighter", ufo: "🛸 UFO", classic: "△ Classic" },
      colorNames: { green: "Green", blue: "Blue", amber: "Amber", red: "Red", violet: "Violet" },
      burstWarning: "⚠ New Epic Issue with no tests — tech debt",
      recoveredMsg: "✓ System recovered — counters reset",
      winTitle: "🏆 System in production, stable",
      winBody:
        "You kept coverage and system health up for {seconds} seconds under constant feature pressure. That's what a solid QA pipeline looks like.",
      winRetry: "Play again",
      loseTitle: "💥 System down — Game Over",
      loseBody:
        "Tech debt won this time: system health hit 0% without being repaired in time. Reinforce QA before the next epic catches you off guard.",
      loseRetry: "Retry",
      quit: "Exit",
      mobileControlsHint: "Tap and drag to move · buttons to shoot",
    },
  };

  function gt(key) {
    var lang = currentLang();
    return (GAME_I18N[lang] && GAME_I18N[lang][key]) || GAME_I18N.es[key];
  }

  var DAMAGE_CLASSES = ["qa-damaged-1", "qa-damaged-2", "qa-damaged-3"];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }
  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function QAGame() {
    this.active = false;
    this.canvas = null;
    this.ctx = null;
    this.overlay = null;
    this.hud = null;
    this.rafId = null;
    this.lastTs = 0;

    this.keys = {};
    this.ship = null;
    this.shipPref = loadShipPref();
    this.bullets = [];
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.shake = 0;
    this.recoil = 0;
    this.targets = [];

    this.coverage = 99;
    this.testCases = 148;
    this.health = 100;
    this.prevHealth = 100;
    this.featuresLaunched = 0;
    this.bugsBlocked = 0;
    this.bugsImpacted = 0;

    this.elapsed = 0;
    this.zeroHealthTimer = 0;
    this.ended = false;
    this.lastShotAt = 0;
    this.lastCicdAt = 0;
    this.lastBurstWarnAt = 0;
    this.shotTimestamps = [];
    this.onResize = this.recalcRects.bind(this);
    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
  }

  QAGame.prototype.init = function () {
    var self = this;
    var launcher = document.createElement("button");
    launcher.type = "button";
    launcher.className = "qa-game-launcher";
    launcher.setAttribute("aria-label", gt("launcherAria"));
    launcher.innerHTML =
      '<img class="icon" src="' + SHIP_IMG.src + '" alt="" aria-hidden="true" />' +
      '<span class="label">' + gt("launcherLabel") + "</span>";
    launcher.addEventListener("click", function () {
      self.start();
    });
    document.body.appendChild(launcher);
    this.launcher = launcher;

    document.addEventListener("portfolio:langchange", function () {
      launcher.setAttribute("aria-label", gt("launcherAria"));
      launcher.querySelector(".label").textContent = gt("launcherLabel");
    });
  };

  /* ---------------- Ciclo de vida ---------------- */

  QAGame.prototype.start = function () {
    if (this.active) return;
    this.active = true;

    // Se juega en la misma parte de la página donde estás: no movemos el scroll.
    if (this.launcher) this.launcher.style.display = "none";

    this.coverage = 99;
    this.testCases = 148;
    this.health = 100;
    this.prevHealth = 100;
    this.featuresLaunched = 0;
    this.bugsBlocked = 0;
    this.bugsImpacted = 0;
    this.bullets = [];
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.shake = 0;
    this.recoil = 0;
    this.keys = {};
    this.shotTimestamps = [];
    this.elapsed = 0;
    this.zeroHealthTimer = 0;
    this.ended = false;

    // Ya no bloqueamos el scroll: el jugador puede desplazarse por el
    // sitio mientras juega. Recalculamos posiciones en cada scroll.

    this.buildOverlay();
    this.buildHud();
    this.buildTargets();
    this.buildMobileControls();

    this.ship = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      angle: -Math.PI / 2,
      vx: 0,
      vy: 0,
    };
    this.resolveHudCollision();

    window.addEventListener("resize", this.onResize);
    window.addEventListener("scroll", this.onResize, { passive: true });
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop.bind(this));
  };

  QAGame.prototype.stop = function () {
    if (!this.active) return;
    this.active = false;

    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("scroll", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    document.documentElement.style.overflow = "";

    // Restaurar el DOM: sacar cualquier clase de daño que hayamos agregado.
    this.targets.forEach(function (t) {
      t.el.classList.remove(
        "qa-hit-shake",
        "qa-shield-restored",
        DAMAGE_CLASSES[0],
        DAMAGE_CLASSES[1],
        DAMAGE_CLASSES[2]
      );
    });

    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
    if (this.hud && this.hud.parentNode) {
      this.hud.parentNode.removeChild(this.hud);
    }
    if (this.mobileControls && this.mobileControls.parentNode) {
      this.mobileControls.parentNode.removeChild(this.mobileControls);
    }
    document.querySelectorAll(".qa-float").forEach(function (n) {
      n.remove();
    });

    this.overlay = null;
    this.hud = null;
    this.mobileControls = null;
    this.canvas = null;
    this.ctx = null;
    if (this.launcher) this.launcher.style.display = "";
  };

  /* ---------------- Construcción de DOM del juego ---------------- */

  QAGame.prototype.buildOverlay = function () {
    var overlay = document.createElement("div");
    overlay.className = "qa-game-overlay active";

    var canvas = document.createElement("canvas");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    overlay.appendChild(canvas);
    document.body.appendChild(overlay);

    var self = this;
    canvas.addEventListener("click", function (e) {
      self.handleReinforceClick(e.clientX, e.clientY);
    });

    this.overlay = overlay;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  };

  QAGame.prototype.buildHud = function () {
    var hud = document.createElement("div");
    hud.className = "qa-hud";
    hud.innerHTML =
      '<div class="qa-hud-row qa-hud-system-row">' +
      '<span class="qa-hud-system-label">' + gt("hudSystemLabel") + "</span>" +
      '<span class="qa-hud-system-name">yoelalmiron1997@gmail.com</span>' +
      '<span class="qa-hud-system-status" data-qa-system-status>' + gt("hudStatusEstable") + "</span>" +
      "</div>" +
      '<div class="qa-hud-row">' +
      '<span class="qa-hud-label">' + gt("hudCoverage") + "</span>" +
      '<div class="qa-bar-track"><div class="qa-bar-fill" data-qa-coverage-fill></div></div>' +
      '<span class="qa-hud-value" data-qa-coverage-value>99%</span>' +
      "</div>" +
      '<div class="qa-hud-row">' +
      '<span class="qa-hud-label">' + gt("hudHealth") + "</span>" +
      '<div class="qa-bar-track"><div class="qa-bar-fill" data-qa-health-fill></div></div>' +
      '<span class="qa-hud-value" data-qa-health-value>100%</span>' +
      "</div>" +
      '<div class="qa-hud-row" style="font-size:0.7rem;color:var(--text-secondary)">' +
      "<span>" + gt("hudTestCases") + ' <b data-qa-tc>148</b></span>' +
      "<span>" + gt("hudFeatures") + ' <b data-qa-features>0</b></span>' +
      "<span>" + gt("hudBlocked") + ' <b data-qa-blocked>0</b></span>' +
      "<span>" + gt("hudImpacted") + ' <b data-qa-impacted>0</b></span>' +
      "</div>" +
      '<div class="qa-hud-row" style="font-size:0.7rem;color:var(--text-secondary)">' +
      "<span>" + gt("hudTimer") + ' <b data-qa-timer>0:00</b> / 1:00</span>' +
      "</div>" +
      '<div class="qa-hud-row" style="font-size:0.7rem;color:var(--text-secondary)">' +
      "<span>" + gt("hudBurst") + ' <b data-qa-burst>4</b> ' + gt("hudBurstShots") + "</span>" +
      "</div>" +
      '<div class="qa-hud-row qa-ship-picker">' +
      '<span class="qa-hud-label">' + gt("hudShip") + "</span>" +
      '<div class="qa-ship-options" role="group" aria-label="' + gt("hudShip") + '">' +
      SHIP_MODELS.map(function (m) {
        return '<button type="button" class="qa-ship-opt" data-qa-ship="' + m + '">' + gt("shipNames")[m] + "</button>";
      }).join("") +
      "</div>" +
      "</div>" +
      '<div class="qa-hud-row qa-ship-picker">' +
      '<span class="qa-hud-label">' + gt("hudShipColor") + "</span>" +
      '<div class="qa-ship-colors" role="group" aria-label="' + gt("hudShipColor") + '">' +
      Object.keys(SHIP_COLORS).map(function (c) {
        return '<button type="button" class="qa-ship-color" data-qa-color="' + c + '" style="--swatch:' + SHIP_COLORS[c] + '" aria-label="' + gt("colorNames")[c] + '" title="' + gt("colorNames")[c] + '"></button>';
      }).join("") +
      "</div>" +
      "</div>" +
      '<div class="qa-hud-controls">' +
      "<span>" + (this.isTouchDevice() ? gt("mobileControlsHint") : gt("hudControls")) + "</span>" +
      '<div class="qa-hud-actions">' +
      '<button type="button" class="qa-hud-btn" data-qa-add-tc>' + gt("hudAddTc") + "</button>" +
      '<button type="button" class="qa-hud-btn exit" data-qa-exit>' + gt("hudExit") + "</button>" +
      "</div>" +
      "</div>";

    document.body.appendChild(hud);

    var self = this;
    hud.querySelector("[data-qa-add-tc]").addEventListener("click", function () {
      self.reinforce(window.innerWidth / 2, 80);
    });
    hud.querySelector("[data-qa-exit]").addEventListener("click", function () {
      self.stop();
    });

    // Selector de nave y color (se guarda para la próxima partida)
    function syncPicker() {
      hud.querySelectorAll("[data-qa-ship]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-qa-ship") === self.shipPref.model));
      });
      hud.querySelectorAll("[data-qa-color]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-qa-color") === self.shipPref.color));
      });
    }
    hud.querySelectorAll("[data-qa-ship]").forEach(function (b) {
      b.addEventListener("click", function () {
        self.shipPref.model = b.getAttribute("data-qa-ship");
        saveShipPref(self.shipPref);
        syncPicker();
        b.blur(); // que Espacio siga disparando y no "re-clickee" el botón
      });
    });
    hud.querySelectorAll("[data-qa-color]").forEach(function (b) {
      b.addEventListener("click", function () {
        self.shipPref.color = b.getAttribute("data-qa-color");
        saveShipPref(self.shipPref);
        syncPicker();
        b.blur();
      });
    });
    syncPicker();

    this.hud = hud;
    this.hudRect = hud.getBoundingClientRect();
    this.updateHud();
  };

  QAGame.prototype.buildTargets = function () {
    var self = this;
    this.targets = Array.prototype.slice
      .call(document.querySelectorAll(TARGET_SELECTOR))
      .filter(function (el) {
        // Ignorar elementos fuera de la vista actual (evita rects vacíos)
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map(function (el) {
        return { el: el, rect: el.getBoundingClientRect(), hits: 0, damageLevel: 0 };
      });
  };

  QAGame.prototype.isTouchDevice = function () {
    return "ontouchstart" in window || navigator.maxTouchPoints > 0;
  };

  QAGame.prototype.buildMobileControls = function () {
    var self = this;
    var wrap = document.createElement("div");
    wrap.className = "qa-mobile-controls";
    if (this.isTouchDevice()) wrap.classList.add("active");

    wrap.innerHTML =
      '<div class="qa-dpad">' +
      '<button type="button" class="qa-dpad-btn qa-dpad-rotate-left" data-hold="a" aria-label="Rotar a la izquierda">◀</button>' +
      '<button type="button" class="qa-dpad-btn qa-dpad-thrust" data-hold="w" aria-label="Empuje">▲</button>' +
      '<button type="button" class="qa-dpad-btn qa-dpad-rotate-right" data-hold="d" aria-label="Rotar a la derecha">▶</button>' +
      '<button type="button" class="qa-dpad-btn qa-dpad-brake" data-hold="s" aria-label="Empuje reverso">▼</button>' +
      "</div>" +
      '<div class="qa-mobile-actions">' +
      '<button type="button" class="qa-action-btn shoot" data-fire="feature" aria-label="Disparar feature">🔫</button>' +
      '<button type="button" class="qa-action-btn cicd" data-fire="cicd" aria-label="Disparar CI/CD">🔧</button>' +
      "</div>";

    document.body.appendChild(wrap);
    this.mobileControls = wrap;

    // D-pad: mantener presionado activa el mismo flag en this.keys que
    // usa el teclado (a/d/w/s) — cero lógica duplicada.
    var holdButtons = wrap.querySelectorAll("[data-hold]");
    for (var i = 0; i < holdButtons.length; i++) {
      (function (btn) {
        var key = btn.getAttribute("data-hold");
        var press = function (e) {
          e.preventDefault();
          self.keys[key] = true;
          btn.classList.add("is-pressed");
        };
        var release = function (e) {
          if (e) e.preventDefault();
          self.keys[key] = false;
          btn.classList.remove("is-pressed");
        };
        btn.addEventListener("pointerdown", press);
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
        btn.addEventListener("pointerleave", release);
      })(holdButtons[i]);
    }

    // Botones de disparo: mantener presionado dispara en ráfaga, igual
    // que mantener Espacio/R en el teclado (shoot()/shootCicd() ya
    // limitan la cadencia internamente).
    var fireButtons = wrap.querySelectorAll("[data-fire]");
    for (var j = 0; j < fireButtons.length; j++) {
      (function (btn) {
        var kind = btn.getAttribute("data-fire");
        var intervalId = null;
        var fire = function () {
          if (kind === "cicd") self.shootCicd();
          else self.shoot();
        };
        var press = function (e) {
          e.preventDefault();
          btn.classList.add("is-pressed");
          fire();
          intervalId = setInterval(fire, 60);
        };
        var release = function (e) {
          if (e) e.preventDefault();
          btn.classList.remove("is-pressed");
          if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
          }
        };
        btn.addEventListener("pointerdown", press);
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
        btn.addEventListener("pointerleave", release);
      })(fireButtons[j]);
    }
  };

  QAGame.prototype.recalcRects = function () {
    if (!this.active) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.targets.forEach(function (t) {
      t.rect = t.el.getBoundingClientRect();
    });
    if (this.hud) this.hudRect = this.hud.getBoundingClientRect();
  };

  /* ---------------- Input ---------------- */

  QAGame.prototype.handleKeyDown = function (e) {
    var k = e.key.toLowerCase();
    if (k === "escape") {
      this.stop();
      return;
    }
    this.keys[k] = true;
    // Las flechas controlan la nave: que no desplacen la página.
    if (k === "arrowup" || k === "arrowdown" || k === "arrowleft" || k === "arrowright") {
      e.preventDefault();
    }
    if (k === " " || k === "spacebar") {
      e.preventDefault();
      this.shoot();
    }
    if (k === "r") {
      e.preventDefault();
      this.shootCicd();
    }
  };

  QAGame.prototype.handleKeyUp = function (e) {
    this.keys[e.key.toLowerCase()] = false;
  };

  QAGame.prototype.handleReinforceClick = function (x, y) {
    // Si el click cae sobre un target real, reforzamos justo ahí.
    var hitSomething = this.targets.some(function (t) {
      var r = t.rect;
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    if (hitSomething) {
      this.reinforce(x, y);
    }
  };

  QAGame.prototype.reinforce = function (x, y) {
    this.testCases += 6;
    this.coverage = clamp(this.coverage + 9, 0, 99);
    this.health = clamp(this.health + 12, 0, 100);
    this.floatText(x, y, pick(SNIPPETS), "snippet");

    // Flash de "escudo restaurado" en los targets dañados más cercanos,
    // y bajarles un nivel de daño visual (reparación real, no solo un flash)
    var self = this;
    this.targets.forEach(function (t) {
      if (t.damageLevel > 0) {
        t.el.classList.remove(DAMAGE_CLASSES[t.damageLevel - 1]);
        t.damageLevel = Math.max(0, t.damageLevel - 1);
        t.hits = Math.max(0, t.hits - 2);
        if (t.damageLevel > 0) t.el.classList.add(DAMAGE_CLASSES[t.damageLevel - 1]);
        t.el.classList.add("qa-shield-restored");
        setTimeout(function () {
          t.el.classList.remove("qa-shield-restored");
        }, 500);
        // Reparar también baja el contador de "Impactados": ya no queda
        // pendiente ese incidente.
        self.bugsImpacted = Math.max(0, self.bugsImpacted - 1);
      }
    });
    this.updateHud();
  };

  /* ---------------- Loop principal ---------------- */

  QAGame.prototype.loop = function (ts) {
    if (!this.active) return;
    var dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;

    try {
      this.update(dt);
      this.render();
    } catch (err) {
      // Cualquier error inesperado cierra el juego de forma segura en vez
      // de dejar el canvas trabado y el scroll bloqueado para siempre.
      console.error("QA Defense: error en el loop, cerrando de forma segura.", err);
      this.stop();
      return;
    }

    this.rafId = requestAnimationFrame(this.loop.bind(this));
  };

  QAGame.prototype.resolveHudCollision = function () {
    var hr = this.hudRect;
    if (!hr) return;
    var ship = this.ship;
    var margin = SHIP_NOSE * 0.8; // "radio" aproximado de la nave
    var left = hr.left - margin;
    var right = hr.right + margin;
    var top = hr.top - margin;
    var bottom = hr.bottom + margin;

    if (ship.x < left || ship.x > right || ship.y < top || ship.y > bottom) return;

    var distLeft = ship.x - left;
    var distRight = right - ship.x;
    var distTop = ship.y - top;
    var distBottom = bottom - ship.y;
    var minDist = Math.min(distLeft, distRight, distTop, distBottom);

    if (minDist === distLeft) {
      ship.x = left;
      ship.vx = -Math.abs(ship.vx) * 0.4 - 20;
    } else if (minDist === distRight) {
      ship.x = right;
      ship.vx = Math.abs(ship.vx) * 0.4 + 20;
    } else if (minDist === distTop) {
      ship.y = top;
      ship.vy = -Math.abs(ship.vy) * 0.4 - 20;
    } else {
      ship.y = bottom;
      ship.vy = Math.abs(ship.vy) * 0.4 + 20;
    }
  };

  QAGame.prototype.update = function (dt) {
    if (this.ended) return;

    var ship = this.ship;
    var ROT_SPEED = 3.4;
    var THRUST = 260;
    var FRICTION = 0.991;

    if (this.keys["a"] || this.keys["arrowleft"]) ship.angle -= ROT_SPEED * dt;
    if (this.keys["d"] || this.keys["arrowright"]) ship.angle += ROT_SPEED * dt;
    if (this.keys["w"] || this.keys["arrowup"]) {
      ship.vx += Math.cos(ship.angle) * THRUST * dt;
      ship.vy += Math.sin(ship.angle) * THRUST * dt;
    }
    if (this.keys["s"] || this.keys["arrowdown"]) {
      ship.vx -= Math.cos(ship.angle) * THRUST * 0.6 * dt;
      ship.vy -= Math.sin(ship.angle) * THRUST * 0.6 * dt;
    }

    ship.vx *= Math.pow(FRICTION, dt * 60);
    ship.vy *= Math.pow(FRICTION, dt * 60);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    var w = window.innerWidth;
    var h = window.innerHeight;
    if (ship.x < 0) ship.x = w;
    if (ship.x > w) ship.x = 0;
    if (ship.y < 0) ship.y = h;
    if (ship.y > h) ship.y = 0;

    this.resolveHudCollision();

    // Cobertura: decae con el tiempo (deuda técnica) y con cada disparo.
    this.coverage = clamp(this.coverage - dt * 0.9, 0, 99);
    this.testCases = Math.max(0, this.testCases - dt * 0.4);

    var nowTs = performance.now();
    this.shotTimestamps = this.shotTimestamps.filter(function (t) {
      return nowTs - t < 2000;
    });

    // Bullets
    var self = this;
    this.bullets = this.bullets.filter(function (b) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.shift();
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      return b.life > 0 && b.x > -20 && b.x < w + 20 && b.y > -20 && b.y < h + 20;
    });

    this.bullets.forEach(function (b) {
      if (b.hit) return;
      for (var i = 0; i < self.targets.length; i++) {
        var t = self.targets[i];
        var r = t.rect;
        if (b.x >= r.left && b.x <= r.right && b.y >= r.top && b.y <= r.bottom) {
          b.hit = true;
          if (b.kind === "cicd") {
            self.handleCicdHit(t, b.x, b.y);
          } else {
            self.handleHit(t, b.x, b.y);
          }
          break;
        }
      }
    });
    this.bullets = this.bullets.filter(function (b) {
      return !b.hit;
    });

    // Particles
    this.particles = this.particles.filter(function (p) {
      var drag = Math.pow(p.drag || 0.9, dt * 60 * 0.15);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
    this.rings = this.rings.filter(function (r) {
      r.life -= dt;
      return r.life > 0;
    });
    this.flashes = this.flashes.filter(function (f) {
      f.life -= dt;
      return f.life > 0;
    });
    this.shake = Math.max(0, this.shake - dt * 40);
    this.recoil = Math.max(0, this.recoil - dt * 60);

    // Si el sistema se recuperó por completo (salud 100%, viniendo de
    // haber estado dañado), arrancamos de cero los contadores de
    // impacto: reflejan el incidente actual, no un acumulado sin fin.
    if (this.health >= 100 && this.prevHealth < 100) {
      this.resetBattleCounters();
    }
    this.prevHealth = this.health;

    // Condición de derrota: el sistema queda caído (salud 0%) de forma
    // sostenida, sin que se lo repare a tiempo.
    if (this.health <= 0) {
      this.zeroHealthTimer += dt;
      if (this.zeroHealthTimer >= LOSE_HOLD_SECONDS) {
        this.endGame(false);
        this.updateHud();
        return;
      }
    } else {
      this.zeroHealthTimer = 0;
    }

    // Condición de victoria: sostener el sistema en pie el tiempo objetivo.
    this.elapsed += dt;
    if (this.elapsed >= WIN_TIME_SECONDS) {
      this.endGame(true);
      this.updateHud();
      return;
    }

    this.updateHud();
  };

  QAGame.prototype.resetBattleCounters = function () {
    this.featuresLaunched = 0;
    this.bugsBlocked = 0;
    this.bugsImpacted = 0;
    this.shotTimestamps = [];

    // El sistema está 100% recuperado: ningún elemento debería seguir
    // mostrando daño visual pendiente, aunque le hayan faltado refuerzos
    // puntuales para terminar de limpiarse solo.
    this.targets.forEach(function (t) {
      if (t.damageLevel > 0) {
        t.el.classList.remove(DAMAGE_CLASSES[0], DAMAGE_CLASSES[1], DAMAGE_CLASSES[2]);
        t.damageLevel = 0;
        t.hits = 0;
      }
    });

    this.floatText(
      window.innerWidth / 2,
      150,
      gt("recoveredMsg"),
      "cicd"
    );
  };

  QAGame.prototype.endGame = function (won) {
    if (this.ended) return;
    this.ended = true;

    var self = this;
    var modal = document.createElement("div");
    modal.className = "qa-end-modal";
    modal.innerHTML = won
      ? '<div class="qa-end-card win">' +
        "<h2>" + gt("winTitle") + "</h2>" +
        "<p>" + gt("winBody").replace("{seconds}", WIN_TIME_SECONDS) + "</p>" +
        '<div class="qa-end-actions">' +
        '<button type="button" class="qa-hud-btn" data-qa-retry>' + gt("winRetry") + "</button>" +
        '<button type="button" class="qa-hud-btn exit" data-qa-quit>' + gt("quit") + "</button>" +
        "</div>" +
        "</div>"
      : '<div class="qa-end-card lose">' +
        "<h2>" + gt("loseTitle") + "</h2>" +
        "<p>" + gt("loseBody") + "</p>" +
        '<div class="qa-end-actions">' +
        '<button type="button" class="qa-hud-btn" data-qa-retry>' + gt("loseRetry") + "</button>" +
        '<button type="button" class="qa-hud-btn exit" data-qa-quit>' + gt("quit") + "</button>" +
        "</div>" +
        "</div>";

    this.overlay.appendChild(modal);

    modal.querySelector("[data-qa-retry]").addEventListener("click", function () {
      self.stop();
      self.start();
    });
    modal.querySelector("[data-qa-quit]").addEventListener("click", function () {
      self.stop();
    });
  };

  QAGame.prototype.shoot = function () {
    var now = performance.now();
    if (now - this.lastShotAt < 170) return;
    this.lastShotAt = now;

    var ship = this.ship;
    var speed = 480;
    this.bullets.push({
      x: ship.x + Math.cos(ship.angle) * SHIP_NOSE,
      y: ship.y + Math.sin(ship.angle) * SHIP_NOSE,
      vx: Math.cos(ship.angle) * speed + ship.vx,
      vy: Math.sin(ship.angle) * speed + ship.vy,
      life: 1.4,
      kind: "feature",
      trail: [],
    });
    this.muzzleFlash("255, 224, 130", 1);
    this.featuresLaunched++;

    // Ráfaga: mandar muchas features en poco tiempo (una "épica" sin
    // tests que la acompañen) degrada la cobertura mucho más rápido que
    // un feature aislado y espaciado en el tiempo.
    this.shotTimestamps.push(now);
    this.shotTimestamps = this.shotTimestamps.filter(function (t) {
      return now - t < 2000;
    });

    var burstCount = this.shotTimestamps.length;
    var decay = 1.1;
    if (burstCount > BURST_THRESHOLD) {
      decay += (burstCount - BURST_THRESHOLD) * 1.8;
      if (now - this.lastBurstWarnAt > 900) {
        this.lastBurstWarnAt = now;
        this.floatText(ship.x, ship.y - 30, gt("burstWarning"), "warn");
      }
    }
    this.coverage = clamp(this.coverage - decay, 0, 99);
  };

  QAGame.prototype.shootCicd = function () {
    var now = performance.now();
    if (now - this.lastCicdAt < 650) return;
    this.lastCicdAt = now;

    var ship = this.ship;
    var speed = 380;
    this.bullets.push({
      x: ship.x + Math.cos(ship.angle) * SHIP_NOSE,
      y: ship.y + Math.sin(ship.angle) * SHIP_NOSE,
      vx: Math.cos(ship.angle) * speed + ship.vx,
      vy: Math.sin(ship.angle) * speed + ship.vy,
      life: 1.4,
      kind: "cicd",
      trail: [],
    });
    this.muzzleFlash("127, 190, 255", 1.4);
  };

  // Fogonazo en la punta de la nave + retroceso + leve temblor.
  QAGame.prototype.muzzleFlash = function (rgb, power) {
    var ship = this.ship;
    var nx = ship.x + Math.cos(ship.angle) * SHIP_NOSE;
    var ny = ship.y + Math.sin(ship.angle) * SHIP_NOSE;
    this.flashes.push({ x: nx, y: ny, r: 26 * power, life: 0.12, maxLife: 0.12, rgb: rgb });
    this.rings.push({ x: nx, y: ny, r0: 4, r1: 34 * power, life: 0.22, maxLife: 0.22, rgb: rgb, width: 3 });
    for (var i = 0; i < 9; i++) {
      var a = ship.angle + rand(-0.55, 0.55);
      var s = rand(180, 420) * power;
      this.particles.push({
        x: nx, y: ny,
        vx: Math.cos(a) * s + ship.vx, vy: Math.sin(a) * s + ship.vy,
        life: rand(0.12, 0.28), maxLife: 0.28,
        color: "rgba(" + rgb + ", 1)", size: rand(1.5, 3.2), streak: true, drag: 0.85,
      });
    }
    // Retroceso físico y visual
    ship.vx -= Math.cos(ship.angle) * 26 * power;
    ship.vy -= Math.sin(ship.angle) * 26 * power;
    this.recoil = 7 * power;
    this.shake = Math.max(this.shake, 3 * power);
  };

  QAGame.prototype.handleHit = function (target, x, y) {
    var absorbed = this.coverage >= 55;

    if (absorbed) {
      this.bugsBlocked++;
      this.floatText(x, y, pick(PASS_PHRASES), "pass");
      this.spawnBurst(x, y, "rgba(95, 201, 141, 0.9)");
    } else {
      this.bugsImpacted++;
      this.health = clamp(this.health - 4, 0, 100);
      this.applyDamage(target);
      this.spawnBurst(x, y, "rgba(217, 119, 87, 0.9)");
      if (this.bugsImpacted % 3 === 0) {
        var overlayEl = this.overlay;
        overlayEl.classList.add("qa-screen-shake");
        setTimeout(function () {
          overlayEl.classList.remove("qa-screen-shake");
        }, 420);
      }
    }
  };

  QAGame.prototype.handleCicdHit = function (target, x, y) {
    this.coverage = clamp(this.coverage + 5, 0, 99);
    this.health = clamp(this.health + 8, 0, 100);
    this.testCases += 2;
    this.floatText(x, y, pick(CICD_PHRASES[currentLang()]), "cicd");
    this.spawnBurst(x, y, "rgba(127, 166, 201, 0.9)");

    if (target.damageLevel > 0) {
      target.el.classList.remove(DAMAGE_CLASSES[target.damageLevel - 1]);
      target.damageLevel = Math.max(0, target.damageLevel - 1);
      target.hits = Math.max(0, target.hits - 2);
      if (target.damageLevel > 0) target.el.classList.add(DAMAGE_CLASSES[target.damageLevel - 1]);
      this.bugsImpacted = Math.max(0, this.bugsImpacted - 1);
    }
    target.el.classList.add("qa-shield-restored");
    setTimeout(function () {
      target.el.classList.remove("qa-shield-restored");
    }, 500);
  };

  QAGame.prototype.applyDamage = function (target) {
    target.hits++;
    var level = target.damageLevel;
    var newLevel = level;
    if (target.hits >= 7) newLevel = 3;
    else if (target.hits >= 4) newLevel = 2;
    else if (target.hits >= 2) newLevel = 1;

    if (newLevel !== level) {
      if (level > 0) target.el.classList.remove(DAMAGE_CLASSES[level - 1]);
      if (newLevel > 0) target.el.classList.add(DAMAGE_CLASSES[newLevel - 1]);
      target.damageLevel = newLevel;
    }

    target.el.classList.remove("qa-hit-shake");
    // forzar reflow para poder re-disparar la animación en hits consecutivos
    void target.el.offsetWidth;
    target.el.classList.add("qa-hit-shake");
  };

  // Explosión exagerada: destello, dos ondas expansivas, chispas
  // alargadas, brasas que caen lento y temblor de pantalla.
  QAGame.prototype.spawnBurst = function (x, y, color) {
    var rgb = (color.match(/\d+\s*,\s*\d+\s*,\s*\d+/) || ["242, 239, 230"])[0];
    this.flashes.push({ x: x, y: y, r: 70, life: 0.18, maxLife: 0.18, rgb: rgb });
    this.rings.push({ x: x, y: y, r0: 6, r1: 95, life: 0.45, maxLife: 0.45, rgb: rgb, width: 5 });
    this.rings.push({ x: x, y: y, r0: 2, r1: 55, life: 0.3, maxLife: 0.3, rgb: "255, 255, 255", width: 2 });
    var i, a, s;
    for (i = 0; i < 26; i++) {
      a = rand(0, Math.PI * 2);
      s = rand(220, 620);
      this.particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.25, 0.55), maxLife: 0.55,
        color: color, size: rand(1.6, 3.4), streak: true, drag: 0.82,
      });
    }
    for (i = 0; i < 14; i++) {
      a = rand(0, Math.PI * 2);
      s = rand(30, 140);
      this.particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.5, 1.1), maxLife: 1.1,
        color: color, size: rand(2.5, 5.5), streak: false, drag: 0.9,
      });
    }
    this.shake = Math.max(this.shake, 9);
  };

  QAGame.prototype.floatText = function (x, y, text, cls) {
    var el = document.createElement("div");
    el.className = "qa-float " + cls;
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 1150);
  };

  /* ---------------- Render ---------------- */

  QAGame.prototype.render = function () {
    var ctx = this.ctx;
    var w = this.canvas.width;
    var h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Temblor de pantalla
    ctx.save();
    var reduceMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.shake > 0 && !reduceMotion) {
      ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
    }
    ctx.globalCompositeOperation = "lighter";

    // Destellos (fogonazos y explosiones)
    this.flashes.forEach(function (f) {
      var k = clamp(f.life / f.maxLife, 0, 1);
      var gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * (1.3 - k * 0.3));
      gr.addColorStop(0, "rgba(255, 255, 255," + 0.95 * k + ")");
      gr.addColorStop(0.35, "rgba(" + f.rgb + "," + 0.7 * k + ")");
      gr.addColorStop(1, "rgba(" + f.rgb + ", 0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Ondas expansivas
    this.rings.forEach(function (r) {
      var k = clamp(r.life / r.maxLife, 0, 1);
      var t = 1 - k;
      var rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - t, 3));
      ctx.strokeStyle = "rgba(" + r.rgb + "," + 0.85 * k + ")";
      ctx.lineWidth = Math.max(0.5, r.width * k);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Disparos: rayos con estela y resplandor
    this.bullets.forEach(function (b) {
      var cicd = b.kind === "cicd";
      var core = cicd ? "rgba(200, 230, 255, 1)" : "rgba(255, 250, 225, 1)";
      var glow = cicd ? "127, 190, 255" : "255, 196, 90";
      var tr = b.trail;
      for (var i = 1; i < tr.length; i++) {
        var k = i / tr.length;
        ctx.strokeStyle = "rgba(" + glow + "," + 0.55 * k + ")";
        ctx.lineWidth = (cicd ? 9 : 7) * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
        ctx.lineTo(i === tr.length - 1 ? b.x : tr[i].x, i === tr.length - 1 ? b.y : tr[i].y);
        ctx.stroke();
      }
      var halo = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, cicd ? 18 : 14);
      halo.addColorStop(0, "rgba(" + glow + ", 0.9)");
      halo.addColorStop(1, "rgba(" + glow + ", 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(b.x, b.y, cicd ? 18 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(b.x, b.y, cicd ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Partículas: chispas alargadas + brasas
    this.particles.forEach(function (p) {
      var alpha = clamp(p.life / p.maxLife, 0, 1);
      var size = p.size || 2;
      ctx.globalAlpha = alpha;
      if (p.streak) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // Ship
    var ship = this.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.translate(-this.recoil, 0); // retroceso visual al disparar
    var shipColor = SHIP_COLORS[this.shipPref.color];
    // Con la cobertura baja la nave pasa a rojo (alerta), sea cual sea el color elegido
    var glow = this.coverage >= 55 ? shipColor : "#d97757";
    var thrusting = this.keys["w"] || this.keys["arrowup"];
    var braking = this.keys["s"] || this.keys["arrowdown"];
    if (this.shipPref.model !== "rocket") {
      drawVectorShip(ctx, this.shipPref.model, glow, thrusting);
    } else if (SHIP_BODY.complete && SHIP_BODY.naturalWidth) {
      var k = SHIP_HEIGHT / BODY_H; // escala px de sprite -> px de pantalla
      var sh = SHIP_HEIGHT;
      var sw = BODY_W * k;
      // Los sprites apuntan hacia arriba; los giramos para que apunten en +X.
      ctx.rotate(Math.PI / 2);

      // Llama: chica y titilante en reposo, larga y viva al acelerar.
      if (SHIP_FLAME.complete && SHIP_FLAME.naturalWidth) {
        var t = performance.now() / 1000;
        var flick = 0.5 + 0.5 * Math.sin(t * 38) * Math.sin(t * 23 + 1.3);
        var len = thrusting ? 1.35 + flick * 0.45 : braking ? 0.7 + flick * 0.2 : 0.38 + flick * 0.14;
        var wid = thrusting ? 1.12 + flick * 0.1 : 0.9;
        var fw = FLAME_W * k * wid;
        var fh = FLAME_H * k * len;
        var fy = -sh / 2 + NOZZLE_Y * k - 1;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (thrusting) {
          var halo = ctx.createRadialGradient(0, fy + fh * 0.45, 0, 0, fy + fh * 0.45, fh * 0.75);
          halo.addColorStop(0, "rgba(255, 190, 80, 0.45)");
          halo.addColorStop(1, "rgba(255, 120, 40, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, fy + fh * 0.45, fh * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(SHIP_FLAME, -fw / 2, fy, fw, fh);
        ctx.restore();
      }

      ctx.shadowColor = glow;
      ctx.shadowBlur = 14;
      ctx.drawImage(SHIP_BODY, -sw / 2, -sh / 2, sw, sh);
      ctx.shadowBlur = 0;
    } else {
      // Fallback vectorial mientras carga la imagen
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(SHIP_NOSE, 0);
      ctx.lineTo(-SHIP_NOSE * 0.7, SHIP_NOSE * 0.55);
      ctx.lineTo(-SHIP_NOSE * 0.4, 0);
      ctx.lineTo(-SHIP_NOSE * 0.7, -SHIP_NOSE * 0.55);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore(); // temblor de pantalla
  };

  /* ---------------- HUD ---------------- */

  QAGame.prototype.updateHud = function () {
    if (!this.hud) return;
    var covFill = this.hud.querySelector("[data-qa-coverage-fill]");
    var covVal = this.hud.querySelector("[data-qa-coverage-value]");
    var healthFill = this.hud.querySelector("[data-qa-health-fill]");
    var healthVal = this.hud.querySelector("[data-qa-health-value]");

    var cov = Math.round(this.coverage);
    covFill.style.width = cov + "%";
    covFill.style.background =
      cov >= 66 ? "var(--accent-pass)" : cov >= 33 ? "var(--accent-warn)" : "var(--qa-danger)";
    covVal.textContent = cov + "%";

    var hp = Math.round(this.health);
    healthFill.style.width = hp + "%";
    healthFill.style.background =
      hp >= 66 ? "var(--accent-pass)" : hp >= 33 ? "var(--accent-warn)" : "var(--qa-danger)";
    healthVal.textContent = hp + "%";

    this.hud.querySelector("[data-qa-tc]").textContent = Math.round(this.testCases);
    this.hud.querySelector("[data-qa-features]").textContent = this.featuresLaunched;
    this.hud.querySelector("[data-qa-blocked]").textContent = this.bugsBlocked;
    this.hud.querySelector("[data-qa-impacted]").textContent = this.bugsImpacted;

    var elapsedInt = Math.min(WIN_TIME_SECONDS, Math.floor(this.elapsed || 0));
    var mm = Math.floor(elapsedInt / 60);
    var ss = elapsedInt % 60;
    this.hud.querySelector("[data-qa-timer]").textContent =
      mm + ":" + (ss < 10 ? "0" : "") + ss;

    var restantes = Math.max(0, BURST_THRESHOLD - this.shotTimestamps.length + 1);
    var burstEl = this.hud.querySelector("[data-qa-burst]");
    burstEl.textContent = restantes;
    burstEl.style.color = restantes <= 1 ? "var(--qa-danger)" : "var(--text-primary)";

    var statusEl = this.hud.querySelector("[data-qa-system-status]");
    statusEl.classList.remove("estable", "degradado", "caido");
    if (hp <= 0) {
      statusEl.textContent = gt("hudStatusCaido");
      statusEl.classList.add("caido");
    } else if (hp < 50 || cov < 50) {
      statusEl.textContent = gt("hudStatusDegradado");
      statusEl.classList.add("degradado");
    } else {
      statusEl.textContent = gt("hudStatusEstable");
      statusEl.classList.add("estable");
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    new QAGame().init();
  });
})();
