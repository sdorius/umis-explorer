/* People and Risk: prevalence by attribute, and each subregion's share of positives. */
(async () => {
  "use strict";
  const U = window.UME;
  let D, attrs, burden, models, margins;
  try {
    [D, attrs, burden, models, margins] = await Promise.all([U.load(false), U.json("attributes"), U.json("burden"), U.json("models"), U.json("margins")]);
  } catch (err) { U.fail(err); return; }
  const { E, names } = D;
  const NATIONAL = [["a_wlth", "Household wealth"], ["a_hou", "Housing materials"],
    ["a_map", "Modeled malaria (MAP 2020)"], ["a_alt", "Altitude"], ["a_res", "Residence"],
    ["a_age", "Child's age"], ["a_sex", "Child's sex"], ["a_itn", "Slept under an ITN last night"],
    ["a_irs", "Dwelling sprayed, last 12 months"]];
  const LOCAL = [["a_wlth3", "Household wealth"], ["a_hou", "Housing materials"], ["a_res", "Residence"],
    ["a_age", "Child's age"], ["a_sex", "Child's sex"], ["a_itn", "Slept under an ITN last night"]];
  const start = Number(U.param("reg"));
  const S = { out: U.param("test") === "mic" ? "mic" : "rdt", reg: start >= 1 && start <= 16 ? start : 0 };

  const pick = U.$("geo");
  pick.innerHTML = Object.keys(names).map((r) => `<option value="${r}">${r === "0" ? "All of Uganda" : names[r]}</option>`).join("");

  function drawBurden() {
    const el = U.$("burden"), W = Math.max(el.clientWidth || 320, 280), lab = 108, rh = 22, H = rh * 15 + 26, mx = 20;
    const x = (q) => lab + (W - lab - 30) * q / mx;
    const rows = burden.slice().sort((a, b) => (b.s_pos - b.s_kids) - (a.s_pos - a.s_kids));
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Each subregion's share of children and of positive tests">`;
    [0, 5, 10, 15, 20].forEach((q) => { s += `<line class="ax" x1="${x(q)}" x2="${x(q)}" y1="4" y2="${H - 18}"/><text class="m" x="${x(q)}" y="${H - 5}" font-size="10.5" text-anchor="middle">${q}%</text>`; });
    rows.forEach((r, i) => {
      const y = 4 + rh * i + rh / 2, tip = `${names[r.reg]}: ${U.fmt(r.s_kids)}% of children, ${U.fmt(r.s_pos)}% of positives (95% CI ${U.fmt(r.lb)}-${U.fmt(r.ub)})`;
      const bold = r.reg === S.reg ? ' font-weight="700"' : "";
      s += `<g data-tip="${U.esc(tip)}"><rect x="0" y="${y - rh / 2}" width="${W}" height="${rh}" fill="${r.reg === S.reg ? "var(--ume-tip)" : "transparent"}"/><text x="${lab - 8}" y="${y + 4}" font-size="12.5" text-anchor="end"${bold}>${names[r.reg]}</text><line stroke="var(--ume-ci)" stroke-width="3" x1="${x(r.s_kids)}" x2="${x(r.s_pos)}" y1="${y}" y2="${y}"/><circle cx="${x(r.s_kids)}" cy="${y}" r="4.5" fill="var(--ume-slate)" stroke="#fff"/><circle cx="${x(r.s_pos)}" cy="${y}" r="4.5" fill="var(--ume-t4)" stroke="#fff"/></g>`;
    });
    el.innerHTML = `${s}</svg>${U.dtable(el, ["Subregion", "% of children tested", "% of RDT-positive children", "95% CI"],
      rows.map((r) => [names[r.reg], U.fmt(r.s_kids), U.fmt(r.s_pos), `${U.fmt(r.lb)}-${U.fmt(r.ub)}`]), "Each subregion's share of children tested and of RDT-positive children")}`;
  }

  /* Odds ratios on a log scale. A row may carry raw, a lighter comparison marker. */
  function odds(el, rows, title) {
    const W = Math.max(el.clientWidth || 320, 240), lab = Math.min(176, W * 0.5), rh = 24, top = 6, right = 42, H = top + rows.length * rh + 22;
    const all = rows.flatMap((r) => [r.lb, r.ub, r.raw].filter((v) => v != null)).concat([1]);
    const lo = Math.log(Math.min(...all) * 0.9), hi = Math.log(Math.max(...all) * 1.1);
    const x = (v) => lab + (W - lab - right) * (Math.log(v) - lo) / (hi - lo);
    const ticks = [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8].filter((t) => Math.log(t) >= lo && Math.log(t) <= hi);
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="${U.esc(title)}">`;
    ticks.forEach((t) => { s += `<line class="${t === 1 ? "ref" : "ax"}" x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${H - 18}"/><text class="m" x="${x(t)}" y="${H - 5}" font-size="10.5" text-anchor="middle">${t}</text>`; });
    rows.forEach((r, i) => {
      const y = top + rh * i + rh / 2, tip = `${r.name}: odds ratio ${U.fmt(r.or, 2)} (95% CI ${U.fmt(r.lb, 2)}-${U.fmt(r.ub, 2)})${r.raw != null ? `; raw ${U.fmt(r.raw, 2)}` : ""}`;
      s += `<g data-tip="${U.esc(tip)}"><rect x="0" y="${y - rh / 2}" width="${W}" height="${rh}" fill="transparent"/><text x="${lab - 8}" y="${y + 4}" font-size="12" text-anchor="end">${U.esc(U.fitLab(r.name, lab))}</text>`;
      s += `<line class="ci" x1="${x(r.lb)}" x2="${x(r.ub)}" y1="${y}" y2="${y}"/>`;
      if (r.raw != null) s += `<circle cx="${x(r.raw)}" cy="${y}" r="4" fill="#fff" stroke="var(--ume-slate)" stroke-width="1.5"/>`;
      s += `<circle cx="${x(r.or)}" cy="${y}" r="4.5" fill="var(--ume-busoga)" stroke="#fff" stroke-width=".6"/>`;
      s += `<text class="m" x="${x(r.ub) + 6}" y="${y + 4}" font-size="11" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${U.fmt(r.or, 2)}</text></g>`;
    });
    const raw = rows.some((r) => r.raw != null);
    el.innerHTML = `${s}</svg>${U.dtable(el, ["", "Odds ratio", "95% CI", ...(raw ? ["Raw odds ratio"] : [])],
      rows.map((r) => [r.name, U.fmt(r.or, 2), `${U.fmt(r.lb, 2)}-${U.fmt(r.ub, 2)}`, ...(raw ? [U.fmt(r.raw, 2)] : [])]), title)}`;
  }

  function drawModels() {
    const STEPS = [["raw", "Raw"], ["m2", "+ child and household"], ["m3", "+ subregion"], ["m4", "+ altitude, transmission"]];
    const get = (term, model, level) => models.find((m) => m.outcome === S.out && m.term === term && m.model === model && m.level === level);
    const pred = (term, level) => margins.find((m) => m.outcome === S.out && m.term === term && m.level === level).pct;
    const ladder = (term) => STEPS.map(([m, name]) => ({ ...get(term, m, 1), name }));
    const paired = (term, names) => Object.keys(names).map(Number).map((l) => ({ ...get(term, "m4", l), raw: get(term, "raw", l).or, name: names[l] }));
    const WEALTH = { 2: "Poorer", 3: "Middle", 4: "Richer", 5: "Richest" }, HOUSING = { 2: "Partly finished", 3: "None finished" };
    const PANELS = [["itn", "Slept under an ITN, vs did not", `Predicted if all children did: ${U.fmt(pred("a_itn", 1))}%; if none did: ${U.fmt(pred("a_itn", 0))}%`],
      ["irs", "Dwelling sprayed, vs not sprayed", `Predicted if all dwellings were sprayed: ${U.fmt(pred("a_irs", 1))}%; if none were: ${U.fmt(pred("a_irs", 0))}%`],
      ["wlth", "Wealth, vs poorest fifth", "Filled dot: full model. Open dot: raw."],
      ["hou", "Housing, vs all finished", "Filled dot: full model. Open dot: raw."]];
    const testName = S.out === "mic" ? "microscopy" : "RDT";
    U.$("adj-panels").innerHTML = PANELS.map(([k, t, note]) => `<div class="ume-panel" data-fig="Adjusted odds of a positive ${testName} test, children 6-59 months, UMIS 2024" data-fig-notes="#adj-cap"><h3>${t}</h3><div id="o-${k}"></div><p class="ume-cap">${note}</p></div>`).join("");
    odds(U.$("o-itn"), ladder("a_itn"), "Odds ratio for ITN use at each adjustment step");
    odds(U.$("o-irs"), ladder("a_irs"), "Odds ratio for spraying at each adjustment step");
    odds(U.$("o-wlth"), paired("a_wlth", WEALTH), "Adjusted and raw odds ratios by wealth");
    odds(U.$("o-hou"), paired("a_hou", HOUSING), "Adjusted and raw odds ratios by housing");
    const a = get("a_itn", "m4", 1), b = get("a_irs", "m4", 1), w = get("a_wlth", "m4", 5), h = get("a_hou", "m4", 3), hr = get("a_hou", "raw", 3);
    const has1 = (m) => m.lb <= 1 && m.ub >= 1;
    const ci = (m) => `${U.fmt(m.or, 2)} (95% CI ${U.fmt(m.lb, 2)}-${U.fmt(m.ub, 2)})`;
    const verdict = has1(a) && has1(b) ? "Both intervals include 1, so these data cannot show whether either lowers infection." : "At least one interval excludes 1.";
    U.$("adj-say").innerHTML = `<b>What the data shows:</b> in the full model, the odds ratio for sleeping under an ITN is ${ci(a)} and for a sprayed dwelling ${ci(b)}. ${verdict} Wealth stays strong: ${ci(w)} for the richest fifth against the poorest. Housing does not: unfinished housing goes from ${U.fmt(hr.or, 2)} raw to ${ci(h)}, so most of its raw gap reflects wealth and place.`;
    U.$("adj-cap").innerHTML = U.caption(`Survey logistic regression, national sample, ${Number(a.n).toLocaleString("en-US")} children 6-59 months complete on all covariates; every step uses this sample. Odds ratios are on a log scale, and the dashed line marks 1. Each step adds to the one before. Predicted percentages average the full model over all children, and they are shown without intervals. These results are associations from one survey: net use is for last night while infections began earlier, an RDT can stay positive after treatment, spraying is targeted by district within subregions, and modeled transmission may already reflect interventions.`);
  }

  function draw() {
    pick.value = S.reg;
    U.$("test").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.out === S.out)));
    const panels = S.reg === 0 ? NATIONAL : LOCAL;
    const all = attrs.filter((r) => r.group === "children" && r.outcome === S.out && r.reg === S.reg);
    const hi = all.reduce((m, r) => Math.max(m, r.ub == null ? (r.b || 0) : r.ub), 0);
    const max = hi <= 50 ? 50 : 100;
    const here0 = S.reg === 0 ? "Uganda" : names[S.reg], testName = S.out === "mic" ? "microscopy" : "RDT";
    U.$("panels").innerHTML = panels.map(([a, t]) => `<div class="ume-panel" data-fig="Children 6-59 months positive by ${testName}, ${U.esc(here0)}, UMIS 2024"><h3>${t}</h3><div id="p-${a}"></div></div>`).join("");
    panels.forEach(([a, t]) => {
      const rows = all.filter((r) => r.attr === a).map((r) => ({ ...r, name: r.label }));
      const el = U.$(`p-${a}`);
      if (!rows.length) { el.innerHTML = '<p class="ume-cap">No estimates for this group.</p>'; return; }
      U.dots(el, rows, { title: t, max, ref: E[S.out][S.reg].b, lab: Math.min(116, (el.clientWidth || 280) * 0.42), rh: 22 });
    });
    U.$("adjusted").hidden = S.reg !== 0;
    if (S.reg === 0) drawModels();
    drawBurden();
    const here = S.reg === 0 ? "Uganda" : names[S.reg];
    const sample = S.reg === 16 ? "Refugee settlements, a separate sample with its own weights and about 20 clusters; never pooled with the national sample."
      : S.reg === 0 ? "National sample." : "National sample within this subregion. Altitude, modeled malaria and spraying are shown for Uganda only, because too many cells are small, and wealth uses three groups.";
    U.$("cap").innerHTML = U.caption(`${sample} De facto children 6-59 months, with 95% confidence intervals; the dashed line marks all children in ${here}. When any group in a comparison has fewer than 25 cases, the whole comparison is suppressed; estimates from 25-49 cases appear in parentheses. MAP = Malaria Atlas Project modeled prevalence for 2020, read at displaced cluster locations. Estimates are unadjusted, and attributes overlap, so panels should not be read as separate causes. Adjusted models and the lower chart cover the national sample.`);
    U.setParams({ test: S.out, reg: S.reg || null });
  }
  pick.addEventListener("change", () => { S.reg = Number(pick.value); draw(); });
  U.$("test").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { S.out = b.dataset.out; draw(); }
  });
  U.onResize(draw);
  draw();
})();
