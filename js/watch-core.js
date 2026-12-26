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

  function entry(o) {
    return { title: String(o.title || ""), year: o.year == null || isNaN(o.year) ? null : o.year, kind: o.kind === "tv" ? "tv" : "movie", rating: o.rating == null || isNaN(o.rating) ? null : o.rating, loved: !!o.loved, played: !!o.played, wishlist: !!o.wishlist && !o.played, status: o.status || (o.played ? "played" : o.wishlist ? "wishlist" : null), sub: o.sub || null };
  }

  function byTitle(a, b) { return a.title.localeCompare(b.title); }

  function profileFromExport(files, name) {
    var watched = findFile(files, "watched.csv");
    var ratings = findFile(files, "ratings.csv");
    if (watched == null && ratings == null) throw new Error("not-letterboxd");
    var byKey = new Map();
    function get(row) {
      var year = row.Year ? parseInt(row.Year, 10) : null;
      var key = filmKey(row.Name, year);
      if (!byKey.has(key)) byKey.set(key, { title: row.Name, year: year, rating: null, loved: false, played: false, wishlist: false });
      return byKey.get(key);
    }
    tableOf(watched).forEach(function (r) { get(r).played = true; });
    tableOf(ratings).forEach(function (r) {
      var e = get(r);
      e.played = true;
      if (r.Rating) e.rating = parseFloat(r.Rating);
    });
    tableOf(findFile(files, "likes/films.csv")).forEach(function (r) { get(r).loved = true; });
    tableOf(findFile(files, "watchlist.csv")).forEach(function (r) { get(r).wishlist = true; });
    return { name: name, source: "letterboxd", sources: [{ type: "letterboxd", user: name }], entries: Array.from(byKey.values()).map(entry).sort(byTitle) };
  }

  var ANILIST_TV = ["TV", "TV_SHORT", "ONA", "OVA"];

  function profileFromAniList(body, name) {
    var lists = body && body.data && body.data.MediaListCollection && body.data.MediaListCollection.lists;
    if (!Array.isArray(lists)) throw new Error("not-anilist");
    var byKey = new Map();
    lists.forEach(function (list) {
      (list.entries || []).forEach(function (e) {
        var m = e.media || {};
        var tv = ANILIST_TV.indexOf(m.format) >= 0;
        if (m.format !== "MOVIE" && !tv) return;
        var title = (m.title && (m.title.english || m.title.romaji)) || "";
        var year = m.startDate && m.startDate.year ? m.startDate.year : null;
        if (!title) return;
        var status = { COMPLETED: "played", REPEATING: "played", DROPPED: "played", CURRENT: tv ? "playing" : "played", PLANNING: "wishlist", PAUSED: "wishlist" }[e.status];
        if (!status) return;
        var x = entry({ title: title, year: year, kind: tv ? "tv" : "movie", rating: e.score > 0 ? Math.round(e.score) / 2 : null, played: status === "played" || status === "playing", wishlist: status === "wishlist", status: status, sub: e.status === "DROPPED" ? "abandoned" : e.status === "COMPLETED" ? "completed" : null });
        var alt = [m.title && m.title.romaji, m.title && m.title.native].filter(function (t, i, a) { return t && t !== title && a.indexOf(t) === i; });
        if (alt.length) x.alt = alt;
        byKey.set(x.kind + filmKey(title, year), x);
      });
    });
    return { name: name, source: "anilist", sources: [{ type: "anilist", user: name }], entries: Array.from(byKey.values()).sort(byTitle) };
  }

  var MDL_STATUS = { "Completed": "played", "Watching": "playing", "Currently Watching": "playing", "Plan to Watch": "wishlist", "On-Hold": "wishlist", "On Hold": "wishlist", "Dropped": "played" };

  function profileFromMdl(body, name) {
    var lists = body && body.data && body.data.list;
    if (!lists || typeof lists !== "object") throw new Error("not-mdl");
    var byKey = new Map();
    Object.keys(lists).forEach(function (head) {
      var status = MDL_STATUS[head];
      if (!status) return;
      ((lists[head] && lists[head].items) || []).forEach(function (it) {
        if (!it || !it.name) return;
        var m = /^(.*?)\s*\((\d{4})\)\s*$/.exec(it.name);
        var title = m ? m[1] : String(it.name);
        var year = m ? +m[2] : null;
        var tv = String(it.episode_total) !== "1";
        var score = parseFloat(it.score);
        var x = entry({ title: title, year: year, kind: tv ? "tv" : "movie", rating: score > 0 ? Math.round(score) / 2 : null, played: status !== "wishlist", wishlist: status === "wishlist", status: status === "playing" && !tv ? "played" : status, sub: head === "Dropped" ? "abandoned" : head === "Completed" ? "completed" : null });
        x.mdl = it.id || null;
        byKey.set(x.kind + filmKey(title, year), x);
      });
    });
    return { name: name, source: "mdl", sources: [{ type: "mdl", user: name }], entries: Array.from(byKey.values()).sort(byTitle) };
  }

  window.WatchCore = {
    parseCsv: parseCsv,
    readZip: readZip,
    filmKey: filmKey,
    nameFromFile: nameFromFile,
    profileFromExport: profileFromExport,
    profileFromAniList: profileFromAniList,
    profileFromMdl: profileFromMdl
  };
})();
