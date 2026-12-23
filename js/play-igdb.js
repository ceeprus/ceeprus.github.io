(function () {
  var DAY = 86400000;
  var COVER = "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/";
  var LIST = ["name", "slug", "first_release_date", "total_rating", "total_rating_count", "cover.image_id", "genres.name", "themes.name", "game_modes.name", "player_perspectives.name", "collections.name", "platforms.slug",
    "multiplayer_modes.onlinecoop", "multiplayer_modes.offlinecoop", "multiplayer_modes.splitscreen", "multiplayer_modes.lancoop",
    "multiplayer_modes.onlinecoopmax", "multiplayer_modes.offlinecoopmax", "multiplayer_modes.onlinemax", "external_games.uid", "external_games.external_game_source", "parent_game", "version_parent"];
  var FIELDS = "fields " + LIST.join(",") + ";";
  var EDITION = /\b(game of the year|goty|definitive|deluxe|complete|enhanced|ultimate|gold|remastered|remaster|anniversary|directors cut|standard|special|collectors)\b|\bedition\b/g;
  var TAGS = {
    "online-co-op": "multiplayer_modes.onlinecoop = true",
    "local-co-op": "(multiplayer_modes.offlinecoop = true | multiplayer_modes.splitscreen = true | multiplayer_modes.lancoop = true | game_modes = (4))",
    "pvp": "game_modes = (2,6)"
  };
  var NEED_MODES = { online: "online-co-op", local: "local-co-op", pvp: "pvp" };
  var NEED_FIELDS = { genre: "genres", theme: "themes", view: "player_perspectives" };
  var NEED_IDS = {
    theme: { "Action": 1, "Fantasy": 17, "Science fiction": 18, "Horror": 19, "Thriller": 20, "Survival": 21, "Historical": 22, "Stealth": 23, "Comedy": 27, "Business": 28, "Drama": 31, "Non-fiction": 32, "Sandbox": 33, "Educational": 34, "Kids": 35, "Open world": 38, "Warfare": 39, "Party": 40, "4X (explore, expand, exploit, and exterminate)": 41, "Erotic": 42, "Mystery": 43, "Romance": 44 },
    view: { "First person": 1, "Third person": 2, "Bird view / Isometric": 3, "Side view": 4, "Text": 5, "Auditory": 6, "Virtual Reality": 7 }
  };
  var ORDER = { "-added": "total_rating_count desc", "-rating": "total_rating desc", "-released": "first_release_date desc" };

  function IgdbError(kind, status) {
    var error = new Error("igdb-" + kind);
    error.kind = kind;
    error.status = status || 0;
    return error;
  }

  function norm(title) {
    return String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function bare(title) {
    return norm(String(title || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(EDITION, " "));
  }

  function text(value) {
    return "\"" + String(value == null ? "" : value).replace(/["\\]/g, " ") + "\"";
  }

  function modeTags(r) {
    var mm = r.multiplayer_modes || [];
    var names = (r.game_modes || []).map(function (m) { return m.name; });
    var online = mm.some(function (m) { return m.onlinecoop; });
    var local = mm.some(function (m) { return m.offlinecoop || m.splitscreen || m.lancoop; }) || names.indexOf("Split screen") >= 0;
    var coop = names.indexOf("Co-operative") >= 0;
    var tags = [];
    if (online) tags.push("online-co-op");
    if (local) tags.push("local-co-op");
    if (coop && !online && !local) tags.push("co-op");
    if (names.indexOf("Multiplayer") >= 0 || names.indexOf("Battle Royale") >= 0) tags.push("pvp");
    return tags.map(function (slug) { return { slug: slug }; });
  }

  function names(list) {
    return (list || []).map(function (x) { return x.name; }).filter(Boolean);
  }

  function idList(list) {
    return (list || []).map(function (x) { return x.id; });
  }

  function facetOf(r) {
    var g = idList(r.genres).slice(0, 2);
    var t = idList(r.themes).filter(function (x) { return x !== 1; });
    if (!g.length && !t.length) return null;
    var where = ["total_rating_count > 30", "parent_game = null", "version_parent = null"];
    if (g.length) where.push("genres = [" + g.join(",") + "]");
    if (t.length) where.push("themes = (" + t.join(",") + ")");
    if (idList(r.game_modes).indexOf(3) >= 0) where.push("game_modes = (3)");
    return where.join(" & ");
  }

  function players(r) {
    var max = 0;
    (r.multiplayer_modes || []).forEach(function (m) { max = Math.max(max, m.onlinecoopmax || 0, m.offlinecoopmax || 0, m.onlinemax || 0); });
    return max || null;
  }

  function mediaOf(r) {
    var image = function (list) { return (list || []).map(function (x) { return x.image_id; }).filter(function (x) { return /^[A-Za-z0-9_-]+$/.test(x || ""); }).slice(0, 12); };
    var videos = (r.videos || []).filter(function (v) { return /^[A-Za-z0-9_-]{6,20}$/.test(v.video_id || ""); }).map(function (v) { return { id: v.video_id, name: String(v.name || "") }; });
    videos.sort(function (a, b) { return (/trailer/i.test(b.name) ? 1 : 0) - (/trailer/i.test(a.name) ? 1 : 0); });
    return { videos: videos.slice(0, 3), screenshots: image(r.screenshots), artworks: image(r.artworks) };
  }

  function toGame(r) {
    var steam = null;
    (r.external_games || []).forEach(function (e) {
      if (steam == null && e.external_game_source === 1 && /^\d+$/.test(String(e.uid))) steam = parseInt(e.uid, 10);
    });
    var series = (r.collections || [])[0];
    return {
      id: r.id, slug: r.slug, title: r.name, year: r.first_release_date ? new Date(r.first_release_date * 1000).getUTCFullYear() : null,
      genres: names(r.genres), themes: names(r.themes), modes: names(r.game_modes), perspectives: names(r.player_perspectives),
      tags: modeTags(r),
      platforms: (r.platforms || []).map(function (p) { return p.slug; }).filter(Boolean),
      cover: r.cover && r.cover.image_id ? COVER + r.cover.image_id + ".jpg" : null,
      rating: r.total_rating ? Math.round(r.total_rating) : 0, ratingCount: r.total_rating_count || 0, steam: steam, players: players(r),
      collection: series && series.id != null ? { id: series.id, name: series.name || "" } : null,
      family: [r.parent_game, r.version_parent].filter(function (x) { return x != null; })
    };
  }

  function create(opts) {
    var base = String(opts.base || "").replace(/\/+$/, "");
    var fetchFn = opts.fetch;
    var store = opts.store;
    var now = opts.now || Date.now;
    var wait = opts.wait || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var active = 0;
    var queue = [];
    var until = 0;

    function slot() {
      if (active < 4) { active++; return Promise.resolve(); }
      return new Promise(function (resolve) { queue.push(resolve); });
    }

    function release() {
      var next = queue.shift();
      if (next) next(); else active--;
    }

    function send(url, body, tries, waited) {
      var gap = waited ? 0 : until - now();
      if (gap > 10000) return Promise.reject(IgdbError("rate", 429));
      if (gap > 0) return wait(gap).then(function () { return send(url, body, tries, true); });
      var signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined;
      return fetchFn(url, { method: "POST", headers: { "Content-Type": "text/plain" }, body: body, signal: signal }).then(function (res) {
        if (res.status === 401 || res.status === 403) throw IgdbError("key", res.status);
        if (res.status === 429) {
          return res.json().then(function (b) { return b && b.error; }, function () { return null; }).then(function (kind) {
            var after = parseFloat(res.headers.get("retry-after"));
            if (isNaN(after) && kind === "rate") after = 30;
            var step = [2000, 5000, 10000][tries] || 10000;
            var ms = isNaN(after) ? step : Math.max(after * 1000, step);
            until = Math.max(until, now() + ms);
            if (tries >= 3 || ms > 10000) throw IgdbError("rate", 429);
            return wait(ms).then(function () { return send(url, body, tries + 1, true); });
          });
        }
        if (res.status === 502) {
          return res.json().then(function (b) { return b && b.error; }, function () { return null; }).then(function (kind) {
            throw IgdbError(kind === "auth" ? "key" : "http", 502);
          });
        }
        if (!res.ok) throw IgdbError("http", res.status);
        return res.json();
      }, function (error) {
        if (error && error.kind) throw error;
        throw IgdbError(error && error.name === "TimeoutError" ? "timeout" : "offline");
      });
    }

    function post(endpoint, body) {
      if (!base) return Promise.reject(IgdbError("key"));
      return slot().then(function () {
        return send(base + "/" + endpoint, body, 0).then(function (rows) { release(); return rows || []; }, function (error) { release(); throw error; });
      });
    }

    function fresh(hit, ttl) {
      var age = now() - hit.t;
      return ttl == null ? hit.v !== null || age < 7 * DAY : age < ttl;
    }

    function cached(name, ttl, load, ok) {
      return store.get(name).then(function (hit) {
        var usable = !!hit && typeof hit === "object" && "v" in hit && (!ok || ok(hit.v));
        if (usable && fresh(hit, ttl)) return hit.v;
        return load().then(function (value) {
          if (value === undefined) return value;
          return store.set(name, { t: now(), v: value }).then(function () { return value; });
        }, function (error) {
          if (usable) return hit.v;
          throw error;
        });
      });
    }

    function isList(v) { return Array.isArray(v); }

    function prune() {
      return store.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return /^([vikc]|sprice2):/.test(String(k)); }).map(function (k) {
          return store.get(k).then(function (hit) { if (!hit || now() - hit.t >= 7 * DAY || /^([ikc]|sprice2):/.test(String(k))) return store.del(k); });
        }));
      });
    }

    function search(query) {
      return post("games", FIELDS + " search " + text(query) + "; limit 20;").then(function (rows) { return rows.map(toGame); });
    }

    function best(list, title, year) {
      var n = norm(title);
      var b = bare(title);
      var hits = list.filter(function (g) { return norm(g.title) === n; });
      if (!hits.length) hits = list.filter(function (g) { return bare(g.title) === b; });
      var rank = function (g) { return year != null && g.year != null && Math.abs(g.year - year) <= 1 ? 0 : 1; };
      hits.sort(function (x, y) { return rank(x) - rank(y) || y.ratingCount - x.ratingCount; });
      return hits[0] ? hits[0].id : null;
    }

    function match(title, year) {
      return cached("m:" + norm(title) + "|" + (year == null ? "" : year), null, function () {
        return search(title).then(function (list) { return list.length ? best(list, title, year) : undefined; });
      });
    }

    function matchSlug(slug) {
      return cached("sl:" + slug, null, function () {
        return post("games", FIELDS + " where slug = " + text(slug) + ";").then(function (rows) { return rows[0] ? rows[0].id : null; });
      });
    }

    function matchSteam(appid, title) {
      appid = parseInt(appid, 10);
      return cached("ms:" + appid, null, function () {
        return post("games", FIELDS + " where external_games.uid = " + text(appid) + " & external_games.external_game_source = 1;").then(function (rows) {
          var own = rows.map(toGame).filter(function (g) { return g.steam === appid; })[0];
          if (own) return own.id;
          return title ? search(title).then(function (list) { return list.length ? best(list, title, null) : rows.length ? null : undefined; }) : rows.length ? null : undefined;
        });
      });
    }

    function matchSlugMany(slugs) {
      var list = slugs.map(String).filter(function (x, i, all) { return /^[a-z0-9-]+$/.test(x) && all.indexOf(x) === i; });
      var found = new Map();
      return Promise.all(list.map(function (x) { return store.get("sl:" + x).then(function (hit) { if (hit && fresh(hit, null)) found.set(x, hit.v); }); })).then(function () {
        var todo = list.filter(function (x) { return !found.has(x); });
        return Promise.all(chunks(todo, 100).map(function (part) {
          return post("games", "fields slug; where slug = (" + part.map(text).join(",") + "); limit 500;").then(function (rows) {
            if (!rows.length) return;
            rows.forEach(function (r) { if (part.indexOf(r.slug) >= 0) found.set(r.slug, r.id); });
            return Promise.all(part.map(function (x) {
              if (!found.has(x)) found.set(x, null);
              return store.set("sl:" + x, { t: now(), v: found.get(x) });
            }));
          });
        }));
      }).then(function () { return found; });
    }

    function chunks(list, size) {
      var out = [];
      for (var i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
      return out;
    }

    function matchSteamMany(appids) {
      var ids = appids.map(function (a) { return parseInt(a, 10); }).filter(function (a, i, all) { return !isNaN(a) && all.indexOf(a) === i; });
      var found = new Map();
      return Promise.all(ids.map(function (a) { return store.get("ms:" + a).then(function (hit) { if (hit && fresh(hit, null)) found.set(a, hit.v); }); })).then(function () {
        var todo = ids.filter(function (a) { return !found.has(a); });
        return Promise.all(chunks(todo, 100).map(function (part) {
          var list = part.map(function (a) { return text(a); }).join(",");
          return post("games", FIELDS + " where external_games.uid = (" + list + ") & external_games.external_game_source = 1; limit 500;").then(function (rows) {
            if (!rows.length) return;
            rows.forEach(function (r) {
              (r.external_games || []).forEach(function (e) {
                var a = parseInt(e.uid, 10);
                if (e.external_game_source === 1 && part.indexOf(a) >= 0 && !found.has(a)) found.set(a, r.id);
              });
            });
            return Promise.all(part.map(function (a) {
              if (!found.has(a)) found.set(a, null);
              return store.set("ms:" + a, { t: now(), v: found.get(a) });
            }));
          });
        }));
      }).then(function () { return found; });
    }

    function many(prefix, list, load, size) {
      var out = new Map();
      return Promise.all(list.map(function (id) { return store.get(prefix + id).then(function (hit) { if (hit && now() - hit.t < 30 * DAY) out.set(id, hit.v); }); })).then(function () {
        var todo = list.filter(function (id) { return !out.has(id); });
        return Promise.all(chunks(todo, size || 500).map(function (part) {
          return load(part).then(function (found) {
            if (!found.size) return;
            return Promise.all(part.map(function (id) {
              var v = found.has(id) ? found.get(id) : null;
              out.set(id, v);
              return store.set(prefix + id, { t: now(), v: v });
            }));
          });
        }));
      }).then(function () { return out; });
    }

    function byId(part, fields) {
      return post("games", fields + " where id = (" + part.join(",") + "); limit 500;").then(function (rows) {
        var found = new Map();
        rows.forEach(function (r) { found.set(r.id, r); });
        return found;
      });
    }

    function ids(list) {
      return (list || []).map(function (id) { return parseInt(id, 10); }).filter(function (id, i, all) { return !isNaN(id) && all.indexOf(id) === i; });
    }

    function lookup(list) {
      return many("g:", ids(list), function (part) {
        return byId(part, FIELDS).then(function (found) {
          var out = new Map();
          found.forEach(function (r, id) { out.set(id, toGame(r)); });
          return out;
        });
      }, 100);
    }

    function features(list) {
      return many("k2:", ids(list), function (part) {
        return post("games", "fields id,genres.name,themes.name,game_modes.name,player_perspectives.name,collections.id,parent_game,version_parent; where id = (" + part.join(",") + "); limit 100;").then(function (rows) {
          var out = new Map();
          rows.forEach(function (r) {
            var series = (r.collections || [])[0];
            out.set(r.id, { genres: names(r.genres), themes: names(r.themes), modes: names(r.game_modes), perspectives: names(r.player_perspectives), collection: series && series.id != null ? series.id : null, family: [r.parent_game, r.version_parent].filter(function (x) { return x != null; }) });
          });
          return out;
        });
      }, 100);
    }

    function candidates(seedIds, extraIds) {
      var list = ids(seedIds);
      var extra = ids(extraIds).filter(function (id) { return list.indexOf(id) < 0; });
      var games = new Map();
      var similar = new Map();
      var add = function (g) { if (g && !games.has(g.id)) games.set(g.id, g); };
      return many("c2:", list.concat(extra), function (part) {
        return byId(part, FIELDS.replace(/;$/, ",similar_games;")).then(function (found) {
          var out = new Map();
          found.forEach(function (r, id) { out.set(id, { game: toGame(r), similar: r.similar_games || [], facet: facetOf(r) }); });
          return out;
        });
      }).then(function (seeds) {
        var simIds = [];
        var facets = [];
        extra.forEach(function (id) { var s = seeds.get(id); if (s) add(s.game); });
        list.forEach(function (id) {
          var s = seeds.get(id);
          if (!s) return;
          add(s.game);
          similar.set(id, s.similar);
          s.similar.forEach(function (x) { if (simIds.indexOf(x) < 0) simIds.push(x); });
          if (s.facet && facets.indexOf(s.facet) < 0) facets.push(s.facet);
        });
        var sims = lookup(simIds);
        var facetRows = Promise.all(facets.slice(0, 12).map(function (where) {
          return cached("f:" + where, 30 * DAY, function () {
            return post("games", FIELDS + " where " + where + "; sort total_rating_count desc; limit 30;").then(function (rows) { return rows.length ? rows.map(toGame) : undefined; });
          });
        }));
        return Promise.all([sims, facetRows]).then(function (got) {
          simIds.forEach(function (id) { add(got[0].get(id)); });
          got[1].forEach(function (rows) { (rows || []).forEach(add); });
          return { games: games, similar: similar };
        });
      });
    }

    function beat(id) {
      return cached("ttb:" + id, 30 * DAY, function () {
        return post("game_time_to_beats", "fields hastily,normally,completely; where game_id = " + parseInt(id, 10) + ";").then(function (rows) {
          var r = rows && rows[0];
          return r ? { rush: r.hastily || 0, main: r.normally || 0, full: r.completely || 0 } : null;
        });
      }).then(function (b) { return b && (b.main > 300 * 3600 || (b.full && b.main > b.full)) ? null : b; });
    }

    function itch(path, page) {
      return cached("itch:" + path + ":" + page, DAY / 4, function () {
        return post("itch", (path ? path + "/" : "") + page).then(function (body) {
          if (!body || !Array.isArray(body.items)) throw IgdbError("http", 502);
          return body.items.length ? body.items : undefined;
        });
      }, isList).then(function (v) { return v || []; });
    }

    function itchTags() {
      return cached("itchtags", 7 * DAY, function () {
        return post("itchtags", "game").then(function (body) { return (body && body.slugs) || []; });
      }, isList);
    }

    function itchGame(url) {
      return cached("itchg:" + url, DAY, function () {
        return post("itchgame", url).then(function (body) { return body || null; });
      });
    }

    function community(app) {
      if (!app) return Promise.resolve([]);
      return cached("ugc:" + app, DAY, function () {
        return post("community", String(app)).then(function (body) { return (body && body.items) || []; });
      }, isList);
    }

    function price(app, cc) {
      if (!app || !/^[A-Z]{2}$/.test(cc || "")) return Promise.resolve(null);
      return cached("price:" + app + ":" + cc, DAY / 4, function () {
        return post("price", app + ":" + cc).then(function (body) { return (body && body.price) || null; });
      });
    }

    function bulk(key, ttl, ids, size, load, skipNull) {
      var out = {};
      var miss = [];
      return Promise.all(ids.map(function (id) {
        return store.get(key(id)).then(function (hit) {
          if (hit && now() - hit.t < ttl) out[id] = hit.v; else if (miss.indexOf(id) < 0) miss.push(id);
        });
      })).then(function () {
        var chunks = [];
        for (var i = 0; i < miss.length; i += size) chunks.push(miss.slice(i, i + size));
        return Promise.all(chunks.map(function (chunk) {
          return load(chunk).then(function (body) {
            return Promise.all(chunk.map(function (id) {
              var v = body && body[id] != null ? body[id] : null;
              out[id] = v;
              return skipNull && v == null ? null : store.set(key(id), { t: now(), v: v });
            }));
          }, function () {});
        }));
      }).then(function () { return out; });
    }

    function steamTags(ids) {
      return bulk(function (id) { return "stag:" + id; }, DAY * 30, ids, 30, function (chunk) { return post("steamtags", chunk.join(",")); });
    }

    function steamAi(ids) {
      return bulk(function (id) { return "sai:" + id; }, DAY * 30, ids, 10, function (chunk) { return post("steamai", chunk.join(",")); }, true);
    }

    function steamPrices(ids, cc) {
      if (!/^[A-Z]{2}$/.test(cc || "")) return Promise.resolve({});
      return bulk(function (id) { return "sprice3:" + id + ":" + cc; }, DAY / 4, ids, 100, function (chunk) { return post("prices", cc + ":" + chunk.join(",")); });
    }

    function playthrough(title) {
      var name = String(title || "").trim();
      if (!name) return Promise.resolve([]);
      return cached("yt:" + name.toLowerCase(), 30 * DAY, function () {
        return post("playthrough", name).then(function (body) { return (body && body.videos) || []; });
      }, isList);
    }

    function details(id) {
      return cached("d:" + id, 30 * DAY, function () {
        return post("games", FIELDS.replace(/;$/, ",summary,videos.video_id,videos.name,screenshots.image_id,artworks.image_id;") + " where id = " + parseInt(id, 10) + ";").then(function (rows) {
          var r = rows[0];
          if (!r) throw IgdbError("http", 404);
          return Object.assign(toGame(r), { description: String(r.summary || "").trim().slice(0, 600), media: mediaOf(r) });
        });
      }, function (v) { return !!v && typeof v === "object" && v.id != null; });
    }

    function discover(params, page) {
      var need = { genre: [], theme: [], view: [] }, modes = [];
      String(params.need || "").split("|").forEach(function (t) {
        var cut = t.indexOf(":"), kind = t.slice(0, cut), name = t.slice(cut + 1);
        if (kind === "mode" && NEED_MODES[name]) modes.push(TAGS[NEED_MODES[name]]);
        else if (need[kind] && name && need[kind].indexOf(name) < 0) need[kind].push(name);
      });
      return cached("v:5" + JSON.stringify(params) + ":" + page, DAY, function () {
        return (need.genre.length > 1 ? genres() : Promise.resolve([])).then(function (list) {
        var ids = { genre: new Map(list.map(function (g) { return [g[1], g[0]]; })) };
        var size = parseInt(params.page_size, 10) || 40;
        var slugs = String(params.platforms || "").split(",").filter(Boolean);
        var floor = !slugs.length ? 20 : (ORDER[params.ordering] || ORDER["-added"]) === ORDER["-added"] ? 0 : 5;
        var where = floor ? ["total_rating_count > " + floor] : [];
        String(params.tags || "").split(",").forEach(function (t) { if (TAGS[t]) where.unshift(TAGS[t]); });
        var gids = String(params.genres || "").split(",").map(function (g) { return parseInt(g, 10); }).filter(function (g) { return !isNaN(g); });
        if (gids.length) where.push("genres = (" + gids.join(",") + ")");
        if (slugs.length) where.push("platforms.slug = (" + slugs.map(text).join(",") + ")");
        where = where.concat(modes);
        Object.keys(need).forEach(function (kind) {
          var names = need[kind];
          if (!names.length) return;
          var map = ids[kind] || NEED_IDS[kind], all = names.map(function (n) { return map && (map.get ? map.get(n) : map[n]); });
          if (names.length > 1 && all.every(function (x) { return x != null; })) where.push(NEED_FIELDS[kind] + " = [" + all.join(",") + "]");
          else where.push(NEED_FIELDS[kind] + ".name = " + text(names[0]));
        });
        var from = parseInt(params.from, 10), to = parseInt(params.to, 10);
        if (!isNaN(from)) where.push("first_release_date >= " + Date.UTC(from, 0, 1) / 1000);
        if (!isNaN(to)) where.push("first_release_date < " + Date.UTC(to + 1, 0, 1) / 1000);
        var body = FIELDS + " where " + where.join(" & ") + "; sort " + (ORDER[params.ordering] || ORDER["-added"]) + "; limit " + size + "; offset " + (page - 1) * size + ";";
        return post("games", body).then(function (rows) {
          return rows.length ? { pages: rows.length < size ? page : page + 1, rows: rows.map(toGame) } : undefined;
        });
        });
      }, function (v) { return !!v && Array.isArray(v.rows) && typeof v.pages === "number"; }).then(function (v) { return v || { pages: page, rows: [] }; });
    }

    function platforms() {
      return cached("pl:list", 30 * DAY, function () {
        return post("platforms", "fields name,slug,abbreviation,platform_family.name,category,generation; limit 500; sort name asc;").then(function (rows) {
          return rows.filter(function (r) { return r && r.slug && r.name; }).map(function (r) { return { slug: r.slug, name: r.name, abbr: r.abbreviation || "", family: r.platform_family && r.platform_family.name || "" }; });
        });
      }, function (v) { return Array.isArray(v) && v.every(function (x) { return x && typeof x.slug === "string" && typeof x.name === "string"; }); });
    }

    function genres() {
      return cached("g:list", 30 * DAY, function () {
        return post("genres", "fields name; limit 100;").then(function (rows) { return rows.map(function (g) { return [g.id, g.name]; }); });
      }, function (v) { return Array.isArray(v) && v.every(Array.isArray); });
    }

    return { lookup: lookup, features: features, match: match, matchSteam: matchSteam, matchSteamMany: matchSteamMany, matchSlug: matchSlug, matchSlugMany: matchSlugMany, details: details, playthrough: playthrough, community: community, itch: itch, itchGame: itchGame, itchTags: itchTags, price: price, steamTags: steamTags, steamAi: steamAi, steamPrices: steamPrices, beat: beat, candidates: candidates, search: search, discover: discover, genres: genres, platforms: platforms, prune: prune };
  }

  window.PlayIgdb = { create: create, toGame: toGame };
})();
