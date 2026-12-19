"use strict";

// ---------- Config ----------
function siteConfig() {
  return window.SITE_CONFIG || {};
}

function configIsReady() {
  var c = siteConfig();
  return Boolean(
    c.SUPABASE_URL &&
    c.SUPABASE_ANON_KEY &&
    c.SUPABASE_URL.indexOf("YOUR-PROJECT") === -1 &&
    c.SUPABASE_ANON_KEY.indexOf("YOUR_ANON") === -1 &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(c.SUPABASE_URL.trim())
  );
}

function supabaseBase() {
  return siteConfig().SUPABASE_URL.trim().replace(/\/+$/, "");
}

// ---------- DOM helpers (no unescaped innerHTML with data) ----------
function el(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

// ---------- Access key helpers ----------
// Keys are compared/hashed in a normalized form: uppercase, letters+digits only.
// So "abcd-efgh-..." and "ABCDEFGH..." are the same key.
function normalizeKey(key) {
  return String(key || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

async function sha256Hex(text) {
  var bytes = new TextEncoder().encode(text);
  var digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map(function (b) { return b.toString(16).padStart(2, "0"); })
    .join("");
}

// ---------- Video URL validation ----------
// Only https YouTube / Vimeo embeds and direct .mp4 files are allowed.
// Returns {type: "iframe"|"mp4", src: "..."} or null when not allowed.
function parseVideoUrl(rawUrl) {
  var url;
  try {
    url = new URL(String(rawUrl || "").trim());
  } catch (e) {
    return null;
  }
  if (url.protocol !== "https:") return null;

  var host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");

  // YouTube
  var ytId = null;
  if (host === "youtu.be") {
    ytId = url.pathname.split("/").filter(Boolean)[0] || null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") {
      ytId = url.searchParams.get("v");
    } else {
      var parts = url.pathname.split("/").filter(Boolean);
      if (parts.length >= 2 && ["embed", "shorts", "live"].indexOf(parts[0]) !== -1) {
        ytId = parts[1];
      }
    }
  }
  if (ytId) {
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(ytId)) return null;
    return { type: "iframe", src: "https://www.youtube-nocookie.com/embed/" + ytId };
  }

  // Vimeo
  var vimeoId = null;
  if (host === "vimeo.com") {
    var vparts = url.pathname.split("/").filter(Boolean);
    if (vparts.length >= 1 && /^\d+$/.test(vparts[vparts.length - 1])) {
      vimeoId = vparts[vparts.length - 1];
    }
  } else if (host === "player.vimeo.com") {
    var pparts = url.pathname.split("/").filter(Boolean);
    if (pparts.length === 2 && pparts[0] === "video" && /^\d+$/.test(pparts[1])) {
      vimeoId = pparts[1];
    }
  }
  if (vimeoId) {
    return { type: "iframe", src: "https://player.vimeo.com/video/" + vimeoId };
  }

  // Direct mp4
  if (/\.mp4$/i.test(url.pathname)) {
    return { type: "mp4", src: url.toString() };
  }

  return null;
}

// ---------- Supabase REST helpers ----------
async function supabaseFetch(path, options) {
  options = options || {};
  var headers = {
    "apikey": siteConfig().SUPABASE_ANON_KEY,
    "Content-Type": "application/json"
  };
  if (options.accessToken) {
    headers["Authorization"] = "Bearer " + options.accessToken;
  } else {
    headers["Authorization"] = "Bearer " + siteConfig().SUPABASE_ANON_KEY;
  }
  if (options.prefer) headers["Prefer"] = options.prefer;

  var response = await fetch(supabaseBase() + path, {
    method: options.method || "GET",
    headers: headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  var text = await response.text();
  var data = null;
  if (text) {
    try { data = JSON.parse(text); } catch (e) { data = null; }
  }
  if (!response.ok) {
    var err = new Error("Supabase request failed: " + response.status);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

function formatDate(value) {
  if (!value) return "—";
  var d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function formatDateTime(value) {
  if (!value) return "—";
  var d = new Date(value);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit"
  });
}
