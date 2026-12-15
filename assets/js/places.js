/* Places: choropleth, ranked intervals and table for one indicator. */
(async () => {
  "use strict";
  const U = window.UME;
  let D;
  try { D = await U.load(true); } catch (err) { U.fail(err); return; }
  const { ind, E, names, geo } = D;
  const keys = ind.map((i) => i.key);
  const current = ind.filter((i) => i.round === 2024);
  const start = keys.includes(U.param("key")) ? U.param("key") : "rdt";
  const S = { key: start.replace("18", ""), round: start.endsWith("18") ? 2018 : 2024, sel: Number(U.param("reg")) || null };
  const domains = [...new Set(current.map((i) => i.dom))];
  const useKey = () => (S.round === 2018 && keys.includes(`${S.key}18`) ? `${S.key}18` : S.key);
  const pick = U.$("indicator");
  pick.innerHTML = domains.map((d) => `<optgroup label="${U.esc(d)}">${current.filter((i) => i.dom === d)
    .map((i) => `<option value="${i.key}">${U.esc(i.lab)}</option>`).join("")}</optgroup>`).join("");

  function rows() {
    return Object.values(E[useKey()]).filter((e) => e.reg >= 1 && e.reg <= 15)
      .map((e) => ({ ...e, name: names[e.reg] }))
      .sort((a, b) => (b.b == null ? -1 : a.b == null ? 1 : b.b - a.b));
  }

  /* Uganda, then the refugee sample as its own line, never ranked */
  function withTotals() {
    const e = E[useKey()];
    return rows().concat([{ ...e[0], name: "Uganda" }], e[16] && e[16].n > 0 ? [{ ...e[16], name: names[16] }] : []);
  }

  function summary(r, u, unit) {
    const shown = r.filter((e) => e.b != null), top = shown[0], last = shown[shown.length - 1];
    const lows = shown.filter((e) => U.fmt(e.b) === U.fmt(last.b)).map((e) => e.name);
    const apart = top.lb != null && top.lb > u.ub;
    const sel = S.sel ? E[useKey()][S.sel] : null;
    let t = `<b>What the data shows:</b> ${top.name} is highest at ${U.show(top)}${unit} (95% CI ${U.interval(top)}), and ${lows.join(" and ")} ${lows.length > 1 ? "are" : "is"} lowest at ${U.show(last)}${unit}. Uganda overall is ${U.show(u)}${unit}. ${apart ? "The top interval sits above the national interval." : "The top interval overlaps the national interval, so this ranking is uncertain."}`;
    if (sel) t += ` ${names[S.sel]}: ${U.show(sel)}${unit} (95% CI ${U.interval(sel)}). <a href="profile.html?reg=${S.sel}">Open the ${names[S.sel]} profile</a>.`;
    const refugee = E[useKey()][16];
    if (refugee && refugee.b != null) t += ` Refugee settlements, a separate sample and not ranked: ${U.show(refugee)}${unit} (95% CI ${U.interval(refugee)}).`;
    return t;
  }

  function draw() {
    const key = useKey(), meta = ind.find((i) => i.key === key), r = rows(), u = E[key][0];
    const unit = meta.pct === 1 ? "%" : "", hasPast = keys.includes(`${S.key}18`);
    pick.value = S.key;
    U.$("round").hidden = !hasPast;
    U.$("round").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.round) === S.round)));
    U.choropleth(U.$("map"), geo, E[key], { title: meta.lab, sel: S.sel, unit });
    /* the page table below lists every subregion, so the ranked chart needs no table of its own */
    U.dots(U.$("rank"), r, { title: meta.lab, ref: u.b, sel: S.sel, unit, max: meta.pct === 1 ? null : 3, table: false });
    U.$("fig-map").dataset.fig = `${meta.lab}, UMIS ${S.round}: map by subregion`;
    U.$("fig-rank").dataset.fig = `${meta.lab}, UMIS ${S.round}: subregions ranked`;
    U.$("say").innerHTML = summary(r, u, unit);
    U.$("cap").innerHTML = U.caption(`Lines show 95% confidence intervals, and the dashed line marks Uganda. Denominator: ${U.esc(meta.denominator.toLowerCase())}. Busoga and Bunyoro keep their colors and markers in every view. Rankings are descriptive. On the map, Lake Victoria (Uganda) is shown in light blue, and dashed lines mark the lake parts of South Buganda, North Buganda and Busoga.${S.round === 2018 ? " Refugee settlements are excluded. Compare rounds with care, since fieldwork season can differ." : ""}`, `UMIS ${S.round}. Boundaries: DHS Spatial Data Repository; lake outline: Natural Earth.`);
    U.$("table").innerHTML = `<table class="ume-t"><caption class="sr-only">${U.esc(meta.lab)}, UMIS ${S.round}, by subregion</caption><tr><th scope="col">Subregion</th><th class="n" scope="col">Estimate</th><th class="n" scope="col">95% CI</th><th class="n" scope="col">Cases</th></tr>${
      withTotals().map((e) => `<tr><th scope="row" class="rh">${e.name}</th><td class="n">${U.show(e)}</td><td class="n">${U.interval(e)}</td><td class="n">${Number(e.n).toLocaleString("en-US")}</td></tr>`).join("")}</table>`;
    U.setParams({ key, reg: S.sel });
  }

  pick.addEventListener("change", () => { S.key = pick.value; if (!keys.includes(`${S.key}18`)) S.round = 2024; draw(); });
  U.$("round").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { S.round = Number(b.dataset.round); draw(); }
  });
  U.onRegion(U.$("places"), (r) => { S.sel = S.sel === r ? null : r; draw(); });
  U.$("download").addEventListener("click", () => {
    const key = useKey(), meta = ind.find((i) => i.key === key);
    const csv = [["indicator", "subregion", "percent", "ci_low", "ci_high", "unweighted_n", "flag"].join(",")]
      .concat(withTotals().map((e) =>
        [`"${meta.lab}"`, e.name, e.b ?? "", e.lb ?? "", e.ub ?? "", e.n, e.flag].join(","))).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `umis${S.round}_${S.key}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  U.onResize(draw);
  draw();
})();
