(function () {
  var BASE = "https://api.themoviedb.org/3";
  var DAY = 86400000;

  function TmdbError(kind, status) {
    var error = new Error("tmdb-" + kind);
    error.kind = kind;
    error.status = status || 0;
    return error;
  }

  function yearOf(date) {
    var y = parseInt(String(date || "").slice(0, 4), 10);
    return isNaN(y) ? null : y;
  }

  var POSTER = "https://image.tmdb.org/t/p/w342";

  function toRelated(r, names) {
    return {
      id: r.id, title: r.title, originalTitle: r.original_title || r.title, year: yearOf(r.release_date), vote: r.vote_average || 0, votes: r.vote_count || 0, lang: r.original_language || null,
      genres: names && names.size ? (r.genre_ids || []).map(function (g) { return names.get(g); }).filter(Boolean) : undefined,
      poster: r.poster_path ? POSTER + r.poster_path : null
    };
  }

  function create(opts) {
    var key = opts.key;
    var fetchFn = opts.fetch;
    var store = opts.store;
    var now = opts.now || Date.now;
    var wait = opts.wait || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var active = 0;
    var queue = [];

    function slot() {
      if (active < 4) { active++; return Promise.resolve(); }
      return new Promise(function (resolve) { queue.push(resolve); });
    }

    function release() {
      var next = queue.shift();
      if (next) next(); else active--;
    }

    function send(url, retried) {
      return fetchFn(url).then(function (res) {
        if (res.status === 401) throw TmdbError("key", 401);
        if (res.status === 429) {
          if (retried) throw TmdbError("rate", 429);
          var after = parseFloat(res.headers.get("retry-after"));
          var ms = Math.min(isNaN(after) ? 1000 : after * 1000, 10000);
          return wait(ms).then(function () { return send(url, true); });
        }
        if (!res.ok) throw TmdbError("http", res.status);
        return res.json();
      }, function (error) {
        if (error && error.kind) throw error;
        throw TmdbError("offline");
      });
    }

    function get(path, params) {
      if (!key) return Promise.reject(TmdbError("key"));
      var query = new URLSearchParams(Object.assign({ api_key: key, language: "en-US" }, params || {}));
      var url = BASE + path + "?" + query.toString();
      return slot().then(function () {
        return send(url, false).then(function (body) { release(); return body; }, function (error) { release(); throw error; });
      });
    }

    function cached(name, ttl, load) {
      return store.get(name).then(function (hit) {
        if (hit && (ttl == null || now() - hit.t < ttl)) return hit.v;
        return load().then(function (value) {
          return store.set(name, { t: now(), v: value }).then(function () { return value; });
        });
      });
    }

    function prune() {
      return store.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return String(k).slice(0, 2) === "v:"; }).map(function (k) {
          return store.get(k).then(function (hit) { if (!hit || now() - hit.t >= DAY) return store.del(k); });
        }));
      });
    }

    function search(query, year) {
      var params = { query: query, include_adult: "false" };
      if (year != null) params.year = String(year);
      return get("/search/movie", params).then(function (body) { return (body.results || []).map(function (r) { return toRelated(r); }); });
    }

    function match(title, year) {
      return cached("m:" + window.WatchCore.filmKey(title, year), null, function () {
        if (year == null) return search(title).then(function (list) { return list.length ? list[0].id : null; });
        return search(title, year).then(function (list) {
          var exact = list.filter(function (r) { return r.year === year; })[0];
          if (exact) return exact.id;
          return search(title).then(function (all) {
            var near = all.filter(function (r) { return r.year != null && Math.abs(r.year - year) <= 1; })[0];
            return near ? near.id : null;
          });
        });
      });
    }

    function related(id) {
      return genreNames().then(function (names) { return cached("r4:" + id, 30 * DAY, function () {
        var paths = ["recommendations", "recommendations", "similar", "similar"];
        return Promise.all(paths.map(function (kind, i) {
          return get("/movie/" + id + "/" + kind, { page: String(i % 2 + 1) }).catch(function (error) { if (i % 2 && error.kind === "http") return {}; throw error; });
        })).then(function (pages) {
          var seen = new Set();
          var out = [];
          pages.forEach(function (page, index) {
            (page.results || []).forEach(function (r) {
              if (seen.has(r.id)) return;
              seen.add(r.id);
              out.push(Object.assign(toRelated(r, names), { rec: index < 2 }));
            });
          });
          return out;
        });
      }); });
    }

    function details(id) {
      return cached("d3:" + id, 30 * DAY, function () {
        return get("/movie/" + id, { append_to_response: "credits,videos" }).then(function (m) {
          var director = ((m.credits && m.credits.crew) || []).filter(function (c) { return c.job === "Director"; })[0];
          var trailers = ((m.videos && m.videos.results) || []).filter(function (v) { return v.site === "YouTube" && v.type === "Trailer"; });
          var trailer = trailers.filter(function (v) { return v.official; })[0] || trailers[0];
          return {
            id: m.id,
            title: m.title,
            year: yearOf(m.release_date),
            runtime: m.runtime || null,
            genres: (m.genres || []).map(function (g) { return g.name; }),
            overview: m.overview || "",
            director: director ? director.name : null,
            vote: m.vote_average || 0,
            poster: m.poster_path ? POSTER + m.poster_path : null,
            imdb: m.imdb_id || null,
            trailer: trailer ? trailer.key : null,
            lang: m.original_language || null
          };
        });
      });
    }

    function topRated(page) {
      return cached("t2:" + page, DAY, function () {
        return genreNames().then(function (names) { return get("/movie/top_rated", { page: String(page) }).then(function (body) { return (body.results || []).map(function (r) { return toRelated(r, names); }); }); });
      });
    }

    function discover(params, page) {
      return cached("v:" + JSON.stringify(params) + ":" + page, DAY, function () {
        return genreNames().then(function (names) {
          return get("/discover/movie", Object.assign({ include_adult: "false", sort_by: "vote_count.desc", "vote_count.gte": "20", page: String(page) }, params)).then(function (body) {
            return { pages: Math.min(body.total_pages || 1, 500), rows: (body.results || []).map(function (r) { return toRelated(r, names); }) };
          });
        });
      });
    }

    function genreList() {
      return cached("g:map", 30 * DAY, function () {
        return get("/genre/movie/list").then(function (body) { return (body.genres || []).map(function (g) { return [g.id, g.name]; }); });
      });
    }

    function genreNames() {
      return genreList().then(function (list) { return new Map(list); }, function () { return new Map(); });
    }

    function genres() {
      return genreList().then(function (list) { return list.map(function (g) { return g[1]; }); });
    }

    return { match: match, related: related, details: details, search: search, topRated: topRated, genres: genres, genreList: genreList, discover: discover, prune: prune };
  }

  window.WatchTmdb = { create: create };
})();
