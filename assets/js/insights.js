/* Insights: patterns computed from the site's data files, so no figure is typed by hand.
   Evidence labels: "Strong" means intervals separate; "Suggestive" means direction only;
   "Caution" means the comparison cannot support a causal reading. */
(async () => {
  "use strict";
  const U = window.UME;
  let D, attrs, burden, models;
  try {
    [D, attrs, burden, models] = await Promise.all([U.load(false), U.json("attributes"), U.json("burden"), U.json("models")]);
  } catch (err) { U.fail(err); return; }
  const fit = (term, model, level) => models.find((m) => m.outcome === "rdt" && m.term === term && m.model === model && m.level === level);
  const orText = (m) => `${U.fmt(m.or, 2)} (${U.fmt(m.lb, 2)}-${U.fmt(m.ub, 2)})`;
  const { E, names } = D;
  const REGS = Array.from({ length: 15 }, (_, i) => i + 1);
  const f = U.fmt;
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const b = (k, r) => E[k][r].b;
  const attr = (out, a, level, reg = 0) => attrs.find((x) => x.outcome === out && x.attr === a && x.level === level && x.reg === reg);
  const apart = (x, y) => x && y && x.lb != null && y.lb != null && (x.ub < y.lb || y.ub < x.lb);
  function corr(x, y) {
    const n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
    let c = 0, vx = 0, vy = 0;
    x.forEach((v, i) => { c += (v - mx) * (y[i] - my); vx += (v - mx) ** 2; vy += (y[i] - my) ** 2; });
    return c / Math.sqrt(vx * vy);
  }

  /* Burden: the four subregions whose share of positives most exceeds their share of children */
  const top = burden.slice().sort((p, q) => (q.s_pos - q.s_kids) - (p.s_pos - p.s_kids)).slice(0, 4);
  const kids = top.reduce((s, r) => s + r.s_kids, 0), pos = top.reduce((s, r) => s + r.s_pos, 0);

  /* Change since UMIS 2018: subregions whose intervals do not overlap */
  const moved = REGS.filter((r) => apart(E.rdt[r], E.rdt18[r])).sort((p, q) => (b("rdt", q) - b("rdt18", q)) - (b("rdt", p) - b("rdt18", p)));
  const up = moved.find((r) => b("rdt", r) > b("rdt18", r)), down = moved.slice().reverse().find((r) => b("rdt", r) < b("rdt18", r));

  /* Supply and use */
  const lowAcc = REGS.slice().sort((p, q) => b("acc", p) - b("acc", q)).slice(0, 2);
  const ratio = (r) => b("itnuse", r) / b("acc", r);
  const lowRatio = REGS.slice().sort((p, q) => ratio(p) - ratio(q))[0];

  /* Within-subregion patterns */
  const both = REGS.filter((r) => { const p = attr("rdt", "a_wlth3", 1, r), q = attr("rdt", "a_wlth3", 3, r); return p && q && p.b != null && q.b != null; });
  const richerLow = both.filter((r) => attr("rdt", "a_wlth3", 3, r).b < attr("rdt", "a_wlth3", 1, r).b);
  const wealthApart = both.filter((r) => apart(attr("rdt", "a_wlth3", 1, r), attr("rdt", "a_wlth3", 3, r)));
  const itnLow = REGS.filter((r) => attr("rdt", "a_itn", 1, r).b < attr("rdt", "a_itn", 0, r).b);
  const itnApart = REGS.filter((r) => apart(attr("rdt", "a_itn", 1, r), attr("rdt", "a_itn", 0, r)));

  const poor = attr("rdt", "a_wlth", 1), rich = attr("rdt", "a_wlth", 5);
  const rate = Math.round(poor.b / rich.b);

  const CARDS = [
    { aud: ["Policy", "Public"], strength: "Strong", title: `Four subregions hold ${f(pos, 0)}% of children testing positive`,
      big: `${f(kids)}% of children, ${f(pos)}% of positives`,
      text: `${list(top.map((r) => names[r.reg]))} have ${f(kids)}% of children 6-59 months and ${f(pos)}% of those testing positive by RDT. The largest gap is ${names[top[0].reg]}: ${f(top[0].s_kids)}% of children and ${f(top[0].s_pos)}% of positives.`,
      next: "Compare each subregion's share of cases with its share of program resources.",
      link: [`people.html?test=rdt&reg=${top[0].reg}`, "See People"] },
    { aud: ["Policy", "Students"], strength: "Strong, with a season caution", title: "The national change since 2018 hides large opposite shifts",
      big: `${names[up]} ${f(b("rdt18", up), 0)}% to ${f(b("rdt", up), 0)}%; ${names[down]} ${f(b("rdt18", down), 0)}% to ${f(b("rdt", down), 0)}%`,
      text: `Nationally, RDT prevalence went from ${f(b("rdt18", 0))}% (${U.interval(E.rdt18[0])}) to ${f(b("rdt", 0))}% (${U.interval(E.rdt[0])}), and those intervals overlap. Only ${moved.length} of 15 subregions moved far enough for their intervals to separate: ${list(moved.map((r) => names[r]))}.`,
      next: "Check fieldwork timing and program history in these subregions before reading this as a real trend.",
      link: [`places.html?key=rdt18&reg=${up}`, "See Places"] },
    { aud: ["Policy", "Extension"], strength: "Suggestive", title: `In ${list(lowAcc.map((r) => names[r]))} the gap looks like supply`,
      big: `Access ${f(b("acc", lowAcc[0]), 0)}% and ${f(b("acc", lowAcc[1]), 0)}%`,
      text: `These subregions have the lowest ITN access, yet use:access ratios of ${f(ratio(lowAcc[0]), 2)} and ${f(ratio(lowAcc[1]), 2)}, so people with access mostly use their nets. ${names[lowRatio]} has the lowest ratio, at ${f(ratio(lowRatio), 2)}, where the gap leans more toward behavior. The national ratio is ${f(ratio(0), 2)}.`,
      next: "Pair net supply in low-access areas with behavior messaging where the ratio is lowest.",
      link: [`places.html?key=acc&reg=${lowAcc[0]}`, "See Places"] },
    { aud: ["Students", "Policy"], strength: "Strong nationally and after adjustment; suggestive within subregions", title: "Malaria falls steeply with household wealth",
      big: `${f(poor.b)}% vs ${f(rich.b)}%`,
      text: `Children in the poorest fifth test positive at about ${rate} times the rate of the richest. Wealth and place overlap, but the pattern is not only about place: within subregions, children in richer households test positive less often in ${richerLow.length} of ${both.length} with both groups, and the intervals separate in ${wealthApart.length}. In the adjusted model the richest fifth keeps an odds ratio of ${orText(fit("a_wlth", "m4", 5))} against the poorest. Housing does not hold up: unfinished housing goes from ${U.fmt(fit("a_hou", "raw", 3).or, 2)} raw to ${orText(fit("a_hou", "m4", 3))}.`,
      next: "Ask what wealth stands for here, such as treatment access or net quality, since housing materials alone do not explain it.",
      link: [`people.html?test=rdt&reg=${wealthApart[0] || 8}`, "See People"] },
    { aud: ["Students"], strength: "Caution, associations from one survey", title: "This survey cannot show whether nets or spraying work",
      big: `${f(attr("rdt", "a_itn", 1).b)}% with an ITN, ${f(attr("rdt", "a_itn", 0).b)}% without`,
      text: `Nationally, children who slept under an ITN test positive about as often as those who did not. Sprayed and unsprayed dwellings match too, at ${f(attr("rdt", "a_irs", 1).b)}% and ${f(attr("rdt", "a_irs", 0).b)}%. Within subregions the ITN group is lower in ${itnLow.length} of 15, and the intervals separate in ${itnApart.length || "none"}. After adjustment the odds ratios are ${orText(fit("a_itn", "m4", 1))} for nets and ${orText(fit("a_irs", "m4", 1))} for spraying${[fit("a_itn", "m4", 1), fit("a_irs", "m4", 1)].every((m) => m.lb <= 1 && m.ub >= 1) ? ", and both intervals include 1" : ""}.`,
      next: "Use this as a lesson in confounding and in what a cross-sectional survey can show. Trials, not this survey, are the evidence on whether nets work.",
      link: ["people.html?test=rdt", "See People"] },
    { aud: ["Extension", "Public"], strength: "Strong", title: "Nearly everyone names nets, and few name much else",
      big: `${f(b("k_net", 0))}% vs ${f(b("k_nm3", 0))}%`,
      text: `${f(b("k_net", 0))}% of women name nets, but ${f(b("k_nm3", 0))}% name three or more ways to avoid malaria and ${f(b("k_med", 0))}% name medicine or prompt treatment. These are answers women gave unprompted, so they show what comes to mind, not everything women know.`,
      next: "Build on what people already know about nets, and add the methods they leave out.",
      link: ["kap.html?view=know", "See KAP"] },
    { aud: ["Policy", "Extension"], strength: "Suggestive, from 15 places", title: "Messages and knowledge do not track burden",
      big: `r = ${f(corr(REGS.map((r) => b("rdt", r)), REGS.map((r) => b("msgs", r))), 2)} and ${f(corr(REGS.map((r) => b("rdt", r)), REGS.map((r) => b("k_nm3", r))), 2)}`,
      text: `Across 15 subregions, RDT prevalence is essentially unrelated to the share of women hearing malaria messages or naming three or more methods. ${f(b("msgs", 0))}% of women heard messages in the last 6 months.`,
      next: "Review whether communication reaches high-burden areas first.",
      link: ["kap.html?view=profile", "See KAP"] },
    { aud: ["Policy", "Extension"], strength: "Strong on nets; wide on infection", title: "In refugee settlements the net gap is about supply",
      big: `Access ${f(b("acc", 16), 0)}%, Uganda ${f(b("acc", 0), 0)}%`,
      text: `ITN access is ${f(b("acc", 16))}% (${U.interval(E.acc[16])}) and use is ${f(b("itnuse", 16))}%, a use:access ratio of ${f(ratio(16), 2)}. Infection is measured less precisely: ${f(b("rdt", 16))}% by RDT, with an interval of ${U.interval(E.rdt[16])}. This is a separate sample of about 20 clusters.`,
      next: "Raise net access with the agencies serving these settlements.",
      link: ["profile.html?reg=16", "See Profile"] }
  ];

  const AUD = ["All", "Public", "Extension", "Policy", "Students"];
  const start = U.param("for");
  const S = { aud: AUD.includes(start) ? start : "All" };
  U.$("audience").innerHTML = AUD.map((a) => `<button type="button" data-aud="${a}">${a}</button>`).join("");

  function draw() {
    U.$("audience").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.aud === S.aud)));
    U.$("cards").innerHTML = CARDS.filter((c) => S.aud === "All" || c.aud.includes(S.aud)).map((c) => `<article class="ume-insight">
      <div class="ume-tags">${c.aud.join(" · ")}</div>
      <h2>${U.esc(c.title)}</h2>
      <div class="ume-big">${U.esc(c.big)}</div>
      <p>${U.esc(c.text)}</p>
      <p><b>Evidence:</b> ${U.esc(c.strength)}</p>
      <p class="grow"><b>For discussion:</b> ${U.esc(c.next)}</p>
      <a href="${c.link[0]}">${c.link[1]}</a></article>`).join("");
    U.$("cap").innerHTML = U.caption("Estimates are unadjusted unless stated; adjusted odds ratios come from the models on the People page and are shown with 95% intervals for RDT. Strong means intervals separate or the gap is large relative to its interval; suggestive means the direction holds but intervals overlap or the comparison rests on few places. RDT = rapid diagnostic test; use:access ratio = ITN use divided by ITN access. National figures exclude refugee settlements.", "UMIS 2018 and UMIS 2024.");
    U.setParams({ for: S.aud === "All" ? null : S.aud });
  }
  U.$("audience").addEventListener("click", (e) => {
    const x = e.target.closest("button");
    if (x) { S.aud = x.dataset.aud; draw(); }
  });
  draw();
})();
