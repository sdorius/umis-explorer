/* Knowledge, Attitudes, Practice: profile table, knowledge and beliefs. */
(async () => {
  "use strict";
  const U = window.UME;
  let D, attrs, beliefs;
  try {
    [D, attrs, beliefs] = await Promise.all([U.load(false), U.json("attributes"), U.json("beliefs")]);
  } catch (err) { U.fail(err); return; }
  const { ind, E, names } = D;
  const META = Object.fromEntries(ind.map((i) => [i.key, i]));
  const VIEWS = ["profile", "know", "beliefs"];
  const S = { view: VIEWS.includes(U.param("view")) ? U.param("view") : "profile", kout: "k_nm3", reg: 4, kreg: 0 };
  const placeOptions = (sel, all) => Object.keys(names).filter((r) => all || Number(r) > 0)
    .map((r) => `<option value="${r}"${Number(r) === sel ? " selected" : ""}>${r === "0" ? "All of Uganda" : names[r]}</option>`).join("");
  const view = U.$("view");

  const COLUMNS = [
    ["Knowledge", [["k_net", "Name nets"], ["k_env", "Name environ. methods"], ["k_nm3", "Name 3+ ways"], ["msgs", "Heard messages"]]],
    ["Attitudes", [["ag507", "Say easily treated"], ["ag508", "Say only weak die"], ["ag513", "Norm: prompt care"], ["ag514", "Norm: nightly nets"]]],
    ["Practice", [["itnuse", "Used an ITN"], ["treat", "Sought care for fever"], ["blood", "Fever: blood test"], ["iptp3", "IPTp 3+ doses"]]]];

  function profile() {
    const keys = COLUMNS.flatMap((g) => g[1].map((c) => c[0]));
    const order = Object.keys(names).map(Number).filter((r) => r >= 1 && r <= 15).sort((a, b) => E.rdt[b].b - E.rdt[a].b);
    const plain = (k, r) => { const e = E[k][r]; return `<td data-tip="${U.esc(`${names[r]}, ${META[k].lab}: ${U.show(e)}% (95% CI ${U.interval(e)})`)}">${e && e.b != null ? U.fmt(e.b, 0) : "n/a"}</td>`; };
    const cell = (k, r) => {
      const e = E[k][r], u = E[k][0];
      if (!e || e.b == null) return "<td>n/a</td>";
      if (r === 0) return `<td>${U.fmt(e.b, 0)}</td>`;
      const gap = (e.b - u.b) * (META[k].dir || 0), apart = e.lb != null && (e.lb > u.b || e.ub < u.b);
      /* rgba, not color-mix() (Safari 14); opacity capped at 0.5 so the ink text keeps 4.5:1 contrast */
      const rgb = gap >= 0 ? "45,97,135" : "176,121,42", alpha = (Math.min(Math.abs(gap) / 22, 1) * 42 + 8) / 100;
      const tip = `${names[r]}, ${META[k].lab}: ${U.show(e)}% (95% CI ${U.interval(e)}); Uganda ${U.fmt(u.b)}%`;
      return `<td data-tip="${U.esc(tip)}" style="${apart ? `background:rgba(${rgb},${alpha.toFixed(2)});font-weight:700` : ""}">${U.fmt(e.b, 0)}</td>`;
    };
    view.innerHTML = `<div class="ume-fig" data-fig="Malaria knowledge, attitudes and practice by subregion, UMIS 2024"><div class="ume-scroll"><table class="ume-heat"><caption class="sr-only">Percentages by subregion, ordered from highest to lowest RDT prevalence. Bold shaded cells have intervals that exclude the Uganda value.</caption><tr><th class="r"></th><th class="g">Risk</th>${
      COLUMNS.map((g) => `<th class="g" colspan="${g[1].length}" scope="colgroup">${g[0]}</th>`).join("")}</tr><tr><th class="r" scope="col">Subregion</th><th scope="col">RDT positive</th>${
      COLUMNS.map((g) => g[1].map((c) => `<th scope="col">${c[1]}</th>`).join("")).join("")}</tr>${
      order.map((r) => `<tr><th class="r" scope="row">${names[r]}</th><td>${U.fmt(E.rdt[r].b, 0)}</td>${keys.map((k) => cell(k, r)).join("")}</tr>`).join("")
    }<tr class="t"><th class="r" scope="row">Uganda</th><td>${U.fmt(E.rdt[0].b, 0)}</td>${keys.map((k) => cell(k, 0)).join("")}</tr><tr><th class="r" scope="row">${names[16]}</th><td>${U.fmt(E.rdt[16].b, 0)}</td>${keys.map((k) => plain(k, 16)).join("")}</tr></table></div>
    <div class="ume-key"><span><i style="background:var(--ume-fav)"></i>More favorable than Uganda</span><span><i style="background:var(--ume-unfav)"></i>Less favorable than Uganda</span><span>Unshaded: the interval includes the national value</span></div></div>
    <div class="ume-say"><b>How to read it:</b> subregions run from highest to lowest prevalence. Look for rows where high risk meets gold practice cells. Hover over a cell, or tap it, for its interval.</div>`;
    U.$("cap").innerHTML = U.caption("Percentages. Women 15-49 for knowledge and attitudes; household population for ITN use; children under 5 with fever for care; women with a recent birth for IPTp. Shading is a screen, not a formal test: it marks intervals that exclude the national value. Refugee settlements are a separate sample, so they are listed apart and not shaded. Agree-keyed norms are inflated by yes-saying, and field teams differed in how they recorded answers.");
  }

  const KOUT = [["k_nm3", "Name 3 or more ways"], ["k_net", "Name nets"], ["k_env", "Name environmental methods"],
    ["k_vec", "Name other vector control"], ["k_med", "Name medicine or prompt treatment"]];
  const KATT = [["a_edu", "Education"], ["a_wlth", "Household wealth"], ["a_age", "Age"], ["a_res", "Residence"], ["a_msg", "Malaria messages, last 6 months"]];
  function know() {
    view.innerHTML = `<div class="ume-ctl"><label for="kreg">Show<select id="kreg">${placeOptions(S.kreg, true)}</select></label><label for="kout">Knowledge measure<select id="kout">${KOUT.map(([k, t]) => `<option value="${k}"${k === S.kout ? " selected" : ""}>${t}</option>`).join("")}</select></label></div>
      <div class="ume-panels">${KATT.map(([a, t]) => `<div class="ume-panel" data-fig="${KOUT.find((k) => k[0] === S.kout)[1]}: women 15-49, ${S.kreg === 0 ? "Uganda" : U.esc(names[S.kreg])}, UMIS 2024"><h3>${t}</h3><div id="k-${a}"></div></div>`).join("")}</div>`;
    const all = attrs.filter((r) => r.group === "women" && r.outcome === S.kout && r.reg === S.kreg);
    const hi = all.reduce((m, r) => Math.max(m, r.ub == null ? (r.b || 0) : r.ub), 0);
    KATT.forEach(([a, t]) => {
      const code = a === "a_wlth" && S.kreg !== 0 ? "a_wlth3" : a;
      const rows = all.filter((r) => r.attr === code).map((r) => ({ ...r, name: r.label }));
      const el = U.$(`k-${a}`);
      if (!rows.length) { el.innerHTML = '<p class="ume-cap">No estimates for this group.</p>'; return; }
      U.dots(el, rows, { title: t, max: hi <= 60 ? 60 : 100, ref: E[S.kout][S.kreg].b, lab: Math.min(120, (el.clientWidth || 280) * 0.44), rh: 22 });
    });
    U.$("kout").addEventListener("change", (e) => { S.kout = e.target.value; know(); });
    U.$("kreg").addEventListener("change", (e) => { S.kreg = Number(e.target.value); know(); });
    const sample = S.kreg === 16 ? "Refugee settlements, a separate sample with its own weights; never pooled with the national sample." : S.kreg === 0 ? "National sample." : "National sample within this subregion, with wealth in three groups.";
    U.$("cap").innerHTML = U.caption(`${sample} Women 15-49, with 95% confidence intervals; the dashed line marks all women shown. When any group in a comparison has fewer than 25 cases, the whole comparison is suppressed; estimates from 25-49 cases appear in parentheses. "Mosquito net" and "insecticide-treated net" answers are combined. Message exposure is associated with knowledge, but this comparison does not show that messages caused it.`);
  }

  const ITEMS = { 505: "People here only get malaria in the rainy season", 506: "A child's fever brings worry it might be malaria",
    507: "Malaria is no problem because it is easily treated", 508: "Only weak children can die from malaria",
    509: "Can sleep under a net all night, many mosquitoes", 510: "Can sleep under a net all night, few mosquitoes",
    511: "Dislike sleeping under a net when it is warm", 512: "Best to start a child's fever with medicine at home",
    513: "Community takes feverish children for prompt care", 514: "People with a net sleep under it every night" };
  const get = (q, r, g) => beliefs.find((b) => b.item === q && b.resp === r && b.reg === g);
  function stack(q, g, label) {
    const a = get(q, "a", g), d = get(q, "d", g), k = get(q, "k", g);
    const tip = `${names[g]}: agree ${U.fmt(a.b, 0)}% (${U.interval(a)}), disagree ${U.fmt(d.b, 0)}%, don't know ${U.fmt(k.b, 0)}%`;
    return `<div class="ume-stack"><span>${label}</span><div data-tip="${U.esc(tip)}"><i style="width:${a.b}%;background:var(--ume-busoga)"></i><i style="width:${d.b}%;background:var(--ume-t2)"></i><i style="width:${k.b}%;background:var(--ume-t3)"></i></div></div>`;
  }
  function beliefView() {
    const pct = (q, r, g) => U.fmt(get(q, r, g).b, 0);
    const numbers = (t, ids) => U.dtable(document.createElement("div"), ["Statement", `${names[S.reg]}: agree`, "Disagree", "Don't know", "Uganda: agree", "Disagree", "Don't know"],
      ids.map((q) => [ITEMS[q], pct(q, "a", S.reg), pct(q, "d", S.reg), pct(q, "k", S.reg), pct(q, "a", 0), pct(q, "d", 0), pct(q, "k", 0)]), `${t}: percent of women, ${names[S.reg]} and Uganda`);
    const block = (t, ids) => `<div class="ume-panel" data-fig="Agreement with malaria statements, ${U.esc(names[S.reg])} and Uganda, UMIS 2024" data-fig-add="#bkey"><h3>${t}</h3>${ids.map((q) => `<div class="ume-item">${ITEMS[q]}</div>${stack(q, S.reg, "Selected")}${stack(q, 0, "Uganda")}`).join("")}${numbers(t, ids)}</div>`;
    view.innerHTML = `<div class="ume-ctl"><label for="breg">Subregion<select id="breg">${Object.keys(names).filter((r) => Number(r) > 0).map((r) => `<option value="${r}"${Number(r) === S.reg ? " selected" : ""}>${names[r]}</option>`).join("")}</select></label></div>
      <div class="ume-panels two-up">${block("Agreeing supports prevention", [506, 509, 510, 513, 514])}${block("Agreeing works against prevention", [505, 507, 508, 511, 512])}</div>
      <div class="ume-key" id="bkey"><span><i style="background:var(--ume-busoga)"></i>Agree</span><span><i style="background:var(--ume-t2)"></i>Disagree</span><span><i style="background:var(--ume-t3)"></i>Don't know</span></div>
      <div class="ume-say"><b>Why two columns:</b> some respondents tend to agree with any statement. Comparing the columns shows whether a subregion holds a favorable view or simply agrees more often.</div>`;
    U.$("breg").addEventListener("change", (e) => { S.reg = Number(e.target.value); beliefView(); });
    U.$("cap").innerHTML = U.caption("Women 15-49, national sample. Hover over a bar, or tap it, for its values and the interval for agreement. Interviewers explain about 14% of the variance in overall agreement. These statements were asked in this form in UMIS 2024 only, so they cannot be compared with UMIS 2018.");
  }

  const DRAW = { profile, know, beliefs: beliefView };
  function draw() {
    U.$("view-tabs").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === S.view)));
    DRAW[S.view]();
    U.setParams({ view: S.view });
  }
  U.$("view-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { S.view = b.dataset.view; draw(); }
  });
  U.onResize(draw);
  draw();
})();
