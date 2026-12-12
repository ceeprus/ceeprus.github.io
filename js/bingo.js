var KEY = "bingo-card";
var BACKUP = "bingo-card-mine";
var SIZES = [3, 4, 5];
var MIN_FONT = 9;
var SAME_FLOOR = 14;
var IMG_SIDE = 320;
var IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/;
var COLORS = { bg: "#282828", text: "#ffffff", line: "#4a4a4a", mark: "#bb6bd9" };
var COLOR_ROWS = [["bg", "Squares"], ["text", "Text"], ["line", "Lines"], ["mark", "Marks"]];
var PALETTE = [
  ["#ffffff", "White"], ["#e6e6e6", "Light grey"], ["#aaaaaa", "Grey"], ["#4a4a4a", "Dark grey"],
  ["#282828", "Charcoal"], ["#121212", "Black"], ["#bb6bd9", "Purple"], ["#3e8ed0", "Blue"],
  ["#30a46c", "Green"], ["#f5c518", "Yellow"], ["#f76b15", "Orange"], ["#e5484d", "Red"], ["#ff8fb1", "Pink"]
];

function str(value, max) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function pic(value) {
  return typeof value === "string" && value.length < 500000 && IMG_RE.test(value) ? value : "";
}

function inPalette(value) {
  return PALETTE.some(function (entry) { return entry[0] === value; });
}

function inkOn(hex) {
  var n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255 > 0.55 ? "#121212" : "#ffffff";
}

function blank(size) {
  return { title: "", size: size, free: true, freeText: "FREE", freeImage: "", same: false, cells: [], images: [], parked: [], extra: "", marks: [], mode: "edit", colors: Object.assign({}, COLORS) };
}

function normalize(raw) {
  raw = raw && typeof raw === "object" ? raw : {};
  var size = SIZES.indexOf(raw.size) !== -1 ? raw.size : 5;
  var st = blank(size);
  st.title = str(raw.title, 80);
  st.free = raw.free !== false;
  st.freeText = typeof raw.freeText === "string" ? raw.freeText.slice(0, 60) : "FREE";
  st.same = raw.same === true;
  st.extra = str(raw.extra, 20000);
  st.mode = raw.mode === "play" ? "play" : "edit";
  st.freeImage = pic(raw.freeImage);
  st.parked = (Array.isArray(raw.parked) ? raw.parked : []).slice(0, 200).map(function (item) {
    return { text: str(item && item.text, 300), img: pic(item && item.img) };
  }).filter(function (item) { return item.img; });
  var colors = raw.colors && typeof raw.colors === "object" ? raw.colors : {};
  Object.keys(COLORS).forEach(function (key) {
    if (inPalette(colors[key])) st.colors[key] = colors[key];
  });
  for (var i = 0; i < size * size; i++) {
    st.cells.push(str(Array.isArray(raw.cells) ? raw.cells[i] : "", 300));
    st.images.push(pic(Array.isArray(raw.images) ? raw.images[i] : ""));
    st.marks.push(Array.isArray(raw.marks) && raw.marks[i] === true);
  }
  return st;
}

function encode(st) {
  var data = { title: st.title, size: st.size, free: st.free, freeText: st.freeText, same: st.same, cells: st.cells, extra: st.extra, colors: st.colors };
  var bin = "";
  new TextEncoder().encode(JSON.stringify(data)).forEach(function (byte) { bin += String.fromCharCode(byte); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(text) {
  var bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
}

function lines(text) {
  return text.split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
}

function shuffled(list) {
  var out = list.slice();
  for (var i = out.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var keep = out[i];
    out[i] = out[j];
    out[j] = keep;
  }
  return out;
}

function center(st) {
  return st.free && st.size % 2 ? (st.size * st.size - 1) / 2 : -1;
}

function slots(st) {
  var out = [];
  for (var i = 0; i < st.size * st.size; i++) if (i !== center(st)) out.push(i);
  return out;
}

function pool(st) {
  var out = [];
  var add = function (i) {
    if (st.cells[i].trim() || st.images[i]) out.push({ text: st.cells[i], img: st.images[i] });
  };
  slots(st).forEach(add);
  var c = center(st);
  if (c !== -1) add(c);
  return out.concat(st.parked, lines(st.extra).map(function (text) { return { text: text, img: "" }; }));
}

function fill(st, changes, list) {
  var next = normalize(Object.assign({}, st, { cells: [], images: [], marks: [], parked: [] }, changes));
  var open = slots(next);
  open.forEach(function (i, k) {
    var item = list[k] || { text: "", img: "" };
    next.cells[i] = item.text;
    next.images[i] = item.img;
  });
  var rest = list.slice(open.length);
  next.parked = rest.filter(function (item) { return item.img; });
  next.extra = rest.filter(function (item) { return !item.img && item.text.trim(); })
    .map(function (item) { return item.text.replace(/\s*\n\s*/g, " "); }).join("\n");
  return next;
}

export function resize(st, size) {
  return fill(st, { size: size }, pool(st));
}

export function shuffle(st) {
  var list = shuffled(pool(st));
  var count = slots(st).length;
  var picked = list.slice(0, count);
  while (picked.length < count) picked.push({ text: "", img: "" });
  return fill(st, {}, shuffled(picked).concat(list.slice(count)));
}

export function lineCells(st) {
  var n = st.size;
  var c = center(st);
  var hit = function (i) { return i === c || st.marks[i]; };
  var groups = [];
  for (var r = 0; r < n; r++) {
    var row = [];
    var col = [];
    for (var k = 0; k < n; k++) {
      row.push(r * n + k);
      col.push(k * n + r);
    }
    groups.push(row, col);
  }
  var down = [];
  var up = [];
  for (var d = 0; d < n; d++) {
    down.push(d * n + d);
    up.push(d * n + (n - 1 - d));
  }
  groups.push(down, up);
  var cells = new Set();
  var count = 0;
  groups.forEach(function (group) {
    if (group.every(hit)) {
      count++;
      group.forEach(function (i) { cells.add(i); });
    }
  });
  return { cells: cells, count: count };
}

function wrap(ctx, text, width) {
  var out = [];
  var fits = true;
  text.split("\n").forEach(function (para) {
    var line = "";
    para.split(/\s+/).filter(Boolean).forEach(function (word) {
      if (ctx.measureText(word).width > width) fits = false;
      var test = line ? line + " " + word : word;
      if (line && ctx.measureText(test).width > width) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    out.push(line);
  });
  return { lines: out, fits: fits };
}

function canvasSize(ctx, text, w, h, max) {
  for (var size = max; size > 12; size--) {
    ctx.font = size + 'px "Cee Mono", monospace';
    var r = wrap(ctx, text, w);
    if (r.fits && r.lines.length * size * 1.15 <= h) return size;
  }
  return 12;
}

export function start(area) {
  var $ = function (name) { return area.querySelector('[data-bingo="' + name + '"]'); };
  var grid = $("grid");
  var status = $("status");
  var title = $("title");
  var extra = $("extra");
  var file = $("file");
  var plainOnly = true;
  var picked = -1;
  var lastWon = 0;
  var undo = null;
  var saveFailed = false;
  var st;

  try {
    st = normalize(JSON.parse(localStorage.getItem(KEY)));
  } catch (error) {
    st = normalize(null);
  }

  function save(quiet) {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      saveFailed = false;
      return true;
    } catch (error) {
      if (!quiet && !saveFailed) say("This browser is not saving the card. Its storage may be full.");
      saveFailed = true;
      return false;
    }
  }

  function backup() {
    try {
      return localStorage.getItem(BACKUP);
    } catch (error) {
      return null;
    }
  }

  function dropBackup() {
    try {
      localStorage.removeItem(BACKUP);
    } catch (error) {}
    $("mine").hidden = true;
  }

  function say(message, canUndo) {
    status.textContent = message;
    if (!canUndo) return;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "bingo-btn bingo-undo";
    button.dataset.act = "undo";
    button.textContent = "Undo";
    status.append(" ", button);
  }

  function change(next, message) {
    undo = st;
    st = next;
    build();
    say(save(true) ? message : message + " Not saved: this browser's storage is full.", true);
  }

  function editable(node) {
    if (node.isContentEditable) return;
    try {
      node.contentEditable = "plaintext-only";
    } catch (error) {
      plainOnly = false;
      node.contentEditable = "true";
    }
  }

  function build() {
    if (picked >= st.size * st.size) picked = -1;
    grid.textContent = "";
    grid.style.setProperty("--n", st.size);
    for (var i = 0; i < st.size * st.size; i++) {
      var cell = document.createElement("div");
      cell.className = "bingo-cell";
      cell.dataset.i = i;
      var text = document.createElement("span");
      text.className = "bingo-text";
      text.spellcheck = false;
      cell.appendChild(text);
      grid.appendChild(cell);
    }
    sync();
    paint();
  }

  function sync() {
    title.value = st.title;
    extra.value = st.extra;
    area.dataset.mode = st.mode;
    area.querySelectorAll("[data-mode-pick]").forEach(function (chip) {
      chip.setAttribute("aria-pressed", String(chip.dataset.modePick === st.mode));
    });
    area.querySelector(".bingo-edit").hidden = st.mode !== "edit";
    area.querySelector(".bingo-play").hidden = st.mode !== "play";
    area.querySelectorAll("[data-size]").forEach(function (chip) {
      chip.setAttribute("aria-pressed", String(Number(chip.dataset.size) === st.size));
    });
    var free = area.querySelector('[data-toggle="free"]');
    free.setAttribute("aria-pressed", String(st.free && st.size % 2 === 1));
    free.setAttribute("aria-disabled", String(st.size % 2 === 0));
    free.title = st.size % 2 ? "" : "Only odd sizes have a center square";
    area.querySelector('[data-toggle="same"]').setAttribute("aria-pressed", String(st.same));
    area.style.setProperty("--cell-bg", st.colors.bg);
    area.style.setProperty("--cell-ink", st.colors.text);
    area.style.setProperty("--cell-line", st.colors.line);
    area.style.setProperty("--mark", st.colors.mark);
    area.style.setProperty("--mark-ink", inkOn(st.colors.mark));
    area.querySelectorAll("[data-swatch]").forEach(function (swatch) {
      swatch.setAttribute("aria-pressed", String(st.colors[swatch.dataset.row] === swatch.dataset.swatch));
    });
  }

  function buildColors() {
    var box = $("colors");
    COLOR_ROWS.forEach(function (row) {
      var label = document.createElement("p");
      label.className = "bingo-label";
      label.id = "BingoColor-" + row[0];
      label.textContent = row[1];
      var group = document.createElement("div");
      group.className = "bingo-swatches";
      group.setAttribute("role", "group");
      group.setAttribute("aria-labelledby", label.id);
      PALETTE.forEach(function (entry) {
        var swatch = document.createElement("button");
        swatch.type = "button";
        swatch.className = "bingo-swatch";
        swatch.dataset.row = row[0];
        swatch.dataset.swatch = entry[0];
        swatch.style.background = entry[0];
        swatch.title = entry[1];
        swatch.setAttribute("aria-label", entry[1]);
        group.appendChild(swatch);
      });
      box.append(label, group);
    });
  }

  function imageOf(i) {
    return i === center(st) ? st.freeImage : st.images[i];
  }

  function pictureButtons() {
    var remove = area.querySelector('[data-act="drop-image"]');
    remove.hidden = picked === -1 || !imageOf(picked);
  }

  function paint() {
    var play = st.mode === "play";
    var c = center(st);
    var won = lineCells(st);
    grid.querySelectorAll(".bingo-cell").forEach(function (cell) {
      var i = Number(cell.dataset.i);
      var text = cell.firstChild;
      var free = i === c;
      var value = free ? st.freeText : st.cells[i];
      if (document.activeElement !== text) text.textContent = value;
      var marked = free || st.marks[i];
      var src = imageOf(i);
      var img = cell.querySelector("img");
      if (src) {
        if (!img) {
          img = document.createElement("img");
          img.alt = "";
          img.draggable = false;
          cell.appendChild(img);
        }
        if (img.getAttribute("src") !== src) img.src = src;
      } else if (img) {
        img.remove();
      }
      cell.classList.toggle("bingo-has-img", !!src);
      cell.classList.toggle("bingo-picked", !play && i === picked);
      cell.classList.toggle("bingo-free", free);
      cell.classList.toggle("bingo-marked", play && marked);
      cell.classList.toggle("bingo-line", play && won.cells.has(i));
      if (play) {
        text.removeAttribute("contenteditable");
        text.removeAttribute("role");
        text.removeAttribute("aria-label");
        cell.setAttribute("role", "button");
        cell.tabIndex = free ? -1 : 0;
        cell.setAttribute("aria-pressed", String(marked));
        if (value.trim()) cell.removeAttribute("aria-label");
        else cell.setAttribute("aria-label", src ? "Picture square" : "Empty square");
      } else {
        cell.removeAttribute("role");
        cell.removeAttribute("tabindex");
        cell.removeAttribute("aria-pressed");
        cell.removeAttribute("aria-label");
        editable(text);
        text.setAttribute("role", "textbox");
        text.setAttribute("aria-multiline", "true");
        text.setAttribute("aria-label", free ? "Free square" : "Row " + (Math.floor(i / st.size) + 1) + ", column " + (i % st.size + 1));
      }
    });
    pictureButtons();
    if (play && won.count !== lastWon) {
      say(won.count ? "Bingo! " + won.count + (won.count === 1 ? " line." : " lines.") : "");
    }
    lastWon = play ? won.count : 0;
    fit();
  }

  function roomOf(cell) {
    var style = getComputedStyle(cell);
    var room = cell.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    return cell.classList.contains("bingo-has-img") ? room * 0.42 : room;
  }

  function overflows(cell, room) {
    var text = cell.firstChild;
    return text.scrollWidth > text.clientWidth + 1 || text.offsetHeight > room;
  }

  function bestSize(cell) {
    var text = cell.firstChild;
    var room = roomOf(cell);
    text.classList.remove("bingo-squeeze");
    var lo = MIN_FONT;
    var hi = Math.max(MIN_FONT, Math.min(room, cell.clientHeight * 0.36));
    for (var step = 0; step < 8; step++) {
      var mid = (lo + hi) / 2;
      text.style.fontSize = mid + "px";
      if (overflows(cell, room)) hi = mid;
      else lo = mid;
    }
    return Math.floor(lo * 10) / 10;
  }

  function apply(cell, size) {
    var text = cell.firstChild;
    var room = roomOf(cell);
    text.style.fontSize = size + "px";
    text.classList.toggle("bingo-squeeze", overflows(cell, room));
  }

  function fit(only) {
    var cells = Array.prototype.slice.call(grid.children);
    if (only && !st.same) cells = [only];
    var sizes = cells.map(function (cell) {
      return cell.firstChild.textContent.trim() ? bestSize(cell) : null;
    });
    var filled = sizes.filter(function (size) { return size !== null && size >= SAME_FLOOR; });
    var shared = filled.length ? Math.min.apply(null, filled) : SAME_FLOOR;
    cells.forEach(function (cell, k) {
      if (sizes[k] === null) cell.firstChild.style.fontSize = "";
      else apply(cell, st.same ? Math.min(shared, sizes[k]) : sizes[k]);
    });
  }

  function focusEnd(node) {
    node.focus();
    var range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    var sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function shareLink() {
    var link = location.origin + location.pathname + "#c=" + encode(st);
    var show = function () {
      status.textContent = "Copy this link: ";
      var input = document.createElement("input");
      input.className = "bingo-link";
      input.readOnly = true;
      input.value = link;
      input.setAttribute("aria-label", "Card link");
      status.append(input);
      input.select();
    };
    if (!navigator.clipboard) return show();
    var pics = st.freeImage || st.parked.length || st.images.some(Boolean);
    navigator.clipboard.writeText(link).then(function () {
      say(pics ? "Link copied. Pictures are too big for a link, so it carries the text only." : "Link copied. Friends who open it get this card and can shuffle their own.");
    }, show);
  }

  function slug(text) {
    return text.trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-").slice(0, 60) || "bingo";
  }

  function loadImg(src) {
    return new Promise(function (resolve) {
      if (!src) return resolve(null);
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function cover(ctx, img, x, y, size) {
    var scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
    var sw = size / scale;
    var sh = size / scale;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, size, size);
  }

  function saveImage() {
    say("Making image…");
    var fonts = document.fonts ? Promise.all([
      document.fonts.load('40px "Cee Mono"'),
      document.fonts.load('700 40px "Cee Mono"')
    ]) : Promise.resolve();
    var count = st.size * st.size;
    var srcs = [];
    for (var i = 0; i < count; i++) srcs.push(imageOf(i));
    Promise.all([fonts.catch(function () {}), Promise.all(srcs.map(loadImg))]).then(function (done) {
      var pics = done[1];
      var colors = st.colors;
      var n = st.size;
      var pad = 48;
      var width = 1200;
      var gap = 4;
      var top = st.title.trim() ? 130 : 0;
      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = width + top;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#1e1e1e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (top) {
        ctx.fillStyle = "#fff";
        var tsize = 64;
        do {
          ctx.font = "700 " + tsize + 'px "Cee Mono", monospace';
        } while (ctx.measureText(st.title).width > width - pad * 2 && --tsize > 20);
        ctx.fillText(st.title, width / 2, pad + 40);
      }
      var gridSize = width - pad * 2;
      var cell = (gridSize - gap * (n + 1)) / n;
      var inner = cell - 24;
      var c = center(st);
      var won = lineCells(st);
      var play = st.mode === "play";
      var texts = st.cells.map(function (value, i) { return i === c ? st.freeText : value; });
      var sizes = texts.map(function (value, i) {
        return value.trim() ? canvasSize(ctx, value, inner, pics[i] ? inner * 0.42 : inner, Math.floor(cell * 0.34)) : 0;
      });
      var floor = Math.round(cell * 0.11);
      var filled = sizes.filter(function (size) { return size >= floor; });
      var shared = filled.length ? Math.min.apply(null, filled) : floor;
      ctx.fillStyle = colors.line;
      ctx.fillRect(pad, pad + top, gridSize, gridSize);
      texts.forEach(function (value, i) {
        var x = pad + gap + (i % n) * (cell + gap);
        var y = pad + top + gap + Math.floor(i / n) * (cell + gap);
        var marked = play && (i === c || st.marks[i]);
        ctx.fillStyle = marked ? colors.mark : colors.bg;
        ctx.fillRect(x, y, cell, cell);
        if (pics[i]) {
          cover(ctx, pics[i], x, y, cell);
          if (marked) {
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = colors.mark;
            ctx.fillRect(x, y, cell, cell);
            ctx.globalAlpha = 1;
          }
        }
        if (play && won.cells.has(i)) {
          ctx.strokeStyle = colors.text;
          ctx.lineWidth = 6;
          ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
        }
        if (!value.trim()) return;
        var size = st.same ? Math.min(shared, sizes[i]) : sizes[i];
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, cell, cell);
        ctx.clip();
        ctx.font = (marked ? "700 " : "") + size + 'px "Cee Mono", monospace';
        var rows = wrap(ctx, value, inner).lines;
        var lh = size * 1.15;
        var mid = y + cell / 2;
        if (pics[i]) {
          mid = y + cell - 12 - rows.length * lh / 2;
          ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
          ctx.fillRect(x + 6, mid - rows.length * lh / 2 - 4, cell - 12, rows.length * lh + 8);
          ctx.fillStyle = "#fff";
        } else {
          ctx.fillStyle = marked ? inkOn(colors.mark) : colors.text;
          if (i === c && !play) ctx.globalAlpha = 0.6;
        }
        rows.forEach(function (row, k) {
          ctx.fillText(row, x + cell / 2, mid + (k - (rows.length - 1) / 2) * lh);
        });
        ctx.restore();
      });
      canvas.toBlob(function (blob) {
        if (!blob) return say("Could not make the image.");
        var link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = slug(st.title) + ".png";
        link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
        say("Image saved.");
      });
    });
  }

  function setPicture(i, source) {
    if (!source || !/^image\//.test(source.type)) return say("That file is not a picture.");
    if (source.size > 25 * 1024 * 1024) return say("That picture is too big. Use one under 25 MB.");
    say("Adding picture…");
    createImageBitmap(source).then(function (bitmap) {
      var scale = Math.min(1, IMG_SIDE / Math.max(bitmap.width, bitmap.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      var url = canvas.toDataURL("image/webp", 0.85);
      if (url.indexOf("data:image/webp") !== 0) url = canvas.toDataURL("image/jpeg", 0.85);
      var next = normalize(st);
      if (i === center(st)) next.freeImage = url;
      else next.images[i] = url;
      picked = i;
      change(next, "Picture added.");
    }, function () {
      say("Could not read that picture. Try a PNG, JPG or WebP.");
    });
  }

  function removePicture(i) {
    var next = normalize(st);
    if (i === center(st)) next.freeImage = "";
    else next.images[i] = "";
    change(next, "Picture removed.");
  }

  grid.addEventListener("input", function (event) {
    var text = event.target.closest(".bingo-text");
    if (!text) return;
    var i = Number(text.parentNode.dataset.i);
    var typed = text.innerText.replace(/\n$/, "");
    var value = typed.slice(0, i === center(st) ? 60 : 300);
    if (value !== typed) {
      text.textContent = value;
      focusEnd(text);
      say("That square is full.");
    }
    if (i === center(st)) st.freeText = value;
    else st.cells[i] = value;
    save();
    fit(text.parentNode);
  });

  grid.addEventListener("paste", function (event) {
    var text = event.target.closest(".bingo-text");
    if (!text) return;
    var pasted = Array.prototype.find.call(event.clipboardData.files, function (each) { return /^image\//.test(each.type); });
    if (pasted) {
      event.preventDefault();
      setPicture(Number(text.parentNode.dataset.i), pasted);
      return;
    }
    if (plainOnly) return;
    event.preventDefault();
    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
  });

  grid.addEventListener("focusin", function (event) {
    var text = event.target.closest(".bingo-text");
    if (!text) return;
    picked = Number(text.parentNode.dataset.i);
    grid.querySelectorAll(".bingo-picked").forEach(function (cell) { cell.classList.remove("bingo-picked"); });
    text.parentNode.classList.add("bingo-picked");
    pictureButtons();
  });

  var hasFiles = function (event) {
    return event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types, "Files") !== -1;
  };

  grid.addEventListener("dragover", function (event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = st.mode === "edit" ? "copy" : "none";
  });

  grid.addEventListener("drop", function (event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    var cell = event.target.closest(".bingo-cell");
    if (st.mode !== "edit") return say("Switch to Edit to add pictures.");
    if (cell && event.dataTransfer.files.length) setPicture(Number(cell.dataset.i), event.dataTransfer.files[0]);
  });

  file.addEventListener("change", function () {
    if (file.files[0] && picked !== -1) setPicture(picked, file.files[0]);
    file.value = "";
  });

  grid.addEventListener("focusout", function (event) {
    if (event.target.closest(".bingo-text")) paint();
  });

  grid.addEventListener("keydown", function (event) {
    var cell = event.target.closest(".bingo-cell");
    if (!cell) return;
    if (event.isComposing || event.keyCode === 229) return;
    if (st.mode === "edit" && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      var next = cell.nextElementSibling;
      if (next) focusEnd(next.firstChild);
      else event.target.blur();
    } else if (st.mode === "play" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      cell.click();
    }
  });

  grid.addEventListener("click", function (event) {
    var cell = event.target.closest(".bingo-cell");
    if (!cell) return;
    var i = Number(cell.dataset.i);
    if (st.mode === "edit") {
      if (event.target === cell) focusEnd(cell.firstChild);
      return;
    }
    if (i === center(st)) return;
    st.marks[i] = !st.marks[i];
    save();
    paint();
  });

  title.addEventListener("input", function () {
    st.title = title.value;
    save();
  });

  extra.addEventListener("input", function () {
    st.extra = extra.value;
    save();
  });

  area.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.modePick) {
      st.mode = button.dataset.modePick;
      if (st.mode === "edit") status.textContent = "";
      sync();
      paint();
      save();
    } else if (button.dataset.size) {
      var size = Number(button.dataset.size);
      if (size !== st.size) change(resize(st, size), "Card is now " + size + "×" + size + ".");
    } else if (button.dataset.toggle === "free") {
      if (st.size % 2 === 0) return;
      st.free = !st.free;
      build();
      save();
    } else if (button.dataset.toggle === "same") {
      st.same = !st.same;
      sync();
      fit();
      save();
    } else if (button.dataset.act === "shuffle") {
      change(shuffle(st), "Shuffled.");
    } else if (button.dataset.act === "clear") {
      change(normalize(Object.assign({}, st, { title: "", cells: [], images: [], parked: [], freeImage: "", marks: [], extra: "" })), "Card cleared.");
    } else if (button.dataset.act === "unmark") {
      change(normalize(Object.assign({}, st, { marks: [] })), "Marks cleared.");
    } else if (button.dataset.act === "undo" && undo) {
      st = undo;
      undo = null;
      build();
      save();
      say("Undone.");
    } else if (button.dataset.swatch) {
      st.colors[button.dataset.row] = button.dataset.swatch;
      sync();
      save();
    } else if (button.dataset.act === "reset-colors") {
      st.colors = Object.assign({}, COLORS);
      sync();
      save();
    } else if (button.dataset.act === "pick-image") {
      if (picked === -1) say("Click a square first, then Add picture.");
      else file.click();
    } else if (button.dataset.act === "drop-image") {
      if (picked !== -1) removePicture(picked);
    } else if (button.dataset.act === "keep") {
      dropBackup();
      say("Kept this card.");
    } else if (button.dataset.act === "mine") {
      var mine = backup();
      dropBackup();
      if (!mine) return;
      try {
        st = normalize(JSON.parse(mine));
      } catch (error) {
        return say("Could not bring back your card.");
      }
      undo = null;
      build();
      save();
      say("Your card is back.");
    } else if (button.dataset.act === "share") {
      shareLink();
    } else if (button.dataset.act === "image") {
      saveImage();
    }
  });

  var hash = location.hash;
  var opened = /^#c=/.test(hash);
  var broken = false;
  var full = false;
  if (opened) {
    try {
      var shared = normalize(decode(hash.slice(3)));
      shared.mode = "play";
      if (pool(st).length && !backup()) {
        try {
          localStorage.setItem(BACKUP, JSON.stringify(st));
        } catch (error) {
          full = true;
        }
      }
      if (full) opened = false;
      else st = shared;
    } catch (error) {
      opened = false;
      broken = true;
    }
    if (!full) history.replaceState(null, "", location.pathname);
  }

  addEventListener("hashchange", function () {
    if (/^#c=/.test(location.hash)) location.reload();
  });

  var pending = 0;
  new ResizeObserver(function () {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () { fit(); });
  }).observe(grid);
  if (document.fonts) document.fonts.ready.then(function () { fit(); });

  buildColors();
  build();
  $("mine").hidden = !backup();
  if (opened) {
    save();
    say("Opened a shared card. New card shuffles your own copy." + (backup() ? " Your own card is saved until you pick Keep this one." : ""));
  } else if (full) {
    say("No room to keep your own card, so the shared card was not opened. Remove some pictures and reload.");
  } else if (broken) {
    say("That link is broken. Ask for a new one.");
  } else if (st.mode === "edit") {
    status.textContent = "";
  }
}
