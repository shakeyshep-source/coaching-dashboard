/* Severn AC — interactions: loader, nav, cursor, reveals, counters, tilt, magnetic buttons,
   pinned gallery, countdown, record wall, animated kit stripes, contact form. No dependencies. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(pointer: fine)").matches;
  var body = document.body;

  /* ---------- small facts ---------- */
  $$("[data-year]").forEach(function (e) { e.textContent = new Date().getFullYear(); });
  $$("[data-years]").forEach(function (e) { e.textContent = new Date().getFullYear() - 1994; });

  var concept = $(".concept");
  if (concept) $("button", concept).addEventListener("click", function () { concept.classList.add("is-hidden"); });

  /* ---------- split text ---------- */
  $$("[data-split]").forEach(function (el) {
    var text = el.textContent, i = 0;
    el.textContent = "";
    text.split(" ").forEach(function (word, wi, arr) {
      var w = document.createElement("span"); w.className = "split-wrap";
      word.split("").forEach(function (c) {
        var s = document.createElement("span"); s.className = "ch"; s.textContent = c; s.style.setProperty("--i", i++); w.appendChild(s);
      });
      el.appendChild(w);
      if (wi < arr.length - 1) el.appendChild(document.createTextNode(" "));
    });
    el.setAttribute("aria-label", text);
  });

  /* ---------- loader ---------- */
  var countEl = $(".loader__count"), barEl = $(".loader__bar span");
  var start = performance.now(), dur = reduce ? 0 : 1100, loaded = false;
  window.addEventListener("load", function () { loaded = true; });
  setTimeout(function () { loaded = true; }, 3500);
  (function tick(now) {
    var p = dur ? Math.min(1, (now - start) / dur) : 1;
    if (!loaded) p = Math.min(p, 0.9);
    var eased = 1 - Math.pow(1 - p, 3);
    if (countEl) countEl.textContent = Math.round(eased * 100);
    if (barEl) barEl.style.width = eased * 100 + "%";
    if (p < 1) return requestAnimationFrame(tick);
    setTimeout(function () {
      body.classList.remove("is-loading");
      setTimeout(function () { body.classList.add("is-ready"); }, reduce ? 0 : 250);
    }, reduce ? 0 : 150);
  })(start);

  /* ---------- nav ---------- */
  var nav = $(".nav"), lastY = 0, progress = $(".progress");
  function onScroll() {
    var y = window.scrollY;
    nav.classList.toggle("is-scrolled", y > 40);
    nav.classList.toggle("is-hidden", y > lastY && y > 400 && !body.classList.contains("menu-open"));
    lastY = y;
    var max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var burger = $(".nav__burger");
  function setMenu(open) {
    body.classList.toggle("menu-open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  burger.addEventListener("click", function () { setMenu(!body.classList.contains("menu-open")); });
  $$(".menu a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  /* ---------- cursor ---------- */
  if (fine && !reduce) {
    body.classList.add("has-cursor");
    var cur = $(".cursor"), cx = innerWidth / 2, cy = innerHeight / 2, x = cx, y = cy;
    window.addEventListener("pointermove", function (e) { cx = e.clientX; cy = e.clientY; }, { passive: true });
    (function loop() {
      x += (cx - x) * 0.2; y += (cy - y) * 0.2;
      cur.style.transform = "translate(" + x + "px," + y + "px)";
      requestAnimationFrame(loop);
    })();
    document.addEventListener("pointerover", function (e) {
      cur.classList.toggle("is-hover", !!e.target.closest("a, button, [data-tilt], input, textarea"));
    });
  }

  /* ---------- reveal on scroll ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  $$("[data-reveal]").forEach(function (el) { io.observe(el); });

  /* ---------- counters ---------- */
  var co = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      co.unobserve(e.target);
      var el = e.target, to = +el.dataset.count, from = +(el.dataset.from || 0), t0 = performance.now(), d = reduce ? 0 : 1800;
      (function step(now) {
        var p = d ? Math.min(1, (now - t0) / d) : 1, v = from + (to - from) * (1 - Math.pow(1 - p, 4));
        el.textContent = Math.round(v);
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach(function (el) { el.textContent = el.dataset.from || 0; co.observe(el); });

  /* ---------- tilt cards + spotlight ---------- */
  if (fine && !reduce) {
    $$("[data-tilt]").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--mx", px * 100 + "%");
        card.style.setProperty("--my", py * 100 + "%");
        card.style.transform = "perspective(900px) rotateX(" + (0.5 - py) * 7 + "deg) rotateY(" + (px - 0.5) * 9 + "deg) translateZ(0)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });

    /* magnetic buttons */
    $$(".magnetic").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + (e.clientX - r.left - r.width / 2) * 0.25 + "px," + (e.clientY - r.top - r.height / 2) * 0.35 + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- parallax images + floating kit ---------- */
  var par = $$("[data-parallax]"), floats = $$("[data-float]");
  function parallax() {
    var vh = innerHeight;
    par.forEach(function (img) {
      var r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.transform = "translateY(" + (-8 + p * 100 * +img.dataset.parallax) + "%)";
    });
    floats.forEach(function (img) {
      var r = img.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = (r.top - vh / 2) / vh, dir = +img.dataset.float;
      var baseRot = img.classList.contains("tee") ? 5 : -7;
      img.style.transform = "translateY(" + p * -60 * dir + "px) rotate(" + (baseRot + p * 6 * dir) + "deg)";
    });
  }
  if (!reduce) { window.addEventListener("scroll", parallax, { passive: true }); parallax(); }

  /* ---------- pinned horizontal gallery ---------- */
  var gal = $(".gallery"), track = $(".gallery__track");
  function setupGallery() {
    var native = reduce || innerWidth < 900;
    gal.classList.toggle("is-native", native);
    if (native) { gal.style.height = ""; track.style.transform = ""; return; }
    var dist = track.scrollWidth - innerWidth;
    gal.style.height = innerHeight + Math.max(0, dist) + "px";
  }
  function moveGallery() {
    if (gal.classList.contains("is-native")) return;
    var r = gal.getBoundingClientRect(), dist = track.scrollWidth - innerWidth;
    var p = Math.min(1, Math.max(0, -r.top / (gal.offsetHeight - innerHeight || 1)));
    track.style.transform = "translate3d(" + -p * dist + "px,0,0)";
  }
  window.addEventListener("resize", function () { setupGallery(); moveGallery(); });
  window.addEventListener("scroll", moveGallery, { passive: true });
  $$("img", track).forEach(function (img) { img.addEventListener("load", function () { setupGallery(); moveGallery(); }); });
  setupGallery(); moveGallery();

  /* ---------- countdown ---------- */
  var cd = $("[data-countdown]");
  if (cd) {
    var target = new Date(cd.dataset.countdown).getTime();
    var parts = { d: $("[data-cd=d]", cd), h: $("[data-cd=h]", cd), m: $("[data-cd=m]", cd), s: $("[data-cd=s]", cd) };
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    (function tickCd() {
      var ms = Math.max(0, target - Date.now());
      parts.d.textContent = Math.floor(ms / 864e5);
      parts.h.textContent = pad(Math.floor(ms / 36e5) % 24);
      parts.m.textContent = pad(Math.floor(ms / 6e4) % 60);
      parts.s.textContent = pad(Math.floor(ms / 1e3) % 60);
      setTimeout(tickCd, 1000);
    })();
  }

  /* ---------- record wall ---------- */
  var R = window.SEVERN_RECORDS || { men: [], ladies: [], track: [] };
  var grid = $(".rec-grid"), chips = $(".chips"), search = $(".search input"), ink = $(".tabs__ink");
  var state = { tab: "men", cat: "Senior", q: "" };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function hl(s, q) {
    s = esc(s); if (!q) return s;
    var i = s.toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? s : s.slice(0, i) + "<mark>" + s.slice(i, i + q.length) + "</mark>" + s.slice(i + q.length);
  }
  function cats(tab) {
    var seen = [];
    R[tab].forEach(function (r) { if (seen.indexOf(r.cat) < 0) seen.push(r.cat); });
    return seen;
  }
  function moveInk() {
    var b = $(".tabs [aria-selected=true]");
    ink.style.left = b.offsetLeft + "px"; ink.style.width = b.offsetWidth + "px";
  }
  function renderChips() {
    var list = cats(state.tab);
    chips.style.display = state.tab === "track" || state.q ? "none" : "";
    if (list.indexOf(state.cat) < 0) state.cat = list[0];
    chips.innerHTML = list.map(function (c) {
      return '<button type="button" aria-pressed="' + (c === state.cat) + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
    }).join("");
  }
  function render() {
    var q = state.q.trim(), rows;
    if (q) {
      rows = [];
      ["men", "ladies", "track"].forEach(function (t) {
        R[t].forEach(function (r) {
          if ((r.name + " " + r.place + " " + r.dist).toLowerCase().indexOf(q.toLowerCase()) >= 0) rows.push(r);
        });
      });
    } else {
      rows = R[state.tab].filter(function (r) { return state.tab === "track" || r.cat === state.cat; });
    }
    if (!rows.length) { grid.innerHTML = '<p class="rec-empty">No records match “' + esc(q) + '”.</p>'; return; }
    grid.innerHTML = rows.map(function (r, i) {
      var meta = [r.place, r.date].filter(Boolean).join(" · ");
      return '<article class="rec" style="--i:' + Math.min(i, 20) + '">' +
        (q || state.tab === "track" ? "" : "") +
        (q ? '<span class="rec__cat">' + esc(r.cat === "Track & Field" ? "T&F" : r.cat) + "</span>" : "") +
        '<div class="rec__dist">' + hl(r.dist, q) + "</div>" +
        '<div class="rec__time">' + esc(r.time) + "</div>" +
        '<div class="rec__name">' + hl(r.name, q) + "</div>" +
        '<div class="rec__meta">' + hl(meta, q) + "</div></article>";
    }).join("");
  }
  $$(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".tabs button").forEach(function (x) { x.setAttribute("aria-selected", x === b); });
      state.tab = b.dataset.tab; state.cat = "Senior";
      if (state.q) { state.q = ""; search.value = ""; }
      moveInk(); renderChips(); render();
    });
  });
  chips.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    state.cat = b.dataset.cat; renderChips(); render();
  });
  search.addEventListener("input", function () { state.q = search.value; renderChips(); render(); });
  window.addEventListener("resize", moveInk);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveInk);
  moveInk(); renderChips(); render();

  /* ---------- kit stripes: the crest's wavy S, animated ---------- */
  var sc = $("#stripes");
  if (sc) {
    var ctx = sc.getContext("2d"), sw = 0, sh = 0, dpr = Math.min(2, devicePixelRatio || 1), kitVisible = false, st = 0;
    function sizeStripes() {
      var r = sc.getBoundingClientRect(); sw = r.width; sh = r.height;
      sc.width = sw * dpr; sc.height = sh * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawStripes();
    }
    function drawStripes() {
      ctx.fillStyle = "#ffe100"; ctx.fillRect(0, 0, sw, sh);
      ctx.fillStyle = "#1f4fc4";
      var band = Math.max(46, sw / 16), steps = 40;
      for (var x0 = -band * 2; x0 < sw + band * 2; x0 += band * 2) {
        ctx.beginPath();
        for (var i = 0; i <= steps; i++) {
          var yy = (i / steps) * sh, off = Math.sin(yy / sh * Math.PI * 1.6 + st + x0 * 0.004) * band * 0.9;
          i ? ctx.lineTo(x0 + off, yy) : ctx.moveTo(x0 + off, yy);
        }
        for (var j = steps; j >= 0; j--) {
          var y2 = (j / steps) * sh, off2 = Math.sin(y2 / sh * Math.PI * 1.6 + st + (x0 + band) * 0.004) * band * 0.9;
          ctx.lineTo(x0 + band + off2, y2);
        }
        ctx.closePath(); ctx.fill();
      }
    }
    new IntersectionObserver(function (es) { kitVisible = es[0].isIntersecting; }).observe(sc);
    (function anim() {
      if (kitVisible && !reduce) { st += 0.012; drawStripes(); }
      requestAnimationFrame(anim);
    })();
    window.addEventListener("resize", sizeStripes);
    sizeStripes();
  }

  /* ---------- contact form → email app ---------- */
  var form = $("#contact-form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = new FormData(form);
    var subject = "Website enquiry from " + (f.get("name") || "");
    var bodyText = (f.get("message") || "") + "\n\n— " + (f.get("name") || "") + " (" + (f.get("email") || "") + ")";
    location.href = "mailto:severnathleticclub@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(bodyText);
  });
})();
