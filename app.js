"use strict";
document.documentElement.classList.add("js");

// ---------- Logha / langue / اللغة ----------
var LANG_KEY = "qisas_lang";
var currentLang = "darija";
try {
  var savedLang = localStorage.getItem(LANG_KEY);
  if (savedLang && window.I18N && window.I18N[savedLang]) currentLang = savedLang;
} catch (e) { /* ignore */ }

function t(key) {
  var dict = (window.I18N && window.I18N[currentLang]) || {};
  if (dict[key] !== undefined) return dict[key];
  var fallback = (window.I18N && window.I18N.darija) || {};
  return fallback[key] !== undefined ? fallback[key] : key;
}

function applyLanguage(lang) {
  if (!window.I18N || !window.I18N[lang]) lang = "darija";
  currentLang = lang;
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }

  var dict = window.I18N[lang];
  document.documentElement.lang = dict._lang || "ary";
  document.documentElement.dir = dict._dir || "ltr";
  document.title = t("docTitle");
  var meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", t("metaDesc"));

  document.querySelectorAll("[data-i18n]").forEach(function (node) {
    node.textContent = t(node.getAttribute("data-i18n"));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(function (node) {
    node.setAttribute("placeholder", t(node.getAttribute("data-i18n-placeholder")));
  });
  document.querySelectorAll("[data-i18n-aria]").forEach(function (node) {
    node.setAttribute("aria-label", t(node.getAttribute("data-i18n-aria")));
  });
  document.querySelectorAll("[data-i18n-alt]").forEach(function (node) {
    node.setAttribute("alt", t(node.getAttribute("data-i18n-alt")));
  });
  document.querySelectorAll(".lang-btn, .footer-lang").forEach(function (btn) {
    var active = btn.getAttribute("data-lang") === lang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  renderFilters();
  renderStories();
  renderFeatured();
  renderLockedPreview();
  renderFreeVideo();
  setupContactLinks();
}

// ---------- L9isas ----------
function normalizeSearch(text) {
  return String(text || "").toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[ً-ٰٟ]/g, "");
}


// ---------- Rosom anime l kol 9issa (wejh nnabi nour bla malamih) ----------
var STORY_THEMES = [
  ["tawba"], ["sabr", "iman"], ["iman", "tawakkul"], ["sabr"], ["tawakkul", "iman"],
  ["sabr"], ["chokr"], ["tawba"], ["rahma"], ["rahma", "iman"]
];
var FILTERS = ["all", "sabr", "iman", "tawakkul", "tawba", "rahma", "chokr"];
var activeFilter = "all";

function storyArt(index, alt) {
  var n = ("0" + (index + 1)).slice(-2);
  var safeAlt = String(alt || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return '<picture><source type="image/webp" srcset="images/story-' + n + '.webp">' +
    '<img class="story-img" src="images/story-' + n + '.jpg" alt="' + safeAlt +
    '" width="800" height="450" loading="lazy" decoding="async"></picture>';
}

function readingMinutes(story) {
  var words = (story.summary + " " + story.lesson + " " + story.reflection).split(/\s+/).length;
  return Math.max(1, Math.round(words / 110));
}

function storyCard(entry, index) {
  var story = entry[currentLang] || entry.darija;
  var card = el("article", "story-card");
  var art = el("div", "story-art");
  art.innerHTML = storyArt(index, story.name);
  art.appendChild(el("span", "story-number", t("storyNumber") + " " + (index + 1)));
  card.appendChild(art);
  var body = el("div", "story-body");
  body.appendChild(el("h3", null, story.name));
  if (story.verse) body.appendChild(el("p", "story-verse", story.verse));
  body.appendChild(el("p", "story-summary", story.summary));
  body.appendChild(el("p", "story-ref", story.reference));
  var foot = el("div", "story-card-foot");
  foot.appendChild(el("span", "reading-time",
    t("readingTime").replace("{n}", String(readingMinutes(story)))));
  var btn = el("button", "btn btn-teal btn-small", t("readMore"));
  btn.type = "button";
  btn.addEventListener("click", function () { openReader(index); });
  foot.appendChild(btn);
  body.appendChild(foot);
  card.appendChild(body);
  return card;
}

function renderFilters() {
  var row = document.getElementById("stories-filters");
  if (!row) return;
  clearNode(row);
  FILTERS.forEach(function (key) {
    var chip = el("button", "filter-chip" + (key === activeFilter ? " is-active" : ""),
      t("filter" + key.charAt(0).toUpperCase() + key.slice(1)));
    chip.type = "button";
    chip.setAttribute("aria-pressed", key === activeFilter ? "true" : "false");
    chip.addEventListener("click", function () {
      activeFilter = key;
      renderFilters();
      renderStories();
    });
    row.appendChild(chip);
  });
}

function renderStories() {
  var grid = document.getElementById("stories-grid");
  if (!grid) return;
  clearNode(grid);
  var searchInput = document.getElementById("stories-search");
  var query = normalizeSearch(searchInput ? searchInput.value.trim() : "");
  var shown = 0;
  (window.STORIES_I18N || []).forEach(function (entry, index) {
    if (activeFilter !== "all" &&
        (STORY_THEMES[index] || []).indexOf(activeFilter) === -1) return;
    var story = entry[currentLang] || entry.darija;
    if (query) {
      var haystack = normalizeSearch(
        story.name + " " + story.summary + " " + story.lesson + " " + story.reference
      );
      if (haystack.indexOf(query) === -1) return;
    }
    shown += 1;
    grid.appendChild(storyCard(entry, index));
  });
  var empty = document.getElementById("stories-empty");
  if (empty) empty.hidden = shown !== 0;
}

function renderFeatured() {
  var grid = document.getElementById("featured-grid");
  if (!grid) return;
  clearNode(grid);
  [0, 2, 9].forEach(function (index) {
    var entry = (window.STORIES_I18N || [])[index];
    if (entry) grid.appendChild(storyCard(entry, index));
  });
}

function renderLockedPreview() {
  var grid = document.getElementById("locked-preview-grid");
  if (!grid) return;
  clearNode(grid);
  (window.STORIES_I18N || []).forEach(function (entry, index) {
    var story = entry[currentLang] || entry.darija;
    var card = el("article", "locked-card");
    var art = el("div", "story-art locked-art");
    art.innerHTML = storyArt(index, story.name);
    art.appendChild(el("span", "story-number", t("storyNumber") + " " + (index + 1)));
    var play = el("span", "locked-play", "▶");
    play.setAttribute("aria-hidden", "true");
    art.appendChild(play);
    card.appendChild(art);
    var body = el("div", "locked-card-body");
    body.appendChild(el("h4", null, story.name));
    var chip = el("span", "locked-chip", "🔒 " + t("lockedChip"));
    body.appendChild(chip);
    card.appendChild(body);
    grid.appendChild(card);
  });
}

// ---------- Reader ----------
var readerIndex = 0;
var readerFontScale = 1;

function fillReader() {
  var entry = (window.STORIES_I18N || [])[readerIndex];
  if (!entry) return;
  var story = entry[currentLang] || entry.darija;
  document.getElementById("reader-art").innerHTML = storyArt(readerIndex, story.name);
  document.getElementById("reader-number").textContent =
    t("storyNumber") + " " + (readerIndex + 1) + " / " + (window.STORIES_I18N || []).length;
  document.getElementById("reader-title").textContent = story.name;
  document.getElementById("reader-verse").textContent = story.verse || "";
  document.getElementById("reader-summary").textContent = story.summary;
  document.getElementById("reader-lesson").textContent = story.lesson;
  document.getElementById("reader-reflection").textContent = story.reflection;
  document.getElementById("reader-ref").textContent = story.reference;
  document.getElementById("reader-prev").disabled = readerIndex === 0;
  document.getElementById("reader-next").disabled =
    readerIndex >= (window.STORIES_I18N || []).length - 1;
  document.getElementById("reader-text").style.fontSize = (1.08 * readerFontScale) + "rem";
}

function openReader(index) {
  readerIndex = index;
  fillReader();
  var dialog = document.getElementById("story-reader");
  if (dialog && typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else if (dialog) {
    dialog.setAttribute("open", "");
  }
}

function setupReader() {
  var dialog = document.getElementById("story-reader");
  if (!dialog) return;
  document.getElementById("reader-close").addEventListener("click", function () {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  });
  document.getElementById("reader-prev").addEventListener("click", function () {
    if (readerIndex > 0) { readerIndex -= 1; fillReader(); }
  });
  document.getElementById("reader-next").addEventListener("click", function () {
    if (readerIndex < (window.STORIES_I18N || []).length - 1) {
      readerIndex += 1; fillReader();
    }
  });
  document.getElementById("reader-font-plus").addEventListener("click", function () {
    readerFontScale = Math.min(1.5, readerFontScale + 0.12); fillReader();
  });
  document.getElementById("reader-font-minus").addEventListener("click", function () {
    readerFontScale = Math.max(0.85, readerFontScale - 0.12); fillReader();
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog && typeof dialog.close === "function") dialog.close();
  });
}

// ---------- Mobile menu + reveal animations ----------
function setupMenu() {
  var toggle = document.getElementById("menu-toggle");
  var nav = document.getElementById("main-nav");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
    }
  });
  document.addEventListener("click", function (event) {
    if (nav.classList.contains("is-open") && !nav.contains(event.target) && !toggle.contains(event.target)) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  nav.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}

function setupReveal() {
  var nodes = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    nodes.forEach(function (n) { n.classList.add("is-visible"); });
    return;
  }
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -4% 0px" });
  nodes.forEach(function (n) { observer.observe(n); });
}


// ---------- Vidéo gratuite ----------
function renderFreeVideo() {
  var box = document.getElementById("free-video-box");
  if (!box) return;
  clearNode(box);
  var url = (siteConfig().FREE_VIDEO_URL || "").trim();
  var parsed = url ? parseVideoUrl(url) : null;

  if (parsed) {
    var frame = el("div", "video-frame free-video-frame");
    if (parsed.type === "iframe") {
      var iframe = document.createElement("iframe");
      iframe.src = parsed.src;
      iframe.title = t("freeTitle");
      iframe.loading = "lazy";
      iframe.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      frame.appendChild(iframe);
    } else {
      var player = document.createElement("video");
      player.src = parsed.src;
      player.controls = true;
      player.preload = "metadata";
      frame.appendChild(player);
    }
    box.appendChild(frame);
    return;
  }

  var card = el("div", "free-soon-card");
  var img = document.createElement("img");
  img.src = "mascot.webp";
  img.alt = "";
  img.width = 254;
  img.height = 720;
  img.className = "free-soon-mascot";
  img.setAttribute("aria-hidden", "true");
  card.appendChild(img);
  card.appendChild(el("h3", null, t("freeSoonTitle")));
  card.appendChild(el("p", null, t("freeSoonText")));
  var cta = el("a", "btn btn-gold", t("freeCta"));
  cta.id = "contact-link-free";
  cta.href = "#ichtirak";
  card.appendChild(cta);
  box.appendChild(card);
  setupContactLinks();
}

// ---------- Contact link ----------
function setupContactLinks() {
  var c = siteConfig();
  var link = (c.CONTACT_LINK || "").trim();
  var isPlaceholder = !link || link.indexOf("XXXXXXXX") !== -1;
  ["contact-link-main", "contact-link-lock", "contact-link-free"].forEach(function (id) {
    var a = document.getElementById(id);
    if (!a) return;
    var labelKey = a.getAttribute("data-contact-label");
    a.textContent = labelKey ? t(labelKey) : (id === "contact-link-free" ? t("freeCta") : t("contactSubscribe"));
    if (isPlaceholder) {
      a.removeAttribute("href");
      a.setAttribute("aria-disabled", "true");
    } else {
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener";
      a.removeAttribute("aria-disabled");
    }
  });
  var note = document.getElementById("contact-placeholder-note");
  if (note) note.hidden = !isPlaceholder;
}

// ---------- Videos lock ----------
var STORAGE_KEY = "qisas_access";       // {key, email} — lkey mtrbet b Gmail wa7ed
var OLD_STORAGE_KEY = "qisas_access_key"; // version 9dima (bla Gmail), katmsa7

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && email.length <= 254;
}

function saveAccess(key, email) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ key: key, email: email }));
    localStorage.removeItem(OLD_STORAGE_KEY);
  } catch (e) { /* ignore */ }
}

function loadAccess() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    var data = JSON.parse(raw);
    if (data && data.key && isValidEmail(normalizeEmail(data.email))) {
      return { key: data.key, email: normalizeEmail(data.email) };
    }
  } catch (e) { /* ignore */ }
  return null;
}

function clearAccess() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(OLD_STORAGE_KEY);
  } catch (e) { /* ignore */ }
}
var lastUnlockResult = null;

function showLocked(message) {
  document.getElementById("videos-locked").hidden = false;
  document.getElementById("videos-unlocked").hidden = true;
  var error = document.getElementById("key-error");
  if (message) {
    error.textContent = message;
    error.hidden = false;
  } else {
    error.hidden = true;
  }
}

function renderVideos(videos) {
  var grid = document.getElementById("videos-grid");
  clearNode(grid);
  var rendered = 0;

  (videos || []).forEach(function (video) {
    var parsed = parseVideoUrl(video.video_url);
    if (!parsed) return;
    rendered += 1;

    var card = el("article", "video-card");
    var frame = el("div", "video-frame");
    if (parsed.type === "iframe") {
      var iframe = document.createElement("iframe");
      iframe.src = parsed.src;
      iframe.title = video.title || "Video";
      iframe.loading = "lazy";
      iframe.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      frame.appendChild(iframe);
    } else {
      var player = document.createElement("video");
      player.src = parsed.src;
      player.controls = true;
      player.preload = "metadata";
      frame.appendChild(player);
    }
    card.appendChild(frame);

    var meta = el("div", "video-meta");
    meta.appendChild(el("h3", null, video.title || "Video"));
    if (video.story) meta.appendChild(el("p", null, video.story));
    card.appendChild(meta);
    grid.appendChild(card);
  });

  document.getElementById("videos-empty").hidden = rendered !== 0;
}

function showUnlocked(result) {
  lastUnlockResult = result;
  document.getElementById("videos-locked").hidden = true;
  document.getElementById("videos-unlocked").hidden = false;
  var info = result.activated_now ? t("activatedWelcome") : t("unlockedWelcome");
  if (result.expires_at) {
    info += t("unlockedUntil") + formatDate(result.expires_at);
  }
  info += ".";
  if (result.bound_email) {
    info += " " + t("unlockedEmail") + result.bound_email;
  }
  document.getElementById("unlocked-info").textContent = info;
  renderVideos(result.videos || []);
}

async function validateKey(key, email) {
  var data = await supabaseFetch("/rest/v1/rpc/validate_access_key", {
    method: "POST",
    body: { p_key: key, p_email: email }
  });
  return data;
}

// ---------- Vault (OTP Vault experience, vanilla port) ----------
var vaultRotation = 0;
var vaultPrevChars = 0;
var SOUND_KEY = "qisas_vault_sound";
var vaultSoundOn = true;
try { vaultSoundOn = localStorage.getItem(SOUND_KEY) !== "off"; } catch (e) { /* ignore */ }

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function playVaultSound(name) {
  if (!vaultSoundOn) return;
  try {
    var audio = new Audio("sounds/" + name + ".mp3");
    audio.volume = name === "key-click" ? 0.22 : 0.4;
    var p = audio.play();
    if (p && p.catch) p.catch(function () { /* ignore */ });
  } catch (e) { /* ignore */ }
}

function svgEl(tag, attrs) {
  var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
  return node;
}

function buildVault() {
  var bolts = document.getElementById("vault-bolts");
  var ticks = document.getElementById("vault-ticks");
  var numbers = document.getElementById("vault-numbers");
  var spin = document.getElementById("dial-spin");
  if (!bolts || !spin || bolts.childNodes.length) return;

  for (var i = 0; i < 8; i += 1) {
    var a = (i * 45 - 90) * Math.PI / 180;
    bolts.appendChild(svgEl("circle", {
      cx: 150 + 137 * Math.cos(a), cy: 150 + 137 * Math.sin(a), r: 5.5,
      fill: "#1d463b", stroke: "rgba(224,188,106,.65)", "stroke-width": 1.4
    }));
  }
  for (var tI = 0; tI < 60; tI += 1) {
    var ta = tI * 6 * Math.PI / 180;
    var long = tI % 5 === 0;
    var r1 = long ? 116 : 120;
    ticks.appendChild(svgEl("line", {
      x1: 150 + r1 * Math.cos(ta), y1: 150 + r1 * Math.sin(ta),
      x2: 150 + 124 * Math.cos(ta), y2: 150 + 124 * Math.sin(ta),
      stroke: long ? "rgba(224,188,106,.75)" : "rgba(255,243,214,.28)",
      "stroke-width": long ? 2 : 1.2, "stroke-linecap": "round"
    }));
  }
  for (var n = 0; n < 10; n += 1) {
    var na = (n * 36 - 90) * Math.PI / 180;
    var text = svgEl("text", {
      x: 150 + 104 * Math.cos(na), y: 150 + 104 * Math.sin(na) + 4,
      "text-anchor": "middle", "font-size": 11, "font-weight": 700,
      fill: "rgba(242,223,179,.75)"
    });
    text.textContent = String(n);
    numbers.appendChild(text);
  }
  for (var s = 0; s < 5; s += 1) {
    var sa = (s * 72 - 90) * Math.PI / 180;
    var ex = 150 + 76 * Math.cos(sa);
    var ey = 150 + 76 * Math.sin(sa);
    spin.appendChild(svgEl("line", {
      x1: 150, y1: 150, x2: ex, y2: ey,
      stroke: "rgba(159,184,171,.9)", "stroke-width": 10, "stroke-linecap": "round"
    }));
    spin.appendChild(svgEl("circle", {
      cx: ex, cy: ey, r: 10.5,
      fill: s === 0 ? "url(#vaultGold)" : "#27584a",
      stroke: "rgba(224,188,106,.8)", "stroke-width": 1.6
    }));
  }
}

function keyGroups() {
  return Array.prototype.slice.call(document.querySelectorAll(".key-group"));
}

function enteredKey() {
  return normalizeKey(keyGroups().map(function (g) { return g.value; }).join(""));
}

function formattedKey() {
  var raw = enteredKey();
  var parts = [];
  for (var i = 0; i < raw.length; i += 4) parts.push(raw.slice(i, i + 4));
  return parts.join("-");
}

function updateVault() {
  var chars = enteredKey().length;
  var groups = keyGroups();
  groups.forEach(function (g) {
    g.classList.toggle("is-filled", g.value.length === 4);
  });
  var hidden = document.getElementById("key-input");
  if (hidden) hidden.value = formattedKey();
  var progress = document.getElementById("vault-progress");
  if (progress) {
    progress.style.strokeDashoffset = String(779 * (1 - chars / 16));
  }
  if (chars > vaultPrevChars && !reducedMotion()) {
    vaultRotation += 36 * (chars - vaultPrevChars);
    var dial = document.getElementById("vault-dial");
    if (dial) dial.style.transform = "rotate(" + vaultRotation + "deg)";
  }
  vaultPrevChars = chars;
}

function vaultError() {
  var vault = document.getElementById("vault");
  if (!vault) return;
  vault.classList.remove("is-error");
  void vault.getBoundingClientRect();
  vault.classList.add("is-error");
  playVaultSound("vault-error");
  window.setTimeout(function () { vault.classList.remove("is-error"); }, 900);
}

function resetVault() {
  var vault = document.getElementById("vault");
  if (vault) vault.classList.remove("is-open", "is-error", "is-checking");
  vaultRotation = 0;
  vaultPrevChars = 0;
  var dial = document.getElementById("vault-dial");
  if (dial) dial.style.transform = "";
  keyGroups().forEach(function (g) { g.value = ""; });
  updateVault();
}

function distributeKey(text, startGroup) {
  var chars = normalizeKey(text);
  var groups = keyGroups();
  var pos = 0;
  for (var i = startGroup; i < groups.length && pos < chars.length; i += 1) {
    groups[i].value = chars.slice(pos, pos + 4);
    pos += 4;
  }
  groups.forEach(function (g) { g.dataset.prevLength = String(g.value.length); });
  updateVault();
  var focusIndex = Math.min(groups.length - 1,
    startGroup + Math.floor(Math.min(chars.length, 16 - startGroup * 4) / 4));
  if (chars.length && chars.length % 4 === 0 && focusIndex < groups.length - 1 &&
      startGroup + chars.length / 4 < groups.length) {
    focusIndex = startGroup + chars.length / 4;
  }
  var target = groups[Math.max(0, focusIndex)];
  if (target) {
    target.focus();
    var len = target.value.length;
    try { target.setSelectionRange(len, len); } catch (e) { /* ignore */ }
  }
}

async function tryUnlock(key, email, options) {
  options = options || {};
  var result = await validateKey(key, email);
  if (result && result.ok === true) {
    saveAccess(key, result.bound_email || email);
    if (options.animate && !reducedMotion()) {
      var vault = document.getElementById("vault");
      if (vault) vault.classList.add("is-open");
      playVaultSound("vault-open");
      await new Promise(function (resolve) { window.setTimeout(resolve, 950); });
    }
    showUnlocked(result);
    return true;
  }
  clearAccess();
  if (!options.silent) {
    vaultError();
    showLocked(t("errInvalidKey"));
  } else {
    showLocked(null);
  }
  return false;
}

function setupVideos() {
  buildVault();
  var form = document.getElementById("key-form");
  var submit = document.getElementById("key-submit");
  var groups = keyGroups();
  var soundBtn = document.getElementById("vault-sound");
  if (soundBtn) {
    soundBtn.setAttribute("aria-pressed", vaultSoundOn ? "true" : "false");
    soundBtn.addEventListener("click", function () {
      vaultSoundOn = !vaultSoundOn;
      soundBtn.setAttribute("aria-pressed", vaultSoundOn ? "true" : "false");
      try { localStorage.setItem(SOUND_KEY, vaultSoundOn ? "on" : "off"); } catch (e) { /* ignore */ }
      if (vaultSoundOn) playVaultSound("key-click");
    });
  }

  groups.forEach(function (group, index) {
    group.addEventListener("input", function () {
      var raw = normalizeKey(group.value);
      if (raw.length > 4) {
        distributeKey(raw, index);
        playVaultSound("key-click");
        return;
      }
      var grew = raw.length > group.dataset.prevLength;
      group.value = raw;
      group.dataset.prevLength = String(raw.length);
      updateVault();
      if (grew) playVaultSound("key-click");
      if (raw.length === 4 && index < groups.length - 1) {
        groups[index + 1].focus();
        groups[index + 1].select();
      }
    });
    group.addEventListener("paste", function (event) {
      event.preventDefault();
      var text = "";
      if (event.clipboardData) text = event.clipboardData.getData("text");
      if (text) {
        distributeKey(text, index);
        groups.forEach(function (g) { g.dataset.prevLength = String(g.value.length); });
        playVaultSound("key-click");
      }
    });
    group.addEventListener("keydown", function (event) {
      if (event.key === "Backspace" && !group.value && index > 0) {
        event.preventDefault();
        var prev = groups[index - 1];
        prev.value = prev.value.slice(0, -1);
        prev.dataset.prevLength = String(prev.value.length);
        updateVault();
        prev.focus();
        var len = prev.value.length;
        try { prev.setSelectionRange(len, len); } catch (e) { /* ignore */ }
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        groups[index - 1].focus();
      } else if (event.key === "ArrowRight" && index < groups.length - 1) {
        event.preventDefault();
        groups[index + 1].focus();
      }
    });
    group.addEventListener("focus", function () { group.select(); });
    group.dataset.prevLength = "0";
  });
  updateVault();

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var emailInput = document.getElementById("subscriber-email");
    var email = normalizeEmail(emailInput ? emailInput.value : "");
    if (!email) {
      vaultError();
      showLocked(t("errEnterEmail"));
      if (emailInput) emailInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      vaultError();
      showLocked(t("errInvalidEmail"));
      if (emailInput) emailInput.focus();
      return;
    }
    if (emailInput) emailInput.value = email;
    var raw = enteredKey();
    if (!raw) {
      vaultError();
      showLocked(t("errEmptyKey"));
      groups[0].focus();
      return;
    }
    if (raw.length < 16) {
      vaultError();
      showLocked(t("errIncompleteKey"));
      var firstIncomplete = groups.filter(function (g) { return g.value.length < 4; })[0];
      if (firstIncomplete) firstIncomplete.focus();
      return;
    }
    if (!configIsReady()) {
      showLocked(t("errSetup"));
      return;
    }
    var vault = document.getElementById("vault");
    submit.disabled = true;
    submit.textContent = t("keyChecking");
    if (vault) vault.classList.add("is-checking");
    try {
      await tryUnlock(formattedKey(), email, { animate: true });
    } catch (e) {
      vaultError();
      showLocked(t("errNetwork"));
    } finally {
      if (vault) vault.classList.remove("is-checking");
      submit.disabled = false;
      submit.textContent = t("keySubmit");
    }
  });

  document.getElementById("lock-button").addEventListener("click", function () {
    clearAccess();
    lastUnlockResult = null;
    resetVault();
    groups.forEach(function (g) { g.dataset.prevLength = "0"; });
    clearNode(document.getElementById("videos-grid"));
    showLocked(null);
  });

  if (configIsReady()) {
    var remembered = loadAccess();
    if (remembered) {
      var emailField = document.getElementById("subscriber-email");
      if (emailField) emailField.value = remembered.email;
      tryUnlock(remembered.key, remembered.email, { silent: true }).catch(function () {
        showLocked(null);
      });
    }
  }
}


// ---------- PWA: installation + service worker ----------
var deferredInstallPrompt = null;

function isStandaloneApp() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
}

function setupPwa() {
  var installBtn = document.getElementById("install-btn");
  if (installBtn && isStandaloneApp()) installBtn.hidden = true;

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBtn && !isStandaloneApp()) installBtn.hidden = false;
  });

  if (installBtn) {
    installBtn.addEventListener("click", async function () {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (e) { /* ignore */ }
      deferredInstallPrompt = null;
      installBtn.hidden = true;
    });
  }

  window.addEventListener("appinstalled", function () {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.hidden = true;
  });

  if ("serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
       window.location.hostname === "localhost" ||
       window.location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        // T2akked mn version jdida kol marra bach tarjama w JS ma yb9awch 9dam f cache.
        if (reg && reg.update) reg.update().catch(function () { /* ignore */ });
      }).catch(function () { /* ignore */ });
    });
  }
}

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll("[data-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLanguage(btn.getAttribute("data-lang"));
      if (lastUnlockResult && !document.getElementById("videos-unlocked").hidden) {
        showUnlocked(lastUnlockResult);
      }
      var dialog = document.getElementById("story-reader");
      if (dialog && dialog.open) fillReader();
    });
  });
  var search = document.getElementById("stories-search");
  if (search) search.addEventListener("input", renderStories);

  applyLanguage(currentLang);
  if (!configIsReady()) {
    document.getElementById("setup-notice").hidden = false;
  }
  setupVideos();
  setupPwa();
  setupReader();
  setupMenu();
  setupReveal();
});
