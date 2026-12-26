(function () {
  var TAG_MODES = {
    "online-co-op": "online", "co-op": "online", "cooperative": "online",
    "local-co-op": "local", "split-screen": "local", "local-multiplayer": "local",
    "online-pvp": "pvp", "pvp": "pvp", "multiplayer": "pvp", "online-multiplayer": "pvp"
  };
  var PLATFORMS = {
    pc: ["win", "linux", "mac"],
    playstation: ["ps", "ps2", "ps3", "ps4--1", "ps5", "psvita", "psp"],
    xbox: ["xbox", "xbox360", "xboxone", "series-x-s"],
    nintendo: ["switch", "switch-2", "wiiu", "wii", "ngc", "n64", "64dd", "snes", "sfam", "super-nes-cd-rom-system", "satellaview", "nes", "famicom", "fds", "3ds", "new-3ds", "nds", "nintendo-dsi", "gba", "gbc", "gb", "virtualboy", "g-and-w", "pokemon-mini", "vc", "e-reader-slash-card-e-reader"],
    mobile: ["android", "ios"]
  };
  var STATUSES = ["played", "playing", "backlog", "wishlist"];
  var SUBS = ["played", "completed", "retired", "shelved", "abandoned"];
  var FEATURES = [["genres", "g", 1], ["themes", "t", 1], ["modes", "m", 3], ["perspectives", "p", 0.5]];
  var BLEND = 0.6;
  var SUFFIX = /\s*[-:\u2013\u2014]?\s*(?:(?:game of the year|goty|definitive|deluxe|complete|enhanced|ultimate|gold|anniversary|special|standard)\s+)?(?:edition|goty|remastered)\s*$/i;

  function gameKey(title, year) {
    var t = String(title == null ? "" : title).replace(/[\u2122\u00ae\u00a9]/g, "").trim();
    while (SUFFIX.test(t) && t.replace(SUFFIX, "")) t = t.replace(SUFFIX, "");
    var clean = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return clean + "|" + (year == null ? "" : year);
  }

  function entryOf(o) {
    return {
      title: o.title == null ? "" : String(o.title),
      year: o.year == null || o.year === "" ? null : parseInt(o.year, 10),
      steam: o.steam == null ? null : o.steam,
      slug: o.slug == null ? null : String(o.slug),
      dbId: o.dbId != null ? o.dbId : o.rawg != null ? o.rawg : null,
      hours: o.hours == null ? null : +o.hours,
      lastPlayed: o.lastPlayed ? +o.lastPlayed : null,
      recent: o.recent ? +o.recent : 0,
      rating: o.rating == null ? null : +o.rating,
      loved: !!o.loved,
      played: !!o.played,
      owned: !!o.owned,
      wishlist: !!o.wishlist,
      skip: !!o.skip,
      status: STATUSES.indexOf(o.status) >= 0 ? o.status : null,
      sub: o.status === "played" && SUBS.indexOf(o.sub) >= 0 ? o.sub : null,
      icon: /^[0-9a-f]{40}$/.test(o.icon || "") ? o.icon : null
    };
  }

  function byTitle(a, b) {
    return a.title.localeCompare(b.title) || (a.steam || 0) - (b.steam || 0);
  }

  function listOf(body, key) {
    if (Array.isArray(body)) return body;
    if (body && body.response && Array.isArray(body.response[key])) return body.response[key];
    if (body && Array.isArray(body[key])) return body[key];
    return null;
  }

  function profileFromSteam(body, name) {
    var games = listOf(body, "games");
    if (!games) throw new Error("not-steam");
    var entries = games.filter(function (g) { return g && /^\d+$/.test(String(g.appid)); }).map(function (g) {
      var minutes = +g.playtime_forever || 0;
      return entryOf({ title: g.name, steam: +g.appid, hours: Math.round(minutes / 6) / 10, played: minutes > 120, owned: true, icon: g.img_icon_url, lastPlayed: +g.rtime_last_played || null, recent: Math.round((+g.playtime_2weeks || 0) / 6) / 10 });
    }).sort(byTitle);
    return { v: 1, name: name, source: "steam", entries: entries };
  }

  function addSteamWishlist(profile, body) {
    var items = listOf(body, "items");
    if (!items) throw new Error("not-steam");
    var entries = profile.entries.map(function (e) { return Object.assign({}, e); });
    var bySteam = new Map();
    entries.forEach(function (e) { if (e.steam != null) bySteam.set(e.steam, e); });
    items.forEach(function (it) {
      if (!it || it.appid == null) return;
      var id = +it.appid;
      if (!bySteam.has(id)) {
        var e = entryOf({ title: "", steam: id });
        bySteam.set(id, e);
        entries.push(e);
      }
      bySteam.get(id).wishlist = true;
    });
    return Object.assign({}, profile, { entries: entries.sort(byTitle) });
  }

  function profileFromBackloggd(body, name) {
    if (!body || body.app !== "play-together-backloggd" || !Array.isArray(body.games)) throw new Error("not-backloggd");
    var entries = body.games.filter(function (g) { return g && (g.title || g.slug); }).map(function (g) {
      return entryOf({
        title: g.title || g.slug,
        year: g.year,
        slug: g.slug,
        rating: g.rating > 0 ? Math.round(g.rating) / 2 : null,
        loved: g.liked,
        played: g.status === "played" || g.status === "playing",
        owned: g.status === "backlog",
        wishlist: g.status === "wishlist",
        status: g.status,
        sub: g.status === "played" ? g.sub || "played" : null
      });
    }).sort(byTitle);
    return { v: 1, name: name || body.user || "", source: "backloggd", entries: entries };
  }

  function backloggdSummary(profile) {
    var out = { user: profile.name, total: profile.entries.length, played: 0, playing: 0, backlog: 0, wishlist: 0, rated: 0, liked: 0 };
    profile.entries.forEach(function (e) {
      if (out[e.status] != null) out[e.status]++;
      if (e.rating != null) out.rated++;
      if (e.loved) out.liked++;
    });
    return out;
  }

  function steamInput(input) {
    var text = String(input == null ? "" : input).trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
    var m = /^(\d{17})$/.exec(text) || /steamcommunity\.com\/profiles\/(\d{17})/.exec(text);
    if (m) return { id: m[1] };
    m = /steamcommunity\.com\/id\/([A-Za-z0-9_-]{2,32})/.exec(text) || /^([A-Za-z0-9_-]{2,32})$/.exec(text);
    return m ? { vanity: m[1] } : null;
  }

  function steamSummary(profile) {
    var owned = profile.entries.filter(function (e) { return e.owned; });
    var top = owned.filter(function (e) { return e.hours > 0; }).sort(function (a, b) { return (b.lastPlayed || 0) - (a.lastPlayed || 0) || b.hours - a.hours; }).slice(0, 3);
    return { games: owned.length, wishlist: profile.entries.filter(function (e) { return e.wishlist; }).length, top: top.map(function (e) { return { title: e.title, hours: Math.round(e.hours), lastPlayed: e.lastPlayed }; }) };
  }

  function profileFromJson(body) {
    var p = body && body.app === "play-together" && body.profile;
    if (!p || !Array.isArray(p.entries)) throw new Error("not-play");
    var out = { v: 1, name: typeof p.name === "string" ? p.name.trim().slice(0, 30) : "", source: p.source || "json", entries: p.entries.filter(function (e) { return e && typeof e === "object"; }).map(function (e) { var x = entryOf(e); if (e.tried) x.tried = true; return x; }).sort(byTitle) };
    ["steamid", "avatar", "user"].forEach(function (k) { if (typeof p[k] === "string" && p[k]) out[k] = p[k]; });
    if (typeof p.added === "number") out.added = p.added;
    if (Array.isArray(p.sources)) out.sources = p.sources.filter(function (x) { return x && typeof x.type === "string"; });
    return out;
  }

  function sourcesOf(p) {
    if (p && Array.isArray(p.sources) && p.sources.length) return p.sources;
    if (!p) return [];
    if (p.source === "steam") return [{ type: "steam", steamid: p.steamid || null, name: p.name || "", avatar: p.avatar || null }];
    if (p.source === "backloggd") return [{ type: "backloggd", user: p.user || p.name || "" }];
    return [{ type: p.source || "json" }];
  }

  function sameSource(x, y) {
    return x.type === y.type && (x.type === "steam" ? x.steamid === y.steamid : x.type === "backloggd" ? String(x.user || "").toLowerCase() === String(y.user || "").toLowerCase() : true);
  }

  function mergeEntry(a, b) {
    var lead = b.status ? b : a.status ? a : null;
    var out = Object.assign({}, a, {
      title: a.title || b.title, year: a.year != null ? a.year : b.year, steam: a.steam != null ? a.steam : b.steam, slug: a.slug || b.slug,
      dbId: a.dbId != null ? a.dbId : b.dbId, hours: Math.max(a.hours || 0, b.hours || 0) || (a.hours != null ? a.hours : b.hours),
      icon: a.icon || b.icon || null, owned: a.owned || b.owned, wishlist: a.wishlist || b.wishlist, played: a.played || b.played,
      rating: b.rating != null ? b.rating : a.rating, loved: a.loved || b.loved
    });
    out.skip = out.dbId == null && (a.skip || b.skip);
    if (lead) {
      out.status = lead.status;
      out.sub = lead.sub;
      out.played = lead.status === "played" || lead.status === "playing" || (lead.status !== "wishlist" && (out.hours || 0) > 2);
      out.wishlist = lead.status === "wishlist";
      out.rating = lead.rating != null ? lead.rating : out.rating;
    }
    return out;
  }

  function mergeProfiles(base, add) {
    var entries = base.entries.map(function (e) { return Object.assign({}, e); });
    var index = new Map();
    var keys = function (e) {
      var k = [];
      if (e.dbId != null) k.push("db:" + e.dbId);
      if (e.steam != null) k.push("steam:" + e.steam);
      if (e.slug) k.push("slug:" + e.slug);
      if (e.title) k.push(gameKey(e.title, e.year), gameKey(e.title, null));
      return k;
    };
    var put = function (e, i) { keys(e).forEach(function (k) { if (!index.has(k)) index.set(k, i); }); };
    entries.forEach(put);
    add.entries.forEach(function (e) {
      var hit = keys(e).map(function (k) { return index.get(k); }).filter(function (i) { return i != null; })[0];
      if (hit == null) { entries.push(Object.assign({}, e)); put(e, entries.length - 1); return; }
      entries[hit] = mergeEntry(entries[hit], e);
      put(entries[hit], hit);
    });
    var sources = sourcesOf(base).slice();
    sourcesOf(add).forEach(function (src) {
      var i = sources.findIndex(function (x) { return sameSource(x, src); });
      if (i >= 0) sources[i] = Object.assign({}, sources[i], src);
      else sources.push(src);
    });
    var steam = sources.filter(function (x) { return x.type === "steam"; })[0];
    return Object.assign({}, base, { source: sources.length > 1 ? "mixed" : sources[0].type, sources: sources, steamid: steam ? steam.steamid : base.steamid || null, avatar: (steam && steam.avatar) || base.avatar || add.avatar || null, entries: entries.sort(byTitle) });
  }

  function hoursWeight(hours) {
    return Math.min(1, 0.6 + 0.4 * Math.log10(Math.max(1, hours)) / 3);
  }

  function recency(e, now) {
    if (e.recent > 0) return 1;
    if (!e.lastPlayed) return 1;
    var years = Math.max(0, (now / 1000 - e.lastPlayed) / 31557600);
    return Math.pow(0.5, years / 1.5);
  }

  function fond(e) {
    return !!(e.loved || e.more || e.status === "playing" || e.sub === "completed");
  }

  function disliked(e) {
    return !e.more && (e.sub === "abandoned" || (e.rating != null && e.rating <= 2));
  }

  function seedOf(e, byHours, now) {
    var by = e.more ? "more" : e.rating != null ? "rating" : byHours ? "hours" : fond(e) ? "loved" : "hours";
    var w = by === "rating" ? e.rating / 5 : by === "more" ? 1 : by === "loved" ? 0.8 : hoursWeight(e.hours || 0) * recency(e, now || Date.now());
    if (by === "hours" && fond(e)) w = Math.max(w, 0.8);
    return Object.assign({}, e, { weight: Math.round(w * 1000) / 1000, by: by });
  }

  function byWeight(a, b) {
    return b.weight - a.weight || (b.at || 0) - (a.at || 0) || a.title.localeCompare(b.title);
  }

  function seedsFor(entries, now, limit) {
    now = now || Date.now();
    limit = limit || 40;
    var pool = entries.filter(function (e) { return !e.skip && !e.no && !disliked(e); });
    var played = function (e) { return hoursWeight(e.hours) * recency(e, now); };
    var top = new Set(pool.filter(function (e) { return e.hours >= 5; }).sort(function (a, b) { return played(b) - played(a) || b.hours - a.hours; }).slice(0, 15));
    var loved = pool.filter(function (e) { return e.rating >= 4 || fond(e) || top.has(e); }).map(function (e) { return seedOf(e, top.has(e), now); }).sort(byWeight);
    if (loved.length >= 5) return loved.slice(0, limit);
    return pool.filter(function (e) { return e.rating != null || fond(e) || e.hours > 0; }).map(function (e) { return seedOf(e, e.rating == null && !fond(e), now); }).sort(byWeight).slice(0, 10);
  }

  function keysOf(e) {
    var keys = [];
    if (e.title) keys.push(gameKey(e.title, e.year));
    if (e.steam != null) keys.push("steam:" + e.steam);
    if (e.dbId != null) keys.push("db:" + e.dbId);
    if (e.slug) keys.push("slug:" + e.slug);
    return keys;
  }

  function playedKeys(entries) {
    var keys = new Set();
    entries.forEach(function (e) { if (e.played) keysOf(e).forEach(function (k) { keys.add(k); }); });
    return keys;
  }

  function excluded(g, exclude) {
    if (exclude.has("db:" + g.id) || (g.slug && exclude.has("slug:" + g.slug))) return true;
    if ((g.family || []).some(function (id) { return exclude.has("db:" + id); })) return true;
    if (!g.title) return false;
    var years = g.year == null ? [null] : [g.year, g.year - 1, g.year + 1, null];
    return years.some(function (y) { return exclude.has(gameKey(g.title, y)); });
  }

  function excludeFor(a, b) {
    var keys = new Set();
    a.concat(b || []).forEach(function (e) {
      if (e.played || e.skip || e.no || disliked(e)) keysOf(e).forEach(function (k) { keys.add(k); });
    });
    return keys;
  }

  function negativesFor(entries) {
    var seen = new Set();
    return entries.filter(function (e) {
      if (e.dbId == null || !disliked(e) || seen.has(e.dbId)) return false;
      seen.add(e.dbId);
      return true;
    }).map(function (e) {
      return { dbId: e.dbId, title: e.title, weight: e.rating != null ? Math.round((1 - e.rating / 5) * 1000) / 1000 : 0.8, by: "against" };
    });
  }

  function statusOf(e) {
    var status = e.status || (e.played ? "played" : e.wishlist ? "wishlist" : e.owned ? "backlog" : null);
    return { status: status, sub: status === "played" ? e.sub || "played" : null, rating: e.rating == null ? null : e.rating, liked: !!e.loved };
  }

  function effectOf(r) {
    r = r || {};
    var status = r.status || null;
    var played = status === "played" || status === "playing";
    var fondOf = r.liked || status === "playing" || r.sub === "completed";
    var against = !r.more && (r.sub === "abandoned" || (r.rating != null && r.rating <= 2));
    var weight = 0;
    if (!against && !r.no) {
      if (r.more) weight = 1;
      else if (r.rating != null && (r.rating >= 4 || fondOf)) weight = r.rating / 5;
      else if (r.rating == null && fondOf) weight = 0.8;
    }
    return { seed: weight, exclude: played || !!r.no, boost: !played && !r.no && (status === "backlog" || status === "wishlist"), against: against };
  }

  function logEntry(e, r, pick) {
    var status = STATUSES.indexOf(r.status) >= 0 ? r.status : null;
    return Object.assign(e, {
      status: status, sub: status === "played" ? (SUBS.indexOf(r.sub) >= 0 ? r.sub : "played") : null,
      rating: r.rating == null ? null : +r.rating, loved: !!r.liked, more: !!r.more, no: !!r.no,
      played: status === "played" || status === "playing", owned: status === "backlog", wishlist: status === "wishlist", pick: !!pick
    });
  }

  function withLog(entries, log, extras) {
    log = log || {};
    var used = new Set();
    var out = entries.map(function (e) {
      var r = e.dbId != null ? log[e.dbId] : null;
      if (!r) return e;
      used.add(String(e.dbId));
      return logEntry(Object.assign({}, e), r);
    });
    if (extras) Object.keys(log).forEach(function (id) {
      if (used.has(id)) return;
      var r = log[id];
      out.push(Object.assign(logEntry(entryOf({ title: r.title, year: r.year, slug: r.slug, dbId: +id }), r, true), { at: +r.at || 0 }));
    });
    return out;
  }

  function library(sides, log) {
    var items = new Map();
    (sides || []).forEach(function (side, i) {
      ((side && side.entries) || []).forEach(function (e) {
        var s = statusOf(e);
        if (!s.status) return;
        var key = e.dbId != null ? "db:" + e.dbId : e.steam != null ? "steam:" + e.steam : "t:" + gameKey(e.title, e.year);
        var have = items.get(key);
        if (have) {
          if (have.sides.indexOf(i) < 0) have.sides.push(i);
          if (e.hours > (have.hours || 0)) have.hours = e.hours;
          return;
        }
        items.set(key, Object.assign({ key: key, dbId: e.dbId, title: e.title, year: e.year, steam: e.steam, slug: e.slug, icon: e.icon || null, hours: e.hours, cover: null, at: side.added || 0, sides: [i], logged: false, more: false, no: false, missed: e.dbId == null && !!(e.skip || e.tried) }, s));
      });
    });
    Object.keys(log || {}).forEach(function (id) {
      var r = log[id], key = "db:" + id, was = items.get(key) || { sides: [], hours: null, steam: null, icon: null, at: 0 };
      var e = logEntry({}, r);
      items.set(key, Object.assign({}, was, { key: key, dbId: +id, title: r.title || was.title || "", year: r.year != null ? r.year : was.year, slug: r.slug || was.slug || null, cover: r.cover || was.cover || null, steam: was.steam != null ? was.steam : r.steam || null, at: r.at || was.at, logged: true,
        status: e.status, sub: e.sub, rating: e.rating, liked: e.loved, more: e.more, no: e.no }));
    });
    return Array.from(items.values());
  }

  function shelfOf(item) {
    var s = item.no ? "no" : item.status || (!item.itch && item.rating != null ? "played" : null);
    return s === "backlog" ? "wishlist" : s;
  }

  function shelves(items) {
    var out = { playing: [], wishlist: [], played: [], more: [], no: [] };
    items.forEach(function (it) { var s = shelfOf(it); if (out[s]) out[s].push(it); if (!it.no && (it.more || it.liked || it.loved)) out.more.push(it); });
    return out;
  }

  function libraryView(items, q, sort) {
    var text = String(q || "").trim().toLowerCase();
    var out = text ? items.filter(function (it) { return String(it.title || "").toLowerCase().indexOf(text) >= 0; }) : items.slice();
    var name = function (x, y) { return (x.title ? 0 : 1) - (y.title ? 0 : 1) || String(x.title || "").localeCompare(String(y.title || "")); };
    var num = function (k) { return function (x, y) { return (y[k] == null ? -1 : y[k]) - (x[k] == null ? -1 : x[k]) || name(x, y); }; };
    return out.sort(sort === "hours" ? num("hours") : sort === "rating" ? num("rating") : sort === "recent" ? num("at") : name);
  }

  function modesOf(game) {
    var out = { online: false, local: false, pvp: false };
    ((game && game.tags) || []).forEach(function (t) { var m = TAG_MODES[t && t.slug != null ? t.slug : t]; if (m) out[m] = true; });
    return out;
  }

  function featuresOf(g) {
    var out = [];
    FEATURES.forEach(function (f) { (g[f[0]] || []).forEach(function (name) { out.push([f[1] + ":" + name, f[2]]); }); });
    return out;
  }

  function tasteWeight(e, now) {
    if (e.skip || e.no) return 0;
    var w = e.more ? 1 : e.rating != null ? (e.rating <= 2 ? e.rating / 5 - 1 : e.rating / 5) : e.sub === "abandoned" ? -0.6 : e.played ? hoursWeight(e.hours || 0) * recency(e, now) : 0;
    return w > 0 && e.loved ? w + 0.8 : w;
  }

  function tasteProfile(entries, features, now) {
    now = now || Date.now();
    var v = new Map(), df = new Map(), seen = new Set(), n = 0, sum = 0;
    (entries || []).forEach(function (e) {
      var f = e.dbId != null && !seen.has(e.dbId) && features.get(e.dbId);
      var w = f ? tasteWeight(e, now) : 0;
      if (!w) return;
      seen.add(e.dbId);
      var x = featuresOf(f), len = Math.sqrt(x.reduce(function (s, y) { return s + y[1] * y[1]; }, 0));
      if (!len) return;
      n++;
      x.forEach(function (y) { v.set(y[0], (v.get(y[0]) || 0) + w * y[1] / len); df.set(y[0], (df.get(y[0]) || 0) + 1); });
    });
    v.forEach(function (x) { sum += x * x; });
    sum = Math.sqrt(sum) || 1;
    v.forEach(function (x, k) { v.set(k, x / sum); });
    var top = Array.from(v.keys()).filter(function (k) { return /^[gtm]:/.test(k) && v.get(k) > 0 && k !== "m:Single player"; }).map(function (k) {
      return { key: k, name: k.slice(2), w: v.get(k) * Math.log(1 + n / df.get(k)) };
    }).sort(function (a, b) { return b.w - a.w || a.name.localeCompare(b.name); });
    return { v: v, games: n, top: top.map(function (t) { return t.name; }) };
  }

  function tasteSummary(profile) {
    return profile && profile.top ? profile.top.slice(0, 6) : [];
  }

  function score(input) {
    var games = input.games || new Map();
    var similar = input.similar || new Map();
    var exclude = input.exclude || new Set();
    var own = input.own || {};
    var dislikes = input.dislikes || {};
    var seedsA = input.seedsA || [], seedsB = input.seedsB || [], negatives = input.negatives || [];
    var blend = input.blend == null ? BLEND : input.blend;
    var minRating = input.minRating == null ? 65 : input.minRating, minCount = input.minCount == null ? 30 : input.minCount;
    var has = function (k, id) { return !!(own[k] && own[k].has(id)); };
    var seedIds = new Set(seedsA.concat(seedsB).map(function (s) { return s.dbId; }));
    var df = new Map();
    games.forEach(function (g) {
      new Set(featuresOf(g).map(function (f) { return f[0]; })).forEach(function (k) { df.set(k, (df.get(k) || 0) + 1); });
    });
    function idf(k) { return Math.log(games.size / (df.get(k) || 1)); }
    function vec(g) {
      var v = new Map(), sum = 0;
      featuresOf(g).forEach(function (f) { v.set(f[0], f[1] * idf(f[0])); });
      v.forEach(function (x) { sum += x * x; });
      return { v: v, len: Math.sqrt(sum) || 1 };
    }
    function tasteVec(p) {
      if (!p || !p.v || !p.v.size) return null;
      var v = new Map(), sum = 0;
      p.v.forEach(function (x, k) { v.set(k, x * idf(k)); sum += x * x * idf(k) * idf(k); });
      return { v: v, len: Math.sqrt(sum) || 1 };
    }
    function cos(a, b) {
      var s = 0;
      a.v.forEach(function (x, k) { if (b.v.has(k)) s += x * b.v.get(k); });
      return s / a.len / b.len;
    }
    function sideOf(seeds) {
      return seeds.filter(function (s) { return games.has(s.dbId); }).map(function (s) {
        return { seed: s, vec: vec(games.get(s.dbId)), w: s.weight == null ? 1 : s.weight };
      });
    }
    function fit(v, side, taste) {
      var m = side.map(function (x) { return { seed: x.seed, s: cos(v, x.vec) * x.w }; }).filter(function (x) { return x.s > 0; }).sort(function (x, y) { return y.s - x.s; });
      var near = m.length ? 0.7 * m[0].s + 0.3 * (m[1] ? m[1].s : 0) : 0;
      return { fit: taste ? blend * Math.max(0, cos(v, taste)) + (1 - blend) * near : near, from: m.slice(0, 2).map(function (x) { return x.seed; }) };
    }
    function blocked(g) { return excluded(g, exclude); }
    var A = sideOf(seedsA), B = sideOf(seedsB), N = sideOf(negatives), TA = tasteVec(input.tasteA), TB = tasteVec(input.tasteB);
    var hasA = A.length > 0 || !!TA, hasB = B.length > 0 || !!TB;
    var negIds = new Set(negatives.map(function (s) { return s.dbId; }));
    var simCount = new Map();
    seedIds.forEach(function (sid) { (similar.get(sid) || []).forEach(function (id) { simCount.set(id, (simCount.get(id) || 0) + 1); }); });
    var rows = [];
    games.forEach(function (g, id) {
      if (seedIds.has(id) || negIds.has(id) || blocked(g)) return;
      if ((dislikes.ids && dislikes.ids.has(id)) || (dislikes.series && g.collection && dislikes.series.has(g.collection.id))) return;
      var ownedBy = [], wishBy = [];
      if (has("a", id)) ownedBy.push("a");
      if (has("b", id)) ownedBy.push("b");
      if (has("wishA", id)) wishBy.push("a");
      if (has("wishB", id)) wishBy.push("b");
      var mine = ownedBy.length > 0 || wishBy.length > 0;
      if (!mine && ((g.rating || 0) < minRating || (g.ratingCount || 0) < minCount)) return;
      var v = vec(g), a = fit(v, A, TA), b = fit(v, B, TB);
      var pair = hasA && hasB ? Math.min(a.fit, b.fit) : hasA ? a.fit : b.fit;
      var conf = 0.6 + 0.4 * Math.min(1, Math.log10(Math.max(1, g.ratingCount || 0)) / 3);
      var against = 0;
      N.forEach(function (x) { against = Math.max(against, cos(v, x.vec) * x.w); });
      var total = pair * conf * (1 + 0.1 * Math.min(10, simCount.get(id) || 0)) * (1 - 0.25 * Math.min(1, against));
      if (!(total > 0) && !mine) return;
      rows.push(Object.assign({}, g, { fitA: a.fit, fitB: b.fit, total: total, both: a.fit > 0 && b.fit > 0, fromA: a.from, fromB: b.from, ownedBy: ownedBy, wishBy: wishBy }));
    });
    return rows.sort(function (x, y) { return y.total - x.total || (y.ratingCount || 0) - (x.ratingCount || 0) || (x.id > y.id ? 1 : x.id < y.id ? -1 : 0); });
  }

  function collapseSeries(rows) {
    var kept = new Map();
    var out = [];
    rows.forEach(function (r) {
      var id = r.collection ? r.collection.id : null;
      if (id == null) { out.push(r); return; }
      if (kept.has(id)) { kept.get(id).series++; return; }
      var c = Object.assign({}, r, { series: 0 });
      kept.set(id, c);
      out.push(c);
    });
    return out;
  }

  function topSeed(r) {
    var a = (r.fromA || [])[0], b = (r.fromB || [])[0];
    var s = (r.fitB > r.fitA ? b : a) || a || b;
    return s ? s.dbId : null;
  }

  function capPerSeed(rows, cap, window) {
    cap = cap == null ? 3 : cap;
    window = window == null ? 20 : window;
    var out = [], later = [], count = new Map(), i = 0;
    for (; i < rows.length && out.length < window; i++) {
      var k = topSeed(rows[i]);
      if (k != null && (count.get(k) || 0) >= cap) { later.push(rows[i]); continue; }
      if (k != null) count.set(k, (count.get(k) || 0) + 1);
      out.push(rows[i]);
    }
    return out.concat(later, rows.slice(i));
  }

  function stars(rating) {
    return (Math.round(rating * 2) / 2) + "\u2605";
  }

  function reason(row, nameA, nameB) {
    var a = (row.fromA || [])[0], b = (row.fromB || [])[0];
    if (a && b && a.dbId !== b.dbId) return "like " + a.title + " + " + b.title;
    if (a || b) return "like " + (a || b).title;
    if (row.fitA > 0 || row.fitB > 0) return "fits your taste";
    var ownA = (row.ownedBy || []).indexOf("a") >= 0, ownB = (row.ownedBy || []).indexOf("b") >= 0;
    if (ownA && ownB) return "you both own it";
    if (ownA || ownB) return (ownA ? nameA : nameB) + " owns it";
    var wishA = (row.wishBy || []).indexOf("a") >= 0, wishB = (row.wishBy || []).indexOf("b") >= 0;
    if (wishA || wishB) return (wishA ? nameA : nameB) + " wants it";
    return "";
  }

  function tagsOf(r) {
    var m = modesOf(r);
    var out = ["online", "local", "pvp"].filter(function (k) { return m[k]; }).map(function (k) { return "mode:" + k; });
    if (!out.length || (r.modes || []).indexOf("Single player") >= 0) out.unshift("mode:single");
    [["genre", "genres"], ["theme", "themes"], ["view", "perspectives"]].forEach(function (k) { (r[k[1]] || []).forEach(function (n) { out.push(k[0] + ":" + n); }); });
    return out;
  }

  function applyFilters(rows, f) {
    f = f || {};
    var slugs = null;
    if ((f.platforms && f.platforms.size) || (f.slugs && f.slugs.size)) {
      slugs = new Set();
      (f.platforms || new Set()).forEach(function (k) { (PLATFORMS[k] || []).forEach(function (s) { slugs.add(s); }); });
      (f.slugs || new Set()).forEach(function (s) { slugs.add(s); });
    }
    var out = rows.filter(function (r) {
      if (slugs && !(r.platforms || []).some(function (p) { return slugs.has(p); })) return false;
      if ((f.tags && f.tags.size) || (f.noTags && f.noTags.size)) {
        var have = new Set(tagsOf(r));
        if (f.tags && Array.from(f.tags).some(function (t) { return !have.has(t); })) return false;
        if (f.noTags && Array.from(f.noTags).some(function (t) { return have.has(t); })) return false;
      }
      if (f.steamTags && f.steamTags.size && Array.from(f.steamTags).some(function (t) { return (r.stags || []).indexOf(t) < 0; })) return false;
      if (f.sale || f.minDiscount || f.priceMin != null || f.priceMax != null) {
        var p = r.price;
        if (!p) return false;
        var cost = p.free ? 0 : (p.final || 0) / 100;
        if (f.sale && !(p.discount > 0)) return false;
        if (f.minDiscount && !((p.discount || 0) >= f.minDiscount)) return false;
        if (f.priceMin != null && cost < f.priceMin) return false;
        if (f.priceMax != null && cost > f.priceMax) return false;
      }
      if (f.hideAi && r.ai) return false;
      if (f.hideOwned && r.ownedBy && r.ownedBy.length) return false;
      if (f.hideWish && r.wishBy && r.wishBy.length) return false;
      if (f.yearMin != null && (r.year == null || r.year < f.yearMin)) return false;
      if (f.yearMax != null && (r.year == null || r.year > f.yearMax)) return false;
      return true;
    });
    var field = f.sort === "rating" ? "rating" : f.sort === "year" ? "year" : f.fits === "a" ? "fitA" : f.fits === "b" ? "fitB" : null;
    if (!field) return out;
    var paged = field === "fitA" || field === "fitB";
    return out.slice().sort(function (x, y) {
      if (paged && (x.page || 0) !== (y.page || 0)) return (x.page || 0) - (y.page || 0);
      var a = x[field], b = y[field];
      if (a == null && b == null) return (y.total || 0) - (x.total || 0);
      if (a == null) return 1;
      if (b == null) return -1;
      return b - a || (y.total || 0) - (x.total || 0);
    });
  }

  function freeze(kept, rows, idOf) {
    var ids = new Set(kept.map(idOf));
    var changed = kept.some(function (r, i) { return !rows[i] || idOf(rows[i]) !== idOf(r); });
    return { rows: kept.concat(rows.filter(function (r) { return !ids.has(idOf(r)); })), changed: changed };
  }

  function span(a, b, lo, hi) {
    var fix = function (v) { return typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : null; };
    a = fix(a);
    b = fix(b);
    return a != null && b != null && a > b ? [b, a] : [a, b];
  }

  function freeName(taken, base) {
    base = String(base || "").trim().slice(0, 27) || "Friend";
    var name = base;
    for (var n = 2; taken.indexOf(name) >= 0; n++) name = base + " " + n;
    return name;
  }

  function compact(n) {
    return n < 1000 ? String(n) : n < 10000 ? (Math.floor(n / 100) / 10) + "k" : Math.floor(n / 1000) + "k";
  }

  function platformGroup(p) {
    if (["Nintendo", "PlayStation", "Xbox", "Sega"].indexOf(p.family) >= 0) return p.family;
    if (["win", "mac", "linux", "dos"].indexOf(p.slug) >= 0 || p.family === "Linux") return "PC, Mac and Linux";
    if (["android", "ios", "windows-mobile", "winphone"].indexOf(p.slug) >= 0 || /mobile|phone|blackberry|palm os/i.test(p.name)) return "Mobile";
    return "Other";
  }

  function wheel(rows) {
    var top = rows.slice(0, 8);
    var weighted = top.every(function (r) { return r.total > 0; });
    var sum = weighted ? top.reduce(function (s, r) { return s + r.total; }, 0) : 0;
    var at = 0;
    return top.map(function (r, i) {
      var share = sum > 0 ? (r.total || 0) / sum : 1 / top.length;
      var from = at;
      at = i === top.length - 1 ? 2 * Math.PI : at + share * 2 * Math.PI;
      return { id: r.id, title: r.title, from: from, to: at };
    });
  }

  function pickAt(slices, angle) {
    var a = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    for (var i = 0; i < slices.length; i++) {
      if (a >= slices[i].from && a < slices[i].to) return slices[i].id;
    }
    return slices.length ? slices[slices.length - 1].id : null;
  }

  function hitRate(rankFn, heldOut, k) {
    var ranks = heldOut.map(function (id) { var r = rankFn(id); return r == null ? null : r; });
    var at = function (n) { return heldOut.length ? ranks.filter(function (r) { return r != null && r <= n; }).length / heldOut.length : 0; };
    var out = { at10: at(10), at20: at(20), ranks: ranks };
    if (k != null) out.atK = at(k);
    return out;
  }

  var api = {
    PLATFORMS: PLATFORMS,
    STATUSES: STATUSES,
    SUBS: SUBS,
    gameKey: gameKey,
    entryOf: entryOf,
    profileFromSteam: profileFromSteam,
    addSteamWishlist: addSteamWishlist,
    profileFromBackloggd: profileFromBackloggd,
    profileFromJson: profileFromJson,
    backloggdSummary: backloggdSummary,
    sourcesOf: sourcesOf,
    mergeProfiles: mergeProfiles,
    steamInput: steamInput,
    steamSummary: steamSummary,
    seedsFor: seedsFor,
    tasteProfile: tasteProfile,
    tasteSummary: tasteSummary,
    keysOf: keysOf,
    playedKeys: playedKeys,
    excludeFor: excludeFor,
    excluded: excluded,
    negativesFor: negativesFor,
    statusOf: statusOf,
    effectOf: effectOf,
    withLog: withLog,
    library: library,
    shelfOf: shelfOf,
    shelves: shelves,
    libraryView: libraryView,
    modesOf: modesOf,
    score: score,
    collapseSeries: collapseSeries,
    capPerSeed: capPerSeed,
    stars: stars,
    reason: reason,
    applyFilters: applyFilters,
    freeze: freeze,
    tagsOf: tagsOf,
    platformGroup: platformGroup,
    wheel: wheel,
    pickAt: pickAt,
    span: span,
    freeName: freeName,
    compact: compact,
    hitRate: hitRate
  };
  window.PlayCore = api;
})();
