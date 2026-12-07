(function () {
  function parseCsv(text) {
    var rows = [], row = [], field = "", quoted = false, i = 0;
    if (text.charCodeAt(0) === 0xfeff) i = 1;
    for (; i < text.length; i++) {
      var ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += ch;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function inflate(data) {
    var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  function readZip(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var end = -1;
    for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) return Promise.reject(new Error("not-zip"));
    var count = view.getUint16(end + 10, true);
    var pos = view.getUint32(end + 16, true);
    var decoder = new TextDecoder("utf-8");
    var jobs = [];
    for (var n = 0; n < count; n++) {
      if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) return Promise.reject(new Error("not-zip"));
      var method = view.getUint16(pos + 10, true);
      var size = view.getUint32(pos + 20, true);
      var nameLen = view.getUint16(pos + 28, true);
      var extraLen = view.getUint16(pos + 30, true);
      var commentLen = view.getUint16(pos + 32, true);
      var local = view.getUint32(pos + 42, true);
      var name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;
      if (name.slice(-1) === "/") continue;
      var start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      var data = bytes.subarray(start, start + size);
      jobs.push((function (name, method, data) {
        var out = method === 8 ? inflate(data) : method === 0 ? Promise.resolve(data) : Promise.resolve(null);
        return out.then(function (raw) { return raw && [name, decoder.decode(raw)]; });
      })(name, method, data));
    }
    return Promise.all(jobs).then(function (pairs) {
      return new Map(pairs.filter(Boolean));
    });
  }

  function filmKey(title, year) {
    var clean = String(title).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return clean + "|" + (year == null ? "" : year);
  }

  function nameFromFile(fileName) {
    var m = /^letterboxd-(.+?)-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-utc/i.exec(String(fileName));
    return m ? m[1] : "";
  }

  function findFile(files, name) {
    var best = null;
    files.forEach(function (text, path) {
      if (path !== name && path.slice(-name.length - 1) !== "/" + name) return;
      if (/(^|\/)(deleted|orphaned)\//.test(path)) return;
      if (best === null || path.length < best[0].length) best = [path, text];
    });
    return best && best[1];
  }

  function tableOf(text) {
    var rows = parseCsv(text || "");
    if (!rows.length) return [];
    var head = rows[0];
    return rows.slice(1).filter(function (r) { return r.length > 1; }).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = r[i]; });
      return o;
    });
  }

  function profileFromExport(files, name) {
    var watched = findFile(files, "watched.csv");
    var ratings = findFile(files, "ratings.csv");
    if (watched == null && ratings == null) throw new Error("not-letterboxd");
    var byKey = new Map();
    function entry(row) {
      var year = row.Year ? parseInt(row.Year, 10) : null;
      var key = filmKey(row.Name, year);
      if (!byKey.has(key)) byKey.set(key, { title: row.Name, year: year, rating: null, liked: false, watched: false, watchlist: false, tmdb: null });
      var e = byKey.get(key);
      if (row.Date && (!e.date || row.Date > e.date)) e.date = row.Date;
      return e;
    }
    tableOf(watched).forEach(function (r) { entry(r).watched = true; });
    tableOf(ratings).forEach(function (r) {
      var e = entry(r);
      e.watched = true;
      if (r.Rating) e.rating = parseFloat(r.Rating);
    });
    tableOf(findFile(files, "likes/films.csv")).forEach(function (r) { entry(r).liked = true; });
    tableOf(findFile(files, "watchlist.csv")).forEach(function (r) { entry(r).watchlist = true; });
    var entries = Array.from(byKey.values()).sort(function (a, b) { return a.title.localeCompare(b.title); });
    return { v: 1, name: name, source: "letterboxd", entries: entries };
  }

  function profileFromAniList(body, name) {
    var lists = body && body.data && body.data.MediaListCollection && body.data.MediaListCollection.lists;
    if (!Array.isArray(lists)) throw new Error("not-anilist");
    var byKey = new Map();
    lists.forEach(function (list) {
      (list.entries || []).forEach(function (e) {
        var m = e.media || {};
        var watched = ["COMPLETED", "REPEATING", "DROPPED"].indexOf(e.status) >= 0;
        if (m.format !== "MOVIE" || (!watched && e.status !== "PLANNING")) return;
        var title = (m.title && (m.title.english || m.title.romaji)) || "";
        var year = m.startDate && m.startDate.year ? m.startDate.year : null;
        if (!title) return;
        byKey.set(filmKey(title, year), { title: title, year: year, rating: e.score > 0 ? Math.round(e.score) / 2 : null, liked: false, watched: watched, watchlist: !watched, tmdb: null });
      });
    });
    var entries = Array.from(byKey.values()).sort(function (a, b) { return a.title.localeCompare(b.title); });
    return { v: 1, name: name, source: "anilist", entries: entries };
  }

  function byRating(a, b) {
    return b.rating - a.rating || a.title.localeCompare(b.title);
  }

  function seedsFor(entries) {
    var rated = entries.filter(function (e) { return e.rating != null || e.liked; }).map(function (e) {
      return Object.assign({}, e, { rating: e.rating != null ? e.rating : 4 });
    }).sort(byRating);
    var loved = rated.filter(function (e) { return e.rating >= 4; });
    return (loved.length >= 10 ? loved : rated.slice(0, 10)).slice(0, 40);
  }

  function keysOf(e) {
    return e.tmdb != null ? [filmKey(e.title, e.year), "id:" + e.tmdb] : [filmKey(e.title, e.year)];
  }

  function watchedKeys(entries) {
    var keys = new Set();
    entries.forEach(function (e) { if (e.watched) keysOf(e).forEach(function (k) { keys.add(k); }); });
    return keys;
  }

  function excludeFor(a, b) {
    if (!b) return excludeKeys(a);
    var keys = new Set();
    [[a, watchedKeys(b)], [b, watchedKeys(a)]].forEach(function (side) {
      side[0].forEach(function (e) {
        var k = keysOf(e);
        if (!e.watched || (e.rating != null && e.rating <= 2) || k.some(function (x) { return side[1].has(x); })) k.forEach(function (x) { keys.add(x); });
      });
    });
    return keys;
  }

  function excludeKeys(entries) {
    var keys = new Set();
    entries.forEach(function (e) {
      keys.add(filmKey(e.title, e.year));
      if (e.tmdb != null) keys.add("id:" + e.tmdb);
    });
    return keys;
  }

  function score(seedsA, seedsB, related, exclude, dislikes) {
    var seedIds = new Set(seedsA.concat(seedsB).filter(function (s) { return !s.pick; }).map(function (s) { return s.tmdb; }));
    var found = new Map();
    function excluded(r) {
      var years = r.year == null ? [null] : [r.year, r.year - 1, r.year + 1];
      return years.some(function (y) {
        return exclude.has(filmKey(r.title, y)) || exclude.has(filmKey(r.originalTitle, y));
      });
    }
    function walk(seeds, side) {
      seeds.forEach(function (seed) {
        (related.get(seed.tmdb) || []).forEach(function (r) {
          if (seedIds.has(r.id) || exclude.has("id:" + r.id)) return;
          if (excluded(r)) return;
          if (!found.has(r.id)) found.set(r.id, { id: r.id, title: r.title, year: r.year, lang: r.lang || null, genres: r.genres, poster: r.poster, vote: r.vote, a: 0, b: 0, total: 0, both: false, fromA: [], fromB: [], rank: 0 });
          var c = found.get(r.id);
          var from = side === "a" ? c.fromA : c.fromB;
          if (from.indexOf(seed) >= 0) return;
          from.push(seed);
          c[side] += seed.rating / 5 * (r.rec ? 1 : 0.5);
          if ((r.votes || 0) >= 50) c.rank = Math.max(c.rank, r.vote || 0);
        });
      });
    }
    walk(seedsA, "a");
    walk(seedsB, "b");
    var keep = new Map();
    var stems = [];
    (dislikes || []).forEach(function (d) {
      (related.get(d.id) || []).forEach(function (r) { keep.set(r.id, (keep.has(r.id) ? keep.get(r.id) : 1) * (r.rec ? 0.3 : 0.6)); });
      var s = stem(d.title);
      if (s.length >= 4) stems.push(s);
    });
    return Array.from(found.values()).map(function (c) {
      c.both = c.a > 0 && c.b > 0;
      var own = stem(c.title);
      var series = own && stems.some(function (s) { return own === s || own.indexOf(s + " ") === 0 || s.indexOf(own + " ") === 0; }) ? 0.2 : 1;
      c.total = Math.round((c.a + c.b) * (c.both ? 2 : 1) * (keep.has(c.id) ? keep.get(c.id) : 1) * series * 100) / 100;
      return c;
    }).sort(function (x, y) { return y.total - x.total || y.rank - x.rank || x.id - y.id; });
  }

  function stem(title) {
    var t = String(title || "").toLowerCase().split(/[:\u2013\u2014]| - /)[0].replace(/^the\s+/, "").replace(/\s+\d+$|\s+(ii|iii|iv)$/, "").trim();
    return t.split(/\s+/).length > 1 || t.length >= 6 ? t : "";
  }

  function stars(rating) {
    return (Math.round(rating * 2) / 2) + "★";
  }

  function reason(c, nameA, nameB) {
    var topA = c.fromA.length ? c.fromA.slice().sort(byRating)[0] : null;
    var topB = c.fromB.length ? c.fromB.slice().sort(byRating)[0] : null;
    var only = topA && (!topB || topB.tmdb === topA.tmdb) ? topA : !topA ? topB : null;
    if (only && only.pick) return only.rated ? "Because you rated " + only.title + " " + stars(only.rating) : "Because you watched " + only.title;
    if (topA && topB && topA.tmdb === topB.tmdb) {
      return "Similar to " + topA.title + " (" + nameA + " " + stars(topA.rating) + ", " + nameB + " " + stars(topB.rating) + ")";
    }
    var parts = [];
    [[c.fromA, nameA], [c.fromB, nameB]].forEach(function (side) {
      if (!side[0].length) return;
      var top = side[0].slice().sort(byRating)[0];
      parts.push(top.title + " (" + (top.rated ? "you " + stars(top.rating) : top.pick ? "watched" : side[1] + " " + stars(top.rating)) + ")");
    });
    return "Similar to " + parts.join(" and ");
  }

  function applyFilters(rows, f) {
    var out = rows.filter(function (row) {
      var film = row.film;
      var info = film || row;
      var lang = row.lang || (film && film.lang);
      if (f.lang && lang && (f.lang.charAt(0) === "!" ? lang === f.lang.slice(1) : lang !== f.lang)) return false;
      var genres = info.genres;
      if (genres && lang === "ja" && genres.indexOf("Animation") >= 0) genres = genres.concat("Anime");
      if (genres) {
        if (f.genres.size && !genres.some(function (g) { return f.genres.has(g); })) return false;
        if (f.noGenres && f.noGenres.size && genres.some(function (g) { return f.noGenres.has(g); })) return false;
      }
      if (info.year !== undefined) {
        if (f.yearMin != null && (info.year == null || info.year < f.yearMin)) return false;
        if (f.yearMax != null && (info.year == null || info.year > f.yearMax)) return false;
      }
      if (f.minRuntime != null || f.maxRuntime != null) {
        var runtime = film && film.runtime;
        if (!runtime || (f.maxRuntime != null && runtime > f.maxRuntime) || (f.minRuntime != null && runtime < f.minRuntime)) return false;
      }
      if (info.vote !== undefined) {
        if (f.minVote && info.vote < f.minVote) return false;
        if (f.maxVote != null && info.vote > f.maxVote) return false;
      }
      return true;
    });
    if (f.sort === "title") {
      return out.slice().sort(function (x, y) {
        return (x.title || (x.film && x.film.title) || "").localeCompare(y.title || (y.film && y.film.title) || "", undefined, { sensitivity: "base" }) || x.id - y.id;
      });
    }
    var field = { vote: [-1, "vote"], year: [-1, "year"], runtime: [1, "runtime"] }[f.sort];
    if (!field) return out;
    return out.slice().sort(function (x, y) {
      var a = (x.film || x)[field[1]], b = (y.film || y)[field[1]];
      if (a == null && b == null) return y.total - x.total;
      if (a == null) return 1;
      if (b == null) return -1;
      return (a - b) * field[0] || y.total - x.total;
    });
  }

  function genresOf(row) {
    return row.genres || (row.film && row.film.genres) || [];
  }

  function rankByTaste(rows) {
    var weight = new Map(), sum = 0;
    rows.forEach(function (r) {
      if (!(r.total > 0)) return;
      genresOf(r).forEach(function (g) { weight.set(g, (weight.get(g) || 0) + r.total); sum += r.total; });
    });
    rows.forEach(function (r) {
      if (r.total > 0 || !sum) return;
      var parts = genresOf(r).map(function (g) { return [g, (weight.get(g) || 0) / sum]; }).sort(function (x, y) { return y[1] - x[1]; });
      r.fit = parts.length ? parts.reduce(function (t, p) { return t + p[1]; }, 0) / Math.sqrt(parts.length) : 0;
      r.fitBy = parts.filter(function (p) { return p[1] >= 0.05; }).slice(0, 2).map(function (p) { return p[0]; });
    });
    return rows.slice().sort(function (x, y) { return y.total - x.total || (x.total > 0 ? 0 : (y.fit || 0) - (x.fit || 0)); });
  }

  function discoverParams(f, ids) {
    var p = {};
    var named = function (set) { return Array.from(set).map(function (n) { return ids.get(n); }).filter(function (id) { return id != null; }); };
    if (f.lang && f.lang.charAt(0) !== "!") p.with_original_language = f.lang;
    var inc = named(f.genres);
    if (f.genres.has("Anime")) { inc.push(16); if (!p.with_original_language) p.with_original_language = "ja"; }
    if (inc.length) p.with_genres = inc.join("|");
    var exc = named(f.noGenres);
    if (exc.length) p.without_genres = exc.join(",");
    if (f.yearMin != null) p["primary_release_date.gte"] = f.yearMin + "-01-01";
    if (f.yearMax != null) p["primary_release_date.lte"] = f.yearMax + "-12-31";
    if (f.minVote) p["vote_average.gte"] = String(f.minVote);
    if (f.maxVote != null) p["vote_average.lte"] = String(f.maxVote);
    if (f.minRuntime != null) p["with_runtime.gte"] = String(f.minRuntime);
    if (f.maxRuntime != null) p["with_runtime.lte"] = String(f.maxRuntime);
    return p;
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

  window.WatchCore = {
    parseCsv: parseCsv,
    readZip: readZip,
    filmKey: filmKey,
    nameFromFile: nameFromFile,
    profileFromExport: profileFromExport,
    seedsFor: seedsFor,
    excludeKeys: excludeKeys,
    score: score,
    reason: reason,
    stars: stars,
    applyFilters: applyFilters,
    rankByTaste: rankByTaste,
    discoverParams: discoverParams,
    profileFromAniList: profileFromAniList,
    excludeFor: excludeFor,
    watchedKeys: watchedKeys,
    wheel: wheel,
    pickAt: pickAt
  };
})();
