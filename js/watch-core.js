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
      return byKey.get(key);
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

  function excludeKeys(entries) {
    var keys = new Set();
    entries.forEach(function (e) {
      keys.add(filmKey(e.title, e.year));
      if (e.tmdb != null) keys.add("id:" + e.tmdb);
    });
    return keys;
  }

  function score(seedsA, seedsB, related, exclude) {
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
          if (!found.has(r.id)) found.set(r.id, { id: r.id, title: r.title, year: r.year, lang: r.lang || null, a: 0, b: 0, total: 0, both: false, fromA: [], fromB: [], rank: 0 });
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
    return Array.from(found.values()).map(function (c) {
      c.both = c.a > 0 && c.b > 0;
      c.total = Math.round((c.a + c.b) * (c.both ? 2 : 1) * 100) / 100;
      return c;
    }).sort(function (x, y) { return y.total - x.total || y.rank - x.rank || x.id - y.id; });
  }

  function stars(rating) {
    return (Math.round(rating * 2) / 2) + "★";
  }

  function reason(c, nameA, nameB) {
    var topA = c.fromA.length ? c.fromA.slice().sort(byRating)[0] : null;
    var topB = c.fromB.length ? c.fromB.slice().sort(byRating)[0] : null;
    var only = topA && (!topB || topB.tmdb === topA.tmdb) ? topA : !topA ? topB : null;
    if (only && only.pick) return only.rated ? "Because you rated " + only.title + " " + stars(only.rating) : "Because you " + (only.seen ? "watched " : "liked ") + only.title;
    if (topA && topB && topA.tmdb === topB.tmdb) {
      return "Like " + topA.title + " (" + nameA + " " + stars(topA.rating) + ", " + nameB + " " + stars(topB.rating) + ")";
    }
    var parts = [];
    [[c.fromA, nameA], [c.fromB, nameB]].forEach(function (side) {
      if (!side[0].length) return;
      var top = side[0].slice().sort(byRating)[0];
      parts.push(top.title + " (" + (top.rated ? "you " + stars(top.rating) : top.pick ? (top.seen ? "watched" : "liked") : side[1] + " " + stars(top.rating)) + ")");
    });
    return "Like " + parts.join(" and ");
  }

  function sourceOf(row) {
    return row.both ? "both" : row.a > 0 ? "a" : "b";
  }

  function applyFilters(rows, f) {
    var out = rows.filter(function (row) {
      if (!f.src.has(sourceOf(row))) return false;
      var film = row.film;
      var lang = row.lang || (film && film.lang);
      if (f.lang && lang && (f.lang.charAt(0) === "!" ? lang === f.lang.slice(1) : lang !== f.lang)) return false;
      if (!film) return true;
      if (f.genres.size && !film.genres.some(function (g) { return f.genres.has(g); })) return false;
      if (f.noGenres && f.noGenres.size && film.genres.some(function (g) { return f.noGenres.has(g); })) return false;
      if (f.yearMin != null && (film.year == null || film.year < f.yearMin)) return false;
      if (f.yearMax != null && (film.year == null || film.year > f.yearMax)) return false;
      if (f.maxRuntime != null && film.runtime && film.runtime > f.maxRuntime) return false;
      if (f.minRuntime != null && film.runtime && film.runtime < f.minRuntime) return false;
      if (f.minVote && film.vote < f.minVote) return false;
      if (f.maxVote != null && film.vote > f.maxVote) return false;
      return true;
    });
    var field = { vote: [-1, "vote"], year: [-1, "year"], runtime: [1, "runtime"] }[f.sort];
    if (!field) return out;
    return out.slice().sort(function (x, y) {
      var a = x.film && x.film[field[1]], b = y.film && y.film[field[1]];
      if (a == null && b == null) return y.total - x.total;
      if (a == null) return 1;
      if (b == null) return -1;
      return (a - b) * field[0] || y.total - x.total;
    });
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
    sourceOf: sourceOf,
    applyFilters: applyFilters,
    wheel: wheel,
    pickAt: pickAt
  };
})();
