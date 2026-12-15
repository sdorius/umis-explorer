/* Shared data loading, drawing and page behavior for the Uganda Malaria Explorer.
   Pages read only the aggregate JSON in assets/data, written by R/05_export.R.
   Accessibility, wayfinding and figure downloads follow the ATUS Explorer (2026-12-04). */
window.UME = (() => {
  "use strict";
  const CIVIDIS = ["#00224e", "#35456c", "#666970", "#948e77", "#c8b866"];
  const SOURCE = "UMIS 2024.";
  const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? "n/a" : Number(v).toFixed(d));
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const $ = (id) => document.getElementById(id);

  async function load(withGeo) {
    const get = (f) => fetch(`assets/data/${f}`).then((r) => {
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r.json();
    });
    const [ind, est, reg, meta, geo, lake] = await Promise.all([get("indicators.json"), get("estimates.json"),
      get("regions.json"), get("meta.json"), withGeo ? get("subregions.geojson") : null,
      withGeo ? get("lake.geojson") : null]);
    if (geo) geo.lake = lake;
    const E = {};
    est.forEach((r) => { (E[r.key] = E[r.key] || {})[r.reg] = r; });
    const names = {};
    reg.forEach((r) => { names[r.reg] = r.name; });
    return { ind, E, names, meta, geo };
  }

  const json = (name) => fetch(`assets/data/${name}.json`).then((r) => {
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r.json();
  });

  function fail(err) {
    const box = document.querySelector(".ume");
    box.innerHTML = `<div class="ume-err" role="alert"><b>The data could not be loaded.</b> Open this site through a web server, such as quarto preview, not from a file. (${esc(err.message)})</div>`;
  }

  /* Display value: DHS rule, with parentheses for 25-49 cases */
  const show = (e) => {
    if (!e || e.n === 0) return "not available";
    if (e.b == null) return "suppressed";
    return e.flag === "caution" ? `(${fmt(e.b)})` : fmt(e.b);
  };
  const interval = (e) => (e && e.lb != null ? `${fmt(e.lb)}-${fmt(e.ub)}` : "none");
  const cases = (n) => (n == null ? "hidden" : Number(n).toLocaleString("en-US"));
  const regColor = (r) => (r === 4 ? "var(--ume-busoga)" : r === 12 ? "var(--ume-bunyoro)" : "var(--ume-dot)");
  const caption = (notes, source = SOURCE) => `<b>NOTES:</b> ${notes} <b>SOURCE:</b> ${source}`;

  /* WCAG contrast: white or dark ink on a fill */
  const lum = (hex) => {
    const c = hex.replace("#", "").match(/../g).map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const dark = (hex) => (1.05 / (lum(hex) + 0.05) >= (lum(hex) + 0.05) / (lum("#24313b") + 0.05));

  /* Long labels are shortened to fit; the full label stays in the tooltip and the table */
  const fitLab = (t, px) => { t = String(t == null ? "" : t); const n = Math.max(6, Math.floor((px - 10) / 6.4)); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

  /* ---------- the numbers behind a chart ---------- */
  /* A collapsible table under a chart, for screen readers and for anyone who wants exact values.
     head: column names; rows: arrays of cell text. Stays open across redraws. */
  function dtable(el, head, rows, label) {
    if (!rows || !rows.length) return "";
    const prev = el.querySelector("details.ume-dtable");
    const open = prev && prev.open ? " open" : "";
    return `<details class="ume-dtable"${open}><summary>Show the numbers<span class="sr-only">: ${esc(label || "chart")}</span></summary><div class="ume-scroll"><table class="ume-t"><caption class="sr-only">${esc(label || "Values shown in the chart")}</caption><thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ""} scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="n">${esc(c == null || c === "" ? "–" : c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }

  /* Same marker coding as the figures: Busoga circle, Bunyoro diamond */
  function marker(x, y, r, color, reg) {
    if (reg === 12) {
      const s = r + 1;
      return `<path d="M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z" fill="${color}" stroke="#fff" stroke-width=".6"/>`;
    }
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#fff" stroke-width=".6"/>`;
  }

  function niceMax(rows) {
    const hi = rows.reduce((m, r) => Math.max(m, r.ub == null ? (r.b || 0) : r.ub), 0);
    return Math.min(100, Math.max(10, Math.ceil(hi / 10) * 10));
  }

  /* Ranked dots with intervals. opts.table === false leaves out the "Show the numbers" table. */
  function dots(el, rows, opts) {
    const W = Math.max(el.clientWidth || 320, 220), right = 46, rh = opts.rh || 24, top = 6;
    const lab = W < 600 ? Math.min(opts.lab || 108, Math.round(W * 0.42)) : opts.lab || 108;
    const H = top + rows.length * rh + 22, mx = opts.max || niceMax(rows), u = opts.unit == null ? "%" : opts.unit;
    const x = (v) => lab + (W - lab - right) * Math.min(v, mx) / mx;
    const pickable = rows.some((r) => r.reg > 0);
    let s = `<svg width="${W}" height="${H}" role="${pickable ? "group" : "img"}" aria-label="${esc(opts.title)}, ranked">`;
    const step = mx <= 10 ? 1 : mx <= 50 ? 10 : 20;
    for (let v = 0; v <= mx; v += step) {
      const X = x(v);
      s += `<line class="ax" x1="${X}" x2="${X}" y1="${top}" y2="${H - 18}"/><text class="m" x="${X}" y="${H - 5}" font-size="10.5" text-anchor="middle">${Math.round(v)}</text>`;
    }
    if (opts.ref != null) s += `<line class="ref" x1="${x(opts.ref)}" x2="${x(opts.ref)}" y1="${top}" y2="${H - 18}"/>`;
    rows.forEach((r, i) => {
      const y = top + rh * i + rh / 2, sel = opts.sel != null && opts.sel === r.reg, strong = sel || r.reg === 4 || r.reg === 12;
      const n = r.n == null ? "hidden to protect small groups" : `n = ${cases(r.n)}`;
      const tip = r.b == null ? `${r.name}: ${show(r)}, ${n}` : `${r.name}: ${show(r)}${u} (95% CI ${interval(r)}), ${n}`;
      const pick = r.reg > 0 ? `data-reg="${r.reg}" tabindex="0" role="button" aria-pressed="${sel}" aria-label="${esc(tip)}"` : "";
      s += `<g ${pick} data-tip="${esc(tip)}">`;
      s += `<rect x="0" y="${y - rh / 2}" width="${W}" height="${rh}" fill="${sel ? "var(--ume-tip)" : "transparent"}"/>`;
      s += `<text x="${lab - 8}" y="${y + 4}" font-size="12.5" text-anchor="end"${strong ? ' font-weight="700"' : ""}>${esc(fitLab(r.name, lab))}</text>`;
      if (r.b == null) {
        s += `<text class="m" x="${lab}" y="${y + 4}" font-size="11">suppressed</text></g>`;
        return;
      }
      if (r.lb != null) s += `<line class="ci" x1="${x(r.lb)}" x2="${x(r.ub)}" y1="${y}" y2="${y}"/>`;
      s += marker(x(r.b), y, strong ? 5 : 4, r.reg == null ? "var(--ume-busoga)" : regColor(r.reg), r.reg);
      s += `<text class="m" x="${x(r.ub == null ? r.b : r.ub) + 6}" y="${y + 4}" font-size="11" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${show(r)}</text></g>`;
    });
    const table = opts.table === false ? "" : dtable(el, ["", u === "%" ? "Percent" : "Estimate", "95% CI", "Cases"],
      rows.map((r) => [r.name, show(r), interval(r), r.n == null ? "hidden" : cases(r.n)]), opts.title);
    el.innerHTML = `${s}</svg>${table}`;
  }

  /* Equirectangular projection is adequate at Uganda's latitude */
  const SCALE = 100, X0 = 29.4, Y0 = 4.4;
  const px = (c) => `${((c[0] - X0) * SCALE).toFixed(1)},${((Y0 - c[1]) * SCALE).toFixed(1)}`;
  function pathOf(geom) {
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
    return polys.map((p) => p.map((ring) => `M${ring.map(px).join("L")}Z`).join("")).join("");
  }
  function centroid(geom) {
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
    const ring = polys.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
    const m = ring.reduce((t, c) => [t[0] + c[0], t[1] + c[1]], [0, 0]);
    return [(m[0] / ring.length - X0) * SCALE, (Y0 - m[1] / ring.length) * SCALE];
  }

  function choropleth(el, geo, est, opts) {
    const vals = geo.features.map((f) => est[f.properties.reg]).filter((e) => e && e.b != null).map((e) => e.b);
    const lo = Math.min(...vals), hi = Math.max(...vals), step = (hi - lo) / 5 || 1;
    const klass = (v) => Math.min(4, Math.floor((v - lo) / step));
    let s = `<svg viewBox="0 0 580 600" width="100%" role="group" aria-label="Map of ${esc(opts.title)} by subregion. Each subregion is a button that highlights it.">`;
    /* Lake demarcation style: Lake Victoria (Uganda) as its own area, subregions as land only */
    const lake = geo.lake ? geo.lake.features : [];
    lake.filter((f) => f.properties.kind === "lake").forEach((f) => {
      s += `<path class="ume-lake" d="${pathOf(f.geometry)}" aria-hidden="true"/>`;
    });
    geo.features.forEach((f) => {
      const r = f.properties.reg, e = est[r], has = e && e.b != null;
      const u = opts.unit == null ? "%" : opts.unit;
      const tip = `${f.properties.name}: ${has ? `${show(e)}${u} (95% CI ${interval(e)})` : "suppressed"}`;
      s += `<path class="ume-poly${opts.sel === r ? " sel" : ""}" d="${pathOf(f.geometry)}" fill="${has ? CIVIDIS[klass(e.b)] : "#e2e5e7"}" data-reg="${r}" data-tip="${esc(tip)}" tabindex="0" role="button" aria-pressed="${opts.sel === r}" aria-label="${esc(tip)}"/>`;
    });
    /* dashed lines mark the lake parts of South Buganda, North Buganda and Busoga */
    lake.filter((f) => f.properties.kind === "edge").forEach((f) => {
      s += `<path class="ume-lake-edge" d="${pathOf(f.geometry)}" aria-hidden="true"/>`;
    });
    lake.filter((f) => f.properties.kind === "lake").forEach((f) => {
      const x = ((f.properties.lx - X0) * SCALE).toFixed(0), y = (Y0 - f.properties.ly) * SCALE;
      s += `<text class="ume-lake-lab" x="${x}" y="${(y - 8).toFixed(0)}" text-anchor="middle" font-size="14" font-style="italic" fill="rgb(70,110,150)" aria-hidden="true">Lake</text>`
        + `<text class="ume-lake-lab" x="${x}" y="${(y + 8).toFixed(0)}" text-anchor="middle" font-size="14" font-style="italic" fill="rgb(70,110,150)" aria-hidden="true">Victoria</text>`;
    });
    geo.features.forEach((f) => {
      const r = f.properties.reg, e = est[r];
      if (r === 1) return; /* Kampala is too small to label; see the ranked list */
      const c = centroid(f.geometry), fill = !e || e.b == null ? "#e2e5e7" : CIVIDIS[klass(e.b)], white = dark(fill);
      s += `<text x="${c[0].toFixed(0)}" y="${c[1].toFixed(0)}" text-anchor="middle" font-size="15" aria-hidden="true" style="pointer-events:none;paint-order:stroke;stroke:${white ? "#00224e" : "#fff"};stroke-width:2.5px;fill:${white ? "#fff" : "#12202e"}">${esc(f.properties.name.replace(" Buganda", " Bug."))}</text>`;
    });
    const edges = [0, 1, 2, 3, 4, 5].map((i) => lo + step * i);
    const legend = CIVIDIS.map((c, i) => `<span><i style="background:${c}"></i>${fmt(edges[i], 0)}</span>`).join("");
    el.innerHTML = `${s}</svg><div class="ume-legend" aria-hidden="true">${legend}<span><i></i>${fmt(edges[5], 0)}</span></div>`;
  }

  /* ---------- interaction ---------- */
  /* Tooltips for anything with data-tip: hover, keyboard focus, or a tap (phones have no hover). Escape closes. */
  let tipsOn = false;
  function tooltips() {
    if (tipsOn) return;
    tipsOn = true;
    const tip = document.createElement("div");
    tip.className = "ume-tooltip";
    tip.hidden = true;
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    const place = (t, cx, cy) => {
      if (!t || !t.getAttribute("data-tip")) { tip.hidden = true; return; }
      tip.textContent = t.getAttribute("data-tip");
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = `${Math.max(4, Math.min(cx + 14, window.innerWidth - w - 8))}px`;
      tip.style.top = `${cy + 16 + h > window.innerHeight ? Math.max(4, cy - h - 10) : cy + 16}px`;
    };
    const near = (t) => { const r = t.getBoundingClientRect(); return [r.left + Math.min(r.width, 60) / 2, r.bottom - 8]; };
    document.addEventListener("mousemove", (e) => place(e.target.closest && e.target.closest("[data-tip]"), e.clientX, e.clientY));
    document.addEventListener("focusin", (e) => { const t = e.target.closest && e.target.closest("[data-tip]"); if (t) place(t, ...near(t)); else tip.hidden = true; });
    document.addEventListener("focusout", () => { tip.hidden = true; });
    document.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; const t = e.target.closest && e.target.closest("[data-tip]"); place(t, e.clientX, e.clientY - 40); });
    window.addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") tip.hidden = true; });
  }

  /* Click or keyboard selection on any data-reg element */
  function onRegion(root, fn) {
    root.addEventListener("click", (e) => {
      const t = e.target.closest("[data-reg]");
      if (t) fn(Number(t.dataset.reg));
    });
    root.addEventListener("keydown", (e) => {
      const t = e.target.closest && e.target.closest("[data-reg]");
      if (t && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        const reg = t.dataset.reg;
        fn(Number(reg));
        /* the chart is redrawn, so put focus back on the same subregion */
        const again = root.querySelector(`${t.tagName.toLowerCase()}[data-reg="${reg}"]`);
        if (again) again.focus();
      }
    });
  }

  /* Keyboard access for clickable marks drawn without their own tab stop: a tab stop, a button role,
     an accessible name from the tooltip, and Enter/Space. New clickable marks need data-reg. */
  const CLICKABLE = "[data-reg]";
  function keyboard() {
    const fix = (root) => {
      root.querySelectorAll(`main ${CLICKABLE}`).forEach((el) => {
        if (el.matches("a,button,input,select,option,textarea,label") || el.closest("a,button,select") || el.hasAttribute("tabindex")) return;
        el.setAttribute("tabindex", "0"); el.dataset.kb = "1";
        if (!el.hasAttribute("role")) el.setAttribute("role", "button");
        if (!el.hasAttribute("aria-label")) { const t = el.getAttribute("data-tip") || el.textContent.trim().replace(/\s+/g, " ").slice(0, 120); if (t) el.setAttribute("aria-label", t); }
      });
    };
    let q = null;
    new MutationObserver(() => { if (!q) q = setTimeout(() => { q = null; fix(document); }, 60); }).observe(document.body, { childList: true, subtree: true });
    fix(document);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = e.target;
      if (!t || !t.dataset || t.dataset.kb !== "1") return;
      e.preventDefault();
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
  }

  /* View state lives in the URL, so a view can be shared */
  const param = (k) => new URLSearchParams(window.location.search).get(k);
  function setParams(obj) {
    const q = new URLSearchParams(window.location.search);
    Object.entries(obj).forEach(([k, v]) => (v == null || v === "" ? q.delete(k) : q.set(k, v)));
    const qs = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }
  /* Every [data-share] button copies the current view's address */
  function shareButtons() {
    document.querySelectorAll("[data-share]").forEach((btn) => {
      const label = btn.textContent;
      btn.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(window.location.href); btn.textContent = "Link copied"; } catch (e) { btn.textContent = "Copy the address bar"; }
        setTimeout(() => { btn.textContent = label; }, 1800);
      });
    });
  }
  /* Redraw when the width changes. Phones fire resize as the address bar slides while scrolling;
     those are ignored, so open tables and keyboard focus survive. */
  function onResize(fn) {
    let t, w = window.innerWidth;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (window.innerWidth !== w) { w = window.innerWidth; fn(); } }, 180); });
  }

  /* ---------- wayfinding across pages ---------- */
  /* The order a new visitor might follow; Previous / Next links at the foot of each page */
  const PAGES = [
    ["index.html", "Overview"], ["insights.html", "Insights"], ["places.html", "Map and rank subregions"], ["people.html", "Who is at risk"],
    ["kap.html", "Knowledge, attitudes, practice"], ["profile.html", "Subregion profile"], ["learn.html", "Learn"], ["about.html", "About the data"],
  ];
  function wayfinding() {
    const here = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    const i = PAGES.findIndex(([f]) => f === here);
    const main = document.querySelector("main .ume");
    if (i >= 0 && main && !main.querySelector(":scope > .ume-nextprev")) {
      const p = PAGES[i - 1], n = PAGES[i + 1];
      main.insertAdjacentHTML("beforeend", `<nav class="ume-nextprev" aria-label="Previous and next page">${p ? `<a class="prev" href="${p[0]}"><small>Previous</small>← ${esc(p[1])}</a>` : "<span></span>"}${n ? `<a class="next" href="${n[0]}"><small>Next</small>${esc(n[1])} →</a>` : "<span></span>"}</nav>`);
    }
    /* "Menu" label on the collapsed-navbar button */
    const tog = document.querySelector("#quarto-header .navbar-toggler");
    if (tog && !tog.querySelector(".tog-lbl")) { tog.insertAdjacentHTML("beforeend", '<span class="tog-lbl">Menu</span>'); tog.setAttribute("aria-label", "Open the menu of pages"); }
    /* First visit: a one-time pointer to the menu */
    let seen = true;
    try { seen = localStorage.getItem("sel-umis-menu-seen") === "1"; } catch (e) { /* storage blocked */ }
    if (seen) return;
    const markSeen = () => { try { localStorage.setItem("sel-umis-menu-seen", "1"); } catch (e) { /* storage blocked */ } };
    const narrow = tog && tog.offsetParent !== null;
    const target = narrow ? tog : [...document.querySelectorAll("#quarto-header .navbar .nav-link.dropdown-toggle")].find((a) => /explore/i.test(a.textContent));
    if (!target) return;
    const tip = document.createElement("div");
    tip.className = "ume-menutip";
    tip.setAttribute("role", "note");
    tip.innerHTML = `<span class="lead">Start here:</span> ${narrow ? "tap <b>Menu</b> to see every page of the explorer." : "every page is in this bar. <b>Explore</b> and <b>Knowledge</b> open lists of pages."} <button type="button" aria-label="Close this tip">×</button>`;
    document.body.appendChild(tip);
    /* if the screen changes so its target is hidden, drop the tip for now; it returns on the next page */
    const place = () => { if (target.offsetParent === null) { tip.remove(); window.removeEventListener("resize", place); return; } const r = target.getBoundingClientRect(); tip.style.top = `${r.bottom + window.scrollY + 10}px`; tip.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - tip.offsetWidth - 8))}px`; };
    place();
    window.addEventListener("resize", place);
    const close = () => { tip.remove(); markSeen(); window.removeEventListener("resize", place); };
    tip.querySelector("button").addEventListener("click", close);
    target.addEventListener("click", close, { once: true });
  }

  /* ---------- Download a figure as PNG ----------
     Every element marked data-fig gets a "Download PNG" button. The PNG holds the title (data-fig's
     value when given, with the figure's own first heading kept as a subtitle; else that heading; else
     the page title), the current selections, the figure as shown, its notes and source, and a credit
     line. data-fig-show="#id,#id" lists controls outside the figure to report; data-fig-add="#id" appends
     an element such as a shared legend; data-fig-notes="#id" names the caption to use. The copy is laid
     out off screen, its computed styles inlined, and drawn through an SVG foreignObject at 2x. Safari
     refuses to export that canvas, so it gets the same picture as an SVG file. */
  const FIG_CSS = ["display", "box-sizing", "width", "height", "min-width", "min-height", "margin-top", "margin-right", "margin-bottom", "margin-left",
    "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top", "border-right", "border-bottom", "border-left",
    "border-radius", "border-collapse", "border-spacing", "background-color", "background-image", "box-shadow", "color", "opacity",
    "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-align", "text-transform",
    "text-decoration-line", "vertical-align", "white-space", "word-break", "overflow-wrap", "text-overflow", "overflow-x", "overflow-y",
    "position", "top", "left", "right", "bottom", "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis",
    "justify-content", "align-items", "align-self", "gap", "row-gap", "column-gap", "grid-template-columns", "grid-template-rows",
    "grid-column", "grid-row", "list-style-type", "table-layout", "visibility", "transform", "transform-origin", "z-index"];
  const FIG_SVG = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin",
    "opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "paint-order", "display", "visibility"];
  let figFont = null;
  const fontData = () => figFont || (figFont = fetch(new URL("../fonts/merriweather-latin.woff2", document.querySelector('script[src*="core.js"]').src))
    .then((r) => r.blob()).then((b) => new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }))
    .catch(() => ""));
  const figText = (el) => (el ? (el.innerText || el.textContent).replace(/\s+/g, " ").trim() : "");
  /* What the reader picked: labeled menus and pressed segmented buttons inside the figure or listed in data-fig-show */
  function figChoices(fig) {
    const roots = [fig, ...(fig.dataset.figShow || "").split(",").filter(Boolean).map((s) => document.querySelector(s.trim())).filter(Boolean)];
    const seen = new Set(), out = [];
    roots.forEach((r) => (r.matches("select, .ume-seg") ? [r] : [...r.querySelectorAll("select, .ume-seg")]).forEach((c) => {
      if (seen.has(c) || c.closest(".ume-figbar,details,[hidden]") || c.offsetParent === null) return;
      seen.add(c);
      if (c.matches("select")) {
        const o = c.options[c.selectedIndex]; if (!o) return;
        const lab = c.labels && c.labels[0] ? figText(c.labels[0]).replace(figText(c), "").trim() : (c.getAttribute("aria-label") || "");
        out.push(lab ? `${lab}: ${o.text}` : o.text);
      } else {
        const b = c.querySelector('[aria-pressed="true"]'); if (!b) return;
        const lab = c.getAttribute("aria-label");
        out.push(lab ? `${lab}: ${figText(b)}` : figText(b));
      }
    }));
    return out;
  }
  function figInline(src, dst) {
    const cs = getComputedStyle(src), svg = src instanceof SVGElement;
    dst.setAttribute("style", (svg ? FIG_SVG : FIG_CSS).map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
    for (let i = 0; i < src.children.length; i++) figInline(src.children[i], dst.children[i]);
  }
  async function figExport(fig, btn) {
    const old = btn.textContent; btn.textContent = "Preparing…"; btn.disabled = true;
    const host = document.createElement("div");
    try {
      const W = Math.max(560, Math.min(1400, Math.ceil(fig.getBoundingClientRect().width)));
      const heads = [...fig.querySelectorAll("h1,h2,h3,h4")].filter((h) => figText(h) && h.offsetParent !== null && !h.classList.contains("sr-only"));
      const title = fig.dataset.fig || (heads.length ? figText(heads[0]) : figText(document.querySelector("main h1")));
      const choices = figChoices(fig);
      const body = fig.cloneNode(true);
      if (heads.length && !fig.dataset.fig) { const i = [...fig.querySelectorAll("h1,h2,h3,h4")].indexOf(heads[0]); body.querySelectorAll("h1,h2,h3,h4")[i].remove(); }
      body.querySelectorAll(".ume-figbar, .ume-ctl, select, input, button, .ume-seg, details, .ume-say, .sr-only, [hidden]").forEach((e) => e.remove());
      body.removeAttribute("data-fig");
      body.querySelectorAll(".ume-cap").forEach((p) => { p.innerHTML = p.innerHTML.replace(/[^.]*\b(Hover|Click|click|tap)\b[^.]*\.\s*/g, ""); if (!figText(p)) p.remove(); });
      const adds = (fig.dataset.figAdd || "").split(",").filter(Boolean).map((s) => document.querySelector(s.trim())).filter(Boolean).map((e) => e.cloneNode(true));
      /* notes and source: data-fig-notes, else inside the figure, else in its panel, else the page caption, else the standard source */
      let notes = "";
      const named = fig.dataset.figNotes ? document.querySelector(fig.dataset.figNotes) : null;
      if (named) notes = named.innerHTML;
      else if (!/SOURCE:/.test(figText(body))) {
        const panel = fig.closest(".ume-panel") || fig;
        const near = [...panel.querySelectorAll(".ume-cap")].find((c) => /SOURCE:/.test(c.textContent) && !fig.contains(c));
        const page = $("cap");
        notes = near ? near.innerHTML : page && /SOURCE:/.test(page.textContent) ? page.innerHTML : `<b>SOURCE:</b> ${SOURCE}`;
      }
      notes = notes.replace(/[^.]*\b(Hover|Click|click|tap)\b[^.]*\.\s*/g, "");
      const url = window.location.href.replace(/^https?:\/\//, "").split("#")[0];
      const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      host.className = "ume figexport";
      host.style.cssText = `position:absolute;left:-20000px;top:0;width:${W}px;max-width:none;display:block;background:#fff;padding:22px 24px 18px`;
      host.innerHTML = `<h2 class="figtitle">${esc(title)}</h2>${choices.length ? `<p class="figshow">Showing: ${esc(choices.join(" · "))}</p>` : ""}<div class="figbody"></div><div class="figadds"></div>${notes ? `<p class="ume-cap fignotes">${notes}</p>` : ""}<p class="figcredit">Uganda Malaria Explorer, Social Ecology Lab, Iowa State University · ${esc(url)} · Downloaded ${esc(today)}</p>`;
      host.querySelector(".figbody").appendChild(body);
      adds.forEach((a) => host.querySelector(".figadds").appendChild(a));
      host.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
      document.body.appendChild(host);
      host.querySelectorAll(".ume-scroll").forEach((e) => { e.style.maxHeight = "none"; e.style.overflow = "visible"; });
      /* widen to fit anything that spills past the box (wide tables), then measure the height */
      const hl = host.getBoundingClientRect().left;
      let right = 0;
      host.querySelectorAll(".figbody *").forEach((e) => { const r = e.getBoundingClientRect(); if (r.width) right = Math.max(right, r.right - hl); });
      const Wf = Math.ceil(Math.max(W, host.scrollWidth, right + 24));
      host.style.width = `${Wf}px`;
      const H = Math.ceil(host.scrollHeight);
      const copy = host.cloneNode(true);
      figInline(host, copy);
      copy.style.position = "static"; copy.style.left = "0"; copy.style.margin = "0";
      const font = await fontData();
      const xml = new XMLSerializer().serializeToString(copy);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wf}" height="${H}" viewBox="0 0 ${Wf} ${H}"><style>${font ? `@font-face{font-family:Merriweather;font-weight:300 900;src:url(${font}) format("woff2");}` : ""}</style><foreignObject x="0" y="0" width="${Wf}" height="${H}">${xml}</foreignObject></svg>`;
      const extra = fig.dataset.fig && heads.length ? figText(heads[0]) : "";
      const name = `umis ${title} ${extra}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "umis-chart";
      const save = (blob, ext) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}.${ext}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode().catch(() => new Promise((ok, no) => { img.onload = ok; img.onerror = no; }));
      await new Promise((r) => setTimeout(r, 60));
      const scale = 2, cv = document.createElement("canvas");
      cv.width = Wf * scale; cv.height = H * scale;
      const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      try {
        const blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("empty"))), "image/png"));
        save(blob, "png");
      } catch (e) {
        save(new Blob([svg], { type: "image/svg+xml" }), "svg");
      }
      btn.textContent = "Downloaded";
    } catch (e) {
      console.error(e); btn.textContent = "Download failed";
    } finally {
      host.remove(); btn.disabled = false;
      setTimeout(() => { btn.textContent = old; }, 1600);
    }
  }
  function figButtons() {
    const add = () => document.querySelectorAll("main [data-fig]").forEach((fig) => {
      const last = fig.lastElementChild;
      if (last && last.classList.contains("ume-figbar")) return;
      fig.querySelectorAll(":scope > .ume-figbar").forEach((b) => b.remove());
      const bar = document.createElement("div");
      bar.className = "ume-figbar";
      bar.innerHTML = '<button type="button" class="ume-figdl" aria-label="Download this chart as a PNG image, with its title, notes and source">Download PNG</button>';
      bar.firstChild.addEventListener("click", (e) => figExport(fig, e.currentTarget));
      fig.appendChild(bar);
    });
    let q = null;
    new MutationObserver(() => { if (!q) q = setTimeout(() => { q = null; add(); }, 80); }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    add();
  }

  document.addEventListener("DOMContentLoaded", () => { tooltips(); keyboard(); wayfinding(); figButtons(); shareButtons(); });

  return { load, json, fail, fmt, esc, $, show, interval, cases, caption, regColor, dark, fitLab, dtable, dots, choropleth,
    tooltips, onRegion, onResize, param, setParams };
})();
