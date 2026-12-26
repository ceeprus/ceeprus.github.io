(function () {
  var BASE = "https://api.themoviedb.org/3";
  var IMG = "https://image.tmdb.org/t/p/";
  var DAY = 86400000;
  var LANGS = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "language" }) : null;
  var langCodes = new Map();

  function DbError(kind, status) {
    var error = new Error("tmdb-" + kind);
    error.kind = kind;
    error.status = status || 0;
    return error;
  }

  function yearOf(date) {
    var y = parseInt(String(date || "").slice(0, 4), 10);
    return isNaN(y) ? null : y;
  }

  function langName(code) {
    if (!code || code === "xx") return null;
    var name = code;
    try { name = LANGS ? LANGS.of(code) || code : code; } catch (e) { name = code; }
    langCodes.set(name, code);
    return name;
  }

  function norm(title) {
    return String(title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  }

  var TAIL = /[\s:\-–~]*(?:\(?(?:season|part|cour)\s*\d+\)?|\d+(?:st|nd|rd|th)\s+season|(?:second|third|final|new)\s+season(?:\s+part\s*\d+)?|\(?(?:ova|oad|ona|specials?|movie|tv)\)?|(?:ii+|\d+))\s*$/i;

  function baseTitle(title) {
    var t = String(title || "").trim(), prev;
    do { prev = t; t = t.replace(TAIL, "").trim(); } while (t !== prev && t);
    return t || String(title || "").trim();
  }

  function create(opts) {
    var key = opts.key;
    var kind = opts.kind === "tv" ? "tv" : "movie";
    var fetchFn = opts.fetch;
    var store = opts.store;
    var now = opts.now || Date.now;
    var wait = opts.wait || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var active = 0;
    var queue = [];
    var genreMap = null;
    var pre = kind === "tv" ? "tv/" : "";

    function slot() {
      if (active < 6) { active++; return Promise.resolve(); }
      return new Promise(function (resolve) { queue.push(resolve); });
    }

    function release() {
      var next = queue.shift();
      if (next) next(); else active--;
    }

    function send(url, retried) {
      return fetchFn(url).then(function (res) {
        if (res.status === 401) throw DbError("key", 401);
        if (res.status === 429) {
          if (retried) throw DbError("rate", 429);
          var after = parseFloat(res.headers.get("retry-after"));
          return wait(Math.min(isNaN(after) ? 1000 : after * 1000, 10000)).then(function () { return send(url, true); });
        }
        if (!res.ok) throw DbError("http", res.status);
        return res.json();
      }, function (error) {
        if (error && error.kind) throw error;
        throw DbError("offline");
      });
    }

    function get(path, params) {
      if (!key) return Promise.reject(DbError("key"));
      var url = BASE + path + "?" + new URLSearchParams(Object.assign({ api_key: key, language: "en-US" }, params || {})).toString();
      return slot().then(function () {
        return send(url, false).then(function (body) { release(); return body; }, function (error) { release(); throw error; });
      });
    }

    function cached(name, ttl, load, ok) {
      var k = pre + name;
      return store.get(k).catch(function () { return null; }).then(function (hit) {
        if (hit && (ttl == null || now() - hit.t < ttl) && (!ok || ok(hit.v))) return hit.v;
        return load().then(function (value) {
          return store.set(k, { t: now(), v: value }).catch(function () {}).then(function () { return value; });
        });
      });
    }

    function genreList() {
      if (genreMap) return Promise.resolve(genreMap);
      return cached("g:list", 30 * DAY, function () {
        return get("/genre/" + kind + "/list").then(function (body) { return (body.genres || []).map(function (g) { return [g.id, g.name]; }); });
      }, Array.isArray).then(function (list) { genreMap = new Map(list); return genreMap; }, function () { return new Map(); });
    }

    function toRow(r, names) {
      var genres = r.genres ? r.genres.map(function (g) { return g.name; }) : (r.genre_ids || []).map(function (g) { return names.get(g); }).filter(Boolean);
      var lang = r.original_language || null;
      var anime = lang === "ja" && (r.genres ? r.genres.some(function (g) { return g.id === 16; }) : (r.genre_ids || []).indexOf(16) >= 0);
      if (anime) genres = genres.concat("Anime");
      var ln = langName(lang);
      var title = kind === "tv" ? r.name : r.title;
      var original = kind === "tv" ? r.original_name : r.original_title;
      return {
        id: r.id, title: title || original || "", originalTitle: original || "", year: yearOf(kind === "tv" ? r.first_air_date : r.release_date),
        genres: genres, themes: ln ? [ln] : [], modes: lang ? ["L" + lang] : [], perspectives: [], tags: [], platforms: [], lang: lang,
        cover: r.poster_path ? IMG + "w342" + r.poster_path : null,
        rating: Math.round((r.vote_average || 0) * 10), ratingCount: r.vote_count || 0, collection: null, family: []
      };
    }

    function rows(list) {
      return genreList().then(function (names) { return (list || []).map(function (r) { return toRow(r, names); }); });
    }

    function search(query) {
      return get("/search/" + kind, { query: query, include_adult: "false" }).then(function (body) { return rows(body.results); });
    }

    function best(list, title, year) {
      var n = norm(title);
      var near = function (g) { return year != null && g.year != null && Math.abs(g.year - year) <= 1; };
      var same = list.filter(function (g) { return norm(g.title) === n || norm(g.originalTitle) === n; });
      var pool = year != null ? same.filter(near) : same;
      if (!pool.length && year != null) pool = list.filter(function (g) { return g.year === year; });
      if (!pool.length && year == null) pool = same;
      pool.sort(function (x, y) { return y.ratingCount - x.ratingCount; });
      return pool[0] ? pool[0].id : null;
    }

    function exact(title, year) {
      var params = { query: title, include_adult: "false" };
      if (year != null) params[kind === "tv" ? "first_air_date_year" : "year"] = String(year);
      return get("/search/" + kind, params).then(function (body) { return rows(body.results); }).then(function (list) {
        var id = best(list, title, year);
        if (id != null || year == null) return id;
        return search(title).then(function (all) { return best(all, title, year); });
      });
    }

    function earlier(title, year) {
      var n = norm(title);
      return search(title).then(function (all) {
        var pool = all.filter(function (g) { return (norm(g.title) === n || norm(g.originalTitle) === n) && (year == null || g.year == null || g.year <= year + 1); });
        pool.sort(function (x, y) { return y.ratingCount - x.ratingCount; });
        return pool[0] ? pool[0].id : null;
      });
    }

    function match(title, year, alt) {
      var names = [title].concat(alt || []).filter(function (t, i, a) { return t && norm(t) && a.indexOf(t) === i; });
      return cached("m2:" + norm(title) + "|" + (year == null ? "" : year), null, function () {
        var steps = names.map(function (t) { return function () { return exact(t, year); }; });
        var tried = new Set(names.map(norm));
        var later = function (b) { if (norm(b) && !tried.has(norm(b))) { tried.add(norm(b)); steps.push(function () { return earlier(b, year); }); } };
        names.forEach(function (t) { later(baseTitle(t)); });
        names.forEach(function (t) { var head = t.split(/:\s|\s[-–]\s/)[0]; if (head !== t && head.length > 2) later(baseTitle(head)); });
        var go = function (i) { return i >= steps.length ? Promise.resolve(null) : steps[i]().then(function (id) { return id != null ? id : go(i + 1); }); };
        return go(0);
      });
    }

    function mediaOf(m) {
      var vids = ((m.videos && m.videos.results) || []).filter(function (v) { return v.site === "YouTube" && /Trailer|Teaser/.test(v.type); });
      vids.sort(function (a, b) { return (b.type === "Trailer") - (a.type === "Trailer") || (b.official === true) - (a.official === true); });
      var shots = ((m.images && m.images.backdrops) || []).slice(0, 10).map(function (b) { return IMG + "w780" + b.file_path; });
      return { videos: vids.slice(0, 1).map(function (v) { return { id: v.key, name: "Trailer" }; }), screenshots: shots, artworks: [] };
    }

    function full(id) {
      return cached("d2:" + id, 30 * DAY, function () {
        return get("/" + kind + "/" + id, { append_to_response: "recommendations,similar,keywords,videos,images,credits,external_ids", include_image_language: "en,null" }).then(function (m) {
          return genreList().then(function (names) {
            var row = toRow(m, names);
            var crew = (m.credits && m.credits.crew) || [];
            var by = kind === "tv" ? (m.created_by || []).map(function (c) { return c.name; }) : crew.filter(function (c) { return c.job === "Director"; }).map(function (c) { return c.name; });
            var kw = ((m.keywords && (m.keywords.keywords || m.keywords.results)) || []).map(function (k) { return k.name; });
            var rel = function (list, n) { return ((list && list.results) || []).slice(0, n).map(function (r) { return toRow(r, names); }); };
            return Object.assign(row, {
              description: String(m.overview || "").trim(),
              runtime: kind === "tv" ? (m.episode_run_time || [])[0] || null : m.runtime || null,
              seasons: kind === "tv" ? m.number_of_seasons || null : null,
              people: by.slice(0, 2), cast: ((m.credits && m.credits.cast) || []).slice(0, 4).map(function (c) { return c.name; }),
              keywords: kw.slice(0, 30), imdb: (m.external_ids && m.external_ids.imdb_id) || m.imdb_id || null,
              collection: m.belongs_to_collection ? { id: m.belongs_to_collection.id, name: m.belongs_to_collection.name || "" } : null,
              media: mediaOf(m), recs: rel(m.recommendations, 20), sims: rel(m.similar, 12)
            });
          });
        });
      }, function (v) { return !!v && typeof v === "object" && v.id != null && Array.isArray(v.recs); });
    }

    function details(id) {
      return full(id).then(function (g) {
        var out = Object.assign({}, g);
        delete out.recs;
        delete out.sims;
        return out;
      });
    }

    function lookup(list) {
      var out = new Map();
      return Promise.all(list.map(function (id) { return details(id).then(function (g) { out.set(id, g); }, function () {}); })).then(function () { return out; });
    }

    function features(list) {
      var out = new Map();
      return Promise.all(list.map(function (id) {
        return details(id).then(function (g) { out.set(id, { genres: g.genres, themes: g.themes, modes: ["r" + g.id].concat(g.lang ? ["L" + g.lang] : []), perspectives: [], collection: g.collection ? g.collection.id : null, family: [] }); }, function () {});
      })).then(function () { return out; });
    }

    function candidates(seedIds, extraIds) {
      var games = new Map(), similar = new Map();
      var all = seedIds.concat(extraIds.filter(function (id) { return seedIds.indexOf(id) < 0; }));
      var failed = null;
      return Promise.all(all.map(function (id) { return full(id).catch(function (e) { failed = failed || e; return null; }); })).then(function (list) {
        if (!list.some(Boolean) && failed) throw failed;
        list.forEach(function (g, i) {
          if (!g) return;
          var id = all[i];
          var self = Object.assign({}, g, { modes: ["r" + id].concat(g.lang ? ["L" + g.lang] : []) });
          delete self.recs;
          delete self.sims;
          games.set(id, self);
          if (seedIds.indexOf(id) < 0) return;
          var ids = [];
          g.recs.concat(g.sims).forEach(function (r) {
            if (r.id === id) return;
            ids.push(r.id);
            var c = games.get(r.id);
            if (!c) { c = Object.assign({}, r, { modes: r.modes.slice() }); games.set(r.id, c); }
            var link = "r" + id;
            if (c.modes.indexOf(link) < 0) c.modes.push(link);
          });
          similar.set(id, ids);
        });
        return { games: games, similar: similar };
      });
    }

    function discover(params, page) {
      var need = String(params.need || "").split("|").filter(Boolean);
      var not = String(params.not || "").split("|").filter(Boolean);
      return cached("v:" + JSON.stringify(params) + ":" + page, DAY, function () {
        return genreList().then(function (names) {
          var ids = new Map(Array.from(names).map(function (x) { return [x[1], x[0]]; }));
          var q = { include_adult: "false", page: String(page), sort_by: "popularity.desc", "vote_count.gte": kind === "tv" ? "20" : "50" };
          var inc = [], exc = [];
          need.forEach(function (t) {
            var n = t.slice(t.indexOf(":") + 1);
            if (n === "Anime") { inc.push(16); q.with_original_language = "ja"; }
            else if (/^genre:/.test(t) && ids.has(n)) inc.push(ids.get(n));
            else if (/^theme:/.test(t) && langCodes.has(n)) q.with_original_language = langCodes.get(n);
          });
          not.forEach(function (t) {
            var n = t.slice(t.indexOf(":") + 1);
            if (n === "Anime") exc.push(16);
            else if (/^genre:/.test(t) && ids.has(n)) exc.push(ids.get(n));
          });
          if (inc.length) q.with_genres = inc.join(",");
          if (exc.length) q.without_genres = exc.join(",");
          var date = kind === "tv" ? "first_air_date" : "primary_release_date";
          if (params.from) q[date + ".gte"] = params.from + "-01-01";
          if (params.to) q[date + ".lte"] = params.to + "-12-31";
          if (params.ordering === "-rating") { q.sort_by = "vote_average.desc"; q["vote_count.gte"] = kind === "tv" ? "200" : "500"; }
          if (params.ordering === "-released") { q.sort_by = date + ".desc"; q[date + ".lte"] = q[date + ".lte"] || new Date().toISOString().slice(0, 10); }
          return get("/discover/" + kind, q).then(function (body) {
            return { pages: Math.min(body.total_pages || 1, 500), rows: (body.results || []).map(function (r) { return toRow(r, names); }) };
          });
        });
      }, function (v) { return !!v && Array.isArray(v.rows) && typeof v.pages === "number"; });
    }

    function prune() {
      return store.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return /^(tv\/)?v:/.test(String(k)); }).map(function (k) {
          return store.get(k).then(function (hit) { if (!hit || now() - hit.t >= DAY) return store.del(k); });
        }));
      });
    }

    return { kind: kind, match: match, search: search, details: details, lookup: lookup, features: features, candidates: candidates, discover: discover, prune: prune };
  }

  window.WatchDb = { create: create, image: IMG, baseTitle: baseTitle };
})();
