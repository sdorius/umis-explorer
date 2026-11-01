/* Shared data loading and drawing for the UMIS Malaria Explorer.
   Pages read only the aggregate JSON in assets/data, written by R/05_export.R. */
window.UME = (() => {
  "use strict";
  const CIVIDIS = ["#00224e", "#35456c", "#666970", "#948e77", "#c8b866"];
  const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? "n/a" : Number(v).toFixed(d));
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const $ = (id) => document.getElementById(id);

  async function load(withGeo) {
    const get = (f) => fetch(`assets/data/${f}`).then((r) => {
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r.json();
    });
    const [ind, est, reg, meta, geo] = await Promise.all([get("indicators.json"), get("estimates.json"),
      get("regions.json"), get("meta.json"), withGeo ? get("subregions.geojson") : null]);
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
    box.innerHTML = `<div class="ume-err"><b>The data could not be loaded.</b> Open this site through a web server, such as quarto preview, not from a file. (${esc(err.message)})</div>`;
  }

  /* Display value: DHS rule, with parentheses for 25-49 cases */
  const show = (e) => {
    if (!e || e.n === 0) return "not available";
    if (e.b == null) return "suppressed";
    return e.flag === "caution" ? `(${fmt(e.b)})` : fmt(e.b);
  };
  const interval = (e) => (e && e.lb != null ? `${fmt(e.lb)}-${fmt(e.ub)}` : "none");
  const regColor = (r) => (r === 4 ? "var(--ume-busoga)" : r === 12 ? "var(--ume-bunyoro)" : "var(--ume-dot)");
  const caption = (notes, source = "UMIS 2024.") => `<b>NOTES:</b> ${notes} <b>SOURCE:</b> ${source}`;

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

  /* Ranked dots with intervals */
  function dots(el, rows, opts) {
    const W = Math.max(el.clientWidth || 320, 220), lab = opts.lab || 108, right = 46, rh = opts.rh || 24, top = 6;
    const H = top + rows.length * rh + 22, mx = opts.max || niceMax(rows), u = opts.unit == null ? "%" : opts.unit;
    const x = (v) => lab + (W - lab - right) * Math.min(v, mx) / mx;
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(opts.title)}, ranked by subregion">`;
    const step = mx <= 10 ? 1 : mx <= 50 ? 10 : 20;
    for (let v = 0; v <= mx; v += step) {
      const X = x(v);
      s += `<line class="ax" x1="${X}" x2="${X}" y1="${top}" y2="${H - 18}"/><text class="m" x="${X}" y="${H - 5}" font-size="10.5" text-anchor="middle">${Math.round(v)}</text>`;
    }
    if (opts.ref != null) s += `<line class="ref" x1="${x(opts.ref)}" x2="${x(opts.ref)}" y1="${top}" y2="${H - 18}"/>`;
    rows.forEach((r, i) => {
      const y = top + rh * i + rh / 2, sel = opts.sel != null && opts.sel === r.reg, strong = sel || r.reg === 4 || r.reg === 12;
      const cases = r.n == null ? "hidden to protect small groups" : `n = ${Number(r.n).toLocaleString("en-US")}`;
      const tip = r.b == null ? `${r.name}: ${show(r)}, ${cases}` : `${r.name}: ${show(r)}${u} (95% CI ${interval(r)}), ${cases}`;
      const pickable = r.reg > 0 ? `data-reg="${r.reg}" tabindex="0" role="button" aria-label="${esc(tip)}"` : "";
      s += `<g ${pickable} data-tip="${esc(tip)}">`;
      s += `<rect x="0" y="${y - rh / 2}" width="${W}" height="${rh}" fill="${sel ? "var(--ume-tip)" : "transparent"}"/>`;
      s += `<text x="${lab - 8}" y="${y + 4}" font-size="12.5" text-anchor="end"${strong ? ' font-weight="700"' : ""}>${esc(r.name)}</text>`;
      if (r.b == null) {
        s += `<text class="m" x="${lab}" y="${y + 4}" font-size="11">suppressed</text></g>`;
        return;
      }
      if (r.lb != null) s += `<line class="ci" x1="${x(r.lb)}" x2="${x(r.ub)}" y1="${y}" y2="${y}"/>`;
      s += marker(x(r.b), y, strong ? 5 : 4, r.reg == null ? "var(--ume-busoga)" : regColor(r.reg), r.reg);
      s += `<text class="m" x="${x(r.ub == null ? r.b : r.ub) + 6}" y="${y + 4}" font-size="11" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${show(r)}</text></g>`;
    });
    el.innerHTML = `${s}</svg>`;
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
    let s = `<svg viewBox="0 0 580 600" width="100%" role="img" aria-label="Map of ${esc(opts.title)} by subregion">`;
    geo.features.forEach((f) => {
      const r = f.properties.reg, e = est[r], has = e && e.b != null;
      const u = opts.unit == null ? "%" : opts.unit;
      const tip = `${f.properties.name}: ${has ? `${show(e)}${u} (95% CI ${interval(e)})` : "suppressed"}`;
      s += `<path class="ume-poly${opts.sel === r ? " sel" : ""}" d="${pathOf(f.geometry)}" fill="${has ? CIVIDIS[klass(e.b)] : "#e2e5e7"}" data-reg="${r}" data-tip="${esc(tip)}" tabindex="0" role="button" aria-label="${esc(tip)}"/>`;
    });
    geo.features.forEach((f) => {
      const r = f.properties.reg, e = est[r];
      if (r === 1) return; /* Kampala is too small to label; see the ranked list */
      const c = centroid(f.geometry), dark = !e || e.b == null ? false : klass(e.b) <= 2;
      s += `<text x="${c[0].toFixed(0)}" y="${c[1].toFixed(0)}" text-anchor="middle" font-size="15" style="pointer-events:none;paint-order:stroke;stroke:${dark ? "#00224e" : "#fff"};stroke-width:2.5px;fill:${dark ? "#fff" : "#12202e"}">${esc(f.properties.name.replace(" Buganda", " Bug."))}</text>`;
    });
    const edges = [0, 1, 2, 3, 4, 5].map((i) => lo + step * i);
    const legend = CIVIDIS.map((c, i) => `<span><i style="background:${c}"></i>${fmt(edges[i], 0)}</span>`).join("");
    el.innerHTML = `${s}</svg><div class="ume-legend" aria-hidden="true">${legend}<span><i></i>${fmt(edges[5], 0)}</span></div>`;
  }

  /* Hover text for anything with data-tip */
  function tooltips() {
    const tip = document.createElement("div");
    tip.className = "ume-tooltip";
    tip.hidden = true;
    document.body.appendChild(tip);
    document.addEventListener("mousemove", (e) => {
      const t = e.target.closest && e.target.closest("[data-tip]");
      if (!t) { tip.hidden = true; return; }
      tip.textContent = t.getAttribute("data-tip");
      tip.hidden = false;
      tip.style.left = `${Math.max(4, Math.min(e.clientX + 12, window.innerWidth - 270))}px`;
      tip.style.top = `${e.clientY + 14}px`;
    });
  }

  /* Click or keyboard selection on any data-reg element */
  function onRegion(root, fn) {
    root.addEventListener("click", (e) => {
      const t = e.target.closest("[data-reg]");
      if (t) fn(Number(t.dataset.reg));
    });
    root.addEventListener("keydown", (e) => {
      const t = e.target.closest && e.target.closest("[data-reg]");
      if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fn(Number(t.dataset.reg)); }
    });
  }

  /* View state lives in the URL, so a view can be shared with lab members */
  const param = (k) => new URLSearchParams(window.location.search).get(k);
  function setParams(obj) {
    const q = new URLSearchParams(window.location.search);
    Object.entries(obj).forEach(([k, v]) => (v == null ? q.delete(k) : q.set(k, v)));
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }

  return { load, json, fail, fmt, esc, $, show, interval, caption, regColor, dots, choropleth, tooltips, onRegion, param, setParams };
})();
