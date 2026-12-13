var KEY = "bingo-card";
var BACKUP = "bingo-card-mine";
var SIZES = [3, 4, 5];
var DEFAULT_TITLE = "B I N G O !";
var MIN_SIZE = 2;
var MAX_SIZE = 10;
var MIN_FONT = 9;
var MIN_SCALE = 50;
var MAX_SCALE = 150;
var PIPS = [[12, 12], [7.5, 7.5, 16.5, 16.5], [7.5, 7.5, 12, 12, 16.5, 16.5], [7.5, 7.5, 16.5, 7.5, 7.5, 16.5, 16.5, 16.5], [7.5, 7.5, 16.5, 7.5, 12, 12, 7.5, 16.5, 16.5, 16.5], [7.5, 7.5, 16.5, 7.5, 7.5, 12, 16.5, 12, 7.5, 16.5, 16.5, 16.5]];
var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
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

function inkOf(value) {
  return inPalette(value) ? value : "";
}

function scaleOf(value) {
  return Number.isInteger(value) && value >= MIN_SCALE && value <= MAX_SCALE ? value : 100;
}

function oneOf(list) {
  return function (value) { return list.indexOf(value) !== -1 ? value : ""; };
}

var STYLE = {
  ink: inkOf,
  scale: scaleOf,
  pos: oneOf(["top", "middle", "bottom"]),
  bg: function (value) { return value === "none" || inPalette(value) ? value : ""; },
  fx: oneOf(["shadow", "outline", "none"]),
  track: function (value) { return Number.isInteger(value) && value >= -20 && value <= 20 ? value : 0; }
};
var STYLE_KEYS = Object.keys(STYLE);
var FONT_RE = /^data:[\w\/+.-]*;base64,[A-Za-z0-9+\/=]+$/;

function styled(item, from) {
  STYLE_KEYS.forEach(function (key) { item[key] = STYLE[key](from && from[key]); });
  return item;
}

function emptyStyles() {
  var out = {};
  STYLE_KEYS.forEach(function (key) { out[key] = []; });
  return out;
}

function blank(size) {
  return Object.assign({ title: "", size: size, free: true, freeText: "", freeImage: "", same: false, cells: [], images: [], parked: [], extra: "", marks: [], mode: "edit", font: null, colors: Object.assign({}, COLORS) }, emptyStyles());
}

function normalize(raw) {
  raw = raw && typeof raw === "object" ? raw : {};
  var size = Number.isInteger(raw.size) && raw.size >= MIN_SIZE && raw.size <= MAX_SIZE ? raw.size : 5;
  var st = blank(size);
  st.title = str(raw.title, 80);
  st.freeText = typeof raw.freeText === "string" && raw.freeText !== "FREE" ? raw.freeText.slice(0, 60) : "";
  st.same = raw.same === true;
  st.extra = str(raw.extra, 20000);
  st.mode = raw.mode === "play" ? "play" : "edit";
  st.freeImage = pic(raw.freeImage);
  if (raw.font && typeof raw.font.data === "string" && raw.font.data.length < 3000000 && FONT_RE.test(raw.font.data)) {
    st.font = { name: str(raw.font.name, 80) || "Custom font", data: raw.font.data };
  }
  st.parked = (Array.isArray(raw.parked) ? raw.parked : []).slice(0, 200).map(function (item) {
    return styled({ text: str(item && item.text, 300), img: pic(item && item.img) }, item);
  }).filter(function (item) { return item.img; });
  var colors = raw.colors && typeof raw.colors === "object" ? raw.colors : {};
  Object.keys(COLORS).forEach(function (key) {
    if (inPalette(colors[key])) st.colors[key] = colors[key];
  });
  for (var i = 0; i < size * size; i++) {
    st.cells.push(str(Array.isArray(raw.cells) ? raw.cells[i] : "", 300));
    st.images.push(pic(Array.isArray(raw.images) ? raw.images[i] : ""));
    st.marks.push(Array.isArray(raw.marks) && raw.marks[i] === true);
    STYLE_KEYS.forEach(function (key) {
      st[key].push(STYLE[key](Array.isArray(raw[key]) ? raw[key][i] : undefined));
    });
  }
  return st;
}

var RS = "\u001e";
var US = "\u001f";
var PACK = {
  ink: ["i", function (v) { return paletteCode(v); }, function (v) { return paletteOf(v); }],
  scale: ["s", String, Number],
  pos: ["p", function (v) { return v[0]; }, function (v) { return { t: "top", m: "middle", b: "bottom" }[v]; }],
  bg: ["b", function (v) { return v === "none" ? "n" : paletteCode(v); }, function (v) { return v === "n" ? "none" : paletteOf(v); }],
  fx: ["f", function (v) { return v[0]; }, function (v) { return { s: "shadow", o: "outline", n: "none" }[v]; }],
  track: ["t", String, Number]
};

function paletteCode(value) {
  return PALETTE.findIndex(function (entry) { return entry[0] === value; }).toString(36);
}

function paletteOf(code) {
  var entry = PALETTE[parseInt(code, 36)];
  return entry ? entry[0] : "";
}

function clean(text) {
  return text.replace(/[\u001e\u001f]/g, " ");
}

export function packCard(st) {
  var cells = st.cells.map(clean);
  while (cells.length && !cells[cells.length - 1]) cells.pop();
  var colors = Object.keys(COLORS).map(function (key) { return st.colors[key] === COLORS[key] ? "-" : paletteCode(st.colors[key]); }).join("");
  var marks = st.mode === "play" ? st.marks.reduce(function (out, on, i) { return on ? out.concat(i) : out; }, []).join(".") : "";
  var styles = STYLE_KEYS.map(function (key) {
    var plain = STYLE[key]();
    var parts = [];
    st[key].forEach(function (value, i) { if (value !== plain) parts.push(i + "=" + PACK[key][1](value)); });
    return parts.length ? PACK[key][0] + parts.join(",") : "";
  }).filter(Boolean).join(US);
  var fields = [
    st.size === 5 ? "" : String(st.size),
    st.title.trim() && st.title !== DEFAULT_TITLE ? clean(st.title) : "",
    clean(st.freeText),
    cells.join(US),
    st.extra.trim() ? clean(st.extra) : "",
    colors === "----" ? "" : colors,
    st.same ? "1" : "",
    marks,
    styles
  ];
  while (fields.length > 1 && !fields[fields.length - 1]) fields.pop();
  return fields.join(RS);
}

export function unpackCard(text) {
  var f = text.split(RS);
  var size = f[0] ? Number(f[0]) : 5;
  var raw = { size: size, title: f[1] || "", freeText: f[2] || "", cells: (f[3] || "").split(US), extra: f[4] || "", same: f[6] === "1", colors: {} };
  Object.keys(COLORS).forEach(function (key, k) {
    var code = (f[5] || "")[k];
    if (code && code !== "-") raw.colors[key] = paletteOf(code);
  });
  if (f[7]) {
    raw.marks = [];
    f[7].split(".").forEach(function (i) { raw.marks[Number(i)] = true; });
  }
  (f[8] || "").split(US).filter(Boolean).forEach(function (group) {
    var key = STYLE_KEYS.find(function (each) { return PACK[each][0] === group[0]; });
    if (!key) return;
    raw[key] = [];
    group.slice(1).split(",").forEach(function (part) {
      var at = part.indexOf("=");
      raw[key][Number(part.slice(0, at))] = PACK[key][2](part.slice(at + 1));
    });
  });
  return raw;
}

function toB64(bytes) {
  var bin = "";
  bytes.forEach(function (byte) { bin += String.fromCharCode(byte); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64(text) {
  var bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, function (c) { return c.charCodeAt(0); });
}

function piped(bytes, stream) {
  return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
}

export function encode(st) {
  return piped(new TextEncoder().encode(packCard(st)), new CompressionStream("deflate-raw")).then(function (packed) {
    return "#b=" + toB64(packed);
  });
}

export function decodeHash(hash) {
  return Promise.resolve().then(function () {
    return piped(fromB64(hash.slice(3)), new DecompressionStream("deflate-raw"));
  }).then(function (bytes) {
    return unpackCard(new TextDecoder().decode(bytes));
  });
}

function lines(text) {
  return text.split(/[\n,]/).map(function (line) { return line.trim(); }).filter(Boolean);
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

function edgeOf(st, i, img) {
  return st.fx[i] || (img && (st.bg[i] === "" || st.bg[i] === "none") ? "outline" : "");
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
    if (!st.cells[i].trim() && !st.images[i]) return;
    var item = { text: st.cells[i], img: st.images[i] };
    STYLE_KEYS.forEach(function (key) { item[key] = st[key][i]; });
    out.push(item);
  };
  slots(st).forEach(add);
  var c = center(st);
  if (c !== -1) add(c);
  return out.concat(st.parked, lines(st.extra).map(function (text) { return styled({ text: text, img: "" }); }));
}

function fill(st, changes, list) {
  var next = normalize(Object.assign({}, st, { cells: [], images: [], marks: [], parked: [] }, emptyStyles(), changes));
  var open = slots(next);
  open.forEach(function (i, k) {
    var item = list[k] || { text: "", img: "" };
    next.cells[i] = item.text;
    next.images[i] = item.img;
    STYLE_KEYS.forEach(function (key) { next[key][i] = STYLE[key](item[key]); });
  });
  var rest = list.slice(open.length);
  next.parked = rest.filter(function (item) { return item.img; });
  next.extra = rest.filter(function (item) { return !item.img && item.text.trim(); })
    .map(function (item) { return item.text.replace(/\s*\n\s*/g, " "); }).join("\n");
  return next;
}

function emptySlots(st) {
  return slots(st).filter(function (i) { return !st.cells[i].trim() && !st.images[i]; });
}

export function fillEmpty(st) {
  var open = emptySlots(st);
  var list = shuffled(st.parked.concat(lines(st.extra).map(function (text) { return styled({ text: text, img: "" }); })));
  var next = normalize(Object.assign({}, st, { parked: [] }));
  open.forEach(function (i, k) {
    var item = list[k];
    if (!item) return;
    next.cells[i] = item.text;
    next.images[i] = item.img;
    STYLE_KEYS.forEach(function (key) { next[key][i] = STYLE[key](item[key]); });
  });
  var rest = list.slice(open.length);
  next.parked = rest.filter(function (item) { return item.img; });
  next.extra = rest.filter(function (item) { return !item.img; }).map(function (item) { return item.text; }).join("\n");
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

function canvasSize(ctx, text, w, h, max, fam) {
  for (var size = max; size > 12; size--) {
    ctx.font = size + "px " + fam;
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
  var sizeInput = $("size");
  var file = $("file");
  var squareBox = $("square");
  var squareText = $("square-text");
  var scaleInput = $("scale");
  var trackInput = $("track");
  var live = $("live");
  var emptyCount = area.querySelector('[data-act="first-empty"]');
  var fillButton = area.querySelector('[data-act="fill-empty"]');
  var clearBtn = area.querySelector('[data-act="clear"]');
  var armTimer = 0;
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

  function done(button, text) {
    live.textContent = text;
    if (!button) return;
    clearTimeout(button.doneTimer);
    if (button.classList.contains("bingo-icon")) {
      if (!button.idle) button.idle = button.innerHTML;
      button.innerHTML = CHECK;
    }
    button.dataset.tip = text;
    button.classList.add("bingo-done");
    button.doneTimer = setTimeout(function () {
      button.classList.remove("bingo-done");
      delete button.dataset.tip;
      if (button.idle) button.innerHTML = button.idle;
    }, 1800);
  }

  function disarm() {
    clearTimeout(armTimer);
    clearBtn.classList.remove("bingo-armed");
    delete clearBtn.dataset.tip;
    clearBtn.setAttribute("aria-label", "Clear card");
    clearBtn.title = "Clear card";
  }

  var face = -1;

  function roll(animate) {
    var next = Math.floor(Math.random() * (face < 0 ? 6 : 5));
    face = face >= 0 && next >= face ? next + 1 : next;
    var dots = "";
    for (var k = 0; k < PIPS[face].length; k += 2) dots += '<circle cx="' + PIPS[face][k] + '" cy="' + PIPS[face][k + 1] + '" r="1.4" fill="currentColor" stroke="none"/>';
    area.querySelectorAll('[data-act="shuffle"]').forEach(function (button) {
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/>' + dots + "</svg>Shuffle";
      button.classList.remove("bingo-roll");
      if (animate) {
        void button.offsetWidth;
        button.classList.add("bingo-roll");
      }
    });
  }

  var styleUndo = null;

  function styleApplied() {
    return !!styleUndo && STYLE_KEYS.every(function (key) {
      return st[key].every(function (value) { return value === styleUndo.used[key]; });
    });
  }

  function change(next, message) {
    styleUndo = null;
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
      var n = st.size;
      cell.className = "bingo-cell" + (i === 0 ? " bingo-tl" : "") + (i === n - 1 ? " bingo-tr" : "") + (i === n * (n - 1) ? " bingo-bl" : "") + (i === n * n - 1 ? " bingo-br" : "");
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
    var custom = SIZES.indexOf(st.size) === -1;
    area.querySelector('[data-act="custom-size"]').setAttribute("aria-pressed", String(custom));
    if (custom) sizeInput.hidden = false;
    if (document.activeElement !== sizeInput) sizeInput.value = st.size;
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

  function panel() {
    var show = picked !== -1 && st.mode === "edit";
    squareBox.hidden = !show;
    if (!show) return;
    var free = picked === center(st);
    squareText.maxLength = free ? 60 : 300;
    squareText.placeholder = free ? "FREE" : "";
    if (document.activeElement !== squareText) squareText.value = free ? st.freeText : st.cells[picked];
    squareBox.querySelectorAll("[data-ink]").forEach(function (swatch) {
      swatch.setAttribute("aria-pressed", String(swatch.dataset.ink === st.ink[picked]));
    });
    scaleInput.value = st.scale[picked];
    $("scale-out").textContent = st.scale[picked] + "%";
    area.querySelector('[data-act="reset-scale"]').hidden = st.scale[picked] === 100;
    trackInput.value = st.track[picked];
    $("track-out").textContent = (st.track[picked] > 0 ? "+" : "") + st.track[picked];
    area.querySelector('[data-act="reset-track"]').hidden = st.track[picked] === 0;
    var all = area.querySelector('[data-act="style-all"]');
    var applied = styleApplied();
    var plain = STYLE_KEYS.every(function (key) { return st[key][picked] === STYLE[key](); });
    all.hidden = !applied && plain;
    all.setAttribute("aria-pressed", String(applied));
    all.lastChild.textContent = applied ? "Undo every square" : "Every square";
    area.querySelector('[data-act="style-reset"]').hidden = plain;
    area.querySelector('[data-act="style-reset-all"]').hidden = STYLE_KEYS.every(function (key) {
      return st[key].every(function (value) { return value === STYLE[key](); });
    });
    var pos = st.pos[picked] || "middle";
    squareBox.querySelectorAll("[data-pos]").forEach(function (chip) {
      chip.setAttribute("aria-pressed", String(chip.dataset.pos === pos));
    });
    squareBox.querySelectorAll("[data-bg]").forEach(function (swatch) {
      swatch.setAttribute("aria-pressed", String(swatch.dataset.bg === st.bg[picked]));
    });
    squareBox.querySelectorAll("[data-fx]").forEach(function (chip) {
      chip.setAttribute("aria-pressed", String(chip.dataset.fx === edgeOf(st, picked, imageOf(picked))));
    });
    pictureButtons();
  }

  function buildBgs() {
    var box = $("bg");
    [["none", "No background"]].concat(PALETTE).forEach(function (entry) {
      var swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = "bingo-swatch" + (entry[0] === "none" ? " bingo-none" : "");
      swatch.dataset.bg = entry[0];
      if (entry[0] !== "none") swatch.style.background = entry[0];
      swatch.title = entry[1];
      swatch.setAttribute("aria-label", entry[1]);
      box.appendChild(swatch);
    });
  }

  var FONT_FAMILY = '"BingoCustom", "Cee Mono", monospace';
  var fontFace = null;

  function loadFont() {
    if (fontFace) document.fonts.delete(fontFace);
    fontFace = null;
    area.style.removeProperty("--bingo-font");
    $("font-name").textContent = st.font ? st.font.name : "";
    area.querySelector('[data-act="drop-font"]').hidden = !st.font;
    if (!st.font) return fit();
    var face = new FontFace("BingoCustom", "url(" + st.font.data + ")");
    return face.load().then(function () {
      document.fonts.add(face);
      fontFace = face;
      area.style.setProperty("--bingo-font", FONT_FAMILY);
      fit();
    }, function () {
      st.font = null;
      save();
      $("font-name").textContent = "";
      area.querySelector('[data-act="drop-font"]').hidden = true;
      say("That font file could not be read. Try a TTF, OTF or WOFF file.");
    });
  }

  function family() {
    return fontFace ? FONT_FAMILY : '"Cee Mono", monospace';
  }

  function buildInks() {
    var box = $("ink");
    PALETTE.forEach(function (entry) {
      var swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = "bingo-swatch";
      swatch.dataset.ink = entry[0];
      swatch.style.background = entry[0];
      swatch.title = entry[1];
      swatch.setAttribute("aria-label", entry[1]);
      box.appendChild(swatch);
    });
  }

  function pick(i) {
    picked = i;
    grid.querySelectorAll(".bingo-cell").forEach(function (cell) {
      cell.classList.toggle("bingo-picked", Number(cell.dataset.i) === i);
    });
    panel();
  }

  function setText(i, value) {
    if (i === center(st)) st.freeText = value;
    else st.cells[i] = value;
    save();
    empties();
  }

  function empties() {
    var open = st.mode === "edit" ? emptySlots(st) : [];
    grid.querySelectorAll(".bingo-cell").forEach(function (cell) {
      cell.classList.toggle("bingo-empty", open.indexOf(Number(cell.dataset.i)) !== -1);
    });
    emptyCount.hidden = !open.length;
    emptyCount.textContent = open.length + (open.length === 1 ? " empty square" : " empty squares");
    fillButton.hidden = !open.length || !(st.parked.length || lines(st.extra).length);
  }

  function moveTo(i, atStart) {
    var cell = grid.children[i];
    if (!cell) return;
    if (st.mode === "play") return cell.focus();
    focusEnd(cell.firstChild);
    if (atStart) getSelection().collapse(cell.firstChild, 0);
  }

  function caretAt(text) {
    var sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return null;
    var range = document.createRange();
    range.selectNodeContents(text);
    range.setEnd(sel.focusNode, sel.focusOffset);
    var before = range.toString().length;
    return { start: before === 0, end: before >= text.textContent.length };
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
      text.classList.toggle("bingo-blank", !value);
      var marked = free || st.marks[i];
      var boxed = st.bg[i] !== "" && st.bg[i] !== "none";
      text.style.background = boxed ? st.bg[i] + "a6" : "";
      text.style.color = boxed ? st.ink[i] || inkOn(st.bg[i]) : st.ink[i] && !(play && marked) ? st.ink[i] : "";
      text.style.letterSpacing = st.track[i] ? st.track[i] / 100 + "em" : "";
      cell.style.alignItems = { top: "flex-start", middle: "center", bottom: "flex-end" }[st.pos[i]] || "";
      cell.classList.toggle("bingo-boxed", boxed);
      var edge = edgeOf(st, i, imageOf(i));
      cell.classList.toggle("bingo-fx-shadow", edge === "shadow");
      cell.classList.toggle("bingo-fx-outline", edge === "outline");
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
        else cell.setAttribute("aria-label", src ? "Image square" : "Empty square");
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
    panel();
    if (play && won.count !== lastWon) {
      say(won.count ? "Bingo! " + won.count + (won.count === 1 ? " line." : " lines.") : "");
    }
    lastWon = play ? won.count : 0;
    empties();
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
      else apply(cell, (st.same ? Math.min(shared, sizes[k]) : sizes[k]) * st.scale[Number(cell.dataset.i)] / 100);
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

  function shareLink(button) {
    if (typeof CompressionStream !== "function") return say("This browser cannot make share links. Try an up-to-date Firefox, Chrome or Safari.");
    encode(st).then(function (hash) { copyLink(button, location.origin + location.pathname + hash); });
  }

  function copyLink(button, link) {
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
    var pics = st.freeImage || st.parked.length || st.images.some(Boolean) || st.font;
    navigator.clipboard.writeText(link).then(function () {
      done(button, pics ? "Copied, text only" : "Link copied");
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

  function saveImage(button) {
    var fonts = document.fonts ? Promise.all([
      document.fonts.load('40px "Cee Mono"'),
      document.fonts.load('700 40px "Cee Mono"')
    ]) : Promise.resolve();
    var count = st.size * st.size;
    var srcs = [];
    for (var i = 0; i < count; i++) srcs.push(imageOf(i));
    Promise.all([fonts.catch(function () {}), Promise.all(srcs.map(loadImg))]).then(function (loaded) {
      var pics = loaded[1];
      var colors = st.colors;
      var n = st.size;
      var pad = 48;
      var width = 1200;
      var gap = 4;
      var heading = st.title.trim() ? st.title : DEFAULT_TITLE;
      var top = 130;
      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = width + top;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#1e1e1e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      {
        ctx.fillStyle = "#fff";
        var tsize = 64;
        do {
          ctx.font = "700 " + tsize + "px " + family();
        } while (ctx.measureText(heading).width > width - pad * 2 && --tsize > 20);
        ctx.fillText(heading, width / 2, pad + 40);
      }
      var gridSize = width - pad * 2;
      var cell = (gridSize - gap * (n + 1)) / n;
      var inner = cell - 24;
      var c = center(st);
      var won = lineCells(st);
      var play = st.mode === "play";
      var texts = st.cells.map(function (value, i) { return i === c ? st.freeText || "FREE" : value; });
      var sizes = texts.map(function (value, i) {
        return value.trim() ? canvasSize(ctx, value, inner, pics[i] ? inner * 0.42 : inner, Math.floor(cell * 0.34), family()) : 0;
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
        var size = Math.round((st.same ? Math.min(shared, sizes[i]) : sizes[i]) * st.scale[i] / 100);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, cell, cell);
        ctx.clip();
        ctx.font = size + "px " + family();
        ctx.letterSpacing = st.track[i] * size / 100 + "px";
        var rows = wrap(ctx, value, inner).lines;
        var lh = size * 1.15;
        var half = rows.length * lh / 2;
        var pos = st.pos[i] || "middle";
        var mid = pos === "top" ? y + 12 + half : pos === "bottom" ? y + cell - 12 - half : y + cell / 2;
        var boxed = st.bg[i] !== "" && st.bg[i] !== "none";
        if (boxed) {
          ctx.fillStyle = st.bg[i] + "a6";
          ctx.fillRect(x + 6, mid - half - 4, cell - 12, rows.length * lh + 8);
          ctx.fillStyle = st.ink[i] || inkOn(st.bg[i]);
        } else if (pics[i]) {
          ctx.fillStyle = st.ink[i] || "#fff";
        } else {
          ctx.fillStyle = marked ? inkOn(colors.mark) : st.ink[i] || colors.text;
          if (i === c && !play && !st.freeText) ctx.globalAlpha = 0.6;
        }
        var edge = edgeOf(st, i, pics[i]);
        if (edge === "shadow") {
          ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
          ctx.shadowBlur = size * 0.2;
          ctx.shadowOffsetY = size * 0.04;
        }
        rows.forEach(function (row, k) {
          var ty = mid + (k - (rows.length - 1) / 2) * lh;
          if (edge === "outline") {
            ctx.save();
            ctx.strokeStyle = "#000";
            ctx.lineWidth = size * 0.28;
            ctx.lineJoin = "round";
            ctx.strokeText(row, x + cell / 2, ty);
            ctx.restore();
          }
          ctx.fillText(row, x + cell / 2, ty);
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
        done(button, "Image saved");
      });
    });
  }

  function setPicture(i, source) {
    if (!source || !/^image\//.test(source.type)) return say("That file is not an image.");
    if (source.size > 25 * 1024 * 1024) return say("That image is too big. Use one under 25 MB.");
    say("Adding image…");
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
      change(next, "Image added.");
    }, function () {
      say("Could not read that image. Try a PNG, JPG or WebP.");
    });
  }

  function removePicture(i) {
    var next = normalize(st);
    if (i === center(st)) next.freeImage = "";
    else next.images[i] = "";
    change(next, "Image removed.");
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
    setText(i, value);
    text.classList.toggle("bingo-blank", !value);
    if (i === picked && document.activeElement !== squareText) squareText.value = value;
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
    pick(Number(text.parentNode.dataset.i));
  });

  squareText.addEventListener("input", function () {
    if (picked === -1) return;
    var cell = grid.children[picked];
    setText(picked, squareText.value);
    cell.firstChild.textContent = squareText.value;
    cell.firstChild.classList.toggle("bingo-blank", !squareText.value);
    fit(cell);
  });

  trackInput.addEventListener("input", function () {
    if (picked === -1) return;
    st.track[picked] = STYLE.track(Number(trackInput.value));
    paint();
    save();
  });

  scaleInput.addEventListener("input", function () {
    if (picked === -1) return;
    st.scale[picked] = scaleOf(Number(scaleInput.value));
    panel();
    fit();
    save();
  });

  clearBtn.addEventListener("blur", disarm);

  document.addEventListener("pointerdown", function (event) {
    if (picked === -1 || event.target.closest(".bingo-grid, .bingo-square, button, input, textarea, label, details")) return;
    pick(-1);
  });

  var hasFiles = function (event) {
    return event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types, "Files") !== -1;
  };

  var dropOn = null;

  function dropTarget(node) {
    if (dropOn === node) return;
    if (dropOn) dropOn.classList.remove("bingo-drop");
    dropOn = node;
    if (node) node.classList.add("bingo-drop");
  }

  grid.addEventListener("dragover", function (event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = st.mode === "edit" ? "copy" : "none";
    dropTarget(st.mode === "edit" ? event.target.closest(".bingo-cell") : null);
  });

  grid.addEventListener("drop", function (event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dropTarget(null);
    var cell = event.target.closest(".bingo-cell");
    if (st.mode !== "edit") return say("Switch to Edit to add images.");
    if (cell && event.dataTransfer.files.length) setPicture(Number(cell.dataset.i), event.dataTransfer.files[0]);
  });

  squareBox.addEventListener("dragover", function (event) {
    if (!hasFiles(event) || picked === -1) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    dropTarget(squareBox);
  });

  squareBox.addEventListener("drop", function (event) {
    if (!hasFiles(event) || picked === -1) return;
    event.preventDefault();
    dropTarget(null);
    if (event.dataTransfer.files.length) setPicture(picked, event.dataTransfer.files[0]);
  });

  ["dragleave", "dragend"].forEach(function (type) {
    document.addEventListener(type, function (event) {
      if (type === "dragend" || !event.relatedTarget || !dropOn || !dropOn.contains(event.relatedTarget)) dropTarget(null);
    });
  });

  $("font-file").addEventListener("change", function () {
    var source = $("font-file").files[0];
    $("font-file").value = "";
    if (!source) return;
    if (source.size > 2 * 1024 * 1024) return say("That font is too big. Use one under 2 MB.");
    var reader = new FileReader();
    reader.onload = function () {
      var data = String(reader.result).replace(/^data:[^;,]*;base64,/, "data:font/" + (source.name.split(".").pop() || "ttf").toLowerCase() + ";base64,");
      if (!FONT_RE.test(data)) return say("That font file could not be read. Try a TTF, OTF or WOFF file.");
      st.font = { name: source.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Custom font", data: data };
      loadFont().then(function () {
        var button = area.querySelector('[data-act="pick-font"]');
        if (st.font && !save(true)) say("The font works now but is too big to keep after a reload.");
        else if (st.font) done(button, "Font added");
      });
    };
    reader.onerror = function () { say("Could not read that font file."); };
    reader.readAsDataURL(source);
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
    var i = Number(cell.dataset.i);
    var n = st.size;
    var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[event.key];
    if (step && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      var to = i + step;
      if (to < 0 || to >= n * n) return;
      if (st.mode === "edit") {
        var at = caretAt(cell.firstChild);
        var multi = cell.firstChild.textContent.indexOf("\n") !== -1;
        if (!at) return;
        if (step === -1 && !at.start) return;
        if (step === 1 && !at.end) return;
        if (step === -n && multi && !at.start) return;
        if (step === n && multi && !at.end) return;
      }
      event.preventDefault();
      moveTo(to, step === 1);
      return;
    }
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

  sizeInput.addEventListener("blur", function (event) {
    if (SIZES.indexOf(st.size) !== -1 && !(event.relatedTarget && event.relatedTarget.dataset.act === "custom-size")) sizeInput.hidden = true;
  });

  sizeInput.addEventListener("change", function () {
    var size = Math.round(Number(sizeInput.value));
    if (!(size >= MIN_SIZE && size <= MAX_SIZE)) {
      sizeInput.value = st.size;
      return say("Pick a size from " + MIN_SIZE + " to " + MAX_SIZE + ".");
    }
    sizeInput.value = size;
    if (size !== st.size) change(resize(st, size), "Card is now " + size + "×" + size + ".");
  });

  extra.addEventListener("input", function () {
    st.extra = extra.value;
    save();
    empties();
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
      sizeInput.hidden = true;
      if (size !== st.size) change(resize(st, size), "Card is now " + size + "×" + size + ".");
    } else if (button.dataset.act === "custom-size") {
      if (!sizeInput.hidden && SIZES.indexOf(st.size) !== -1) {
        sizeInput.hidden = true;
        return;
      }
      sizeInput.hidden = false;
      sizeInput.value = st.size;
      sizeInput.focus();
      sizeInput.select();
    } else if (button.dataset.toggle === "same") {
      st.same = !st.same;
      sync();
      fit();
      save();
    } else if (button.dataset.act === "shuffle") {
      roll(true);
      change(shuffle(st), "Shuffled.");
    } else if (button.dataset.act === "clear") {
      if (!clearBtn.classList.contains("bingo-armed")) {
        clearBtn.classList.add("bingo-armed");
        clearBtn.dataset.tip = "Click again to clear";
        clearBtn.setAttribute("aria-label", "Click again to clear the card");
        clearBtn.title = "Click again to clear the card";
        live.textContent = "Click again to clear the card.";
        armTimer = setTimeout(disarm, 4000);
        return;
      }
      disarm();
      change(normalize(Object.assign({}, st, { title: "", cells: [], images: [], parked: [], freeImage: "", marks: [], extra: "" }, emptyStyles())), "Card cleared.");
    } else if (button.dataset.act === "unmark") {
      change(normalize(Object.assign({}, st, { marks: [] })), "Marks cleared.");
    } else if (button.dataset.act === "undo" && undo) {
      st = undo;
      undo = null;
      build();
      save();
      say("Undone.");
    } else if (button.dataset.act === "reset-track") {
      if (picked === -1) return;
      st.track[picked] = 0;
      trackInput.focus();
      paint();
      save();
    } else if (button.dataset.act === "reset-scale") {
      if (picked === -1) return;
      st.scale[picked] = 100;
      scaleInput.focus();
      panel();
      fit();
      save();
    } else if (button.dataset.pos) {
      if (picked === -1) return;
      st.pos[picked] = button.dataset.pos;
      paint();
      fit();
      save();
    } else if (button.dataset.bg) {
      if (picked === -1) return;
      st.bg[picked] = st.bg[picked] === button.dataset.bg ? "" : button.dataset.bg;
      paint();
      save();
    } else if (button.dataset.fx) {
      if (picked === -1) return;
      var want = edgeOf(st, picked, imageOf(picked)) === button.dataset.fx ? "none" : button.dataset.fx;
      st.fx[picked] = "";
      if (edgeOf(st, picked, imageOf(picked)) !== (want === "none" ? "" : want)) st.fx[picked] = want;
      paint();
      save();
    } else if (button.dataset.act === "style-all") {
      if (picked === -1) return;
      if (styleApplied()) {
        STYLE_KEYS.forEach(function (key) { st[key] = styleUndo.before[key]; });
        styleUndo = null;
        paint();
        save();
        live.textContent = "Square styles restored.";
        return;
      }
      var from = picked;
      styleUndo = { before: {}, used: {} };
      STYLE_KEYS.forEach(function (key) {
        styleUndo.before[key] = st[key].slice();
        styleUndo.used[key] = st[key][from];
        st[key] = st[key].map(function () { return st[key][from]; });
      });
      paint();
      save();
      live.textContent = "Used on every square.";
    } else if (button.dataset.act === "first-empty") {
      var first = grid.querySelector(".bingo-empty");
      if (first) moveTo(Number(first.dataset.i));
    } else if (button.dataset.act === "fill-empty") {
      var before = emptySlots(st).length;
      var filled = fillEmpty(st);
      var left = emptySlots(filled).length;
      change(filled, (before - left) + (before - left === 1 ? " square filled" : " squares filled") + (left ? ", " + left + " still empty." : "."));
    } else if (button.dataset.act === "style-reset-all") {
      change(normalize(Object.assign({}, st, emptyStyles())), "Every square is back to defaults.");
    } else if (button.dataset.act === "style-reset") {
      if (picked === -1) return;
      STYLE_KEYS.forEach(function (key) { st[key][picked] = STYLE[key](); });
      paint();
      save();
      live.textContent = "Square back to defaults.";
    } else if (button.dataset.act === "pick-font") {
      $("font-file").click();
    } else if (button.dataset.act === "drop-font") {
      st.font = null;
      save();
      loadFont();
    } else if (button.dataset.ink !== undefined) {
      if (picked === -1) return;
      st.ink[picked] = st.ink[picked] === button.dataset.ink ? "" : button.dataset.ink;
      paint();
      save();
    } else if (button.dataset.swatch) {
      st.colors[button.dataset.row] = button.dataset.swatch;
      sync();
      save();
    } else if (button.dataset.act === "reset-colors") {
      st.colors = Object.assign({}, COLORS);
      sync();
      save();
    } else if (button.dataset.act === "pick-image") {
      if (picked === -1) say("Click a square first, then Image.");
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
      loadFont();
      save();
      say("Your card is back.");
    } else if (button.dataset.act === "share") {
      shareLink(button);
    } else if (button.dataset.act === "image") {
      saveImage(button);
    }
  });

  var hash = location.hash;
  var linked = /^#b=/.test(hash);
  if (linked) history.replaceState(null, "", location.pathname);

  function openShared(raw) {
    var shared = normalize(raw);
    shared.mode = "play";
    if (pool(st).length && !backup()) {
      try {
        localStorage.setItem(BACKUP, JSON.stringify(st));
      } catch (error) {
        history.replaceState(null, "", location.pathname + hash);
        return "full";
      }
    }
    st = shared;
    build();
    loadFont();
    save();
    return "opened";
  }

  function announce(result) {
    $("mine").hidden = !backup();
    if (result === "opened") {
      say("Opened a shared card." + (backup() ? " Your own card is saved until you pick Keep this one." : ""));
    } else if (result === "full") {
      say("No room to keep your own card, so the shared card was not opened. Remove some images and reload.");
    } else if (result === "broken") {
      say("That link is broken. Ask for a new one.");
    }
  }

  addEventListener("hashchange", function () {
    if (/^#b=/.test(location.hash)) location.reload();
  });

  var pending = 0;
  new ResizeObserver(function () {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () { fit(); });
  }).observe(grid);
  if (document.fonts) document.fonts.ready.then(function () { fit(); });

  buildColors();
  buildInks();
  buildBgs();
  roll(false);
  build();
  loadFont();
  $("mine").hidden = !backup();
  if (linked) {
    decodeHash(hash).then(openShared, function () { return "broken"; }).then(announce);
  } else if (st.mode === "edit") {
    status.textContent = "";
  }
}
