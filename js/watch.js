var TMDB_KEY = "c343d70e4d16cdb31b182c881a699e76";
var KIND = (function () {
  var m = /(?:^#|&)kind=(tv|movie|all)(?:&|$)/.exec(location.hash);
  if (m) return m[1];
  try { var k = localStorage.getItem("watch-kind"); return k === "tv" || k === "movie" ? k : "all"; } catch (e) { return "all"; }
})();
var TV = KIND === "tv";
var ALL = KIND === "all";
var NOUN = ALL ? "title" : TV ? "show" : "film";
var NOUNS = ALL ? "titles" : TV ? "shows" : "films";
var NOUNS_C = ALL ? "Films & shows" : TV ? "Shows" : "Films";
var PAGE = 80;
var STEP = 100;
var AUTO_PAGES = 12;
var SEEDS_SHOWN = 12;
var SEED_CAP = 300;
var C = window.PlayCore;
var W = window.WatchCore;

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
  var svg = svgEl("svg", { viewBox: "0 0 24 24", width: px, height: px, class: "play-brand", "aria-hidden": "true", focusable: "false" });
  if (name === "letterboxd") {
    [["5", "#ff8000"], ["12", "#00e054"], ["19", "#40bcf4"]].forEach(function (c) { svg.append(svgEl("circle", { cx: c[0], cy: "12", r: "4", style: "fill:" + c[1] + ";stroke:none;fill-opacity:0.9" })); });
  } else if (name === "anilist") {
    svg.append(svgEl("rect", { x: "1", y: "1", width: "22", height: "22", rx: "5", style: "fill:#1e2630;stroke:none" }));
    var al = svgEl("g", { transform: "translate(4.5 4.5) scale(0.625)" });
    al.append(svgEl("path", { d: "M11.034 2.947l6.337 18.104h-4.918l-1.052-3.131H6.019l-1.077 3.131H0L6.361 2.948h4.673zm-.66 10.96-1.69-5.014-1.541 5.015h3.23z", style: "fill:#fff;stroke:none" }));
    al.append(svgEl("path", { d: "M24 17.53v2.421c0 .71-.391 1.101-1.1 1.101h-5l-.057-.165L11.84 3.736c.106-.502.46-.788 1.053-.788h2.422c.71 0 1.1.391 1.1 1.1v12.38H22.9c.71 0 1.1.392 1.1 1.101z", style: "fill:#02a9ff;stroke:none" }));
    svg.append(al);
  } else if (name === "mdl") {
    svg.append(svgEl("rect", { x: "1", y: "1", width: "22", height: "22", rx: "5", style: "fill:#0f5a9e;stroke:none" }));
    svg.append(svgEl("circle", { cx: "6", cy: "5", r: "3", style: "fill:#4d9be0;stroke:none;fill-opacity:0.6" }));
    var t = svgEl("text", { x: "12", y: "15.6", "text-anchor": "middle", "font-size": "9.5", "font-weight": "900", "font-family": "Arial Black, Arial, sans-serif", "letter-spacing": "-0.4", style: "fill:#cfe9ff;stroke:#082f5a;stroke-width:0.9;paint-order:stroke" });
    t.textContent = "MDL";
    svg.append(t);
  } else if (name === "imdb") {
    svg.append(svgEl("rect", { x: "2", y: "5", width: "20", height: "14", rx: "3", style: "fill:#f5c518;stroke:none" }));
  } else if (name === "tmdb") {
    svg.append(svgEl("rect", { x: "2", y: "5", width: "20", height: "14", rx: "7", style: "fill:#01b4e4;stroke:none" }));
  } else return null;
  return svg;
}

function pic(name, fallback) {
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

function sized(url, w) { return url ? url.replace(/\/t\/p\/w\d+\//, "/t/p/" + w + "/") : null; }

function runtimeText(min) {
  if (!min) return "";
  var hours = Math.floor(min / 60);
  return (hours ? hours + "h " : "") + (min % 60) + "m";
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


function errorText(error) {
  var kind = error && error.kind;
  if (kind === "key") return "TMDB turned the request down. Try again later.";
  if (kind === "offline") return navigator.onLine === false ? "You're offline. Check your connection." : "Couldn't reach TMDB. Check your connection or ad blocker.";
  if (kind === "rate") return "TMDB is slowing requests. Try again in a minute.";
  return "Something went wrong loading " + NOUN + " data. Try again.";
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

var MDL_SCRIPT = "https://raw.githubusercontent.com/ceeprus/userscript/main/mydramalist/watch-together-export.user.js";
var TAG_KINDS = [["genre", "Genres"], ["theme", "Language"]];
var VIEWS = ["all", "library"];
var SETTINGS = [
  ["wall", "Wall", [
    ["quick", "Quick actions on covers", "Watched, Watchlist and Not interested buttons when you hover a cover.", true],
    ["reason", "Reason on hover", "The \u2248 line on a cover that names what a suggestion is like.", true],
    ["toppick", "Show Top pick", "A band above the wall with your best suggestion, why it fits and quick actions.", true]
  ]]
];
var MARK_NAMES = { played: "Watched", playing: "Watching", wishlist: "Watchlist", backlog: "Watchlist" };
var STATUS_NAMES = TV || ALL ? [["played", "Watched"], ["playing", "Watching"], ["wishlist", "Watchlist"]] : [["played", "Watched"], ["wishlist", "Watchlist"]];
var SUB_NAMES = [["played", "Watched"], ["completed", "Finished"], ["abandoned", "Dropped"]];
var SHELVES = (TV || ALL ? [["playing", "Watching"]] : []).concat([["wishlist", "Watchlist"], ["played", "Watched"], ["more", "More like this"], ["no", "Not interested"]]);
var LIB_SORTS = [["recent", "Recently added", "sort-new"], ["rating", "Rating", "sort-rating"], ["name", "Name", "sort-name"]];
var SIZES = [["xs", "XS", 88], ["s", "S", 112], ["m", "M", 140], ["l", "L", 180]];
var SORTS = ["match", "rating", "year", "trend"];
var TREND = { trend: "Trending" };
var SPANS = [["day", "Day"], ["week", "Week"], ["month", "Month"]];
var TREND_ICON = "M3 17l6-6 4 4 7-7M15 8h5v5";
var BLANK = { fitA: 0, fitB: 0, total: 0, both: false, fromA: [], fromB: [], ownedBy: [], wishBy: [] };

function blankFilters() {
  return { tags: new Set(), noTags: new Set(), yearMin: null, yearMax: null, fits: "both", sort: "match", trend: "week", hideOwned: false, hideWish: false, view: "all", layout: "wall", size: "s", shelf: null, lsort: "recent" };
}

function filtersToHash(f) {
  var p = new URLSearchParams();
  if (!ALL) p.set("kind", KIND);
  if (f.view !== "all") p.set("view", f.view);
  if (f.layout !== "wall") p.set("layout", f.layout);
  if (f.view === "library" && f.shelf) p.set("shelf", f.shelf);
  if (f.lsort !== "recent") p.set("lsort", f.lsort);
  if (f.size !== "s") p.set("size", f.size);
  if (f.fits !== "both") p.set("fits", f.fits);
  if (f.sort !== "match") p.set("sort", f.sort);
  if (f.sort === "trend" && f.trend !== "week") p.set("span", f.trend);
  f.tags.forEach(function (v) { p.append("tag", v); });
  f.noTags.forEach(function (v) { p.append("not", v); });
  if (f.hideWish) p.set("wish", "hide");
  if (f.yearMin != null) p.set("from", String(f.yearMin));
  if (f.yearMax != null) p.set("to", String(f.yearMax));
  return p.toString();
}

function hashToFilters(text) {
  var p = new URLSearchParams(text);
  var year = function (k) { var n = parseInt(p.get(k), 10); return isNaN(n) ? null : n; };
  return { view: p.get("view"), size: p.get("size"), shelf: p.get("shelf"), lsort: p.get("lsort"), layout: p.get("layout"), fits: p.get("fits"), sort: p.get("sort"), trend: p.get("span"), tags: p.getAll("tag"), noTags: p.getAll("not"), hideWish: p.get("wish") === "hide", yearMin: year("from"), yearMax: year("to") };
}

function isShow(row) { return TV || (ALL && !!row && (row.kind === "tv" || row.id < 0)); }

function noStore() {
  var none = function () { return Promise.resolve(undefined); };
  return { get: none, set: none, del: none, update: none, keys: function () { return Promise.resolve([]); }, ready: Promise.resolve(), memory: false };
}

function bothStore(films, shows) {
  var api = { memory: false, onclose: null, onwrite: null };
  var ready = Promise.all([films.ready, shows.ready]);
  api.ready = ready;
  ready.then(function () { api.memory = films.memory || shows.memory; });
  [films, shows].forEach(function (st) {
    st.onclose = function () { if (api.onclose) api.onclose(); };
  });
  var flip = function (id) { return -(+id); };
  var obj = function (v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  var arr = function (v) { return Array.isArray(v) ? v : []; };
  var own = function (k) { return k === "f:" || k === "o:skip" || k === "m:"; };
  var tvEntry = function (e) { return e.kind === "tv" || (e.dbId != null && e.dbId < 0); };
  var join = {
    p: function (f, t) {
      if (!f && !t) return undefined;
      var base = Object.assign({}, f || t);
      var fe = f ? arr(f.entries).map(function (e) { return Object.assign({}, e, { kind: "movie" }); }) : [];
      var te = t ? arr(t.entries).map(function (e) { return Object.assign({}, e, { kind: "tv", dbId: e.dbId == null ? null : flip(e.dbId) }); }) : [];
      base.entries = fe.concat(te);
      var seen = {};
      base.sources = arr(f && f.sources).concat(arr(t && t.sources)).filter(function (x) { var k = x.type + ":" + (x.user || x.name || ""); if (seen[k]) return false; seen[k] = true; return true; });
      if (f && t) { base.added = Math.min(f.added || Infinity, t.added || Infinity); if (base.added === Infinity) delete base.added; base.avatar = f.avatar || t.avatar || null; }
      return base;
    },
    log: function (f, t) { var out = Object.assign({}, obj(f)); Object.keys(obj(t)).forEach(function (k) { out[flip(k)] = t[k]; }); return out; },
    n: function (f, t) { return arr(f).concat(arr(t).map(function (x) { return Object.assign({}, x, { id: flip(x.id) }); })); },
    x: function (f, t) {
      var out = {};
      Object.keys(obj(f)).forEach(function (k) { out[k] = arr(f[k]).slice(); });
      Object.keys(obj(t)).forEach(function (k) { out[k] = arr(out[k]).concat(arr(t[k]).map(function (x) { return Object.assign({}, x, { id: flip(x.id) }); })); });
      return out;
    }
  };
  var part = {
    p: function (v) {
      var es = arr(v && v.entries);
      var strip = function (e, tv) { var x = Object.assign({}, e); delete x.kind; if (tv && x.dbId != null) x.dbId = flip(x.dbId); return x; };
      var fe = es.filter(function (e) { return !tvEntry(e); }).map(function (e) { return strip(e, false); });
      var te = es.filter(tvEntry).map(function (e) { return strip(e, true); });
      return [fe.length ? Object.assign({}, v, { entries: fe }) : undefined, te.length ? Object.assign({}, v, { entries: te }) : undefined];
    },
    log: function (v) { var f = {}, t = {}; Object.keys(obj(v)).forEach(function (k) { if (+k < 0) t[flip(k)] = v[k]; else f[k] = v[k]; }); return [f, t]; },
    n: function (v) { var a = arr(v); return [a.filter(function (x) { return x.id > 0; }), a.filter(function (x) { return x.id < 0; }).map(function (x) { return Object.assign({}, x, { id: flip(x.id) }); })]; },
    x: function (v) {
      var f = {}, t = {};
      Object.keys(obj(v)).forEach(function (k) { var p = part.n(v[k]); f[k] = p[0]; t[k] = p[1]; });
      return [f, t];
    }
  };
  var typeOf = function (k) { k = String(k); return /^p:/.test(k) ? "p" : k === "log:" ? "log" : k === "n:" ? "n" : k === "x:" ? "x" : null; };
  var wrote = function (k, done) { return done.then(function (v) { if (api.onwrite) api.onwrite(k); return v; }); };
  api.get = function (k) {
    if (own(k)) return films.get("all/" + k);
    var ty = typeOf(k);
    if (!ty) return films.get(k);
    return Promise.all([films.get(k), shows.get(k)]).then(function (r) { return join[ty](r[0], r[1]); });
  };
  api.set = function (k, v) {
    if (own(k)) return wrote(k, films.set("all/" + k, v));
    var ty = typeOf(k);
    if (!ty) return wrote(k, films.set(k, v));
    var two = part[ty](v);
    var put = function (st, val) { return val === undefined ? st.del(k) : st.set(k, val); };
    return wrote(k, Promise.all([put(films, two[0]), put(shows, two[1])]));
  };
  api.del = function (k) {
    if (own(k)) return wrote(k, films.del("all/" + k));
    return wrote(k, Promise.all([films.del(k), shows.del(k)]));
  };
  api.update = function (k, fn) { return api.get(k).then(function (cur) { var next = fn(cur); return api.set(k, next).then(function () { return next; }); }); };
  api.keys = function () {
    return Promise.all([films.keys(), shows.keys()]).then(function (r) {
      var out = new Set();
      r[0].forEach(function (k) { k = String(k); if (/^all\//.test(k)) out.add(k.slice(4)); else if (!own(k)) out.add(k); });
      r[1].forEach(function (k) { if (typeOf(k)) out.add(String(k)); });
      return Array.from(out);
    });
  };
  return api;
}

export function start(area) {
  var stores = { movie: idbStore("watch-films"), tv: idbStore("watch-shows") };
  var store = ALL ? bothStore(stores.movie, stores.tv) : stores[KIND], other = ALL ? noStore() : stores[TV ? "movie" : "tv"];
  var chan = window.BroadcastChannel ? new BroadcastChannel("watch-" + KIND) : null;
  try { localStorage.setItem("watch-kind", KIND); } catch (e) {}
  var NOTES = {
    memory: "Saving is off in this browser. Changes last until you close the tab.",
    settings: "Settings can't be saved in this browser. They reset when you reload.",
    failed: "Couldn't save: your browser's storage is full or blocked.",
    closed: "Watch Together was updated in another tab. Reload this tab to keep saving."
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
  var makeDb = function (kind) { return WatchDb.create({ key: TMDB_KEY, kind: kind, fetch: function (u, o) { return fetch(u, o); }, store: stores[kind] }); };
  var db = ALL ? WatchDb.both(makeDb("movie"), makeDb("tv")) : makeDb(KIND);
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var fileInput = h("input", { type: "file", accept: ".zip,.json,application/zip,application/x-zip-compressed,application/json", class: "sr-only", tabindex: "-1", "aria-hidden": "true" });
  var dialog = h("dialog", { class: "watch-trailer-box watch-export-box", "aria-labelledby": "PlayDialogTitle" });
  var detailBox = h("dialog", { class: "watch-trailer-box watch-detail-box", "aria-label": ALL ? "Details" : TV ? "Show details" : "Film details" });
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
  el.stack = h("button", { type: "button", class: "play-stack", "aria-expanded": "false", "aria-controls": "PlaySeedsPop", title: "Tuned by: the " + NOUNS + " that steer your suggestions. Click to add or remove one." });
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
    clearFail();
    return refresh();
  }

  store.ready.then(function () { if (store.memory) note(state.note = NOTES.memory); });
  store.onclose = function () { note(state.note = NOTES.closed); };
  store.onwrite = function (k) { if (chan && /^(p:.+|log:|n:|x:|m:|o:skip)$/.test(String(k))) chan.postMessage("data"); };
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
    if (state.failed || state.unsure.size || (state.more && state.more.failed)) retry();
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

  window.addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== window || e.origin !== location.origin || !d || d.type !== "watch-mdl" || d.from !== "script" || !d.data) return;
    var p;
    try { p = W.profileFromMdlRows(d.data, typeof d.data.user === "string" && d.data.user ? d.data.user.slice(0, 40) : "MyDramaList"); } catch (err) { return; }
    if (!p.entries.length) { say("That MyDramaList list had no dramas in it."); return; }
    openImport("mdl", false, { p: p, label: p.name });
  });
  var askMdl = function () { window.postMessage({ type: "watch-mdl", ask: "take" }, location.origin); };

  function linkOf(text) {
    var q = new URLSearchParams(text);
    if (ALL) {
      var f = q.get("film"), t = q.get("show");
      return f && /^\d{1,10}$/.test(f) ? { id: +f } : t && /^\d{1,10}$/.test(t) ? { id: -t } : null;
    }
    var id = q.get(NOUN);
    return id && /^\d{1,10}$/.test(id) ? { id: +id } : null;
  }

  function linkParam(id) { return ALL ? (id < 0 ? "show=" + -id : "film=" + id) : NOUN + "=" + id; }

  function openLink(link) {
    if (!link) return;
    if (detailBox.open && detailBox.dataset.id === String(link.id)) return;
    db.details(link.id).then(function (g) { openDetail(state.rows.filter(function (r) { return r.id === g.id; })[0] || rowOf(g)); }, function () {});
  }

  function linkHash(base) {
    var id = detailBox.open ? detailBox.dataset.id || "" : "";
    return [base, /^-?\d+$/.test(id) ? linkParam(+id) : ""].filter(Boolean).join("&");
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
    return h("button", { type: "button", class: "watch-ghost watch-export-btn play-copy-link", "data-k": "copy", "aria-label": "Copy link to " + (title || "this " + NOUN), onclick: function () {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { navigator.share({ title: title || "", url: url }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { done("Link copied"); }, function () { done("Couldn't copy"); });
    } }, icon(ICONS.link), label);
  }

  function idOf(r) { return String(r.id); }

  function wallKey() { return filtersToHash(state.filters); }

  function freezeSeen(r) {
    var view = state.filters.view;
    if (state.search || view !== "all" || !state.drawn) return;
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
      return list.sort(function (x, y) { return (x.added || 0) - (y.added || 0); });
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
    return h("span", { class: "play-face play-face-letter", style: "--face:" + size + "px", "aria-hidden": "true", text: Array.from(String(p.name || "?"))[0].toUpperCase() });
  }

  var SOURCES = {
    letterboxd: { name: "Letterboxd", url: function (u) { return "https://letterboxd.com/" + encodeURIComponent(u) + "/"; } },
    anilist: { name: "AniList", url: function (u) { return "https://anilist.co/user/" + encodeURIComponent(u) + "/"; } },
    mdl: { name: "MyDramaList", url: function (u) { return "https://mydramalist.com/dramalist/" + encodeURIComponent(u); } }
  };

  function sourceBadges(p) {
    var box = h("span", { class: "play-sources" });
    C.sourcesOf(p).filter(function (x) { return SOURCES[x.type]; }).forEach(function (x) {
      var src = SOURCES[x.type];
      var label = src.name + (x.user ? ": " + x.user : "");
      box.append(x.user ? h("a", { class: "play-source", href: src.url(x.user), target: "_blank", rel: "noopener noreferrer", title: label + " (opens in a new tab)", "aria-label": label }, brand(x.type)) : h("span", { class: "play-source", title: label }, brand(x.type)));
    });
    return box;
  }

  function srcButton(type, friend) {
    var src = SOURCES[type];
    return h("button", { type: "button", class: "watch-ghost watch-export-btn play-src-btn", "aria-label": "Add from " + src.name, title: "Add from " + src.name, onclick: function () { openImport(type, friend); } }, brand(type), h("span", { class: "play-btn-text", text: type === "mdl" ? "MDL" : src.name }));
  }

  function kindSwitch() {
    var group = h("div", { class: "mtg-chips watch-tabs watch-kind", role: "group", "aria-label": "Films, shows or both" });
    [["all", "Films & shows", "M3.5 6.5h11v10h-11zM17.5 9.5v10h-11M9 3.5l2.5 3 2.5-3"], ["movie", "Films", "M4.5 4h15v16h-15zM8.5 4v16M15.5 4v16M4.5 8h4M4.5 12h4M4.5 16h4M15.5 8h4M15.5 12h4M15.5 16h4"], ["tv", "Shows", "M3.5 7.5h17v11h-17zM8 3.5l4 4 4-4M8.5 21h7"]].forEach(function (k) {
      group.append(h("button", { type: "button", class: "watch-tab-icon", "aria-pressed": String(KIND === k[0]), "aria-label": k[1], "data-tip": k[1], onclick: function () {
        if (KIND === k[0]) return;
        try { localStorage.setItem("watch-kind", k[0]); } catch (e) {}
        location.hash = k[0] === "all" ? "" : "kind=" + k[0];
        location.reload();
      } }, icon(k[2])));
    });
    return group;
  }

  function renderPeople() {
    el.people.replaceChildren();
    state.profiles.forEach(function (p, i) {
      if (i) el.people.append(h("span", { class: "watch-and", text: "and" }));
      el.people.append(h("span", { class: "watch-person" },
        face(p, 24),
        h("span", { class: "watch-name", text: p.name, title: p.name }),
        sourceBadges(p),
        h("button", { type: "button", class: "watch-x", "aria-label": "Remove " + p.name, title: "Remove " + p.name, onclick: function () { removePerson(p, i); }, text: "×" })));
    });
    var me = state.profiles[0];
    if (state.profiles.length < 2) {
      el.people.append(srcButton("letterboxd", false), srcButton("anilist", false), srcButton("mdl", false));
      if (me) el.people.append(h("button", { type: "button", class: "watch-ghost watch-export-btn play-friend-btn", title: "Add a friend to find " + NOUNS + " for both of you", "aria-label": "Add a friend", onclick: openFriend }, pic("add", ICONS.added), h("span", { class: "play-btn-text", text: "Friend" })));
    }
    if (state.pickAt == null) state.pickAt = Date.now();
    var since = Date.now() - state.pickAt;
    el.people.append(
      moreMenu(),
      h("button", { type: "button", class: "mtg-go watch-pick" + (since < 2400 ? " play-pick-call" : ""), style: since && since < 2400 ? "animation-delay:" + (800 - since) + "ms" : null, title: state.b ? "Pick for us" : "Pick for me", "aria-label": state.b ? "Pick for us" : "Pick for me", onclick: openWheel }, wheelIcon(), h("span", { class: "play-btn-text", text: state.b ? "Pick for us" : "Pick for me" })));
  }

  function removePerson(p, i) {
    var key = "p:" + p.name;
    var theirs = null;
    other.get(key).then(function (x) { theirs = x || null; }, function () {}).then(function () {
      return Promise.all([store.del(key), other.del(key).catch(function () {})]);
    }).then(function () {
      toast("Removed " + p.name + ".", function () {
        if (state.profiles.length >= 2) { say("Two people at most. Remove one first."); return null; }
        return Promise.all([store.set(key, p), theirs ? other.set(key, theirs) : null]).then(refresh);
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
      h("p", { class: "watch-meta", text: "Bring in your friend's lists. The wall then shows what fits both of you." }),
      h("div", { class: "watch-row" },
        h("button", { type: "button", class: "mtg-go", onclick: function () { openImport("letterboxd", true); } }, brand("letterboxd"), "Their Letterboxd"),
        h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { openImport("anilist", true); } }, brand("anilist"), "Their AniList"),
        h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { openImport("mdl", true); } }, brand("mdl"), "Their MyDramaList")));
    showBox(dialog);
    dialog.querySelector(".mtg-go").focus();
  }

  function dialogHead(title, mark) {
    return h("div", { class: "watch-trailer-head" }, h("strong", { id: "PlayDialogTitle" }, mark || null, title), h("button", { type: "button", class: "watch-ghost", onclick: function () { dialog.close(); }, text: "Close" }));
  }

  function field(label, input) {
    return h("label", { class: "watch-check play-field" }, h("span", { text: label }), input);
  }

  function takenNames() { return state.profiles.map(function (x) { return x.name; }); }

  function nextName() { return profile("You") ? C.freeName(takenNames(), "Friend") : "You"; }

  var importFor = false;

  function openImport(type, friend, preset) {
    importFor = !!friend;
    var src = SOURCES[type];
    var who = friend ? "Your friend's" : "Your";
    if (type === "letterboxd") {
      dialog.replaceChildren(dialogHead(friend ? "Their Letterboxd" : "Your Letterboxd", brand(type)),
        h("p", { class: "watch-meta", text: who + " Letterboxd export zip: on Letterboxd, Settings, Import & Export, Export your data. You can also drop the zip anywhere on this page." }),
        h("div", { class: "watch-row" }, h("button", { type: "button", class: "mtg-go", onclick: function () { dialog.close(); fileInput.click(); } }, pic("add", ICONS.upload), "Choose the zip")));
      showBox(dialog);
      dialog.querySelector(".mtg-go").focus();
      return;
    }
    var PI = window.PlayImport;
    var person = friend ? state.profiles[1] : state.profiles[0];
    var ctx = { h: h, dialog: dialog, nextName: function () { return person ? person.name : friend ? C.freeName(takenNames(), "Friend") : "You"; }, addProfile: function (p) { return addSource(p, importFor); } };
    var m = PI.messenger(ctx);
    var box = h("div", { class: "play-import-body" });
    var al = type === "anilist";
    var site = al ? "anilist.co/user/" : "mydramalist.com/profile/";
    var text = PI.input(ctx, { id: "PlayImportUser", placeholder: "https://" + site + "yourname", enterkeyhint: "go", maxlength: "120", "aria-describedby": "PlayImportUserHint PlayImportUserHelp" });
    var hint = h("p", { id: "PlayImportUserHint", class: "watch-meta play-import-hint" });
    var go = h("button", { type: "submit", class: "mtg-go", text: "Find profile" });
    var steps = h("ol", { class: "play-import-steps play-import-progress", hidden: true }, h("li", { text: "Reading the " + src.name + " list" }));
    var userOf = function (v) {
      var name = v.trim().replace(/^(?:https?:\/\/)?(?:www\.)?(?:anilist\.co|mydramalist\.com)\/(?:user\/|profile\/|dramalist\/)?/i, "").replace(/[/?#].*$/, "");
      return /^[A-Za-z0-9_.-]{2,40}$/.test(name) ? name : null;
    };
    var detect = function () {
      var v = text.value.trim(), u = v ? userOf(v) : null;
      hint.textContent = !v ? "" : u ? "Username: " + u : "Not " + (al ? "an AniList" : "a MyDramaList") + " profile link or username yet.";
      hint.classList.toggle("play-import-error", !!v && !u);
      if (v && !u) text.setAttribute("aria-invalid", "true"); else text.removeAttribute("aria-invalid");
    };
    var stats = function (p) {
      var n = function (f) { return p.entries.filter(f).length; };
      return { stats: [[n(function (e) { return e.kind !== "tv"; }), "films"], [n(function (e) { return e.kind === "tv"; }), "shows"], [n(function (e) { return e.played; }), "watched"], [n(function (e) { return e.wishlist; }), "watchlist"], [n(function (e) { return e.rating != null; }), "rated"]], top: [] };
    };
    var show = function (p, label) {
      go.disabled = false;
      steps.hidden = true;
      var c = PI.card(ctx, { profile: p, avatar: p.avatar, name: ctx.nextName(), title: label, source: src.name + ": " + label, info: stats(p), exists: function () { return !!person; }, cancel: function () { dialog.close(); }, say: m.say });
      box.replaceChildren(c.node, m.node);
      m.say("Found " + p.entries.length + " " + (p.entries.length === 1 ? "title" : "titles") + ". Check and add.", false, true);
      c.focus();
    };
    var more = null;
    if (!al) {
      var paste = h("textarea", { class: "watch-genre-search play-paste", rows: "5", placeholder: "Paste your whole MyDramaList list page here", spellcheck: "false", autocomplete: "off", "aria-label": "Copied MyDramaList list", "data-bwignore": "true", "data-1p-ignore": "true", "data-lpignore": "true" });
      var listLink = h("a", { class: "watch-ghost", href: "https://mydramalist.com/", target: "_blank", rel: "noopener noreferrer" }, pic("link-out"), "Open MyDramaList");
      var setLink = function () { var u = userOf(text.value); listLink.href = u ? "https://mydramalist.com/dramalist/" + encodeURIComponent(u) : "https://mydramalist.com/"; listLink.lastChild.textContent = u ? "Open " + u + "'s list" : "Open MyDramaList"; };
      text.addEventListener("input", setLink);
      var addPaste = h("button", { type: "button", class: "mtg-go", text: "Add pasted list", onclick: function () {
        var p = W.profileFromMdlText(paste.value, userOf(text.value) || "MyDramaList");
        if (!p.entries.length) { m.say("Couldn't find any dramas in that text. On your list page press Ctrl+A, then Ctrl+C, and paste everything.", true); paste.focus(); return; }
        show(p, userOf(text.value) || "pasted list");
      } });
      var installed = !!document.documentElement.dataset.watchMdl;
      more = h("details", { class: "watch-export-sets play-import-advanced" }, h("summary", { text: "Can't find the list? Two other ways" }),
        h("p", { class: "watch-label", text: "Copy and paste" }),
        h("p", { class: "watch-meta", text: "Open the list on MyDramaList, press Ctrl+A, then Ctrl+C, and paste it below. Both list layouts work." }),
        h("div", { class: "watch-row" }, listLink), paste, h("div", { class: "watch-row" }, addPaste),
        h("p", { class: "watch-label", text: "One click" }),
        installed ? h("p", { class: "watch-meta", text: "The MyDramaList script is installed. Open the list and press Send to Watch Together." })
          : h("ol", { class: "play-import-steps" },
            h("li", null, "Install ", h("a", { href: "https://violentmonkey.github.io/", target: "_blank", rel: "noopener noreferrer", text: "Violentmonkey" }), " in your browser."),
            h("li", null, "Install the ", h("a", { href: MDL_SCRIPT, target: "_blank", rel: "noopener noreferrer", text: "MyDramaList script" }), "."),
            h("li", { text: "Open the list on MyDramaList and press Send to Watch Together. This page opens with the list ready to add." })));
    }
    var form = h("form", { onsubmit: function (e) {
      e.preventDefault();
      var v = text.value.trim(), name = userOf(v);
      if (!v) { m.say("Paste your " + src.name + " profile link or username first.", true); text.focus(); return; }
      if (!name) { m.say("Usernames are letters, numbers, dots, dashes and underscores.", true); text.focus(); return; }
      go.disabled = true;
      steps.hidden = false;
      steps.firstChild.setAttribute("aria-current", "step");
      m.say("Reading " + name + "'s " + src.name + "\u2026");
      (al ? readAniList(name) : readMdl(name)).then(function (p) { show(p, name); }, function (error) {
        go.disabled = false;
        steps.hidden = true;
        m.say(error.message, true);
        if (more) { more.open = true; paste.focus(); } else text.focus();
      });
    } }, field(al ? "AniList profile" : "MyDramaList profile", text), hint,
      h("p", { id: "PlayImportUserHelp", class: "watch-meta", text: al ? "Paste your AniList profile link or just your username. The anime list must be public." : "Paste your MyDramaList profile link or just your username. The list must be public. It's read through Kuryana, a free MyDramaList reader, since MyDramaList has no public API." }),
      h("div", { class: "watch-row" }, go), steps);
    text.addEventListener("input", detect);
    box.append(form, m.node);
    if (more) box.append(more);
    dialog.replaceChildren(dialogHead(friend ? "Their " + src.name : "Your " + src.name, brand(type)), box);
    showBox(dialog);
    if (preset) show(preset.p, preset.label); else text.focus();
  }

  function readAniList(name) {
    var query = "query ($name: String) { MediaListCollection(userName: $name, type: ANIME) { user { avatar { medium } } lists { entries { status score(format: POINT_10_DECIMAL) media { format title { romaji english native } startDate { year } } } } } }";
    return fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: query, variables: { name: name } }) }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (res.status === 404) throw new Error("No public AniList profile called " + name + ".");
        if (res.status === 429) throw new Error("AniList is busy. Try again in a minute.");
        if (!res.ok) throw new Error("AniList didn't answer properly. Try again later.");
        var p = W.profileFromAniList(body, name);
        var u = body.data && body.data.MediaListCollection && body.data.MediaListCollection.user;
        p.avatar = (u && u.avatar && u.avatar.medium) || null;
        if (!p.entries.length) throw new Error(name + " has no anime films or series on AniList.");
        return p;
      });
    }, function () { throw new Error("Couldn't reach AniList. Check your connection."); });
  }

  function readMdl(name) {
    return fetch("https://kuryana.tbdh.app/dramalist/" + encodeURIComponent(name)).then(function (res) {
      if (!res.ok) throw new Error(res.status === 404 ? "No public MyDramaList list called " + name + "." : "MyDramaList didn't answer properly. Try again later.");
      return res.json().catch(function () { return {}; }).then(function (body) {
        var p;
        try { p = W.profileFromMdl(body, name); } catch (e) { throw new Error("No public MyDramaList list called " + name + "."); }
        if (!p.entries.length) { var err = new Error("Couldn't read " + name + "'s list automatically. It may be private, or use MyDramaList's newer layout. Paste it or use the script below."); err.empty = true; throw err; }
        return p;
      });
    }, function () { throw new Error("Couldn't reach MyDramaList. Check your connection."); });
  }

  function split(p) {
    var pick = function (k) { return p.entries.filter(function (e) { return (e.kind || "movie") === k; }).map(function (e) { var x = C.entryOf(e); if (e.mdl) x.slug = e.mdl; if (e.alt) x.alt = e.alt; return x; }); };
    if (ALL) return { mine: p.entries.map(function (e) { var x = C.entryOf(e); if (e.mdl) x.slug = e.mdl; if (e.alt) x.alt = e.alt; x.kind = e.kind || "movie"; return x; }), theirs: [] };
    return { mine: pick(KIND), theirs: pick(TV ? "movie" : "tv") };
  }

  function putOther(name, p, entries, added) {
    if (!entries.length) return Promise.resolve();
    var key = "p:" + name;
    return other.get(key).then(function (have) {
      var next = { v: 1, name: name, source: p.source, sources: C.sourcesOf(p), entries: entries, added: added };
      if (have && Array.isArray(have.entries)) {
        next = C.mergeProfiles(have, next);
        next.name = name;
        next.added = have.added || added;
      }
      return other.set(key, next);
    }).catch(function () {});
  }

  function addSource(p, friend) {
    var parts = split(p);
    var person = friend ? state.profiles[1] : state.profiles[0];
    var all = p.entries.length;
    var mine = Object.assign({}, p, { entries: parts.mine });
    if (!person) {
      if (friend && state.profiles.length !== 1) { say("Add your own lists first."); return Promise.reject(new Error("order")); }
      mine.sources = C.sourcesOf(p);
      if (!mine.name || profile(mine.name)) mine.name = C.freeName(takenNames(), mine.name || (friend ? "Friend" : "You"));
      mine.added = Date.now();
      return putOther(mine.name, p, parts.theirs, mine.added).then(function () { return addProfile(mine); }).then(function () { tellSplit(parts, all); });
    }
    var merged = C.mergeProfiles(person, mine);
    merged.name = person.name;
    merged.added = person.added;
    return putOther(person.name, p, parts.theirs, person.added).then(function () { return store.set("p:" + person.name, merged); }).then(refresh).then(function () { tellSplit(parts, all, person.name); });
  }

  function tellSplit(parts, all, who) {
    var n = parts.mine.length, m = parts.theirs.length;
    say("Added " + n + " " + (n === 1 ? NOUN : NOUNS) + (who ? " to " + who : "") + "." + (m ? " " + m + " " + (TV ? (m === 1 ? "film" : "films") : (m === 1 ? "show" : "shows")) + " went to the " + (TV ? "Films" : "Shows") + " tab." : ""));
  }

  function moreMenu() {
    var trigger = h("button", { type: "button", class: "watch-ghost watch-export-btn play-more-btn", "aria-expanded": "false", "aria-controls": "PlayMore", title: "Settings and data", "aria-label": "Settings" }, icon("M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1M15 4.5v4M9 10v4M17 15.5v4"), h("span", { class: "play-more-label", text: "Settings" }));
    var msg = h("p", { class: "watch-meta play-more-msg", role: "status" });
    var setOpen;
    var wipe = h("button", { type: "button", class: "watch-opt play-more-opt play-wipe", onclick: function () {
      if (!wipe.hasAttribute("data-armed")) {
        wipe.setAttribute("data-armed", "");
        wipe.lastChild.textContent = "Press again to delete";
        msg.textContent = "Removes every person, list and filter saved in this browser, for films and shows. This can't be undone.";
        return;
      }
      Promise.all((ALL ? [stores.movie, stores.tv] : [store, other]).map(function (st) {
        return st.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return /^(all\/)?([pwshlfckxnmo]|log):/.test(k); }).map(function (k) { return st.del(k); })); });
      })).then(function () { location.reload(); });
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
      try { localStorage.removeItem("watch-settings"); } catch (err) {}
      panel.querySelectorAll("[data-set]").forEach(function (b) { b.setAttribute("aria-checked", String(opt(b.getAttribute("data-set")))); });
      setOpt("quick", opt("quick"));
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
          if (!state.profiles.length && !state.lib.length && !state.series.size) { msg.textContent = "Nothing to export yet. Add a Letterboxd, AniList or MyDramaList first."; return; }
          Promise.all(["log:", "n:", "x:", "m:", "o:skip"].map(function (k) { return store.get(k); })).then(function (got) {
            download("watch-together-" + NOUNS + ".json", JSON.stringify({ app: "watch-together", v: 2, kind: KIND, profiles: state.profiles, log: marksOf(got[0]), n: items(got[1]), x: obj(got[2]), m: obj(got[3]), skip: got[4] === true, settings: savedOpts(true) }), "application/json");
            msg.textContent = "Downloaded.";
          }, function () { msg.textContent = "Couldn't read your saved data."; });
        } }, icon(ICONS.download), h("span", { text: "Export my data" })),
        h("button", { type: "button", class: "watch-opt play-more-opt", onclick: function () { setOpen(false); trigger.focus(); importFor = false; fileInput.click(); } }, icon(ICONS.upload), h("span", { text: "Import data file" })),
        wipe),
      msg, h("p", { class: "watch-meta play-more-note", text: "Film and show data comes from TMDB. Everything you add and every setting stays in this browser." }));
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
    var friend = importFor;
    importFor = false;
    if (/\.zip$/i.test(file.name)) {
      say("Reading " + file.name + "…");
      file.arrayBuffer().then(function (buf) { return W.readZip(new Uint8Array(buf)); }).then(function (files) {
        return addSource(W.profileFromExport(files, W.nameFromFile(file.name) || ""), friend);
      }).catch(function (error) {
        var m = error && error.message;
        say(m === "not-zip" ? "That file isn't a zip." : m === "not-letterboxd" ? "That zip doesn't look like a Letterboxd export. Use Settings, Import & Export, Export your data." : m === "order" ? "Add your own lists first." : "Couldn't read that file.");
      });
      return;
    }
    file.text().then(function (text) {
      var body;
      try { body = JSON.parse(text); } catch (e) { say("That file isn't a zip or a Watch Together file."); return; }
      if (body && body.app === "watch-together" && Array.isArray(body.profiles)) {
        if (body.kind && body.kind !== KIND) { say("That file holds " + (body.kind === "tv" ? "shows" : "films") + ". Switch to the " + (body.kind === "tv" ? "Shows" : "Films") + " tab and import it there."); return; }
        return importAll(body);
      }
      say("That file isn't a Letterboxd zip or a Watch Together file.");
    }).catch(function () {});
  }

  function importAll(body) {
    var byId = function (cur, add) {
      var seen = new Set();
      return items(cur).concat(items(add)).filter(function (x) { if (x.id == null || seen.has(x.id)) return false; seen.add(x.id); return true; });
    };
    var both = function (cur, add) { return Object.assign(marksOf(cur), marksOf(add)); };
    var pairs = function (cur, add) { cur = obj(cur); add = obj(add); Object.keys(add).forEach(function (k) { cur[k] = byId(cur[k], add[k]); }); return cur; };
    var jobs = [["log:", body.log, both], ["n:", body.n, byId], ["x:", body.x, pairs], ["m:", body.m, function (cur, add) { return Object.assign(obj(cur), obj(add)); }]].filter(function (j) { return Array.isArray(j[1]) ? j[1].length : Object.keys(obj(j[1])).length; }).map(function (j) {
      return save(j[0], function (cur) { return j[2](cur, j[1]); });
    });
    if (body.skip === true) jobs.push(save("o:skip", function () { return true; }));
    var opts = obj(body.settings);
    if (Object.keys(opts).length) {
      var o = savedOpts(true);
      Object.keys(opts).forEach(function (k) { if (typeof opts[k] === "boolean") o[k] = opts[k]; });
      try { localStorage.setItem("watch-settings", JSON.stringify(o)); } catch (e) { note(state.note = NOTES.settings); }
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
    var existing = profile(p.name);
    if (!existing && state.profiles.length >= 2) { say("Two people at most. Remove one first."); return Promise.reject(new Error("full")); }
    if (existing) {
      var merged = C.mergeProfiles(existing, p);
      merged.name = p.name;
      merged.added = existing.added;
      return store.set("p:" + merged.name, merged).then(refresh);
    }
    p.added = p.added || Date.now();
    if (!p.sources) p.sources = C.sourcesOf(p);
    return store.set("p:" + p.name, p).then(refresh);
  }

  function unsureKey(p, e) { return p.name + "\n" + C.gameKey(e.title, e.year); }

  function unmatched(p, e) { return e.dbId == null && e.skip !== 2 && !state.unsure.has(unsureKey(p, e)); }

  function toMatch(p) {
    var seeds = new Set(C.seedsFor(p.entries, null, SEED_CAP).map(function (s) { return C.gameKey(s.title, s.year); }));
    var first = p.entries.filter(function (e) { return seeds.has(C.gameKey(e.title, e.year)); });
    var rest = p.entries.filter(function (e) { return (e.wishlist || e.status === "playing") && first.indexOf(e) < 0; });
    var others = p.entries.filter(function (e) { return first.indexOf(e) < 0 && rest.indexOf(e) < 0; });
    return first.concat(rest, others).filter(function (e) { return unmatched(p, e); });
  }

  function matchProfile(p) {
    var todo = toMatch(p);
    if (!todo.length || state.matching.has(p.name)) return Promise.resolve();
    state.matching.add(p.name);
    var first = Math.min(todo.length, 40), busy = false;
    var early = function () {
      if (busy) return;
      busy = true;
      store.set("p:" + p.name, p).then(refresh).catch(function () {}).then(function () { busy = false; });
    };
    return eachLimited(todo, 20, function (e) {
      return db.match(e.title, e.year, e.alt, e.kind).then(function (id) {
        e.dbId = id;
        if (id == null) e.skip = 2;
      }, function () {});
    }, function (done, total) {
      say("Matching " + p.name + "'s " + NOUNS + " " + done + "/" + total);
      if (done < total && (done === first || done % 300 === 0)) early();
    }).then(function () {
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
    state.lib = C.library(state.profiles, state.log);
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
    var params = { ordering: { rating: "-rating", year: "-released", trend: "-trend" }[f.sort] || "-added" };
    if (f.sort === "trend") params.span = f.trend;
    var need = Array.from(f.tags).filter(function (t) { return !/^mode:/.test(t); }).sort();
    if (need.length) params.need = need.join("|");
    var not = Array.from(f.noTags).filter(function (t) { return /^genre:/.test(t); }).sort();
    if (not.length) params.not = not.join("|");
    if (f.yearMin != null) params.from = String(f.yearMin);
    if (f.yearMax != null) params.to = String(f.yearMax);
    return params;
  }

  function browseKey() { return JSON.stringify(discoverParams()); }


  function build() {
    var token = ++state.build;
    if (!state.frozen) state.shown = PAGE;
    state.more = null;
    el.wheel.hidden = true;
    var a = profile(state.a), b = profile(state.b);
    return Promise.all([null, store.get("log:"), store.get("x:"), store.get("n:"), store.get("m:"), store.get("o:skip")]).then(function (got) {
      if (token !== state.build) return;
      state.skipped = got[5] === true;
      state.mergeAnswers = got[4] && typeof got[4] === "object" ? got[4] : {};
      state.log = marksOf(got[1]);
      state.removed = obj(got[2]);
      state.series = marks(got[3]);
      indexLog();
      state.browse = !a && !logSeeds();
      if (el.taste) el.taste.hidden = state.browse;
      if (state.filters.fits !== "both" && !b) { state.filters.fits = "both"; saveFilters(false); }
      renderPeople();
      renderStart(a);
      if (state.browse || TREND[state.filters.sort]) return browse(token);
      state.browsed = null;
      return pool(token, a || { name: "You", entries: [] }, b);
    });
  }

  function browse(token) {
    if (!quiet()) { say("Loading " + NOUNS + "…"); busy(true); }
    el.seeds.hidden = true;
    var params = discoverParams();
    state.browsed = browseKey();
    return db.discover(params, 1).then(function (res) {
      if (token !== state.build) return;
      state.browseEnd = res.pages <= 1;
      state.failed = res.rows.length || Object.keys(params).length > 2 ? null : { kind: "blank" };
      state.errText = null;
      say("");
      var seen = new Set();
      if (TREND[state.filters.sort]) {
        state.profiles.forEach(function (p) { p.entries.forEach(function (e) { if (e.played && e.dbId != null) seen.add(e.dbId); }); });
        Object.keys(state.log).forEach(function (id) { if ((state.log[id] || {}).status === "played") seen.add(+id); });
      }
      state.rows = res.rows.filter(function (g) { return !seen.has(g.id) && !state.excluded.has(g.id); }).map(function (g) { return Object.assign({}, BLANK, g); });
      el.list.setAttribute("aria-label", TREND[state.filters.sort] ? NOUNS_C + ", " + TREND[state.filters.sort] : "Popular " + NOUNS);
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
    var usable = function (list) {
      var s = C.seedsFor(list.filter(function (e) { return !e.skip && e.dbId != null && !gone.has(e.dbId); }), null, SEED_CAP);
      return s.filter(function (x) { return x.by === "more"; }).map(function (x) { return Object.assign({}, x, { weight: 1.5 }); }).concat(s.filter(function (x) { return x.by !== "more"; }));
    };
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
      say(pending ? "Matching " + NOUNS + "…" : stuck ? "Couldn't match " + who + "'s " + NOUNS + " right now." : hiddenAll ? "All of " + who + "'s loved " + NOUNS + " are hidden or removed from Tuned by. Add a " + NOUN + " you love to start." : (who === "You" ? "You have" : who + " has") + " no loved or highly rated " + NOUNS + " matched yet. Add a " + NOUN + " you love to start.");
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
    if (!quiet()) { say("Finding " + NOUNS + "…"); busy(true); }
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
      var rows = C.score({ seedsA: seedsA, seedsB: seedsB, games: found.games, similar: found.similar, exclude: exclude, own: state.own, dislikes: dislikes, negatives: negatives, tasteA: tasteA, tasteB: tasteB, minRating: 55, minCount: 40 });
      var langs = new Map(), seen = 0;
      seedsA.concat(seedsB).forEach(function (sd) { var g = found.games.get(sd.dbId); if (g && g.lang) { langs.set(g.lang, (langs.get(g.lang) || 0) + 1); seen++; } });
      if (seen) rows.forEach(function (r) { if ((langs.get(r.lang) || 0) / seen < 0.1) r.total *= 0.35; });
      rows.sort(function (x, y) { return y.total - x.total || (y.ratingCount || 0) - (x.ratingCount || 0); });
      state.rows = C.capPerSeed(C.collapseSeries(rows.filter(function (r) { return r.title; })));
      state.seedGames = found.games;
      el.list.setAttribute("aria-label", b ? NOUNS.charAt(0).toUpperCase() + NOUNS.slice(1) + " for both of you" : NOUNS.charAt(0).toUpperCase() + NOUNS.slice(1) + " for you");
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
        msg.textContent = games.length ? "" : "No " + NOUNS + " found for “" + q + "”.";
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
    var grid = h("div", { class: "play-picks", role: "group", "aria-label": "Popular " + NOUNS, "aria-describedby": "PlayStartNote" });
    var search = gameSearch("Search for a " + NOUN + " you love", addLoved, true);
    var searchBox = h("div", { class: "play-start-search", id: "PlayStartSearch", hidden: true }, search.node);
    var searchBtn = h("button", { type: "button", class: "watch-icon", "aria-label": "Search for a " + NOUN, title: "Search for a " + NOUN, "aria-expanded": "false", "aria-controls": "PlayStartSearch", onclick: function () {
      var open = searchBox.hidden;
      searchBox.hidden = !open;
      searchBtn.setAttribute("aria-expanded", String(open));
      if (open) search.input.focus();
    } }, icon(ICONS.search));
    var other = h("button", { type: "button", class: "watch-ghost", onclick: function () { load(page + 1); }, text: "Show other " + NOUNS });
    var done = h("button", { type: "button", class: "watch-ghost", onclick: skipStart, text: "Skip" });
    el.start.append(
      h("div", { class: "play-start-head" },
        h("h2", { class: "play-start-title", text: "Pick " + NOUNS + " you love" }), note,
        h("div", { class: "play-start-tools" }, searchBtn, other, done)),
      searchBox, grid,
      h("p", { class: "watch-meta play-start-alt", text: "Or bring your Letterboxd, AniList or MyDramaList from the buttons above." }));
    function toggle(g) {
      if (loved(g.id)) { say("Removed " + g.title + "."); writeLog(g, { more: false }).then(build); }
      else addLoved(g);
      paint();
    }
    function load(n) {
      if (busy) return;
      busy = true;
      other.setAttribute("aria-disabled", "true");
      db.discover({ ordering: "-added" }, n).then(function (res) {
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
    var g = state.seedGames.get(item.id) || state.covers.get(item.id) || state.extra.get(item.id);
    var src = g && g.cover ? sized(g.cover, "w92") : null;
    if (!src) return null;
    return h("img", { class: "play-seed-art", src: src, alt: "", width: "20", height: "30", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } });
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
    var shown = state.allSeeds ? all : all.slice(0, SEEDS_SHOWN);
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
    var addWrap = !state.startOn ? h("div", { class: "play-seeds-add" }, gameSearch("Add a " + NOUN + " you love", addLoved, true).node) : null;
    var cap = all.length >= SEED_CAP ? h("p", { class: "watch-meta", text: "Up to " + SEED_CAP + " " + NOUNS + " steer suggestions, More like this picks first. Library > More like this lists every pick." }) : null;
    var undo = state.undo ? h("span", { class: "play-undo" }, h("span", { class: "watch-meta", text: "Removed " + state.undo.title + "." }), h("button", { type: "button", class: "watch-more-text", onclick: function () {
      var u = state.undo;
      state.undo = null;
      state.seedFocus = "add";
      u.run().then(build);
    }, text: "Undo" })) : null;
    paintStack(all);
    el.seeds.replaceChildren.apply(el.seeds, [h("p", { class: "play-seeds-head", id: "PlaySeedsLabel" }, h("strong", { text: "Tuned by" }), h("span", { class: "watch-meta", text: "These " + NOUNS + " steer your suggestions. Remove one with \u00d7 or add one below." })), shown.length ? list : h("span", { class: "watch-meta", text: state.matching.size || state.profiles.some(function (p) { return toMatch(p).length; }) ? "Matching " + NOUNS + "…" : "Nothing yet." }), more, cap, addWrap, undo].filter(Boolean));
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
    el.stack.setAttribute("aria-label", "Tuned by " + all.length + (all.length === 1 ? " " + NOUN : " " + NOUNS));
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
      var glyph = o[4] ? pic(o[4], o[2]) : o[2] ? icon(o[2]) : null;
      var tint = o[4] && o[4].indexOf("brand:") === 0 ? " play-brand-" + o[4].slice(6) : "";
      group.append(h("button", { type: "button", class: glyph ? "watch-tab-icon" + tint : null, "aria-pressed": String(isOn(o[0])), onclick: function () {
        if (toggle(o[0]) === false) return;
        renderFilters();
        changed();
      } }, glyph, o[1], o[3] != null ? " " : null, o[3] != null ? h("span", { class: "watch-tab-n", text: String(o[3]) }) : null));
    });
    return group;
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
    if (f.yearMin != null || f.yearMax != null) box.append(h("div", { class: "watch-chip play-chip-set play-chip-range" }, pic("sort-new", ICONS.calendar),
      range("Year", 1920, new Date().getFullYear(), 1, ["yearMin", "yearMax"], function (v, atLo) { return atLo ? "Any" : String(v); }, true),
      h("button", { type: "button", class: "watch-chip-x", "aria-label": "Reset year", title: "Reset year", onclick: function () { f.yearMin = null; f.yearMax = null; changed(); renderFilters(); renderList(); } }, "\u00d7")));
    if (f.hideWish && !state.browse) chip(pic("wishlist", ICONS.match), "Hiding watchlist", function () { f.hideWish = false; });
    if (f.sort && f.sort !== "match") chip(pic("sort", ICONS.match), Object.assign({ rating: "Top rated", year: "Newest" }, TREND)[f.sort] || f.sort, function () { f.sort = "match"; });
    box.hidden = !box.children.length;
    return box;
  }


  function changed(push) {
    state.shown = PAGE;
    var oldActive = el.filters.querySelector(".play-active");
    if (oldActive && !oldActive.contains(document.activeElement)) oldActive.replaceWith(activeChips());
    (state.ddPaint || []).forEach(function (p) { p(); });
    saveFilters(push !== false);
    clearTimeout(state.rebuild);
    var want = function () { return state.browse || TREND[state.filters.sort] ? browseKey() : null; };
    if (want() !== state.browsed) state.rebuild = setTimeout(function () { if (want() !== state.browsed) build(); }, 400);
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
    el.stackBox.hidden = f.view !== "all" || state.browse || !!TREND[f.sort];
    var shelfCounts = C.shelves(state.lib);
    var libTotal = new Set([].concat.apply([], SHELVES.map(function (x) { return shelfCounts[x[0]]; }))).size;
    var views = [["library", "Library", ICONS.bookmark, libTotal ? C.compact(libTotal) : null, "library"]];
    var tabs = chips("Show", views, function (v) { return f.view === v; }, function () { f.view = f.view === "library" && !state.search ? "all" : "library"; state.search = null; });
    Array.prototype.forEach.call(tabs.children, function (b, i) {
      b.title = views[i][1];
      b.setAttribute("aria-label", views[i][1] + (views[i][0] === "library" && libTotal ? " " + libTotal : ""));
      Array.prototype.slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
    });
    var bar = h("div", { class: "watch-bar play-cmd" }, kindSwitch(), tabs);
    var line = h("div", { class: "play-active-row" });
    if (f.view === "library") {
      el.filters.append(bar);
      el.below.append(libraryControls(shelfCounts));
    } else {
      var tags = tagPicker();
      var dds = filterChips();
      dds.append(tags.anchor);
      bar.append(viewMenu(), findPicker(), dds);
      if (TREND[f.sort]) {
        var span = chips("Trending period", SPANS, function (v) { return f.trend === v; }, function (v) { if (f.trend === v) return false; f.trend = v; });
        span.classList.add("play-seg");
        dds.insertBefore(span, dds.children[2] || null);
      }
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
    if (state.b && !state.browse) box.append(dropChip("fits", "Fits", NOUNS_C + " that fit both of you, or only one of you", function () { return f.fits === "both" ? "" : f.fits === "a" ? state.a : state.b; },
      chips("Fits", [["both", "Both"], ["a", state.a], ["b", state.b]], function (v) { return f.fits === v; }, function (v) { f.fits = f.fits === v ? "both" : v; })));
    var thisYear = new Date().getFullYear();
    box.append(dropChip("year", "Year", "Only " + NOUNS + " released in these years", function () { return f.yearMin == null && f.yearMax == null ? "" : (f.yearMin || "Any") + "\u2013" + (f.yearMax || thisYear); },
      range("Year", 1920, thisYear, 1, ["yearMin", "yearMax"], function (v, atLo) { return atLo ? "Any" : String(v); })));
    box.append(sortPicker(null, null, null, null, "Sort"));
    if (!state.browse) box.append(dropChip("hide", "Hide", "Leave out " + NOUNS + " on your watchlist", function () {
      return f.hideWish ? "Watchlist" : "";
    }, chips("Hide", [["wish", "Watchlist", null, null, "wishlist"]], function () { return f.hideWish; }, function () { f.hideWish = !f.hideWish; }), null, function () {
      return f.hideWish ? [pic("wishlist", ICONS.bookmark)] : [];
    }));
    return box;
  }

  function viewMenu() {
    var trigger = h("button", { type: "button", class: "watch-icon play-view-btn", "aria-expanded": "false", "aria-controls": "PlayView", "aria-label": "Layout and tile size", title: "Layout and tile size" }, pic("zoom", ICONS.zoom));
    var panel = h("div", { class: "watch-pop play-dd-pop play-view-pop", id: "PlayView", role: "group", "aria-label": "Layout and tile size", hidden: true }, layoutPicker());
    var wrap = h("div", { class: "watch-pop-anchor", "data-pop": "view" }, trigger, panel);
    popover(trigger, panel, wrap, function () { var b = panel.querySelector('[aria-pressed="true"]'); if (b) b.focus(); });
    return wrap;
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
    options = options || [["match", state.browse ? "Popular" : "Best match", ICONS.match, "sort-match"], ["rating", "Top rated", ICONS.star, "sort-rating"], ["year", "Newest", ICONS.calendar, "sort-new"], ["trend", TREND.trend, TREND_ICON]];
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
        } }, o[3] && o[3].indexOf("brand:") === 0 ? brand(o[3].slice(6), 18) : pic(o[3], o[2]), o[1]));
      });
    }
    setOpen = popover(trigger, panel, wrap, function () { (opts.querySelector('[aria-pressed="true"]') || opts.querySelector("button")).focus(); });
    draw();
    return wrap;
  }





  function tagName(t) { return t.slice(t.indexOf(":") + 1); }

  function tagGlyph() { return null; }

  function tagPicker() {
    var f = state.filters;
    var counts = new Map();
    var count = h("span", { class: "watch-count" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn play-dd", "aria-expanded": "false", "aria-controls": "PlayTags", title: "Require or hide genres and languages" }, pic("tag", ICONS.match), h("span", { class: "play-dd-k", text: "Tags" }), count, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var find = h("input", { type: "search", class: "watch-genre-search", placeholder: "Find a tag", "aria-label": "Find a tag", spellcheck: "false" });
    var opts = h("div", { class: "play-tag-opts" });
    var picked = h("div", { class: "watch-picked play-tag-picked", role: "group", "aria-label": "Picked tags" });
    var panel = h("div", { class: "watch-pop watch-pop-right watch-genre-pop play-tag-pop", id: "PlayTags", hidden: true }, find,
      h("p", { class: "watch-meta play-tag-hint", text: "Click a tag to require it. The ban button, right-click or Shift-click hides " + NOUNS + " with it." }), opts);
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
            h("button", { type: "button", class: "watch-opt play-tag-pick", "data-tag": t, "aria-pressed": String(inc), "aria-label": name + ", " + n + (n === 1 ? " " + NOUN : " " + NOUNS) + (exc ? ", hidden" : ""), onclick: function (e) { set(t, e.shiftKey); }, oncontextmenu: function (e) { e.preventDefault(); set(t, true); } },
              h("span", { class: "play-tag-box", "aria-hidden": "true" }, inc ? icon(ICONS.check) : exc ? icon(ICONS.ban) : null),
              tagGlyph(t), h("span", { class: "play-tag-name", text: name }), " ", h("span", { class: "watch-tab-n", "aria-hidden": "true", text: String(n) })),
            h("button", { type: "button", class: "play-tag-x", "data-tag": t, "aria-pressed": String(exc), "aria-label": "Hide " + NOUNS + " tagged " + name, title: "Hide " + NOUNS + " tagged " + name, onclick: function () { set(t, true); } }, icon(ICONS.ban))));
        });
        opts.append(box);
      });
      if (!opts.children.length) opts.append(h("p", { class: "watch-meta", text: q ? "No tag matches that." : "Tags show up once " + NOUNS + " load." }));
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
      var total = f.tags.size + f.noTags.size;
      count.textContent = total ? String(total) : "";
      picked.hidden = !total;
    }
    function draw() {
      counts = new Map();
      state.rows.forEach(function (r) { C.tagsOf(r).forEach(function (t) { counts.set(t, (counts.get(t) || 0) + 1); }); });
      drawOpts();
      drawPicked();
    }
    draw();
    return { anchor: anchor, picked: picked };
  }

  function findPicker() {
    var input = h("input", { type: "search", class: "play-find-in", placeholder: "Search " + NOUNS, title: "Search every " + NOUN + " on TMDB", "aria-label": "Search any " + NOUN, autocomplete: "off", spellcheck: "false", enterkeyhint: "search", value: state.search ? state.search.q : "" });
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
    var names = function (list) { return new Set((Array.isArray(list) ? list : []).filter(function (n) { return typeof n === "string"; })); };
    var list = function (x) { return Array.from(names(x)).filter(function (v) { return v.trim() && v.length <= 60; }); };
    var real = function (t) { return /^(genre|theme):./.test(t) && !!t.slice(t.indexOf(":") + 1).trim(); };
    f.tags = new Set(list(saved.tags).filter(real));
    f.noTags = new Set(list(saved.noTags).filter(function (t) { return real(t) && !f.tags.has(t); }));
    if (SORTS.indexOf(saved.sort) >= 0) f.sort = saved.sort;
    if (SPANS.some(function (x) { return x[0] === saved.trend; })) f.trend = saved.trend;
    if (VIEWS.indexOf(saved.view) >= 0) f.view = saved.view;
    if (SHELVES.some(function (x) { return x[0] === saved.shelf; })) f.shelf = saved.shelf;
    if (LIB_SORTS.some(function (x) { return x[0] === saved.lsort; })) f.lsort = saved.lsort;
    if (saved.fits === "a" || saved.fits === "b") f.fits = saved.fits;
    if (saved.hideWish === true) f.hideWish = true;
    if (saved.layout === "list" || saved.layout === "wall") f.layout = saved.layout;
    if (SIZES.some(function (x) { return x[0] === saved.size; })) f.size = saved.size;
    var years = C.span(saved.yearMin, saved.yearMax, 1900, new Date().getFullYear() + 5);
    f.yearMin = years[0];
    f.yearMax = years[1];
  }

  function visibleRows(anyYear) {
    var f = state.filters;
    var opts = { tags: f.tags, noTags: f.noTags, yearMin: anyYear ? null : f.yearMin, yearMax: anyYear ? null : f.yearMax, fits: state.b ? f.fits : "both", sort: f.sort, hideWish: !state.browse && f.hideWish };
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
    var search = gameSearch("Search any " + NOUN + " to log it", function (g) {
      setAdd(false);
      openDetail(rowOf(g));
      detailBox.addEventListener("close", function () { var back = el.below.querySelector(".play-add"); if (back) back.focus(); }, { once: true });
    });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-export-btn play-add", "aria-expanded": "false", "aria-controls": "PlayLibAdd" }, pic("add", ICONS.added), "Add a " + NOUN);
    var panel = h("div", { class: "watch-pop play-add-pop", id: "PlayLibAdd", hidden: true }, search.node);
    var wrap = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    setAdd = popover(trigger, panel, wrap, function () { search.input.focus(); });
    return h("div", { class: "play-lib-bar" }, tabs, h("div", { class: "play-lib-tools" }, q, sorter, wrap));
  }


  function art(row, steamFirst, cls, w, ht) {
    var fallback = function () { return h("span", { class: cls + "-art play-initials", "aria-hidden": "true", "data-initials": initials(row.title) }); };
    if (!row.cover) return fallback();
    return h("img", { src: sized(row.cover, +w > 200 ? "w342" : "w185"), alt: "", width: w, height: ht, loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.replaceWith(fallback()); } });
  }

  function initials(title) {
    var words = String(title || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : (words[0] || "?").slice(0, 2)).toUpperCase();
  }

  function libRow(it) {
    var g = it.dbId != null ? state.covers.get(it.dbId) || state.extra.get(it.dbId) : null;
    var row = Object.assign({}, BLANK, { genres: [], tags: [], platforms: [] }, g || {});
    row.id = it.dbId;
    row.title = it.title || (g && g.title) || "";
    row.year = it.year || (g && g.year) || null;
    row.cover = (g && g.cover) || it.cover || null;
    return row;
  }

  function badgeOf(it, shelf) {
    var sub = it.status === "played" && it.sub && it.sub !== "played" ? SUB_NAMES.filter(function (x) { return x[0] === it.sub; })[0] : null;
    return [it.rating != null ? C.stars(it.rating) : "", sub ? sub[1] : "", shelf === "wishlist" && it.dbId != null && state.ownedIds.has(it.dbId) ? "Owned" : "", it.hours > 0 && isFinite(it.hours) && shelf !== "wishlist" ? (it.hours < 1 ? "<1 h" : Math.min(Math.round(it.hours), 99999).toLocaleString() + " h") : "", it.liked || it.loved ? "Liked" : ""].filter(Boolean).join(" \u00b7 ");
  }

  function libTile(it, shelf) {
    var row = libRow(it);
    var badge = badgeOf(it, shelf);
    var pic0 = art(row, false, "play-tile", "264", "396");
    var name = tileName(row.title || "");
    var mark = badge ? h("span", { class: "play-tile-badge", "aria-hidden": "true", text: badge }) : null;
    var label = row.title + (badge ? " " + badge : "") + (row.year ? ", " + row.year : "");
    if (it.dbId == null) return h("button", { type: "button", class: "play-tile play-tile-unmatched", "aria-label": label + (it.missed ? ". Not matched on TMDB yet. Pick the right " + NOUN + " to log it" : ". Not matched yet. Pick the " + NOUN + " to log it"), title: it.missed ? "Not matched on TMDB yet: click to pick the right " + NOUN : "Not matched yet: click to pick the " + NOUN, onclick: function () { fixMatch(it); } }, pic0, name, " ", mark, it.missed ? h("span", { class: "play-tile-fix", "aria-hidden": "true", text: "?" }) : null);
    return cellOf(h("button", { type: "button", class: "play-tile", "data-id": String(it.dbId), "aria-label": label, onclick: function () { openDetail(rowOf(row)); } }, pic0, name, " ", mark), quickBar(row));
  }

  function fixMatch(it) {
    var search = gameSearch("Search TMDB for this " + NOUN, function (g) {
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
      toast(dupe ? g.title + " was already in your library, so the two are merged." : "Matched " + (it.title || "the " + NOUN) + " to " + g.title + ".");
      Promise.all(jobs).then(build).then(function () { openDetail(rowOf(g)); });
    });
    dialog.replaceChildren(dialogHead("Find " + (it.title || "this " + NOUN) + " on TMDB"),
      h("p", { class: "watch-meta", text: "TMDB had no sure match for this one. Pick the right " + NOUN + " to log it and let it tune your suggestions." }), search.node);
    showBox(dialog);
    search.input.value = String(it.title || "").replace(/\s*[([][^)\]]*[)\]]/g, "").trim() || it.title || "";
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
      var empty = state.libQ.trim() ? "No " + NOUNS + " here match \u201c" + state.libQ.trim() + "\u201d." : {
        playing: "Nothing marked Watching. Open a show and press Watching.",
        wishlist: "Nothing on your watchlist yet. Press Watchlist on a " + NOUN + ".",
        played: "Nothing watched yet. Import a Letterboxd, AniList or MyDramaList list, or press Watched on a " + NOUN + ".",
        more: "Nothing here yet. Press More like this on a " + NOUN + " to tune your suggestions toward it.",
        no: state.series.size ? "" : "Nothing here yet. Press Not interested on a " + NOUN + " to stop seeing it."
      }[shelf];
      if (empty) el.list.append(h("p", { class: "watch-meta", text: empty }));
    }
    var page = items.slice(0, state.shown);
    page.forEach(function (it) {
      var node = libTile(it, shelf);
      if (node.classList.contains("play-cell")) node.setAttribute("data-shelf", shelf);
      el.list.append(node);
    });
    if (items.length > state.shown) el.list.append(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.shown += STEP; renderList(); }, text: "Show more (" + (items.length - state.shown) + " left)" })));;
    resolveCovers(page);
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
    if (e.seed) parts.push((parts.length ? "still " : "") + "tunes suggestions toward " + NOUNS + " like it");
    if (e.against) parts.push(NOUNS + " like it now rank a bit lower");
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
    else if (!teachDone()) rateRow.append(h("div", { class: "play-teach-pop", role: "note" }, pic("sparkle", ICONS.star), h("span", { text: "Rate, like or mark " + NOUNS + " you know. Every one tunes what you're shown next." }),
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
    if (/[?&]bg=none/.test(location.search)) return;
    var root = area.querySelector(".watch.play") || area;
    if (!root.querySelector(".play-bgx")) root.insertBefore(h("div", { class: "play-bgx", "aria-hidden": "true" }), root.firstChild);
    document.body.classList.add("play-bg-e");
    if (!state.scrollWatch) {
      state.scrollWatch = true;
      var mark = function () { document.body.classList.toggle("play-scrolled", window.scrollY > 40); };
      window.addEventListener("scroll", mark, { passive: true });
      mark();
    }
  }

  function drawList() {
    if (state.seenKey !== wallKey()) { state.seenKey = wallKey(); state.seenMax = 0; }
    if (state.frozen && (state.frozen.key !== wallKey() || state.search)) state.frozen = null;
    el.fresh.hidden = true;
    state.drawn = null;
    backdrop();
    var search = state.search;
    var view = state.filters.view;
    if (picker) el.start.hidden = !state.startOn || view !== "all" || !!search;
    if (view === "library" && !search) {
      el.list.setAttribute("data-size", state.filters.size);
      el.list.replaceChildren();
      renderTop([]);
      renderLibrary();
      return;
    }
    var rows = search ? search.rows || [] : visibleRows();
    renderTop(search ? [] : rows);
    if (!search && state.topRow && !el.top.hidden) rows = rows.filter(function (r) { return r !== state.topRow; });
    if (!search) rows = thaw(rows);
    if (state.frozen) state.shown = Math.max(state.shown, state.frozen.rows.length);
    el.list.setAttribute("aria-label", search ? "Search results" : TREND[state.filters.sort] ? NOUNS_C + ", " + TREND[state.filters.sort] : generic() ? "Popular " + NOUNS : state.b ? NOUNS_C + " for both of you" : NOUNS_C + " for you");
    var wall = state.filters.layout === "wall";
    el.list.classList.toggle("play-wall", wall);
    el.list.setAttribute("data-size", state.filters.size);
    var kids = [];
    if (search) {
      kids.push(h("div", { class: "watch-similar watch-search-head", role: "status" },
        h("span", null, search.rows ? (search.rows.length ? "Results for " : "") : "Searching for ", search.rows && !search.rows.length ? (search.error || "No " + NOUNS + " found for “" + search.q + "”.") : h("strong", { text: search.q })),
        search.error && search.again ? h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { search.again(); }, text: "Try again" }) : null,
        h("button", { type: "button", class: "watch-ghost", onclick: function () { state.search = null; renderList(); }, text: "Back to picks" })));
    } else if (!rows.length && !(state.topRow && !el.top.hidden) && (state.rows.length || state.browse || down())) {
      kids.push(emptyNote());
      var failed = moreState().failed;
    }
    if (!search) state.drawn = rows.slice(0, state.shown);
    rows.slice(0, state.shown).forEach(function (row) { kids.push(wall ? dress(tile(row), row, state.log[row.id]) : card(row)); });
    var ended = !search && rows.length && rows.length <= state.shown && moreState().ended;
    if (ended) kids.push(h("p", { class: "watch-meta play-wall-end", role: "status" }, "No more " + NOUNS + " came back for these filters. ", h("button", { type: "button", class: "watch-more-text", onclick: function () { var m = moreState(); m.done = m.ended = false; m.auto = 0; loadMore(); }, text: "Try again" })));
    if (rows.length > state.shown) kids.push(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.shown += STEP; renderList(); }, text: "Show more (" + (rows.length - state.shown) + " left)" })));
    else if (!search && !failed && state.filters.view !== "library" && !down() && !moreState().done && (rows.length || moreState().failed || moreState().auto >= AUTO_PAGES)) {
      var m = moreState();
      kids.push(autoMore(h("button", { type: "button", class: "watch-ghost watch-more", "aria-disabled": m.busy ? "true" : null, onclick: function (e) { if (m.busy) return; m.failed = false; m.auto = e.isTrusted ? 0 : m.auto + 1; loadMore(); }, text: m.busy ? "Loading more " + NOUNS + "…" : m.failed ? "Couldn't load more " + NOUNS + ". Try again" : "Load more " + NOUNS }), m.failed || m.auto >= AUTO_PAGES));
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
    var eyebrow = TREND[state.filters.sort] ? "Trending now" : state.b ? "Top pick for you both" : "Top pick for you";
    el.top.setAttribute("aria-label", eyebrow);
    var why = reasonOf(row);
    var seed = (row.fromA || [])[0] || (row.fromB || [])[0];
    var big = sized(row.cover, "w500");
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
        h("p", { class: "play-top-eyebrow", text: eyebrow }),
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
      h("p", { class: "watch-meta", text: error && error.kind === "empty" ? "Couldn't match your " + NOUNS + " right now." : errorText(error) }),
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
    var looking = h("p", { class: "watch-meta", role: "status", text: "Looking for " + NOUNS + " that match these filters…" });
    if (!m.done && !m.failed && m.auto < AUTO_PAGES) return looking;
    if (m.failed) return failNote(m.failed, function () { m.failed = false; m.auto = 0; loadMore(); });
    var reset = function (text, clear) { return h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { clear(); changed(); renderFilters(); renderList(); }, text: text }); };
    var box = function (text) { return h.apply(null, ["div", { class: "play-empty", role: "status" }, h("p", { class: "watch-meta", text: text })].concat(Array.prototype.slice.call(arguments, 1))); };
    if (f.yearMin != null || f.yearMax != null) {
      var years = visibleRows(true).map(function (r) { return r.year; }).filter(Boolean);
      var below = years.filter(function (y) { return f.yearMin != null && y < f.yearMin; }), above = years.filter(function (y) { return f.yearMax != null && y > f.yearMax; });
      var near = [below.length ? Math.max.apply(null, below) : null, above.length ? Math.min.apply(null, above) : null].filter(function (y) { return y != null; });
      if (near.length) {
        var span = (f.yearMin != null ? f.yearMin : "any year") + "–" + (f.yearMax != null ? f.yearMax : "now");
        return box(NOUNS_C + " that match these filters here came out closest in " + near.join(" and ") + ", outside your year filter (" + span + ").",
          reset("Clear year filter", function () { f.yearMin = null; f.yearMax = null; }));
      }
    }
    return box("No " + NOUNS + " match these filters. Remove a tag or widen the year.",
      reset("Clear filters", function () {
        f.tags = new Set();
        f.noTags = new Set();
        f.yearMin = f.yearMax = null;
      }),
      h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: function () { retry(); }, text: "Try again" }));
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
    if (btn && !/Show more/.test(btn.textContent)) { btn.setAttribute("aria-disabled", "true"); btn.textContent = "Loading more " + NOUNS + "…"; }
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



  function reasonOf(row) { return state.browse ? "" : C.reason(row, state.a || "You", state.b || ""); }

  function metaChips(row) {
    var box = h("ul", { class: "play-meta", "aria-label": "About this " + NOUN });
    var chip = function (glyph, text, kind) { box.append(h("li", { class: "play-meta-chip play-meta-" + kind }, glyph, h("span", { text: text }))); };
    (row.genres || []).slice(0, 3).forEach(function (g) { chip(h("span", { class: "play-meta-dot", "aria-hidden": "true" }), g, "genre"); });
    (row.themes || []).forEach(function (t) { chip(null, t, "genre"); });
    if (row.runtime) chip(pic("sort-hours", ICONS.calendar), (isShow(row) ? "Episodes " : "") + runtimeText(row.runtime), "players");
    if (row.seasons) chip(null, row.seasons + (row.seasons === 1 ? " season" : " seasons"), "players");
    if (row.rating) chip(pic("star", ICONS.star), (row.rating / 10).toFixed(1) + " TMDB", "players");
    if (row.people && row.people.length) chip(null, (isShow(row) ? "By " : "Directed by ") + row.people.join(", "), "players");
    if (row.cast && row.cast.length) chip(null, row.cast.join(", "), "players");
    var more = moreTags(row);
    if (!more.length) return box;
    var open = state.metaOpen === row.id;
    var items = more.map(function (t) {
      var li = h("li", { class: "play-meta-more", hidden: !open });
      li.append(/^(genre|theme):./.test(t) ? h("button", { type: "button", class: "play-meta-chip play-meta-tag", title: "Show only " + NOUNS + " tagged " + tagName(t), onclick: function () {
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


  function clampedDesc(text) {
    var p = h("p", { class: "watch-overview play-clamp", text: text });
    if (text.length <= 260) return p;
    return h("div", { class: "play-desc" }, p, h("button", { type: "button", class: "play-desc-more", "aria-expanded": "false", onclick: function (e) {
      var open = !p.classList.toggle("play-clamp");
      e.currentTarget.setAttribute("aria-expanded", String(open));
      e.currentTarget.firstChild.textContent = open ? "Less" : "More";
    } }, h("span", { text: "More" }), pic("next")));
  }












  function teachDone(set) {
    try {
      if (set) localStorage.setItem("watch-teach-done", "1");
      return localStorage.getItem("watch-teach-done") === "1";
    } catch (e) { return !!set; }
  }

  function whyPill(row, why) {
    var label = why.charAt(0).toUpperCase() + why.slice(1);
    var seeds = (row.fromA || []).concat(row.fromB || []).filter(function (x, i, all) { return x && all.indexOf(x) === i; }).slice(0, 2);
    var arts = seeds.map(function (x) { return seedArt({ id: x.dbId }); }).filter(Boolean);
    var glyph = seeds.length ? "more-like" : /owns it$/.test(why) ? "library" : /wants it$/.test(why) ? "wishlist" : "more-like";
    var box = h("p", { class: "watch-why play-why" + (row.both ? " watch-both" : "") + (arts.length ? " play-why-art" : ""), "data-tip": seeds.length ? "Like " + seeds.map(function (x) { return x.title; }).filter(Boolean).join(" and ") : label, tabindex: arts.length ? "0" : null }, seeds.length ? h("span", { class: "play-like-mark", "aria-hidden": "true", text: "\u2248" }) : pic(glyph, ICONS.match));
    arts.forEach(function (a) { box.append(a); });
    box.append(h("span", { class: arts.length ? "sr-only" : null, text: arts.length ? box.getAttribute("data-tip") : label }));
    return box;
  }

  function card(row, inDialog) {
    var title = row.title || "";
    var poster = row.cover ? h("img", { src: sized(row.cover, "w342"), alt: "", width: "220", height: "330", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } }) : null;
    var bits = [(row.genres || []).slice(0, 3).join(", "), (row.themes || [])[0] || "", row.rating ? (row.rating / 10).toFixed(1) + " TMDB" : ""].filter(Boolean).join(" · ");
    var owned = [];
    var names = { a: state.a, b: state.b };
    (row.wishBy || []).forEach(function (s) { owned.push(names[s] + " wants to watch it"); });
    if (row.series) owned.push(row.series + " more in the " + (row.collection ? row.collection.name : "same") + " series");
    var why = reasonOf(row);
    var actions = inDialog ? editor(row) : h("div", { class: "watch-row play-actions" },
      h("button", { type: "button", class: "watch-ghost watch-export-btn", "aria-label": "Log it: " + title, onclick: function () { openDetail(row); } }, pic("played", ICONS.star), "Log it"));
    var desc = !row.description ? null : inDialog ? clampedDesc(row.description) : h("p", { class: "watch-overview", text: row.description });
    var info = h("div", { class: "watch-info" },
      h("h3", null, title, " ", h("span", { class: "watch-year", text: row.year ? String(row.year) : "" })),
      inDialog ? metaChips(row) : h("p", { class: "watch-meta", text: bits }),
      why ? whyPill(row, why) : null,
      owned.length ? h("p", { class: "watch-meta watch-seen-by", text: owned.join(" · ") }) : null,
      desc,
      actions,
      h("div", { class: "watch-links" + (inDialog ? " play-links" : "") },
        h("a", { class: "watch-ghost watch-export-btn", href: "https://www.themoviedb.org/" + (isShow(row) ? "tv/" : "movie/") + Math.abs(row.id), target: "_blank", rel: "noopener", "aria-label": "TMDB: " + title }, brand("tmdb"), "TMDB"),
        !isShow(row) ? h("a", { class: "watch-ghost watch-export-btn", href: "https://letterboxd.com/tmdb/" + row.id + "/", target: "_blank", rel: "noopener", "aria-label": "Letterboxd: " + title }, brand("letterboxd"), "Letterboxd") : null,
        row.imdb ? h("a", { class: "watch-ghost watch-export-btn", href: "https://www.imdb.com/title/" + row.imdb + "/", target: "_blank", rel: "noopener", "aria-label": "IMDb: " + title }, brand("imdb"), "IMDb") : null,
        isShow(row) && title ? h("a", { class: "watch-ghost watch-export-btn", href: "https://mydramalist.com/search?q=" + encodeURIComponent(title), target: "_blank", rel: "noopener", "aria-label": "Find " + title + " on MyDramaList" }, brand("mdl"), "MDL") : null,
        inDialog ? copyLink(linkParam(row.id), title) : null));
    return h("article", { class: "watch-card play-card", "data-id": String(row.id) }, h("div", { class: "watch-side" }, h("div", { class: "watch-poster" }, poster)), info);
  }

  function savedOpts(fresh) {
    if (state.opts && !fresh) return state.opts;
    var o = {};
    try { o = JSON.parse(localStorage.getItem("watch-settings") || "{}") || {}; } catch (e) { o = state.opts || {}; }
    if (typeof o !== "object" || Array.isArray(o)) o = {};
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
      localStorage.setItem("watch-settings", JSON.stringify(state.opts));
      if (chan) chan.postMessage("settings");
    } catch (e) { note(state.note = NOTES.settings); }
    applyOpts();
    renderFilters();
    renderList();
  }

  function applyOpts() {
    var root = area.querySelector(".watch.play") || area;
    ["quick", "reason"].forEach(function (k) { root.classList.toggle("play-no-" + k, !opt(k)); });
    root.classList.add("play-no-prices");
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
    var key = state.filters.size + "|" + reasonOf(row) + "|" + (row.wishBy || []).join();
    var hit = tiles.get(row);
    if (hit && hit.key === key) return hit.node;
    var node = makeTile(row);
    tiles.set(row, { key: key, node: node });
    return node;
  }

  function makeTile(row) {
    var title = row.title || "";
    var why = reasonOf(row);
    var label = title + (row.year ? ", " + row.year : "") + (why ? ". " + why : "");
    var tileBtn = h("button", { type: "button", class: "play-tile", "data-id": String(row.id), "aria-label": label, onclick: function () { openDetail(row); } },
      coverImg(row),
      tileName(title),
      why ? h("span", { class: "play-tile-why", "aria-hidden": "true" }, /^like /.test(why) ? h("span", { class: "play-like-mark", text: "\u2248" }) : pic(/wants it$/.test(why) ? "wishlist" : "more-like", ICONS.match), (function () { var sd = (row.fromA || [])[0] || (row.fromB || [])[0]; return sd ? seedArt({ id: sd.dbId }) : null; })(), slideText("play-why-long", why.replace(/^like /, "")), slideText("play-why-short", /wants? it$/.test(why) ? "Watchlist" : why.replace(/^like /, ""))) : null);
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
    var title = row.title || "this " + NOUN;
    var key = String(row.id);
    var back = function () { return el.list.querySelector('.play-tile[data-id="' + CSS.escape(key) + '"]') || (el.top.hidden ? null : el.top.querySelector(".play-top-poster")); };
    var defs = function (cur) {
      var want = cur.status === "wishlist" || cur.status === "backlog";
      return [
        ["played", pic("played", ICONS.check), cur.status === "played", cur.status === "played" ? "Remove from Watched" : "I watched this", { status: cur.status === "played" ? null : "played" }, cur.status === "played" ? title + " is no longer marked watched." : title + " marked watched. It won't be suggested again."],
        isShow(row) ? ["playing", pic("playing", ICONS.check), cur.status === "playing", cur.status === "playing" ? "Stop watching" : "Watching now", { status: cur.status === "playing" ? null : "playing" }, cur.status === "playing" ? title + " is no longer marked watching." : title + " marked watching."] : null,
        ["wishlist", pic("wishlist", ICONS.bookmark), want, want ? "Remove from Watchlist" : "Watchlist", { status: want ? null : "wishlist" }, want ? title + " removed from your watchlist." : title + " added to your watchlist."],
        ["more", pic("more-like", ICONS.match), cur.more, cur.more ? "Stop tuning by this" : "More like this", { more: !cur.more, no: false }, cur.more ? "Stopped tuning by " + title + "." : "Tuning suggestions toward " + NOUNS + " like " + title + "."],
        ["no", pic("not-interested", ICONS.cross), cur.no, cur.no ? "Show again" : "Not interested", { no: !cur.no, more: false }, cur.no ? title + " can show up again." : title + " hidden from suggestions."]
      ].filter(Boolean);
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
    var strip = row.media && window.PlayMedia ? window.PlayMedia.strip(row, h) : null;
    var retryNote = row.detailFailed ? h("p", { class: "watch-meta", role: "status" }, "Couldn't load all the details. ", h("button", { type: "button", class: "watch-more-text", "data-k": "retry-details", onclick: function () {
      row.detailFailed = false;
      refillDetail(row);
      describe(row);
    }, text: "Retry" })) : null;
    detailBox.replaceChildren(detailHead(row), card(row, true), retryNote || "", strip || "");
    if (strip) strip.classList.add("play-media-lead");
  }

  function coverImg(row) {
    if (!row.cover) return art(row, false, "play-tile", "264", "396");
    var px = (SIZES.filter(function (x) { return x[0] === state.filters.size; })[0] || SIZES[1])[2];
    return h("img", { src: sized(row.cover, "w342"), srcset: sized(row.cover, "w154") + " 154w, " + sized(row.cover, "w342") + " 342w, " + sized(row.cover, "w500") + " 500w", sizes: Math.round(px * 1.4) + "px", alt: "", width: "264", height: "396", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.replaceWith(art(Object.assign({}, row, { cover: null }), false, "play-tile", "264", "396")); } });
  }

  function openDetail(row) {
    fillDetail(row);
    detailBox.dataset.id = String(row.id);
    detailBox.dataset.index = String(Math.max(0, Array.prototype.indexOf.call(el.list.querySelectorAll(".play-tile"), el.list.querySelector('.play-tile[data-id="' + row.id + '"]'))));
    showBox(detailBox);
    syncLink();
    var first = detailBox.querySelector('.play-log [aria-pressed="true"]') || detailBox.querySelector(".play-log button");
    if (first) first.focus({ preventScroll: true });
    detailBox.scrollTop = 0;
    if (!row.described) describe(row);
  }

  function describe(row) {
    var here = function () { return detailBox.open && detailBox.dataset.id === String(row.id); };
    db.details(row.id).then(function (g) {
      row.described = true;
      row.detailFailed = false;
      ["description", "collection", "media", "runtime", "seasons", "people", "cast", "keywords", "imdb", "themes", "cover", "rating"].forEach(function (k) { if (g[k] != null && (row[k] == null || (Array.isArray(row[k]) && !row[k].length))) row[k] = g[k]; });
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
    wheelWin: ["chime", /^(chime|fanfare|off)$/], wheelWinVol: [50, [0, 100]], wheelConfetti: [true], wheelPulse: [true], wheelPopup: [true], wheelMsg: ["Watch this one!"], wheelAuto: [false]
  };
  var SPIN_COLORS = ["#4a3d55", "#2f4250", "#4d4232", "#36463a", "#523a40", "#3c3c48"];

  function spinSetting(key, ok, fallback) {
    try {
      var v = localStorage.getItem("watch-spin-" + key);
      return v !== null && ok(v) ? v : fallback;
    } catch (e) { return fallback; }
  }

  function spinSave(key, v) {
    try { localStorage.setItem("watch-spin-" + key, String(v)); } catch (e) {}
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
        return { row: libRow(it), lib: true, why: "on " + who };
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
    try { localStorage.setItem("watch-settings", JSON.stringify(o)); } catch (e) { note(state.note = NOTES.settings); }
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

    var countIn = h("input", { type: "number", min: "4", max: "100", step: "1", inputmode: "numeric", class: "play-spin-count", "aria-label": NOUNS_C + " on the wheel", value: String(pool.length) });
    countIn.addEventListener("change", function () { resize(+countIn.value); });
    var glyph = function (d) {
      var g = svgEl("svg", { viewBox: "0 0 24 24", width: "18", height: "18", "aria-hidden": "true", focusable: "false" });
      g.append(svgEl("path", { d: d, style: "fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round" }));
      return g;
    };
    var less = h("button", { type: "button", class: "watch-ghost play-spin-step", "aria-label": "One " + NOUN + " fewer", title: "One " + NOUN + " fewer", onclick: function () { resize(pool.length - 1); } }, glyph("M5 12h14"));
    var more = h("button", { type: "button", class: "watch-ghost play-spin-step", "aria-label": "One " + NOUN + " more", title: "One " + NOUN + " more", onclick: function () { resize(pool.length + 1); } }, glyph("M12 5v14M5 12h14"));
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
    var addIn = h("input", { type: "search", list: "PlaySpinOpts", class: "watch-genre-search play-spin-add", placeholder: "Add a " + NOUN + " from the results", "aria-label": "Add a " + NOUN + " to the wheel", spellcheck: "false" });
    var named = function (c) { return (c.row.title || "") + (c.row.year ? " (" + c.row.year + ")" : ""); };
    var fillOpts = function () {
      addPick = candidates(true);
      opts.replaceChildren.apply(opts, addPick.slice(0, 400).map(function (c) { return h("option", { value: named(c) }); }));
    };
    var addGo = function (exact) {
      var v = addIn.value.trim().toLowerCase();
      if (!v) return;
      var hit = addPick.filter(function (c) { return named(c).toLowerCase() === v; })[0] || (exact ? null : addPick.filter(function (c) { return named(c).toLowerCase().indexOf(v) >= 0; })[0]);
      if (!hit) { if (!exact) { told.textContent = "No " + NOUN + " by that name in these results."; now.textContent = told.textContent; } return; }
      if (pool.length >= 100) { told.textContent = "The wheel holds 100 " + NOUNS + ". Remove one first."; now.textContent = told.textContent; return; }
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

    var items = h("ul", { class: "play-spin-list", "aria-label": NOUNS_C + " on the wheel" });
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
        told.textContent = on ? name + " added to your watchlist." : name + " removed from your watchlist.";
        return build();
      });
    }, text: "Watchlist" });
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
      field(NOUNS_C, h("div", { class: "play-spin-stepper" }, less, countIn, more)),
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
        var urls = c.row.cover ? [sized(c.row.cover, "w342")] : [];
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
      now.textContent = n ? "" : all ? "The wheel is empty. Add a " + NOUN + " or raise the count." : state.rows.length ? "Nothing fits these filters. Loosen them or pick from another list." : state.failed ? "Couldn't load " + NOUNS + ". Close this and press Try again on the wall." : NOUNS_C + " are still loading. Try again in a moment.";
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
    var films = stores.movie;
    return films.get("mig:old").then(function (done) {
      if (done || !indexedDB.databases) return done ? null : films.set("mig:old", 1);
      return indexedDB.databases().then(function (list) {
        if (!list.some(function (d) { return d.name === "watch"; })) return films.set("mig:old", 1);
        var old = idbStore("watch");
        return old.keys().then(function (keys) {
          var pk = keys.filter(function (k) { return /^p:./.test(String(k)); });
          return Promise.all(pk.concat(["s:", "w:", "h:", "r:"]).map(function (k) { return old.get(k).catch(function () { return null; }); })).then(function (got) {
            var people = got.slice(0, pk.length).filter(function (p) { return p && Array.isArray(p.entries); });
            var lists = got.slice(pk.length);
            var jobs = people.slice(0, 2).map(function (p) {
              var entries = p.entries.filter(function (e) { return e && e.title; }).map(function (e) {
                var x = C.entryOf({ title: e.title, year: e.year, dbId: e.tmdb, rating: e.rating, loved: e.liked, played: e.watched, wishlist: e.watchlist && !e.watched, status: e.watched ? "played" : e.watchlist ? "wishlist" : null });
                if (e.skip && e.tmdb == null) x.skip = true;
                return x;
              });
              var type = p.source === "anilist" ? "anilist" : "letterboxd";
              return films.get("p:" + p.name).then(function (have) {
                if (have) return;
                return films.set("p:" + p.name, { v: 1, name: p.name, source: type, sources: [{ type: type, user: p.name }], entries: entries, added: p.added || Date.now() });
              });
            });
            var marks = {};
            var put = function (list, patch) {
              (Array.isArray(list) ? list : []).forEach(function (m) {
                if (!m || typeof m.id !== "number") return;
                var r = marks[m.id] || { status: null, sub: null, rating: null, liked: false, more: false, no: false, title: m.title || "", year: m.year || null, cover: m.poster || null, at: Date.now() };
                marks[m.id] = Object.assign(r, patch(m));
              });
            };
            put(lists[0], function () { return { status: "played", sub: "played" }; });
            put(lists[1], function () { return { status: "wishlist" }; });
            put(lists[2], function () { return { no: true }; });
            put(lists[3], function (m) { return { status: "played", sub: "played", rating: m.rating >= 0.5 && m.rating <= 5 ? m.rating : null }; });
            if (Object.keys(marks).length) jobs.push(films.update("log:", function (log) { return Object.assign(marks, marksOf(log)); }));
            return Promise.all(jobs).then(function () { return films.set("mig:old", 1); });
          });
        });
      });
    }).catch(function () {});
  }

  db.prune().catch(function () {});
  var fromUrl = location.hash.slice(1).replace(/(^|&)kind=(tv|movie|all)/, "").replace(/^&/, "");
  var startLink = linkOf(location.hash.slice(1));
  return migrateMarks().then(function () {
    return fromUrl ? hashToFilters(fromUrl) : store.get("f:").then(function (s) { return typeof s === "string" ? hashToFilters(s) : s; }, function () { return null; });
  }).then(function (saved) {
    loadFilters(saved);
    saveFilters(false);
    applyOpts();
    openLink(startLink);
    return refresh();
  }).then(function () {
    window.addEventListener("watch-mdl-ready", askMdl);
    askMdl();
  });
}
