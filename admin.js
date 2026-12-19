"use strict";

var SESSION_STORAGE = "qisas_admin_session";
var session = null;
var currentVideos = [];
var currentKeys = [];

// ---------- Session ----------
function saveSession(data) {
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    email: (data.user && data.user.email) || (session && session.email) || ""
  };
  try { localStorage.setItem(SESSION_STORAGE, JSON.stringify(session)); } catch (e) { /* ignore */ }
}

function loadSession() {
  try {
    var raw = localStorage.getItem(SESSION_STORAGE);
    if (raw) session = JSON.parse(raw);
  } catch (e) {
    session = null;
  }
  return session;
}

function clearSession() {
  session = null;
  try { localStorage.removeItem(SESSION_STORAGE); } catch (e) { /* ignore */ }
}

async function refreshSession() {
  if (!session || !session.refresh_token) throw new Error("No session");
  var data = await supabaseFetch("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: { refresh_token: session.refresh_token }
  });
  saveSession(data);
  return session;
}

async function ensureFreshSession() {
  if (!session) throw new Error("No session");
  if (Date.now() > session.expires_at - 60000) {
    await refreshSession();
  }
}

// Authenticated PostgREST call, with one refresh+retry on 401.
async function authedFetch(path, options) {
  options = options || {};
  await ensureFreshSession();
  try {
    options.accessToken = session.access_token;
    return await supabaseFetch(path, options);
  } catch (e) {
    if (e.status !== 401) throw e;
    await refreshSession();
    options.accessToken = session.access_token;
    return supabaseFetch(path, options);
  }
}

// ---------- UI messages ----------
function showDashboardError(message) {
  var node = document.getElementById("dashboard-error");
  node.textContent = message || "";
  node.hidden = !message;
  if (message) document.getElementById("dashboard-ok").hidden = true;
}

function showDashboardOk(message) {
  var node = document.getElementById("dashboard-ok");
  node.textContent = message || "";
  node.hidden = !message;
  if (message) document.getElementById("dashboard-error").hidden = true;
}

function showLogin() {
  document.getElementById("login-section").hidden = false;
  document.getElementById("dashboard").hidden = true;
}

function showDashboard() {
  document.getElementById("login-section").hidden = true;
  document.getElementById("dashboard").hidden = false;
  document.getElementById("admin-email").textContent = session ? session.email : "";
}

function friendlyError(e, fallback) {
  if (e && (e.status === 401 || e.status === 403)) {
    return at("errForbidden");
  }
  return fallback || at("errGeneric");
}

// ---------- Login / logout ----------
async function verifyAdmin() {
  var rows = await authedFetch("/rest/v1/app_admins?select=email&limit=1");
  return Array.isArray(rows) && rows.length > 0;
}

async function enterDashboard() {
  var isAdmin = await verifyAdmin();
  if (!isAdmin) {
    clearSession();
    showLogin();
    var error = document.getElementById("login-error");
    error.textContent = at("errNotAdmin");
    error.hidden = false;
    return false;
  }
  showDashboard();
  await Promise.all([loadKeys(), loadVideos()]);
  return true;
}

function setupLogin() {
  var form = document.getElementById("login-form");
  var submit = document.getElementById("login-submit");
  var error = document.getElementById("login-error");

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    error.hidden = true;
    if (!configIsReady()) {
      error.textContent = at("errSetup");
      error.hidden = false;
      return;
    }
    var email = document.getElementById("login-email").value.trim().toLowerCase();
    var password = document.getElementById("login-password").value;
    if (!email || !password) {
      error.textContent = at("errLoginEmpty");
      error.hidden = false;
      return;
    }
    submit.disabled = true;
    submit.textContent = at("loginLoading");
    try {
      var data = await supabaseFetch("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: { email: email, password: password }
      });
      saveSession(data);
      document.getElementById("login-password").value = "";
      await enterDashboard();
    } catch (e) {
      clearSession();
      error.textContent = e.status === 400 || e.status === 401
        ? at("errLoginWrong")
        : at("errLoginNetwork");
      error.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = at("loginSubmit");
    }
  });

  document.getElementById("logout-button").addEventListener("click", async function () {
    try {
      if (session) {
        await supabaseFetch("/auth/v1/logout", {
          method: "POST",
          accessToken: session.access_token,
          body: {}
        });
      }
    } catch (e) { /* session locale ghadi tmsa7 f ay 7al */ }
    clearSession();
    showLogin();
  });
}

// ---------- Keys ----------
function generateKey() {
  // 32 characters (no ambiguous 0/O/1/I) x 16 = 80 bits of entropy.
  var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  var chars = Array.from(bytes, function (b) { return alphabet[b % 32]; }).join("");
  return chars.replace(/(.{4})(?=.)/g, "$1-");
}

function keyStatus(row) {
  var expired = new Date(row.expires_at).getTime() <= Date.now();
  if (row.revoked) return { key: "revoked", label: at("statusRevoked"), badge: "badge-off" };
  if (expired) return { key: "expired", label: at("statusExpired"), badge: "badge-expired" };
  if (row.bound_email) return { key: "active", label: at("statusActive"), badge: "badge-ok" };
  return { key: "pending", label: at("statusPending"), badge: "badge-pending" };
}

function daysLeft(row) {
  return Math.ceil((new Date(row.expires_at).getTime() - Date.now()) / 86400000);
}

function updateStats() {
  var now = Date.now();
  var activated = currentKeys.filter(function (r) { return r.bound_email; }).length;
  var active = currentKeys.filter(function (r) {
    return !r.revoked && new Date(r.expires_at).getTime() > now;
  }).length;
  var expiring = currentKeys.filter(function (r) {
    var left = daysLeft(r);
    return !r.revoked && left > 0 && left <= 7;
  }).length;
  var published = currentVideos.filter(function (v) { return v.published; }).length;
  document.getElementById("stat-activated").textContent = activated;
  document.getElementById("stat-active").textContent = active;
  document.getElementById("stat-videos").textContent = published;
  document.getElementById("stat-expiring").textContent = expiring;
}

function subscriberCard(row) {
  var status = keyStatus(row);
  var card = el("article", "subscriber-card");

  var head = el("div", "subscriber-head");
  var identity = el("div", "subscriber-identity");
  var title = row.bound_email || row.label || at("newSubscriber");
  var titleNode = el("h3", "subscriber-email", title);
  if (row.bound_email) titleNode.dir = "ltr";
  identity.appendChild(titleNode);
  var sub = row.bound_email
    ? (row.label ? row.label + " — " : "") + at("activatedOn", { date: formatDate(row.activated_at) })
    : at("notYetEntered") + (row.label ? " — " + row.label : "");
  identity.appendChild(el("p", "subscriber-sub", sub));
  head.appendChild(identity);
  head.appendChild(el("span", "badge " + status.badge, status.label));
  card.appendChild(head);

  var meta = el("dl", "subscriber-meta");
  var left = daysLeft(row);
  var expiryText = formatDate(row.expires_at) +
    (status.key === "expired" ? "" : at(left === 1 ? "daysLeftOne" : "daysLeftMany", { n: left }));
  [
    [at("metaExpires"), expiryText],
    [at("metaCreated"), formatDate(row.created_at)],
    [at("metaLastLogin"), row.last_used_at ? formatDateTime(row.last_used_at) : at("never")],
    [at("metaLogins"), String(row.use_count || 0)]
  ].forEach(function (pair) {
    var item = el("div", "subscriber-meta-item");
    item.appendChild(el("dt", null, pair[0]));
    item.appendChild(el("dd", null, pair[1]));
    meta.appendChild(item);
  });
  card.appendChild(meta);

  var actions = el("div", "row-actions subscriber-actions");
  var toggle = el("button", "btn btn-plain btn-small", row.revoked ? at("btnReactivate") : at("btnRevoke"));
  toggle.type = "button";
  toggle.addEventListener("click", function () { toggleKey(row); });
  actions.appendChild(toggle);

  if (row.bound_email) {
    var reset = el("button", "btn btn-plain btn-small", at("btnResetBinding"));
    reset.type = "button";
    reset.addEventListener("click", function () { resetBinding(row); });
    actions.appendChild(reset);
  }

  var del = el("button", "btn btn-danger btn-small", at("btnDelete"));
  del.type = "button";
  del.addEventListener("click", function () { deleteKey(row); });
  actions.appendChild(del);
  card.appendChild(actions);
  return card;
}

function renderSubscribers() {
  var list = document.getElementById("subscribers-list");
  var search = document.getElementById("subscriber-search");
  var query = (search ? search.value : "").trim().toLowerCase();
  clearNode(list);
  var shown = 0;
  currentKeys.forEach(function (row) {
    if (query) {
      var haystack = ((row.bound_email || "") + " " + (row.label || "")).toLowerCase();
      if (haystack.indexOf(query) === -1) return;
    }
    shown += 1;
    list.appendChild(subscriberCard(row));
  });
  document.getElementById("keys-empty").hidden = currentKeys.length !== 0;
  document.getElementById("subscribers-noresult").hidden =
    !(currentKeys.length > 0 && shown === 0);
  document.getElementById("subscribers-count").textContent =
    currentKeys.length ? shown + " / " + currentKeys.length : "";
}

async function loadKeys() {
  try {
    currentKeys = await authedFetch(
      "/rest/v1/access_keys?select=id,label,bound_email,activated_at,expires_at,revoked,created_at,last_used_at,use_count&order=created_at.desc"
    );
    renderSubscribers();
    updateStats();
  } catch (e) {
    showDashboardError(friendlyError(e, at("errLoadKeys")));
  }
}

async function resetBinding(row) {
  if (!window.confirm(at("confirmResetBinding", { email: row.bound_email }))) return;
  try {
    await authedFetch("/rest/v1/access_keys?id=eq." + encodeURIComponent(row.id), {
      method: "PATCH",
      prefer: "return=minimal",
      body: { bound_email: null, activated_at: null }
    });
    showDashboardOk(at("okResetBinding"));
    await loadKeys();
  } catch (e) {
    showDashboardError(friendlyError(e));
  }
}

async function toggleKey(row) {
  try {
    await authedFetch("/rest/v1/access_keys?id=eq." + encodeURIComponent(row.id), {
      method: "PATCH",
      prefer: "return=minimal",
      body: { revoked: !row.revoked }
    });
    showDashboardOk(row.revoked ? at("okKeyReactivated") : at("okKeyRevoked"));
    await loadKeys();
  } catch (e) {
    showDashboardError(friendlyError(e));
  }
}

async function deleteKey(row) {
  if (!window.confirm(at("confirmDeleteKey", { name: row.bound_email || row.label || at("subscriberFallback") }))) return;
  try {
    await authedFetch("/rest/v1/access_keys?id=eq." + encodeURIComponent(row.id), {
      method: "DELETE",
      prefer: "return=minimal"
    });
    showDashboardOk(at("okKeyDeleted"));
    await loadKeys();
  } catch (e) {
    showDashboardError(friendlyError(e));
  }
}

function setupKeyForm() {
  var durationSelect = document.getElementById("key-duration");
  var customWrap = document.getElementById("key-custom-wrap");
  durationSelect.addEventListener("change", function () {
    customWrap.hidden = durationSelect.value !== "custom";
  });

  document.getElementById("copy-key").addEventListener("click", async function () {
    var value = document.getElementById("generated-key-value").textContent;
    var feedback = document.getElementById("copy-feedback");
    try {
      await navigator.clipboard.writeText(value);
      feedback.textContent = at("copied");
    } catch (e) {
      feedback.textContent = at("copyManual");
    }
  });

  document.getElementById("key-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var error = document.getElementById("key-form-error");
    error.hidden = true;

    var label = document.getElementById("key-label").value.trim();
    var days = durationSelect.value === "custom"
      ? parseInt(document.getElementById("key-custom-days").value, 10)
      : parseInt(durationSelect.value, 10);

    if (!days || days < 1 || days > 3650) {
      error.textContent = at("errDuration");
      error.hidden = false;
      return;
    }

    var submit = document.getElementById("key-generate");
    submit.disabled = true;
    try {
      var plainKey = generateKey();
      var hash = await sha256Hex(normalizeKey(plainKey));
      var expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      await authedFetch("/rest/v1/access_keys", {
        method: "POST",
        prefer: "return=minimal",
        body: { key_hash: hash, label: label, expires_at: expiresAt }
      });

      document.getElementById("generated-key-value").textContent = plainKey;
      document.getElementById("generated-key").hidden = false;
      document.getElementById("copy-feedback").textContent = "";
      document.getElementById("key-label").value = "";
      showDashboardOk(at("okKeyCreated", { forLabel: label ? at("okKeyCreatedFor", { label: label }) : "", date: formatDate(expiresAt) }));
      await loadKeys();
    } catch (e) {
      error.textContent = friendlyError(e, at("errCreateKey"));
      error.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
}

// ---------- Videos ----------
async function loadVideos() {
  try {
    currentVideos = await authedFetch(
      "/rest/v1/videos?select=id,title,story,video_url,sort_order,published,created_at&order=sort_order.asc,created_at.asc"
    );
    renderVideos();
  } catch (e) {
    showDashboardError(friendlyError(e, at("errLoadVideos")));
  }
}

function renderVideos() {
  var list = document.getElementById("videos-list");
  if (!list) return;
  {
    clearNode(list);
    document.getElementById("videos-empty").hidden = currentVideos.length !== 0;
    updateStats();

    currentVideos.forEach(function (video, index) {
      var item = el("div", "video-admin-item");
      var info = document.createElement("div");
      var titleRow = el("h3", null, video.title);
      info.appendChild(titleRow);
      var meta = (video.story ? video.story + " — " : "") +
        at("videoMetaOrder", { n: video.sort_order }) + " — " +
        (video.published ? at("videoPublishedShort") : at("videoUnpublishedShort"));
      info.appendChild(el("p", null, meta));
      info.appendChild(el("p", null, video.video_url));
      item.appendChild(info);

      var actions = el("div", "row-actions");

      var up = el("button", "btn btn-plain btn-small", at("btnUp"));
      up.type = "button";
      up.disabled = index === 0;
      up.setAttribute("aria-label", at("ariaMoveUp", { title: video.title }));
      up.addEventListener("click", function () { moveVideo(index, -1); });
      actions.appendChild(up);

      var down = el("button", "btn btn-plain btn-small", at("btnDown"));
      down.type = "button";
      down.disabled = index === currentVideos.length - 1;
      down.setAttribute("aria-label", at("ariaMoveDown", { title: video.title }));
      down.addEventListener("click", function () { moveVideo(index, 1); });
      actions.appendChild(down);

      var edit = el("button", "btn btn-plain btn-small", at("btnEdit"));
      edit.type = "button";
      edit.addEventListener("click", function () { startEditVideo(video); });
      actions.appendChild(edit);

      var toggle = el("button", "btn btn-plain btn-small", video.published ? at("btnHide") : at("btnPublish"));
      toggle.type = "button";
      toggle.addEventListener("click", function () { toggleVideo(video); });
      actions.appendChild(toggle);

      var del = el("button", "btn btn-danger btn-small", at("btnDelete"));
      del.type = "button";
      del.addEventListener("click", function () { deleteVideo(video); });
      actions.appendChild(del);

      item.appendChild(actions);
      list.appendChild(item);
    });
  }
}

async function moveVideo(index, direction) {
  var reordered = currentVideos.slice();
  var target = index + direction;
  if (target < 0 || target >= reordered.length) return;
  var tmp = reordered[index];
  reordered[index] = reordered[target];
  reordered[target] = tmp;
  try {
    for (var i = 0; i < reordered.length; i += 1) {
      var newOrder = (i + 1) * 10;
      if (reordered[i].sort_order !== newOrder) {
        await authedFetch("/rest/v1/videos?id=eq." + encodeURIComponent(reordered[i].id), {
          method: "PATCH",
          prefer: "return=minimal",
          body: { sort_order: newOrder }
        });
      }
    }
    await loadVideos();
  } catch (e) {
    showDashboardError(friendlyError(e, at("errMoveVideo")));
  }
}

var editingVideo = false;
function refreshVideoFormLabels() {
  var title = document.getElementById("video-form-title");
  var submit = document.getElementById("video-submit");
  if (title) title.textContent = at(editingVideo ? "videoEditTitle" : "videoAddTitle");
  if (submit) submit.textContent = at(editingVideo ? "videoSubmitSave" : "videoSubmitAdd");
}

function startEditVideo(video) {
  editingVideo = true;
  document.getElementById("video-id").value = video.id;
  document.getElementById("video-title").value = video.title || "";
  document.getElementById("video-story").value = video.story || "";
  document.getElementById("video-url").value = video.video_url || "";
  document.getElementById("video-order").value = video.sort_order;
  document.getElementById("video-published").checked = Boolean(video.published);
  refreshVideoFormLabels();
  document.getElementById("video-cancel").hidden = false;
  document.getElementById("video-title").focus();
}

function resetVideoForm() {
  editingVideo = false;
  document.getElementById("video-form").reset();
  document.getElementById("video-id").value = "";
  document.getElementById("video-order").value = currentVideos.length
    ? (Math.max.apply(null, currentVideos.map(function (v) { return v.sort_order; })) + 10)
    : 10;
  document.getElementById("video-published").checked = true;
  refreshVideoFormLabels();
  document.getElementById("video-cancel").hidden = true;
}

async function toggleVideo(video) {
  try {
    await authedFetch("/rest/v1/videos?id=eq." + encodeURIComponent(video.id), {
      method: "PATCH",
      prefer: "return=minimal",
      body: { published: !video.published }
    });
    showDashboardOk(video.published ? at("okVideoHidden") : at("okVideoPublished"));
    await loadVideos();
  } catch (e) {
    showDashboardError(friendlyError(e));
  }
}

async function deleteVideo(video) {
  if (!window.confirm(at("confirmDeleteVideo", { title: video.title }))) return;
  try {
    await authedFetch("/rest/v1/videos?id=eq." + encodeURIComponent(video.id), {
      method: "DELETE",
      prefer: "return=minimal"
    });
    showDashboardOk(at("okVideoDeleted"));
    resetVideoForm();
    await loadVideos();
  } catch (e) {
    showDashboardError(friendlyError(e));
  }
}

function setupVideoForm() {
  document.getElementById("video-cancel").addEventListener("click", resetVideoForm);

  document.getElementById("video-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var error = document.getElementById("video-form-error");
    error.hidden = true;

    var id = document.getElementById("video-id").value;
    var title = document.getElementById("video-title").value.trim();
    var story = document.getElementById("video-story").value.trim();
    var url = document.getElementById("video-url").value.trim();
    var order = parseInt(document.getElementById("video-order").value, 10);
    var published = document.getElementById("video-published").checked;

    if (!title) {
      error.textContent = at("errVideoTitle");
      error.hidden = false;
      return;
    }
    if (!parseVideoUrl(url)) {
      error.textContent = at("errVideoUrl");
      error.hidden = false;
      return;
    }
    if (isNaN(order)) order = 0;

    var submit = document.getElementById("video-submit");
    submit.disabled = true;
    try {
      var payload = {
        title: title,
        story: story,
        video_url: url,
        sort_order: order,
        published: published
      };
      if (id) {
        await authedFetch("/rest/v1/videos?id=eq." + encodeURIComponent(id), {
          method: "PATCH",
          prefer: "return=minimal",
          body: payload
        });
        showDashboardOk(at("okVideoUpdated"));
      } else {
        await authedFetch("/rest/v1/videos", {
          method: "POST",
          prefer: "return=minimal",
          body: payload
        });
        showDashboardOk(at("okVideoAdded", { title: title }));
      }
      await loadVideos();
      resetVideoForm();
    } catch (e) {
      error.textContent = friendlyError(e, at("errSaveVideo"));
      error.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
}

// ---------- Tabs + recherche ----------
function setupDashboard() {
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".admin-tab"));
  tabs.forEach(function (tab, index) {
    tab.addEventListener("keydown", function (event) {
      var next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = tabs[(index + 1) % tabs.length];
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = tabs[(index - 1 + tabs.length) % tabs.length];
      if (next) { event.preventDefault(); next.focus(); next.click(); }
    });
  });
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      tabs.forEach(function (other) {
        var active = other === tab;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-selected", active ? "true" : "false");
        document.getElementById(other.getAttribute("aria-controls")).hidden = !active;
      });
    });
  });
  var search = document.getElementById("subscriber-search");
  if (search) search.addEventListener("input", renderSubscribers);
}

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", async function () {
  if (!configIsReady()) {
    document.getElementById("setup-notice").hidden = false;
  }
  setupAdminLanguage();
  setupLogin();
  setupKeyForm();
  setupVideoForm();
  setupDashboard();

  loadSession();
  if (session && configIsReady()) {
    try {
      await enterDashboard();
    } catch (e) {
      clearSession();
      showLogin();
    }
  } else {
    showLogin();
  }
});
