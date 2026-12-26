(function () {
  var IGDB = "https://images.igdb.com/igdb/image/upload/t_";
  var MAX = 12;

  function items(media, gameplay) {
    media = media || {};
    var videos = (media.videos || []).filter(function (v) { return v && v.id; });
    var trailer = videos.filter(function (v) { return /trailer/i.test(v.name || ""); })[0] || videos[0];
    var out = trailer ? [{ kind: "video", id: trailer.id, name: trailer.name || "" }] : [];
    var play = (gameplay || []).filter(function (v) { return v && v.id; })[0];
    if (play) out.push({ kind: "gameplay", id: play.id, name: play.title || "", channel: play.channel || "", length: play.length || "", seconds: play.seconds || 0 });
    [["screenshots", "screenshot"], ["artworks", "artwork"]].forEach(function (pair) {
      (media[pair[0]] || []).forEach(function (id) { if (id) out.push({ kind: pair[1], id: id }); });
    });
    return out.slice(0, MAX);
  }

  function chevron(d) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2.5");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    return svg;
  }

  function image(id, size) { return /^https:/.test(id) ? (size === "1080p" ? id.replace("/w780/", "/w1280/") : id) : IGDB + size + "/" + encodeURIComponent(id) + ".jpg"; }

  function backdrop(game) {
    var shots = game && game.media && game.media.screenshots;
    return shots && shots[0] ? image(shots[0], "screenshot_med") : null;
  }

  function strip(game, h, players) {
    var list = players ? [] : items(game && game.media, game && game.playthrough);
    var ugc = (players && game && game.community) || [];
    if (!list.length && !ugc.length) return null;
    var title = game.title || game.name || "";
    var pics = [];
    var tiles = [];
    var at = 0;
    var row = h("div", { class: "play-media-row", role: "list", "aria-label": players ? "Player screenshots and videos" : "Videos and screenshots", onscroll: edges });
    var prev = h("button", { type: "button", class: "play-media-nav play-media-prev", "aria-label": "Scroll media back", onclick: function () { page(-1); } }, chevron("M15 5l-7 7 7 7"));
    var next = h("button", { type: "button", class: "play-media-nav play-media-next", "aria-label": "Scroll media forward", onclick: function () { page(1); } }, chevron("M9 5l7 7-7 7"));
    var big = h("img", { class: "play-media-big", alt: "", width: "1920", height: "1080", decoding: "async", draggable: "false" });
    var stage = h("div", { class: "play-media-stage", tabindex: "-1", onpointerdown: grab, onpointermove: drag, onpointerup: drop, onpointercancel: drop }, big);
    var hold = null;
    var pending = 0, pendingDir = 0, slid = false;
    var count = h("span", { class: "play-media-count", "aria-live": "polite" });
    var close = h("button", { type: "button", class: "watch-ghost play-media-close", onclick: shut, text: "Close" });
    var thumbs = h("div", { class: "play-media-thumbs", role: "group", "aria-label": "All images" });
    var downOn = null;
    var box = h("div", { class: "play-media-box", role: "dialog", "aria-modal": "true", "aria-label": title + " images", hidden: true, onkeydown: key, onpointerdown: function (e) { downOn = e.target; slid = false; }, onclick: function (e) { var start = downOn; downOn = null; if ((e.target === box || e.target === stage) && start === e.target && !slid) shut(); } },
      h("div", { class: "play-media-bar" }, count, close),
      stage,
      thumbs,
      h("button", { type: "button", class: "play-media-nav play-media-prev", "aria-label": "Previous image", onclick: function () { show(at - 1); } }, chevron("M15 5l-7 7 7 7")),
      h("button", { type: "button", class: "play-media-nav play-media-next", "aria-label": "Next image", onclick: function () { show(at + 1); } }, chevron("M9 5l7 7-7 7")));

    var shots = [];
    list.forEach(function (it) {
      if (it.kind === "video" || it.kind === "gameplay") {
        var gp = it.kind === "gameplay";
        video(it, gp ? "Gameplay, no commentary" : "Trailer", gp ? [it.channel, it.length].filter(Boolean).join(" · ") : "", (gp ? "Gameplay, no commentary" + ([it.channel, it.length].filter(Boolean).length ? " " + [it.channel, it.length].filter(Boolean).join(" · ") : "") : "Trailer") + ": play, " + title);
      } else shots.push({ thumb: image(it.id, "screenshot_med"), full: image(it.id, "1080p"), label: (it.kind === "artwork" ? "Artwork" : "Screenshot") + ": " + title });
    });
    quads(shots);
    var fans = [];
    ugc.forEach(function (it) {
      if (it.youtube) video({ kind: "community", id: it.youtube }, it.head || "From players", [it.title, it.by].filter(Boolean).join(" · "), (it.head || "From players") + ([it.title, it.by].filter(Boolean).length ? " " + [it.title, it.by].filter(Boolean).join(" · ") : "") + ": play, " + (it.title || title));
      else if (it.image) fans.push({ thumb: /steamusercontent/.test(it.image) ? it.image + "?imw=640&ima=fit" : it.image, full: it.image, label: (it.kind === "artwork" ? "Player artwork" : "Player screenshot") + (it.title ? ": " + it.title : "") + (it.by ? ", by " + it.by : "") });
    });
    quads(fans);
    pics.forEach(function (p, i) { p.n = i; });
    tiles.forEach(function (t, i) { t.setAttribute("aria-label", pics[i].label + " (" + (i + 1) + " of " + pics.length + ")"); });
    if (pics.length < 2) { box.querySelectorAll(".play-media-nav").forEach(function (b) { b.remove(); }); thumbs.remove(); }
    else pics.forEach(function (p, i) {
      thumbs.append(h("button", { type: "button", class: "play-media-thumb", "aria-label": "Show " + p.label, onclick: function () { show(i); } },
        h("img", { src: p.thumb, alt: "", width: "160", height: "90", loading: "lazy", decoding: "async", draggable: "false", referrerpolicy: "no-referrer" })));
    });

    var root = h("div", { class: "play-media" }, prev, row, next, box);
    var width = 0;
    var watch = function () { if (row.clientWidth !== width) { width = row.clientWidth; fit(); } edges(); };
    if (window.ResizeObserver) new ResizeObserver(watch).observe(row);
    else window.addEventListener("resize", watch);
    edges();
    return root;

    function video(it, head, sub, label) {
      var stack = row.lastChild && row.lastChild.classList.contains("play-media-stack") && row.lastChild.children.length < 2 ? row.lastChild : null;
      if (!stack) { stack = h("div", { class: "play-media-cell play-media-stack", role: "listitem" }); row.append(stack); }
      var cell = h("div", { class: "play-media-slot" });
      stack.append(cell);
      cell.append(h("button", { type: "button", class: "play-media-tile play-media-trailer", "aria-label": label, onclick: function () { play(cell, it); } },
        h("img", { src: "https://i.ytimg.com/vi/" + encodeURIComponent(it.id) + "/hqdefault.jpg", alt: "", width: "480", height: "360", loading: "lazy", decoding: "async", draggable: "false" }),
        h("span", { class: "play-media-play", "aria-hidden": "true" }),
        h("span", { class: "play-media-caption", "aria-hidden": "true" }, h("b", { text: head }), sub ? " " : null, sub ? h("span", { text: sub }) : null)));
    }

    function quads(set) {
      for (var i = 0; i < set.length; i += 4) {
        var cell = h("div", { class: "play-media-cell play-media-quad" + (set.length - i < 3 ? " play-media-pair" : ""), role: "listitem" });
        set.slice(i, i + 4).forEach(function (p) {
          var n = pics.length;
          pics.push(p);
          var tile = h("button", { type: "button", class: "play-media-tile", onclick: function () { open(n); } },
            h("img", { src: p.thumb, alt: "", width: "569", height: "320", loading: "lazy", decoding: "async", draggable: "false", referrerpolicy: "no-referrer" }));
          tiles.push(tile);
          cell.append(tile);
        });
        row.append(cell);
      }
    }

    function play(cell, it) {
      var was = Array.prototype.slice.call(cell.childNodes);
      var stack = cell.closest(".play-media-stack");
      cell.classList.add("play-media-playing");
      var start = it.kind === "gameplay" && it.seconds > 1200 ? "&start=" + Math.min(600, Math.floor(it.seconds * 0.08)) : "";
      var stop = h("button", { type: "button", class: "watch-ghost play-media-stop", onclick: function () {
        cell.classList.remove("play-media-playing");
        cell.replaceChildren.apply(cell, was);
        if (stack && !stack.querySelector(".play-media-playing")) stack.classList.remove("play-media-stack-playing");
        if (was[0] && was[0].focus) was[0].focus();
      }, text: "Stop video" });
      cell.replaceChildren(h("iframe", { src: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(it.id) + "?autoplay=1&rel=0" + start, title: title + (it.kind === "gameplay" ? " gameplay" : it.kind === "community" ? " player video" : " trailer"), allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" }), stop);
      if (it.kind === "video") row.scrollLeft = 0;
      stack.classList.add("play-media-stack-playing");
      stop.focus();
    }

    function page(dir) {
      row.scrollBy({ left: dir * Math.max(200, row.clientWidth - 120) });
    }

    function fit() {
      root.style.removeProperty("--play-media-h");
      var base = row.firstElementChild ? row.firstElementChild.offsetHeight : 0;
      var last = row.lastElementChild;
      var room = row.clientWidth, used = last ? last.offsetLeft + last.offsetWidth - row.offsetLeft + 4 : room;
      if (!base || !room || used >= room - 2) return;
      var gaps = (row.children.length - 1) * 8 + 8;
      var grow = Math.min(1.6, (room - gaps) / Math.max(1, used - gaps));
      if (grow > 1.02) root.style.setProperty("--play-media-h", Math.floor(base * grow) + "px");
    }

    function edges() {
      var max = row.scrollWidth - row.clientWidth;
      var flip = getComputedStyle(row).direction === "rtl" ? -1 : 1;
      var x = row.scrollLeft * flip;
      set(prev, x <= 1, next);
      set(next, x >= max - 1, prev);
      root.classList.toggle("play-media-at-start", x <= 1);
      root.classList.toggle("play-media-at-end", x >= max - 1);
    }

    function set(btn, off, other) {
      if (btn.disabled === off) return;
      if (off && document.activeElement === btn) (other.disabled ? row.querySelector("button, iframe") : other).focus();
      btn.disabled = off;
    }

    function show(i) {
      at = (i + pics.length) % pics.length;
      big.src = pics[at].full;
      [at + 1, at - 1].forEach(function (n) { var p = pics[(n + pics.length) % pics.length]; if (p && pics.length > 1) new Image().src = p.full; });
      big.alt = pics[at].label;
      Array.prototype.forEach.call(thumbs.children, function (t, i) {
        if (i === at) { t.setAttribute("aria-current", "true"); t.scrollIntoView({ block: "nearest", inline: "center" }); }
        else t.removeAttribute("aria-current");
      });
      count.textContent = (at + 1) + " / " + pics.length + (/, by /.test(pics[at].label) ? " · " + pics[at].label.split(", by ").pop() : "");
    }

    function calm() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }

    function move(x, ease) {
      big.style.transition = ease || "none";
      big.style.transform = x ? "translateX(" + x + "px)" : "";
    }

    function grab(e) {
      if (pics.length < 2 || e.button > 0 || hold) return;
      if (pending) { clearTimeout(pending); pending = 0; show(at + pendingDir); }
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), dx: 0 };
      if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
      move(0);
    }

    function drag(e) {
      if (!hold || e.pointerId !== hold.id) return;
      hold.dx = e.clientX - hold.x;
      if (Math.abs(hold.dx) > 4) stage.classList.add("play-media-dragging");
      move(hold.dx);
    }

    function drop(e) {
      if (!hold || e.pointerId !== hold.id) return;
      var dx = e.type === "pointercancel" ? 0 : hold.dx, ms = Math.max(1, Date.now() - hold.t);
      hold = null;
      slid = Math.abs(dx) > 4;
      stage.classList.remove("play-media-dragging");
      var w = stage.clientWidth || 1;
      var dir = Math.abs(dx) > w * 0.18 || (Math.abs(dx) > 30 && Math.abs(dx) / ms > 0.11) ? (dx < 0 ? 1 : -1) : 0;
      slide(dir);
    }

    function slide(dir) {
      if (!dir) { move(0, calm() ? "none" : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)"); return; }
      if (calm()) { move(0); show(at + dir); return; }
      var w = stage.clientWidth || 600;
      move(-dir * w, "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)");
      pendingDir = dir;
      pending = setTimeout(function () {
        pending = 0;
        show(at + dir);
        move(dir * w * 0.3);
        void big.offsetWidth;
        move(0, "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)");
      }, 160);
    }

    function open(i) {
      show(i);
      box.hidden = false;
      close.focus();
    }

    function shut() {
      if (pending) { clearTimeout(pending); pending = 0; }
      box.hidden = true;
      hold = null;
      move(0);
      big.removeAttribute("src");
      tiles[at].focus();
    }

    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); }
      else if (e.key === "ArrowLeft" && pics.length > 1) { e.preventDefault(); show(at - 1); }
      else if (e.key === "ArrowRight" && pics.length > 1) { e.preventDefault(); show(at + 1); }
      else if (e.key === "Tab") {
        var stops = box.querySelectorAll("button");
        var first = stops[0], last = stops[stops.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
  }

  window.PlayMedia = { items: items, strip: strip, backdrop: backdrop };
})();
