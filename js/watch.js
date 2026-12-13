var TMDB_KEY = "c343d70e4d16cdb31b182c881a699e76";
var PAGE = 40;
var STEP = 100;
var LEN_ROUNDS = 8;
var C = window.WatchCore;

function idbStore(dbName) {
  var open = new Promise(function (resolve, reject) {
    var req = indexedDB.open(dbName || "watch", 1);
    req.onupgradeneeded = function () { req.result.createObjectStore("kv"); };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error); };
  });
  function run(mode, work) {
    return open.then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("kv", mode);
        var req = work(tx.objectStore("kv"));
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      });
    });
  }
  return {
    get: function (k) { return run("readonly", function (s) { return s.get(k); }); },
    set: function (k, v) { return run("readwrite", function (s) { s.put(v, k); }); },
    del: function (k) { return run("readwrite", function (s) { s.delete(k); }); },
    keys: function () { return run("readonly", function (s) { return s.getAllKeys(); }); }
  };
}

var SVG = "http://www.w3.org/2000/svg";
var ICONS = {
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20",
  bookmark: "M6.5 3.5h11v17l-5.5-4-5.5 4z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  cross: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  rows: "M4 6h16M4 12h16M4 18h16",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  ban: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
  upload: "M12 15.5V4.5M7.5 9L12 4.5 16.5 9M5 15.5v4h14v-4",
  download: "M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5M5 15.5v4h14v-4",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  calendar: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4",
  az: "M3.5 18l3.5-11 3.5 11M4.8 14h4.4M14 7h6l-6 11h6",
  added: "M12 5v14M5 12h14",
  clock: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5v5l3 2",
  match: "M9 7a5 5 0 1 0 0 10A5 5 0 0 0 9 7zM15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"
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

function wheel() {
  var svg = svgEl("svg", { viewBox: "0 0 40 40", width: "20", height: "20", "aria-hidden": "true", focusable: "false" });
  var g = svgEl("g", { transform: "translate(20 22)" });
  ["M0 0V-15A15 15 0 0 1 13-7.5Z", "M0 0L13-7.5A15 15 0 0 1 13 7.5Z", "M0 0L13 7.5A15 15 0 0 1 0 15Z", "M0 0V15A15 15 0 0 1-13 7.5Z", "M0 0L-13 7.5A15 15 0 0 1-13-7.5Z", "M0 0L-13-7.5A15 15 0 0 1 0-15Z"].forEach(function (d, i) {
    g.append(svgEl("path", { d: d, style: "fill:currentColor;stroke:none;opacity:" + (i % 2 ? "0.45" : "1") }));
  });
  svg.append(g, svgEl("path", { d: "M15 0h10l-5 8z", style: "fill:currentColor;stroke:none" }));
  return svg;
}

function youtube() {
  var svg = svgEl("svg", { viewBox: "0 0 24 24", width: "22", height: "22", "aria-hidden": "true", focusable: "false" });
  svg.append(svgEl("rect", { x: "1.5", y: "5", width: "21", height: "14", rx: "4", style: "fill:#ff0033;stroke:none" }));
  svg.append(svgEl("path", { d: "M10 8.8v6.4l5.4-3.2z", style: "fill:#fff;stroke:none" }));
  return svg;
}

function brand(name) {
  var svg = svgEl("svg", { viewBox: "0 0 48 24", width: "40", height: "20", "aria-hidden": "true", focusable: "false" });
  if (name === "imdb") {
    svg.append(svgEl("rect", { x: "1", y: "2", width: "46", height: "20", rx: "4", fill: "#f5c518" }));
    var text = svgEl("text", { x: "24", y: "17", "text-anchor": "middle", fill: "#000", "font-size": "13", "font-weight": "900", "font-family": "Arial, Helvetica, sans-serif" });
    text.textContent = "IMDb";
    svg.append(text);
  } else if (name === "rt") {
    svg.append(svgEl("circle", { cx: "24", cy: "12.1", r: "9.5", style: "fill:#fa320a;stroke:none" }));
    svg.append(svgEl("path", { d: "M24 6.5c-1.2-2-3.4-2.6-5-2 1.4.5 2.4 1.4 2.9 2.4-1.9-.4-3.7.2-4.6 1.4 1.9-.1 3.6.4 4.7 1.4L24 8.6l2 1.1c1.1-1 2.8-1.5 4.7-1.4-.9-1.2-2.7-1.8-4.6-1.4.5-1 1.5-1.9 2.9-2.4-1.6-.6-3.8 0-5 2z", style: "fill:#00a338;stroke:none", transform: "translate(0 -1.9)" }));
  } else {
    [["11", "#ff8000"], ["24", "#00e054"], ["37", "#40bcf4"]].forEach(function (c) {
      svg.append(svgEl("circle", { cx: c[0], cy: "12", r: "7.5", fill: c[1], "fill-opacity": "0.9" }));
    });
  }
  return svg;
}

function h(tag, attrs) {
  var node = document.createElement(tag);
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

function errorText(error) {
  var kind = error && error.kind;
  if (kind === "key") return "Your TMDB key was refused.";
  if (kind === "offline") return "You're offline. Check your connection.";
  if (kind === "rate") return "TMDB is slowing requests. Try again in a minute.";
  return "Something went wrong talking to TMDB. Try again.";
}

function runtimeText(min) {
  if (!min) return null;
  var hours = Math.floor(min / 60);
  return (hours ? hours + "h " : "") + (min % 60) + "m";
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

export function start(area) {
  var store = idbStore("watch");
  var tmdb = WatchTmdb.create({ key: TMDB_KEY, fetch: function (u) { return fetch(u); }, store: store });
  var el = {
    people: area.querySelector('[data-watch="people"]'),
    status: area.querySelector('[data-watch="status"]'),
    wheel: area.querySelector('[data-watch="wheel"]'),
    filters: area.querySelector('[data-watch="filters"]'),
    list: area.querySelector('[data-watch="list"]')
  };
  var state = {
    profiles: [], a: null, b: null, rows: [], browse: false, shown: PAGE, grown: new Set(), grownRows: [], genreIds: new Map(), disc: null, lenRounds: 0, hidden: new Map(), saved: new Map(), seen: new Map(), rated: new Map(), overlay: {}, dropped: new Set(), matching: new Set(), spinFrom: null, similar: null, extra: new Map(), genres: [], build: 0,
    filters: { genres: new Set(), noGenres: new Set(), yearMin: null, yearMax: null, minRuntime: null, maxRuntime: null, minVote: null, maxVote: null, lang: "", sort: "match", view: "all", layout: "list" }
  };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var fileInput = h("input", { type: "file", accept: ".zip,.json,application/zip,application/x-zip-compressed,application/json", class: "sr-only", tabindex: "-1", "aria-hidden": "true" });
  var trailerBox = h("dialog", { class: "watch-trailer-box", "aria-label": "Trailer" });
  var exportBox = h("dialog", { class: "watch-trailer-box watch-export-box", "aria-labelledby": "WatchExportTitle" });
  var detailBox = h("dialog", { class: "watch-trailer-box watch-detail-box", "aria-label": "Film details" });
  var detailId = null, detailAt = 0;
  area.append(fileInput, trailerBox, exportBox, detailBox);
  exportBox.addEventListener("click", function (e) { if (e.target === exportBox) exportBox.close(); });
  trailerBox.addEventListener("close", function () { trailerBox.replaceChildren(); });
  trailerBox.addEventListener("click", function (e) { if (e.target === trailerBox) trailerBox.close(); });
  detailBox.addEventListener("click", function (e) { if (e.target === detailBox) detailBox.close(); });
  detailBox.addEventListener("close", function () {
    var id = detailId;
    detailId = null;
    detailBox.replaceChildren();
    requestAnimationFrame(function () {
      var back = el.list.querySelector('.watch-tile[data-id="' + id + '"] .watch-tile-open') || el.list.querySelectorAll(".watch-tile-open")[Math.max(0, detailAt)] || el.list.querySelector(".watch-tile-open:last-of-type");
      if (back) back.focus();
    });
  });

  function say(text) { el.status.textContent = text || ""; }

  if (!TMDB_KEY) {
    say("TMDB key missing. Add it to js/watch.js.");
    return Promise.resolve();
  }

  fileInput.addEventListener("change", function () {
    var file = fileInput.files[0];
    fileInput.value = "";
    importZip(file);
  });
  area.addEventListener("dragover", function (e) {
    if (!e.dataTransfer || Array.from(e.dataTransfer.types).indexOf("Files") < 0) return;
    e.preventDefault();
    area.setAttribute("data-over", "");
  });
  area.addEventListener("dragleave", function (e) {
    if (!area.contains(e.relatedTarget)) area.removeAttribute("data-over");
  });
  area.addEventListener("drop", function (e) {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault();
    area.removeAttribute("data-over");
    importZip(e.dataTransfer.files[0]);
  });

  function chooseZip() { fileInput.click(); }

  document.addEventListener("pointerdown", function (e) {
    if (state.closePop && !state.popWrap.contains(e.target)) state.closePop();
  });
  document.addEventListener("focusin", function (e) {
    if (state.closePop && !state.popWrap.contains(e.target)) state.closePop();
  });

  function listProfiles() {
    return store.keys().then(function (keys) {
      var names = keys.filter(function (k) { return String(k).slice(0, 2) === "p:"; });
      return Promise.all(names.map(function (k) { return store.get(k); }));
    }).then(function (list) {
      return list.filter(Boolean).sort(function (x, y) { return (x.added || 0) - (y.added || 0) || x.name.localeCompare(y.name); });
    });
  }

  var removedStamps = new Set();
  function saveProfile(p) { return removedStamps.has(p.stamp) ? Promise.resolve() : store.set("p:" + p.name, p); }

  function profile(name) {
    return state.profiles.filter(function (p) { return p.name === name; })[0] || null;
  }

  function pairKey(prefix) {
    return prefix + ":";
  }

  function migrate() {
    return store.keys().then(function (keys) {
      var groups = {};
      var stale = [];
      keys.map(String).forEach(function (k) {
        var m = /^([hwlsrx]):(.+)$/.exec(k);
        if (m) (groups[m[1]] = groups[m[1]] || []).push(k);
        if (/^[rd]2?:\d+$/.test(k)) stale.push(k);
      });
      var lists = Object.keys(groups).map(function (pre) {
        return Promise.all(groups[pre].concat(pre + ":").map(function (k) { return store.get(k); })).then(function (vals) {
          var base = vals.pop();
          var old = groups[pre].filter(function (k, i) { return Array.isArray(vals[i]); });
          if (!old.length) return;
          var seen = new Set(), out = [];
          [Array.isArray(base) ? base : []].concat(vals.filter(Array.isArray)).forEach(function (list) {
            list.forEach(function (x) {
              var id = typeof x === "object" && x ? (x.id != null ? x.id : x.tmdb) : x;
              if (!seen.has(id)) { seen.add(id); out.push(x); }
            });
          });
          return store.set(pre + ":", out).then(function () { return Promise.all(old.map(function (k) { return store.del(k); })); });
        });
      });
      return Promise.all(lists.concat(stale.map(function (k) {
        return store.get(k).then(function (v) { if (!Array.isArray(v)) return store.del(k); });
      })));
    }).then(function () {
      return Promise.all(["mig:", "r:", "l:", "s:", "h:", "w:"].map(function (k) { return store.get(k); })).then(function (v) {
        if (v[0]) return;
        var list = function (x) { return Array.isArray(x) ? x : []; };
        var taken = new Set(list(v[4]).concat(list(v[5])).map(function (x) { return x.id; }));
        var seen = list(v[3]).filter(function (x) { return !taken.has(x.id); });
        var ids = new Set(seen.map(function (x) { return x.id; }));
        list(v[1]).concat(list(v[2]).map(function (x) { return { id: x.tmdb, title: x.title, year: x.year }; })).forEach(function (x) {
          if (x && x.id != null && !ids.has(x.id) && !taken.has(x.id)) { ids.add(x.id); seen.push({ id: x.id, title: x.title, year: x.year }); }
        });
        return Promise.all([store.set("s:", seen), store.del("l:"), store.set("mig:", 1)]);
      });
    }).catch(function () {});
  }

  function refresh() {
    return listProfiles().then(function (list) {
      state.profiles = list.slice(0, 2);
      state.a = list[0] ? list[0].name : null;
      state.b = list[1] ? list[1].name : null;
      return build().then(function () {
        state.profiles.forEach(function (p) { if (!state.matching.has(p.name)) matchRest(p); });
      });
    });
  }

  function renderPeople() {
    el.people.replaceChildren();
    state.profiles.forEach(function (p, i) {
      if (i) el.people.append(h("span", { class: "watch-and", text: "and" }));
      el.people.append(h("span", { class: "watch-person" },
        h("span", { class: "watch-name", text: p.name }),
        h("button", { type: "button", class: "watch-x", "aria-label": "Remove " + p.name, title: "Remove " + p.name, onclick: function () { removeProfile(p); }, text: "×" })));
    });
    if (state.profiles.length < 2) {
      var tip = (state.profiles.length ? "Add a friend's Letterboxd zip" : "Add your Letterboxd zip") + ". On Letterboxd: Settings, Import & Export, Export your data. You can also drop the zip anywhere on this page.";
      el.people.append(h("button", { type: "button", class: "watch-icon watch-zip", onclick: chooseZip, "aria-label": tip, "data-tip": tip }, brand("letterboxd"), icon(ICONS.upload)), aniListPicker());
    }
    el.people.append(h("button", { type: "button", class: "watch-ghost watch-export-btn", onclick: openExport }, icon(ICONS.download), "Export"));
    el.people.append(h("button", { type: "button", class: "mtg-go watch-pick", onclick: openWheel }, wheel(), state.b ? "Pick for us" : "Pick for me"));
  }

  function removeProfile(p) {
    if (p.stamp) removedStamps.add(p.stamp);
    store.del("p:" + p.name).then(refresh);
  }

  function importZip(file) {
    if (!file) return;
    if (/\.json$/i.test(file.name)) { importLists(file); return; }
    if (!/\.zip$/i.test(file.name)) { say("That isn't a zip. Drop the Letterboxd export zip as it is."); return; }
    say("Reading " + file.name + "…");
    file.arrayBuffer().then(function (buf) {
      return C.readZip(new Uint8Array(buf));
    }).then(function (files) {
      var name = C.nameFromFile(file.name) || (profile("You") ? "Friend" : "You");
      return addProfile(C.profileFromExport(files, name));
    }).catch(function (error) {
      var m = error && error.message;
      if (m === "not-zip") say("That file isn't a zip.");
      else if (m === "not-letterboxd") say("That zip doesn't look like a Letterboxd export. Use Settings, Import & Export, Export your data.");
      else say("Couldn't read that file.");
    });
  }

  function addProfile(p) {
    var existing = profile(p.name);
    if (!existing && state.profiles.length >= 2) { say("Two people at most. Remove one first."); return; }
    p.added = existing ? existing.added : Date.now();
    p.stamp = Date.now();
    if (existing) {
      var old = new Map(existing.entries.map(function (e) { return [C.filmKey(e.title, e.year), e]; }));
      p.entries.forEach(function (e) {
        var was = old.get(C.filmKey(e.title, e.year));
        if (was) { e.tmdb = was.tmdb; e.skip = was.skip; }
      });
    }
    return matchSeeds(p, 0);
  }

  function aniListPicker() {
    var trigger = h("button", { type: "button", class: "watch-ghost watch-anilist-btn", "aria-expanded": "false", "aria-controls": "WatchAniList" }, "AniList");
    var input = h("input", { type: "text", class: "watch-genre-search", placeholder: "AniList username", "aria-label": "AniList username", autocomplete: "off", spellcheck: "false", enterkeyhint: "go", maxlength: "40" });
    var form = h("form", { class: "watch-anilist-form", onsubmit: function (e) {
      e.preventDefault();
      var name = input.value.trim();
      if (!/^[A-Za-z0-9_]{2,40}$/.test(name)) { say("AniList usernames are letters, numbers and underscores."); input.focus(); return; }
      setOpen(false);
      importAniList(name);
    } }, input, h("button", { type: "submit", class: "mtg-go", text: "Add" }));
    var panel = h("div", { class: "watch-pop watch-anilist-pop", id: "WatchAniList", hidden: true }, h("p", { class: "watch-meta", text: "Adds the anime films on a public AniList profile." }), form);
    var anchor = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    var setOpen = popover(trigger, panel, anchor, function () { input.focus(); });
    return anchor;
  }

  function importAniList(name) {
    say("Reading " + name + "'s AniList…");
    var query = "query ($name: String) { MediaListCollection(userName: $name, type: ANIME) { lists { entries { status score(format: POINT_10_DECIMAL) media { format title { romaji english } startDate { year } } } } } }";
    return fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: query, variables: { name: name } }) }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (res.status === 404) throw new Error("no-user");
        if (res.status === 429) throw new Error("busy");
        if (!res.ok) throw new Error("anilist-down");
        return body;
      });
    }, function () { throw new Error("offline"); }).then(function (body) {
      var p = C.profileFromAniList(body, name);
      if (!p.entries.length) { say(name + " has no anime films on AniList."); return; }
      return addProfile(p);
    }).catch(function (error) {
      var m = error && error.message;
      say(m === "no-user" ? "No public AniList profile called " + name + "." : m === "busy" ? "AniList is busy. Try again in a minute." : m === "offline" ? "Couldn't reach AniList. Check your connection." : "AniList didn't answer properly. Try again later.");
    });
  }

  function matchSeeds(p, round) {
    var todo = C.seedsFor(p.entries.filter(function (e) { return !e.skip; })).filter(function (s) { return s.tmdb == null; });
    var byKey = new Map(p.entries.map(function (e) { return [C.filmKey(e.title, e.year), e]; }));
    var missed = 0;
    return eachLimited(todo, 4, function (s) {
      return tmdb.match(s.title, s.year).then(function (id) {
        var entry = byKey.get(C.filmKey(s.title, s.year));
        entry.tmdb = id;
        if (id == null) { entry.skip = true; missed++; }
      });
    }, function (done, total) {
      say("Matching " + p.name + "'s favourites " + done + "/" + total);
    }).then(function () {
      if (missed && round < 3) return matchSeeds(p, round + 1);
      return saveProfile(p).then(refresh).then(function () { return matchRest(p); });
    }, function (error) {
      return saveProfile(p).then(refresh).then(function () {
        say(error.kind === "offline" ? "You're offline. Saved what was matched; drop the zip again later." : errorText(error));
      });
    });
  }

  function build() {
    var token = ++state.build;
    if (!state.quiet) { state.pin = null; state.disc = null; state.grown = new Set(); state.grownRows = []; }
    state.shown = PAGE;
    el.wheel.hidden = true;
    var a = profile(state.a), b = profile(state.b);
    var genresReady = state.genres.length ? Promise.resolve() : tmdb.genreList().then(function (list) { state.genres = list.map(function (g) { return g[1]; }); state.genreIds = new Map(list.map(function (g) { return [g[1], g[0]]; })); }, function () {});
    return Promise.all([genresReady, store.get(pairKey("h")), store.get(pairKey("w")), store.get(pairKey("s")), store.get(pairKey("r")), store.get(pairKey("x")), store.get("c:")]).then(function (got) {
      if (token !== state.build) return;
      state.hidden = marks(got[1]);
      state.saved = marks(got[2]);
      state.seen = marks(got[3]);
      state.rated = marks(got[4]);
      state.dropped = new Set(got[5] || []);
      overlayImports([a, b]);
      state.browse = !a && !state.seen.size && !Array.from(state.rated.values()).some(function (r) { return r.rating >= 3.5; });
      if (state.similar) state.browse = false;
      renderPeople();
      if (state.similar) return similarPool(token, a, b);
      var cached = !state.rows.length && Array.isArray(got[6]) && got[6].length ? got[6] : null;
      if (cached) {
        cached.forEach(function (r) { r.stale = true; });
        state.rows = cached;
        if (!state.quiet) say("");
        renderFilters();
        renderList();
      }
      if (state.browse) {
        say("");
        return browse(token);
      }
      return pool(token, a || { name: "you", entries: [] }, b, !!cached);
    });
  }

  function similarPool(token, a, b) {
    var seed = { tmdb: state.similar.id, title: state.similar.title, rating: 5 };
    return tmdb.related(seed.tmdb).then(function (list) {
      if (token !== state.build) return;
      var exclude = C.excludeKeys((a ? a.entries : []).concat(b ? b.entries : []));
      state.rows = carryFilms(C.score([seed], [], new Map([[seed.tmdb, list]]), exclude));
      el.list.setAttribute("aria-label", state.rows.length + " films like " + seed.title);
      say("");
    }, function (error) {
      if (token !== state.build) return;
      state.rows = [];
      say(errorText(error));
    }).then(function () {
      if (token !== state.build) return;
      renderFilters();
      renderList();
    });
  }

  function moreLike(row) {
    state.similar = { id: row.id, title: row.title || (row.film && row.film.title) || "", poster: (row.film && row.film.poster) || row.poster || null };
    state.filters.view = "all";
    if (detailBox.open) detailBox.close();
    el.filters.scrollIntoView({ block: "start", behavior: reduce.matches ? "auto" : "smooth" });
    build();
  }

  function topPages(pages, have) {
    var rows = [];
    var ids = new Set(have.map(function (r) { return r.id; }));
    return eachLimited(pages, 3, function (page) {
      return tmdb.topRated(page).then(function (list) {
        list.forEach(function (r) {
          if (ids.has(r.id)) return;
          ids.add(r.id);
          rows.push({ id: r.id, title: r.title, year: r.year, lang: r.lang, genres: r.genres, poster: r.poster, vote: r.vote, a: 0, b: 0, total: 0, both: false, fromA: [], fromB: [] });
        });
      });
    }).catch(function (error) { say(errorText(error)); }).then(function () { return rows; });
  }

  function discoverParams() {
    return C.discoverParams(state.filters, state.genreIds);
  }

  function moreLeft() {
    var d = state.disc;
    return !(d && d.key === JSON.stringify(discoverParams()) && d.loose && d.page >= d.pages);
  }

  function findMore(button) {
    var token = state.build;
    var before = visibleRows();
    var target = before.length + STEP;
    var have = new Set(state.rows.map(function (r) { return r.id; }));
    var a = profile(state.a), b = profile(state.b);
    var exclude = a ? C.excludeFor(a.entries, b ? b.entries : null) : new Set();
    var short = function () { return token === state.build && visibleRows().length < target; };
    var add = function (list, total, from) {
      var added = [];
      list.forEach(function (r) {
        if (have.has(r.id) || exclude.has("id:" + r.id) || exclude.has(C.filmKey(r.title, r.year))) return;
        have.add(r.id);
        added.push({ id: r.id, title: r.title, year: r.year, lang: r.lang || null, genres: r.genres, poster: r.poster, vote: r.vote, a: 0, b: 0, total: total(r), both: false, fromA: from ? from.fromA : [], fromB: from ? from.fromB : [] });
      });
      state.grownRows = state.grownRows.concat(added);
      state.rows = state.rows.concat(added);
    };
    state.finding = true;
    button.disabled = true;
    button.textContent = "Finding more films…";
    function grow(round) {
      var parents = state.browse ? [] : state.rows.filter(function (r) { return r.total > 0 && !state.grown.has(r.id); }).slice(0, 8);
      if (!parents.length || round >= 2 || !short()) return Promise.resolve();
      parents.forEach(function (p) { state.grown.add(p.id); });
      return Promise.all(parents.map(function (p) { return tmdb.related(p.id).then(function (list) { return [p, list]; }, function () { return [p, []]; }); })).then(function (got) {
        if (token !== state.build) return;
        got.forEach(function (g) { add(g[1], function (r) { return Math.round(g[0].total * (r.rec ? 0.3 : 0.15) * 100) / 100; }, g[0]); });
        return grow(round + 1);
      });
    }
    function dig(n) {
      var params = discoverParams();
      var key = JSON.stringify(params);
      if (!state.disc || state.disc.key !== key) state.disc = { key: key, page: 0, pages: 1, loose: false };
      var d = state.disc;
      if (d.page >= d.pages && !d.loose) { d.loose = true; d.page = Math.max(0, d.pages - 1); d.pages = d.page + 1; }
      if (d.loose) params = Object.assign({}, params, { "vote_count.gte": "5" });
      if (!short() || n >= 25 || d.page >= d.pages) return Promise.resolve();
      d.page++;
      return tmdb.discover(params, d.page).then(function (res) {
        if (token !== state.build) return;
        d.pages = res.pages;
        add(res.rows, function () { return 0; });
        button.textContent = "Finding more films… " + visibleRows().length;
        return dig(n + 1);
      }, function (error) { say(errorText(error)); });
    }
    var ready = state.genreIds.size ? Promise.resolve() : tmdb.genreList().then(function (list) { state.genreIds = new Map(list.map(function (g) { return [g[1], g[0]]; })); }, function () {});
    ready.then(function () { return grow(0); }).then(function () { return dig(0); }).then(function () {
      state.finding = false;
      if (token !== state.build) return;
      state.rows = C.rankByTaste(state.rows);
      state.pin = { view: state.filters.view, ids: before.map(function (r) { return r.id; }) };
      remember(state.rows);
      renderList();
    });
  }

  function browse(token) {
    return topPages([1, 2, 3], []).then(function (rows) {
      if (token !== state.build) return;
      state.rows = carryFilms(rows);
      remember(rows);
      renderFilters();
      renderList();
    });
  }

  function overlayImports(people) {
    state.overlay = { w: new Set(), s: new Set(), r: new Set() };
    var put = function (k, id, value) {
      var map = state[KEY_MAP[k]];
      if (map.has(id) || state.dropped.has(k + ":" + id)) return;
      map.set(id, value);
      state.overlay[k].add(id);
    };
    people.forEach(function (p) {
      (p ? p.entries : []).forEach(function (e) {
        if (e.tmdb == null) return;
        var at = e.date ? Date.parse(e.date) || 0 : 0;
        var m = { id: e.tmdb, title: e.title, year: e.year, from: 1, at: at };
        if (e.watchlist && !e.watched) put("w", e.tmdb, m);
        if (e.watched) put("s", e.tmdb, m);
        if (e.rating != null) put("r", e.tmdb, Object.assign({ rating: e.rating }, m));
      });
    });
  }

  function saveList(k) {
    var map = state[KEY_MAP[k]];
    var gone = state.overlay[k] || new Set();
    gone.forEach(function (id) { if (!map.has(id)) { state.dropped.add(k + ":" + id); gone.delete(id); } });
    return Promise.all([
      store.set(pairKey(k), Array.from(map.values()).filter(function (x) { return !x.from; })),
      store.set(pairKey("x"), Array.from(state.dropped))
    ]);
  }

  function matchRest(p) {
    if (state.matching.has(p.name) || removedStamps.has(p.stamp)) return Promise.resolve();
    var todo = p.entries.filter(function (e) { return e.tmdb == null && !e.skip && (e.watchlist || e.watched || e.liked || e.rating != null); });
    if (!todo.length) return Promise.resolve();
    state.matching.add(p.name);
    var count = 0;
    var keep = function () {
      return store.get("p:" + p.name).then(function (now) {
        if (!now || now.stamp !== p.stamp) throw { kind: "stale" };
        return saveProfile(p);
      });
    };
    return eachLimited(todo, 4, function (e) {
      return tmdb.match(e.title, e.year).then(function (id) {
        e.tmdb = id;
        if (id == null) e.skip = true;
        if (++count % 40 === 0) return keep();
      });
    }, function (done, total) {
      say("Matching " + p.name + "'s " + (p.source === "anilist" ? "AniList" : "Letterboxd") + " lists " + done + "/" + total);
    }).then(function () {
      state.matching.delete(p.name);
      return keep().then(function () { say(""); return refresh(); });
    }).catch(function (error) {
      state.matching.delete(p.name);
      if (error.kind === "stale") { say(""); return; }
      state.matching.add(p.name);
      return keep().then(function () { say(errorText(error)); }, function () {});
    });
  }

  function pool(token, a, b, silent) {
    var seedsA = C.seedsFor(a.entries.filter(function (e) { return !e.skip; })).filter(function (s) { return s.tmdb != null; });
    var seedsB = b ? C.seedsFor(b.entries.filter(function (e) { return !e.skip; })).filter(function (s) { return s.tmdb != null; }) : [];
    var picks = [];
    var picked = new Set();
    var addPick = function (id, title, year, seen) {
      var r = state.rated.get(id);
      if (picked.has(id) || (r && r.rating < 3.5)) return;
      picked.add(id);
      picks.push({ tmdb: id, title: title, year: year, rating: r ? r.rating : 4.5, pick: true, rated: !!r, seen: seen });
    };
    state.seen.forEach(function (x) { if (!x.from) addPick(x.id, x.title, x.year, true); });
    state.rated.forEach(function (r) { if (!r.from) addPick(r.id, r.title, r.year, true); });
    if ((!seedsA.length && !picks.length) || (b && !seedsB.length)) {
      var who = !seedsA.length ? a.name : b.name;
      say(who + "'s export has no rated or liked films to go on.");
      state.rows = [];
      renderFilters();
      renderList();
      return Promise.resolve();
    }
    var loved = seedsA.length + (b ? " + " + seedsB.length : "");
    seedsA = seedsA.concat(picks);
    if (b) seedsB = seedsB.concat(picks);
    var dislikes = Array.from(state.hidden.values()).map(function (x) { return { id: x.id, title: x.title }; });
    var ids = Array.from(new Set(seedsA.concat(seedsB).map(function (s) { return s.tmdb; }).concat(dislikes.map(function (d) { return d.id; }))));
    var related = new Map();
    var problem = null;
    return eachLimited(ids, 4, function (id) {
      return tmdb.related(id).then(function (list) { related.set(id, list); }, function (error) {
        if (error.kind !== "http") throw error;
        related.set(id, []);
      });
    }, function (done, total) {
      if (token === state.build && !state.quiet && !silent) say("Finding films " + done + "/" + total);
    }).catch(function (error) { problem = error; }).then(function () {
      if (token !== state.build) return;
      var exclude = C.excludeFor(a.entries, b ? b.entries : null);
      state.rows = carryFilms(C.score(seedsA, seedsB, related, exclude, dislikes));
      var scored = new Set(state.rows.map(function (r) { return r.id; }));
      state.rows = C.rankByTaste(state.rows.concat(state.grownRows.filter(function (r) { return !scored.has(r.id); })));
      if (b) {
        var seenA = C.watchedKeys(a.entries), seenB = C.watchedKeys(b.entries);
        state.rows.forEach(function (r) {
          var keys = ["id:" + r.id, C.filmKey(r.title, r.year)];
          var has = function (set) { return keys.some(function (k) { return set.has(k); }); };
          r.seenBy = has(seenA) ? a.name : has(seenB) ? b.name : null;
        });
      }
      remember(state.rows);
      el.list.setAttribute("aria-label", state.rows.length + (b ? " picks for both of you" : " new to you") + (a.entries.length ? " · from " + loved + " loved films" + (picks.length ? " and " + picks.length + " rated here" : "") : " · from " + picks.length + " rated here"));
      if (problem || !state.quiet) say(problem ? errorText(problem) : "");
      renderFilters();
      renderList();
    });
  }

  function renderFilters() {
    var f = state.filters;
    if (state.closePop) state.closePop();
    el.filters.hidden = false;
    el.filters.replaceChildren();
    var changed = function () { state.pin = null; state.shown = PAGE; state.lenRounds = 0; saveFilters(); renderList(); };
    if (state.similar) {
      var banner = h("div", { class: "watch-similar", role: "status" },
        state.similar.poster ? h("img", { class: "watch-similar-poster", src: state.similar.poster, alt: "", width: "40", height: "60" }) : null,
        h("span", { class: "watch-similar-text" }, "Films like ", h("strong", { text: state.similar.title })),
        h("button", { type: "button", class: "watch-ghost", onclick: function () { state.similar = null; build(); }, text: "Back to picks" }));
      el.filters.append(banner);
      if (state.glowed !== state.similar.id) {
        state.glowed = state.similar.id;
        var glow = [{ boxShadow: "0 0 0 1px rgba(187, 107, 217, 0.9), 0 0 24px rgba(187, 107, 217, 0.55)" }, { boxShadow: "0 0 0 1px rgba(187, 107, 217, 0), 0 0 24px rgba(187, 107, 217, 0)" }];
        if (!reduce.matches) banner.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        banner.animate(glow, { duration: reduce.matches ? 600 : 1100, delay: reduce.matches ? 0 : 120, easing: "ease-out" });
      }
    } else state.glowed = null;
    var tabs = h("div", { class: "mtg-chips watch-tabs", role: "group", "aria-label": "Show" });
    [["all", "All"], ["watchlist", "Watchlist", state.saved.size, ICONS.bookmark], ["seen", "Seen", state.seen.size, ICONS.eye], ["hidden", "Hidden", state.hidden.size, ICONS.cross]].forEach(function (v, i) {
      tabs.append(h("button", { type: "button", class: v[3] ? "watch-tab-icon" : null, "aria-pressed": String(f.view === v[0]), onclick: function () {
        f.view = f.view === v[0] ? "all" : v[0];
        state.search = null;
        renderFilters();
        changed();
        el.filters.querySelectorAll(".watch-tabs button")[i].focus();
      } }, v[3] ? icon(v[3]) : null, v[3] ? h("span", { class: "watch-tab-label", text: v[1] }) : v[1], v[2] ? h("span", { class: "watch-tab-n", text: String(v[2]) }) : null));
    });
    var layout = h("div", { class: "watch-layout", role: "group", "aria-label": "Layout" });
    [["list", "List", ICONS.rows], ["grid", "Posters", ICONS.grid]].forEach(function (v) {
      layout.append(h("button", { type: "button", class: "watch-icon", "aria-pressed": String(f.layout === v[0]), "aria-label": v[1], title: v[1], onclick: function () {
        if (f.layout === v[0]) return;
        f.layout = v[0];
        renderFilters();
        changed();
        el.filters.querySelector('.watch-layout [aria-pressed="true"]').focus();
      } }, icon(v[2])));
    });
    var bar = h("div", { class: "watch-bar" }, tabs, layout);
    bar.append(findPicker());
    var genre = state.genres.length ? genrePicker(changed) : null;
    if (genre) bar.append(genre.anchor);
    el.filters.append(bar);
    if (genre) el.filters.append(genre.picked);
    var range = function (label, lo, hi, step, keys, fmt) {
      var x0 = f[keys[0]] == null ? lo : f[keys[0]];
      var y0 = f[keys[1]] == null ? hi : f[keys[1]];
      var box = function (end) { return h("input", { type: "text", class: "watch-range-num", "aria-label": label + " " + end + ", type a value", autocomplete: "off", spellcheck: "false", enterkeyhint: "done", style: "width:" + (fmt(hi, false, true).length + 1) + "ch" }); };
      var loBox = box("from"), hiBox = box("to");
      var out = h("span", { class: "watch-range-val" }, loBox, " – ", hiBox);
      var minIn = h("input", { type: "range", min: String(lo), max: String(hi), step: String(step), value: String(x0), "aria-label": label + " from" });
      var maxIn = h("input", { type: "range", min: String(lo), max: String(hi), step: String(step), value: String(y0), "aria-label": label + " to" });
      var track = h("div", { class: "watch-track" }, minIn, maxIn);
      var paint = function () {
        var x = +minIn.value, y = +maxIn.value;
        loBox.value = fmt(x, x <= lo, x >= hi);
        hiBox.value = fmt(y, y <= lo, y >= hi);
        minIn.setAttribute("aria-valuetext", fmt(x, x <= lo, x >= hi));
        maxIn.setAttribute("aria-valuetext", fmt(y, y <= lo, y >= hi));
        track.style.setProperty("--lo", (x - lo) / (hi - lo) * 100 + "%");
        track.style.setProperty("--hi", (y - lo) / (hi - lo) * 100 + "%");
        minIn.style.zIndex = x >= hi - step ? "2" : "";
      };
      var move = function (e) {
        var x = +minIn.value, y = +maxIn.value;
        if (x > y) {
          if (e.target === minIn) minIn.value = x = y;
          else maxIn.value = y = x;
        }
        f[keys[0]] = x <= lo ? null : x;
        f[keys[1]] = y >= hi ? null : y;
        paint();
        changed();
      };
      var typed = function (textBox, slider, edge) {
        var t = textBox.value.trim().toLowerCase();
        var m = /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m?)?$/.exec(t);
        var v = !t || t === "any" || /\+$/.test(t) || !m ? edge : m[1] != null ? +m[1] * 60 + (+m[2] || 0) : +m[2];
        if (isNaN(v)) v = edge;
        slider.value = Math.min(hi, Math.max(lo, lo + Math.round((v - lo) / step) * step));
        move({ target: slider });
      };
      [[loBox, minIn, lo], [hiBox, maxIn, hi]].forEach(function (b) {
        b[0].addEventListener("change", function () { typed(b[0], b[1], b[2]); });
        b[0].addEventListener("focus", function () { b[0].select(); });
        b[0].addEventListener("keydown", function (e) { if (e.key === "Escape") { paint(); b[0].blur(); } });
      });
      minIn.addEventListener("input", move);
      maxIn.addEventListener("input", move);
      paint();
      return h("div", { class: "watch-range" }, h("div", { class: "watch-range-head" }, h("span", { class: "watch-label", text: label }), out), track);
    };
    var thisYear = new Date().getFullYear();
    el.filters.append(h("div", { class: "watch-ranges" },
      range("Year", 1920, thisYear, 1, ["yearMin", "yearMax"], function (v, atLo) { return atLo ? "Any" : String(v); }),
      range("Length", 60, 600, 10, ["minRuntime", "maxRuntime"], function (v, atLo, atHi) { return atLo ? "Any" : atHi ? "10h+" : runtimeText(v); }),
      range("Rating", 0, 10, 0.5, ["minVote", "maxVote"], function (v) { return v.toFixed(1); }),
      h("div", { class: "watch-range" }, h("div", { class: "watch-range-head" }, h("span", { class: "watch-label", text: "Language" })), langPicker(changed)),
      h("div", { class: "watch-range" }, h("div", { class: "watch-range-head" }, h("span", { class: "watch-label", text: "Sort" })), sortPicker(changed))));
  }

  var KEEP = ["yearMin", "yearMax", "minRuntime", "maxRuntime", "minVote", "maxVote"];

  function saveFilters() {
    var f = state.filters;
    var out = { genres: Array.from(f.genres), noGenres: Array.from(f.noGenres), lang: f.lang, sort: f.sort, view: f.view, layout: f.layout };
    KEEP.forEach(function (k) { out[k] = f[k]; });
    store.set("f:", out);
  }

  function loadFilters(saved) {
    if (!saved) return;
    var f = state.filters;
    var names = function (list) { return new Set((Array.isArray(list) ? list : []).filter(function (n) { return typeof n === "string"; })); };
    f.genres = names(saved.genres);
    f.noGenres = names(saved.noGenres);
    if (saved.noAnime === true) f.noGenres.add("Anime");
    if (["match", "vote", "year", "title", "runtime", "added"].indexOf(saved.sort) >= 0) f.sort = saved.sort;
    if (["all", "watchlist", "seen", "hidden"].indexOf(saved.view) >= 0) f.view = saved.view;
    if (saved.layout === "grid") f.layout = "grid";
    if (typeof saved.lang === "string" && /^!?[a-z]{2,3}$/.test(saved.lang)) f.lang = saved.lang;
    KEEP.forEach(function (k) { if (typeof saved[k] === "number" && isFinite(saved[k])) f[k] = saved[k]; });
  }

  function popover(trigger, panel, wrap, onOpen) {
    function setOpen(open) {
      if (open && state.closePop) state.closePop();
      panel.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
      state.closePop = open ? function () { setOpen(false); } : null;
      state.popWrap = open ? wrap : null;
      if (open) onOpen();
    }
    trigger.addEventListener("click", function () { setOpen(panel.hidden); });
    panel.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); setOpen(false); trigger.focus(); return; }
      if (["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].indexOf(e.key) < 0) return;
      var list = Array.from(panel.querySelectorAll(".watch-opt"));
      var i = list.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      var step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      var search = panel.querySelector("input");
      if (i + step < 0 && search) search.focus();
      else if (list[i + step]) list[i + step].focus();
    });
    return setOpen;
  }

  function sortPicker(changed) {
    var f = state.filters;
    var options = (state.browse ? [] : [["match", "Best match", ICONS.match]]).concat([["vote", "Rating", ICONS.star], ["year", "Newest", ICONS.calendar], ["title", "A to Z", ICONS.az], ["runtime", "Length", ICONS.clock]], f.view === "all" ? [] : [["added", "Recently added", ICONS.added]]);
    var current = function () { var v = state.browse && f.sort === "match" ? "vote" : f.sort; return options.filter(function (o) { return o[0] === v; })[0] || options[0]; };
    var label = h("span", { class: "watch-sort-label" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn watch-sort-btn", "aria-expanded": "false", "aria-controls": "WatchSort", "aria-label": "Sort" }, label, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var opts = h("div", { class: "watch-sort-opts", role: "group", "aria-label": "Sort by" });
    var panel = h("div", { class: "watch-pop watch-pop-right", id: "WatchSort", hidden: true }, opts);
    var wrap = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    var setOpen;
    function draw() {
      var cur = current();
      label.replaceChildren(icon(cur[2]), cur[1]);
      trigger.setAttribute("aria-label", "Sort: " + cur[1]);
      opts.replaceChildren();
      options.forEach(function (o) {
        opts.append(h("button", { type: "button", class: "watch-opt watch-sort-opt", "aria-pressed": String(o[0] === cur[0]), onclick: function () {
          f.sort = o[0];
          changed();
          draw();
          setOpen(false);
          trigger.focus();
        } }, icon(o[2]), o[1]));
      });
    }
    setOpen = popover(trigger, panel, wrap, function () {
      var on = opts.querySelector('[aria-pressed="true"]') || opts.querySelector("button");
      if (on) on.focus();
    });
    draw();
    return wrap;
  }

  var LANG_NAMES = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "language" }) : null;
  var LANG_FLAGS = { en: "us", ja: "jp", fr: "fr", de: "de", es: "es", it: "it", zh: "cn", cn: "hk", sv: "se", tr: "tr", ar: "eg", bs: "ba", hr: "hr", cs: "cz", da: "dk", nl: "nl", tl: "ph", fi: "fi", ka: "ge", el: "gr", hi: "in", hu: "hu", is: "is", id: "id", ga: "ie", ko: "kr", lv: "lv", lt: "lt", ms: "my", ml: "in", ta: "in", te: "in", kn: "in", mr: "in", pa: "in", gu: "in", bn: "bd", no: "no", nb: "no", fa: "ir", pl: "pl", pt: "br", ro: "ro", ru: "ru", sr: "rs", sk: "sk", sl: "si", th: "th", uk: "ua", ur: "pk", vi: "vn", he: "il", et: "ee", bg: "bg", mk: "mk", sq: "al", hy: "am", az: "az", kk: "kz", mn: "mn", ne: "np", si: "lk", km: "kh", lo: "la", my: "mm", sw: "ke", af: "za", yo: "ng", wo: "sn", gv: "im" };

  function langName(code) {
    try { return ({ cn: "Cantonese", xx: "No language", gv: "Manx" })[code] || (LANG_NAMES && LANG_NAMES.of(code)) || code; } catch (e) { return code; }
  }

  function flag(code) {
    var c = LANG_FLAGS[code];
    return c ? h("img", { class: "watch-flag", src: "https://flagcdn.com/" + c + ".svg", alt: "", width: "18", height: "13", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } }) : null;
  }

  function langPicker(changed) {
    var f = state.filters;
    var name = langName;
    var label = h("span", { class: "watch-sort-label" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn watch-sort-btn", "aria-expanded": "false", "aria-controls": "WatchLang", "aria-label": "Language" }, label, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var opts = h("div", { class: "watch-sort-opts watch-lang-opts", role: "group", "aria-label": "Original language" });
    var search = h("input", { type: "search", class: "watch-genre-search", placeholder: "Filter languages", "aria-label": "Filter languages", autocomplete: "off", spellcheck: "false" });
    var panel = h("div", { class: "watch-pop watch-pop-right watch-lang-pop", id: "WatchLang", hidden: true }, search, opts);
    var wrap = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    var setOpen;
    function options() {
      var count = new Map();
      state.rows.forEach(function (r) { var l = r.lang || (r.film && r.film.lang); if (l && l !== "en") count.set(l, (count.get(l) || 0) + 1); });
      var all = Array.from(count.keys()).sort(function (x, y) { return count.get(y) - count.get(x) || x.localeCompare(y); });
      if (f.lang && f.lang !== "en" && f.lang.charAt(0) !== "!" && all.indexOf(f.lang) < 0) all.push(f.lang);
      var rest = all.slice(8).map(function (c) { return [c, name(c)]; }).sort(function (x, y) { return x[1].localeCompare(y[1]); });
      return [["", "Any"], ["en", "English"], ["!en", "Not English"]].concat(all.slice(0, 8).map(function (c) { return [c, name(c)]; }), rest);
    }
    function draw() {
      var list = options();
      var cur = list.filter(function (o) { return o[0] === f.lang; })[0] || list[0];
      label.replaceChildren(flag(cur[0]) || "", cur[1]);
      trigger.setAttribute("aria-label", "Language: " + cur[1]);
      var q = search.value.trim().toLowerCase();
      opts.replaceChildren();
      list.filter(function (o) { return !q || o[1].toLowerCase().indexOf(q) >= 0; }).forEach(function (o) {
        opts.append(h("button", { type: "button", class: "watch-opt watch-sort-opt", "aria-pressed": String(o[0] === cur[0]), onclick: function () {
          f.lang = o[0];
          changed();
          draw();
          setOpen(false);
          trigger.focus();
        } }, flag(o[0]), o[1]));
      });
      if (!opts.children.length) opts.append(h("p", { class: "watch-meta", text: "No language matches “" + search.value.trim() + "”." }));
    }
    search.addEventListener("input", draw);
    setOpen = popover(trigger, panel, wrap, function () {
      search.value = "";
      draw();
      var on = opts.querySelector('[aria-pressed="true"]') || opts.querySelector("button");
      if (on) on.focus();
    });
    draw();
    return wrap;
  }

  function findPicker() {
    var trigger = h("button", { type: "button", class: "watch-icon", "aria-label": "Find a film", title: "Find a film", "aria-expanded": "false", "aria-controls": "WatchFind" }, icon(ICONS.search));
    var input = h("input", { type: "search", class: "watch-genre-search", placeholder: "Search any film", "aria-label": "Search any film", autocomplete: "off", spellcheck: "false", enterkeyhint: "search", value: state.search ? state.search.q : "" });
    var panel = h("div", { class: "watch-pop watch-pop-right watch-find-pop", id: "WatchFind", hidden: true }, input);
    var anchor = h("div", { class: "watch-pop-anchor" }, trigger, panel);
    var timer = 0;
    popover(trigger, panel, anchor, function () { input.focus(); input.select(); });
    function run() {
      var q = input.value.trim();
      if (q.length < 2) { if (state.search) endSearch(); return; }
      state.search = { q: q, rows: null };
      var mine = state.search;
      renderList();
      tmdb.search(q).then(function (list) {
        if (state.search !== mine) return;
        mine.rows = list.slice(0, 20).map(function (r) {
          var row = extraRow({ id: r.id, title: r.title, year: r.year });
          ["poster", "vote", "lang"].forEach(function (k) { if (row[k] == null) row[k] = r[k]; });
          return row;
        });
        renderList();
      }, function (error) {
        if (state.search !== mine) return;
        mine.rows = [];
        mine.error = errorText(error);
        renderList();
      });
    }
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 300); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); run(); }
    });
    return anchor;
  }

  function endSearch() {
    state.search = null;
    var input = el.filters.querySelector("#WatchFind input");
    if (input) input.value = "";
    renderList();
  }

  function genrePicker(changed) {
    var f = state.filters;
    var mode = "genres";
    var count = h("span", { class: "watch-count" });
    var trigger = h("button", { type: "button", class: "watch-ghost watch-genre-btn", "aria-expanded": "false", "aria-controls": "WatchGenres" },
      "Genres", count, h("span", { class: "watch-caret", "aria-hidden": "true" }));
    var modeBtns = [["genres", "Include"], ["noGenres", "Exclude"]].map(function (m) {
      return h("button", { type: "button", class: "watch-mode", "data-mode": m[0], "aria-pressed": String(m[0] === mode), onclick: function () {
        mode = m[0];
        draw();
        search.focus();
      }, text: m[1] });
    });
    var modes = h("div", { class: "watch-modes", role: "group", "aria-label": "Genre mode" }, modeBtns[0], modeBtns[1]);
    var search = h("input", { type: "search", class: "watch-genre-search", placeholder: "Filter genres", "aria-label": "Filter genres", autocomplete: "off", spellcheck: "false" });
    var opts = h("div", { class: "watch-genre-opts", role: "group", "aria-label": "Genres to add" });
    var panel = h("div", { class: "watch-pop watch-pop-right watch-genre-pop", id: "WatchGenres", hidden: true }, modes, search, opts);
    var names = function () { return state.genres.concat("Anime").sort(function (x, y) { return x.localeCompare(y); }); };
    var picked = h("div", { class: "watch-picked", role: "group", "aria-label": "Picked genres" });
    var anchor = h("div", { class: "watch-pop-anchor watch-genre-box" }, trigger, panel);
    popover(trigger, panel, anchor, function () { search.value = ""; draw(); search.focus(); });
    function add(name) {
      var list = Array.from(opts.querySelectorAll("button"));
      var at = list.findIndex(function (b) { return b.textContent === name; });
      f[mode].add(name);
      changed();
      search.value = "";
      draw();
      var next = opts.querySelectorAll("button");
      (next[Math.min(at, next.length - 1)] || search).focus();
    }
    function chipFor(n, set) {
      var out = set === "noGenres";
      return h("button", { type: "button", class: "watch-chip" + (out ? " watch-chip-out" : ""), "aria-label": "Remove " + (out ? "exclusion " : "") + n, title: "Remove", onclick: function () {
        f[set].delete(n);
        changed();
        draw();
        (picked.querySelector(".watch-chip") || trigger).focus();
      } }, icon(out ? ICONS.ban : ICONS.check), h("span", { text: n }), h("span", { class: "watch-chip-x", "aria-hidden": "true", text: "×" }));
    }
    function draw() {
      modeBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === mode)); });
      panel.setAttribute("data-mode", mode);
      var q = search.value.trim().toLowerCase();
      var left = names().filter(function (n) { return !f.genres.has(n) && !f.noGenres.has(n) && n.toLowerCase().indexOf(q) >= 0; });
      opts.setAttribute("aria-label", mode === "genres" ? "Genres to include" : "Genres to exclude");
      opts.replaceChildren();
      left.forEach(function (n) { opts.append(h("button", { type: "button", class: "watch-opt", onclick: function () { add(n); }, text: n })); });
      if (!left.length) opts.append(h("p", { class: "watch-meta", text: q ? "No genre matches “" + search.value.trim() + "”." : "Every genre is picked." }));
      var total = f.genres.size + f.noGenres.size;
      count.textContent = total ? String(total) : "";
      picked.replaceChildren();
      names().forEach(function (n) { if (f.genres.has(n)) picked.append(chipFor(n, "genres")); });
      names().forEach(function (n) { if (f.noGenres.has(n)) picked.append(chipFor(n, "noGenres")); });
      picked.hidden = !total;
    }
    search.addEventListener("input", draw);
    search.addEventListener("keydown", function (e) {
      var first = opts.querySelector("button");
      if (e.key === "Enter" && first) { e.preventDefault(); add(first.textContent); }
      if (e.key === "ArrowDown" && first) { e.preventDefault(); first.focus(); }
    });
    draw();
    return { anchor: anchor, picked: picked };
  }

  function visibleRows(view, anyLength) {
    var f = Object.assign({}, state.filters, view ? { view: view } : {});
    var filters = Object.assign({}, f, state.browse && f.sort === "match" ? { sort: "vote" } : {}, anyLength ? { minRuntime: null, maxRuntime: null } : {});
    var rows;
    if (f.view === "all") {
      rows = state.rows.filter(function (r) { return !state.hidden.has(r.id) && !state.seen.has(r.id) && !state.saved.has(r.id); });
    } else {
      var byId = new Map(state.rows.map(function (r) { return [r.id, r]; }));
      var list = listMarks(f.view);
      if (f.sort === "added") list = list.map(function (m, i) { return [m, i]; }).sort(function (x, y) { return (y[0].at || 0) - (x[0].at || 0) || y[1] - x[1]; }).map(function (x) { return x[0]; });
      rows = list.map(function (m) { return byId.get(m.id) || extraRow(m); });
    }
    var out = C.applyFilters(rows, filters);
    var pin = state.pin;
    if (!pin || pin.view !== f.view) return out;
    var order = new Map(pin.ids.map(function (id, i) { return [id, i]; }));
    var at = function (r) { return order.has(r.id) ? order.get(r.id) : Infinity; };
    return out.map(function (r, i) { return [r, at(r), i]; }).sort(function (x, y) { return x[1] - y[1] || x[2] - y[2]; }).map(function (x) { return x[0]; });
  }

  function renderList() {
    var search = state.search;
    var rows = search ? search.rows || [] : visibleRows();
    var page = rows.slice(0, state.shown);
    var top = scaleOf(rows);
    var grid = state.filters.layout === "grid";
    el.list.classList.toggle("watch-grid", grid);
    var had = document.activeElement;
    var item = el.list.contains(had) && had.closest("[data-id]");
    var keep = item && { id: item.getAttribute("data-id"), at: Array.prototype.indexOf.call(el.list.children, item), label: had.getAttribute("aria-label"), cls: String(had.className).split(" ")[0] };
    el.list.replaceChildren();
    refreshDetail(top);
    var unknown = search ? [] : lengthPending();
    var checking = rows.length < state.shown && unknown.length && state.lenRounds < LEN_ROUNDS;
    if (search) {
      el.list.append(h("div", { class: "watch-similar watch-search-head", role: "status" },
        h("span", null, search.rows ? (search.rows.length ? "Results for " : "") : "Searching for ", search.rows && !search.rows.length ? (search.error || "No films found for “" + search.q + "”.") : h("strong", { text: search.q })),
        h("button", { type: "button", class: "watch-ghost", onclick: function () { endSearch(); var t = el.filters.querySelector('[aria-controls="WatchFind"]'); if (t) t.focus(); }, text: "Back to picks" })));
    } else if (!rows.length) {
      var empty = { watchlist: "Your watchlist is empty. Press the bookmark on a film to save it here.", seen: "Nothing marked seen yet. Press the eye on a film you've watched.", hidden: "Nothing hidden. Films you mark not interested show up here." }[state.filters.view];
      if (empty && !listMarks(state.filters.view).length) el.list.append(h("p", { class: "watch-meta", text: empty }));
      else if (checking) el.list.append(h("p", { class: "watch-meta", text: "Checking film lengths…" }));
      else if (state.rows.length || empty) el.list.append(h("p", { class: "watch-meta", text: "No films match these filters. Widen the year, rating, length or language." }));
    }
    page.forEach(function (row) { el.list.append(grid ? tile(row, top) : card(row, top)); });
    if (rows.length > state.shown) {
      el.list.append(h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.shown += STEP; renderList(); }, text: "Show more" }));
    } else if (!state.similar && !search && state.filters.view === "all" && !checking && moreLeft()) {
      var more = h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.shown = Math.max(state.shown, rows.length) + STEP; findMore(more); }, text: rows.length ? "Show more" : "Find more films" });
      el.list.append(more);
      var key = JSON.stringify(discoverParams());
      var auto = key + ":" + rows.length;
      if ((rows.length < 10 || (state.disc && state.disc.key !== key)) && !state.finding && state.autoAt !== auto) { state.autoAt = auto; more.click(); }
    } else if (unknown.length && !checking) {
      el.list.append(h("button", { type: "button", class: "watch-ghost watch-more", onclick: function () { state.lenRounds = 0; renderList(); }, text: "Check more films" }));
    }
    if (keep) {
      var again = el.list.querySelector('[data-id="' + keep.id + '"]') || el.list.children[keep.at] || el.list.lastElementChild;
      var target = again && (Array.from(again.querySelectorAll("button, a")).filter(function (n) { return keep.label && n.getAttribute("aria-label") === keep.label; })[0] || (keep.cls && again.querySelector("." + keep.cls)) || again.querySelector("button, a"));
      if (target) target.focus({ preventScroll: true });
    }
    var missing = page.filter(function (r) { return !r.tried; });
    if (checking) {
      state.lenRounds++;
      missing = missing.concat(unknown.slice(0, 12));
    }
    missing.forEach(function (r) { r.tried = true; });
    if (missing.length) {
      var token = state.build;
      eachLimited(missing, 4, function (row) {
        return tmdb.details(row.id).then(function (film) { row.film = film; }, function (error) {
          if (error.kind !== "http") throw error;
        });
      }).catch(function (error) { say(errorText(error)); }).then(function () {
        if (token !== state.build) return;
        if (!state.similar) remember(state.rows);
        renderList();
      });
    }
  }

  function lengthPending() {
    var f = state.filters;
    if (f.minRuntime == null && f.maxRuntime == null) return [];
    return visibleRows(null, true).filter(function (r) { return !r.tried; });
  }

  function toolSet(row, extra) {
    var who = row.title;
    var tool = function (label, path, attrs) {
      return h("button", Object.assign({ type: "button", class: "watch-icon", "aria-label": label + ": " + who, title: label }, attrs), icon(path));
    };
    return h("div", { class: "watch-tools" + (extra ? " " + extra : "") },
        tool("More like this", ICONS.match, { disabled: !!(state.similar && state.similar.id === row.id), onclick: function () { moreLike(row); } }),
        tool("Watchlist", ICONS.bookmark, { "aria-pressed": String(state.saved.has(row.id)), onclick: function () { mark("saved", row); } }),
        rateWrap(row, "seen", tool("Seen it", ICONS.eye, { "aria-pressed": String(state.seen.has(row.id)), onclick: function () { mark("seen", row); } })),
        tool("Not interested", ICONS.cross, { "aria-pressed": String(state.hidden.has(row.id)), onclick: function () { mark("hidden", row); } }));
  }

  function tile(row, top) {
    var film = row.film || (row.poster || row.vote ? { poster: row.poster, vote: row.vote } : null);
    var year = film && film.year ? film.year : row.year;
    var title = row.title || (film && film.title) || "";
    return h("div", { class: "watch-tile", "data-id": String(row.id) },
      h("button", { type: "button", class: "watch-tile-open", onclick: function () { openDetail(row, top); } },
        h("span", { class: "watch-tile-poster" }, film && film.poster ? h("img", { src: film.poster, alt: "", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } }) : null,
          film && film.vote ? h("span", { class: "watch-tile-score watch-tier-" + (film.vote >= 7.5 ? "high" : film.vote >= 6 ? "mid" : "low"), title: "TMDB user score" }, icon(ICONS.star), film.vote.toFixed(1)) : null,
          state.rated.has(row.id) ? h("span", { class: "watch-tile-score watch-tile-you", title: "Your rating, out of 10" }, "you " + state.rated.get(row.id).rating * 2) : null),
        h("span", { class: "watch-tile-title", text: title }),
        h("span", { class: "watch-tile-year", text: year ? String(year) : "" })),
      toolSet(row, "watch-tile-tools"));
  }

  function detailHead() {
    return h("div", { class: "watch-trailer-head" }, h("span"), h("button", { type: "button", class: "watch-ghost", onclick: function () { detailBox.close(); }, text: "Close" }));
  }

  function openDetail(row, top) {
    detailId = row.id;
    detailAt = Array.from(el.list.querySelectorAll(".watch-tile")).findIndex(function (t) { return t.getAttribute("data-id") === String(row.id); });
    detailBox.replaceChildren(detailHead(), card(row, top));
    detailBox.showModal();
    detailBox.querySelector(".watch-card .watch-icon, .watch-card button").focus();
    if (!row.film && !row.tried) {
      row.tried = true;
      tmdb.details(row.id).then(function (film) { row.film = film; refreshDetail(top); }, function (error) { say(errorText(error)); });
    }
  }

  function refreshDetail(top) {
    if (!detailBox.open || detailId == null) return;
    var row = state.rows.concat(Array.from(state.extra.values())).filter(function (r) { return r.id === detailId; })[0];
    if (!row) { var m = listMarks("seen").concat(listMarks("watchlist"), listMarks("hidden")).filter(function (x) { return x.id === detailId; })[0]; if (m) row = extraRow(m); }
    if (!row) return;
    var focused = detailBox.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") : null;
    detailBox.replaceChildren(detailHead(), card(row, top));
    var again = focused && Array.from(detailBox.querySelectorAll("[aria-label]")).filter(function (n) { return n.getAttribute("aria-label") === focused; })[0];
    if (again) again.focus();
  }

  function plot(text) {
    var body = h("p", { class: "watch-overview watch-clamp", text: text });
    var more = h("button", { type: "button", class: "watch-more-text", "aria-expanded": "false", onclick: function () {
      var open = more.getAttribute("aria-expanded") !== "true";
      more.setAttribute("aria-expanded", String(open));
      body.classList.toggle("watch-clamp", !open);
      more.textContent = open ? "Show less" : "Show more";
    }, text: "Show more" });
    return h("div", { class: "watch-plot" }, body, text.length > 70 ? more : null);
  }

  function scaleOf(rows) {
    return rows.reduce(function (m, r) { return { total: Math.max(m.total, r.total || 0), fit: Math.max(m.fit, r.fit || 0) }; }, { total: 0, fit: 0 });
  }

  function matchOf(row, top) {
    if (!top) return 0;
    if (row.total > 0) return top.total ? Math.max(1, Math.round(row.total / top.total * 100)) : 0;
    return top.fit ? Math.max(1, Math.round((row.fit || 0) / top.fit * 60)) : 0;
  }

  function card(row, top) {
    var film = row.film;
    var art = film ? film.poster : row.poster;
    var poster = art
      ? h("img", { src: art, alt: "", width: "220", height: "330", loading: "lazy", decoding: "async", draggable: "false", onerror: function (e) { e.target.remove(); } })
      : null;
    var bits = film ? [runtimeText(film.runtime), film.genres.slice(0, 3).join(", "), film.director].filter(Boolean).join(" · ") : (row.year || "");
    var who = row.title;
    var lang = row.lang || (film && film.lang);
    var info = h("div", { class: "watch-info" },
      h("h3", null, row.title || (film && film.title) || "", " ", h("span", { class: "watch-year", text: film && film.year ? String(film.year) : row.year ? String(row.year) : "" })),
      h("p", { class: "watch-meta", title: lang ? langName(lang) : null }, lang ? flag(lang) : null, film ? bits : row.tried ? "Details unavailable right now." : "Loading details…"),
      state.browse || state.similar ? null : row.fromA.length || row.fromB.length ? why(row) : row.fitBy && row.fitBy.length ? h("p", { class: "watch-why watch-why-pick", title: "Fits your taste: " + row.fitBy.join(", ") }, icon(ICONS.star), h("span", { text: "Fits your taste: " + row.fitBy.join(", ") })) : null,
      row.seenBy ? h("p", { class: "watch-meta watch-seen-by", text: row.seenBy + " has seen it" }) : null,
      film && film.overview ? plot(film.overview) : null,
      h("div", { class: "watch-links" },
        film && film.trailer ? h("button", { type: "button", class: "watch-icon watch-trailer watch-text-btn", onclick: function () { openTrailer(film); } }, youtube(), "Trailer") : null,
        film && film.imdb ? h("a", { class: "watch-icon watch-brand", href: "https://www.imdb.com/title/" + film.imdb + "/", target: "_blank", rel: "noopener", "aria-label": "IMDb: " + who, title: "IMDb" }, brand("imdb")) : null,
        h("a", { class: "watch-icon watch-brand", href: "https://www.rottentomatoes.com/search?search=" + encodeURIComponent(row.title || (film && film.title) || ""), target: "_blank", rel: "noopener", "aria-label": "Rotten Tomatoes: " + who, title: "Rotten Tomatoes" }, brand("rt")),
        h("a", { class: "watch-icon watch-brand", href: "https://letterboxd.com/tmdb/" + row.id + "/", target: "_blank", rel: "noopener", "aria-label": "Letterboxd: " + who, title: "Letterboxd" }, brand("letterboxd"))));
    var tools = toolSet(row);
    var scores = h("div", { class: "watch-scores" },
      state.browse || !matchOf(row, top) ? null : h("div", { class: "watch-score watch-score-match", title: "How well it fits your tastes" }, h("strong", null, icon(ICONS.match), String(matchOf(row, top))), h("span", { text: "match" })),
      state.rated.has(row.id) ? h("div", { class: "watch-score watch-score-you", title: "Your rating, out of 10" }, h("strong", null, icon(ICONS.star), String(state.rated.get(row.id).rating * 2)), h("span", { text: "you" })) : null,
      (film ? film.vote : row.vote) ? scoreTile((film || row).vote) : null,
      tools);
    var side = h("div", { class: "watch-side" }, h("div", { class: "watch-poster" }, poster));
    return h("article", { class: "watch-card" + (state.filters.view === "all" ? "" : (state.hidden.has(row.id) || state.seen.has(row.id)) && state.filters.view !== "hidden" && state.filters.view !== "seen" ? " watch-card-hidden" : ""), "data-id": String(row.id) }, side, info, scores);
  }

  function scoreTile(vote) {
    return h("div", { class: "watch-score watch-tier-" + (vote >= 7.5 ? "high" : vote >= 6 ? "mid" : "low"), title: "TMDB user score" }, h("strong", null, icon(ICONS.star), vote.toFixed(1)), h("span", { text: "TMDB" }));
  }

  function why(row) {
    var text = C.reason(row, state.a, state.b || "");
    var m = /^(Because you (rated|watched) )(.+)$/.exec(text);
    var cls = "watch-why" + (row.both ? " watch-both" : "");
    if (!m) return h("p", { class: cls + " watch-why-pick", title: text }, icon(ICONS.star), h("span", { text: text }));
    return h("p", { class: cls + " watch-why-pick", title: text }, icon(m[2] === "watched" ? ICONS.eye : ICONS.star), h("span", { class: "watch-why-pre", text: m[1] }), h("span", { text: m[3] }));
  }

  function openTrailer(film) {
    trailerBox.replaceChildren(
      h("div", { class: "watch-trailer-head" },
        h("strong", { text: film.title + " trailer" }),
        h("button", { type: "button", class: "watch-ghost", onclick: function () { trailerBox.close(); }, text: "Close" })),
      h("iframe", { src: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(film.trailer) + "?autoplay=1&rel=0", title: film.title + " trailer", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" }));
    trailerBox.showModal();
    trailerBox.querySelector("button").focus();
  }

  function rebuildKeep(id, focusSel, saved) {
    var shown = state.shown;
    state.pin = { view: state.filters.view, ids: visibleRows().slice(0, shown).map(function (r) { return r.id; }) };
    state.quiet = true;
    return saved.then(build).then(function () {
      state.quiet = false;
      if (shown > state.shown) { state.shown = shown; renderList(); }
      var again = el.list.querySelector('[data-id="' + id + '"] ' + focusSel);
      if (again) again.focus();
    });
  }

  function rateWrap(row, kind, button) {
    var current = state.rated.has(row.id) ? state.rated.get(row.id).rating : 0;
    var box = h("div", { class: "watch-stars", role: "group", "aria-label": "Rate " + row.title + " out of 5" });
    for (var v = 5; v >= 0.5; v -= 0.5) {
      (function (v) {
        box.append(h("button", { type: "button", class: "watch-half " + (v % 1 ? "watch-half-l" : "watch-half-r") + (v <= current ? " watch-on" : ""), "aria-label": v + " stars", "aria-pressed": String(v === current), title: v + "★ (" + v * 2 + "/10)", onclick: function () { rate(row, kind, v === current ? 0 : v); } }, icon(ICONS.star)));
      })(v);
    }
    return h("div", { class: "watch-rate" }, button, box);
  }

  function rate(row, kind, value) {
    var id = row.id, title = row.title || (row.film && row.film.title) || "", year = row.year || (row.film && row.film.year) || null;
    var saves = [];
    if (value) state.rated.set(id, { id: id, title: title, year: year, rating: value });
    else state.rated.delete(id);
    if (value && (!state.seen.has(id) || state.seen.get(id).from)) {
      state.seen.set(id, { id: id, title: title, year: year });
      ["saved", "hidden"].forEach(function (other) { if (state[other].delete(id)) saves.push(saveMarks(other)); });
      saves.push(saveMarks("seen"));
    }
    saves.push(saveList("r"));
    say(value ? title + " rated " + value + "★, " + value * 2 + "/10." : "Rating cleared for " + title + ".");
    rebuildKeep(id, '.watch-icon[aria-label^="Seen it"]', Promise.all(saves));
  }

  function exportSets() {
    return [
      ["picks", "Current list", visibleRows().filter(function (r) { return state.filters.view === "all"; }).map(function (r) { return { id: r.id, title: r.title || (r.film && r.film.title) || "", year: r.year || (r.film && r.film.year) || null }; })],
      ["watchlist", "Watchlist", listMarks("watchlist")],
      ["seen", "Seen", listMarks("seen")],
      ["hidden", "Hidden (not interested)", listMarks("hidden")]
    ];
  }

  function download(name, text, type) {
    var link = h("a", { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
  }

  function csvCell(v) {
    v = v == null ? "" : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function openExport() {
    var sets = exportSets();
    var msg = h("p", { class: "watch-meta", role: "status" });
    var checks = h("fieldset", { class: "watch-export-sets" }, h("legend", { text: "What to include" }));
    sets.forEach(function (s) {
      checks.append(h("label", { class: "watch-check" + (s[2].length ? "" : " watch-check-off") },
        h("input", { type: "checkbox", name: s[0], checked: s[2].length > 0 && s[0] !== "hidden", disabled: !s[2].length }),
        h("span", { text: s[1] }), h("span", { class: "watch-tab-n", text: String(s[2].length) })));
    });
    var formats = h("fieldset", { class: "watch-export-sets" }, h("legend", { text: "Format" }),
      h("label", { class: "watch-check" }, h("input", { type: "radio", name: "fmt", value: "json", checked: true }), h("span", { text: "Watch Together file (.json). Drop it here later to bring your lists back." })),
      h("label", { class: "watch-check" }, h("input", { type: "radio", name: "fmt", value: "csv" }), h("span", { text: "Letterboxd CSV. Import it on Letterboxd as a list." })));
    var go = h("button", { type: "button", class: "mtg-go", onclick: function () {
      var chosen = sets.filter(function (s) { var box = checks.querySelector('input[name="' + s[0] + '"]'); return box && box.checked; });
      if (!chosen.length) { msg.textContent = "Pick at least one list."; return; }
      var stamp = new Date().toISOString().slice(0, 10);
      var who = [state.a, state.b].filter(Boolean).join("-") || "watch";
      if (formats.querySelector('input[value="csv"]').checked) {
        var rows = [["tmdbID", "Title", "Year", "Rating", "Tags"]];
        chosen.forEach(function (s) { s[2].forEach(function (m) { rows.push([m.id, m.title, m.year || "", m.rating || "", s[0]]); }); });
        download(who + "-" + stamp + ".csv", rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n") + "\n", "text/csv");
      } else {
        var out = { app: "watch-together", v: 1, exported: new Date().toISOString(), people: [state.a, state.b].filter(Boolean) };
        chosen.forEach(function (s) { out[s[0]] = s[2]; });
        download(who + "-" + stamp + ".watch.json", JSON.stringify(out, null, 1), "application/json");
      }
      exportBox.close();
      say("Exported " + chosen.map(function (s) { return s[1].toLowerCase(); }).join(", ") + ".");
    }, text: "Download" });
    var wipeMsg = h("p", { class: "watch-meta", role: "status" });
    var wipe = h("button", { type: "button", class: "watch-ghost watch-wipe", onclick: function () {
      if (!wipe.hasAttribute("data-armed")) {
        wipe.setAttribute("data-armed", "");
        wipe.textContent = "Press again to delete";
        wipeMsg.textContent = "Removes every person, list, rating and filter saved in this browser. This can't be undone, so download a copy first if you want one.";
        return;
      }
      wipe.disabled = true;
      store.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return /^[whlsrxpfc]:/.test(k); }).map(function (k) { return store.del(k); }));
      }).then(function () { location.reload(); }, function () { wipe.disabled = false; wipeMsg.textContent = "Couldn't clear the saved data. Try again."; });
    }, text: "Clear all saved data" });
    exportBox.replaceChildren(
      h("div", { class: "watch-trailer-head" }, h("strong", { id: "WatchExportTitle", text: "Export lists" }), h("button", { type: "button", class: "watch-ghost", onclick: function () { exportBox.close(); }, text: "Close" })),
      checks, formats, h("div", { class: "watch-row" }, go), msg,
      h("fieldset", { class: "watch-export-sets watch-wipe-set" }, h("legend", { text: "Start over" }), h("div", { class: "watch-row" }, wipe), wipeMsg));
    exportBox.showModal();
    go.focus();
  }

  function importLists(file) {
    file.text().then(function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { data = null; }
      if (!data || data.app !== "watch-together") { say("That file isn't a Watch Together export."); return; }
      var clean = function (list) { return (Array.isArray(list) ? list : []).filter(function (m) { return m && typeof m.id === "number"; }).map(function (m) { return { id: m.id, title: String(m.title || ""), year: typeof m.year === "number" ? m.year : null }; }); };
      var added = 0;
      ["watchlist", "liked", "seen", "hidden"].forEach(function (k) {
        (Array.isArray(data[k]) ? data[k] : []).forEach(function (m) {
          if (m && typeof m.id === "number" && m.rating >= 0.5 && m.rating <= 5 && m.rating * 2 % 1 === 0 && !state.rated.has(m.id)) state.rated.set(m.id, { id: m.id, title: String(m.title || ""), year: typeof m.year === "number" ? m.year : null, rating: m.rating });
        });
      });
      saveList("r");
      [["watchlist", "saved"], ["seen", "seen"], ["hidden", "hidden"]].forEach(function (pair) {
        clean(data[pair[0]]).forEach(function (m) { if (!state[pair[1]].has(m.id)) { state[pair[1]].set(m.id, m); added++; } });
        saveMarks(pair[1]);
      });
      clean(data.liked).forEach(function (m) { if (!state.seen.has(m.id)) { state.seen.set(m.id, m); added++; } });
      return saveMarks("seen").then(build).then(function () {
        say(added ? "Brought back " + added + (added === 1 ? " film" : " films") + " from " + file.name + "." : "Everything in " + file.name + " was already here.");
      });
    });
  }

  function remember(rows) {
    if (rows.length) store.set("c:", rows.map(function (r) { var o = Object.assign({}, r); delete o.stale; if (!o.film) delete o.tried; return o; }));
  }

  function carryFilms(rows) {
    var old = new Map(state.rows.concat(Array.from(state.extra.values())).filter(function (r) { return r.film; }).map(function (r) { return [r.id, r]; }));
    rows.forEach(function (r) { var o = old.get(r.id); if (!r.film && o) { r.film = o.film; r.tried = !o.stale; } });
    return rows;
  }

  function marks(list) {
    return new Map((list || []).map(function (x) { return typeof x === "number" ? [x, { id: x }] : [x.id, x]; }));
  }

  function listMarks(view) {
    var withRating = function (m) { var r = state.rated.get(m.id); return r ? Object.assign({}, m, { rating: r.rating }) : m; };
    var map = { watchlist: state.saved, seen: state.seen, hidden: state.hidden }[view];
    return map ? Array.from(map.values()).map(withRating) : [];
  }

  function extraRow(m) {
    if (!state.extra.has(m.id)) state.extra.set(m.id, { id: m.id, title: m.title || "", year: m.year || null, a: 0, b: 0, total: 0, both: false, fromA: [], fromB: [] });
    return state.extra.get(m.id);
  }

  var MARK_KEY = { saved: "w", seen: "s", hidden: "h" };
  var KEY_MAP = { w: "saved", s: "seen", h: "hidden", r: "rated" };
  var MARK_NOTE = { saved: " added to your watchlist.", seen: " marked seen. Find it under Seen.", hidden: " hidden. Find it under Hidden." };

  function saveMarks(kind) { return saveList(MARK_KEY[kind]); }

  function mark(kind, row) {
    var map = state[kind];
    var title = row.title || (row.film && row.film.title) || "";
    var seenGone = kind === "hidden" && !state.browse;
    if (map.has(row.id)) {
      map.delete(row.id);
      say("");
    } else {
      map.set(row.id, { id: row.id, title: title, year: row.year || (row.film && row.film.year) || null, at: Date.now() });
      say(title + MARK_NOTE[kind]);
      if (kind !== "saved") {
        ["saved", "seen", "hidden"].forEach(function (other) {
          if (other !== kind && map !== state[other] && state[other].delete(row.id)) { saveMarks(other); if (other !== "saved") seenGone = true; }
        });
      }
      if (kind === "saved") {
        ["seen", "hidden"].forEach(function (other) { if (state[other].delete(row.id)) { saveMarks(other); seenGone = true; } });
      }
    }
    var saved = saveMarks(kind);
    if (kind === "seen" || seenGone) { rebuildKeep(row.id, kind === "hidden" ? '.watch-icon[aria-label^="Not interested"]' : '.watch-icon[aria-label^="Seen it"]', saved); return; }
    renderFilters();
    renderList();
  }

  var rotation = 0, spins = 0;

  var SPIN = [["top", "Top picks"], ["watchlist", "Watchlist"], ["random", "Random"]];

  function shuffled(rows) {
    var pool = rows.slice();
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    return pool;
  }

  function spinSource(from) {
    return visibleRows(from === "watchlist" ? "watchlist" : "all");
  }

  function spinRows(from) {
    var rows = spinSource(from);
    if (from === "random") return shuffled(rows).slice(0, 8);
    if (state.shuffled) return shuffled(from === "top" ? rows.slice(0, 24) : rows).slice(0, 8);
    return rows;
  }

  function wheelNote(from, slices) {
    if (from === "random") return slices.length + " random films from your picks.";
    if (state.shuffled) return slices.length + " random films from " + (from === "watchlist" ? "your watchlist." : "your top 24.");
    var even = slices.every(function (s) { return Math.abs((s.to - s.from) - (slices[0].to - slices[0].from)) < 1e-9; });
    return "Top " + slices.length + " of " + (from === "watchlist" ? "your watchlist" : "your picks") + "." + (even ? "" : " Better match, bigger slice.");
  }

  function openWheel() {
    if (!state.spinFrom) state.spinFrom = state.filters.view === "watchlist" ? "watchlist" : "top";
    var from = state.spinFrom;
    var rows = spinRows(from);
    var byId = new Map(rows.map(function (r) { return [r.id, r]; }));
    el.wheel.hidden = false;
    el.wheel.replaceChildren();
    var slices = C.wheel(rows.map(function (r) { return { id: r.id, title: r.title || (r.film && r.film.title) || "", total: from === "random" ? 0 : r.total }; }));
    var result = h("p", { class: "watch-result", "aria-live": "polite" });
    var pickCard = h("div", { class: "watch-wheel-card" });
    var close = h("button", { type: "button", class: "watch-ghost", onclick: function () {
      el.wheel.hidden = true;
      el.wheel.replaceChildren();
      var pick = el.people.querySelector(".watch-pick");
      if (pick) pick.focus();
    }, text: "Close" });
    var sources = h("div", { class: "watch-spin-from", role: "group", "aria-label": "Spin from" });
    SPIN.forEach(function (o) {
      sources.append(h("button", { type: "button", class: "watch-mode", "aria-pressed": String(o[0] === from), onclick: function () {
        if (state.spinFrom === o[0] && o[0] !== "random") return;
        state.spinFrom = o[0];
        state.shuffled = false;
        openWheel();
        var again = el.wheel.querySelector('.watch-spin-from [aria-pressed="true"]');
        if (again) again.focus();
      }, text: o[1] + (o[0] === "watchlist" && state.saved.size ? " " + state.saved.size : "") }));
    });
    if (!slices.length) {
      var empty = from === "watchlist" ? "Your watchlist is empty, or nothing in it matches the filters." : "Nothing to spin. Loosen the filters.";
      el.wheel.append(h("div", { class: "watch-wheel-side" }, h("div", { class: "watch-wheel-head" }, sources, close), h("p", { class: "watch-meta", text: empty })));
      return;
    }
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "-110 -110 220 220");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Wheel of " + slices.length + " films");
    svg.setAttribute("class", "watch-disc");
    var paths = [];
    slices.forEach(function (s, i) {
      var r = 104, span = s.to - s.from;
      var path = document.createElementNS(ns, "path");
      path.setAttribute("d", slices.length === 1
        ? "M0 -" + r + "A" + r + " " + r + " 0 1 1 -0.01 -" + r + "Z"
        : "M0 0L" + Math.sin(s.from) * r + " " + -Math.cos(s.from) * r + "A" + r + " " + r + " 0 " + (span > Math.PI ? 1 : 0) + " 1 " + Math.sin(s.to) * r + " " + -Math.cos(s.to) * r + "Z");
      var tone = i % 3;
      if (i > 0 && i === slices.length - 1 && tone === 0) tone = 1;
      path.setAttribute("class", "watch-slice watch-slice-" + tone);
      svg.append(path);
      paths.push(path);
      var mid = (s.from + s.to) / 2, x = Math.sin(mid) * 94, y = -Math.cos(mid) * 94;
      var text = document.createElementNS(ns, "text");
      text.setAttribute("x", x);
      text.setAttribute("y", y);
      text.setAttribute("text-anchor", "end");
      text.setAttribute("dominant-baseline", "middle");
      text.setAttribute("transform", "rotate(" + (mid * 180 / Math.PI - 90) + " " + x + " " + y + ")");
      text.textContent = s.title.length > 13 ? s.title.slice(0, 12) + "…" : s.title;
      svg.append(text);
    });
    var rim = document.createElementNS(ns, "circle");
    rim.setAttribute("r", "105");
    rim.setAttribute("class", "watch-rim");
    var hub = document.createElementNS(ns, "circle");
    hub.setAttribute("r", "12");
    hub.setAttribute("class", "watch-hub");
    svg.append(rim, hub);
    var again = h("button", { type: "button", class: "mtg-go", onclick: spin, text: "Spin again" });
    var mix = h("button", { type: "button", class: "watch-ghost", onclick: function () {
      state.shuffled = true;
      openWheel();
    }, text: "Shuffle" });
    el.wheel.append(
      h("div", { class: "watch-dial" }, svg, h("span", { class: "watch-pointer", "aria-hidden": "true" })),
      h("div", { class: "watch-wheel-side" },
        h("div", { class: "watch-wheel-head" }, sources, close),
        h("p", { class: "watch-meta", text: wheelNote(from, slices) }),
        result,
        h("div", { class: "watch-row" }, again, mix)),
      pickCard);
    function spin() {
      var live = new Set(spinSource(from).map(function (r) { return r.id; }));
      if (slices.some(function (s) { return !live.has(s.id); })) { openWheel(); return; }
      result.textContent = "";
      pickCard.replaceChildren();
      paths.forEach(function (p) { p.classList.remove("watch-slice-won"); });
      rotation += 1440 + Math.random() * 360;
      var land = function () {
        var pointer = (2 * Math.PI - (rotation % 360) * Math.PI / 180) % (2 * Math.PI);
        var id = C.pickAt(slices, pointer);
        var at = slices.findIndex(function (s) { return s.id === id; });
        if (at >= 0) paths[at].classList.add("watch-slice-won");
        var row = byId.get(id);
        if (!row) return;
        result.textContent = "Tonight: " + (row.title || (row.film && row.film.title) || "");
        pickCard.append(card(row, scaleOf(visibleRows())));
      };
      if (reduce.matches) {
        svg.style.transition = "none";
        svg.style.transform = "rotate(" + rotation + "deg)";
        land();
        return;
      }
      var landed = false, mine = ++spins;
      var finish = function () {
        if (landed || mine !== spins) return;
        landed = true;
        land();
      };
      svg.style.transition = "";
      svg.getBoundingClientRect();
      svg.style.transform = "rotate(" + rotation + "deg)";
      var done = function (e) {
        if (e.target !== svg || e.propertyName !== "transform") return;
        svg.removeEventListener("transitionend", done);
        finish();
      };
      svg.addEventListener("transitionend", done);
      setTimeout(function () { svg.removeEventListener("transitionend", done); finish(); }, 3400);
    }
    spin();
    again.focus();
  }

  tmdb.prune().catch(function () {});
  return migrate().then(function () { return store.get("f:"); }).then(loadFilters, function () {}).then(refresh);
}
