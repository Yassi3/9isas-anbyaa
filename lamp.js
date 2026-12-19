"use strict";

// Arc Lamp dyal saf7at dkhol l'admin — nafs comportement dyal l'original
// (arc-lamp-login): lmisbah kaybdé tafi, lcarte mkhabya, wrak 3la ssilsila
// bach ysh3el ddaw w tban lcarte. Ghir presentation: logique dyal login
// (admin.js / Supabase Auth) ma katbaddelech.
(function () {
  var scene = document.getElementById("lamp-scene");
  var chain = document.getElementById("lamp-chain");
  var card = document.getElementById("login-section");
  var error = document.getElementById("login-error");
  if (!scene || !chain || !card) return;

  var on = false;
  var audio = null;

  function click() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = audio || new Ctx();
      if (audio.state === "suspended") audio.resume();
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.frequency.value = on ? 1500 : 1000;
      gain.gain.setValueAtTime(0.15, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.08);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.09);
    } catch (e) { /* ssawt ghir zwa9, ila ma khdamch ma kayn mochkil */ }
  }

  function setLit(next, focusChainIfNeeded) {
    on = !!next;
    scene.classList.toggle("is-lit", on);
    chain.setAttribute("aria-pressed", on ? "true" : "false");
    // Lcarte ma katkonch focusable wla clickable w lmisbah tafi.
    if ("inert" in card) card.inert = !on;
    if (!on && focusChainIfNeeded && card.contains(document.activeElement)) {
      chain.focus();
    }
  }

  // Lbidaya: tafi, lcarte mkhabya (b7al l'original).
  setLit(false, false);

  chain.addEventListener("click", function () {
    setLit(!on, true);
    chain.classList.remove("is-tug");
    void chain.offsetWidth; // restart animation
    chain.classList.add("is-tug");
    window.setTimeout(function () { chain.classList.remove("is-tug"); }, 380);
    click();
  });

  // Lon ddaw kaytbe3 l7araka b7al l'original: amber 35 -> violet -90,
  // w glow dyal lcarte kaytbe3 lpointer (--mx/--my).
  function move(x, y) {
    var p = Math.min(1, Math.max(0, x / window.innerWidth));
    scene.style.setProperty("--lamp-hue", String(Math.round(35 - p * 125)));
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (x - r.left) + "px");
    card.style.setProperty("--my", (y - r.top) + "px");
  }
  window.addEventListener("pointermove", function (e) { move(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    var t = e.touches[0];
    if (t) move(t.clientX, t.clientY);
  }, { passive: true });

  // Ila ban erreur dyal login, lcarte kathtaz chwiya (b7al reference).
  if (error && window.MutationObserver) {
    new MutationObserver(function () {
      if (!error.hidden && error.textContent) {
        card.classList.remove("is-shake");
        void card.offsetWidth;
        card.classList.add("is-shake");
      }
    }).observe(error, { attributes: true, attributeFilter: ["hidden"], childList: true, characterData: true, subtree: true });
  }

  // Mli admin kaydkhol (dashboard) wla kaykhroj, rja3 lmisbah tafi
  // bach dkhol jdid ybda b7al l'original.
  if (window.MutationObserver) {
    new MutationObserver(function () { setLit(false, false); })
      .observe(card, { attributes: true, attributeFilter: ["hidden"] });
  }
})();
