var IGDB_BASE = "https://play-together-igdb.ceeprus.workers.dev";
var PAGE = 80;
var STEP = 100;
var AUTO_PAGES = 12;
var SEEDS_SHOWN = 10;
var C = window.PlayCore;

function idbStore(dbName) {
  var mem = null;
  var api = { memory: false, onclose: null, onwrite: null };
  var open = new Promise(function (resolve, reject) {
    var req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = function () { req.result.createObjectStore("kv"); };
    req.onsuccess = function () {
      var db = req.result;
      db.onversionchange = function () { db.close(); if (api.onclose) api.onclose(); };
      resolve(db);
    };
    req.onerror = function () { reject(req.error); };
  }).then(null, function () { mem = new Map(); api.memory = true; return null; });
  function copy(v) { return v === undefined ? v : structuredClone(v); }
  function run(mode, work, local) {
    return open.then(function (db) {
      if (!db) return local();
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("kv", mode), out = {};
        work(tx.objectStore("kv"), out);
        tx.oncomplete = function () { resolve(out.v); };
        tx.onerror = tx.onabort = function () { reject(tx.error || new Error("abort")); };
      });
    });
  }
  function wrote(k, done) { return done.then(function (v) { if (api.onwrite) api.onwrite(k); return v; }); }
  function read(r, out) { r.onsuccess = function () { out.v = r.result; }; }
  api.ready = open;
  api.get = function (k) { return run("readonly", function (s, out) { read(s.get(k), out); }, function () { return copy(mem.get(k)); }); };
  api.set = function (k, v) { return wrote(k, run("readwrite", function (s) { s.put(v, k); }, function () { mem.set(k, copy(v)); })); };
  api.del = function (k) { return wrote(k, run("readwrite", function (s) { s.delete(k); }, function () { mem.delete(k); })); };
  api.keys = function () { return run("readonly", function (s, out) { read(s.getAllKeys(), out); }, function () { return Array.from(mem.keys()); }); };
  api.update = function (k, fn) {
    return wrote(k, run("readwrite", function (s, out) {
      var r = s.get(k);
      r.onsuccess = function () {
        try {
          out.v = fn(r.result);
          s.put(out.v, k);
        } catch (e) { s.transaction.abort(); }
      };
    }, function () { var v = fn(copy(mem.get(k))); mem.set(k, copy(v)); return v; }));
  };
  return api;
}

function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }

function items(v) { return Array.isArray(v) ? v.filter(function (x) { return x && typeof x === "object"; }) : []; }

function marksOf(v) {
  v = obj(v);
  Object.keys(v).forEach(function (k) { if (!v[k] || typeof v[k] !== "object" || Array.isArray(v[k])) delete v[k]; });
  return v;
}

var SVG = "http://www.w3.org/2000/svg";
var ICONS = {
  rows: "M4 6h16M4 12h16M4 18h16",
  grid: "M5 3h5.5v7.5H5zM13.5 3H19v7.5h-5.5zM5 13.5h5.5V21H5zM13.5 13.5H19V21h-5.5z",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20",
  bookmark: "M6.5 3.5h11v17l-5.5-4-5.5 4z",
  cross: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  ban: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
  upload: "M12 15.5V4.5M7.5 9L12 4.5 16.5 9M5 15.5v4h14v-4",
  download: "M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M5 15.5v4h14v-4",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z",
  calendar: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4",
  added: "M12 5v14M5 12h14",
  match: "M9 7a5 5 0 1 0 0 10A5 5 0 0 0 9 7zM15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  dots: "M5 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM19 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  person: "M12 4.5a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM5.5 20a6.5 6.5 0 0 1 13 0",
  zoom: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20M10.5 7.5v6M7.5 10.5h6",
  link: "M10 13.5a4 4 0 0 0 5.7.3l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10.5a4 4 0 0 0-5.7-.3l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"
};

function svgEl(tag, attrs) {
  var node = document.createElementNS(SVG, tag);
  Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
  return node;
}

function icon(d) {
  var svg = svgEl("svg", { viewBox: "0 0 24 24", width: "22", height: "22", "aria-hidden": "true", focusable: "false" });
  svg.append(svgEl("path", { d: d }));
  return svg;
}

function brand(name, size) {
  var px = String(size || 16);
  if (name === "backloggd") {
    return h("img", { class: "play-brand", src: "https://backloggd.com/favicon.ico", alt: "", width: px, height: px, decoding: "async", draggable: "false", referrerpolicy: "no-referrer", onerror: function (e) { var g = window.PlayIcons && window.PlayIcons.el("import-backloggd", +px); if (g) { g.classList.add("play-brand"); e.target.replaceWith(g); } else e.target.remove(); } });
  }
  var d = window.PlayBrands && window.PlayBrands[name];
  if (!d) return name === "steam" && window.PlayIcons ? window.PlayIcons.el("import-steam", +px) : null;
  var svg = svgEl("svg", { viewBox: "0 0 24 24", width: px, height: px, class: "play-brand", "aria-hidden": "true", focusable: "false" });
  svg.append(svgEl("path", { d: d, style: "fill:currentColor;stroke:none" }));
  return svg;
}

function pic(name, fallback) {
  if (name === "import-steam" || name === "import-backloggd") return brand(name.slice(7));
  var node = window.PlayIcons && window.PlayIcons.el(name, 22);
  return node || (fallback ? icon(fallback) : null);
}

function wheelIcon() {
  var svg = svgEl("svg", { viewBox: "0 0 40 40", width: "20", height: "20", "aria-hidden": "true", focusable: "false" });
  var g = svgEl("g", { transform: "translate(20 22)" });
  ["M0 0V-15A15 15 0 0 1 13-7.5Z", "M0 0L13-7.5A15 15 0 0 1 13 7.5Z", "M0 0L13 7.5A15 15 0 0 1 0 15Z", "M0 0V15A15 15 0 0 1-13 7.5Z", "M0 0L-13 7.5A15 15 0 0 1-13-7.5Z", "M0 0L-13-7.5A15 15 0 0 1 0-15Z"].forEach(function (d, i) {
    g.append(svgEl("path", { d: d, style: "fill:currentColor;stroke:none;opacity:" + (i % 2 ? "0.45" : "1") }));
  });
  svg.append(g, svgEl("path", { d: "M15 0h10l-5 8z", style: "fill:currentColor;stroke:none" }));
  return svg;
}

function h(tag, attrs) {
  var node = document.createElement(tag);
  if (tag === "input" || tag === "textarea") {
    ["data-bwignore", "data-1p-ignore", "data-lpignore"].forEach(function (k) { node.setAttribute(k, "true"); });
    node.setAttribute("autocomplete", "off");
  }
  Object.keys(attrs || {}).forEach(function (k) {
    var v = attrs[k];
    if (v == null || v === false) return;
    if (k === "text") node.textContent = v;
    else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  });
  for (var i = 2; i < arguments.length; i++) {
    var child = arguments[i];
    if (child == null || child === false) continue;
    node.append(child);
  }
  return node;
}

function onBackdrop(box, close) {
  var down = null;
  box.addEventListener("pointerdown", function (e) { down = e.target; });
  box.addEventListener("click", function (e) {
    var start = down;
    down = null;
    if (e.target !== box || start !== box) return;
    var r = box.getBoundingClientRect();
    if (box.tagName === "DIALOG" && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    close();
  });
}

function setKids(node, kids) {
  node.replaceChildren.apply(node, kids.filter(Boolean));
  return node;
}

function nameFrom(node, rest) {
  var words = function (n) { return n.nodeType === 3 ? n.textContent.trim() : Array.prototype.map.call(n.childNodes, words).filter(Boolean).join(" "); };
  var seen = words(node);
  node.setAttribute("aria-label", seen.replace(/\s+/g, " ") + ": " + rest);
  return node;
}

function errorText(error) {
  var kind = error && error.kind;
  if (kind === "key") return "The game data server turned the request down. Try again later.";
  if (kind === "offline") return navigator.onLine === false ? "You're offline. Check your connection." : "Couldn't reach the game data server. Check your connection or ad blocker.";
  if (kind === "timeout") return "The game data server took too long to answer. Try again.";
  if (kind === "rate") return "Too many requests right now. Try again in a minute.";
  return "Something went wrong loading game data. Try again.";
}

function eachLimited(items, limit, work, onStep) {
  var i = 0, done = 0, failed = null;
  function next() {
    if (failed || i >= items.length) return Promise.resolve();
    var item = items[i++];
    return work(item).then(function () {
      done++;
      if (onStep) onStep(done, items.length);
      return next();
    }, function (error) { failed = failed || error; });
  }
  var runners = [];
  for (var n = 0; n < Math.min(limit, items.length); n++) runners.push(next());
  return Promise.all(runners).then(function () { if (failed) throw failed; });
}

var MODES = [["online", "Online co-op"], ["local", "Local co-op"], ["pvp", "Multiplayer"]];
var TAG_KINDS = [["mode", "Modes"], ["genre", "Genres"], ["theme", "Themes"], ["view", "Perspectives"]];
var MODE_TAGS = { online: ["Online co-op", "online-co-op"], local: ["Local co-op", "local-co-op"], pvp: ["Multiplayer", "multiplayer"], single: ["Single-player", "single-player"] };
var QUICK_BRANDS = { pc: "windows", playstation: "playstation", xbox: "xbox", nintendo: "nintendoswitch", mobile: "mobile" };
var PLATFORM_NAMES = [["pc", "PC"], ["playstation", "PlayStation"], ["xbox", "Xbox"], ["nintendo", "Nintendo"], ["mobile", "Mobile"]];
var VIEWS = ["all", "itch", "library"];
var SETTINGS = [
  ["wall", "Wall", [
    ["prices", "Prices and discounts", "Sale badges on covers, the price filter and the Steam price on game pages.", false],
    ["stags", "Steam tags in Tags", "Adds Steam's own tags to the Tags picker, next to genres and modes.", true],
    ["quick", "Quick actions on covers", "Played, Playing, Want to play and Not interested buttons when you hover a cover.", true],
    ["reason", "Reason on hover", "The \u2248 line on a cover that names the game a suggestion plays like.", true],
    ["toppick", "Show Top pick", "A band above the wall with your best suggestion, why it fits and quick actions.", true],
    ["hideAi", "Hide AI-disclosed games", "Leaves out Steam games whose store page discloses AI-generated content.", true]
  ]],
  ["game", "Game page", [
    ["video", "Gameplay video", "A no-commentary playthrough from YouTube next to the trailer.", false],
    ["community", "From players", "Screenshots, artwork and videos posted by players on Steam Community.", true],
    ["hltb", "Hours to beat", "Main-story and 100% hours on the HLTB link.", true]
  ]],
  ["sources", "Sources", [
    ["itch", "Browse itch.io tab", "Adds an itch.io tab for indie games, fed by itch.io's public browse pages.", false]
  ]]
];
var ITCH_TAGS = {
  "genre:Adventure": "genre-adventure", "genre:Platform": "genre-platformer", "genre:Puzzle": "genre-puzzle", "genre:Role-playing (RPG)": "genre-rpg",
  "genre:Shooter": "genre-shooter", "genre:Simulator": "genre-simulation", "genre:Strategy": "genre-strategy", "genre:Real Time Strategy (RTS)": "genre-strategy",
  "genre:Turn-based strategy (TBS)": "genre-strategy", "genre:Tactical": "genre-strategy", "genre:Racing": "genre-racing", "genre:Sport": "genre-sports",
  "genre:Fighting": "genre-fighting", "genre:Visual Novel": "genre-visual-novel", "genre:Card & Board Game": "tag-card-game", "genre:Music": "genre-rhythm",
  "genre:Point-and-click": "tag-point-and-click", "genre:Arcade": "tag-arcade", "genre:Hack and slash/Beat 'em up": "tag-hack-and-slash",
  "theme:Action": "genre-action", "theme:Horror": "tag-horror", "theme:Survival": "genre-survival", "theme:Fantasy": "tag-fantasy", "theme:Science fiction": "tag-science-fiction",
  "theme:Comedy": "tag-comedy", "theme:Mystery": "tag-mystery", "theme:Open world": "tag-open-world", "theme:Sandbox": "tag-sandbox", "theme:Stealth": "tag-stealth",
  "theme:Educational": "genre-educational", "theme:Romance": "tag-romance", "theme:Historical": "tag-historical",
  "mode:single": "tag-singleplayer", "mode:local": "tag-local-multiplayer", "mode:online": "tag-online-multiplayer", "mode:pvp": "tag-pvp",
  "view:First person": "tag-first-person", "view:Third person": "tag-third-person", "view:Bird view / Isometric": "tag-isometric", "view:Text": "tag-text-based"
};
var ITCH_EXTRA = [["tag-cozy", "Cozy"], ["tag-pixel-art", "Pixel art"], ["tag-roguelike", "Roguelike"], ["tag-metroidvania", "Metroidvania"], ["tag-short", "Short"], ["tag-atmospheric", "Atmospheric"], ["tag-psychological-horror", "Psychological horror"], ["tag-story-rich", "Story rich"], ["tag-retro", "Retro"], ["tag-cute", "Cute"], ["tag-low-poly", "Low poly"], ["tag-game-jam", "Game jam"]];
var ITCH_ADULT = /\b(nsfw|18\+|hentai|porn\w*|adult|erotic\w*|lewd|sex\w*|nude\w*)\b/i;
var MARK_NAMES = { played: "Played", playing: "Playing", wishlist: "Want to play", backlog: "Want to play" };
var STATUS_NAMES = [["played", "Played"], ["playing", "Playing"], ["wishlist", "Want to play"]];
var SUB_NAMES = [["played", "Just played"], ["completed", "Completed"], ["retired", "Retired"], ["shelved", "Shelved"], ["abandoned", "Abandoned"]];
var SHELVES = [["playing", "Playing"], ["wishlist", "Want to play"], ["played", "Played"], ["more", "More like this"], ["no", "Not interested"]];
var LIB_SORTS = [["recent", "Recently added", "sort-new"], ["hours", "Hours", "sort-hours"], ["rating", "Rating", "sort-rating"], ["name", "Name", "sort-name"]];
var SIZES = [["xs", "XS", 88], ["s", "S", 112], ["m", "M", 140], ["l", "L", 180]];
var STEAM_ART = "https://cdn.cloudflare.steamstatic.com/steam/apps/";
var SORTS = ["match", "rating", "year"];
var ITCH_SORTS = ["foryou", "popular", "top-rated", "newest"];
var ITCH_PLATS = ["windows", "web", "linux"];
var BLANK = { fitA: 0, fitB: 0, total: 0, both: false, fromA: [], fromB: [], ownedBy: [], wishBy: [] };

function migrateProfile(p) {
  var changed = false;
  if (p.ids !== "igdb") {
    p.entries.forEach(function (e) { e.dbId = null; e.skip = false; delete e.rawg; });
    p.ids = "igdb";
    return true;
  }
  p.entries.forEach(function (e) {
    if (e.dbId == null && e.rawg != null) { e.dbId = e.rawg; changed = true; }
    if ("rawg" in e) { delete e.rawg; changed = true; }
  });
  return changed;
}

function blankFilters() {
  return { platforms: new Set(), slugs: new Set(), tags: new Set(), noTags: new Set(), steamTags: new Set(), sale: false, minDiscount: null, priceMin: null, priceMax: null, yearMin: null, yearMax: null, fits: "both", sort: "match", hideOwned: true, hideWish: false, itchSort: "foryou", itchTags: new Set(), itchPrice: null, itchPlat: null, itchAdult: false, view: "all", layout: "wall", size: "s", shelf: null, lsort: "recent" };
}

function filtersToHash(f) {
  var p = new URLSearchParams();
  if (f.view !== "all") p.set("view", f.view);
  if (f.layout !== "wall") p.set("layout", f.layout);
  if (f.view === "library" && f.shelf) p.set("shelf", f.shelf);
  if (f.lsort !== "recent") p.set("lsort", f.lsort);
  if (f.size !== "s") p.set("size", f.size);
  if (f.fits !== "both") p.set("fits", f.fits);
  if (f.sort !== "match") p.set("sort", f.sort);
  f.platforms.forEach(function (v) { p.append("platform", v); });
  f.slugs.forEach(function (v) { p.append("plat", v); });
  f.tags.forEach(function (v) { p.append("tag", v); });
  f.noTags.forEach(function (v) { p.append("not", v); });
  f.steamTags.forEach(function (v) { p.append("stag", v); });
  if (f.sale) p.set("sale", "1");
  if (f.minDiscount != null) p.set("disc", String(f.minDiscount));
  if (f.priceMin != null) p.set("pmin", String(f.priceMin));
  if (f.priceMax != null) p.set("pmax", String(f.priceMax));
  if (!f.hideOwned) p.set("owned", "show");
  if (f.hideWish) p.set("wish", "hide");
  if (f.yearMin != null) p.set("from", String(f.yearMin));
  if (f.yearMax != null) p.set("to", String(f.yearMax));
  if (f.itchSort !== "foryou") p.set("isort", f.itchSort);
  f.itchTags.forEach(function (v) { p.append("itag", v); });
  if (f.itchPrice) p.set("iprice", f.itchPrice);
  if (f.itchPlat) p.set("iplat", f.itchPlat);
  if (f.itchAdult) p.set("i18", "1");
  return p.toString();
}

function hashToFilters(text) {
  var p = new URLSearchParams(text);
  var year = function (k) { var n = parseInt(p.get(k), 10); return isNaN(n) ? null : n; };
  return { view: p.get("view"), size: p.get("size"), shelf: p.get("shelf"), lsort: p.get("lsort"), layout: p.get("layout"), fits: p.get("fits"), sort: p.get("sort"), platforms: p.getAll("platform"), slugs: p.getAll("plat"), tags: p.getAll("tag"), noTags: p.getAll("not"), steamTags: p.getAll("stag"), sale: p.get("sale") === "1", minDiscount: year("disc"), priceMin: year("pmin"), priceMax: p.get("free") === "1" ? 0 : year("pmax") != null ? year("pmax") : year("max"), modes: p.getAll("mode"), genres: p.getAll("genre"), yearMin: year("from"), yearMax: year("to"), hideOwned: p.get("owned") !== "show", hideWish: p.get("wish") === "hide", itchSort: p.get("isort"), itchTags: p.getAll("itag"), itchPrice: p.get("iprice"), itchPlat: p.get("iplat"), itchAdult: p.get("i18") === "1" };
}

export function start(area) {
  var store = idbStore("play");
  var chan = window.BroadcastChannel ? new BroadcastChannel("play") : null;
  var NOTES = {
    memory: "Saving is off in this browser. Changes last until you close the tab.",
    settings: "Settings can't be saved in this browser. They reset when you reload.",
    failed: "Couldn't save: your browser's storage is full or blocked.",
    closed: "Play Together was updated in another tab. Reload this tab to keep saving."
  };
  var el = {
    people: area.querySelector('[data-play="people"]'),
    status: area.querySelector('[data-play="status"]'),
    wheel: area.querySelector('[data-play="wheel"]'),
    start: area.querySelector('[data-play="start"]'),
    seeds: area.querySelector('[data-play="seeds"]'),
    filters: area.querySelector('[data-play="filters"]'),
    list: area.querySelector('[data-play="list"]')
  };
  var state = {
    profiles: [], a: null, b: null, rows: [], browse: false, covers: new Map(), coverAsked: new Set(), libQ: "", browsed: null, shown: PAGE, build: 0, skipped: false, matching: new Set(),
    log: {}, ilog: {}, taste: [], mergeAnswers: {}, seedGames: new Map(), lib: [], libById: new Map(), excluded: new Set(), series: new Map(), removed: {}, extra: new Map(), search: null,
    seeds: { a: [], b: [] }, allSeeds: false, seedFocus: null, undo: null, failed: null, errText: null, unsure: new Set(), note: "",
    filters: blankFilters()
  };
  var db = PlayIgdb.create({ base: IGDB_BASE, fetch: function (u, init) { return fetch(u, init); }, store: store });
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var fileInput = h("input", { type: "file", accept: ".json,application/json", class: "sr-only", tabindex: "-1", "aria-hidden": "true" });
  var dialog = h("dialog", { class: "watch-trailer-box watch-export-box", "aria-labelledby": "PlayDialogTitle" });
  var detailBox = h("dialog", { class: "watch-trailer-box watch-detail-box", "aria-label": "Game details" });
  el.toast = h("div", { class: "play-toast", role: "status", hidden: true });
  area.append(dialog, detailBox);
  (area.querySelector(".watch.play") || area).append(el.toast);
  [dialog, detailBox].forEach(function (box) {
    box.addEventListener("click", function (e) {
      if (Date.now() - (+box.dataset.opened || 0) > 350) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    onBackdrop(box, function () { box.close(); });
  });
  el.below = h("div", { class: "play-below" });
  el.top = h("section", { class: "play-top", "aria-label": "Top pick for you", hidden: true });
  el.list.before(el.below, el.top);
  el.stack = h("button", { type: "button", class: "play-stack", "aria-expanded": "false", "aria-controls": "PlaySeedsPop", title: "Tuned by: the games that steer your suggestions. Click to add or remove one." });
  el.seedPop = h("div", { class: "watch-pop play-seeds-pop", id: "PlaySeedsPop", hidden: true }, el.seeds);
  el.stackBox = h("div", { class: "watch-pop-anchor play-stack-box", hidden: true }, el.stack, el.seedPop);
  el.people.before(el.stackBox);
  popover(el.stack, el.seedPop, el.stackBox, function () { var b = el.seeds.querySelector(".play-seeds-add input") || el.seeds.querySelector("button"); if (b) b.focus(); });
  detailBox.addEventListener("close", function () {
    var id = detailBox.dataset.id;
    detailBox.replaceChildren();
    syncLink();
    var tiles = el.list.querySelectorAll(".play-tile");
    var back = (id && el.list.querySelector('.play-tile[data-id="' + CSS.escape(id) + '"]')) || tiles[Math.min(+detailBox.dataset.index || 0, tiles.length - 1)] || el.list.querySelector("button") || el.below.querySelector('[aria-pressed="true"]') || el.filters.querySelector('[aria-pressed="true"]');
    if (back) back.focus();
  });

  function say(text) { el.status.textContent = text || ""; }

  function showBox(box) {
    box.dataset.opened = String(Date.now());
    if (!box.open) box.showModal();
  }

  function toast(text, undo, back) {
    clearTimeout(state.toastTimer);
    el.toast.hidden = false;
    setKids(el.toast, [h("span", { text: text }), undo ? h("button", { type: "button", class: "watch-more-text", onclick: function () {
      clearTimeout(state.toastTimer);
      el.toast.hidden = true;
      Promise.resolve(undo()).then(function () {
        var to = back && back();
        if (to) to.focus();
      });
    }, text: "Undo" }) : null]);
    var hide = function () {
      if (el.toast.contains(document.activeElement) || el.toast.matches(":hover") || detailBox.open || dialog.open) { state.toastTimer = setTimeout(hide, 2000); return; }
      el.toast.hidden = true;
    };
    state.toastTimer = setTimeout(hide, 8000);
  }

  function decode(text) {
    text = String(text == null ? "" : text);
    if (!/&[#\w]+;/.test(text)) return text;
    var box = document.createElement("textarea");
    box.innerHTML = text;
    return box.value;
  }

  el.note = h("p", { class: "watch-status", role: "status" });
  el.status.after(el.note);

  function note(text) { el.note.textContent = text || ""; }

  function fail(error) {
    state.errText = errorText(error);
    say(state.errText);
  }

  function clearFail() {
    if (state.errText && el.status.textContent === state.errText) say("");
    state.errText = null;
  }

  function save(k, fn) {
    return store.update(k, fn).then(function (v) {
      if (el.note.textContent === NOTES.failed) note(state.note);
      return v;
    }, function () {
      note(NOTES.failed);
      return null;
    });
  }

  function retry() {
    state.failed = null;
    state.unsure.clear();
    if (state.itch && state.itch.error) state.itch = null;
    clearFail();
    return refresh();
  }

  store.ready.then(function () { if (store.memory) note(state.note = NOTES.memory); });
  store.onclose = function () { note(state.note = NOTES.closed); };
  store.onwrite = function (k) { if (chan && /^(p:.+|log:|ilog:|n:|x:|m:|o:skip)$/.test(String(k))) chan.postMessage("data"); };
  if (chan) chan.onmessage = function (e) {
    if (e.data === "settings") {
      state.opts = null;
      applyOpts();
      renderFilters();
      renderList();
      return;
    }
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(function () { refresh(true); }, 150);
  };
  addEventListener("online", function () {
    if (state.failed || state.unsure.size || (state.more && state.more.failed) || (state.itch && state.itch.error)) retry();
  });

  area.addEventListener("wheel", function (e) {
    var row = e.target.closest && e.target.closest(".play-seed-list, .play-media-row, .play-picks, .mtg-chips");
    if (!row || (row.classList.contains("play-seed-list") && el.seeds.classList.contains("play-seeds-open"))) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || row.scrollWidth <= row.clientWidth + 1) return;
    var max = row.scrollWidth - row.clientWidth;
    var edge = (e.deltaY < 0 && row.scrollLeft <= 0) || (e.deltaY > 0 && row.scrollLeft >= max - 1);
    if (edge && !row.classList.contains("play-media-row")) return;
    e.preventDefault();
    row.scrollLeft += e.deltaY;
  }, { passive: false });
    fileInput.addEventListener("change", function () {
    var file = fileInput.files[0];
    fileInput.value = "";
    importFile(file);
  });
  area.addEventListener("dragover", function (e) {
    if (dialog.open || !e.dataTransfer || Array.from(e.dataTransfer.types).indexOf("Files") < 0) return;
    e.preventDefault();
    area.setAttribute("data-over", "");
  });
  area.addEventListener("dragleave", function (e) { if (!area.contains(e.relatedTarget)) area.removeAttribute("data-over"); });
  area.addEventListener("drop", function (e) {
    if (!e.dataTransfer || !e.dataTransfer.files.length || dialog.open) return;
    e.preventDefault();
    area.removeAttribute("data-over");
    importFile(e.dataTransfer.files[0]);
  });
  document.addEventListener("pointerdown", function (e) {
    if (!state.closePop || state.popWrap.contains(e.target)) return;
    state.closePop();
    if (e.pointerType === "touch" && !e.target.closest(".project-top")) document.addEventListener("click", function (c) {
      if (c.timeStamp - e.timeStamp > 1000) return;
      c.stopPropagation();
      c.preventDefault();
    }, { capture: true, once: true });
  });
  addEventListener("scroll", function () {
    if (state.fitPop) state.fitPop();
    state.seenMax = Math.max(state.seenMax || 0, scrollY + innerHeight);
  }, { passive: true });
  el.fresh = h("button", { type: "button", class: "play-fresh", hidden: true, onclick: function () {
    state.frozen = null;
    state.seenMax = 0;
    renderList();
    scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    var first = (!el.top.hidden && el.top.querySelector(".play-top-poster")) || el.list.querySelector(".play-tile, .play-card button");
    if (first) first.focus({ preventScroll: true });
  } }, "Suggestions updated", h("span", { "aria-hidden": "true", text: " \u00b7 " }), h("strong", { text: "Show" }));
  (el.filters.closest(".project-top") || el.filters).append(el.fresh);
  new ResizeObserver(function () { if (state.fitPop) state.fitPop(); }).observe(el.filters.closest(".project-top") || el.filters);
  document.addEventListener("focusin", function (e) { if (state.closePop && !state.popWrap.contains(e.target)) state.closePop(); });
  addEventListener("popstate", function () {
    var link = linkOf(location.hash.slice(1));
    loadFilters(hashToFilters(location.hash.slice(1)));
    store.set("f:", filtersToHash(state.filters)).catch(function () {});
    state.search = null;
    state.shown = PAGE;
    renderFilters();
    renderList();
    if (state.browse && browseKey() !== state.browsed) {
      busy(true);
      build();
    }
    openLink(link);
  });

  function linkOf(text) {
    var p = new URLSearchParams(text);
    var game = p.get("game"), itch = (p.get("itch") || "").replace(/\/$/, "");
    if (game && /^\d{1,10}$/.test(game)) return { game: +game };
    if (/^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9_-]+$/.test(itch)) return { itch: itch };
    return null;
  }

  function openLink(link) {
    if (!link) return;
    var id = link.game != null ? String(link.game) : "itch:" + link.itch;
    if (detailBox.open && detailBox.dataset.id === id) return;
    if (link.game != null) {
      db.details(link.game).then(function (g) { openDetail(state.rows.filter(function (r) { return r.id === g.id; })[0] || rowOf(g)); }, function () {});
      return;
    }
    var known = (state.itch && state.itch.seen.get(link.itch)) || (state.ilog[link.itch] ? Object.assign({ url: link.itch }, state.ilog[link.itch]) : null);
    openItch(known || { url: link.itch, title: "", price: null });
  }

  function linkHash(base) {
    var id = detailBox.open ? detailBox.dataset.id || "" : "";
    var extra = /^itch:/.test(id) ? "itch=" + encodeURIComponent(id.slice(5)) : /^\d+$/.test(id) ? "game=" + id : "";
    return [base, extra].filter(Boolean).join("&");
  }

  function syncLink() {
    var text = linkHash(filtersToHash(state.filters));
    if (text !== location.hash.slice(1)) history.replaceState(history.state, "", location.pathname + location.search + (text ? "#" + text : ""));
  }

  function copyLink(param, title) {
    var url = location.origin + location.pathname + "#" + param;
    var timer = 0;
    var label = h("span", { "aria-live": "polite", text: "Copy link" });
    var done = function (text) {
      label.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(function () { label.textContent = "Copy link"; }, 2000);
    };
    return h("button", { type: "button", class: "watch-ghost watch-export-btn play-copy-link", "data-k": "copy", "aria-label": "Copy link to " + (title || "this game"), onclick: function () {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { navigator.share({ title: title || "", url: url }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { done("Link copied"); }, function () { done("Couldn't copy"); });
    } }, icon(ICONS.link), label);
  }

  function idOf(r) { return r.url ? "itch:" + r.url : String(r.id); }

  function wallKey() { return filtersToHash(state.filters); }

  function freezeSeen(r) {
    var view = state.filters.view;
    if (state.search || (view !== "all" && view !== "itch") || !state.drawn) return;
    var deep = Math.max(state.seenMax || 0, scrollY + innerHeight);
    var n = 0;
    el.list.querySelectorAll(".play-tile, .play-card").forEach(function (c) { if (c.getBoundingClientRect().top + scrollY < deep) n += 1; });
    var f = state.frozen && state.frozen.key === wallKey() ? state.frozen : { key: wallKey(), rows: [], marked: new Set() };
    f.rows = state.drawn.slice(0, Math.max(n, f.rows.length));
    if (r) f.marked.add(idOf(r));
    state.frozen = f;
  }

  function thaw(rows) {
    var f = state.frozen;
    if (!f) return rows;
    var out = C.freeze(f.rows, rows, idOf);
    el.fresh.hidden = !out.changed;
    return out.rows;
  }

  function markOf(cur) { return cur.no ? "Not interested" : MARK_NAMES[cur.status] || (cur.more ? "More like this" : ""); }

  function dress(cell, r, cur) {
    var mark = markOf(cur || {});
    var btn = cell.querySelector(".play-tile");
    if (!btn.hasAttribute("data-label")) btn.setAttribute("data-label", btn.getAttribute("aria-label") || "");
    btn.setAttribute("aria-label", btn.getAttribute("data-label") + (mark ? ". " + mark : ""));
    cell.classList.toggle("play-marked", !!mark && !!state.frozen && state.frozen.marked.has(idOf(r)));
    var old = cell.querySelector(".play-mark");
    if (old && (!mark || old.textContent !== mark)) { old.remove(); old = null; }
    if (mark && !old) cell.insertBefore(h("span", { class: "play-mark", "aria-hidden": "true" }, h("span", { text: mark })), btn.nextSibling);
    var sync = quickSync.get(cell.querySelector(".play-quick-wrap"));
    if (sync) sync();
    return cell;
  }

  function quiet() { return !!state.frozen && state.frozen.key === wallKey(); }

  function busy(on) {
    clearTimeout(state.dimTimer);
    el.list.classList.remove("play-dim");
    if (!on) { el.list.removeAttribute("aria-busy"); return; }
    el.list.setAttribute("aria-busy", "true");
    state.dimTimer = setTimeout(function () { if (el.list.getAttribute("aria-busy") === "true") el.list.classList.add("play-dim"); }, 300);
  }

  function setList(kids) {
    var i = 0, cur = el.list.children;
    while (i < kids.length && i < cur.length && cur[i] === kids[i]) i += 1;
    while (el.list.children.length > i) el.list.lastChild.remove();
    for (; i < kids.length; i += 1) el.list.append(kids[i]);
  }

  function anchor() {
    if (!state.frozen || el.list.getBoundingClientRect().top >= 0) return null;
    var hit = Array.prototype.filter.call(el.list.querySelectorAll(".play-tile, .play-card"), function (n) { return n.getBoundingClientRect().bottom > 0; })[0];
    return hit ? { id: hit.getAttribute("data-id"), top: hit.getBoundingClientRect().top } : null;
  }

  function settle(hold) {
    if (!hold || !hold.id) return;
    var same = el.list.querySelector('[data-id="' + CSS.escape(hold.id) + '"]');
    var d = same ? same.getBoundingClientRect().top - hold.top : 0;
    if (d) scrollBy(0, d);
  }

  function profile(name) { return state.profiles.filter(function (p) { return p.name === name; })[0] || null; }

  function listProfiles() {
    return store.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return String(k).slice(0, 2) === "p:"; }).map(function (k) {
        return store.get(k).then(function (p) {
          if (!p || typeof p !== "object" || !Array.isArray(p.entries)) return null;
          p.name = typeof p.name === "string" && p.name ? p.name : String(k).slice(2);
          p.entries = items(p.entries);
          return p;
        });
      }));
    }).then(function (list) {
      list = list.filter(Boolean);
      return Promise.all(list.map(function (p) { return migrateProfile(p) ? store.set("p:" + p.name, p) : null; })).then(function () {
        return list.sort(function (x, y) { return (x.added || 0) - (y.added || 0); });
      });
    });
  }

  function refresh(quiet) {
    return listProfiles().then(function (list) {
      state.profiles = list.slice(0, 2);
      state.a = list[0] ? list[0].name : null;
      state.b = list[1] ? list[1].name : null;
      return build().then(function () {
        if (quiet !== true) state.profiles.forEach(function (p) { if (!state.matching.has(p.name)) matchProfile(p); });
      });
    });
  }

  function dot(side) { return h("span", { class: "play-dot play-dot-" + side, "aria-hidden": "true" }); }

  function face(p, size) {
    var letter = function () { return h("span", { class: "play-face play-face-letter", style: "--face:" + size + "px", "aria-hidden": "true", text: Array.from(String(p.name || "?"))[0].toUpperCase() }); };
    if (!p.avatar) return letter();
    return h("img", { class: "play-face", src: p.avatar, alt: "", width: String(size), height: String(size), decoding: "async", referrerpolicy: "no-referrer", onerror: function (e) { e.target.replaceWith(letter()); } });
  }

  function sourceBadges(p) {
    var box = h("span", { class: "play-sources" });
    C.sourcesOf(p).filter(function (x) { return x.type === "steam" || x.type === "backloggd"; }).forEach(function (x) {
      var steam = x.type === "steam";
      var who = steam ? x.name : x.user;
      var url = steam ? (x.steamid ? "https://steamcommunity.com/profiles/" + x.steamid + "/" : null) : (x.user ? "https://www.backloggd.com/u/" + encodeURIComponent(x.user) + "/" : null);
      var label = (steam ? "Steam profile" : "Backloggd profile") + (who ? ": " + who : "");
      var mark = brand(steam ? "steam" : "backloggd") || pic(steam ? "import-steam" : "import-backloggd") || x.type.charAt(0);
      box.append(url ? h("a", { class: "play-source", href: url, target: "_blank", rel: "noopener noreferrer", title: label + " (opens in a new tab)", "aria-label": label }, mark)
        : h("button", { type: "button", class: "play-source", title: steam ? "Update your Steam library" : "Update from Backloggd", "aria-label": steam ? "Update your Steam library" : "Update from Backloggd", onclick: function () { if (steam) openSteam(false); else openBackloggd(false); } }, mark));
    });
    return box;
  }

  function renderPeople() {
    el.people.replaceChildren();
    state.profiles.forEach(function (p, i) {
      if (i) el.people.append(h("span", { class: "watch-and", text: "and" }));
      el.people.append(h("span", { class: "watch-person" },
        face(p, 24),
        h("span", { class: "watch-name", text: p.name }),
        sourceBadges(p),
        h("button", { type: "button", class: "watch-x", "aria-label": "Remove " + p.name, title: "Remove " + p.name, onclick: function () { removePerson(p, i); }, text: "×" })));
    });
    var me = state.profiles[0];
    if (state.profiles.length < 2) {
      var has = function (t) { return me && C.sourcesOf(me).some(function (x) { return x.type === t; }); };
      el.people.append(
        h("button", { type: "button", class: "watch-ghost watch-export-btn play-src-btn", "aria-label": has("steam") ? "Update your Steam library" : "Add a Steam library", title: has("steam") ? "Update your Steam library" : "Add a Steam library", onclick: function () { openSteam(false); } }, brand("steam"), h("span", { class: "play-btn-text", text: "Steam" })),
        h("button", { type: "button", class: "watch-ghost watch-export-btn play-src-btn", "aria-label": has("backloggd") ? "Update from Backloggd" : "Add from Backloggd", title: has("backloggd") ? "Update from Backloggd" : "Add from Backloggd", onclick: function () { openBackloggd(false); } }, brand("backloggd"), h("span", { class: "play-btn-text", text: "Backloggd" })));
      if (me) el.people.append(h("button", { type: "button", class: "watch-ghost watch-export-btn play-friend-btn", title: "Add a friend to find games for both of you", "aria-label": "Add a friend", onclick: openFriend }, pic("add", ICONS.added), h("span", { class: "play-btn-text", text: "Friend" })));
    }
    if (state.pickAt == null) state.pickAt = Date.now();
    var since = Date.now() - state.pickAt;
    el.people.append(
      moreMenu(),
      h("button", { type: "button", class: "mtg-go watch-pick" + (since < 2400 ? " play-pick-call" : ""), style: since && since < 2400 ? "animation-delay:" + (800 - since) + "ms" : null, title: state.b ? "Pick for us" : "Pick for me", "aria-label": state.b ? "Pick for us" : "Pick for me", onclick: openWheel }, wheelIcon(), h("span", { class: "play-btn-text", text: state.b ? "Pick for us" : "Pick for me" })));
  }

  function removePerson(p, i) {
    var key = "p:" + p.name;
    store.del(key).then(function () {
      toast("Removed " + p.name + ".", function () {
        if (state.profiles.length >= 2) { say("Two people at most. Remove one first."); return null; }
        return store.set(key, p).then(refresh);
      }, function () { return el.people.querySelector(".watch-x"); });
      return refresh();
    }).then(function () {
      var xs = el.people.querySelectorAll(".watch-x");
      var to = xs[Math.min(i, xs.length - 1)] || el.people.querySelector(".play-src-btn") || el.people.querySelector("button");
      if (to) to.focus();
    }, function () { note(NOTES.failed); });
  }

  function openFriend() {
    dialog.replaceChildren(dialogHead("Add a friend"),
      h("p", { class: "watch-meta", text: "Bring in your friend's games. The wall then shows what fits both of you." }),
      h("div", { class: "watch-row" },
        h("button", { type: "button", class: "mtg-go", onclick: function () { openSteam(true); } }, brand("steam"), "Their Steam library"),
        h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { openBackloggd(true); } }, pic("import-backloggd", ICONS.upload), "Their Backloggd")));
    if (!dialog.open) dialog.showModal();
    dialog.querySelector(".mtg-go").focus();
  }

  function samePrompt() {
    var a = state.profiles[0], b = state.profiles[1];
    if (!a || !b || state.mergeAnswers[pairKey()]) return null;
    var ta = C.sourcesOf(a).map(function (x) { return x.type; }), tb = C.sourcesOf(b).map(function (x) { return x.type; });
    if (ta.length !== 1 || tb.length !== 1 || ta[0] === tb[0] || ta.concat(tb).some(function (t) { return t !== "steam" && t !== "backloggd"; })) return null;
    var steamOne = ta[0] === "steam" ? a : b, other = steamOne === a ? b : a;
    return h("div", { class: "play-same", role: "group", "aria-label": "Same person?" },
      h("span", { text: "Are " + a.name + " and " + b.name + " the same person?" }),
      h("button", { type: "button", class: "mtg-go", onclick: function () {
        var merged = C.mergeProfiles(steamOne, other);
        merged.name = steamOne.name;
        merged.added = Math.min(a.added || 0, b.added || 0);
        say("Merged " + other.name + " into " + steamOne.name + ".");
        store.del("p:" + other.name).then(function () { return store.set("p:" + merged.name, merged); }).then(refresh);
      }, text: "Merge" }),
      h("button", { type: "button", class: "watch-ghost", onclick: function () {
        var key = pairKey();
        save("m:", function (all) { all = obj(all); all[key] = "keep"; return all; }).then(build);
      }, text: "No, keep two" }));
  }

  function dialogHead(title) {
    delete dialog.dataset.brand;
    return h("div", { class: "watch-trailer-head" }, h("strong", { id: "PlayDialogTitle", text: title }), h("button", { type: "button", class: "watch-ghost", onclick: function () { dialog.close(); }, text: "Close" }));
  }

  function field(label, input) {
    return h("label", { class: "watch-check play-field" }, h("span", { text: label }), input);
  }

  function takenNames() { return state.profiles.map(function (x) { return x.name; }); }

  function nextName() { return profile("You") ? C.freeName(takenNames(), "Friend") : "You"; }

  function importCtx(friend) {
    var person = friend ? state.profiles[1] : state.profiles[0];
    return { dialog: dialog, h: h, field: field, say: say, nextName: function () { return person ? person.name : friend ? C.freeName(takenNames(), "Friend") : "You"; }, addProfile: function (p) { return addSource(p, friend); }, profiles: state.profiles, target: { name: person ? person.name : null, isFriend: !!friend }, workerBase: IGDB_BASE, core: C, icon: function (n) { return window.PlayIcons ? window.PlayIcons.el(n) : null; } };
  }

  function openSteam(friend) { dialog.dataset.brand = "steam"; window.PlayImport.openSteam(importCtx(friend === true)); }

  function openBackloggd(friend) { dialog.dataset.brand = "backloggd"; window.PlayImport.openBackloggd(importCtx(friend === true)); }

  new MutationObserver(function () {
    var t = dialog.querySelector("#PlayDialogTitle");
    if (!dialog.dataset.brand || !t || t.hasAttribute("data-branded")) return;
    t.setAttribute("data-branded", "");
    var mark = brand(dialog.dataset.brand);
    if (mark) t.prepend(mark);
  }).observe(dialog, { childList: true, subtree: true });

  function addSource(p, friend) {
    var person = (p.steamid && state.profiles.filter(function (x) { return C.sourcesOf(x).some(function (s) { return s.type === "steam" && s.steamid === p.steamid; }); })[0]) || (friend ? state.profiles[1] : state.profiles[0]);
    if (!person) {
      if (friend && state.profiles.length !== 1) { say("Add your own games first."); return Promise.reject(new Error("order")); }
      p.sources = C.sourcesOf(p);
      if (!p.name || profile(p.name)) p.name = C.freeName(takenNames(), p.name || (friend ? "Friend" : "You"));
      return addProfile(p);
    }
    var merged = C.mergeProfiles(person, p);
    merged.name = person.name;
    merged.added = person.added;
    merged.ids = "igdb";
    say("Added " + p.entries.length + " games to " + person.name + ".");
    return store.set("p:" + person.name, merged).then(refresh);
  }

  function moreMenu() {
    var trigger = h("button", { type: "button", class: "watch-ghost watch-export-btn play-more-btn", "aria-expanded": "false", "aria-controls": "PlayMore", title: "Settings and data", "aria-label": "Settings" }, icon("M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1M15 4.5v4M9 10v4M17 15.5v4"), h("span", { class: "play-more-label", text: "Settings" }));
    var msg = h("p", { class: "watch-meta play-more-msg", role: "status" });
    var setOpen;
    var wipe = h("button", { type: "button", class: "watch-opt play-more-opt play-wipe", onclick: function () {
      if (!wipe.hasAttribute("data-armed")) {
        wipe.setAttribute("data-armed", "");
        wipe.lastChild.textContent = "Press again to delete";
        msg.textContent = "Removes every person, list and filter saved in this browser. This can't be undone.";
        return;
      }
      store.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return /^([pwshlfckxnmo]|log|ilog):/.test(k); }).map(function (k) { return store.del(k); })); }).then(function () { location.reload(); });
    } }, icon(ICONS.cross), h("span", { text: "Clear all saved data" }));
    var row = function (k, name, desc) {
      return h("button", { type: "button", class: "watch-opt play-set", role: "switch", "aria-checked": String(opt(k)), "data-set": k, onclick: function (e) {
        var on = !opt(k);
        e.currentTarget.setAttribute("aria-checked", String(on));
        setOpt(k, on);
        msg.textContent = "";
      } }, h("span", { class: "play-set-text" }, h("span", { class: "play-set-name", text: name }), h("span", { class: "play-set-desc", text: desc })), h("span", { class: "play-switch", "aria-hidden": "true" }));
    };
    var reset = h("button", { type: "button", class: "watch-more-text play-set-reset", onclick: function () { resetSettings(); }, text: "Reset" });
    var panel = h("div", { class: "watch-pop watch-pop-right play-more-pop", id: "PlayMore", hidden: true },
      h("div", { class: "play-set-head" }, h("strong", { text: "Settings" }), reset));
    var resetTimer = null;
    function disarmReset() {
      clearTimeout(resetTimer);
      reset.removeAttribute("data-armed");
      reset.textContent = "Reset";
    }
    reset.addEventListener("blur", disarmReset);
    function resetSettings() {
      if (!reset.hasAttribute("data-armed")) {
        reset.setAttribute("data-armed", "");
        reset.textContent = "Press again to reset";
        clearTimeout(resetTimer);
        resetTimer = setTimeout(disarmReset, 4000);
        return;
      }
      disarmReset();
      state.opts = {};
      try { localStorage.removeItem("play-settings"); localStorage.removeItem("play-itch"); } catch (err) {}
      panel.querySelectorAll("[data-set]").forEach(function (b) { b.setAttribute("aria-checked", String(opt(b.getAttribute("data-set")))); });
      setOpt("prices", opt("prices"));
      msg.textContent = "Settings are back to their defaults.";
    }
    SETTINGS.forEach(function (g) {
      var box = h("div", { class: "play-set-group", role: "group", "aria-labelledby": "PlaySet-" + g[0] }, h("span", { class: "watch-label play-set-title", id: "PlaySet-" + g[0], text: g[1] }));
      g[2].forEach(function (x) { box.append(row(x[0], x[1], x[2])); });
      panel.append(box);
    });
    panel.append(h("div", { class: "play-set-group play-more-opts", role: "group", "aria-labelledby": "PlaySet-data" },
        h("span", { class: "watch-label play-set-title", id: "PlaySet-data", text: "Data" }),
        h("button", { type: "button", class: "watch-opt play-more-opt", onclick: function () {
          if (!state.profiles.length && !state.lib.length && !state.series.size) { msg.textContent = "Nothing to export yet. Add a Steam library or Backloggd first."; return; }
          Promise.all(["log:", "ilog:", "n:", "x:", "m:", "o:skip"].map(function (k) { return store.get(k); })).then(function (got) {
            download("play-together.json", JSON.stringify({ app: "play-together", v: 2, profiles: state.profiles, log: marksOf(got[0]), ilog: marksOf(got[1]), n: items(got[2]), x: obj(got[3]), m: obj(got[4]), skip: got[5] === true, settings: savedOpts(true) }), "application/json");
            msg.textContent = "Downloaded.";
          }, function () { msg.textContent = "Couldn't read your saved data."; });
        } }, icon(ICONS.download), h("span", { text: "Export my data" })),
        h("button", { type: "button", class: "watch-opt play-more-opt", onclick: function () { setOpen(false); trigger.focus(); fileInput.click(); } }, icon(ICONS.upload), h("span", { text: "Import data file" })),
        wipe),
      msg, h("p", { class: "watch-meta play-more-note", text: "Game data comes from IGDB. Everything you add and every setting stays in this browser." }));
    var wrap = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    setOpen = popover(trigger, panel, wrap, function () {
      var r = trigger.getBoundingClientRect();
      panel.style.setProperty("--pin-top", Math.round(r.bottom + 6) + "px");
      var cw = document.documentElement.clientWidth;
      panel.style.setProperty("--pin-right", Math.max(8, Math.min(Math.round(cw - r.right), cw - panel.offsetWidth - 8)) + "px");
      disarmReset();
      wipe.removeAttribute("data-armed");
      wipe.lastChild.textContent = "Clear all saved data";
      msg.textContent = "";
      panel.querySelector(".play-set").focus();
    });
    return wrap;
  }

  function download(name, text, type) {
    var link = h("a", { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
  }

  function importFile(file) {
    if (!file) return;
    file.text().then(function (text) {
      var body;
      try { body = JSON.parse(text); } catch (e) { say("That file isn't JSON."); return; }
      if (body && body.app === "play-together" && Array.isArray(body.profiles)) return importAll(body);
      var tries = [
        function () { return C.profileFromJson(body); },
        function () { return C.profileFromBackloggd(body, typeof body.user === "string" && body.user.trim() ? body.user.trim().slice(0, 30) : nextName()); },
        function () { return C.profileFromSteam(body, nextName()); }
      ];
      for (var i = 0; i < tries.length; i++) {
        var got = null;
        try { got = tries[i](); } catch (e) {}
        if (got) return i ? addSource(got, false) : addProfile(got);
      }
      say("That file isn't a Steam list, a Backloggd export or a Play Together profile.");
    }).catch(function () {});
  }

  function importAll(body) {
    var byId = function (cur, add) {
      var seen = new Set();
      return items(cur).concat(items(add)).filter(function (x) { if (x.id == null || seen.has(x.id)) return false; seen.add(x.id); return true; });
    };
    var both = function (cur, add) { return Object.assign(marksOf(cur), marksOf(add)); };
    var pairs = function (cur, add) { cur = obj(cur); add = obj(add); Object.keys(add).forEach(function (k) { cur[k] = byId(cur[k], add[k]); }); return cur; };
    var jobs = [["log:", body.log, both], ["ilog:", body.ilog, both], ["n:", body.n, byId], ["x:", body.x, pairs], ["m:", body.m, function (cur, add) { return Object.assign(obj(cur), obj(add)); }]].filter(function (j) { return Array.isArray(j[1]) ? j[1].length : Object.keys(obj(j[1])).length; }).map(function (j) {
      return save(j[0], function (cur) { return j[2](cur, j[1]); });
    });
    if (body.skip === true) jobs.push(save("o:skip", function () { return true; }));
    var opts = obj(body.settings);
    if (Object.keys(opts).length) {
      var o = savedOpts(true);
      Object.keys(opts).forEach(function (k) { if (typeof opts[k] === "boolean") o[k] = opts[k]; });
      try { localStorage.setItem("play-settings", JSON.stringify(o)); } catch (e) { note(state.note = NOTES.settings); }
      applyOpts();
    }
    var people = body.profiles.map(function (p) { try { return C.profileFromJson({ app: "play-together", profile: p }); } catch (e) { return null; } }).filter(Boolean);
    return Promise.all(jobs).then(function () {
      return people.reduce(function (chain, p) { return chain.then(function () { return addProfile(p).catch(function () {}); }); }, Promise.resolve());
    }).then(function () {
      say("Imported " + (people.length === 1 ? "1 person" : people.length + " people") + " and their marks.");
      return refresh();
    });
  }

  function addProfile(p) {
    if (!p.name) p.name = nextName();
    var existing = (p.steamid && state.profiles.filter(function (x) { return x.steamid === p.steamid; })[0]) || profile(p.name);
    if (!existing && state.profiles.length >= 2) { say("Two people at most. Remove one first."); return Promise.reject(new Error("full")); }
    var renamed = existing && existing.name !== p.name ? store.del("p:" + existing.name) : Promise.resolve();
    if (existing) {
      var merged = C.mergeProfiles(existing, p);
      merged.name = p.name;
      merged.added = existing.added;
      merged.ids = "igdb";
      say("Updated " + p.name + " with " + p.entries.length + " games.");
      return renamed.then(function () { return store.set("p:" + merged.name, merged); }).then(refresh);
    }
    p.added = p.added || Date.now();
    p.ids = "igdb";
    if (!p.sources) p.sources = C.sourcesOf(p);
    p.entries.forEach(function (e) {
      if (e.dbId == null && e.rawg != null) e.dbId = e.rawg;
      delete e.rawg;
    });
    say("Added " + p.name + " with " + p.entries.length + " games.");
    return store.set("p:" + p.name, p).then(refresh);
  }

  function unsureKey(p, e) { return p.name + "\n" + C.gameKey(e.title, e.year); }

  function unmatched(p, e) { return e.dbId == null && !e.skip && !state.unsure.has(unsureKey(p, e)); }

  function toMatch(p) {
    var seeds = new Set(C.seedsFor(p.entries).map(function (s) { return C.gameKey(s.title, s.year); }));
    var first = p.entries.filter(function (e) { return seeds.has(C.gameKey(e.title, e.year)); });
    var rest = p.entries.filter(function (e) { return (e.wishlist || (e.owned && !e.played)) && first.indexOf(e) < 0; });
    return first.concat(rest).filter(function (e) { return unmatched(p, e); }).slice(0, 60);
  }

  function matchProfile(p) {
    var todo = toMatch(p);
    var steamIds = p.entries.filter(function (e) { return e.steam && unmatched(p, e); }).map(function (e) { return e.steam; });
    var slugs = p.entries.filter(function (e) { return e.slug && unmatched(p, e) && !e.tried; }).map(function (e) { return e.slug; });
    if ((!todo.length && !steamIds.length && !slugs.length) || state.matching.has(p.name)) return Promise.resolve();
    state.matching.add(p.name);
    var later = function (e) { if (todo.indexOf(e) < 0) state.unsure.add(unsureKey(p, e)); };
    return db.matchSteamMany(steamIds).then(function (found) {
      p.entries.forEach(function (e) {
        if (!e.steam || steamIds.indexOf(e.steam) < 0) return;
        if (!found.has(parseInt(e.steam, 10))) { later(e); return; }
        e.dbId = found.get(parseInt(e.steam, 10));
        if (e.dbId == null) e.skip = true;
      });
      return db.matchSlugMany(slugs);
    }).then(function (bySlug) {
      p.entries.forEach(function (e) {
        if (!e.slug || e.dbId != null || slugs.indexOf(e.slug) < 0) return;
        if (!bySlug.has(e.slug)) { later(e); return; }
        e.dbId = bySlug.get(e.slug);
        e.tried = true;
      });
      todo = toMatch(p);
    }).then(function () { return eachLimited(todo, 2, function (e) {
      var find = e.steam ? db.matchSteam(e.steam, e.title) : e.slug && !e.tried ? db.matchSlug(e.slug).then(function (id) { return id != null ? id : db.match(e.title, e.year); }) : db.match(e.title, e.year);
      return find.then(function (id) {
        if (id === undefined) { state.unsure.add(unsureKey(p, e)); return; }
        e.dbId = id;
        if (id == null) e.skip = true;
      });
    }, function (done, total) { say("Matching " + p.name + "'s games " + done + "/" + total); }); }).then(function () {
      state.matching.delete(p.name);
      return store.set("p:" + p.name, p).then(function () { say(""); return refresh(); });
    }, function (error) {
      state.matching.delete(p.name);
      state.failed = error;
      return store.set("p:" + p.name, p).then(function () {
        fail(error);
        renderList();
      });
    }).catch(function () { note(NOTES.failed); });
  }

  function indexLog() {
    state.lib = C.library(state.profiles, state.log).concat(Object.keys(state.ilog).map(function (url) { return Object.assign({ itch: true, url: url, dbId: null, sides: [] }, state.ilog[url]); }));
    state.libById = new Map(state.lib.filter(function (it) { return it.dbId != null; }).map(function (it) { return [it.dbId, it]; }));
    state.ownedIds = new Set();
    state.profiles.forEach(function (p) { p.entries.forEach(function (e) { if (e.owned && e.dbId != null) state.ownedIds.add(e.dbId); }); });
    state.excluded = new Set(state.lib.filter(function (it) { return it.dbId != null && C.effectOf(it).exclude; }).map(function (it) { return it.dbId; }));
  }

  function logSeeds() {
    return Object.keys(state.log).filter(function (id) { return C.effectOf(state.log[id]).seed > 0; }).length;
  }

  function marks(list) { return new Map(items(list).filter(function (x) { return x.id != null && x.name; }).map(function (x) { return [x.id, x]; })); }

  function pairKey() { return [state.a || "", state.b || ""].sort().join("\n"); }

  function removedIds() { return new Set(items(state.removed[pairKey()]).map(function (x) { return x.id; })); }

  function discoverParams() {
    var f = state.filters;
    var params = { ordering: { rating: "-rating", year: "-released" }[f.sort] || "-added", page_size: "40" };
    var slugs = platformSlugs();
    if (slugs) params.platforms = slugs;
    var need = Array.from(f.tags).filter(function (t) { return t !== "mode:single"; }).sort();
    if (need.length) params.need = need.join("|");
    if (f.yearMin != null) params.from = String(f.yearMin);
    if (f.yearMax != null) params.to = String(f.yearMax);
    return params;
  }

  function browseKey() { return JSON.stringify(discoverParams()); }

  function platformSlugs() {
    var groups = C.PLATFORMS || {};
    return Array.from(state.filters.platforms).reduce(function (out, k) { return out.concat(groups[k] || []); }, []).concat(Array.from(state.filters.slugs)).join(",");
  }

  function build() {
    var token = ++state.build;
    if (!state.frozen) state.shown = PAGE;
    state.more = null;
    el.wheel.hidden = true;
    var a = profile(state.a), b = profile(state.b);
    if (!state.platformList) state.platformList = db.platforms().then(function (list) { state.platformList = list; if (!state.closePop) renderFilters(); return list; }, function () { state.platformList = []; return []; });
    return Promise.all([null, store.get("log:"), store.get("x:"), store.get("n:"), store.get("m:"), store.get("o:skip"), store.get("ilog:")]).then(function (got) {
      if (token !== state.build) return;
      state.skipped = got[5] === true;
      state.mergeAnswers = got[4] && typeof got[4] === "object" ? got[4] : {};
      var ask = samePrompt();
      if (state.sameNode) state.sameNode.remove();
      state.sameNode = ask;
      if (ask) el.seeds.before(ask);
      state.log = marksOf(got[1]);
      state.ilog = marksOf(got[6]);
      state.removed = obj(got[2]);
      state.series = marks(got[3]);
      indexLog();
      state.browse = !a && !logSeeds();
      if (el.taste) el.taste.hidden = state.browse;
      if (state.filters.fits !== "both" && !b) { state.filters.fits = "both"; saveFilters(false); }
      renderPeople();
      renderStart(a);
      if (state.browse) return browse(token);
      return pool(token, a || { name: "You", entries: [] }, b);
    });
  }

  function browse(token) {
    if (!quiet()) { say("Loading games…"); busy(true); }
    el.seeds.hidden = true;
    var params = discoverParams();
    state.browsed = browseKey();
    return db.discover(params, 1).then(function (res) {
      if (token !== state.build) return;
      state.browseEnd = res.pages <= 1;
      state.failed = res.rows.length || Object.keys(params).length > 2 ? null : { kind: "blank" };
      state.errText = null;
      say("");
      state.rows = res.rows.map(function (g) { return Object.assign({}, BLANK, g); });
      el.list.setAttribute("aria-label", "Popular games");
    }, function (error) {
      if (token !== state.build) return;
      state.rows = [];
      state.browsed = null;
      state.failed = error;
      fail(error);
    }).then(function () {
      if (token !== state.build) return;
      busy(false);
      renderFilters();
      renderList();
    });
  }

  function ownSets(a, b) {
    var sets = { a: new Set(), b: new Set(), wishA: new Set(), wishB: new Set() };
    [[a, "a", "wishA"], [b, "b", "wishB"]].forEach(function (side) {
      (side[0] || []).forEach(function (e) {
        if (e.dbId == null || (e.pick && side[1] === "b")) return;
        var want = e.pick && e.owned;
        if (e.owned && !e.played && !want) sets[side[1]].add(e.dbId);
        if (e.wishlist || want) sets[side[2]].add(e.dbId);
      });
    });
    return sets;
  }

  function pool(token, a, b) {
    var gone = removedIds();
    var entA = C.withLog(a.entries, state.log, true), entB = b ? C.withLog(b.entries, state.log, true) : null;
    var usable = function (list) { return C.seedsFor(list.filter(function (e) { return !e.skip && e.dbId != null && !gone.has(e.dbId); })).slice(0, 40); };
    var seedsA = usable(entA), seedsB = b ? usable(entB) : [];
    var negatives = C.negativesFor(entA.concat(entB || []));
    state.seeds = { a: seedsA, b: seedsB };
    var empty = !seedsA.length || (b && !seedsB.length);
    renderSeeds(!empty);
    if (empty) {
      var who = seedsA.length ? b.name : a.name;
      var pending = state.matching.size || [a, b].some(function (p) { return p && toMatch(p).length; });
      var stuck = !pending && [a, b].some(function (p) { return p && p.entries.some(function (e) { return state.unsure.has(unsureKey(p, e)); }); });
      var mine0 = seedsA.length ? entB : entA;
      var hiddenAll = C.seedsFor(mine0.filter(function (e) { return !e.skip && e.dbId != null; }).map(function (e) { return Object.assign({}, e, { no: false }); })).length > 0;
      if (stuck) state.failed = state.failed || { kind: "empty" };
      say(pending ? "Matching games…" : stuck ? "Couldn't match " + who + "'s games right now." : hiddenAll ? "All of " + who + "'s loved games are hidden or removed from Tuned by. Add a game you love to start." : (who === "You" ? "You have" : who + " has") + " no loved or long-played games matched yet. Add a game you love to start.");
      if (!pending && !stuck && !state.noSeeds) {
        state.noSeeds = true;
        renderStart(a);
      }
      busy(false);
      state.rows = [];
      renderFilters();
      renderList();
      return Promise.resolve();
    }
    if (!logSeeds()) state.noSeeds = false;
    var ids = Array.from(new Set(seedsA.concat(seedsB).map(function (s) { return s.dbId; })));
    var mine = function (list) { return (list || []).filter(function (e) { return e.dbId != null && !gone.has(e.dbId) && (e.played || e.rating != null || e.loved || e.more); }); };
    var mineA = mine(entA), mineB = mine(entB);
    if (!quiet()) { say("Finding games…"); busy(true); }
    return Promise.all([db.candidates(ids, negatives.map(function (n) { return n.dbId; })), db.features(mineA.concat(mineB).map(function (e) { return e.dbId; })).catch(function () { return new Map(); })]).then(function (got) {
      if (token !== state.build) return;
      var found = got[0], tasteA = C.tasteProfile(mineA, got[1]), tasteB = b ? C.tasteProfile(mineB, got[1]) : null;
      state.taste = [tasteA, tasteB].filter(Boolean);
      var exclude = C.excludeFor(entA, entB);
      mineA.concat(mineB).forEach(function (e) {
        var ft = e.played && got[1].get(e.dbId);
        if (ft && ft.family) ft.family.forEach(function (id) { exclude.add("db:" + id); });
      });
      var dislikes = { ids: state.excluded, series: new Set(state.series.keys()) };
      state.exclude = exclude;
      state.own = ownSets(entA, entB);
      var rows = C.score({ seedsA: seedsA, seedsB: seedsB, games: found.games, similar: found.similar, exclude: exclude, own: state.own, dislikes: dislikes, negatives: negatives, tasteA: tasteA, tasteB: tasteB });
      state.rows = C.capPerSeed(C.collapseSeries(rows.filter(function (r) { return r.title; })));
      state.seedGames = found.games;
      el.list.setAttribute("aria-label", b ? "Games for both of you" : "Games for you");
      state.failed = null;
      state.errText = null;
      say("");
    }, function (error) {
      if (token !== state.build) return;
      state.rows = [];
      state.failed = error;
      fail(error);
    }).then(function () {
      if (token !== state.build) return;
      renderSeeds();
      busy(false);
      renderFilters();
      renderList();
    });
  }

  function gameSearch(label, onPick, blockKnown) {
    var input = h("input", { type: "search", class: "watch-genre-search", placeholder: label, "aria-label": label, autocomplete: "off", spellcheck: "false", enterkeyhint: "search" });
    var msg = h("p", { class: "watch-meta play-results-msg", role: "status" });
    var list = h("div", { class: "play-results", role: "group", "aria-label": "Search results" });
    var timer = 0, mine = 0;
    function clear() { mine++; input.value = ""; msg.textContent = ""; list.replaceChildren(); }
    function run() {
      var q = input.value.trim();
      var token = ++mine;
      if (q.length < 2) { msg.textContent = ""; list.replaceChildren(); return; }
      msg.textContent = "Searching…";
      db.search(q).then(function (games) {
        if (token !== mine) return;
        var known = new Set(blockKnown ? Object.keys(state.log).filter(function (id) { return C.effectOf(state.log[id]).seed > 0; }).map(Number) : []);
        games = games.filter(function (g) { return g.title; }).slice(0, 8);
        msg.textContent = games.length ? "" : "No games found for “" + q + "”.";
        list.replaceChildren();
        games.forEach(function (g) {
          var have = known.has(g.id);
          list.append(h("button", { type: "button", class: "watch-opt play-result", "aria-disabled": have ? "true" : null, onclick: function () {
            if (have) return;
            onPick(g);
            clear();
            input.focus();
          } },
          g.cover ? h("img", { src: g.cover, alt: "", width: "30", height: "40", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.replaceWith(h("span", { class: "play-result-art" })); } }) : h("span", { class: "play-result-art" }),
          h("span", { class: "play-result-name", text: g.title }),
          h("span", { class: "watch-year", text: have ? "added" : g.year ? String(g.year) : "" })));
        });
      }, function (error) {
        if (token !== mine) return;
        list.replaceChildren();
        msg.textContent = errorText(error);
      });
    }
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 300); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); run(); }
      if (e.key === "ArrowDown" && list.firstChild) { e.preventDefault(); e.stopPropagation(); list.firstChild.focus(); }
      var box = e.key === "Escape" && input.closest("dialog");
      if (box) { e.preventDefault(); box.close(); }
    });
    list.addEventListener("keydown", function (e) {
      if (["ArrowDown", "ArrowUp"].indexOf(e.key) < 0) return;
      var items = Array.from(list.children);
      var i = items.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      e.stopPropagation();
      var next = items[i + (e.key === "ArrowDown" ? 1 : -1)];
      (next || (e.key === "ArrowUp" ? input : items[i])).focus();
    });
    return { input: input, node: h("div", { class: "play-search" }, input, msg, list) };
  }

  function addLoved(g) {
    var jobs = [writeLog(g, { more: true, no: false })];
    var key = pairKey();
    if (items(state.removed[key]).some(function (x) { return x.id === g.id; })) {
      jobs.push(save("x:", function (all) { all = obj(all); all[key] = items(all[key]).filter(function (x) { return x.id !== g.id; }); return all; }));
    }
    state.undo = null;
    if (el.seeds.contains(document.activeElement)) state.seedFocus = "add";
    say("Added " + g.title + ". Reranking…");
    return Promise.all(jobs).then(build);
  }

  var picker = null;

  function loved(id) { return C.effectOf(state.log[id]).seed > 0; }

  function renderStart(a) {
    var show = state.startOn = !state.skipped && (state.picking || ((!a || !!state.noSeeds) && logSeeds() < 3));
    if (!show) {
      if (!el.start.hidden && el.start.contains(document.activeElement)) state.seedFocus = "add";
      el.start.hidden = true;
      return;
    }
    state.picking = true;
    if (!picker) picker = startPicker();
    picker.paint();
    el.start.hidden = state.filters.view !== "all" || !!state.search;
  }

  function skipStart() {
    state.skipped = true;
    el.start.hidden = true;
    save("o:skip", function () { return true; }).then(build).then(function () {
      if (document.activeElement && document.activeElement !== document.body) return;
      var next = el.filters.querySelector("button");
      if (next) next.focus();
    });
  }

  function startPicker() {
    var page = 0, busy = false, games = [];
    var note = h("p", { class: "watch-meta play-start-note", id: "PlayStartNote", role: "status" });
    var grid = h("div", { class: "play-picks", role: "group", "aria-label": "Popular games", "aria-describedby": "PlayStartNote" });
    var search = gameSearch("Search for a game you love", addLoved, true);
    var searchBox = h("div", { class: "play-start-search", id: "PlayStartSearch", hidden: true }, search.node);
    var searchBtn = h("button", { type: "button", class: "watch-icon", "aria-label": "Search for a game", title: "Search for a game", "aria-expanded": "false", "aria-controls": "PlayStartSearch", onclick: function () {
      var open = searchBox.hidden;
      searchBox.hidden = !open;
      searchBtn.setAttribute("aria-expanded", String(open));
      if (open) search.input.focus();
    } }, icon(ICONS.search));
    var other = h("button", { type: "button", class: "watch-ghost", onclick: function () { load(page + 1); }, text: "Show other games" });
    var done = h("button", { type: "button", class: "watch-ghost", onclick: skipStart, text: "Skip" });
    el.start.append(
      h("div", { class: "play-start-head" },
        h("h2", { class: "play-start-title", text: "Pick games you love" }), note,
        h("div", { class: "play-start-tools" }, searchBtn, other, done)),
      searchBox, grid,
      h("p", { class: "watch-meta play-start-alt", text: "Or bring your Steam library or Backloggd from the buttons above." }));
    function toggle(g) {
      if (loved(g.id)) { say("Removed " + g.title + "."); writeLog(g, { more: false }).then(build); }
      else addLoved(g);
      paint();
    }
    function load(n) {
      if (busy) return;
      busy = true;
      other.setAttribute("aria-disabled", "true");
      db.discover({ ordering: "-added", page_size: "24" }, n).then(function (res) {
        if (!res.rows.length && n > 1) { busy = false; load(1); return; }
        page = n;
        games = res.rows.filter(function (g) { return g.title; });
        for (var i = games.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = games[i]; games[i] = games[j]; games[j] = t; }
        var keep = grid.contains(document.activeElement);
        grid.replaceChildren.apply(grid, games.map(function (g) {
          return h("button", { type: "button", class: "play-pick", "data-id": String(g.id), "aria-pressed": "false", "aria-label": g.title + (g.year ? ", " + g.year : ""), title: g.title, onclick: function () { toggle(g); } },
            coverImg(g), h("span", { class: "play-pick-mark", "aria-hidden": "true" }, icon(ICONS.check)));
        }));
        if (keep && grid.firstChild) grid.firstChild.focus();
        paint();
      }, function (error) { note.textContent = errorText(error); }).then(function () {
        busy = false;
        other.removeAttribute("aria-disabled");
      });
    }
    function paint() {
      var count = logSeeds();
      note.textContent = count ? count + " picked. The wall already follows them" + (count < 3 ? "; 3 or more works best." : ". Pick as many as you like, then Done.") : "Pick at least 3. Click covers to tune the wall.";
      done.textContent = count >= 3 ? "Done" : "Skip";
      done.classList.toggle("mtg-go", count >= 3);
      grid.querySelectorAll(".play-pick").forEach(function (b) { b.setAttribute("aria-pressed", String(loved(+b.getAttribute("data-id")))); });
    }
    load(1);
    return { paint: paint };
  }

  function seedList() {
    var map = new Map();
    function add(s, who) {
      var item = map.get(s.dbId) || { id: s.dbId, title: s.title || "", owners: new Set(), pick: false, steam: s.steam || null, icon: s.icon || null };
      if (s.pick) item.pick = true;
      else item.owners.add(who);
      map.set(s.dbId, item);
    }
    state.seeds.a.filter(function (s) { return s.pick; }).forEach(function (s) { add(s, "a"); });
    var a = state.seeds.a.filter(function (s) { return !s.pick; }), b = state.seeds.b.filter(function (s) { return !s.pick; });
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i]) add(a[i], "a");
      if (b[i]) add(b[i], "b");
    }
    return Array.from(map.values());
  }

  function ownerMark(side) {
    var p = side === "a" ? state.profiles[0] : side === "b" ? state.profiles[1] : null;
    return p && p.avatar ? face(p, 16) : dot(side);
  }

  function seedArt(item) {
    var g = state.seedGames.get(item.id);
    var src = item.icon && item.steam ? "https://media.steampowered.com/steamcommunity/public/images/apps/" + item.steam + "/" + item.icon + ".jpg" : g && g.cover ? g.cover.replace("/t_cover_big_2x/", "/t_cover_small/") : null;
    if (!src) return null;
    return h("img", { class: "play-seed-art" + (item.icon ? " play-seed-icon" : ""), src: src, alt: "", width: "20", height: item.icon ? "20" : "27", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } });
  }

  function sideOf(item) { return item.pick || item.owners.size === 2 ? "both" : item.owners.has("a") ? "a" : "b"; }

  function ownerText(item) {
    var side = sideOf(item);
    if (item.pick) return "added here";
    return side === "both" ? "from both of you" : "from " + (side === "a" ? state.a : state.b);
  }

  function removeSeed(item, index) {
    var key = pairKey();
    var jobs = [], restore = [];
    var rec = state.log[item.id];
    if (item.pick && rec && rec.more) {
      jobs.push(writeLog({ id: item.id }, { more: false }));
      restore.push(function () { return writeLog({ id: item.id }, { more: true }); });
    } else {
      var drop = function (all) { all = obj(all); all[key] = items(all[key]).filter(function (x) { return x.id !== item.id; }); return all; };
      jobs.push(save("x:", function (all) { all = drop(all); all[key].push({ id: item.id, title: item.title }); return all; }));
      restore.push(function () { return save("x:", drop); });
    }
    state.undo = { title: item.title, run: function () { return Promise.all(restore.map(function (f) { return f(); })); } };
    state.seedFocus = index;
    Promise.all(jobs).then(build);
  }

  function renderSeeds(later) {
    el.seeds.hidden = false;
    var two = !!state.b;
    var all = seedList();
    var shown = all;
    el.seeds.classList.toggle("play-seeds-open", !!state.allSeeds);

    var list = h("ul", { class: "play-seed-list", "aria-labelledby": "PlaySeedsLabel" });
    shown.forEach(function (item, i) {
      var side = sideOf(item);
      var note = two || item.pick ? ownerText(item) : "";
      list.append(h("li", { class: "play-seed", title: item.title + (note ? " (" + note + ")" : "") },
        two ? ownerMark(side) : null,
        seedArt(item),
        h("span", { class: "play-seed-name", text: item.title }),
        note ? h("span", { class: "sr-only", text: ", " + note }) : null,
        h("button", { type: "button", class: "play-seed-x", "aria-label": "Remove " + item.title, onclick: function () { removeSeed(item, i); }, text: "×" })));
    });
    var more = all.length > SEEDS_SHOWN ? h("button", { type: "button", class: "watch-more-text", "aria-expanded": String(state.allSeeds), onclick: function () {
      state.allSeeds = !state.allSeeds;
      state.seedFocus = "more";
      renderSeeds();
    }, text: state.allSeeds ? "Show fewer" : "Show all " + all.length }) : null;
    var addWrap = !state.startOn ? h("div", { class: "play-seeds-add" }, gameSearch("Add a game you love", addLoved, true).node) : null;
    var cap = all.length >= 40 ? h("p", { class: "watch-meta", text: "Up to 40 games steer suggestions, newest picks first. Library > More like this lists every pick." }) : null;
    var undo = state.undo ? h("span", { class: "play-undo" }, h("span", { class: "watch-meta", text: "Removed " + state.undo.title + "." }), h("button", { type: "button", class: "watch-more-text", onclick: function () {
      var u = state.undo;
      state.undo = null;
      state.seedFocus = "add";
      u.run().then(build);
    }, text: "Undo" })) : null;
    paintStack(all);
    el.seeds.replaceChildren.apply(el.seeds, [h("p", { class: "play-seeds-head", id: "PlaySeedsLabel" }, h("strong", { text: "Tuned by" }), h("span", { class: "watch-meta", text: "These games steer your suggestions. Remove one with \u00d7 or add one below." })), shown.length ? list : h("span", { class: "watch-meta", text: state.matching.size || state.profiles.some(function (p) { return toMatch(p).length; }) ? "Matching games…" : "Nothing yet." }), more, cap, addWrap, undo].filter(Boolean));
    if (later) return;
    var want = state.seedFocus;
    state.seedFocus = null;
    if (want == null) return;
    var xs = el.seeds.querySelectorAll(".play-seed-x");
    var target = want === "more" ? more : want === "add" ? el.seeds.querySelector(".play-seeds-add input") : xs[want] || xs[want - 1];
    target = target || el.seeds.querySelector(".play-seeds-add input") || el.seeds.querySelector("button");
    if (target && !el.seedPop.hidden) target.focus();
  }

  function paintStack(all) {
    var arts = all.slice(0, 3).map(seedArt).filter(Boolean);
    el.stack.replaceChildren.apply(el.stack, arts.length ? arts : [pic("suggestions", ICONS.match)]);
    el.stack.append(h("span", { class: "play-stack-n", text: String(all.length) }));
    el.stack.setAttribute("aria-label", "Tuned by " + all.length + (all.length === 1 ? " game" : " games"));
  }

  function popover(trigger, panel, wrap, onOpen) {
    function fit() { panel.style.setProperty("--pop-top", Math.round(panel.getBoundingClientRect().top) + "px"); }
    function setOpen(open) {
      if (open && state.closePop) state.closePop();
      panel.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
      state.closePop = open ? function () { setOpen(false); } : null;
      state.popWrap = open ? wrap : null;
      state.fitPop = open ? fit : null;
      if (open) {
        onOpen();
        fit();
      }
    }
    trigger.addEventListener("click", function () { setOpen(panel.hidden); });
    wrap.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || panel.hidden) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      trigger.focus();
    });
    panel.addEventListener("keydown", function (e) {
      if (["ArrowDown", "ArrowUp"].indexOf(e.key) < 0) return;
      var list = Array.from(panel.querySelectorAll(".watch-opt"));
      var i = list.indexOf(document.activeElement);
      if (i < 0 || e.defaultPrevented) return;
      e.preventDefault();
      var next = list[i + (e.key === "ArrowDown" ? 1 : -1)];
      if (next) next.focus();
    });
    return setOpen;
  }

  function chips(label, options, isOn, toggle) {
    var group = h("div", { class: "mtg-chips watch-tabs", role: "group", "aria-label": label });
    options.forEach(function (o) {
      var glyph = o[4] && o[4].indexOf("brand:") === 0 ? platMark(o[4].slice(6)) : o[4] ? pic(o[4], o[2]) : o[2] ? icon(o[2]) : null;
      var tint = o[4] && o[4].indexOf("brand:") === 0 ? " play-brand-" + o[4].slice(6) : "";
      group.append(h("button", { type: "button", class: glyph ? "watch-tab-icon" + tint : null, "aria-pressed": String(isOn(o[0])), onclick: function () {
        if (toggle(o[0]) === false) return;
        renderFilters();
        changed();
      } }, glyph, o[1], o[3] != null ? " " : null, o[3] != null ? h("span", { class: "watch-tab-n", text: String(o[3]) }) : null));
    });
    return group;
  }

  function labelled(label, node) {
    return h("div", { class: "play-filter" }, h("span", { class: "watch-label", "aria-hidden": "true", text: label }), node);
  }

  var lastPush = 0;

  function saveFilters(push) {
    var text = filtersToHash(state.filters);
    store.set("f:", text).catch(function () {});
    text = linkHash(text);
    if (text === location.hash.slice(1)) return;
    var url = location.pathname + location.search + (text ? "#" + text : "");
    if (push && Date.now() - lastPush > 800) history.pushState(null, "", url);
    else history.replaceState(null, "", url);
    lastPush = Date.now();
  }

  function activeChips() {
    var f = state.filters;
    var box = h("div", { class: "play-active", role: "group", "aria-label": "Changed filters" });
    var chip = function (glyph, text, reset) {
      box.append(h("button", { type: "button", class: "watch-chip play-chip-set", "aria-label": "Reset " + text, title: "Reset " + text, onclick: function () { reset(); changed(); renderFilters(); renderList(); } }, glyph, h("span", { text: text }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "\u00d7" })));
    };
    if (state.b && f.fits && f.fits !== "both") chip(null, "Fits: " + (f.fits === "a" ? state.a : state.b), function () { f.fits = "both"; });
    PLATFORM_NAMES.forEach(function (p) { if (f.platforms.has(p[0])) chip(platMark(QUICK_BRANDS[p[0]]), p[1], function () { f.platforms.delete(p[0]); }); });
    var list = Array.isArray(state.platformList) ? state.platformList : [];
    f.slugs.forEach(function (sl) { var pl = list.filter(function (x) { return x.slug === sl; })[0]; chip(null, pl ? pl.abbr || pl.name : sl, function () { f.slugs.delete(sl); }); });
    if (f.yearMin != null || f.yearMax != null) box.append(h("div", { class: "watch-chip play-chip-set play-chip-range" }, pic("sort-new", ICONS.calendar),
      range("Year", 1990, new Date().getFullYear(), 1, ["yearMin", "yearMax"], function (v, atLo) { return atLo ? "Any" : String(v); }, true),
      h("button", { type: "button", class: "watch-chip-x", "aria-label": "Reset year", title: "Reset year", onclick: function () { f.yearMin = null; f.yearMax = null; changed(); renderFilters(); renderList(); } }, "\u00d7")));
    if (f.hideOwned && hasOwned()) chip(pic("library", ICONS.match), "Hiding owned", function () { f.hideOwned = false; });
    if (f.hideWish && !state.browse) chip(pic("wishlist", ICONS.match), "Hiding want to play", function () { f.hideWish = false; });
    if (opt("prices")) {
      if (f.priceMin != null || f.priceMax != null) chip(null, f.priceMax === 0 ? "Free" : priceFmt(f.priceMin || 0) + " – " + (f.priceMax == null ? "any" : priceFmt(f.priceMax)), function () { f.priceMin = null; f.priceMax = null; });
      if (f.sale) chip(null, "On sale", function () { f.sale = false; });
      if (f.minDiscount) chip(null, f.minDiscount + "%+ off", function () { f.minDiscount = null; });
    }
    if (f.sort && f.sort !== "match") chip(pic("sort", ICONS.match), { rating: "Top rated", year: "Newest" }[f.sort] || f.sort, function () { f.sort = "match"; });
    box.hidden = !box.children.length;
    return box;
  }

  function hasOwned() { return !state.browse && state.profiles.some(function (p) { return p.entries.some(function (e) { return e.owned; }); }); }

  function changed(push) {
    state.shown = PAGE;
    var oldActive = el.filters.querySelector(".play-active");
    if (oldActive && !oldActive.contains(document.activeElement)) oldActive.replaceWith(activeChips());
    (state.ddPaint || []).forEach(function (p) { p(); });
    saveFilters(push !== false);
    clearTimeout(state.rebuild);
    if (state.browse && browseKey() !== state.browsed) state.rebuild = setTimeout(function () { if (browseKey() !== state.browsed) build(); }, 400);
    renderList();
  }

  function focusKey(node) {
    var group = node.closest("[role=group]");
    return { group: group && group.getAttribute("aria-label"), i: group ? Array.from(group.querySelectorAll("button")).indexOf(node) : -1, label: node.getAttribute("aria-label") || node.textContent };
  }

  function refocus(key) {
    var node = null;
    if (key.group) {
      var group = Array.from(el.filters.querySelectorAll("[role=group]")).concat(Array.from(el.below.querySelectorAll("[role=group]"))).filter(function (g) { return g.getAttribute("aria-label") === key.group; })[0];
      node = group && group.querySelectorAll("button")[key.i];
    }
    if (!node) node = Array.from(el.filters.querySelectorAll("button")).concat(Array.from(el.below.querySelectorAll("button"))).filter(function (b) { return (b.getAttribute("aria-label") || b.textContent) === key.label; })[0];
    if (node) node.focus();
  }

  function renderFilters() {
    var f = state.filters;
    var active = document.activeElement;
    var key = active && inZone(active) && active.tagName === "BUTTON" ? focusKey(active) : null;
    var reopen = state.closePop && el.filters.contains(state.popWrap) ? state.popWrap.getAttribute("data-pop") : null;
    if (state.closePop && inZone(state.popWrap)) state.closePop();
    el.filters.hidden = false;
    el.filters.replaceChildren();
    el.below.replaceChildren();
    state.ddPaint = [];
    el.stackBox.hidden = f.view !== "all" || state.browse;
    var shelfCounts = C.shelves(state.lib);
    var libTotal = new Set([].concat.apply([], SHELVES.map(function (x) { return shelfCounts[x[0]]; }))).size;
    var views = [["all", "Suggestions", ICONS.match, null, "suggestions"]].concat(itchOn() || f.view === "itch" ? [["itch", "itch.io", ICONS.match, null, "brand:itchdotio"]] : [], [["library", "Library", ICONS.bookmark, libTotal ? C.compact(libTotal) : null, "library"]]);
    var tabs = chips("Show", views, function (v) { return f.view === v; }, function (v) { if (f.view === v && !state.search) return false; f.view = v; state.search = null; });
    Array.prototype.forEach.call(tabs.children, function (b, i) {
      b.title = views[i][1];
      b.setAttribute("aria-label", views[i][1] + (views[i][0] === "library" && libTotal ? " " + libTotal : ""));
      Array.prototype.slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
    });
    var bar = h("div", { class: "watch-bar play-cmd" }, tabs);
    var line = h("div", { class: "play-active-row" });
    if (f.view === "library") {
      el.filters.append(bar);
      el.below.append(libraryControls(shelfCounts));
    } else if (f.view === "itch") {
      var itags = itchTagPicker();
      var skipped = Array.from(f.tags).filter(function (t) { return !ITCH_TAGS[t]; }).map(tagName);
      var dropped = itchSlots().dropped;
      var taste = itchTaste();
      bar.append(viewMenu(), h("div", { class: "play-dds" }, itags.anchor));
      line.append(tagPicker().picked, itags.picked);
      el.filters.append(bar, line);
      el.below.append(h("div", { class: "play-filter-row" },
        labelled("Sort", chips("Sort", (taste ? [["foryou", "For you"]] : []).concat([["popular", "Popular"], ["top-rated", "Top rated"], ["newest", "New"]]), function (v) { return f.itchSort === v || (v === "popular" && f.itchSort === "foryou" && !taste); }, function (v) { f.itchSort = v; })),
        labelled("Price", chips("Price", [["free", "Free only"], ["on-sale", "On sale"]], function (v) { return f.itchPrice === v; }, function (v) { f.itchPrice = f.itchPrice === v ? null : v; })),
        labelled("Platform", chips("Platform", [["windows", "Windows", null, null, "brand:windows"], ["web", "Browser"], ["linux", "Linux", null, null, "brand:linux"]], function (v) { return f.itchPlat === v; }, function (v) { f.itchPlat = f.itchPlat === v ? null : v; })),
        labelled("Content", chips("Content", [["adult", "18+ only"]], function () { return !!f.itchAdult; }, function () { f.itchAdult = !f.itchAdult; }))),
        skipped.length ? h("p", { class: "watch-meta play-itch-note", text: "itch.io has no match for " + skipped.join(", ") + ", so those tags are left out here." }) : "",
        dropped.length ? h("p", { class: "watch-meta play-itch-note", role: "status", text: "itch.io filters by up to 5 at once, so " + dropped.join(", ") + (dropped.length > 1 ? " are" : " is") + " left out here. Turn off another filter to use " + (dropped.length > 1 ? "them." : "it.") }) : "");
    } else {
      var tags = tagPicker();
      var dds = filterChips();
      dds.append(tags.anchor);
      bar.append(viewMenu(), findPicker(), dds);
      line.append(tags.picked, activeChips());
      el.filters.append(bar, line);
    }
    var again = reopen && el.filters.querySelector('[data-pop="' + reopen + '"] > button');
    if (again) {
      again.parentNode.classList.add("play-pop-still");
      again.click();
      requestAnimationFrame(function () { again.parentNode.classList.remove("play-pop-still"); });
    }
    if (key) refocus(key);
  }

  function inZone(node) { return !!node && (el.filters.contains(node) || el.below.contains(node)); }

  var DD_ICONS = { fits: "multiplayer", plat: "gamepad", year: "sort-new", price: "price", hide: "not-interested" };

  function dropChip(id, label, tip, value, body, cls, glyphs) {
    var val = h("span", { class: "play-dd-v" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn play-dd", "aria-expanded": "false", "aria-controls": "PlayDd-" + id, title: tip }, pic(DD_ICONS[id], ICONS.match), h("span", { class: "play-dd-k", text: label }), " ", val, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var panel = h("div", { class: "watch-pop play-dd-pop" + (cls ? " " + cls : ""), id: "PlayDd-" + id, hidden: true }, h("p", { class: "watch-meta play-dd-tip", text: tip }), body);
    var wrap = h("div", { class: "watch-pop-anchor play-dd-box", "data-pop": id }, trigger, panel);
    var paint = function () {
      var v = value();
      var g = v && glyphs ? glyphs() : null;
      if (g && g.length) setKids(val, g.slice(0, 2).concat(g.length > 2 ? [h("span", { text: "+" + (g.length - 2) })] : []));
      else val.textContent = v || "";
      val.classList.toggle("play-dd-glyphs", !!(g && g.length));
      val.hidden = !v;
      trigger.classList.toggle("play-dd-on", !!v);
      trigger.setAttribute("aria-label", label + (v ? ": " + v : ""));
    };
    paint();
    state.ddPaint.push(paint);
    popover(trigger, panel, wrap, function () { var b = panel.querySelector('[aria-pressed="true"], input, button'); if (b) b.focus(); });
    return wrap;
  }

  function filterChips() {
    var f = state.filters;
    var box = h("div", { class: "play-dds" });
    if (state.b && !state.browse) box.append(dropChip("fits", "Fits", "Games that fit both of you, or only one of you", function () { return f.fits === "both" ? "" : f.fits === "a" ? state.a : state.b; },
      chips("Fits", [["both", "Both"], ["a", state.a], ["b", state.b]], function (v) { return f.fits === v; }, function (v) { f.fits = f.fits === v ? "both" : v; })));
    var groups = C.PLATFORMS || {};
    var platforms = PLATFORM_NAMES.filter(function (p) { return groups[p[0]] && (p[0] !== "mobile" || f.platforms.has("mobile")); });
    if (platforms.length) {
      var quick = chips("Platform", platforms.map(function (p) { return [p[0], p[1], null, null, "brand:" + QUICK_BRANDS[p[0]]]; }), function (p) { return f.platforms.has(p); }, function (p) { if (f.platforms.has(p)) f.platforms.delete(p); else f.platforms.add(p); });
      var more = Array.isArray(state.platformList) && state.platformList.length ? platformPicker() : null;
      box.append(dropChip("plat", "Platform", "Only show games on these platforms", function () {
        var list = Array.isArray(state.platformList) ? state.platformList : [];
        var names = PLATFORM_NAMES.filter(function (p) { return f.platforms.has(p[0]); }).map(function (p) { return p[1]; }).concat(Array.from(f.slugs).map(function (sl) {
          var pl = list.filter(function (x) { return x.slug === sl; })[0];
          return pl ? pl.abbr || pl.name : sl;
        }));
        return names.join(", ");
      }, h("div", { class: "play-plat-row" }, quick, more), "play-dd-plat", function () {
        var list = Array.isArray(state.platformList) ? state.platformList : [];
        return PLATFORM_NAMES.filter(function (p) { return f.platforms.has(p[0]); }).map(function (p) { return platMark(QUICK_BRANDS[p[0]]); }).concat(Array.from(f.slugs).map(function (sl) {
          var pl = list.filter(function (x) { return x.slug === sl; })[0];
          return pl ? platMark(platBrand(pl)) : h("span", { text: sl });
        }));
      }));
    }
    var thisYear = new Date().getFullYear();
    box.append(dropChip("year", "Year", "Only games released in these years", function () { return f.yearMin == null && f.yearMax == null ? "" : (f.yearMin || "Any") + "\u2013" + (f.yearMax || thisYear); },
      range("Year", 1990, thisYear, 1, ["yearMin", "yearMax"], function (v, atLo) { return atLo ? "Any" : String(v); })));
    if (opt("prices")) {
      state.priceTop = priceTop();
      box.append(dropChip("price", "Price", "Steam price, sales and the smallest discount to show", function () {
        var out = [];
        if (f.priceMin != null || f.priceMax != null) out.push(f.priceMax === 0 ? "Free" : priceFmt(f.priceMin || 0) + "\u2013" + (f.priceMax == null ? "any" : priceFmt(f.priceMax)));
        if (f.sale) out.push("sale");
        if (f.minDiscount) out.push(f.minDiscount + "%+");
        return out.join(" \u00b7 ");
      }, h("div", { class: "play-price-ranges" },
        range("Price", 0, state.priceTop, 1, ["priceMin", "priceMax"], priceFmt),
        range("Discount", 0, 90, 5, ["minDiscount"], function (v, atLo) { return atLo ? "Any" : v + "%+ off"; }),
        chips("Deals", [["sale", "On sale only"]], function () { return f.sale; }, function () { f.sale = !f.sale; }))));
    }
    box.append(sortPicker(null, null, null, null, "Sort"));
    if (!state.browse) box.append(dropChip("hide", "Hide", "Leave out games you own or want to play", function () {
      return [f.hideOwned && hasOwned() ? "Owned" : "", f.hideWish ? "Want to play" : ""].filter(Boolean).join(", ");
    }, chips("Hide", [["owned", "Owned", null, null, "library"], ["wish", "Want to play", null, null, "wishlist"]], function (v) { return v === "owned" ? f.hideOwned : f.hideWish; }, function (v) { if (v === "owned") f.hideOwned = !f.hideOwned; else f.hideWish = !f.hideWish; }), null, function () {
      return [f.hideOwned && hasOwned() ? pic("library", ICONS.match) : null, f.hideWish ? pic("wishlist", ICONS.bookmark) : null].filter(Boolean);
    }));
    return box;
  }

  function viewMenu() {
    var f = state.filters;
    var trigger = h("button", { type: "button", class: "watch-icon play-view-btn", "aria-expanded": "false", "aria-controls": "PlayView", "aria-label": "Layout and tile size", title: "Layout and tile size" }, pic("zoom", ICONS.zoom));
    var panel = h("div", { class: "watch-pop play-dd-pop play-view-pop", id: "PlayView", role: "group", "aria-label": "Layout and tile size", hidden: true }, layoutPicker());
    var wrap = h("div", { class: "watch-pop-anchor", "data-pop": "view" }, trigger, panel);
    popover(trigger, panel, wrap, function () { var b = panel.querySelector('[aria-pressed="true"]'); if (b) b.focus(); });
    return wrap;
  }

  function itchTagPicker() {
    var f = state.filters;
    var count = h("span", { class: "watch-count" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn play-dd", "aria-expanded": "false", "aria-controls": "PlayItchTags", title: "itch.io tags: popular ones first, or search all of them" }, pic("tag", ICONS.match), h("span", { class: "play-dd-k", text: "Tags" }), count, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var find = h("input", { type: "search", class: "watch-genre-search", placeholder: "Search 690+ itch.io tags", "aria-label": "Search itch.io tags", spellcheck: "false" });
    var opts = h("div", { class: "play-tag-opts" });
    var picked = h("div", { class: "watch-picked play-tag-picked", role: "group", "aria-label": "Picked itch.io tags" });
    var panel = h("div", { class: "watch-pop watch-genre-pop play-tag-pop", id: "PlayItchTags", hidden: true }, find,
      h("p", { class: "watch-meta play-tag-hint", text: "itch.io filters by up to 5 tags at once." }), opts);
    var anchor = h("div", { class: "watch-pop-anchor watch-genre-box", "data-pop": "itags" }, trigger, panel);
    var nameOf = function (s) { return s.replace(/^(tag|genre)-/, "").replace(/-/g, " "); };
    var hint = panel.querySelector(".play-tag-hint");
    popover(trigger, panel, anchor, function () { draw(); find.focus(); });
    find.addEventListener("input", draw);
    find.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { var b = opts.querySelector(".watch-opt"); if (b) { e.preventDefault(); b.focus(); } } });
    function toggle(s) {
      if (f.itchTags.has(s)) f.itchTags.delete(s);
      else if (f.itchTags.size >= itchRoom()) { hint.textContent = "itch.io filters by up to 5 at once. Remove a tag or turn off another filter first."; return; }
      else f.itchTags.add(s);
      changed();
      var a = document.activeElement;
      var k = a && opts.contains(a) ? a.getAttribute("data-tag") : null;
      draw();
      var back = k && opts.querySelector('[data-tag="' + k + '"]');
      if (back) back.focus();
    }
    function group(title, list) {
      if (!list.length) return;
      var box = h("div", { class: "play-tag-group", role: "group", "aria-label": title }, h("span", { class: "watch-label", "aria-hidden": "true", text: title }));
      var full = f.itchTags.size >= itchRoom();
      list.forEach(function (s) {
        var on = f.itchTags.has(s);
        box.append(h("div", { class: "play-tag-opt" }, h("button", { type: "button", class: "watch-opt play-tag-pick", "data-tag": s, "aria-pressed": String(on), "aria-disabled": !on && full ? "true" : null, onclick: function () { toggle(s); } },
          h("span", { class: "play-tag-box", "aria-hidden": "true" }, on ? icon(ICONS.check) : null), h("span", { class: "play-tag-name", text: nameOf(s) }))));
      });
      opts.append(box);
    }
    function draw() {
      var q = find.value.trim().toLowerCase().replace(/\s+/g, "-");
      var popular = ITCH_EXTRA.map(function (x) { return x[0]; });
      opts.replaceChildren();
      group("Popular", popular.filter(function (s) { return !q || s.indexOf(q) >= 0; }));
      if (q) group("All itch.io tags", (state.itchSlugs || []).map(function (x) { return "tag-" + x; }).filter(function (s) { return s.indexOf(q) >= 0 && popular.indexOf(s) < 0; }).slice(0, 60));
      else group("Picked", Array.from(f.itchTags).filter(function (s) { return popular.indexOf(s) < 0; }));
      if (!opts.children.length) opts.append(h("p", { class: "watch-meta", text: state.itchSlugs ? "No itch.io tag matches that." : "Loading itch.io tags…" }));
      picked.replaceChildren();
      f.itchTags.forEach(function (s) {
        picked.append(h("button", { type: "button", class: "watch-chip play-chip-in", "aria-label": "Stop requiring itch.io tag " + nameOf(s), title: "Required itch.io tag: " + nameOf(s), onclick: function () {
          f.itchTags.delete(s);
          changed();
          draw();
          (picked.querySelector("button") || trigger).focus();
        } }, icon(ICONS.check), h("span", { text: nameOf(s) }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "\u00d7" })));
      });
      count.textContent = f.itchTags.size ? String(f.itchTags.size) : "";
      picked.hidden = !f.itchTags.size;
      hint.textContent = "itch.io filters by up to 5 at once: " + itchSlots().parts.length + " of 5 used.";
    }
    if (!state.itchSlugs && db.itchTags) db.itchTags().then(function (s) { state.itchSlugs = s; if (!panel.hidden) draw(); }, function () {});
    draw();
    return { anchor: anchor, picked: picked };
  }

  function range(label, lo, hi, step, keys, fmt, mini) {
    var f = state.filters;
    var one = keys.length === 1;
    var clamp = function (v, d) { return v == null ? d : Math.max(lo, Math.min(hi, v)); };
    var x0 = clamp(f[keys[0]], lo);
    var y0 = one ? hi : clamp(f[keys[1]], hi);
    var out = h("span", { class: "watch-range-val" });
    var minIn = h("input", { type: "range", min: String(lo), max: String(hi), step: String(step), value: String(x0), "aria-label": one ? label : label + " from" });
    var maxIn = one ? null : h("input", { type: "range", min: String(lo), max: String(hi), step: String(step), value: String(y0), "aria-label": label + " to" });
    var track = h("div", { class: "watch-track" + (one ? " watch-track-one" : ""), "data-keys": keys.join() }, minIn, maxIn);
    var paint = function () {
      var x = +minIn.value, y = one ? hi : +maxIn.value;
      var anyLo = x <= lo && f[keys[0]] == null, anyHi = y >= hi && (one || f[keys[1]] == null);
      out.textContent = one ? fmt(x, anyLo) : fmt(x, anyLo) + " – " + fmt(y, false, anyHi);
      minIn.setAttribute("aria-valuetext", fmt(x, anyLo));
      if (maxIn) maxIn.setAttribute("aria-valuetext", fmt(y, false, anyHi));
      track.style.setProperty("--lo", (x - lo) / (hi - lo) * 100 + "%");
      track.style.setProperty("--hi", (y - lo) / (hi - lo) * 100 + "%");
    };
    var move = function (e) {
      var x = +minIn.value, y = one ? hi : +maxIn.value;
      if (x > y) { if (e.target === minIn) minIn.value = x = y; else maxIn.value = y = x; }
      f[keys[0]] = x <= lo ? null : x;
      if (!one) f[keys[1]] = y >= hi ? null : y;
      paint();
      el.filters.querySelectorAll('.watch-track[data-keys="' + keys.join() + '"]').forEach(function (t) {
        if (t === track || !t.sync) return;
        t.sync(x, y);
      });
      changed();
    };
    track.sync = function (x, y) { minIn.value = x; if (maxIn) maxIn.value = y; paint(); };
    minIn.addEventListener("input", move);
    if (maxIn) maxIn.addEventListener("input", move);
    paint();
    if (mini) return h("div", { class: "play-mini-range" }, out, track);
    return h("div", { class: "watch-range" }, h("div", { class: "watch-range-head" }, h("span", { class: "watch-label", text: label }), out), track);
  }

  function layoutPicker() {
    var f = state.filters;
    var group = h("div", { class: "play-layout-group", role: "group", "aria-label": "Layout" });
    [["wall", "Wall", ICONS.grid], ["list", "List", ICONS.rows]].forEach(function (v) {
      group.append(h("button", { type: "button", class: "watch-icon", "aria-pressed": String(f.layout === v[0]), "aria-label": v[1], title: v[1], onclick: function () {
        if (f.layout === v[0]) return;
        f.layout = v[0];
        renderFilters();
        changed();
      } }, icon(v[2])));
    });
    var names = ["Small", "Medium", "Large", "Extra large"];
    var at = Math.max(0, SIZES.map(function (x) { return x[0]; }).indexOf(f.size));
    var slider = h("input", { type: "range", min: "0", max: String(SIZES.length - 1), step: "1", value: String(at), "aria-label": "Tile size", "aria-valuetext": names[at], title: "Tile size" });
    slider.addEventListener("input", function () {
      var i = +slider.value;
      slider.setAttribute("aria-valuetext", names[i]);
      f.size = SIZES[i][0];
      changed(false);
    });
    var step = function (d) {
      var i = Math.max(0, Math.min(SIZES.length - 1, +slider.value + d));
      if (i === +slider.value) return;
      slider.value = String(i);
      slider.dispatchEvent(new Event("input"));
    };
    var smaller = h("button", { type: "button", class: "play-density-btn", "aria-label": "Smaller tiles", title: "Smaller tiles", onclick: function () { step(-1); } }, pic("zoom-out"));
    var bigger = h("button", { type: "button", class: "play-density-btn", "aria-label": "Bigger tiles", title: "Bigger tiles", onclick: function () { step(1); } }, pic("zoom"));
    var wall = f.layout === "wall";
    var was = state.lastLayout == null ? wall : state.lastLayout === "wall";
    state.lastLayout = f.layout;
    var density = h("div", { class: "play-density" + (was ? "" : " play-density-off"), title: "Tile size", inert: wall ? null : true, "aria-hidden": wall ? null : "true" }, smaller, slider, bigger);
    if (was !== wall) requestAnimationFrame(function () { requestAnimationFrame(function () { density.classList.toggle("play-density-off", !wall); }); });
    return h("div", { class: "watch-layout" }, group, density);
  }

  function sortPicker(options, get, set, id, key) {
    var f = state.filters;
    options = options || [["match", state.browse ? "Popular" : "Best match", ICONS.match, "sort-match"], ["rating", "Top rated", ICONS.star, "sort-rating"], ["year", "Newest", ICONS.calendar, "sort-new"]];
    get = get || function () { return f.sort; };
    set = set || function (v) { f.sort = v; };
    id = id || "PlaySort";
    var current = function () { return options.filter(function (o) { return o[0] === get(); })[0] || options[0]; };
    var label = h("span", { class: "watch-sort-label" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn watch-sort-btn" + (key ? " play-dd" : ""), "aria-expanded": "false", "aria-controls": id, title: key ? "Order of the wall" : null }, label, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var opts = h("div", { class: "watch-sort-opts", role: "group", "aria-label": "Sort by" });
    var panel = h("div", { class: "watch-pop watch-pop-right", id: id, hidden: true }, opts);
    var wrap = h("div", { class: "watch-pop-anchor" + (key ? " play-dd-box" : "") }, trigger, panel);
    var setOpen;
    function draw() {
      var cur = current();
      var plain = key && cur === options[0];
      if (key) {
        label.replaceChildren(pic("sort", ICONS.match), h("span", { class: "play-dd-k", text: key }), plain ? "" : " ", plain ? "" : h("span", { class: "play-dd-v", text: cur[1] }));
        trigger.classList.toggle("play-dd-on", !plain);
      } else label.replaceChildren(pic(cur[3], cur[2]), cur[1]);
      trigger.setAttribute("aria-label", (key ? key + ":" : "Sort:") + " " + cur[1]);
      opts.replaceChildren();
      options.forEach(function (o) {
        opts.append(h("button", { type: "button", class: "watch-opt watch-sort-opt", "aria-pressed": String(o[0] === cur[0]), onclick: function () {
          set(o[0]);
          changed();
          draw();
          setOpen(false);
          trigger.focus();
        } }, pic(o[3], o[2]), o[1]));
      });
    }
    setOpen = popover(trigger, panel, wrap, function () { (opts.querySelector('[aria-pressed="true"]') || opts.querySelector("button")).focus(); });
    draw();
    return wrap;
  }

  function platMark(name) {
    if (name === "mobile") return pic("mobile");
    return brand(name, 18) || pic("playstation");
  }

  function platBrand(p) {
    var sl = p.slug || "", g = C.platformGroup(p);
    if (/deck/.test(sl)) return "steamdeck";
    if (sl === "win" || sl === "dos" || sl === "windows-mobile" || sl === "winphone") return "windows";
    if (sl === "mac" || sl === "ios") return "apple";
    if (sl === "android") return "android";
    if (sl === "linux" || p.family === "Linux") return "linux";
    if (g === "Nintendo") return "nintendoswitch";
    if (g === "PlayStation") return "playstation";
    if (g === "Xbox") return "xbox";
    if (g === "Sega") return "sega";
    if (/atari/i.test(p.name)) return "atari";
    return g === "Mobile" ? "mobile" : "gamepad";
  }

  var PLAT_GROUPS = [["Nintendo", "nintendoswitch"], ["PlayStation", "playstation"], ["Xbox", "xbox"], ["PC, Mac and Linux", "windows"], ["Mobile", "mobile"], ["Sega", "sega"], ["Other", "gamepad"]];

  function platformPicker() {
    var f = state.filters;
    var list = state.platformList;
    var bySlug = new Map(list.map(function (p) { return [p.slug, p]; }));
    var counts = new Map();
    state.rows.forEach(function (r) { (r.platforms || []).forEach(function (sl) { counts.set(sl, (counts.get(sl) || 0) + 1); }); });
    var find = h("input", { type: "search", class: "watch-genre-search", placeholder: "Find a platform", "aria-label": "Find a platform", spellcheck: "false" });
    var opts = h("div", { class: "play-plat-opts" });
    var picked = h("div", { class: "watch-picked", role: "group", "aria-label": "Picked platforms" });
    var anchor = h("div", { class: "play-plat-all" }, find, opts, picked);
    find.addEventListener("input", draw);
    find.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { var b = opts.querySelector("button"); if (b) { e.preventDefault(); b.focus(); } } });
    function toggle(sl) {
      if (f.slugs.has(sl)) f.slugs.delete(sl); else f.slugs.add(sl);
      changed();
      var k = document.activeElement && document.activeElement.getAttribute("data-slug");
      draw();
      var again = k && opts.querySelector('[data-slug="' + k + '"]');
      if (again) again.focus();
    }
    function abbrOf(p) {
      var a = String(p.abbr || "").trim(), name = String(p.name).toLowerCase();
      var words = name.split(/[^a-z0-9]+/);
      var inName = name.replace(/[^a-z0-9]/g, "").indexOf(a.toLowerCase().replace(/[^a-z0-9]/g, "")) >= 0 || a.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).every(function (w) { return words.indexOf(w) >= 0; });
      return a && !inName ? a : "";
    }
    function draw() {
      var q = find.value.trim().toLowerCase();
      var groups = new Map();
      list.forEach(function (p) {
        if (q && (p.name + " " + p.abbr + " " + p.slug).toLowerCase().indexOf(q) < 0) return;
        var g = C.platformGroup(p);
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(p);
      });
      opts.replaceChildren();
      PLAT_GROUPS.forEach(function (gr) {
        var items = groups.get(gr[0]);
        if (!items) return;
        items.sort(function (x, y) { return (counts.get(y.slug) || 0) - (counts.get(x.slug) || 0) || x.name.localeCompare(y.name); });
        var box = h("div", { class: "play-plat-group play-brand-" + gr[1], role: "group", "aria-label": gr[0] }, h("span", { class: "watch-label play-plat-head", "aria-hidden": "true" }, platMark(gr[1]), gr[0]));
        items.forEach(function (p) {
          var n = counts.get(p.slug) || 0, abbr = abbrOf(p);
          box.append(h("button", { type: "button", class: "watch-opt play-plat-opt", "data-slug": p.slug, "aria-pressed": String(f.slugs.has(p.slug)), "aria-label": p.name + (abbr ? " " + abbr : "") + (n ? ", " + n + (n === 1 ? " game" : " games") : "") },
            h("span", { class: "play-plat-check", "aria-hidden": "true" }), platBrand(p) !== gr[1] ? h("span", { class: "play-plat-icon", "aria-hidden": "true" }, platMark(platBrand(p))) : h("span", { class: "play-plat-icon", "aria-hidden": "true" }),
            h("span", { class: "play-plat-name", text: p.name }), " ", abbr ? h("span", { class: "play-plat-abbr", "aria-hidden": "true", text: abbr }) : null, " ",
            n ? h("span", { class: "watch-tab-n", "aria-hidden": "true", text: String(n) }) : null));
          box.lastChild.addEventListener("click", function () { toggle(p.slug); });
        });
        opts.append(box);
      });
      if (!opts.children.length) opts.append(h("p", { class: "watch-meta", text: "No platform matches that." }));
      picked.replaceChildren();
      f.slugs.forEach(function (sl) {
        var p = bySlug.get(sl) || { name: sl, abbr: "", slug: sl };
        picked.append(h("button", { type: "button", class: "watch-chip", "aria-label": "Remove " + p.name, onclick: function () { f.slugs.delete(sl); changed(); draw(); } }, platMark(platBrand(p)), h("span", { text: p.name }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "\u00d7" })));
      });
      picked.hidden = !f.slugs.size;
    }
    draw();
    return anchor;
  }

  function tagName(t) {
    var n = t.slice(t.indexOf(":") + 1);
    return t.indexOf("mode:") === 0 && MODE_TAGS[n] ? MODE_TAGS[n][0] : n;
  }

  function tagGlyph(t) {
    var m = t.indexOf("mode:") === 0 && MODE_TAGS[t.slice(5)];
    return m ? pic(m[1], ICONS.person) : null;
  }

  function tagPicker() {
    var f = state.filters;
    var counts = new Map();
    var scounts = new Map();
    var count = h("span", { class: "watch-count" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn play-dd", "aria-expanded": "false", "aria-controls": "PlayTags", title: "Require or hide genres, themes, modes and Steam tags" }, pic("tag", ICONS.match), h("span", { class: "play-dd-k", text: "Tags" }), count, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var find = h("input", { type: "search", class: "watch-genre-search", placeholder: "Find a tag", "aria-label": "Find a tag", spellcheck: "false" });
    var opts = h("div", { class: "play-tag-opts" });
    var picked = h("div", { class: "watch-picked play-tag-picked", role: "group", "aria-label": "Picked tags" });
    var panel = h("div", { class: "watch-pop watch-pop-right watch-genre-pop play-tag-pop", id: "PlayTags", hidden: true }, find,
      h("p", { class: "watch-meta play-tag-hint", text: "Click a tag to require it. The ban button, right-click or Shift-click hides games with it." }), opts);
    var anchor = h("div", { class: "watch-pop-anchor watch-genre-box", "data-pop": "tags" }, trigger, panel);
    popover(trigger, panel, anchor, function () { draw(); find.focus(); });
    find.addEventListener("input", drawOpts);
    find.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { var b = opts.querySelector(".watch-opt"); if (b) { e.preventDefault(); b.focus(); } } });
    opts.addEventListener("keydown", function (e) {
      var row = e.target.closest(".play-tag-opt");
      if (!row) return;
      var to = e.key === "ArrowRight" ? row.querySelector(".play-tag-x") : e.key === "ArrowLeft" ? row.querySelector(".watch-opt") : null;
      if (to && to !== e.target) { e.preventDefault(); to.focus(); }
    });
    function set(t, out) {
      var on = out ? f.noTags : f.tags, off = out ? f.tags : f.noTags;
      if (on.has(t)) on.delete(t);
      else { on.add(t); off.delete(t); }
      changed();
      var a = document.activeElement;
      var k = a && opts.contains(a) ? a.getAttribute("data-tag") : null, x = k && a.classList.contains("play-tag-x");
      draw();
      var again = k && Array.from(opts.querySelectorAll(x ? ".play-tag-x" : ".watch-opt")).filter(function (b) { return b.getAttribute("data-tag") === k; })[0];
      if (again) again.focus();
    }
    function setSteam(t) {
      if (f.steamTags.has(t)) f.steamTags.delete(t); else f.steamTags.add(t);
      changed();
      var a = document.activeElement;
      var k = a && opts.contains(a) ? a.getAttribute("data-tag") : null;
      draw();
      var again = k && Array.from(opts.querySelectorAll(".watch-opt")).filter(function (b) { return b.getAttribute("data-tag") === k; })[0];
      if (again) again.focus();
    }
    function drawOpts() {
      var q = find.value.trim().toLowerCase();
      var all = Array.from(new Set(Array.from(counts.keys()).concat(Array.from(f.tags), Array.from(f.noTags))));
      opts.replaceChildren();
      TAG_KINDS.forEach(function (kind) {
        var items = all.filter(function (t) { return t.indexOf(kind[0] + ":") === 0 && (!q || tagName(t).toLowerCase().indexOf(q) >= 0); });
        if (!items.length) return;
        items.sort(function (x, y) { return (counts.get(y) || 0) - (counts.get(x) || 0) || tagName(x).localeCompare(tagName(y)); });
        var box = h("div", { class: "play-tag-group", role: "group", "aria-label": kind[1] }, h("span", { class: "watch-label", "aria-hidden": "true", text: kind[1] }));
        items.forEach(function (t) {
          var name = tagName(t), n = counts.get(t) || 0, inc = f.tags.has(t), exc = f.noTags.has(t);
          box.append(h("div", { class: "play-tag-opt" + (exc ? " play-tag-out" : "") },
            h("button", { type: "button", class: "watch-opt play-tag-pick", "data-tag": t, "aria-pressed": String(inc), "aria-label": name + ", " + n + (n === 1 ? " game" : " games") + (exc ? ", hidden" : ""), onclick: function (e) { set(t, e.shiftKey); }, oncontextmenu: function (e) { e.preventDefault(); set(t, true); } },
              h("span", { class: "play-tag-box", "aria-hidden": "true" }, inc ? icon(ICONS.check) : exc ? icon(ICONS.ban) : null),
              tagGlyph(t), h("span", { class: "play-tag-name", text: name }), " ", h("span", { class: "watch-tab-n", "aria-hidden": "true", text: String(n) })),
            h("button", { type: "button", class: "play-tag-x", "data-tag": t, "aria-pressed": String(exc), "aria-label": "Hide games tagged " + name, title: "Hide games tagged " + name, onclick: function () { set(t, true); } }, icon(ICONS.ban))));
        });
        opts.append(box);
      });
      var steamAll = Array.from(new Set(Array.from(scounts.keys()).sort(function (x, y) { return scounts.get(y) - scounts.get(x) || x.localeCompare(y); }).slice(0, 40).concat(Array.from(f.steamTags))));
      var steamItems = steamAll.filter(function (t) { return !q || t.toLowerCase().indexOf(q) >= 0; });
      if (steamItems.length && opt("stags")) {
        var sbox = h("div", { class: "play-tag-group", role: "group", "aria-label": "Steam tags" }, h("span", { class: "watch-label", "aria-hidden": "true", text: "Steam tags" }));
        steamItems.forEach(function (t) {
          var n = scounts.get(t) || 0, inc = f.steamTags.has(t);
          sbox.append(h("div", { class: "play-tag-opt" },
            h("button", { type: "button", class: "watch-opt play-tag-pick", "data-tag": "steam:" + t, "aria-pressed": String(inc), "aria-label": t + ", " + n + (n === 1 ? " game" : " games"), onclick: function () { setSteam(t); } },
              h("span", { class: "play-tag-box", "aria-hidden": "true" }, inc ? icon(ICONS.check) : null),
              pic("import-steam"), h("span", { class: "play-tag-name", text: t }), " ", h("span", { class: "watch-tab-n", "aria-hidden": "true", text: String(n) }))));
        });
        opts.append(sbox);
      }
      if (!opts.children.length) opts.append(h("p", { class: "watch-meta", text: q ? "No tag matches that." : "Tags show up once games load." }));
    }
    function drawPicked() {
      picked.replaceChildren();
      [[f.tags, false], [f.noTags, true]].forEach(function (s) {
        s[0].forEach(function (t) {
          var name = tagName(t);
          picked.append(h("button", { type: "button", class: "watch-chip " + (s[1] ? "watch-chip-out" : "play-chip-in"), "aria-label": (s[1] ? "Stop hiding " : "Stop requiring ") + name, title: s[1] ? "Hidden: " + name : "Required: " + name, onclick: function (e) {
            var i = Array.prototype.indexOf.call(picked.children, e.currentTarget);
            s[0].delete(t);
            changed();
            draw();
            var rest = picked.querySelectorAll("button");
            (rest[Math.min(i, rest.length - 1)] || trigger).focus();
          } }, icon(s[1] ? ICONS.ban : ICONS.check), h("span", { text: name }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "\u00d7" })));
        });
      });
      if (opt("stags")) f.steamTags.forEach(function (t) {
        picked.append(h("button", { type: "button", class: "watch-chip play-chip-in", "aria-label": "Stop requiring Steam tag " + t, title: "Required Steam tag: " + t, onclick: function () {
          f.steamTags.delete(t);
          changed();
          draw();
          (picked.querySelector("button") || trigger).focus();
        } }, pic("import-steam"), h("span", { text: t }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "\u00d7" })));
      });
      var total = f.tags.size + f.noTags.size + f.steamTags.size;
      count.textContent = total ? String(total) : "";
      picked.hidden = !total;
    }
    function draw() {
      counts = new Map();
      scounts = new Map();
      state.rows.forEach(function (r) { C.tagsOf(r).forEach(function (t) { counts.set(t, (counts.get(t) || 0) + 1); }); (r.stags || []).forEach(function (t) { scounts.set(t, (scounts.get(t) || 0) + 1); }); });
      drawOpts();
      drawPicked();
    }
    draw();
    return { anchor: anchor, picked: picked };
  }

  function findPicker() {
    var input = h("input", { type: "search", class: "play-find-in", placeholder: "Search games", title: "Search every game on IGDB", "aria-label": "Search any game", autocomplete: "off", spellcheck: "false", enterkeyhint: "search", value: state.search ? state.search.q : "" });
    var anchor = h("label", { class: "play-find" }, icon(ICONS.search), input);
    var timer = 0;
    function run() {
      var q = input.value.trim();
      if (q.length < 2) { if (state.search) { state.search = null; renderList(); } return; }
      var mine = state.search = { q: q, rows: null, again: run };
      renderList();
      db.search(q).then(function (list) {
        if (state.search !== mine) return;
        mine.rows = list.map(function (g) { return rowOf(g); });
        renderList();
      }, function (error) {
        if (state.search !== mine) return;
        mine.rows = [];
        mine.error = errorText(error);
        renderList();
      });
    }
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 300); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); run(); } });
    return anchor;
  }

  function rowOf(g) {
    if (!state.extra.has(g.id)) state.extra.set(g.id, Object.assign({}, BLANK, { genres: [], tags: [], platforms: [] }, g));
    return state.extra.get(g.id);
  }

  function loadFilters(saved) {
    var f = state.filters = Object.assign(blankFilters(), { layout: state.filters.layout, size: state.filters.size });
    if (!saved) return;
    var names = function (list, allowed) { return new Set((Array.isArray(list) ? list : []).filter(function (n) { return typeof n === "string" && (!allowed || allowed.indexOf(n) >= 0); })); };
    f.platforms = names((Array.isArray(saved.platforms) ? saved.platforms : []).map(function (v) { return v === "switch" ? "nintendo" : v; }), PLATFORM_NAMES.map(function (p) { return p[0]; }));
    f.slugs = new Set(Array.from(names(saved.slugs)).filter(function (x) { return /^[a-z0-9-]{1,60}$/.test(x); }));
    var tag = function (v) { return /^(mode|genre|theme|view):./.test(v) ? v : "genre:" + v; };
    var list = function (x) { return Array.from(names(x)).filter(function (v) { return v.trim() && v.length <= 60; }); };
    var real = function (t) { return !!t.slice(t.indexOf(":") + 1).trim(); };
    f.tags = new Set(list(saved.tags).concat(list(saved.genres)).map(tag).filter(real).concat(Array.from(names(saved.modes, ["online", "local", "pvp"])).map(function (m) { return "mode:" + m; })));
    f.noTags = new Set(list(saved.noTags).concat(list(saved.noGenres)).map(tag).filter(function (t) { return real(t) && !f.tags.has(t); }));
    f.steamTags = new Set(list(saved.steamTags).filter(function (x) { return x.length <= 40; }));
    f.sale = saved.sale === true;
    var whole = function (v, lo, hi) { return typeof v === "number" && isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null; };
    f.minDiscount = whole(saved.minDiscount, 1, 90);
    f.priceMin = whole(saved.priceMin, 1, 100000);
    f.priceMax = whole(saved.priceMax, 0, 100000);
    if (f.priceMin != null && f.priceMax != null && f.priceMin > f.priceMax) { var lo = f.priceMax; f.priceMax = f.priceMin; f.priceMin = lo || null; }
    if (SORTS.indexOf(saved.sort) >= 0) f.sort = saved.sort;
    var view = saved.view === "played" || saved.view === "hidden" || saved.view === "saved" ? "library" : saved.view;
    if (VIEWS.indexOf(view) >= 0) f.view = view;
    var shelf0 = saved.shelf === "backlog" ? "wishlist" : saved.shelf;
    if (SHELVES.some(function (x) { return x[0] === shelf0; })) f.shelf = shelf0;
    else if (saved.view === "saved") f.shelf = "wishlist";
    else if (saved.view === "hidden" || saved.view === "played") f.shelf = "no";
    if (LIB_SORTS.some(function (x) { return x[0] === saved.lsort; })) f.lsort = saved.lsort;
    if (saved.fits === "a" || saved.fits === "b") f.fits = saved.fits;
    if (saved.hideOwned === false) f.hideOwned = false;
    if (saved.hideWish === true) f.hideWish = true;
    if (saved.layout === "list" || saved.layout === "wall") f.layout = saved.layout;
    if (SIZES.some(function (x) { return x[0] === saved.size; })) f.size = saved.size;
    var years = C.span(saved.yearMin, saved.yearMax, 1950, new Date().getFullYear() + 5);
    f.yearMin = years[0];
    f.yearMax = years[1];
    if (ITCH_SORTS.indexOf(saved.itchSort) >= 0) f.itchSort = saved.itchSort;
    if (saved.itchPrice === "free" || saved.itchPrice === "on-sale") f.itchPrice = saved.itchPrice;
    if (ITCH_PLATS.indexOf(saved.itchPlat) >= 0) f.itchPlat = saved.itchPlat;
    f.itchAdult = saved.itchAdult === true;
    var room = itchRoom();
    f.itchTags = new Set(Array.from(names(saved.itchTags)).filter(function (x) { return /^(tag|genre)-[a-z0-9-]{1,40}$/.test(x); }).slice(0, room));
  }

  function visibleRows(anyYear) {
    var f = state.filters;
    var opts = { platforms: f.platforms, slugs: f.slugs, tags: f.tags, noTags: f.noTags, yearMin: anyYear ? null : f.yearMin, yearMax: anyYear ? null : f.yearMax, fits: state.b ? f.fits : "both", sort: f.sort, hideOwned: !state.browse && f.hideOwned, hideWish: !state.browse && f.hideWish, steamTags: opt("stags") ? f.steamTags : null, hideAi: opt("hideAi") };
    if (opt("prices")) Object.assign(opts, { sale: f.sale, minDiscount: f.minDiscount, priceMin: f.priceMin, priceMax: f.priceMax });
    var rows = state.rows.filter(function (r) { return !state.excluded.has(r.id) && !(f.hideWish && /^(wishlist|backlog)$/.test((state.log[r.id] || {}).status)); });
    return C.applyFilters(rows, opts);
  }

  function seriesRow() {
    return h.apply(null, ["div", { class: "watch-row play-series-row", role: "group", "aria-label": "Hidden series" },
      h("span", { class: "watch-label", "aria-hidden": "true", text: "Hidden series" })].concat(Array.from(state.series.values()).map(function (s) {
        return h("button", { type: "button", class: "watch-chip", "aria-label": "Show the " + s.name + " series again", onclick: function () {
          save("n:", function (cur) { return items(cur).filter(function (x) { return x.id !== s.id; }); }).then(build);
        } }, h("span", { text: s.name }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "×" }));
      })));
  }

  function currentShelf(counts) {
    var f = state.filters;
    if (f.shelf) return f.shelf;
    counts = counts || C.shelves(state.lib);
    var first = SHELVES.filter(function (x) { return counts[x[0]].length; })[0];
    return first ? first[0] : "played";
  }

  function libraryControls(counts) {
    var f = state.filters;
    var shelf = currentShelf(counts);
    var shelfN = function (x) { return state.libQ.trim() ? C.libraryView(counts[x], state.libQ).length : counts[x].length; };
    var tabs = chips("Shelf", SHELVES.map(function (x) { return [x[0], x[1], null, shelfN(x[0]), x[0] === "no" ? "not-interested" : x[0] === "more" ? "more-like" : x[0]]; }), function (v) { return shelf === v; }, function (v) { if (shelf === v) return false; f.shelf = v; });
    var q = h("input", { type: "search", class: "watch-genre-search play-lib-q", placeholder: "Filter by name", "aria-label": "Filter the library by name", autocomplete: "off", spellcheck: "false", value: state.libQ });
    q.addEventListener("input", function () {
      state.libQ = q.value;
      state.shown = PAGE;
      Array.prototype.forEach.call(tabs.children, function (b, i) { var n = b.querySelector(".watch-tab-n"); if (n) n.textContent = String(shelfN(SHELVES[i][0])); });
      renderList();
    });
    var sorter = sortPicker(LIB_SORTS.map(function (x) { return [x[0], x[1], ICONS.match, x[2]]; }), function () { return f.lsort; }, function (v) { f.lsort = v; }, "PlayLibSort");
    var setAdd;
    var search = gameSearch("Search any game to log it", function (g) {
      setAdd(false);
      openDetail(rowOf(g));
      detailBox.addEventListener("close", function () { var back = el.below.querySelector(".play-add"); if (back) back.focus(); }, { once: true });
    });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-export-btn play-add", "aria-expanded": "false", "aria-controls": "PlayLibAdd" }, pic("add", ICONS.added), "Add a game");
    var panel = h("div", { class: "watch-pop play-add-pop", id: "PlayLibAdd", hidden: true }, search.node);
    var wrap = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    setAdd = popover(trigger, panel, wrap, function () { search.input.focus(); });
    return h("div", { class: "play-lib-bar" }, tabs, h("div", { class: "play-lib-tools" }, q, sorter, wrap));
  }

  function steamArt(id, kind) { return STEAM_ART + id + "/" + kind + ".jpg"; }

  function art(row, steamFirst, cls, w, ht) {
    var list = [];
    if (steamFirst && row.steam) list.push(steamArt(row.steam, "library_600x900"));
    if (row.cover) list.push(row.cover);
    if (!steamFirst && row.steam) list.push(steamArt(row.steam, "library_600x900"));
    if (row.steam) list.push(steamArt(row.steam, "header"));
    var fallback = function () { return h("span", { class: cls + "-art play-initials", "aria-hidden": "true", "data-initials": initials(row.title) }); };
    if (!list.length) return fallback();
    var i = 0;
    var wide = function (u) { return /header\.jpg$/.test(u) ? "play-art-wide" : ""; };
    var img = h("img", { src: list[0], alt: "", width: w, height: ht, loading: "lazy", decoding: "async", draggable: "false", class: wide(list[0]) || null });
    img.addEventListener("error", function () {
      i++;
      if (i >= list.length) { img.replaceWith(fallback()); return; }
      img.className = wide(list[i]);
      img.src = list[i];
    });
    return img;
  }

  function initials(title) {
    var words = String(title || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : (words[0] || "?").slice(0, 2)).toUpperCase();
  }

  function libRow(it) {
    var g = it.dbId != null ? state.covers.get(it.dbId) || state.extra.get(it.dbId) : null;
    var row = Object.assign({}, BLANK, { genres: [], tags: [], platforms: [] }, g || {});
    row.id = it.dbId;
    row.title = it.title || (g && g.title) || (it.steam ? "Steam app " + it.steam : "");
    row.year = it.year || (g && g.year) || null;
    row.cover = (g && g.cover) || it.cover || null;
    row.steam = it.steam || (g && g.steam) || null;
    row.slug = it.slug || (g && g.slug) || null;
    return row;
  }

  function badgeOf(it, shelf) {
    var sub = it.status === "played" && it.sub && it.sub !== "played" ? SUB_NAMES.filter(function (x) { return x[0] === it.sub; })[0] : null;
    return [it.rating != null ? C.stars(it.rating) : "", sub ? sub[1] : "", shelf === "wishlist" && it.dbId != null && state.ownedIds.has(it.dbId) ? "Owned" : "", it.hours > 0 && isFinite(it.hours) && shelf !== "wishlist" ? (it.hours < 1 ? "<1 h" : Math.min(Math.round(it.hours), 99999).toLocaleString() + " h") : "", it.liked || it.loved ? "Liked" : ""].filter(Boolean).join(" \u00b7 ");
  }

  function libTile(it, shelf) {
    var row = libRow(it);
    var badge = badgeOf(it, shelf);
    var owned = it.steam != null && it.sides.length > 0;
    var pic0 = art(row, owned, "play-tile", "264", "352");
    var name = tileName(row.title || "");
    var mark = badge ? h("span", { class: "play-tile-badge", "aria-hidden": "true", text: badge }) : null;
    var label = row.title + (badge ? " " + badge : "") + (row.year ? ", " + row.year : "");
    if (it.dbId == null) return h("button", { type: "button", class: "play-tile play-tile-unmatched", "aria-label": label + (it.missed ? ". Not matched to IGDB yet. Pick the right game to log it" : ". Not matched yet. Pick the game to log it"), title: it.missed ? "Not matched to IGDB yet: click to pick the right game" : "Not matched yet: click to pick the game", onclick: function () { fixMatch(it); } }, pic0, name, " ", mark, it.missed ? h("span", { class: "play-tile-fix", "aria-hidden": "true", text: "?" }) : null);
    return cellOf(h("button", { type: "button", class: "play-tile", "data-id": String(it.dbId), "aria-label": label, onclick: function () { openDetail(rowOf(row)); } }, pic0, name, " ", mark), quickBar(row));
  }

  function fixMatch(it) {
    var search = gameSearch("Search IGDB for this game", function (g) {
      var jobs = [];
      var dupe = state.libById.get(g.id);
      state.profiles.forEach(function (p) {
        var hit = false;
        p.entries.forEach(function (e) {
          var k = e.dbId != null ? "db:" + e.dbId : e.steam != null ? "steam:" + e.steam : "t:" + C.gameKey(e.title, e.year);
          if (k !== it.key) return;
          e.dbId = g.id;
          e.skip = false;
          if (g.title) e.title = g.title;
          if (g.year) e.year = g.year;
          hit = true;
        });
        if (hit) jobs.push(store.set("p:" + p.name, p));
      });
      if (dupe && it.rating != null && dupe.rating == null) jobs.push(writeLog(g, { rating: it.rating }));
      dialog.close();
      toast(dupe ? g.title + " was already in your library, so the two are merged." : "Matched " + (it.title || "the game") + " to " + g.title + ".");
      Promise.all(jobs).then(build).then(function () { openDetail(rowOf(g)); });
    });
    dialog.replaceChildren(dialogHead("Find " + (it.title || "this game") + " on IGDB"),
      h("p", { class: "watch-meta", text: "IGDB had no sure match for this one. Pick the right game to log it and let it tune your suggestions." }), search.node);
    showBox(dialog);
    search.input.value = String(it.title || "").replace(/[\u2122\u00ae\u00a9]/g, "").replace(/\s*[([][^)\]]*[)\]]/g, "").replace(/\s*[-:\u2013]?\s*\b(goty|game of the year|definitive|complete|deluxe|enhanced|remastered|anniversary)\b.*$/i, "").trim() || it.title || "";
    search.input.dispatchEvent(new Event("input"));
    search.input.focus();
  }

  function resolveCovers(items) {
    var ids = items.filter(function (it) { return it.dbId != null && !state.covers.has(it.dbId) && !state.coverAsked.has(it.dbId); }).map(function (it) { return it.dbId; });
    if (!ids.length) return;
    ids.forEach(function (id) { state.coverAsked.add(id); });
    db.lookup(ids).then(function (found) {
      found.forEach(function (g, id) { if (g) state.covers.set(id, g); });
      if (state.filters.view !== "library" || state.search) return;
      var active = document.activeElement;
      var id = active && el.list.contains(active) && active.getAttribute("data-id");
      renderList();
      var again = id && el.list.querySelector('[data-id="' + id + '"]');
      if (again) again.focus();
    }, function () {});
  }

  function renderLibrary() {
    var counts = C.shelves(state.lib);
    var shelf = currentShelf(counts);
    var items = C.libraryView(counts[shelf], state.libQ, state.filters.lsort);
    el.list.classList.add("play-wall");
    el.list.setAttribute("aria-label", "Library: " + SHELVES.filter(function (x) { return x[0] === shelf; })[0][1]);
    if (state.failed) el.list.append(failNote(state.failed));
    if (shelf === "no" && state.series.size) el.list.append(seriesRow());
    if (!items.length) {
      var empty = state.libQ.trim() ? "No games here match \u201c" + state.libQ.trim() + "\u201d." : {
        playing: "Nothing marked Playing. Open a game and press Playing.",
        wishlist: "Nothing in Want to play yet. Steam games with 2 hours or less land here, or press Want to play on a game.",
        played: "Nothing played yet. Import a Steam library or Backloggd export, or press Played on a game.",
        more: "Nothing here yet. Press More like this on a game to tune your suggestions toward it.",
        no: state.series.size ? "" : "Nothing here yet. Press Not interested on a game to stop seeing it."
      }[shelf];
      if (empty) el.list.append(h("p", { class: "watch-meta", text: empty }));
    }
    var page = items.slice(0, state.shown);
    page.forEach(function (it) {
      var node = it.itch ? itchTile(it, badgeOf(it, shelf)) : libTile(it, shelf);
      if (node.classList.contains("play-cell")) node.setAttribute("data-shelf", shelf);
      el.list.append(node);
    });
    if (items.length > state.shown) el.list.append(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.shown += STEP; renderList(); }, text: "Show more (" + (items.length - state.shown) + " left)" })));;
    resolveCovers(page.filter(function (it) { return !it.itch; }));
  }

  function effective(id) {
    if (state.log[id]) return state.log[id];
    var it = state.libById.get(id);
    return it ? { status: it.status, sub: it.sub, rating: it.rating, liked: it.liked, more: false, no: false } : {};
  }

  function derivedHas(id) {
    return state.profiles.some(function (p) { return p.entries.some(function (e) { return e.dbId === id && C.statusOf(e).status; }); });
  }

  function writeLog(g, patch) {
    var id = g.id, was = state.log[id] || {}, base = effective(id), it = state.libById.get(id) || {};
    var rec = {
      status: base.status || null, sub: base.sub || null, rating: base.rating == null ? null : base.rating, liked: !!base.liked, more: !!base.more, no: !!base.no,
      title: g.title || was.title || it.title || "", year: g.year || was.year || it.year || null, slug: g.slug || was.slug || it.slug || null,
      cover: g.cover || was.cover || it.cover || null, steam: g.steam || was.steam || it.steam || null, at: was.at || Date.now()
    };
    Object.assign(rec, patch);
    if (rec.status !== "played") rec.sub = null;
    else if (!rec.sub) rec.sub = "played";
    var drop = !rec.status && rec.rating == null && !rec.liked && !rec.more && !rec.no && !derivedHas(id);
    return save("log:", function (log) {
      log = marksOf(log);
      if (drop) delete log[id];
      else log[id] = rec;
      return log;
    }).then(function (log) {
      if (!log) return false;
      state.log = log;
      indexLog();
      return true;
    });
  }

  function effectText(r) {
    var e = C.effectOf(r);
    var parts = [];
    if (r.no) parts.push("hidden from suggestions");
    else if (e.exclude) parts.push("off the suggestion wall, since " + (r.status === "playing" ? "you're playing it" : "you played it"));
    if (e.seed) parts.push((parts.length ? "still " : "") + "tunes suggestions toward games like it");
    if (e.against) parts.push("games like it now rank a bit lower");
    if (e.boost) parts.push("ranks higher on the wall when it fits");
    if (!parts.length) return "No effect on suggestions.";
    var text = parts.length > 2 ? parts.slice(0, -1).join(", ") + ", and " + parts[parts.length - 1] : parts.join(", and ");
    return text.charAt(0).toUpperCase() + text.slice(1) + ".";
  }

  function logBtn(k, label, glyph, pressed, onclick, aria) {
    return h("button", { type: "button", class: "watch-ghost watch-export-btn play-log-btn", "data-k": k, "aria-pressed": String(!!pressed), "aria-label": aria || null, onclick: onclick }, glyph, label);
  }

  function editor(row) {
    var box = h("div", { class: "play-log", role: "group", "aria-label": "Your log" });
    drawEditor(box, row, null);
    return box;
  }

  function drawEditor(box, row, focus) {
    var cur = effective(row.id);
    var rating = cur.rating == null ? null : +cur.rating;
    var change = function (k, patch) {
      freezeSeen(row);
      writeLog(row, patch).then(function () {
        drawEditor(box, row, k);
        return build();
      }).then(function () { if ("more" in patch) near(row); });
    };
    var status = h("div", { class: "mtg-chips play-log-row play-seg", role: "group", "aria-label": "Status" });
    STATUS_NAMES.forEach(function (x) {
      var on = cur.status === x[0] || (x[0] === "wishlist" && cur.status === "backlog");
      status.append(h("button", { type: "button", class: "watch-tab-icon", "data-k": "s-" + x[0], "aria-pressed": String(on), onclick: function () { change("s-" + x[0], { status: on ? null : x[0] }); } }, pic(x[0], ICONS.check), x[1]));
    });
    var subs = null;
    if (cur.status === "played") {
      subs = h("div", { class: "mtg-chips play-log-row play-log-subs", role: "group", "aria-label": "How it ended" });
      SUB_NAMES.forEach(function (x) {
        var on = (cur.sub || "played") === x[0];
        subs.append(h("button", { type: "button", "data-k": "u-" + x[0], "aria-pressed": String(on), onclick: function () { if (!on) change("u-" + x[0], { sub: x[0] }); } }, x[1]));
      });
    }
    var stars = h("div", { class: "play-stars", role: "group", "aria-label": "Rating: " + (rating == null ? "none" : rating + " of 5") + ". Arrow keys change it by half a star, Delete clears it." });
    for (var v = 0.5; v <= 5; v += 0.5) {
      (function (v) {
        var on = rating === v;
        stars.append(h("button", { type: "button", class: "watch-half " + (v % 1 ? "watch-half-l" : "watch-half-r") + (rating != null && v <= rating ? " watch-on" : ""), "data-k": "r-" + v, "aria-label": v + (v === 1 ? " star" : " stars"), "aria-pressed": String(on), tabindex: (rating == null ? v === 0.5 : on) ? "0" : "-1", title: v + "\u2605", onclick: function () { change("r-" + v, { rating: on ? null : v }); } }, icon(ICONS.star)));
      })(v);
    }
    var hot = function (e) {
      var halves = Array.prototype.slice.call(stars.children);
      var at = halves.indexOf(e.target.closest ? e.target.closest(".watch-half") : null);
      stars.classList.toggle("play-hovering", at >= 0);
      halves.forEach(function (b, i) { b.classList.toggle("play-hot", at >= 0 && i <= at); });
    };
    stars.addEventListener("mouseover", hot);
    stars.addEventListener("mouseleave", hot);
    stars.addEventListener("keydown", function (e) {
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (rating != null) change("r-0.5", { rating: null });
        return;
      }
      var step = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
      var next = e.key === "Home" ? 0.5 : e.key === "End" ? 5 : step ? Math.min(5, Math.max(0.5, (rating == null ? 0 : rating) + step)) : null;
      if (next == null) return;
      e.preventDefault();
      if (next !== rating) change("r-" + next, { rating: next });
    });
    var rateRow = h("div", { class: "play-log-rate" }, stars,
      rating == null ? null : h("span", { class: "play-stars-val", "aria-hidden": "true", text: rating + " / 5" }),
      rating != null ? h("button", { type: "button", class: "watch-more-text", "data-k": "r-clear", "aria-label": "Clear rating", onclick: function () { change("r-0.5", { rating: null }); }, text: "Clear" }) : null,
      logBtn("like", cur.liked ? "Liked" : "Like", pic("like", ICONS.heart), cur.liked, function () { change("like", { liked: !cur.liked }); }));
    var hidden = row.collection && state.series.has(row.collection.id);
    var disc = h("div", { class: "watch-row play-actions play-quiet", role: "group", "aria-label": "Suggestions" },
      logBtn("more", "More like this", pic("more-like", ICONS.match), cur.more, function () { change("more", { more: !cur.more, no: false }); }),
      logBtn("no", "Not interested", pic("not-interested", ICONS.cross), cur.no, function () { change("no", { no: !cur.no, more: false }); }),
      row.collection ? logBtn("series", "Hide series", pic("hide-series", ICONS.ban), hidden, function () { hideSeries(row).then(function () { drawEditor(box, row, "series"); }); }, "Hide series: " + row.collection.name) : null);
    var acted = cur.status || cur.rating != null || cur.liked || cur.more || cur.no;
    box.replaceChildren(status, subs || "", rateRow, disc, acted ? h("p", { class: "play-effect", role: "status", "aria-live": "polite", text: effectText(cur) }) : "");
    if (acted) teachDone(true);
    else if (!teachDone()) rateRow.append(h("div", { class: "play-teach-pop", role: "note" }, pic("sparkle", ICONS.star), h("span", { text: "Rate, like or mark games you know. Every one tunes what you're shown next." }),
      h("button", { type: "button", class: "play-teach-x", "aria-label": "Got it, hide this tip", title: "Got it", onclick: function (e) { teachDone(true); e.currentTarget.parentNode.remove(); } }, "\u00d7")));
    if (!focus) return;
    var target = box.querySelector('[data-k="' + focus + '"]') || box.querySelector('[data-k^="' + focus.slice(0, 2) + '"][tabindex="0"]') || box.querySelector('[data-k^="' + focus.slice(0, 2) + '"]');
    if (target) target.focus();
  }

  function renderList() {
    var active = document.activeElement;
    var inTop = !!active && el.top.contains(active);
    var hold = anchor();
    if (!active || (!el.list.contains(active) && !inTop)) { drawList(); settle(hold); return; }
    var cell = active.closest(".play-cell");
    var own = cell ? cell.querySelector(".play-tile") : active.closest(".play-tile");
    var id = !inTop && own ? own.getAttribute("data-id") : null;
    var k = active.classList.contains("play-quick-btn") ? active.getAttribute("data-k") : null;
    var more = active.classList.contains("watch-more");
    if (!id && more && state.wantFocus) { id = state.wantFocus.id; k = state.wantFocus.k; }
    var before = el.list.querySelectorAll(".play-tile");
    var at = own && !inTop ? Array.prototype.indexOf.call(before, own) : -1;
    drawList();
    settle(hold);
    var shown = function (n) { return n && n.offsetParent !== null ? n : null; };
    var tiles = el.list.querySelectorAll(".play-tile");
    var again = inTop && !el.top.hidden ? shown(k && el.top.querySelector('.play-quick-btn[data-k="' + k + '"]')) || shown(el.top.querySelector(".play-top-poster")) : null;
    var same = id && el.list.querySelector('.play-tile[data-id="' + CSS.escape(id) + '"]');
    if (!again && same) again = (k && shown(same.parentNode.querySelector('.play-quick-btn[data-k="' + k + '"]'))) || same;
    state.wantFocus = !same && id && el.list.querySelector('.watch-more[aria-disabled="true"]') ? { id: id, k: k } : null;
    if (!again && more) again = el.list.querySelector(".watch-more") || tiles[before.length] || tiles[tiles.length - 1];
    if (!again) again = tiles[Math.min(Math.max(at, 0), tiles.length - 1)] || el.list.querySelector("button") || el.below.querySelector('[aria-pressed="true"]') || el.filters.querySelector('[aria-pressed="true"]');
    if (again && again !== document.activeElement) again.focus();
  }

  function generic() { return state.browse || !state.seeds.a.length || (!!state.b && !state.seeds.b.length); }

  function backdrop() {
    var kind = (/[?&]bg=([a-e]|none)/.exec(location.search) || [])[1] || "e";
    if (kind === "none") return;
    var root = area.querySelector(".watch.play") || area;
    var layer = root.querySelector(".play-bgx") || root.insertBefore(h("div", { class: "play-bgx", "aria-hidden": "true" }), root.firstChild);
    document.body.classList.add("play-bg-" + kind);
    if (!state.scrollWatch) {
      state.scrollWatch = true;
      var mark = function () { document.body.classList.toggle("play-scrolled", window.scrollY > 40); };
      window.addEventListener("scroll", mark, { passive: true });
      mark();
    }
    var covers = visibleRows().map(function (r) { return r.cover; }).filter(Boolean);
    if (kind === "b") layer.replaceChildren.apply(layer, covers.slice(0, 24).map(function (c) { return h("img", { src: c.replace(/\/t_cover_big(_2x)?\//, "/t_cover_small/"), alt: "", loading: "lazy", decoding: "async" }); }));
    if (kind === "c" && covers[0]) layer.style.setProperty("--play-bgx", "url(\"" + covers[0].replace(/\/t_cover_big(_2x)?\//, "/t_cover_small/") + "\")");
  }

  function drawList() {
    if (state.seenKey !== wallKey()) { state.seenKey = wallKey(); state.seenMax = 0; }
    if (state.frozen && (state.frozen.key !== wallKey() || state.search)) state.frozen = null;
    el.fresh.hidden = true;
    state.drawn = null;
    backdrop();
    el.list.classList.remove("play-itch");
    var search = state.search;
    var view = state.filters.view;
    if (picker) el.start.hidden = !state.startOn || view !== "all" || !!search;
    if (view === "itch" && !search) {
      el.list.setAttribute("data-size", state.filters.size);
      renderTop([]);
      setList(renderItch());
      return;
    }
    if (view === "library" && !search) {
      el.list.setAttribute("data-size", state.filters.size);
      el.list.replaceChildren();
      renderTop([]);
      renderLibrary();
      return;
    }
    var rows = search ? search.rows || [] : visibleRows();
    if (!search) { steamInfo(); aiInfo(); }
    renderTop(search ? [] : rows);
    if (!search && state.topRow && !el.top.hidden) rows = rows.filter(function (r) { return r !== state.topRow; });
    if (!search) rows = thaw(rows);
    if (state.frozen) state.shown = Math.max(state.shown, state.frozen.rows.length);
    el.list.setAttribute("aria-label", search ? "Search results" : generic() ? "Popular games" : state.b ? "Games for both of you" : "Games for you");
    var wall = state.filters.layout === "wall";
    el.list.classList.toggle("play-wall", wall);
    el.list.setAttribute("data-size", state.filters.size);
    var kids = [];
    if (search) {
      kids.push(h("div", { class: "watch-similar watch-search-head", role: "status" },
        h("span", null, search.rows ? (search.rows.length ? "Results for " : "") : "Searching for ", search.rows && !search.rows.length ? (search.error || "No games found for “" + search.q + "”.") : h("strong", { text: search.q })),
        search.error && search.again ? h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { search.again(); }, text: "Try again" }) : null,
        h("button", { type: "button", class: "watch-ghost", onclick: function () { state.search = null; renderList(); }, text: "Back to picks" })));
    } else if (!rows.length && !(state.topRow && !el.top.hidden) && (state.rows.length || state.browse || down())) {
      kids.push(emptyNote());
      var failed = moreState().failed;
    }
    if (!search) state.drawn = rows.slice(0, state.shown);
    rows.slice(0, state.shown).forEach(function (row) { kids.push(wall ? dress(tile(row), row, state.log[row.id]) : card(row)); });
    var ended = !search && rows.length && rows.length <= state.shown && moreState().ended;
    if (ended) kids.push(h("p", { class: "watch-meta play-wall-end", role: "status" }, "No more games came back for these filters. ", h("button", { type: "button", class: "watch-more-text", onclick: function () { var m = moreState(); m.done = m.ended = false; m.auto = 0; loadMore(); }, text: "Try again" })));
    if (rows.length > state.shown) kids.push(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.shown += STEP; renderList(); }, text: "Show more (" + (rows.length - state.shown) + " left)" })));
    else if (!search && !failed && state.filters.view !== "library" && !down() && !moreState().done && (rows.length || moreState().failed || moreState().auto >= AUTO_PAGES)) {
      var m = moreState();
      kids.push(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", "aria-disabled": m.busy ? "true" : null, onclick: function (e) { if (m.busy) return; m.failed = false; m.auto = e.isTrusted ? 0 : m.auto + 1; loadMore(); }, text: m.busy ? "Loading more games…" : m.failed ? "Couldn't load more games. Try again" : "Load more games" }), m.failed || m.auto >= AUTO_PAGES));
    }
    setList(kids);
    if (!search) fill(rows.length);
  }

  function renderTop(rows) {
    var held = new Set(state.frozen ? state.frozen.rows.map(idOf) : []);
    var cand = rows.filter(function (r) { return !state.libById.has(r.id); });
    var free = cand.filter(function (r) { return !held.has(idOf(r)); });
    var top = (free.length ? free : cand).slice(0, 5);
    var show = opt("toppick") && !generic() && !state.search && state.filters.view === "all" && top.length > 0;
    el.top.hidden = !show;
    state.topRow = null;
    if (!show) { el.top.replaceChildren(); return; }
    var at = Math.max(0, Math.min(state.topAt || 0, top.length - 1));
    var row = top[at];
    state.topRow = row;
    var title = row.title || "";
    el.top.setAttribute("aria-label", state.b ? "Top pick for you both" : "Top pick for you");
    var why = reasonOf(row);
    var seed = (row.fromA || [])[0] || (row.fromB || [])[0];
    var big = row.cover ? row.cover.replace(/\/t_cover_big(_2x)?\//, "/t_cover_big/") : null;
    var step = function (d, cls) {
      return h("button", { type: "button", class: "watch-icon play-top-step " + cls, "aria-label": d < 0 ? "Previous top pick" : "Next top pick", title: d < 0 ? "Previous top pick" : "Next top pick", onclick: function () {
        state.topAt = (at + d + top.length) % top.length;
        renderList();
        if (!reduce.matches) el.top.querySelectorAll(".play-top-poster, .play-top-text, .play-top-bg").forEach(function (n) {
          n.animate(n.classList.contains("play-top-bg") ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateX(" + d * 12 + "px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        });
        var again = el.top.querySelector("." + cls);
        if (again) again.focus();
      } }, icon(d < 0 ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"));
    };
    var reason = !why ? null : /^like /.test(why) ? "Plays like " + why.slice(5) : why.charAt(0).toUpperCase() + why.slice(1);
    var topKey = row.id + "|" + at + "|" + top.length + "|" + reason + "|" + (state.b || "");
    if (state.topKey === topKey && state.topBar && el.top.contains(state.topBar)) {
      var sync = quickSync.get(state.topBar);
      if (sync) sync();
      return;
    }
    state.topKey = topKey;
    state.topBar = quickBar(row);
    setKids(el.top, [
      big ? h("div", { class: "play-top-bg", "aria-hidden": "true", style: "background-image:url(\"" + big + "\")" }) : null,
      h("button", { type: "button", class: "play-top-poster", "aria-label": "Open " + title, onclick: function () { openDetail(row); } }, coverImg(row)),
      h("div", { class: "play-top-text" },
        h("p", { class: "play-top-eyebrow", text: state.b ? "Top pick for you both" : "Top pick for you" }),
        h("h2", { class: "play-top-title" }, h("span", { class: "play-tile-short" }, h("span", { class: "play-tile-run", text: title }))),
        h("p", { class: "play-top-meta" }, row.year ? h("span", { class: "watch-year", text: String(row.year) }) : null, reason ? h("span", { class: "play-top-why" }, h("span", { class: "play-like-mark", "aria-hidden": "true", text: "\u2248" }), seed ? seedArt({ id: seed.dbId, icon: seed.icon, steam: seed.steam }) : null, h("span", { class: "play-tile-short" }, h("span", { class: "play-tile-run", text: reason }))) : null),
        h("div", { class: "play-top-acts" }, state.topBar, h("button", { type: "button", class: "watch-ghost play-top-open", onclick: function () { openDetail(row); } }, "Open"))),
      top.length > 1 ? h("div", { class: "play-top-nav" }, step(-1, "play-top-prev"), h("span", { class: "play-top-n", text: (at + 1) + " / " + top.length }), step(1, "play-top-next")) : null]);
  }

  function moreState() {
    var key = browseKey();
    if (!state.more || state.more.key !== key || state.more.build !== state.build) state.more = { key: key, build: state.build, params: discoverParams(), page: state.browse && key === state.browsed ? 1 : 0, done: !!(state.browse && key === state.browsed && state.browseEnd), busy: false, failed: false, auto: 0 };
    return state.more;
  }

  function down() { return !state.rows.length && !!(state.failed || moreState().failed); }

  function failNote(error, again) {
    return h("div", { class: "play-empty", role: "status" },
      h("p", { class: "watch-meta", text: error && error.kind === "empty" ? "Couldn't match your games right now." : errorText(error) }),
      h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { if (again) again(); else retry(); }, text: "Try again" }));
  }

  function fill(visible) {
    if (state.filters.view !== "all" || state.search || visible >= PAGE || state.failed) return;
    var m = moreState();
    if (m.done || m.busy || m.failed || m.auto >= AUTO_PAGES) return;
    m.auto += 1;
    loadMore();
  }

  function emptyNote() {
    var f = state.filters, m = moreState();
    if (down()) return failNote(state.failed || m.failed);
    var looking = h("p", { class: "watch-meta", role: "status", text: "Looking for games that match these filters…" });
    if (!m.done && !m.failed && m.auto < AUTO_PAGES) return looking;
    if (m.failed) return failNote(m.failed, function () { m.failed = false; m.auto = 0; loadMore(); });
    var reset = function (text, clear) { return h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { clear(); changed(); renderFilters(); renderList(); }, text: text }); };
    var box = function (text) { return h.apply(null, ["div", { class: "play-empty", role: "status" }, h("p", { class: "watch-meta", text: text })].concat(Array.prototype.slice.call(arguments, 1))); };
    if (f.yearMin != null || f.yearMax != null) {
      if (platformSlugs() && probe() === "busy") return looking;
      var years = visibleRows(true).map(function (r) { return r.year; }).filter(Boolean);
      var below = years.filter(function (y) { return f.yearMin != null && y < f.yearMin; }), above = years.filter(function (y) { return f.yearMax != null && y > f.yearMax; });
      var near = [below.length ? Math.max.apply(null, below) : null, above.length ? Math.min.apply(null, above) : null].filter(function (y) { return y != null; });
      if (near.length) {
        var names = platformNames();
        var span = (f.yearMin != null ? f.yearMin : "any year") + "–" + (f.yearMax != null ? f.yearMax : "now");
        return box((names ? names + " games" : "Games that match these filters") + " here came out closest in " + near.join(" and ") + ", outside your year filter (" + span + ").",
          reset("Clear year filter", function () { f.yearMin = null; f.yearMax = null; }));
      }
    }
    if (opt("prices") && (f.sale || f.minDiscount || f.priceMin != null || f.priceMax != null)) {
      return box("No games here match your price filters. Prices come from Steam, so games without a Steam price are left out too.",
        reset("Clear price filters", function () { f.sale = false; f.minDiscount = null; f.priceMin = null; f.priceMax = null; }));
    }
    return box("No games match these filters. Remove a tag or platform, or widen the year.",
      reset("Clear filters", function () {
        ["platforms", "slugs", "tags", "noTags", "steamTags"].forEach(function (k) { f[k] = new Set(); });
        f.yearMin = f.yearMax = f.priceMin = f.priceMax = f.minDiscount = null;
        f.sale = false;
      }),
      h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { retry(); }, text: "Try again" }));
  }

  function platformNames() {
    var f = state.filters, list = Array.isArray(state.platformList) ? state.platformList : [];
    return PLATFORM_NAMES.filter(function (p) { return f.platforms.has(p[0]); }).map(function (p) { return p[1]; }).concat(Array.from(f.slugs).map(function (sl) { var pl = list.filter(function (x) { return x.slug === sl; })[0]; return pl ? pl.name : sl; })).join(", ");
  }

  function probe() {
    var params = discoverParams();
    delete params.from;
    delete params.to;
    var key = state.build + JSON.stringify(params);
    state.probed = state.probed || {};
    if (state.probed[key]) return state.probed[key];
    state.probed[key] = "busy";
    var token = state.build;
    db.discover(params, 1).then(function (res) {
      state.probed[key] = "done";
      if (token !== state.build) return;
      addFound(res.rows);
      renderList();
    }, function () { state.probed[key] = "done"; if (token === state.build) renderList(); });
    return "busy";
  }

  function addFound(list) {
    var have = new Set(state.rows.map(function (r) { return r.id; }));
    var own = state.own || {};
    var by = function (x, y, id) { var out = []; if (own[x] && own[x].has(id)) out.push("a"); if (own[y] && own[y].has(id)) out.push("b"); return out; };
    state.batch = (state.batch || 0) + 1;
    var fresh = list.filter(function (g) { return !have.has(g.id) && !(state.exclude && C.excluded(g, state.exclude)); }).map(function (g) { return Object.assign({}, BLANK, g, { ownedBy: by("a", "b", g.id), wishBy: by("wishA", "wishB", g.id), page: state.batch }); });
    state.rows = state.rows.concat(fresh);
  }

  function loadMore() {
    var more = moreState();
    if (more.busy || more.done) return;
    var token = state.build;
    more.busy = true;
    var btn = el.list.querySelector(".watch-more");
    if (btn && !/Show more/.test(btn.textContent)) { btn.setAttribute("aria-disabled", "true"); btn.textContent = "Loading more games…"; }
    db.discover(more.params, more.page + 1).then(function (res) {
      if (token !== state.build) return;
      if (!res.rows.length) { more.done = more.ended = true; return; }
      more.page += 1;
      if (more.page >= res.pages) more.done = true;
      addFound(res.rows);
      state.shown += STEP;
      clearFail();
    }, function (error) { more.failed = error; fail(error); }).then(function () {
      more.busy = false;
      if (token === state.build) renderList();
      prefetchNext();
    });
  }

  function prefetchNext() {
    var more = moreState();
    if (more.busy || more.done || more.failed || more.prefetched === more.page + 1) return;
    more.prefetched = more.page + 1;
    var run = function () { db.discover(more.params, more.page + 1).catch(function () { more.prefetched = 0; }); };
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 3000 }); else setTimeout(run, 800);
  }

  function autoMore(button, manual) {
    prefetchNext();
    if (!window.IntersectionObserver || manual || button.disabled || button.getAttribute("aria-disabled") === "true") return button;
    var seen = new IntersectionObserver(function (list) {
      if (!list.some(function (e) { return e.isIntersecting; }) || !button.isConnected) return;
      seen.disconnect();
      var keep = document.activeElement === button;
      button.click();
      if (keep) { var next = el.list.querySelector(".watch-more"); if (next) next.focus(); }
    }, { rootMargin: "800px 0px" });
    seen.observe(button);
    return button;
  }

  function modeText(row) {
    var m = C.modesOf(row);
    return MODES.filter(function (x) { return m[x[0]]; }).map(function (x) { return x[1]; }).join(", ");
  }

  function platformText(row) {
    var groups = C.PLATFORMS || {};
    var have = new Set(row.platforms || []);
    return PLATFORM_NAMES.filter(function (p) { return (groups[p[0]] || []).some(function (s) { return have.has(s); }); }).map(function (p) { return p[1]; }).join(", ");
  }

  function reasonOf(row) { return state.browse ? "" : C.reason(row, state.a || "You", state.b || ""); }

  function metaChips(row) {
    var box = h("ul", { class: "play-meta", "aria-label": "About this game" });
    var chip = function (glyph, text, kind) { box.append(h("li", { class: "play-meta-chip play-meta-" + kind }, glyph, h("span", { text: text }))); };
    (row.genres || []).slice(0, 3).forEach(function (g) { chip(h("span", { class: "play-meta-dot", "aria-hidden": "true" }), g, "genre"); });
    var m = C.modesOf(row);
    MODES.forEach(function (x) { if (m[x[0]]) chip(pic(MODE_TAGS[x[0]][1], ICONS.person), x[1], "mode"); });
    if (row.players) chip(pic("multiplayer", ICONS.person), "Up to " + row.players, "players");
    var groups = C.PLATFORMS || {}, left = (row.platforms || []).slice();
    var list = Array.isArray(state.platformList) ? state.platformList : [];
    var named = function (sl) { var pl = list.filter(function (x) { return x.slug === sl; })[0]; var n = pl ? pl.name : sl; return sl === "win" ? "PC" : n.replace(/^(Nintendo|Sony|Microsoft|Sega) (?=[A-Za-z])/, ""); };
    PLATFORM_NAMES.forEach(function (p) {
      var mine = (groups[p[0]] || []).filter(function (sl) { return left.indexOf(sl) >= 0; });
      if (!mine.length) return;
      left = left.filter(function (sl) { return mine.indexOf(sl) < 0; });
      chip(platMark(QUICK_BRANDS[p[0]]), mine.map(named).join(", "), "platform play-plat-" + p[0]);
    });
    if (left.length) chip(null, left.map(named).join(", "), "platform");
    var more = moreTags(row);
    if (!more.length) return box;
    var open = state.metaOpen === row.id;
    var items = more.map(function (t) {
      var li = h("li", { class: "play-meta-more", hidden: !open });
      li.append(/^(genre|theme|view):./.test(t) ? h("button", { type: "button", class: "play-meta-chip play-meta-tag", title: "Show only games tagged " + tagName(t), onclick: function () {
        state.filters.tags.add(t);
        state.filters.noTags.delete(t);
        state.metaOpen = null;
        changed();
        detailBox.close();
      } }, h("span", { text: tagName(t) })) : h("span", { class: "play-meta-chip play-meta-tag", text: t }));
      box.append(li);
      return li;
    });
    var label = h("span", { text: open ? "Fewer tags" : "Tags +" + more.length });
    box.append(h("li", { class: "play-meta-more" }, h("button", { type: "button", class: "play-meta-chip play-meta-toggle", "data-k": "tags", "aria-expanded": String(open), onclick: function (e) {
      open = !open;
      state.metaOpen = open ? row.id : null;
      items.forEach(function (li) { li.hidden = !open; });
      e.currentTarget.setAttribute("aria-expanded", String(open));
      label.textContent = open ? "Fewer tags" : "Tags +" + more.length;
    } }, label)));
    return box;
  }

  function moreTags(row) {
    var seen = new Set((row.genres || []).slice(0, 3).map(function (g) { return "genre:" + g; }));
    var out = [];
    [["genre", row.genres], ["theme", row.themes], ["view", row.perspectives]].forEach(function (k) {
      (k[1] || []).forEach(function (n) { var t = k[0] + ":" + n; if (n && !seen.has(t)) { seen.add(t); out.push(t); } });
    });
    var names = new Set(out.map(tagName).concat((row.genres || []).slice(0, 3)).map(function (n) { return n.toLowerCase(); }));
    (row.keywords || []).forEach(function (n) { if (typeof n === "string" && n.trim() && out.length < 30 && !names.has(n.toLowerCase())) { names.add(n.toLowerCase()); out.push(n); } });
    return out;
  }

  function priceTag(p) {
    if (!p) return null;
    if (p.free) return h("span", { class: "play-price", text: "Free" });
    return h("span", { class: "play-price" + (p.discount ? " play-price-sale" : "") }, p.discount ? h("b", { text: "-" + p.discount + "%" }) : null, h("span", { text: String(p.text || "").replace(/\s+[A-Z]{3}$/, "") }));
  }

  function clampedDesc(text) {
    var p = h("p", { class: "watch-overview play-clamp", text: text });
    if (text.length <= 260) return p;
    return h("div", { class: "play-desc" }, p, h("button", { type: "button", class: "play-desc-more", "aria-expanded": "false", onclick: function (e) {
      var open = !p.classList.toggle("play-clamp");
      e.currentTarget.setAttribute("aria-expanded", String(open));
      e.currentTarget.firstChild.textContent = open ? "Less" : "More";
    } }, h("span", { text: "More" }), pic("next")));
  }

  function hrs(sec) { var h0 = sec / 3600; return h0 < 1 ? "<1 h" : (h0 < 10 ? Math.round(h0 * 2) / 2 : Math.round(h0)) + " h"; }

  function beatTag(b) { return b && b.main ? h("span", { class: "play-price", text: hrs(b.main) }) : null; }

  function beatLabel(b) {
    if (!b || !b.main) return "";
    return ", main story " + hrs(b.main) + (b.full ? ", 100% " + hrs(b.full) : "");
  }

  function priceLabel(p) {
    if (!p) return "";
    return p.free ? ", free" : ", " + p.text + (p.discount ? ", " + p.discount + "% off, was " + p.was : "");
  }

  function money(n) {
    var cur = (state.rows.filter(function (r) { return r.price && r.price.currency; })[0] || { price: {} }).price.currency;
    try { return cur ? new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n) : String(n); } catch (e) { return String(n); }
  }

  function priceTop() {
    var top = 0;
    state.rows.forEach(function (r) { if (r.price && !r.price.free) top = Math.max(top, (r.price.final || 0) / 100); });
    return Math.max(5, Math.ceil(top / 5) * 5);
  }

  function priceFmt(v, atLo, atHi) { return money(v) + (atHi ? "+" : ""); }

  function steamInfo() {
    if (!db.steamTags || state.steamBusy) return;
    var batch = state.rows.filter(function (r) { return r.steam && r.sinfo !== true && (r.sinfo || 0) < 3; }).slice(0, 30);
    if (!batch.length) return;
    state.steamBusy = true;
    var token = state.build;
    batch.forEach(function (r) { r.sinfo = (r.sinfo || 0) + 1; });
    var ids = batch.map(function (r) { return String(r.steam); });
    var none = function () { return {}; };
    Promise.all([db.steamTags(ids).catch(none), db.steamPrices(ids, region()).catch(none)]).then(function (res) {
      batch.forEach(function (r) {
        var k = String(r.steam);
        if (res[0][k]) r.stags = res[0][k];
        if (res[1][k]) r.price = res[1][k];
        if (k in res[0] && k in res[1]) r.sinfo = true;
      });
    }).then(function () {
      state.steamBusy = false;
      if (token === state.build && opt("prices") && state.priceTop !== priceTop() && !state.closePop && !el.filters.contains(document.activeElement)) renderFilters();
      if (token === state.build && state.filters.view === "all" && !state.search) renderList();
      else steamInfo();
    });
  }

  function aiInfo() {
    if (!db.steamAi || state.aiBusy || !opt("hideAi")) return;
    var batch = state.rows.filter(function (r) { return r.steam && r.ai === undefined; }).slice(0, 30);
    if (!batch.length) return;
    state.aiBusy = true;
    var token = state.build;
    batch.forEach(function (r) { r.ai = null; });
    db.steamAi(batch.map(function (r) { return String(r.steam); })).then(function (res) {
      batch.forEach(function (r) { var v = res[String(r.steam)]; r.ai = typeof v === "string" || v === false ? v : null; });
    }, function () {}).then(function () {
      state.aiBusy = false;
      if (token === state.build && state.filters.view === "all" && !state.search) renderList();
      else aiInfo();
    });
  }

  function region() {
    var tags = [].concat(navigator.languages || [], navigator.language || [], Intl.DateTimeFormat().resolvedOptions().locale || []);
    for (var i = 0; i < tags.length; i++) { var m = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(tags[i]); if (m) return m[1].toUpperCase(); }
    return "US";
  }

  function steamExtras(row) {
    var redraw = function () { if (detailBox.open && detailBox.dataset.id === String(row.id)) refillDetail(row); };
    var failed = function () { row.extraFailed = true; redraw(); };
    if (db.beat && row.beat === undefined && opt("hltb")) {
      row.beat = null;
      db.beat(row.id).then(function (b) { row.beat = b; if (b) redraw(); }, failed);
    }
    if (!row.playthrough && db.playthrough && opt("video")) {
      row.playthrough = [];
      db.playthrough(row.title || "").then(function (list) { row.playthrough = list; if (list.length) redraw(); }, function () {});
    }
    if (!row.steam) return;
    if (db.steamAi && row.ai === undefined) {
      row.ai = null;
      db.steamAi([String(row.steam)]).then(function (res) { var v = res[String(row.steam)]; row.ai = typeof v === "string" || v === false ? v : null; if (row.ai) redraw(); }, function () {});
    }
    if (db.community && opt("community") && !row.community) {
      row.community = [];
      db.community(row.steam).then(function (list) { row.community = list; if (list.length) redraw(); }, failed);
    }
    if (row.extras) return;
    row.extras = true;
    if (db.price) db.price(row.steam, region()).then(function (p) { row.price = p; if (p) redraw(); }, failed);
  }

  function teachDone(set) {
    try {
      if (set) localStorage.setItem("play-teach-done", "1");
      return localStorage.getItem("play-teach-done") === "1";
    } catch (e) { return !!set; }
  }

  function whyPill(row, why) {
    var label = why.charAt(0).toUpperCase() + why.slice(1);
    var seeds = (row.fromA || []).concat(row.fromB || []).filter(function (x, i, all) { return x && all.indexOf(x) === i; }).slice(0, 2);
    var arts = seeds.map(function (x) { return seedArt({ id: x.dbId, icon: x.icon, steam: x.steam }); }).filter(Boolean);
    var glyph = seeds.length ? "more-like" : /owns it$/.test(why) ? "library" : /wants it$/.test(why) ? "wishlist" : "more-like";
    var box = h("p", { class: "watch-why play-why" + (row.both ? " watch-both" : "") + (arts.length ? " play-why-art" : ""), "data-tip": seeds.length ? "Like " + seeds.map(function (x) { return x.title; }).filter(Boolean).join(" and ") : label, tabindex: arts.length ? "0" : null }, seeds.length ? h("span", { class: "play-like-mark", "aria-hidden": "true", text: "\u2248" }) : pic(glyph, ICONS.match));
    arts.forEach(function (a) { box.append(a); });
    box.append(h("span", { class: arts.length ? "sr-only" : null, text: arts.length ? box.getAttribute("data-tip") : label }));
    return box;
  }

  function card(row, inDialog) {
    var title = row.title || "";
    var poster = row.cover ? h("img", { src: row.cover, alt: "", width: "330", height: "220", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } }) : null;
    var bits = [(row.genres || []).slice(0, 3).join(", "), modeText(row), row.players ? "up to " + row.players + " players" : "", platformText(row)].filter(Boolean).join(" · ");
    var owned = [];
    var names = { a: state.a, b: state.b };
    var ownBy = row.ownedBy || [], wishBy = row.wishBy || [];
    if (ownBy.length === 2) owned.push("You both own it");
    else ownBy.forEach(function (s) { owned.push(names[s] + " owns it"); });
    wishBy.forEach(function (s) { owned.push(names[s] + " wants to play it"); });
    if (row.series) owned.push(row.series + " more in the " + (row.collection ? row.collection.name : "same") + " series");
    var why = reasonOf(row);
    var actions = inDialog ? editor(row) : h("div", { class: "watch-row play-actions" },
      h("button", { type: "button", class: "watch-ghost watch-export-btn", "aria-label": "Log it: " + title, onclick: function () { openDetail(row); } }, pic("played", ICONS.star), "Log it"));
    var desc = !row.description ? null : inDialog ? clampedDesc(row.description) : h("p", { class: "watch-overview", text: row.description });
    var info = h("div", { class: "watch-info" },
      h("h3", null, title, " ", h("span", { class: "watch-year", text: row.year ? String(row.year) : "" }), inDialog && row.ai ? h("span", { class: "play-ai play-tip", tabindex: "0", "data-tip": "AI disclosure on Steam: " + row.ai, "aria-label": "Discloses AI-generated content on Steam: " + row.ai, text: "AI" }) : null),
      inDialog ? metaChips(row) : h("p", { class: "watch-meta", text: bits }),
      why ? whyPill(row, why) : null,
      owned.length ? h("p", { class: "watch-meta watch-seen-by", text: owned.join(" · ") }) : null,
      desc,
      actions,
      h("div", { class: "watch-links" + (inDialog ? " play-links" : "") },
        row.steam ? nameFrom(h("a", { class: "watch-ghost watch-export-btn play-steam-link", href: "https://store.steampowered.com/app/" + row.steam + "/", target: "_blank", rel: "noopener" }, pic("import-steam"), "Steam", " ", opt("prices") ? priceTag(row.price) : null), title + (opt("prices") ? priceLabel(row.price) : "")) : null,
        row.steam ? h("a", { class: "watch-ghost watch-export-btn", href: "https://steamdb.info/app/" + row.steam + "/", target: "_blank", rel: "noopener", "aria-label": "SteamDB price history: " + title }, pic("sort-rating"), "SteamDB") : null,
        inDialog && title ? nameFrom(h("a", { class: "watch-ghost watch-export-btn", href: "https://howlongtobeat.com/?q=" + encodeURIComponent(title), target: "_blank", rel: "noopener", title: opt("hltb") ? beatLabel(row.beat).slice(2) || null : null }, pic("sort-hours"), "HLTB", " ", opt("hltb") ? beatTag(row.beat) : null), "How long to beat " + title + (opt("hltb") ? beatLabel(row.beat) : "")) : null,
        row.slug ? h("a", { class: "watch-ghost watch-export-btn", href: "https://www.backloggd.com/games/" + row.slug + "/", target: "_blank", rel: "noopener", "aria-label": "Backloggd: " + title }, pic("import-backloggd"), "Backloggd") : null,
        row.slug ? h("a", { class: "watch-ghost watch-export-btn", href: "https://www.igdb.com/games/" + row.slug, target: "_blank", rel: "noopener", "aria-label": "IGDB: " + title }, pic("igdb"), "IGDB") : null,
        inDialog && row.steam ? h("a", { class: "watch-ghost watch-export-btn play-link-icon", href: "https://www.protondb.com/app/" + row.steam, target: "_blank", rel: "noopener", "aria-label": "ProtonDB, Linux and Steam Deck reports: " + title, title: "ProtonDB: Linux and Steam Deck reports" }, brand("linux")) : null,
        inDialog ? copyLink("game=" + row.id, title) : null));
    return h("article", { class: "watch-card play-card", "data-id": String(row.id) }, h("div", { class: "watch-side" }, h("div", { class: "watch-poster" }, poster)), info);
  }

  function savedOpts(fresh) {
    if (state.opts && !fresh) return state.opts;
    var o = {};
    try { o = JSON.parse(localStorage.getItem("play-settings") || "{}") || {}; } catch (e) { o = state.opts || {}; }
    if (typeof o !== "object" || Array.isArray(o)) o = {};
    if (!("itch" in o)) { try { if (localStorage.getItem("play-itch") === "1") o.itch = true; } catch (e) {} }
    state.opts = o;
    return o;
  }

  function opt(k) {
    var o = savedOpts();
    if (typeof o[k] === "boolean") return o[k];
    var d = SETTINGS.reduce(function (all, g) { return all.concat(g[2]); }, []).filter(function (s) { return s[0] === k; })[0];
    return d ? d[3] : false;
  }

  function setOpt(k, v) {
    savedOpts(true)[k] = !!v;
    try {
      localStorage.setItem("play-settings", JSON.stringify(state.opts));
      if (chan) chan.postMessage("settings");
    } catch (e) { note(state.note = NOTES.settings); }
    applyOpts();
    if (k === "itch" && !v && state.filters.view === "itch") { state.filters.view = "all"; saveFilters(false); }
    if (k === "hideAi" && v) aiInfo();
    renderFilters();
    renderList();
    var id = detailBox.open && detailBox.dataset.id;
    var row = id && state.rows.filter(function (r) { return String(r.id) === id; })[0];
    if (row && !detailBox.classList.contains("play-itch-detail")) { steamExtras(row); refillDetail(row); }
  }

  function applyOpts() {
    var root = area.querySelector(".watch.play") || area;
    ["prices", "quick", "reason"].forEach(function (k) { root.classList.toggle("play-no-" + k, !opt(k)); });
    detailBox.classList.toggle("play-no-prices", !opt("prices"));
  }

  function itchOn() { return opt("itch"); }

  function itchFixed() {
    var f = state.filters;
    var parts = [];
    if (f.itchSort && f.itchSort !== "popular" && f.itchSort !== "foryou") parts.push(f.itchSort);
    if (f.itchAdult) parts.push("tag-nsfw");
    if (f.itchPrice) parts.push(f.itchPrice);
    return parts;
  }

  function itchRoom() { return 5 - itchFixed().length - (state.filters.itchPlat ? 1 : 0); }

  function itchSlots() {
    var f = state.filters;
    var parts = itchFixed(), room = itchRoom(), dropped = [], seen = new Set(parts);
    var add = function (slug, name) {
      if (seen.has(slug)) return;
      seen.add(slug);
      if (room > 0) { parts.push(slug); room--; } else dropped.push(name);
    };
    f.itchTags.forEach(function (slug) { add(slug, slug.replace(/^(tag|genre)-/, "").replace(/-/g, " ")); });
    Array.from(f.tags).forEach(function (t) { if (ITCH_TAGS[t]) add(ITCH_TAGS[t], tagName(t)); });
    if (f.itchPlat) parts.push("platform-" + f.itchPlat);
    return { parts: parts, dropped: dropped };
  }

  function itchBase() { return itchSlots().parts; }

  function itchTaste() { return Array.from(itchWeights().values()).some(function (x) { return x > 0; }); }

  function itchPath() { return itchBase().join("/"); }

  function itchSlug(name) {
    var n = String(name || "").toLowerCase().trim();
    if (!n) return "";
    if (n === "role playing" || n === "rpg") return "genre-rpg";
    if (/^(action|adventure|puzzle|platformer|shooter|simulation|strategy|racing|sports|fighting|survival|educational|rhythm|visual novel|interactive fiction|card game)$/.test(n)) return (n === "card game" ? "tag-" : "genre-") + n.replace(/\s+/g, "-");
    return "tag-" + n.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  var ITCH_PREFIX = { g: "genre:", t: "theme:", p: "view:" };

  function itchWeights() {
    var w = new Map();
    var add = function (slug, x) { if (slug && /^[a-z0-9-]{1,40}$/.test(slug)) w.set(slug, (w.get(slug) || 0) + x); };
    state.taste.forEach(function (t) {
      t.v.forEach(function (x, k) {
        var pre = ITCH_PREFIX[k.charAt(0)];
        if (x > 0 && pre) add(ITCH_TAGS[pre + k.slice(2)], x);
      });
    });
    Object.keys(state.ilog).forEach(function (url) {
      var rec = state.ilog[url];
      var x = rec.no ? -0.4 : rec.more ? 0.5 : rec.status === "played" || rec.status === "playing" ? 0.25 : rec.status === "wishlist" ? 0.15 : 0;
      if (!x) return;
      (rec.genres || []).concat(rec.tags || []).forEach(function (n) { add(itchSlug(n), x); });
    });
    return w;
  }

  function itchFeeds() {
    var base = itchBase();
    if (state.filters.itchSort !== "foryou") return [{ path: base.join("/"), slug: "", w: 1 }];
    var used = new Set(base);
    var top = Array.from(itchWeights()).filter(function (x) { return x[1] > 0 && !used.has(x[0]) && x[0] !== "tag-singleplayer"; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4);
    if (!top.length || base.length >= 5) return [{ path: base.join("/"), slug: "", w: 1 }];
    return top.map(function (x) { return { path: base.concat([x[0]]).join("/"), slug: x[0], w: x[1] }; });
  }

  function itchHidden(r) {
    var rec = state.ilog[r.url];
    return !!rec && (rec.no || rec.status === "played" || rec.status === "playing");
  }

  function itchFitText(r) {
    var names = (r.hits || []).map(function (slug) { return slug.replace(/^(genre|tag)-/, "").replace(/-/g, " "); });
    return names.length ? names.slice(0, 2).join(", ") : "";
  }

  function itchEmptyText() {
    var f = state.filters, fixes = [];
    if (f.itchTags.size || Array.from(f.tags).some(function (t) { return ITCH_TAGS[t]; })) fixes.push("remove a tag");
    if (f.itchPrice) fixes.push("turn off " + (f.itchPrice === "free" ? "Free only" : "On sale"));
    if (f.itchPlat) fixes.push("turn off " + { windows: "Windows", web: "Browser", linux: "Linux" }[f.itchPlat]);
    if (f.itchAdult) fixes.push("turn off 18+ only");
    if (!fixes.length) return "itch.io sent no games right now. Try again later.";
    var text = fixes.length > 1 ? fixes.slice(0, -1).join(", ") + " or " + fixes[fixes.length - 1] : fixes[0];
    return "No itch.io games match these filters. " + text.charAt(0).toUpperCase() + text.slice(1) + ".";
  }

  function renderItch() {
    var f = state.filters;
    var key = itchBase().join("/") + "#" + f.itchSort + (f.itchSort === "foryou" && itchTaste() ? "#taste" : "");
    var it = state.itch && state.itch.path === key ? state.itch : (state.itch = { path: key, feeds: itchFeeds(), rows: [], seen: new Map(), page: 0, busy: false, done: false });
    var adult = function (r) { return !f.itchAdult && ITCH_ADULT.test(r.title + " " + r.text + " " + (r.genres || []).join(" ")); };
    var rows = it.rows.filter(function (r) { return !itchHidden(r) && !adult(r); });
    var taste = it.feeds.length > 1 || !!it.feeds[0].slug;
    if (taste) rows = rows.slice().sort(function (a, b) { return b.score - a.score || a.seq - b.seq; });
    rows = thaw(rows);
    state.drawn = rows;
    var kids = [];
    el.list.classList.add("play-wall");
    el.list.classList.add("play-itch");
    el.list.setAttribute("aria-label", taste ? "itch.io games for you" : "Games on itch.io");
    rows.forEach(function (r) { kids.push(dress(itchCell(r), r, state.ilog[r.url])); });
    if (!it.page && !it.busy && !it.error) itchMore(null);
    var line = function (text) { return h("p", { class: "watch-meta play-itch-end", role: "status", text: text }); };
    var again = h("button", { type: "button", class: "watch-ghost watch-more", onclick: function (e) {
      if (it.rows.length) { itchMore(e.currentTarget); return; }
      state.itch = null;
      renderList();
    }, text: "Try again" });
    if (it.error) kids.push(line(it.error.kind === "http" ? "itch.io did not answer. Try again in a moment." : errorText(it.error)), again);
    else if (!it.done) kids.push(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", "aria-disabled": it.busy ? "true" : null, onclick: function (e) { itchMore(e.currentTarget); }, text: it.busy ? "Loading itch.io games…" : "Load more from itch.io" })));
    else if (!it.rows.length) kids.push(line(itchEmptyText()), again);
    else if (!rows.length) kids.push(line(it.rows.some(itchHidden) ? "You've marked every game here. Change the sort or the filters to see more." : "Every game here looks like adult content, which stays hidden unless 18+ only is on."));
    else kids.push(line(it.page >= 10 ? "That's the first 10 pages from itch.io. Narrow it down with tags to see more." : "That's every game itch.io lists for these filters."));
    return kids;
  }

  var itchCells = new WeakMap();

  function itchCell(r) {
    var key = state.filters.size + "|" + itchFitText(r);
    var hit = itchCells.get(r);
    if (hit && hit.key === key) return hit.node;
    var node = itchTile(r);
    itchCells.set(r, { key: key, node: node });
    return node;
  }

  function itchMore(button) {
    var it = state.itch;
    if (!it || it.busy || it.done) return;
    it.busy = true;
    it.error = null;
    if (button) { button.setAttribute("aria-disabled", "true"); button.textContent = "Loading itch.io games…"; }
    Promise.all(it.feeds.map(function (feed) {
      if (feed.done) return [];
      var page = (feed.page || 0) + 1;
      return db.itch(feed.path, page).then(function (list) {
        list = Array.isArray(list) ? list : [];
        feed.page = page;
        feed.error = null;
        if (list.length < 20 || page >= 10) feed.done = true;
        return list;
      }, function (e) { feed.error = e; return []; });
    })).then(function (lists) {
      if (state.itch !== it) return;
      lists.forEach(function (list, i) {
        var feed = it.feeds[i];
        list.forEach(function (x, rank) {
          if (!x || typeof x !== "object" || typeof x.url !== "string") return;
          x.title = decode(x.title);
          var twin = x.image ? x.title.toLowerCase().replace(/\s+/g, " ").trim() + "\n" + x.image : null;
          var r = it.seen.get(x.url) || (twin && it.seen.get(twin));
          if (!r) {
            r = Object.assign({ hits: [], score: 0, seq: it.rows.length }, x);
            it.seen.set(x.url, r);
            if (twin) it.seen.set(twin, r);
            it.rows.push(r);
          }
          if (feed.slug && r.hits.indexOf(feed.slug) < 0) { r.hits.push(feed.slug); r.score += feed.w * (1 - rank / 60) + (feed.page === 1 ? 0.05 : 0); }
        });
      });
      it.page = Math.max.apply(null, it.feeds.map(function (x) { return x.page || 0; }));
      var live = it.feeds.filter(function (x) { return !x.done; });
      if (live.length && live.every(function (x) { return x.error; })) it.error = live[0].error;
      else if (!live.length) it.done = true;
    }).catch(function (e) { it.error = e; }).then(function () {
      it.busy = false;
      if (state.filters.view === "itch" && state.itch === it) renderList();
    });
  }

  function itchWrite(r, patch) {
    var was = state.ilog[r.url] || {};
    var rec = Object.assign({ status: null, more: false, no: false, title: r.title, image: r.image || null, price: r.price || "", genres: r.genres || [], tags: was.tags || r.tags || [], at: was.at || Date.now() }, was, patch);
    rec.title = r.title || rec.title;
    var drop = !rec.status && !rec.more && !rec.no;
    return save("ilog:", function (all) {
      all = marksOf(all);
      if (drop) delete all[r.url];
      else all[r.url] = rec;
      return all;
    }).then(function (all) {
      if (!all) return false;
      state.ilog = all;
      indexLog();
      if (state.itch && state.filters.itchSort === "foryou" && (patch.more != null || patch.no != null)) state.itch = null;
      renderFilters();
      renderList();
      return true;
    });
  }

  function itchCur(r) {
    var rec = state.ilog[r.url] || {};
    return { status: rec.status || null, more: !!rec.more, no: !!rec.no };
  }

  function openItch(r) {
    var free = !r.price || /^\D*0(\.0+)?$/.test(r.price);
    var draw = function (g) {
      g = g || {};
      var was = document.activeElement;
      var keep = !!was && was !== detailBox && detailBox.contains(was) ? was.getAttribute("data-k") || "close" : null;
      var head = h("div", { class: "watch-trailer-head play-detail-close" }, h("button", { type: "button", class: "watch-ghost", "data-k": "close", onclick: function () { detailBox.close(); }, text: "Close" }));
      var tags = (g.tags || r.genres || []).slice(0, 8);
      var info = h("div", { class: "watch-info" },
        h("h3", null, r.title || g.title || ""),
        (g.authors && g.authors.length) ? h("p", { class: "play-itch-by", text: "by " + g.authors.join(", ") }) : null,
        h("ul", { class: "play-meta" },
          r.price == null ? null : h("li", { class: "play-meta-chip play-itch-pricechip" }, h("span", { text: free ? "Free" : r.price })),
          g.rating ? h("li", { class: "play-meta-chip" }, pic("star", ICONS.star), h("span", { text: g.rating.toFixed(1) + " (" + g.ratingCount.toLocaleString() + ")" })) : null,
          g.session ? h("li", { class: "play-meta-chip" }, pic("sort-hours", ICONS.match), h("span", { text: g.session })) : null,
          null),
        g.platforms ? h("p", { class: "watch-meta", text: g.platforms }) : null,
        g.failed ? h("p", { class: "watch-meta", role: "status" }, "Couldn't load this page from itch.io. ", h("button", { type: "button", class: "watch-more-text", "data-k": "retry", onclick: function () { draw(null); fetchIt(); }, text: "Retry" })) : null,
        clampedDesc(decode(g.description || r.text || (g.title || g.failed ? "" : "Loading from itch.io…"))),
        itchLogRow(r, function () { draw(g); }),
        h("div", { class: "watch-links play-links" }, h("a", { class: "mtg-go play-itch-open", href: r.url, target: "_blank", rel: "noopener" }, "Open on itch.io"), copyLink("itch=" + encodeURIComponent(r.url), r.title || g.title)));
      var chipList = info.querySelector(".play-meta");
      tags.forEach(function (t) { chipList.append(h("li", { class: "play-meta-chip play-meta-genre" }, h("span", { class: "play-meta-dot", "aria-hidden": "true" }), h("span", { text: t.replace(/-/g, " ") }))); });
      var card = h("article", { class: "watch-card play-card" }, h("div", { class: "watch-side" }, h("div", { class: "watch-poster play-itch-poster" }, g.cover || r.image ? h("img", { src: g.cover || r.image, alt: "", width: "315", height: "250", decoding: "async", referrerpolicy: "no-referrer" }) : null)), info);
      var media = [];
      if (g.youtube) media.push({ youtube: g.youtube, head: "Trailer", title: "", image: "" });
      (g.screenshots || []).forEach(function (u) { media.push({ image: u, kind: "screenshot", title: r.title }); });
      var strip = media.length && window.PlayMedia ? window.PlayMedia.strip({ title: r.title, community: media }, h, true) : null;
      detailBox.replaceChildren(head, card, strip || "");
      if (strip) strip.classList.add("play-media-lead");
      detailBox.classList.add("play-itch-detail");
      detailBox.classList.toggle("play-detail-hero", !!(g.screenshots && g.screenshots[0]));
      if (g.screenshots && g.screenshots[0]) detailBox.style.setProperty("--play-media-bg", "url(\"" + g.screenshots[0] + "\")");
      if (keep) (detailBox.querySelector('[data-k="' + keep + '"]') || detailBox.querySelector('[data-k="close"]')).focus({ preventScroll: true });
    };
    var here = function () { return detailBox.open && detailBox.dataset.id === "itch:" + r.url; };
    var fetchIt = function () {
      db.itchGame(r.url).then(function (g) {
        if (g && !r.title) r.title = g.title || "";
        if (g && !r.image) r.image = g.cover || null;
        if (g && g.tags && g.tags.length) {
          r.tags = g.tags;
          if (state.ilog[r.url]) save("ilog:", function (all) { all = marksOf(all); if (all[r.url]) all[r.url].tags = g.tags; return all; }).then(function (all) { if (all) state.ilog = all; });
        }
        if (here()) draw(g);
      }, function () { if (here()) draw({ failed: true }); });
    };
    detailBox.dataset.id = "itch:" + r.url;
    draw(null);
    showBox(detailBox);
    syncLink();
    if (db.itchGame) fetchIt();
  }

  function itchLogRow(r, redraw) {
    var cur = itchCur(r);
    var go = function (patch) { return function () { freezeSeen(r); itchWrite(r, patch).then(redraw); }; };
    var status = h("div", { class: "mtg-chips play-log-row play-seg", role: "group", "aria-label": "Status" });
    STATUS_NAMES.forEach(function (x) {
      var on = cur.status === x[0];
      status.append(h("button", { type: "button", class: "watch-tab-icon", "data-k": x[0], "aria-pressed": String(on), onclick: go({ status: on ? null : x[0] }) }, pic(x[0], ICONS.check), x[1]));
    });
    return h("div", { class: "play-log play-itch-log", role: "group", "aria-label": "Your log" }, status,
      h("div", { class: "watch-row play-actions play-quiet", role: "group", "aria-label": "Suggestions" },
        logBtn("more", "More like this", pic("more-like", ICONS.match), cur.more, go({ more: !cur.more, no: false })),
        logBtn("no", "Not interested", pic("not-interested", ICONS.cross), cur.no, go({ no: !cur.no, more: false }))));
  }

  function itchTile(r, badge) {
    r.title = decode(r.title);
    var free = !r.price || /^\D*0(\.0+)?$/.test(r.price);
    var fit = badge == null ? itchFitText(r) : "";
    var price = free ? "Free" : r.price;
    var tileBtn = h("button", { type: "button", class: "play-tile play-itch-tile", "data-id": "itch:" + r.url, "aria-label": r.title + " " + price + (badge ? " " + badge : "") + (fit ? " " + fit + ". Fits your taste" : ""), onclick: function () { openItch(r); } },
      r.image ? h("img", { src: r.image, alt: "", width: "315", height: "250", loading: "lazy", decoding: "async", draggable: "false", referrerpolicy: "no-referrer" }) : h("span", { class: "play-tile-art play-initials", "aria-hidden": "true", "data-initials": initials(r.title) }),
      tileName(r.title),
      h("span", { class: "play-itch-price" + (free ? " play-itch-free" : ""), "aria-hidden": "true", text: " " + price }),
      badge ? h("span", { class: "play-tile-badge", "aria-hidden": "true", text: " " + badge }) : null,
      fit ? h("span", { class: "play-tile-why", "aria-hidden": "true" }, pic("more-like", ICONS.match), slideText("play-why-long", fit), slideText("play-why-short", fit.split(", ")[0])) : null);
    return cellOf(tileBtn, quickBar(r, function () { return itchCur(r); }, function (patch) { return itchWrite(r, patch); }));
  }

  function slideText(cls, text) {
    return h("span", { class: cls }, h("span", { class: "play-tile-short" }, h("span", { class: "play-tile-run", text: text })));
  }

  function tileName(title) {
    return h("span", { class: "play-tile-name play-tile-one", "aria-hidden": "true" }, h("span", { class: "play-tile-short" }, h("span", { class: "play-tile-run", text: title })));
  }

  var warmTimer = 0;

  function slideName(e) {
    var tile = e.target.closest && e.target.closest(".play-tile, .play-top");
    clearTimeout(warmTimer);
    var wid = tile && +tile.getAttribute("data-id");
    if (wid && db.details) warmTimer = setTimeout(function () { db.details(wid).catch(function () {}); }, 180);
    var live = !reduce.matches && (e.type === "focusin" ? e.target.matches(":focus-visible") : e.pointerType === "mouse");
    (tile ? tile.querySelectorAll(".play-tile-short") : []).forEach(function (box) {
      var over = box.scrollWidth - box.clientWidth;
      box.classList.toggle("play-tile-long", over > 2);
      if (over > 2 && live) slideGo(box.firstChild, over);
    });
  }

  function slideGo(run, over) {
    if (run.slideAnim && run.slideAnim.going) return;
    if (run.slideAnim) run.slideAnim.cancel();
    var t = Math.min(4, Math.max(0.8, over / 40)) * 1000, hold = 1000, total = 2 * t + 2 * hold, end = "translateX(" + -(over + 6) + "px)", ease = "cubic-bezier(0.77, 0, 0.175, 1)";
    run.slideAnim = run.animate([
      { transform: "translateX(0)", offset: 0, easing: ease },
      { transform: end, offset: t / total },
      { transform: end, offset: (t + hold) / total, easing: ease },
      { transform: "translateX(0)", offset: (2 * t + hold) / total },
      { transform: "translateX(0)", offset: 1 }
    ], { duration: total, delay: 250, iterations: Infinity });
    run.slideAnim.going = true;
  }

  function slideEnd(e) {
    var tile = e.target.closest && e.target.closest(".play-tile, .play-top");
    if (!tile || (e.relatedTarget && tile.contains(e.relatedTarget))) return;
    tile.querySelectorAll(".play-tile-run").forEach(function (run) {
      var a = run.slideAnim;
      if (!a || !a.going) return;
      var x = new DOMMatrix(getComputedStyle(run).transform).m41;
      a.cancel();
      run.slideAnim = x ? run.animate([{ transform: "translateX(" + x + "px)" }, { transform: "translateX(0)" }], { duration: Math.min(600, Math.max(200, Math.abs(x) * 4)), easing: "cubic-bezier(0.22, 1, 0.36, 1)" }) : null;
    });
  }

  area.addEventListener("click", function (e) {
    var head = e.target.closest && e.target.closest(".play-players-head");
    if (!head || e.target.closest("button, a")) return;
    var flip = head.querySelector(".play-players-flip");
    if (flip) flip.click();
  });
  area.addEventListener("pointerover", slideName);
  area.addEventListener("focusin", slideName);
  area.addEventListener("pointerout", slideEnd);
  area.addEventListener("focusout", slideEnd);

  var tiles = new WeakMap();

  function tile(row) {
    var key = state.filters.size + "|" + reasonOf(row) + "|" + (row.ownedBy || []).join() + "|" + (row.wishBy || []).join() + "|" + (opt("prices") && row.price && row.price.discount || 0);
    var hit = tiles.get(row);
    if (hit && hit.key === key) return hit.node;
    var node = makeTile(row);
    tiles.set(row, { key: key, node: node });
    return node;
  }

  function makeTile(row) {
    var title = row.title || "";
    var why = reasonOf(row);
    var owned = (row.ownedBy || []).length;
    var sale = opt("prices") && row.price && row.price.discount > 0 ? row.price.discount : 0;
    var label = title + (sale ? " -" + sale + "%" : "") + (row.year ? ", " + row.year : "") + (why ? ". " + why : "") + (owned === 2 && why !== "you both own it" ? ". You both own it" : owned === 1 ? ". One of you owns it" : "") + (sale ? ". On sale on Steam" : "");
    var tileBtn = h("button", { type: "button", class: "play-tile", "data-id": String(row.id), "aria-label": label, onclick: function () { openDetail(row); } },
      coverImg(row),
      tileName(title),
      why ? h("span", { class: "play-tile-why", "aria-hidden": "true" }, /^like /.test(why) ? h("span", { class: "play-like-mark", text: "\u2248" }) : pic(/owns it$/.test(why) ? "library" : /wants it$/.test(why) ? "wishlist" : "more-like", ICONS.match), (function () { var sd = (row.fromA || [])[0] || (row.fromB || [])[0]; return sd ? seedArt({ id: sd.dbId, icon: sd.icon, steam: sd.steam }) : null; })(), slideText("play-why-long", why.replace(/^like /, "")), slideText("play-why-short", /owns? it$/.test(why) ? "Owned" : /wants? it$/.test(why) ? "Wanted" : why.replace(/^like /, ""))) : null,
      owned ? h("span", { class: "play-tile-own" + (owned === 2 ? " play-tile-both" : ""), "aria-hidden": "true" }, pic("library", ICONS.check)) : null,
      sale ? h("span", { class: "play-tile-sale", "aria-hidden": "true", text: " -" + sale + "%" }) : null);
    return cellOf(tileBtn, quickBar(row));
  }

  function cellOf(tileBtn, bar) {
    bar.querySelectorAll(".play-quick-btn").forEach(function (q) { q.tabIndex = -1; });
    tileBtn.setAttribute("aria-keyshortcuts", "ArrowRight");
    var cell = h("div", { class: "play-cell" }, tileBtn, bar);
    cell.addEventListener("keydown", function (e) {
      var list = Array.prototype.filter.call(cell.querySelectorAll(".play-quick-btn"), function (q) { return q.offsetParent !== null; });
      var at = list.indexOf(document.activeElement);
      if (e.target === tileBtn && (e.key === "ArrowRight" || e.key === "ArrowDown") && list.length) { e.preventDefault(); list[0].focus(); return; }
      if (at < 0) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); list[(at + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length].focus(); }
      else if (e.key === "Escape" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); tileBtn.focus(); }
    });
    return cell;
  }

  var quickSync = new WeakMap();

  function quickBar(row, now, write) {
    now = now || function () { return effective(row.id); };
    write = write || function (patch) { return writeLog(row, patch).then(function (ok) { return ok ? build().then(function () { return ok; }) : ok; }); };
    var title = row.title || "this game";
    var key = row.url ? "itch:" + row.url : String(row.id);
    var back = function () { return el.list.querySelector('.play-tile[data-id="' + CSS.escape(key) + '"]') || (el.top.hidden ? null : el.top.querySelector(".play-top-poster")); };
    var defs = function (cur) {
      var want = cur.status === "wishlist" || cur.status === "backlog";
      return [
        ["played", pic("played", ICONS.check), cur.status === "played", cur.status === "played" ? "Remove from Played" : "I played this", { status: cur.status === "played" ? null : "played" }, cur.status === "played" ? title + " is no longer marked played." : title + " marked played. It won't be suggested again."],
        ["playing", pic("playing", ICONS.play), cur.status === "playing", cur.status === "playing" ? "Stop playing" : "Playing now", { status: cur.status === "playing" ? null : "playing" }, cur.status === "playing" ? title + " is no longer marked playing." : title + " marked playing."],
        ["wishlist", pic("wishlist", ICONS.bookmark), want, want ? "Remove from Want to play" : "Want to play", { status: want ? null : "wishlist" }, want ? title + " removed from Want to play." : title + " added to Want to play."],
        ["more", pic("more-like", ICONS.match), cur.more, cur.more ? "Stop tuning by this" : "More like this", { more: !cur.more, no: false }, cur.more ? "Stopped tuning by " + title + "." : "Tuning suggestions toward games like " + title + "."],
        ["no", pic("not-interested", ICONS.cross), cur.no, cur.no ? "Show again" : "Not interested", { no: !cur.no, more: false }, cur.no ? title + " can show up again." : title + " hidden from suggestions."]
      ];
    };
    var act = function (i) {
      return function (e) {
        e.stopPropagation();
        var was = now();
        var d = defs(was)[i];
        var undo = { status: was.status || null, more: !!was.more, no: !!was.no };
        if (was.sub) undo.sub = was.sub;
        var go = function (patch) {
          freezeSeen(row);
          return write(patch).then(function (ok) { if (ok && !row.url) near(row); return ok; });
        };
        go(d[4]).then(function (ok) { if (ok) toast(d[5], function () { return go(undo); }, back); });
      };
    };
    var group = h("div", { class: "play-quick", role: "group", "aria-label": "Quick log for " + title });
    var btns = defs(now()).map(function (d, i) {
      var btn = h("button", { type: "button", class: "play-quick-btn", "data-k": d[0], "aria-pressed": String(!!d[2]), "aria-label": d[3] + ": " + title, "data-tip": d[3], onclick: act(i) }, d[1]);
      group.append(btn);
      return btn;
    });
    var wrap = h("div", { class: "play-quick-wrap" }, group);
    quickSync.set(wrap, function () {
      defs(now()).forEach(function (d, i) {
        btns[i].setAttribute("aria-pressed", String(!!d[2]));
        btns[i].setAttribute("aria-label", d[3] + ": " + title);
        btns[i].setAttribute("data-tip", d[3]);
      });
    });
    return wrap;
  }

  var tipBox = h("div", { class: "play-tooltip", id: "PlayTip", role: "tooltip", popover: "manual" });
  var tipOn = null, tipTimer = 0, tipFrame = 0;
  (area.querySelector(".watch.play") || area).append(tipBox);

  function tipHide() {
    clearTimeout(tipTimer);
    cancelAnimationFrame(tipFrame);
    if (tipOn) tipOn.removeAttribute("aria-describedby");
    tipOn = null;
    if (tipBox.matches(":popover-open")) tipBox.hidePopover();
  }

  function tipShow(node) {
    var text = node.getAttribute("data-tip");
    if (!text || !node.isConnected) return;
    tipBox.textContent = text;
    tipBox.style.left = "0px";
    tipBox.style.top = "0px";
    if (!tipBox.matches(":popover-open")) tipBox.showPopover();
    var r = node.getBoundingClientRect(), w = tipBox.offsetWidth, ht = tipBox.offsetHeight, cx = r.left + r.width / 2;
    var left = Math.max(8, Math.min(innerWidth - 8 - w, cx - w / 2));
    var below = r.top - ht - 8 < 8;
    tipBox.style.left = left + "px";
    tipBox.style.top = (below ? r.bottom + 8 : r.top - ht - 8) + "px";
    tipBox.style.setProperty("--tip-arrow", Math.max(10, Math.min(w - 10, cx - left)) + "px");
    tipBox.classList.toggle("play-tooltip-below", below);
    tipOn = node;
    node.setAttribute("aria-describedby", "PlayTip");
    var at = r.left + "," + r.top;
    var follow = function () {
      if (tipOn !== node) return;
      if (!node.isConnected) { tipHide(); return; }
      var q = node.getBoundingClientRect();
      if (q.left + "," + q.top !== at) { tipShow(node); return; }
      tipFrame = requestAnimationFrame(follow);
    };
    cancelAnimationFrame(tipFrame);
    tipFrame = requestAnimationFrame(follow);
  }

  function tipStart(e) {
    var node = e.target.closest && e.target.closest("[data-tip], [title]");
    if (!node || node === tipOn) return;
    if (!node.hasAttribute("data-tip")) {
      node.setAttribute("data-tip", node.getAttribute("title"));
      node.removeAttribute("title");
    }
    tipHide();
    if (e.type === "focusin") { if (node.matches(":focus-visible")) tipShow(node); return; }
    if (e.pointerType !== "mouse") return;
    tipTimer = setTimeout(function () { if (node.matches(":hover")) tipShow(node); }, 200);
  }

  function tipEnd(e) {
    var node = e.target.closest && e.target.closest("[data-tip]");
    if (!node || (e.relatedTarget && node.contains(e.relatedTarget))) return;
    if (node === tipOn || !tipOn) tipHide();
  }

  area.addEventListener("pointerover", tipStart);
  area.addEventListener("focusin", tipStart);
  area.addEventListener("pointerout", tipEnd);
  area.addEventListener("focusout", tipEnd);
  addEventListener("scroll", tipHide, { passive: true, capture: true });
  addEventListener("resize", tipHide);
  addEventListener("pointerdown", tipHide, true);
  addEventListener("keydown", function (e) { if (e.key === "Escape") tipHide(); }, true);

  function near(row) {
    var f = state.frozen;
    if (!f || state.filters.view !== "all" || state.search) return;
    var id = idOf(row);
    f.added = f.added || new Map();
    var had = f.added.get(id) || [];
    if (!effective(row.id).more) {
      if (!had.length) return;
      f.added.delete(id);
      f.rows = f.rows.filter(function (r) { return had.indexOf(r) < 0 || f.marked.has(idOf(r)); });
      renderList();
      return;
    }
    var at = f.rows.map(idOf).indexOf(id);
    var cell = el.list.querySelector('.play-tile[data-id="' + CSS.escape(id) + '"]');
    if (had.length || at < 0 || !cell || cell.getBoundingClientRect().bottom < 0) return;
    var held = new Set(f.rows.map(idOf));
    if (state.topRow) held.add(idOf(state.topRow));
    var by = function (r) { return (r.fromA || []).concat(r.fromB || []).map(function (x) { return x && x.dbId; }); };
    var pick = visibleRows().filter(function (r) { return !held.has(idOf(r)) && !state.libById.has(r.id) && by(r).indexOf(row.id) >= 0; });
    pick = pick.filter(function (r) { return by(r)[0] === row.id; }).concat(pick.filter(function (r) { return by(r)[0] !== row.id; })).slice(0, 4);
    if (!pick.length) return;
    f.added.set(id, pick);
    f.rows = f.rows.slice(0, at + 1).concat(pick, f.rows.slice(at + 1));
    renderList();
    if (reduce.matches) return;
    pick.forEach(function (r, i) {
      var n = el.list.querySelector('.play-tile[data-id="' + CSS.escape(idOf(r)) + '"]');
      if (n) n.parentNode.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 200, delay: i * 40, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" });
    });
  }

  function detailHead(row) {
    var head = h("div", { class: "watch-trailer-head play-detail-close" }, h("button", { type: "button", class: "watch-ghost", onclick: function () { detailBox.close(); }, text: "Close" }));
    var bg = row.media && window.PlayMedia && window.PlayMedia.backdrop ? window.PlayMedia.backdrop(row) : null;
    detailBox.classList.toggle("play-detail-hero", !!bg);
    if (bg) detailBox.style.setProperty("--play-media-bg", "url(\"" + bg + "\")");
    else detailBox.style.removeProperty("--play-media-bg");
    return head;
  }

  function fillDetail(row) {
    var shown = opt("video") ? row : Object.assign({}, row, { playthrough: null });
    var strip = (row.media || (shown.playthrough && shown.playthrough.length)) && window.PlayMedia ? window.PlayMedia.strip(shown, h) : null;
    var fans = opt("community") && row.community && row.community.length && window.PlayMedia ? window.PlayMedia.strip(row, h, true) : null;
    var players = null;
    if (fans) {
      var body = h("div", { class: "play-players-body", id: "PlayPlayers", hidden: !row.ugcOpen }, fans);
      var flip = h("button", { type: "button", class: "watch-ghost play-players-flip", "aria-expanded": String(!!row.ugcOpen), "aria-controls": "PlayPlayers", "data-k": "players", onclick: function () {
        row.ugcOpen = !row.ugcOpen;
        body.hidden = !row.ugcOpen;
        flip.setAttribute("aria-expanded", String(row.ugcOpen));
        flip.textContent = row.ugcOpen ? "Hide" : "Show";
        players.classList.toggle("play-players-open", row.ugcOpen);
      }, text: row.ugcOpen ? "Hide" : "Show" });
      players = h("section", { class: "play-players" + (row.ugcOpen ? " play-players-open" : ""), "aria-labelledby": "PlayPlayersTitle" },
        h("div", { class: "play-players-head" },
          pic("multiplayer", ICONS.person),
          h("div", { class: "play-players-text" },
            h("strong", { id: "PlayPlayersTitle" }, "From players ", h("span", { class: "play-players-n", text: String(row.community.length) })),
            h("span", { class: "play-players-note", text: "Screenshots, artwork and videos posted by players on Steam Community. May show spoilers." })),
          flip),
        body);
    }
    var retryNote = row.detailFailed || row.extraFailed ? h("p", { class: "watch-meta", role: "status" }, "Couldn't load all the details. ", h("button", { type: "button", class: "watch-more-text", "data-k": "retry-details", onclick: function () {
      var again = row.detailFailed;
      if (row.extraFailed) {
        if (row.beat === null) row.beat = undefined;
        if (row.community && !row.community.length) row.community = null;
        row.extras = false;
      }
      row.detailFailed = row.extraFailed = false;
      refillDetail(row);
      if (again) describe(row);
      steamExtras(row);
    }, text: "Retry" })) : null;
    detailBox.replaceChildren(detailHead(row), card(row, true), retryNote || "", strip || "", players || "");
    if (strip) strip.classList.add("play-media-lead");
  }

  function coverImg(row) {
    if (!row.cover) return art(row, false, "play-tile", "264", "352");
    var at = function (size) { return row.cover.replace(/\/t_cover_big(_2x)?\//, "/t_" + size + "/"); };
    var px = (SIZES.filter(function (x) { return x[0] === state.filters.size; })[0] || SIZES[1])[2];
    return h("img", { src: at("cover_big"), srcset: at("cover_small") + " 90w, " + at("cover_big") + " 264w, " + at("cover_big_2x") + " 528w", sizes: Math.round(px * 1.4) + "px", alt: "", width: "264", height: "352", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.replaceWith(art(Object.assign({}, row, { cover: null }), false, "play-tile", "264", "352")); } });
  }

  function openDetail(row) {
    detailBox.classList.remove("play-itch-detail");
    fillDetail(row);
    detailBox.dataset.id = String(row.id);
    detailBox.dataset.index = String(Math.max(0, Array.prototype.indexOf.call(el.list.querySelectorAll(".play-tile"), el.list.querySelector('.play-tile[data-id="' + row.id + '"]'))));
    showBox(detailBox);
    syncLink();
    var first = detailBox.querySelector('.play-log [aria-pressed="true"]') || detailBox.querySelector(".play-log button");
    if (first) first.focus({ preventScroll: true });
    detailBox.scrollTop = 0;
    steamExtras(row);
    if (!row.described) describe(row);
  }

  function describe(row) {
    var here = function () { return detailBox.open && detailBox.dataset.id === String(row.id); };
    db.details(row.id).then(function (g) {
      row.described = true;
      row.detailFailed = false;
      ["description", "steam", "slug", "players", "collection", "media"].forEach(function (k) { if (g[k] != null && row[k] == null) row[k] = g[k]; });
      steamExtras(row);
      if (here()) refillDetail(row);
    }, function () {
      row.detailFailed = true;
      if (here()) refillDetail(row);
    });
  }

  function refillDetail(row) {
    if (detailBox.querySelector(".play-media-playing")) return;
    var active = document.activeElement;
    var k = active && active.getAttribute("data-k");
    var label = active && active.getAttribute("aria-label");
    var top = detailBox.scrollTop;
    fillDetail(row);
    var again = (k && detailBox.querySelector('[data-k="' + k + '"]')) || (label && Array.from(detailBox.querySelectorAll("[aria-label]")).filter(function (n) { return n.getAttribute("aria-label") === label; })[0]);
    if (again) again.focus({ preventScroll: true });
    detailBox.scrollTop = top;
  }

  function hideSeries(row) {
    var s = row.collection, on = state.series.has(s.id);
    freezeSeen(row);
    if (!on) say("The " + s.name + " series won't show again.");
    return save("n:", function (cur) {
      cur = items(cur).filter(function (x) { return x.id !== s.id; });
      if (!on) cur.push({ id: s.id, name: s.name, title: row.title || "", at: Date.now() });
      return cur;
    }).then(build);
  }

  var spinFrom = "top", spinBox = null, spinStop = null, spinGo = null, spinAudio = null, spinSeq = 0, spinTab = 0;
  var WHEEL = {
    wheelSound: ["tick", /^(tick|soft|off)$/], wheelVol: [50, [0, 100]], wheelTime: [6, [3, 15]], wheelSlow: [false], wheelTitle: [true],
    wheelWin: ["chime", /^(chime|fanfare|off)$/], wheelWinVol: [50, [0, 100]], wheelConfetti: [true], wheelPulse: [true], wheelPopup: [true], wheelMsg: ["Play this one!"], wheelAuto: [false]
  };
  var SPIN_COLORS = ["#4a3d55", "#2f4250", "#4d4232", "#36463a", "#523a40", "#3c3c48"];

  function spinSetting(key, ok, fallback) {
    try {
      var v = localStorage.getItem("play-spin-" + key);
      return v !== null && ok(v) ? v : fallback;
    } catch (e) { return fallback; }
  }

  function spinSave(key, v) {
    try { localStorage.setItem("play-spin-" + key, String(v)); } catch (e) {}
  }

  function shuffled(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  }

  function spinSources() {
    var lib = C.shelves(state.lib);
    return [["top", "Top picks"], ["any", "Random"]].map(function (s) {
      return { key: s[0], name: s[1], items: lib[s[0]] ? lib[s[0]].filter(function (it) { return it.dbId != null; }) : null };
    }).filter(function (s) { return !s.items || s.items.length; });
  }

  function spinPool(src, n) {
    if (src.items) {
      var names = [state.a, state.b];
      return shuffled(src.items.map(function (it) {
        var who = it.sides.length > 1 ? "both your " + src.key + "s" : (state.b && it.sides.length ? names[it.sides[0]] + "'s " : "your ") + src.key;
        return { row: libRow(it), lib: true, steam: it.steam != null && it.sides.length > 0, why: "on " + who };
      })).slice(0, n);
    }
    var rows = visibleRows();
    rows = src.key === "any" ? shuffled(rows).slice(0, n) : rows.slice(0, n);
    return rows.map(function (row) { return { row: row, why: reasonOf(row) }; });
  }

  function wheelOpt(k) {
    var d = WHEEL[k], v = savedOpts()[k];
    if (typeof v !== typeof d[0]) return d[0];
    if (d[1] instanceof RegExp) return d[1].test(v) ? v : d[0];
    if (d[1]) return isFinite(v) ? Math.min(d[1][1], Math.max(d[1][0], v)) : d[0];
    return v;
  }

  function setWheel(k, v) {
    var o = savedOpts(true);
    if (v === null) delete o[k];
    else o[k] = v;
    try { localStorage.setItem("play-settings", JSON.stringify(o)); } catch (e) { note(state.note = NOTES.settings); }
  }

  function spinEar() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    spinAudio = spinAudio || new Ctx();
    if (spinAudio.state === "suspended") spinAudio.resume();
    return spinAudio;
  }

  function spinBlip(freq, len, vol, type) {
    if (!(vol > 0) || !spinEar()) return;
    var t = spinAudio.currentTime, osc = spinAudio.createOscillator(), gain = spinAudio.createGain();
    osc.type = type || "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(spinAudio.destination);
    osc.start(t);
    osc.stop(t + len);
  }

  function spinTick(kind) {
    var v = wheelOpt("wheelVol") / 50;
    if (kind === "tick") spinBlip(1800, 0.025, 0.035 * v);
    else if (kind === "soft") spinBlip(700, 0.03, 0.05 * v, "sine");
  }

  function spinCheer(kind) {
    var v = wheelOpt("wheelWinVol") / 50;
    if (kind === "chime") {
      spinBlip(660, 0.14, 0.06 * v);
      setTimeout(function () { spinBlip(990, 0.22, 0.05 * v); }, 90);
    } else if (kind === "fanfare") {
      [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { spinBlip(f, i === 3 ? 0.45 : 0.13, 0.06 * v); }, i * 110); });
    }
  }

  function openWheel() { renderSpin(false); }

  function renderSpin(fromSwitch) {
    if (!spinBox) {
      spinBox = h("dialog", { class: "watch-trailer-box play-spin-box" });
      area.append(spinBox);
      onBackdrop(spinBox, function () { spinBox.close(); });
      spinBox.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && spinGo) { e.preventDefault(); spinGo(); }
      });
      spinBox.addEventListener("close", function () {
        if (spinStop) spinStop(false);
        spinGo = null;
        spinBox.replaceChildren();
        var p = el.people.querySelector(".watch-pick");
        if (p) p.focus();
      });
    }
    if (spinStop) spinStop(false);
    var srcs = spinSources();
    var src = srcs.filter(function (s) { return s.key === spinFrom; })[0] || srcs[0];
    spinFrom = src.key;
    var count = +spinSetting("count", function (v) { return /^\d+$/.test(v) && +v >= 4 && +v <= 100; }, "12");
    var R = 104, angle = 0, pool = spinPool(src, count), gone = new Set(), slices = [], groups = [], current = null, addPick = [], autoGo = 0;
    var word = state.b ? "Pick for us" : "Pick for me";
    spinBox.setAttribute("aria-label", word);

    var seg = function (label, list, on, pick) {
      return h.apply(null, ["div", { class: "watch-spin-from play-spin-seg", role: "group", "aria-label": label }].concat(list.map(function (x) {
        return h("button", { type: "button", class: "watch-mode", "aria-pressed": String(on(x)), "aria-label": x[3] || null, onclick: function (e) { pick(x, e.currentTarget); }, text: x[1] });
      })));
    };
    var from = seg("Pick from", srcs.map(function (s) { return [s.key, s.name]; }), function (x) { return x[0] === src.key; }, function (x) {
      if (x[0] === src.key) return;
      spinFrom = x[0];
      renderSpin(true);
    });
    var gear = h("button", { type: "button", class: "watch-ghost play-spin-gear", "aria-label": "Wheel options", title: "Wheel options", "aria-expanded": "false", "aria-controls": "PlaySpinOptions", onclick: function () { showOpts(optsBox.hidden); } }, icon("M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1M15 4.5v4M9 10v4M17 15.5v4"));
    var close = h("button", { type: "button", class: "watch-ghost", onclick: function () { spinBox.close(); }, text: "Close" });

    var countIn = h("input", { type: "number", min: "4", max: "100", step: "1", inputmode: "numeric", class: "play-spin-count", "aria-label": "Games on the wheel", value: String(pool.length) });
    countIn.addEventListener("change", function () { resize(+countIn.value); });
    var glyph = function (d) {
      var g = svgEl("svg", { viewBox: "0 0 24 24", width: "18", height: "18", "aria-hidden": "true", focusable: "false" });
      g.append(svgEl("path", { d: d, style: "fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round" }));
      return g;
    };
    var less = h("button", { type: "button", class: "watch-ghost play-spin-step", "aria-label": "One game fewer", title: "One game fewer", onclick: function () { resize(pool.length - 1); } }, glyph("M5 12h14"));
    var more = h("button", { type: "button", class: "watch-ghost play-spin-step", "aria-label": "One game more", title: "One game more", onclick: function () { resize(pool.length + 1); } }, glyph("M12 5v14M5 12h14"));
    [[less, -1], [more, 1]].forEach(function (pair) {
      var btn = pair[0], timer = null, held = false;
      var stop = function () { clearTimeout(timer); clearInterval(timer); timer = null; };
      btn.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        held = false;
        stop();
        timer = setTimeout(function () {
          held = true;
          timer = setInterval(function () { resize(pool.length + pair[1]); }, 60);
        }, 350);
      });
      ["pointerup", "pointerleave", "pointercancel", "blur"].forEach(function (t) { btn.addEventListener(t, stop); });
      btn.addEventListener("click", function (e) { if (held) { held = false; e.stopImmediatePropagation(); } }, true);
    });

    var shuffle = h("button", { type: "button", class: "watch-ghost play-spin-icon", "aria-label": "Shuffle", title: "Shuffle", onclick: function () { pool = shuffled(pool); reset(); update(); } }, glyph("M4 7h3c2.5 0 3.5 1.5 5 5s2.5 5 5 5h3M4 17h3c1.2 0 2-.4 2.7-1.2M14.3 8.2C15 7.4 15.8 7 17 7h3M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"));
    var sort = h("button", { type: "button", class: "watch-ghost play-spin-icon", "aria-label": "Sort A to Z", title: "Sort A to Z", onclick: function () {
      pool = pool.slice().sort(function (a, b) { return String(a.row.title || "").localeCompare(String(b.row.title || "")); });
      reset();
      update();
    } }, glyph("M3 20L7 6l4 14M4.5 15h5M14 6h6.5L14 20h6.5"));
    var opts = h("datalist", { id: "PlaySpinOpts" });
    var addIn = h("input", { type: "search", list: "PlaySpinOpts", class: "watch-genre-search play-spin-add", placeholder: "Add a game from the results", "aria-label": "Add a game to the wheel", spellcheck: "false" });
    var named = function (c) { return (c.row.title || "") + (c.row.year ? " (" + c.row.year + ")" : ""); };
    var fillOpts = function () {
      addPick = candidates(true);
      opts.replaceChildren.apply(opts, addPick.slice(0, 400).map(function (c) { return h("option", { value: named(c) }); }));
    };
    var addGo = function (exact) {
      var v = addIn.value.trim().toLowerCase();
      if (!v) return;
      var hit = addPick.filter(function (c) { return named(c).toLowerCase() === v; })[0] || (exact ? null : addPick.filter(function (c) { return named(c).toLowerCase().indexOf(v) >= 0; })[0]);
      if (!hit) { if (!exact) { told.textContent = "No game by that name in these results."; now.textContent = told.textContent; } return; }
      if (pool.length >= 100) { told.textContent = "The wheel holds 100 games. Remove one first."; now.textContent = told.textContent; return; }
      gone.delete(hit.row.id);
      pool.push(hit);
      addIn.value = "";
      told.textContent = named(hit) + " added.";
      reset();
      update();
      fillOpts();
    };
    addIn.addEventListener("focus", fillOpts);
    addIn.addEventListener("input", function () { addGo(true); });
    addIn.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); addGo(false); } });
    var addBtn = h("button", { type: "button", class: "watch-ghost", onclick: function () { addGo(false); }, text: "Add" });

    var items = h("ul", { class: "play-spin-list", "aria-label": "Games on the wheel" });
    var go = h("button", { type: "button", class: "mtg-go play-spin-go", onclick: function () { spinGo(); }, text: "Spin" });

    var svg = svgEl("svg", { viewBox: "-110 -110 220 220", class: "play-spin-svg", "aria-hidden": "true", focusable: "false" });
    var pointer = h("span", { class: "play-spin-pointer", "aria-hidden": "true" });
    var disc = h("button", { type: "button", class: "play-spin-disc", onclick: function () { spinGo(); } }, h("span", { class: "sr-only", text: "Spin the wheel" }), svg, pointer);
    var now = h("p", { class: "play-spin-now" });
    var told = h("p", { class: "sr-only", "aria-live": "polite" });

    var cardArt = h("span", { class: "play-spin-card-art" });
    var tag = h("p", { class: "play-spin-tag", text: "Tonight" });
    var title = h("h3", { class: "play-spin-title", id: "PlaySpinWon" });
    var why = h("p", { class: "play-spin-why" });
    var open = h("button", { type: "button", class: "mtg-go", onclick: function () {
      if (!current) return;
      openDetail(current.lib ? rowOf(current.row) : current.row);
      detailBox.addEventListener("close", function () { if (spinBox.open && open.isConnected) open.focus(); }, { once: true });
    }, text: "Open" });
    var wanted = function (row) { return /^(wishlist|backlog)$/.test(effective(row.id).status || ""); };
    var want = h("button", { type: "button", class: "watch-ghost play-spin-want", "aria-pressed": "false", onclick: function () {
      if (!current) return;
      var row = current.lib ? rowOf(current.row) : current.row, on = !wanted(row), name = row.title || "";
      writeLog(row, { status: on ? "wishlist" : null }).then(function (ok) {
        if (!ok) return;
        want.setAttribute("aria-pressed", String(wanted(row)));
        told.textContent = on ? name + " added to Want to play." : name + " removed from Want to play.";
        return build();
      });
    }, text: "Want to play" });
    var again = h("button", { type: "button", class: "watch-ghost", onclick: function () { spin(); }, text: "Spin again" });
    var dropIt = function () {
      if (!current) return;
      var name = current.row.title || "";
      gone.add(current.row.id);
      pool = pool.filter(function (c) { return c !== current; });
      reset();
      update();
      told.textContent = name + " removed from the wheel.";
      disc.focus();
    };
    var drop = h("button", { type: "button", class: "watch-ghost", onclick: dropIt, text: "Remove from wheel" });
    var back = h("button", { type: "button", class: "watch-ghost", onclick: function () { reset(); disc.focus(); }, text: "Back to wheel" });
    var card = h("div", { class: "play-spin-card", role: "group", "aria-labelledby": "PlaySpinWon" }, cardArt,
      h("div", { class: "play-spin-card-body" }, tag, title, why, h("div", { class: "play-spin-acts" }, open, want, again, drop, back)));
    var win = h("div", { class: "play-spin-win", hidden: true }, card);
    onBackdrop(win, function () { reset(); disc.focus(); });
    spinBox.oncancel = function (e) {
      if (!optsBox.hidden) { e.preventDefault(); showOpts(false); }
      else if (!win.hidden) { e.preventDefault(); reset(); disc.focus(); }
    };

    var stage = h("div", { class: "play-spin-stage" }, h("div", { class: "play-spin-room" }, disc), now, win);
    var field = function (label, node) { return h("div", { class: "play-spin-field" }, h("span", { class: "play-spin-label", text: label }), node); };
    var optsBox = h("div", { class: "play-spin-opts", id: "PlaySpinOptions", role: "region", "aria-label": "Wheel options", hidden: true });
    var side = h("div", { class: "play-spin-side" },
      h("div", { class: "play-spin-head" }, h("h2", { class: "play-spin-h", text: word }), gear, close),
      optsBox,
      from,
      field("Games", h("div", { class: "play-spin-stepper" }, less, countIn, more)),
      h("div", { class: "play-spin-addrow" }, addIn, addBtn, opts),
      items, h("div", { class: "play-spin-foot" }, shuffle, sort, go));
    spinBox.replaceChildren(h("div", { class: "play-spin" }, stage, side, told));
    if (!spinBox.open) spinBox.showModal();
    spinGo = function () { if (spinStop) spinStop(true); else spin(); };

    function showOpts(on) {
      if (on) fillOptions();
      optsBox.hidden = !on;
      gear.setAttribute("aria-expanded", String(on));
      if (on) optsBox.querySelector('[role="tab"][aria-selected="true"]').focus();
      else gear.focus();
    }

    function fillOptions() {
      var toggle = function (k, name) {
        return h("button", { type: "button", class: "watch-opt play-set", role: "switch", "aria-checked": String(wheelOpt(k)), onclick: function (e) {
          var on = !wheelOpt(k);
          setWheel(k, on);
          e.currentTarget.setAttribute("aria-checked", String(on));
          if (k === "wheelPulse" && !on) groups.forEach(function (g) { g.classList.remove("play-spin-pulse"); });
        } }, h("span", { class: "play-set-text" }, h("span", { class: "play-set-name", text: name })), h("span", { class: "play-switch", "aria-hidden": "true" }));
      };
      var sounds = function (k, label, list, play) {
        var group = seg(label, list, function (x) { return x[0] === wheelOpt(k); }, function (x) {
          setWheel(k, x[0]);
          Array.prototype.forEach.call(group.children, function (b, i) { b.setAttribute("aria-pressed", String(list[i][0] === x[0])); });
          play(x[0]);
        });
        var test = h("button", { type: "button", class: "watch-ghost play-spin-icon", "aria-label": "Play " + label.toLowerCase(), title: "Play " + label.toLowerCase(), onclick: function () { play(wheelOpt(k)); } }, glyph("M8 5.5v13l10.5-6.5z"));
        return field(label, h("div", { class: "play-spin-optrow" }, group, test));
      };
      var slider = function (k, label, lo, hi, step, fmt, done) {
        var out = h("span", { class: "play-spin-val", "aria-hidden": "true", text: fmt(wheelOpt(k)) });
        var r = h("input", { type: "range", min: String(lo), max: String(hi), step: String(step), value: String(wheelOpt(k)), "aria-label": label, "aria-valuetext": fmt(wheelOpt(k)) });
        r.addEventListener("input", function () {
          setWheel(k, +r.value);
          out.textContent = fmt(+r.value);
          r.setAttribute("aria-valuetext", fmt(+r.value));
        });
        if (done) r.addEventListener("change", done);
        return field(label, h("div", { class: "play-spin-range" }, r, out));
      };
      var pct = function (v) { return v + "%"; };
      var ticks = function (kind) { [0, 70, 140].forEach(function (t) { setTimeout(function () { spinTick(kind); }, t); }); };
      var msgIn = h("input", { type: "text", class: "watch-genre-search play-spin-msg", maxlength: "60", value: wheelOpt("wheelMsg"), "aria-label": "Winner message", spellcheck: "false" });
      msgIn.addEventListener("input", function () {
        setWheel("wheelMsg", msgIn.value);
        tag.textContent = msgIn.value.trim() || WHEEL.wheelMsg[0];
      });
      var panes = [
        [sounds("wheelSound", "Sound", [["tick", "Tick"], ["soft", "Soft click"], ["off", "Off"]], ticks),
          slider("wheelVol", "Volume", 0, 100, 5, pct, function () { ticks(wheelOpt("wheelSound")); }),
          slider("wheelTime", "Spin time", 3, 15, 1, function (v) { return v + " s"; }),
          toggle("wheelSlow", "Spin slowly"), toggle("wheelTitle", "Show title")],
        [sounds("wheelWin", "Winner sound", [["chime", "Chime"], ["fanfare", "Fanfare"], ["off", "Off"]], spinCheer),
          slider("wheelWinVol", "Winner volume", 0, 100, 5, pct, function () { spinCheer(wheelOpt("wheelWin")); }),
          toggle("wheelConfetti", "Confetti"), toggle("wheelPulse", "Animate winning slice"), toggle("wheelPopup", "Winner popup"),
          field("Popup message", msgIn), toggle("wheelAuto", "Auto-remove winner after 5 s")]
      ].map(function (kids, i) {
        return h.apply(null, ["div", { class: "play-spin-pane", role: "tabpanel", id: "PlaySpinPane" + i, "aria-labelledby": "PlaySpinTab" + i, hidden: i !== spinTab }].concat(kids));
      });
      var tabs = ["During spin", "After spin"].map(function (name, i) {
        return h("button", { type: "button", role: "tab", class: "watch-mode", id: "PlaySpinTab" + i, "aria-controls": "PlaySpinPane" + i, "aria-selected": String(i === spinTab), tabindex: i === spinTab ? "0" : "-1", onclick: function () { pick(i); }, text: name });
      });
      var pick = function (i) {
        spinTab = i;
        tabs.forEach(function (t, j) { t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
        panes.forEach(function (p, j) { p.hidden = j !== i; });
        tabs[i].focus();
      };
      var list = h.apply(null, ["div", { class: "watch-spin-from play-spin-seg play-spin-tabs", role: "tablist", "aria-label": "Wheel options" }].concat(tabs));
      list.addEventListener("keydown", function (e) {
        var i = tabs.indexOf(document.activeElement), n = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (i < 0 || n == null) return;
        e.preventDefault();
        pick((n + tabs.length) % tabs.length);
      });
      var wipe = h("button", { type: "button", class: "watch-more-text play-set-reset", onclick: function () {
        Object.keys(WHEEL).forEach(function (k) { setWheel(k, null); });
        fillOptions();
        told.textContent = "Wheel options are back to their defaults.";
        optsBox.querySelector(".play-set-reset").focus();
      }, text: "Reset" });
      var done = h("button", { type: "button", class: "watch-ghost", onclick: function () { showOpts(false); }, text: "Done" });
      optsBox.replaceChildren.apply(optsBox, [h("div", { class: "play-spin-head" }, h("h3", { class: "play-spin-h", text: "Wheel options" }), wipe, done), list].concat(panes));
    }

    function candidates(wide) {
      var seen = new Set(pool.map(function (c) { return c.row.id; }));
      return spinPool(src, 1e4).concat(wide && src.items ? spinPool({ key: "top" }, 1e4) : []).filter(function (c) {
        if (seen.has(c.row.id) || (!wide && gone.has(c.row.id))) return false;
        seen.add(c.row.id);
        return true;
      });
    }

    function resize(n) {
      n = Math.max(4, Math.min(100, Math.round(n) || pool.length));
      if (n >= 4) {
        count = n;
        spinSave("count", n);
      }
      if (n < pool.length) pool = pool.slice(0, n);
      else pool = pool.concat(candidates(false).slice(0, n - pool.length));
      reset();
      update();
    }

    function colorAt(i, n) {
      var k = SPIN_COLORS.length;
      return SPIN_COLORS[(i === n - 1 && n > 1 && n % k === 1 ? 2 : i) % k];
    }

    function wedge(s) {
      if (slices.length === 1) return "M0 -" + R + "A" + R + " " + R + " 0 1 1 -0.01 -" + R + "Z";
      return "M0 0L" + Math.sin(s.from) * R + " " + -Math.cos(s.from) * R + "A" + R + " " + R + " 0 " + (s.to - s.from > Math.PI ? 1 : 0) + " 1 " + Math.sin(s.to) * R + " " + -Math.cos(s.to) * R + "Z";
    }

    function draw() {
      var n = pool.length, step = n ? 2 * Math.PI / n : 0;
      slices = pool.map(function (c, i) { return { from: i * step, to: (i + 1) * step }; });
      var defs = svgEl("defs", {});
      svg.replaceChildren(defs);
      if (!n) svg.append(svgEl("circle", { r: String(R), class: "play-spin-base", style: "fill:#2e2e2e" }));
      groups = slices.map(function (s, i) {
        var c = pool[i], d = wedge(s), span = s.to - s.from, mid = (s.from + s.to) / 2, deg = mid * 180 / Math.PI;
        var inner = svgEl("g", {});
        inner.append(svgEl("path", { d: d, class: "play-spin-base", style: "fill:" + colorAt(i, n) }));
        var label = function () {
          var name = String(c.row.title || "?"), room = R * 0.6, wide = Math.min(9, R * span * 0.4);
          var fs = Math.max(wide * 0.7, Math.min(wide, room / (name.length * 0.62))), max = Math.floor(room / (fs * 0.62));
          if (name.length > max) name = name.slice(0, Math.max(1, max - 1)).trim() + "…";
          var t = svgEl("text", { x: String(R * 0.9), y: "0", "text-anchor": "end", "dominant-baseline": "central", class: "play-spin-text", "font-size": fs.toFixed(2), transform: n === 1 ? "" : "rotate(" + (deg - 90) + ")" });
          if (n === 1) { t.setAttribute("x", "0"); t.setAttribute("y", String(-R * 0.5)); t.setAttribute("text-anchor", "middle"); }
          t.textContent = name;
          return t;
        };
        var steam = c.row.steam ? steamArt(c.row.steam, "library_600x900") : null;
        var urls = (c.steam ? [steam, c.row.cover] : [c.row.cover, steam]).filter(function (u, k, all) { return u && all.indexOf(u) === k; });
        if (urls.length) {
          var id = "play-spin-clip-" + (++spinSeq), clip = svgEl("clipPath", { id: id });
          clip.append(svgEl("path", { d: d }));
          defs.append(clip);
          inner.setAttribute("clip-path", "url(#" + id + ")");
          var wide = span >= Math.PI, w = wide ? 2 * R : Math.max(2 * R * Math.sin(span / 2), 0.6 * R), at = 0;
          var img = svgEl("image", { href: urls[0], x: String(-w / 2), y: String(-R), width: String(w), height: String(wide ? 2 * R : R), preserveAspectRatio: "xMidYMid slice" });
          if (!wide) img.setAttribute("transform", "rotate(" + deg + ")");
          img.addEventListener("error", function () {
            at++;
            if (at < urls.length) img.setAttribute("href", urls[at]);
            else img.remove();
          });
          inner.append(img, svgEl("path", { d: d, class: "play-spin-shade" }));
        }
        inner.append(label());
        var g = svgEl("g", { class: "play-spin-slice" });
        g.append(inner, svgEl("path", { d: d, class: "play-spin-edge" }));
        svg.append(g);
        return g;
      });
      svg.append(svgEl("circle", { r: "105", class: "play-spin-rim" }), svgEl("circle", { r: "11", class: "play-spin-hub" }));
      svg.style.transform = "rotate(" + angle + "deg)";
    }

    function list() {
      items.replaceChildren.apply(items, pool.map(function (c) {
        var name = c.row.title || "";
        return h("li", { class: "play-spin-item" },
          h("span", { class: "play-spin-thumb" }, art(c.row, c.steam, "play-spin-thumb", 30, 40)),
          h("span", { class: "play-spin-name", text: name }),
          h("button", { type: "button", class: "play-spin-x", "aria-label": "Remove " + name, onclick: function (e) {
            var at = Array.prototype.indexOf.call(items.children, e.currentTarget.closest("li"));
            gone.add(c.row.id);
            pool = pool.filter(function (x) { return x !== c; });
            reset();
            update();
            told.textContent = name + " removed from the wheel.";
            var to = items.children[Math.min(at, pool.length - 1)];
            (to ? to.querySelector(".play-spin-x") : addIn).focus();
          }, text: "×" }));
      }));
    }

    function update() {
      var n = pool.length, all = src.items ? src.items.length : visibleRows().length;
      draw();
      list();
      countIn.value = String(n);
      countIn.min = String(Math.min(4, n));
      if (n <= 4) less.setAttribute("aria-disabled", "true"); else less.removeAttribute("aria-disabled");
      if (n >= 100 || !candidates(false).length) more.setAttribute("aria-disabled", "true"); else more.removeAttribute("aria-disabled");
      if (n) go.removeAttribute("aria-disabled"); else go.setAttribute("aria-disabled", "true");
      now.textContent = n ? "" : all ? "The wheel is empty. Add a game or raise the count." : state.rows.length ? "Nothing fits these filters. Loosen them or pick from another list." : state.failed ? "Couldn't load games. Close this and press Try again on the wall." : "Games are still loading. Try again in a moment.";
      now.classList.remove("play-spin-live");
    }

    function under() {
      var a = ((-angle % 360) + 360) % 360 * Math.PI / 180;
      for (var i = 0; i < slices.length; i++) if (a >= slices[i].from && a < slices[i].to) return i;
      return slices.length - 1;
    }

    function confetti() {
      var box = stage.getBoundingClientRect(), from = (win.hidden ? disc : card).getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      var cv = h("canvas", { class: "play-spin-confetti", "aria-hidden": "true", width: String(Math.round(box.width * dpr)), height: String(Math.round(box.height * dpr)) });
      var cx = cv.getContext("2d");
      if (!cx) return;
      stage.append(cv);
      var colors = ["#bb6bd9", "#d9a8ee", "#eee", "#8a8a8a", "#6e4a80"], bits = [], t0 = 0;
      var x0 = from.left - box.left + from.width / 2, y0 = from.top - box.top + Math.min(30, from.height / 2);
      for (var i = 0; i < 70; i++) {
        var turn = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 5 + Math.random() * 7;
        bits.push({ x: x0 + (Math.random() - 0.5) * from.width * 0.5, y: y0, vx: Math.cos(turn) * v, vy: Math.sin(turn) * v, r: Math.random() * 6, s: Math.random() - 0.5, c: colors[i % colors.length] });
      }
      var step = function (t) {
        t0 = t0 || t;
        var p = (t - t0) / 1200;
        if (p >= 1 || !cv.isConnected) { cv.remove(); return; }
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cx.clearRect(0, 0, box.width, box.height);
        cx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
        bits.forEach(function (b) {
          b.vy += 0.3;
          b.vx *= 0.98;
          b.x += b.vx;
          b.y += b.vy;
          b.r += b.s * 0.3;
          cx.save();
          cx.translate(b.x, b.y);
          cx.rotate(b.r);
          cx.fillStyle = b.c;
          cx.fillRect(-4, -2, 8, 4);
          cx.restore();
        });
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    function reset() {
      if (spinStop) spinStop(false);
      clearTimeout(autoGo);
      current = null;
      win.hidden = true;
      svg.classList.remove("play-spin-done");
      groups.forEach(function (g) { g.classList.remove("play-spin-won", "play-spin-pulse"); });
    }

    function land(c, at) {
      current = c;
      svg.classList.add("play-spin-done");
      groups[at].classList.add("play-spin-won");
      svg.insertBefore(groups[at], svg.querySelector(".play-spin-rim"));
      var name = c.row.title || "";
      var line = c.why ? c.why.charAt(0).toUpperCase() + c.why.slice(1) : "";
      cardArt.replaceChildren(art(c.row, c.steam, "play-spin-card", 120, 160));
      setKids(title, [h("span", { text: name }), c.row.year ? h("span", { class: "watch-year", text: String(c.row.year) }) : null]);
      why.textContent = line;
      tag.textContent = wheelOpt("wheelMsg").trim() || WHEEL.wheelMsg[0];
      want.setAttribute("aria-pressed", String(wanted(c.row)));
      now.textContent = name;
      var popup = wheelOpt("wheelPopup"), cheer = wheelOpt("wheelWin");
      win.hidden = !popup;
      open.setAttribute("aria-label", "Open " + name);
      told.textContent = "Tonight: " + name + (c.row.year ? ", " + c.row.year : "") + "." + (line ? " " + line + "." : "");
      if (popup) open.focus({ preventScroll: true });
      win.parentNode.scrollIntoView({ block: "nearest", behavior: reduce.matches ? "auto" : "smooth" });
      spinCheer(cheer);
      if (cheer !== "off" && navigator.vibrate) navigator.vibrate(12);
      if (wheelOpt("wheelAuto")) autoGo = setTimeout(function () { if (current === c && spinBox.open) dropIt(); }, 5000);
      if (reduce.matches) return;
      if (wheelOpt("wheelPulse")) groups[at].classList.add("play-spin-pulse");
      if (wheelOpt("wheelConfetti")) confetti();
      if (popup) card.animate([{ opacity: 0, transform: "translateY(100%)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }

    function spin() {
      reset();
      if (!pool.length) return;
      var a = Math.random() * 2 * Math.PI, at = 0;
      while (at < slices.length - 1 && !(a >= slices[at].from && a < slices[at].to)) at++;
      var s = slices[at], margin = Math.min((s.to - s.from) * 0.15, 0.08);
      a = Math.min(Math.max(a, s.from + margin), s.to - margin);
      var won = pool[at];
      var slow = wheelOpt("wheelSlow"), sound = wheelOpt("wheelSound"), titled = wheelOpt("wheelTitle");
      if (sound !== "off" || wheelOpt("wheelWin") !== "off") spinEar();
      var turns = slow ? 3 + Math.floor(Math.random() * 2) : 5 + Math.floor(Math.random() * 4);
      var end = angle + 360 * turns + ((360 - a * 180 / Math.PI - angle % 360) % 360 + 720) % 360;
      told.textContent = "";
      now.classList.add("play-spin-live");
      var show = function (i) { now.textContent = titled && pool[i] ? pool[i].row.title || "" : ""; };
      if (reduce.matches || slices.length < 2) {
        angle = end % 360;
        svg.style.transform = "rotate(" + angle + "deg)";
        land(won, at);
        return;
      }
      var run = wheelOpt("wheelTime") * 1000 - 800 + Math.random() * 800, start = angle, frame = 0, last = under(), lastTick = 0;
      var anim = svg.animate([{ transform: "rotate(" + start + "deg)" }, { transform: "rotate(" + end + "deg)" }], { duration: run, easing: slow ? "cubic-bezier(0.25, 0.45, 0.2, 1)" : "cubic-bezier(0.12, 0.6, 0.15, 1)", fill: "forwards" });
      var calm = function () {
        go.textContent = "Spin";
        cancelAnimationFrame(frame);
        anim.cancel();
        svg.style.transform = "rotate(" + angle + "deg)";
      };
      show(last);
      var step = function (t1) {
        var p = anim.effect.getComputedTiming().progress;
        angle = start + (end - start) * (p == null ? 1 : p);
        var i = under();
        if (i !== last) {
          last = i;
          show(i);
          if (t1 - lastTick > 40) {
            lastTick = t1;
            spinTick(sound);
            pointer.animate([{ transform: "rotate(-14deg)" }, { transform: "none" }], { duration: 120, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
          }
        }
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      anim.finished.then(function () {
        if (spinStop !== stopIt) return;
        spinStop = null;
        angle = end % 360;
        calm();
        land(won, at);
      }, function () {});
      var stopIt = spinStop = function (finish) {
        spinStop = null;
        var p = anim.effect.getComputedTiming().progress;
        angle = (finish ? end : start + (end - start) * (p == null ? 1 : p)) % 360;
        calm();
        if (finish) land(won, at);
      };
      go.textContent = "Stop";
    }

    update();
    (fromSwitch ? from.querySelector('[aria-pressed="true"]') : disc).focus();
  }

  function migrateMarks() {
    var old = ["w:", "h:", "l:", "s:", "k:"];
    return Promise.all(["log:"].concat(old).map(function (k) { return store.get(k); })).then(function (got) {
      if (!got.slice(1).some(Boolean)) return;
      var log = got[0] && typeof got[0] === "object" ? got[0] : {};
      var put = function (list, patch) {
        (Array.isArray(list) ? list : []).forEach(function (m) {
          if (!m || m.id == null) return;
          var r = log[m.id] || { status: null, sub: null, rating: null, liked: false, more: false, no: false, title: m.title || "", year: m.year || null, slug: m.slug || null, cover: m.cover || null, at: m.at || Date.now() };
          log[m.id] = Object.assign(r, patch);
        });
      };
      put(got[1], { status: "wishlist" });
      put(got[2], { no: true });
      put(got[4], { no: true });
      put(got[3], { liked: true });
      return store.set("log:", log).then(function () { return Promise.all(old.map(function (k) { return store.del(k); })); });
    });
  }

  db.prune().catch(function () {});
  var fromUrl = location.hash.slice(1);
  var startLink = linkOf(fromUrl);
  return migrateMarks().then(function () {
    return fromUrl ? hashToFilters(fromUrl) : store.get("f:").then(function (s) { return typeof s === "string" ? hashToFilters(s) : s; }, function () { return null; });
  }).then(function (saved) {
    loadFilters(saved);
    saveFilters(false);
    applyOpts();
    openLink(startLink);
    return refresh();
  });
}
