(function () {
  "use strict";

  var TYPES = {};
  var site = { title: "", lede: "", summaryHeadings: [], footer: "" };

  var main = document.getElementById("main");
  var nav = document.getElementById("nav");
  var entries = [];
  var regions = [];
  var byId = {};
  var glossary = [];
  var gById = {};
  var termRe = null;
  var termMap = {};
  var state = { region: "all", types: { u: true, m: true, e: true }, showAll: false, debatedOnly: false, quotedOnly: false, q: "" };

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k === "style") n.setAttribute("style", attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }

  function yearLabel(y) { return y < 0 ? Math.abs(y) + " BCE" : y + " CE"; }

  function esc(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function buildTerms() {
    var pats = [];
    glossary.forEach(function (g) {
      if (g.autolink === false) return;
      [g.term].concat(g.aliases || []).forEach(function (p) { termMap[p.toLowerCase()] = g.id; pats.push(p); });
    });
    pats.sort(function (a, b) { return b.length - a.length; });
    if (pats.length) termRe = new RegExp("(^|[^\\p{L}\\p{N}-])(" + pats.map(esc).join("|") + ")(?![\\p{L}\\p{N}-])", "giu");
  }

  function short(t) { return t.length > 170 ? t.slice(0, 167).replace(/\s+\S*$/, "") + "…" : t; }

  function linkify(text, excludeId) {
    var frag = document.createDocumentFragment();
    if (!termRe) { frag.appendChild(document.createTextNode(text)); return frag; }
    var used = {}, last = 0, m;
    termRe.lastIndex = 0;
    while ((m = termRe.exec(text)) !== null) {
      var id = termMap[m[2].toLowerCase()];
      if (!id || id === excludeId || used[id]) continue;
      used[id] = true;
      var start = m.index + m[1].length;
      if (start > last) frag.appendChild(document.createTextNode(text.slice(last, start)));
      frag.appendChild(el("a", { class: "term", href: "#/glossary/" + id, title: gById[id].term + ": " + short(gById[id].definition), text: m[2] }));
      last = start + m[2].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function rich(tag, attrs, text, excludeId) {
    var n = el(tag, attrs);
    n.appendChild(linkify(text, excludeId));
    return n;
  }

  function swatch(color) { return el("span", { class: "sw", style: "background:" + color, "aria-hidden": "true" }); }

  function quoteBlock(q) {
    var bq = el("blockquote", { class: "quote" });
    if (q.context) bq.appendChild(el("div", { class: "qctx", text: q.context }));
    bq.appendChild(el("p", { text: "\u201c" + q.text + "\u201d" }));
    bq.appendChild(el("footer", null, ["\u2014 " + q.attribution + " ", el("a", { href: q.url, rel: "noopener noreferrer", target: "_blank", text: "Read the text" })]));
    return bq;
  }

  function entryRow(e, showRegion) {
    var r = byId[e.region];
    var titleKids = [e.topic, el("span", { class: "tag " + e.type, text: TYPES[e.type].label })];
    if (e.debated) titleKids.push(el("span", { class: "badge", title: "Scholars disagree about this date or interpretation", text: "Debated" }));
    var kids = [el("div", { class: "title" }, titleKids), rich("p", { class: "desc" }, e.description)];
    (e.quotes || []).forEach(function (q) { kids.push(quoteBlock(q)); });
    if (e.note) {
      var d = el("details", { class: "note" }, [el("summary", { text: "Note and sources" })]);
      d.appendChild(rich("p", null, e.note));
      if (e.sources && e.sources.length) d.appendChild(sourceLinks(e.sources));
      kids.push(d);
    } else if (e.sources && e.sources.length) {
      kids.push(sourceLinks(e.sources));
    }
    if (showRegion) kids.push(el("div", { class: "meta", text: r.short }));
    return el("div", { class: "row", style: "--c:" + r.color }, [
      el("div", { class: "date", text: yearLabel(e.year) }),
      el("div", { class: "rail" }, [el("span", { class: "dot " + e.type })]),
      el("div", { class: "body" }, kids)
    ]);
  }

  function timeline(list, showRegion) {
    var wrap = el("div", { class: "timeline" });
    if (!list.length) wrap.appendChild(el("p", { class: "empty", text: "No entries match these filters." }));
    list.forEach(function (e) { wrap.appendChild(entryRow(e, showRegion)); });
    return wrap;
  }

  function legend() {
    var items = Object.keys(TYPES).map(function (k) { return el("span", { text: TYPES[k].label + " (" + TYPES[k].blurb.split(":")[0] + ")" }); });
    return el("p", { class: "legend" }, items);
  }

  function buildNav(activeId) {
    nav.textContent = "";
    regions.forEach(function (r) {
      var a = el("a", { href: "#/region/" + r.id }, [swatch(r.color), r.short]);
      if (r.id === activeId) a.setAttribute("aria-current", "page");
      nav.appendChild(a);
    });
    var g = el("a", { href: "#/glossary", text: "Glossary" });
    if (activeId === "glossary") g.setAttribute("aria-current", "page");
    nav.appendChild(g);
    if (!window.__EMBEDDED_DATA__ && site.standaloneFile) {
      nav.appendChild(el("a", { class: "dl", href: "downloads/" + site.standaloneFile, download: site.standaloneFile, title: "Download this site as a single HTML file that works offline", text: "Download HTML" }));
    }
  }

  function applySite() {
    document.querySelector(".brand").textContent = site.title;
    var f = document.querySelector(".site-footer p");
    if (f) f.textContent = site.footer;
  }

  function sourceLinks(list) {
    var box = el("div", { class: "sources" }, [el("span", { text: "Sources: " })]);
    list.forEach(function (x, i) {
      if (i) box.appendChild(document.createTextNode(" · "));
      box.appendChild(el("a", { href: x.url, rel: "noopener noreferrer", target: "_blank", text: x.title }));
    });
    return box;
  }

  function homeView() {
    document.title = site.title;
    buildNav(null);
    var list = el("div", { id: "list" });

    function refresh() {
      var q = state.q.trim().toLowerCase();
      var out = entries.filter(function (e) {
        if (!state.showAll && !state.debatedOnly && !state.quotedOnly && !e.featured) return false;
        if (state.region !== "all" && e.region !== state.region) return false;
        if (!state.types[e.type]) return false;
        if (state.debatedOnly && !e.debated) return false;
        if (state.quotedOnly && !(e.quotes && e.quotes.length)) return false;
        if (q && (e.topic + " " + e.description + " " + (e.note || "") + " " + (e.quotes || []).map(function (q) { return q.text + " " + q.attribution; }).join(" ") + " " + byId[e.region].short).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      list.textContent = "";
      list.appendChild(timeline(out, true));
      chipBox.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === state.region)); });
    }

    var chipBox = el("div", { class: "chips", role: "group", "aria-label": "Filter by region" });
    [{ id: "all", short: "All regions", color: null }].concat(regions).forEach(function (r) {
      var b = el("button", { class: "chip", type: "button", "data-id": r.id }, [r.color ? swatch(r.color) : null, r.short]);
      b.addEventListener("click", function () { state.region = r.id; refresh(); });
      chipBox.appendChild(b);
    });

    var rowCtl = el("div", { class: "row-controls" });
    Object.keys(TYPES).forEach(function (k) {
      var cb = el("input", { type: "checkbox", id: "t-" + k });
      cb.checked = state.types[k];
      cb.addEventListener("change", function () { state.types[k] = cb.checked; refresh(); });
      rowCtl.appendChild(el("label", { for: "t-" + k }, [cb, TYPES[k].label]));
    });
    var all = el("input", { type: "checkbox", id: "showall" });
    all.checked = state.showAll;
    all.addEventListener("change", function () { state.showAll = all.checked; refresh(); });
    rowCtl.appendChild(el("label", { for: "showall" }, [all, "Include regional detail entries"]));
    var deb = el("input", { type: "checkbox", id: "debated" });
    deb.checked = state.debatedOnly;
    deb.addEventListener("change", function () { state.debatedOnly = deb.checked; refresh(); });
    rowCtl.appendChild(el("label", { for: "debated" }, [deb, "Debated dates only"]));
    var qo = el("input", { type: "checkbox", id: "quoted" });
    qo.checked = state.quotedOnly;
    qo.addEventListener("change", function () { state.quotedOnly = qo.checked; refresh(); });
    rowCtl.appendChild(el("label", { for: "quoted" }, [qo, "Quotations only"]));
    var search = el("input", { type: "search", id: "q", placeholder: "Search topics, places, objects", "aria-label": "Search entries" });
    search.value = state.q;
    search.addEventListener("input", function () { state.q = search.value; refresh(); });

    var controls = el("div", { class: "controls" }, [chipBox, rowCtl, search]);

    var tbody = el("tbody");
    regions.forEach(function (r) {
      tbody.appendChild(el("tr", null, [
        el("td", null, [swatch(r.color), " ", el("a", { href: "#/region/" + r.id, text: r.short })]),
        rich("td", null, r.summary.firstUse),
        rich("td", null, r.summary.firstManufacture),
        rich("td", null, r.summary.notable)
      ]));
    });
    var table = el("table", null, [
      el("thead", null, [el("tr", null, site.summaryHeadings.map(function (t) { return el("th", { scope: "col", text: t }); }))]),
      tbody
    ]);

    main.textContent = "";
    main.appendChild(el("h1", { text: site.title }));
    main.appendChild(rich("p", { class: "lede" }, site.lede));
    main.appendChild(controls);
    main.appendChild(legend());
    main.appendChild(list);
    main.appendChild(el("h2", { text: "Regional summary" }));
    main.appendChild(el("div", { class: "table-wrap" }, [table]));
    refresh();
  }

  function regionView(id) {
    var r = byId[id];
    if (!r) return notFound();
    document.title = r.name + " · " + site.title;
    buildNav(id);
    var idx = regions.indexOf(r);
    var prev = regions[(idx + regions.length - 1) % regions.length];
    var next = regions[(idx + 1) % regions.length];
    var list = entries.filter(function (e) { return e.region === id; });

    var tech = el("ul", { class: "tech" });
    r.techniques.forEach(function (t) { var li = el("li", null, [el("strong", { text: t.title + " " })]);
      li.appendChild(linkify(t.text));
      tech.appendChild(li); });

    main.textContent = "";
    main.appendChild(el("div", { class: "band", style: "--c:" + r.color }, [
      el("a", { href: "#/", text: "← All regions" }),
      el("h1", { text: r.name })
    ]));
    main.appendChild(rich("p", null, r.intro));
    main.appendChild(el("h2", { text: "Timeline" }));
    main.appendChild(legend());
    main.appendChild(timeline(list, false));
    main.appendChild(el("h2", { text: "Techniques and objects" }));
    main.appendChild(tech);
    main.appendChild(el("h2", { text: "Why it mattered" }));
    main.appendChild(rich("p", null, r.whyItMattered));
    main.appendChild(el("div", { class: "pager" }, [
      el("a", { href: "#/region/" + prev.id, text: "← " + prev.short }),
      el("a", { href: "#/region/" + next.id, text: next.short + " →" })
    ]));
  }

  function glossaryView(focusId) {
    document.title = "Glossary · " + site.title;
    buildNav("glossary");
    var sorted = glossary.slice().sort(function (a, b) { return a.term.localeCompare(b.term, "en", { sensitivity: "base" }); });
    var list = el("dl", { class: "glossary" });
    var search = el("input", { type: "search", id: "gq", placeholder: "Search terms", "aria-label": "Search glossary" });
    var items = [];
    sorted.forEach(function (g) {
      var dt = el("dt", { id: "term-" + g.id, text: g.term });
      var dd = el("dd");
      dd.appendChild(linkify(g.definition, g.id));
      if (g.sources && g.sources.length) dd.appendChild(sourceLinks(g.sources));
      if (g.aliases && g.aliases.length) dd.appendChild(el("div", { class: "meta", text: "Also: " + g.aliases.join(", ") }));
      if (g.see && g.see.length) {
        var see = el("div", { class: "meta" }, ["See also: "]);
        g.see.forEach(function (id, i) {
          if (i) see.appendChild(document.createTextNode(", "));
          see.appendChild(el("a", { href: "#/glossary/" + id, text: gById[id].term }));
        });
        dd.appendChild(see);
      }
      list.appendChild(dt); list.appendChild(dd);
      items.push({ g: g, dt: dt, dd: dd });
    });
    search.addEventListener("input", function () {
      var q = search.value.trim().toLowerCase();
      items.forEach(function (it) {
        var hit = !q || (it.g.term + " " + it.g.definition + " " + (it.g.aliases || []).join(" ")).toLowerCase().indexOf(q) !== -1;
        it.dt.hidden = !hit; it.dd.hidden = !hit;
      });
    });
    main.textContent = "";
    main.appendChild(el("h1", { text: "Glossary" }));
    main.appendChild(el("p", { class: "lede", text: "Technical terms used on this site. Dotted underlines in the text link here." }));
    main.appendChild(el("div", { class: "controls" }, [search]));
    main.appendChild(list);
    if (focusId && gById[focusId]) {
      var t = document.getElementById("term-" + focusId);
      t.classList.add("focus");
      t.scrollIntoView({ block: "center" });
      return true;
    }
    return false;
  }

  function notFound() {
    buildNav(null);
    main.textContent = "";
    main.appendChild(el("h1", { text: "Page not found" }));
    main.appendChild(el("p", null, [el("a", { href: "#/", text: "Back to the timeline" })]));
  }

  function route() {
    var h = location.hash.replace(/^#\/?/, "");
    var m = h.match(/^region\/([a-z0-9-]+)$/);
    var g = h.match(/^glossary(?:\/([a-z0-9-]+))?$/);
    var focused = false;
    if (m) regionView(m[1]);
    else if (g) focused = glossaryView(g[1]);
    else homeView();
    if (!focused) window.scrollTo(0, 0);
  }

  function fail(err) {
    main.textContent = "";
    main.appendChild(el("p", { class: "error", role: "alert", text: "Could not load data: " + err.message + ". If you opened index.html directly from disk, serve the folder instead (see README)." }));
  }

  var loader = window.__EMBEDDED_DATA__
    ? Promise.resolve([window.__EMBEDDED_DATA__.entries, window.__EMBEDDED_DATA__.regions, window.__EMBEDDED_DATA__.glossary, window.__EMBEDDED_DATA__.site])
    : Promise.all([fetch("data/entries.json"), fetch("data/regions.json"), fetch("data/glossary.json"), fetch("data/site.json")])
      .then(function (rs) {
        rs.forEach(function (r) { if (!r.ok) throw new Error(r.url + " returned " + r.status); });
        return Promise.all(rs.map(function (r) { return r.json(); }));
      });

  loader
    .then(function (d) {
      entries = d[0].map(function (e, i) { e._i = i; return e; })
        .sort(function (a, b) { return a.year - b.year || a._i - b._i; });
      regions = d[1];
      regions.forEach(function (r) { byId[r.id] = r; });
      site = d[3];
      TYPES = site.types;
      applySite();
      glossary = d[2];
      glossary.forEach(function (g) { gById[g.id] = g; });
      buildTerms();
      window.addEventListener("hashchange", route);
      route();
    })
    .catch(fail);
})();
