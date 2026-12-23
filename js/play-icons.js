(function () {
  var NS = "http://www.w3.org/2000/svg";
  var ring = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z";
  var star = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z";
  var calendar = "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4";
  var match = "M9 7a5 5 0 1 0 0 10A5 5 0 0 0 9 7zM15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z";
  var grid = "M5 3h5.5v7.5H5zM13.5 3H19v7.5h-5.5zM5 13.5h5.5V21H5zM13.5 13.5H19V21h-5.5z";
  var download = "M12 3.5v10M8 9.5l4 4 4-4M4 13v6.5h16V13";
  var paths = {
    played: ring + "M8 12.3l2.7 2.7L16 9.5",
    playing: "M8 5.5v13l10.5-6.5z",
    backlog: "M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5",
    wishlist: "M6.5 3.5h11v17l-5.5-4-5.5 4z",
    completed: "M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12",
    retired: "M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z",
    shelved: "M9 5.5v13M15 5.5v13",
    abandoned: ring + "M9 9l6 6M15 9l-6 6",
    like: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z",
    star: star,
    "star-half": star + "M12 3.5v13.4",
    "more-like": "M12 3q1 8 9 9q-8 1-9 9q-1-8-9-9q8-1 9-9z",
    "not-interested": "M3 12s3.5-6.5 9-6.5 9 6.5 9 6.5-3.5 6.5-9 6.5S3 12 3 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4 4l16 16",
    "hide-series": ring + "M5.6 5.6l12.8 12.8",
    library: "M3.5 4.5H7v15H3.5zM8.5 4.5H12v15H8.5zM14 19l3.3.8 3.4-14.6-3.3-.8z",
    all: grid,
    suggestions: grid,
    pc: "M3.5 5h17v11h-17zM12 16v3.5M8 19.5h8",
    playstation: "M7 7h10a4 4 0 0 1 4 4l.8 5.5a2.3 2.3 0 0 1-4 1.8L15.5 16h-7l-2.3 2.3a2.3 2.3 0 0 1-4-1.8L3 11a4 4 0 0 1 4-4zM7.5 10v3M6 11.5h3M15.5 10.5h.01M17.5 12.5h.01",
    xbox: "M6.5 6.5c2 0 3 1 5.5 1s3.5-1 5.5-1c2.5 0 3.5 2 4 5.5s.5 6-1.5 6c-1.5 0-2.5-2-4-3.5h-8c-1.5 1.5-2.5 3.5-4 3.5-2 0-2-2.5-1.5-6s1.5-5.5 4-5.5zM8 9.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM16 12.5h.01M17.5 10h.01",
    "switch": "M7.5 5h9v14h-9zM7.5 5H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h1.5M16.5 5H18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-1.5M5.3 9.5h.01M18.7 14.5h.01",
    mobile: "M7.5 3h9A1.5 1.5 0 0 1 18 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3zM11 18h2",
    "online-co-op": "M6.5 11.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM3 21a3.5 3.5 0 0 1 7 0M17.5 11.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM14 21a3.5 3.5 0 0 1 7 0M7.5 6a6.5 6.5 0 0 1 9 0M9.8 8.7a3.2 3.2 0 0 1 4.4 0M12 11.3h.01",
    "local-co-op": "M9 4.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM15 4.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM5 15v-2.5A1.5 1.5 0 0 1 6.5 11h11a1.5 1.5 0 0 1 1.5 1.5V15M3 15.5a1.5 1.5 0 0 1 3 0V17h12v-1.5a1.5 1.5 0 0 1 3 0V19H3zM5 19v1.5M19 19v1.5",
    multiplayer: "M12 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6.5 20a5.5 5.5 0 0 1 11 0M5 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2.5 18a3.5 3.5 0 0 1 3.5-3.5M19 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM21.5 18a3.5 3.5 0 0 0-3.5-3.5",
    sort: "M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5",
    "sort-rating": star,
    "sort-new": calendar,
    "sort-match": match,
    "sort-hours": ring + "M12 7.5V12l3 2",
    "sort-name": "M3 20L7 6l4 14M4.5 15h5M14 6h6.5L14 20h6.5",
    "import-steam": download,
    "import-backloggd": "M5.5 4.5A1.5 1.5 0 0 1 7 3h11.5v15H7a1.5 1.5 0 0 0-1.5 1.5zM5.5 19.5A1.5 1.5 0 0 0 7 21h11.5v-3M12 6.5v7M9.5 11l2.5 2.5 2.5-2.5",
    "link-out": "M13.5 4.5h6v6M19.5 4.5L11 13M17 14v5.5H4.5V7H10",
    igdb: "M12 3c4.1 0 7.5 1.3 7.5 3S16.1 9 12 9 4.5 7.7 4.5 6 7.9 3 12 3zM4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3",
    settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1",
    add: "M12 5v14M5 12h14",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20",
    close: "M6 6l12 12M18 6L6 18",
    prev: "M15 5l-7 7 7 7",
    next: "M9 5l7 7-7 7",
    video: "M3.5 5.5h17v13h-17zM10 9v6l5-3z",
    image: "M3.5 5h17v14h-17zM3.5 16l5-5 4 4 2.5-2.5 5.5 5.5M16 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
    "zoom-out": "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20M7.5 10.5h6",
    gamepad: "M7 7h10a4 4 0 0 1 4 4l.8 5.5a2.3 2.3 0 0 1-4 1.8L15.5 16h-7l-2.3 2.3a2.3 2.3 0 0 1-4-1.8L3 11a4 4 0 0 1 4-4zM7.5 10v3M6 11.5h3M15.5 10.5h.01M17.5 12.5h.01",
    price: "M12 3.5v17M16 7h-5.5a2.5 2.5 0 0 0 0 5h3a2.5 2.5 0 0 1 0 5H8",
    tag: "M4 4h7l9 9-7 7-9-9zM8 8h.01",
    zoom: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20M10.5 7.5v6M7.5 10.5h6",
    wheel: "M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 6v15M5.5 9.75l13 7.5M5.5 17.25l13-7.5M10 2h4l-2 2.5z"
  };
  function el(name, size) {
    if (!paths.hasOwnProperty(name)) return null;
    var px = String(size || 22);
    var svg = document.createElementNS(NS, "svg");
    var attrs = { viewBox: "0 0 24 24", width: px, height: px, "aria-hidden": "true", focusable: "false", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" };
    Object.keys(attrs).forEach(function (k) { svg.setAttribute(k, attrs[k]); });
    var path = document.createElementNS(NS, "path");
    path.setAttribute("d", paths[name]);
    svg.appendChild(path);
    return svg;
  }
  window.PlayIcons = { paths: paths, el: el };
})();
