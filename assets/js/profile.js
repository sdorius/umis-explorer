/* Subregion Profile: every indicator for one subregion against Uganda. */
(async () => {
  "use strict";
  const U = window.UME;
  let D;
  try { D = await U.load(false); } catch (err) { U.fail(err); return; }
  const { E, names, meta } = D;
  const ind = D.ind.filter((i) => i.round === 2024);
  const start = Number(U.param("reg"));
  const S = { reg: start >= 1 && start <= 16 ? start : 4 };
  const pick = U.$("subregion");
  pick.innerHTML = Object.keys(names).filter((r) => Number(r) > 0).map((r) => `<option value="${r}">${names[r]}</option>`).join("");

  function position(key, reg) {
    const v = E[key][reg].b;
    if (v == null || reg === 16) return "n/a";
    const all = Object.values(E[key]).filter((e) => e.reg >= 1 && e.reg <= 15 && e.b != null).map((e) => e.b);
    return 1 + all.filter((x) => x > v).length;
  }
  function versus(e, u) {
    if (!e || e.b == null) return "n/a";
    if (e.lb == null) return e.b < u.b ? "Lower" : "Higher";
    if (e.lb > u.b) return "Higher";
    if (e.ub < u.b) return "Lower";
    return "Similar";
  }
  /* Small range bar: interval, estimate and the Uganda tick on a 0-100 scale */
  function spark(e, u) {
    const w = 130, x = (v) => 3 + (w - 6) * v / 100;
    if (!e || e.b == null) return "";
    const line = e.lb != null ? `<line class="ci" x1="${x(e.lb)}" x2="${x(e.ub)}" y1="8" y2="8"/>` : "";
    return `<svg width="${w}" height="16" aria-hidden="true"><line class="ax" x1="3" x2="${w - 3}" y1="8" y2="8"/><line x1="${x(u.b)}" x2="${x(u.b)}" y1="2" y2="14" stroke="var(--ume-slate)" stroke-width="1.5"/>${line}<circle cx="${x(e.b)}" cy="8" r="3.5" fill="${U.regColor(S.reg)}"/></svg>`;
  }

  function draw() {
    pick.value = S.reg;
    U.$("heading").textContent = `${names[S.reg]} at a glance`;
    const doms = [...new Set(ind.map((i) => i.dom))];
    const body = doms.map((d) => `<tr class="dom"><td colspan="7">${U.esc(d)}</td></tr>${ind.filter((i) => i.dom === d).map((i) => {
      const e = E[i.key][S.reg], u = E[i.key][0], v = versus(e, u);
      const bold = v === "Higher" || v === "Lower" ? ' style="font-weight:700"' : "";
      return `<tr><td>${U.esc(i.lab)}</td><td class="n"${bold}>${U.show(e)}</td><td class="n">${U.interval(e)}</td><td class="n">${U.fmt(u.b)}</td><td>${v}</td><td class="n">${position(i.key, S.reg)}</td><td>${i.pct === 1 ? spark(e, u) : ""}</td></tr>`;
    }).join("")}`).join("");
    U.$("table").innerHTML = `<table class="ume-t"><tr><th>Indicator</th><th class="n">${names[S.reg]}</th><th class="n">95% CI</th><th class="n">Uganda</th><th>Against Uganda</th><th class="n">Position of 15</th><th>0 to 100, tick marks Uganda</th></tr>${body}</table>`;
    U.$("cap").innerHTML = U.caption(`Percentages, except the mean number of methods. Higher or Lower means the interval excludes the Uganda value, which is a screen and not a formal test. Position 1 is the highest value, whether or not high is favorable. ${S.reg === 16 ? "Refugee settlements are a separate sample with their own weights, so they are not ranked. Compare with Uganda with care: about 20 clusters and a different population." : `${meta.sample}.`}`);
    U.setParams({ reg: S.reg });
  }
  pick.addEventListener("change", () => { S.reg = Number(pick.value); draw(); });
  draw();
})();
