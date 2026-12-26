(function () {
  var STEAM_ERRORS = {
    "steam-input": "That doesn't look like a Steam profile link, a custom URL name or a 17-digit Steam ID.",
    "steam-profile": "No Steam profile has that custom URL. Paste the full profile link instead.",
    "steam-key": "Steam import is not set up on this site yet. Use Advanced below.",
    "rate": "Too many requests. Try again in a minute.",
    "offline": "Couldn't reach the server. Check your connection."
  };
  var PRIVACY = "https://steamcommunity.com/my/edit/settings";
  var VIOLENTMONKEY = "https://violentmonkey.github.io/";
  var EXPORT_SCRIPT = "https://raw.githubusercontent.com/ceeprus/userscript/main/backloggd/play-together-export.user.js";
  var BACKLOGGD = "https://backloggd.com/";
  var BRIDGE = "play-backloggd";
  var BRIDGE_ERRORS = {
    "not-found": "Backloggd has no profile with that name.",
    "network": "Couldn't reach Backloggd. Check your connection and try again.",
    "timeout": "Backloggd stopped answering. Try again."
  };
  var readyListener = null;

  function core() { return window.PlayCore; }

  function steamInput(text) { return core().steamInput(text); }

  function who(ctx) { return (ctx.target && ctx.target.name) || null; }

  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  function steamText(p) {
    var s = core().steamSummary(p);
    var parts = [plural(s.games, "game"), s.wishlist + " on wishlist"];
    if (s.top.length) parts.push("recently played: " + s.top.map(function (t) { return t.title + " " + t.hours + " h"; }).join(", "));
    return parts.join(" \u00b7 ");
  }

  function backloggdText(p) {
    var s = core().backloggdSummary(p);
    return [plural(s.total, "game"), ["played", "playing", "backlog", "wishlist"].map(function (k) { return s[k] + " " + k; }).join(", "), s.rated + " rated"].join(" \u00b7 ");
  }

  function link(ctx, href, text) {
    return ctx.h("a", { href: href, target: "_blank", rel: "noopener noreferrer", text: text });
  }

  function head(ctx, title) {
    return ctx.h("div", { class: "watch-trailer-head" }, ctx.h("strong", { id: "PlayDialogTitle", text: title }),
      ctx.h("button", { type: "button", class: "watch-ghost", onclick: function () { ctx.dialog.close(); }, text: "Close" }));
  }

  function input(ctx, attrs) {
    return ctx.h("input", Object.assign({ type: "text", class: "watch-genre-search", autocomplete: "off", spellcheck: "false", "data-bwignore": "true", "data-1p-ignore": "true", "data-lpignore": "true" }, attrs));
  }

  function steamStats(p) {
    var s = core().steamSummary(p);
    var hours = p.entries.reduce(function (t, e) { return t + (e.hours || 0); }, 0);
    var byTitle = {};
    p.entries.forEach(function (e) { byTitle[e.title] = e; });
    return {
      stats: [[s.games, s.games === 1 ? "game" : "games"], [s.wishlist, "on wishlist"], [Math.round(hours).toLocaleString("en-US"), "hours played"]],
      top: s.top.map(function (t) {
        var e = byTitle[t.title] || {};
        return { title: t.title, note: t.hours.toLocaleString("en-US") + " h", icon: e.icon && e.steam ? "https://media.steampowered.com/steamcommunity/public/images/apps/" + e.steam + "/" + e.icon + ".jpg" : null };
      })
    };
  }

  function backloggdStats(p) {
    var s = core().backloggdSummary(p);
    return { stats: [[s.played, "played"], [s.playing, "playing"], [s.backlog, "backlog"], [s.wishlist, "wishlist"], [s.rated, "rated"]], top: [] };
  }

  function card(ctx, o) {
    var h = ctx.h;
    var name = input(ctx, { value: o.name, maxlength: "30", class: "watch-genre-search play-import-name", "aria-label": "Name on this page" });
    var add = h("button", { type: "button", class: "mtg-go" });
    var cancel = h("button", { type: "button", class: "watch-ghost", onclick: o.cancel, text: "Cancel" });
    function label() { add.textContent = o.exists(name.value.trim()) ? "Update" : "Add"; }
    name.addEventListener("input", label);
    label();
    add.addEventListener("click", function () {
      o.profile.name = name.value.trim() || ctx.nextName();
      add.disabled = cancel.disabled = true;
      Promise.resolve(ctx.addProfile(o.profile)).then(function () { ctx.dialog.close(); }, function () {
        add.disabled = cancel.disabled = false;
        o.say("Couldn't save that profile. Try again.", true);
      });
    });
    var face = o.avatar ? h("img", { class: "play-import-avatar", src: o.avatar, alt: "", width: "56", height: "56", referrerpolicy: "no-referrer" })
      : h("span", { class: "play-import-avatar", "aria-hidden": "true", text: Array.from(String(o.name || "?"))[0].toUpperCase() });
    var info = o.info || { stats: [], top: [] };
    var stats = h("dl", { class: "play-import-stats" });
    info.stats.forEach(function (st) { stats.append(h("div", null, h("dt", { text: st[1] }), h("dd", { text: String(st[0]) }))); });
    var top = info.top.length ? h("div", { class: "play-import-top" }, h("span", { class: "watch-label", text: "Recently played" }),
      h.apply(null, ["ul", null].concat(info.top.map(function (t) {
        return h("li", null, t.icon ? h("img", { src: t.icon, alt: "", width: "24", height: "24", loading: "lazy", onerror: function (e) { e.target.remove(); } }) : null, h("span", { class: "play-import-top-title", text: t.title }), h("span", { class: "watch-meta", text: t.note }));
      })))) : null;
    var box = h("div", { class: "play-import-card", role: "group", "aria-label": o.title },
      h("div", { class: "play-import-who" }, face, h("div", { class: "play-import-who-text" }, h("span", { class: "watch-label", text: o.source || "Profile" }), name)),
      stats, top,
      h("div", { class: "play-import-actions" }, cancel, add));
    return { node: box, focus: function () { add.focus(); } };
  }

  function messenger(ctx) {
    var msg = ctx.h("p", { class: "watch-meta play-import-msg", role: "status", "aria-live": "polite" });
    return { node: msg, say: function (text, error, quiet) {
      msg.replaceChildren.apply(msg, [].concat(text == null ? [] : text));
      msg.classList.toggle("play-import-error", !!error);
      msg.classList.toggle("sr-only", !!quiet);
    } };
  }

  function steamFetch(ctx, text) {
    return fetch(ctx.workerBase + "/steam", { method: "POST", headers: { "Content-Type": "text/plain" }, body: text, signal: AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) throw new Error(body.error || "steam");
        return body;
      });
    }, function () { throw new Error("offline"); });
  }

  function steamProfile(ctx, body) {
    var C = ctx.core;
    var p = C.profileFromSteam(body, "");
    if (body.wishlist) p = C.addSteamWishlist(p, body.wishlist);
    p.steamid = body.steamid == null ? null : String(body.steamid);
    p.avatar = body.player && body.player.avatar || null;
    return p;
  }

  function openSteam(ctx) {
    var h = ctx.h;
    var m = messenger(ctx);
    var box = h("div", { class: "play-import-body" });
    var text = input(ctx, { id: "PlayImportSteam", placeholder: "https://steamcommunity.com/id/yourname", enterkeyhint: "go", "aria-describedby": "PlayImportSteamHint PlayImportSteamHelp" });
    var hint = h("p", { id: "PlayImportSteamHint", class: "watch-meta play-import-hint" });
    var go = h("button", { type: "submit", class: "mtg-go", text: "Find profile" });
    var steps = h("ol", { class: "play-import-steps play-import-progress", hidden: true }, h("li", { text: "Reading your Steam library" }));
    function detect() {
      var v = text.value.trim();
      var r = v ? steamInput(v) : null;
      hint.textContent = !v ? "" : !r ? "Not a Steam profile link, custom URL or 17-digit Steam ID yet." : r.vanity ? "Custom URL: " + r.vanity : "Steam ID " + r.id;
      hint.classList.toggle("play-import-error", !!v && !r);
      if (v && !r) text.setAttribute("aria-invalid", "true");
      else text.removeAttribute("aria-invalid");
    }
    function step(n) {
      steps.hidden = n < 0;
      Array.prototype.forEach.call(steps.children, function (li, i) {
        if (i === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
        li.classList.toggle("play-import-done", i < n);
      });
      if (n >= 0) m.say(steps.children[n].textContent + "\u2026");
    }
    function privateError() {
      m.say(["That profile hides its games. Open ", link(ctx, PRIVACY, "Steam privacy settings"), ", set Game details to Public, then try again."], true);
    }
    function exists(steamid) {
      return function () { return !!who(ctx) || (!!steamid && ctx.profiles.some(function (x) { return x.steamid === steamid; })); };
    }
    function confirm(p, player) {
      var same = p.steamid && ctx.profiles.filter(function (x) { return x.steamid === p.steamid; })[0];
      var name = same ? same.name : player && player.name ? player.name.slice(0, 30) : ctx.nextName();
      var c = card(ctx, { profile: p, avatar: p.avatar, name: name, title: player && player.name || name, source: "Steam", info: steamStats(p), text: steamText(p), exists: exists(p.steamid), cancel: function () { ctx.dialog.close(); }, say: m.say });
      box.replaceChildren(c.node);
      m.say("Found " + plural(p.entries.filter(function (e) { return e.owned; }).length, "game") + ". Check and add.", false, true);
      c.focus();
    }
    var form = h("form", { onsubmit: function (e) {
      e.preventDefault();
      var v = text.value.trim();
      if (!v) { m.say("Paste your Steam profile link first.", true); text.focus(); return; }
      if (!steamInput(v)) { m.say(STEAM_ERRORS["steam-input"], true); text.focus(); return; }
      go.disabled = true;
      step(0);
      steamFetch(ctx, v).then(function (body) {
        var p = steamProfile(ctx, body);
        if (!p.entries.some(function (x) { return x.owned; })) throw new Error("steam-private");
        go.disabled = false;
        step(-1);
        confirm(p, body.player);
      }).catch(function (error) {
        go.disabled = false;
        step(-1);
        if (error.message === "steam-private") privateError();
        else m.say(STEAM_ERRORS[error.message] || "Steam didn't answer properly. Try again later.", true);
        text.focus();
      });
    } }, ctx.field("Steam profile", text), hint,
      h("p", { id: "PlayImportSteamHelp", class: "watch-meta", text: "In Steam, click your name, then Profile. Right-click the page, choose Copy Page URL and paste it here." }),
      h("div", { class: "watch-row" }, go), steps);
    text.addEventListener("input", detect);
    box.append(form);

    var id = input(ctx, { placeholder: "7656119\u2026", inputmode: "numeric" });
    var key = input(ctx, { placeholder: "Steam Web API key", class: "watch-genre-search play-import-key" });
    var paste = h("textarea", { class: "watch-genre-search play-paste", rows: "4", placeholder: "Paste what Steam showed here", spellcheck: "false", autocomplete: "off", "data-bwignore": "true", "data-1p-ignore": "true", "data-lpignore": "true" });
    var open = h("a", { class: "watch-ghost", target: "_blank", rel: "noopener noreferrer", href: "#", onclick: function (e) {
      var sid = id.value.trim();
      if (!/^\d{17}$/.test(sid) || !key.value.trim()) { e.preventDefault(); m.say("Enter your 17-digit Steam ID and your Web API key first.", true); return; }
      open.href = "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?include_appinfo=1&include_played_free_games=1&steamid=" + sid + "&key=" + encodeURIComponent(key.value.trim());
    }, text: "Open my Steam library" });
    var addPaste = h("button", { type: "button", class: "watch-ghost", onclick: function () {
      var body;
      try { body = JSON.parse(paste.value); } catch (e) { body = null; }
      var p;
      if (body && body.response && typeof body.response === "object" && !("games" in body.response)) { privateError(); return; }
      try { p = steamProfile(ctx, { response: { games: (body && body.response && body.response.games) || (Array.isArray(body) ? body : null) }, steamid: /^\d{17}$/.test(id.value.trim()) ? id.value.trim() : null }); } catch (e) { m.say("That isn't the Steam games list. Copy the whole page Steam opened, starting with {\"response\".", true); return; }
      if (!p.entries.length) { m.say("That list has no games in it.", true); return; }
      advanced.open = false;
      confirm(p, null);
    }, text: "Add pasted list" });
    var advanced = h("details", { class: "watch-export-sets play-import-advanced" }, h("summary", { text: "Advanced: use your own Steam Web API key" }),
      h("p", { class: "watch-meta", text: "The key only goes into the link and is never saved here." }),
      ctx.field("Steam ID", id), ctx.field("Web API key", key), h("div", { class: "watch-row" }, open), ctx.field("Then paste", paste), h("div", { class: "watch-row" }, addPaste));

    ctx.dialog.replaceChildren(head(ctx, "Add a Steam library"),
      h("p", { class: "watch-meta", text: "Your Steam profile and game details need to be public." }), box, m.node, advanced);
    ctx.dialog.classList.add("play-import-dialog");
    ctx.dialog.addEventListener("close", function () { ctx.dialog.classList.remove("play-import-dialog"); }, { once: true });
    ctx.dialog.showModal();
    text.focus();
  }

  function bridge(action, extra, idle, onMsg) {
    var id = action + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    var timer = null;
    function stop() { clearTimeout(timer); window.removeEventListener("message", listen); }
    function arm() { clearTimeout(timer); timer = setTimeout(function () { stop(); onMsg({ action: "error", code: "timeout" }); }, idle); }
    function listen(e) {
      var d = e.data;
      if (e.source !== window || !d || d.type !== BRIDGE || d.from !== "script" || d.id !== id) return;
      if (d.action === "progress") arm(); else stop();
      onMsg(d);
    }
    window.addEventListener("message", listen);
    arm();
    window.postMessage(Object.assign({ type: BRIDGE, action: action, id: id }, extra), window.location.origin);
    return stop;
  }

  function listName(list) { return list === "likes" ? "Liked" : list.charAt(0).toUpperCase() + list.slice(1); }

  function openBackloggd(ctx) {
    var h = ctx.h;
    var m = messenger(ctx);
    var box = h("div", { class: "play-import-body" });
    var stop = null;
    var bridged = false;
    function halt() { if (stop) stop(); stop = null; }
    function confirmBody(body) {
      var p;
      try { p = ctx.core.profileFromBackloggd(body, typeof body.user === "string" ? body.user : ""); } catch (e) { p = null; }
      if (!p) { m.say("That file isn't a Play Together export from Backloggd. Export it again from your profile.", true); return; }
      if (!p.entries.length) { m.say("That export has no games in it.", true); return; }
      var name = String(who(ctx) || (typeof body.user === "string" && body.user.trim()) || ctx.nextName()).slice(0, 30);
      var c = card(ctx, { profile: p, name: name, title: typeof body.user === "string" && body.user ? "Backloggd: " + body.user : "Backloggd export", source: "Backloggd", info: backloggdStats(p), text: backloggdText(p),
        exists: function () { return !!who(ctx); }, cancel: function () { ctx.dialog.close(); }, say: m.say });
      box.replaceChildren(c.node, m.node);
      m.say("Read " + plural(p.entries.length, "game") + ". Check and add.", false, true);
      c.focus();
    }
    function fileBox() {
      var site = h("a", { class: "watch-ghost", href: BACKLOGGD, target: "_blank", rel: "noopener noreferrer" }, ctx.icon && ctx.icon("link-out"), "Open Backloggd");
      var file = h("input", { type: "file", accept: ".json,application/json", hidden: true });
      var choose = h("button", { type: "button", class: "mtg-go", onclick: function () { file.click(); } }, ctx.icon && ctx.icon("upload"), "Choose file");
      var drop = h("div", { class: "play-import-drop" }, h("p", { class: "watch-meta", text: "Drop the exported file here" }), choose, file);
      function read(f) {
        if (!f) return;
        f.text().then(function (text) {
          var body;
          try { body = JSON.parse(text); } catch (e) { body = null; }
          confirmBody(body);
        }, function () { m.say("Couldn't read that file.", true); });
      }
      file.addEventListener("change", function () { var f = file.files[0]; file.value = ""; read(f); });
      drop.addEventListener("dragover", function (e) {
        if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, "Files") < 0) return;
        e.preventDefault();
        e.stopPropagation();
        drop.setAttribute("data-over", "");
      });
      drop.addEventListener("dragleave", function (e) { if (!drop.contains(e.relatedTarget)) drop.removeAttribute("data-over"); });
      drop.addEventListener("drop", function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.removeAttribute("data-over");
        read(e.dataTransfer && e.dataTransfer.files[0]);
      });
      return h("details", { class: "watch-export-sets play-import-advanced" }, h("summary", { text: "Or drop an exported file" }),
        h("div", { class: "watch-row" }, site), h("p", { class: "watch-meta", text: "Sign in, open your profile, then press Export for Play Together." }), drop);
    }
    function installView() {
      box.replaceChildren(h("ol", { class: "play-import-steps" },
        h("li", null, "Install ", link(ctx, VIOLENTMONKEY, "Violentmonkey"), " in your browser."),
        h("li", null, "Install the ", link(ctx, EXPORT_SCRIPT, "Play Together script"), "."),
        h("li", null, h("div", { class: "watch-row" }, h("button", { type: "button", class: "mtg-go", onclick: function () { window.location.reload(); }, text: "Reload this page" }))),
        h("li", null, "After the import you can delete the script and Violentmonkey; your games stay saved here. Install it again only to import newer changes.")), m.node, fileBox());
      m.say("");
    }
    function bridgeView() {
      bridged = true;
      var row = h("div", { class: "watch-row" });
      var user = null;
      function show(node) { row.replaceChildren.apply(row, node ? [node] : []); if (node) node.focus(); }
      function button(text, onclick, ghost) { return h("button", { type: "button", class: ghost ? "watch-ghost" : "mtg-go", onclick: onclick, text: text }); }
      function result(retry) {
        return function (d) {
          if (d.action === "progress") { m.say(listName(d.list) + ", page " + d.page + " \u00b7 " + plural(d.count, "game") + " so far"); return; }
          stop = null;
          if (d.action === "done") { show(null); confirmBody(d.data); return; }
          if (d.code === "bot-check") {
            m.say("Backloggd wants a quick browser check first. Open it in a new tab and keep this one open: it fills in by itself.");
            show(button("Open Backloggd", openTab));
            return;
          }
          m.say(BRIDGE_ERRORS[d.code] || BRIDGE_ERRORS.network, true);
          show(button("Try again", retry, true));
        };
      }
      function importUser() {
        halt();
        show(null);
        m.say("Reading " + user + "'s games\u2026");
        stop = bridge("import", { user: user }, 30000, result(importUser));
      }
      function openTab() {
        halt();
        window.open(BACKLOGGD + (user ? "u/" + encodeURIComponent(user) + "/" : "") + "?play-together=1", "_blank", "noopener");
        m.say(user ? "Finish in the Backloggd tab. This page fills in by itself." : "In the Backloggd tab, sign in if needed, open your profile and press Send to Play Together. This page fills in by itself.");
        show(button("Open Backloggd again", openTab, true));
        stop = bridge("watch", null, 180000, result(openTab));
      }
      function whoami() {
        halt();
        show(null);
        m.say("Checking Backloggd\u2026");
        stop = bridge("whoami", null, 10000, function (d) {
          stop = null;
          if (d.action === "error") { m.say("The Play Together script didn't answer. Reload this page and try again.", true); show(button("Try again", whoami, true)); return; }
          user = d.user || null;
          if (user) {
            m.say("Signed in to Backloggd as " + user + ".");
            show(button("Import " + user + " from Backloggd", importUser));
          } else {
            m.say("Open Backloggd, sign in if needed, then open your profile. This page fills in by itself.");
            show(button("Open Backloggd", openTab));
          }
        });
      }
      box.replaceChildren(row, m.node, fileBox());
      whoami();
    }
    function render() {
      halt();
      if (document.documentElement.dataset.playBackloggd) bridgeView(); else installView();
    }
    if (readyListener) window.removeEventListener("play-backloggd-ready", readyListener);
    readyListener = function () { if (ctx.dialog.open && box.parentNode === ctx.dialog && !bridged) render(); };
    window.addEventListener("play-backloggd-ready", readyListener);
    ctx.dialog.addEventListener("close", halt, { once: true });
    ctx.dialog.replaceChildren(head(ctx, "Add from Backloggd"), box);
    ctx.dialog.classList.add("play-import-dialog");
    ctx.dialog.addEventListener("close", function () { ctx.dialog.classList.remove("play-import-dialog"); }, { once: true });
    ctx.dialog.showModal();
    render();
    if (!bridged) ctx.dialog.querySelector(".play-import-steps a").focus();
  }

  window.PlayImport = { steamInput: steamInput, steamText: steamText, backloggdText: backloggdText, openSteam: openSteam, openBackloggd: openBackloggd, card: card, messenger: messenger, input: input };
})();
