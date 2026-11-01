/* Learn: guided exercises. Answers are computed from the site's data files. */
(async () => {
  "use strict";
  const U = window.UME;
  let D, attrs, burden, beliefs, models;
  try {
    [D, attrs, burden, beliefs, models] = await Promise.all([U.load(false), U.json("attributes"), U.json("burden"), U.json("beliefs"), U.json("models")]);
  } catch (err) { U.fail(err); return; }
  const { ind, E, names } = D;
  const f = U.fmt;
  const pct = (k, r) => `${f(E[k][r].b)}% (95% CI ${U.interval(E[k][r])})`;
  const overlap = (k, p, q) => E[k][p].lb <= E[k][q].ub && E[k][q].lb <= E[k][p].ub;
  const fit = (term, model, level) => models.find((m) => m.outcome === "rdt" && m.term === term && m.model === model && m.level === level);
  const orText = (m) => `${f(m.or, 2)} (95% CI ${f(m.lb, 2)}-${f(m.ub, 2)})`;
  const share = (r) => burden.find((b) => b.reg === r);

  /* Design effect, read back from the interval: se is about half the interval over t */
  const rdt = E.rdt[0], se = (rdt.ub - rdt.lb) / (2 * 1.968), srs = 100 * Math.sqrt((rdt.b / 100) * (1 - rdt.b / 100) / rdt.n);
  const deff = (se / srs) ** 2;

  /* Mean share agreeing across each block of statements, counting don't know answers */
  const AGREE = [506, 509, 510, 513, 514], REVERSE = [505, 507, 508, 511, 512];
  const block = (items, r) => items.reduce((s, q) => s + beliefs.find((b) => b.item === q && b.resp === "a" && b.reg === r).b, 0) / items.length;

  const BU = 4, BY = 12, KA = 10, LA = 8, WN = 11;
  const EX = [
    { level: "Beginner", title: "Read a confidence interval", goal: "See why two different numbers may not be a real difference.",
      steps: [`Open <a href="places.html?key=rdt">Places</a> with RDT prevalence selected.`, `Find ${names[BU]} and ${names[BY]} in the ranked list.`, "Compare each dot, then compare the lines around them."],
      question: "Can you say which subregion has more malaria?",
      answer: `${names[BU]} is ${pct("rdt", BU)} and ${names[BY]} is ${pct("rdt", BY)}. The intervals ${overlap("rdt", BU, BY) ? "overlap a great deal, so this survey cannot say which is truly higher" : "do not overlap"}. Ranks can look firmer than they are. Overlap is a rough guide, since a formal test of the difference is more exact.`,
      discuss: "How would you report these two subregions to a policy maker without implying a false ranking?" },
    { level: "Beginner", title: "Rate versus count", goal: "Separate how common malaria is from how many children have it.",
      steps: [`Note the RDT prevalence in ${names[BU]} and ${names[KA]} on <a href="places.html?key=rdt">Places</a>.`, `Find both in the lower chart on <a href="people.html?test=rdt">People</a>.`],
      question: "Which subregion has the higher rate, and which has more positive children?",
      answer: `${names[KA]} has the higher rate: ${f(E.rdt[KA].b)}% vs ${f(E.rdt[BU].b)}%. But ${names[BU]} holds more of Uganda's positive children: ${f(share(BU).s_pos)}% vs ${f(share(KA).s_pos)}%, because it has more children (${f(share(BU).s_kids)}% vs ${f(share(KA).s_kids)}% of the national total).`,
      discuss: "When should a program target the highest rate, and when the largest number of cases?" },
    { level: "Beginner", title: "Why do the three tests disagree?", goal: "Learn what each malaria test detects.",
      steps: [`On <a href="places.html?key=rdt">Places</a>, read the Uganda figure for RDT, microscopy and PCR.`],
      question: "Why would the same children give three different prevalence figures?",
      answer: `RDT ${f(E.rdt[0].b)}%, microscopy ${f(E.mic[0].b)}%, PCR ${f(E.pcr[0].b)}%. An RDT detects a parasite protein that can remain after an infection is cleared. Microscopy needs parasites a technician can see, so it misses low-density infections. PCR detects parasite DNA and finds low-density infections. Each answers a slightly different question.`,
      discuss: "Which test would you choose to track trends, and why does it matter that every comparison uses the same one?" },
    { level: "Intermediate", title: "Why cluster samples need wider intervals", goal: "Estimate a design effect by hand.",
      steps: [`Take the national RDT estimate: ${f(rdt.b)}%, interval ${U.interval(rdt)}, ${Number(rdt.n).toLocaleString("en-US")} children.`, "Estimate the standard error as the interval width divided by about 3.94.", "Compute the standard error a simple random sample would give: the square root of p(1-p)/n.", "Square the ratio of the two."],
      question: "How much does the cluster design inflate the variance?",
      answer: `The survey standard error is about ${f(se, 2)} points, and a simple random sample would give about ${f(srs, 2)}. The design effect is about ${f(deff)}. Children in one cluster share mosquitoes and interventions, so each adds less new information. These ${Number(rdt.n).toLocaleString("en-US")} children carry about the precision of ${Number(Math.round(rdt.n / deff / 10) * 10).toLocaleString("en-US")} independent ones.`,
      discuss: "Would you expect the design effect to be larger for malaria or for a child's sex? Why?" },
    { level: "Intermediate", title: "Compare two survey rounds", goal: "Judge whether a change is large enough to trust.",
      steps: [`Open <a href="places.html?key=rdt18&reg=${LA}">Places</a> and switch between UMIS 2018 and UMIS 2024.`, `Follow ${names[LA]} and ${names[WN]}.`],
      question: "Which changes can you trust, and what else could explain them?",
      answer: `${names[LA]} went from ${pct("rdt18", LA)} to ${pct("rdt", LA)}. ${names[WN]} went from ${pct("rdt18", WN)} to ${pct("rdt", WN)}. Uganda went from ${pct("rdt18", 0)} to ${pct("rdt", 0)}, with intervals that overlap. Malaria is seasonal, so a change can reflect when fieldwork took place in each area as well as real change. The rounds also sampled different clusters.`,
      discuss: "What other information would you want before calling this a trend?" },
    { level: "Intermediate", title: "Separate belief from yes-saying", goal: "See why agree or disagree questions need care.",
      steps: [`Open <a href="kap.html?view=beliefs">KAP, Beliefs and norms</a>.`, `Compare the two columns for ${names[BU]} and ${names[BY]}. Agreeing is favorable on the left and unfavorable on the right.`],
      question: "If people agreed with every statement, what would the two columns look like?",
      answer: `Both columns would show high agreement. Averaged over statements and counting don't know answers, agreement is ${f(block(AGREE, BU), 0)}% on the left and ${f(block(REVERSE, BU), 0)}% on the right in ${names[BU]}; ${f(block(AGREE, BY), 0)}% and ${f(block(REVERSE, BY), 0)}% in ${names[BY]}; and ${f(block(AGREE, 0), 0)}% and ${f(block(REVERSE, 0), 0)}% in Uganda. Reading the left column alone would suggest ${names[BY]} is more favorable. The right column shows much of that is agreeing with everything.`,
      discuss: "How would you design a question to reduce yes-saying?" },
    { level: "Advanced", title: "Spot confounding", goal: "See how a raw comparison changes as confounders enter a model.",
      steps: [`Open <a href="people.html?test=rdt">People</a> and read the net panel.`, "Scroll to the adjusted section and follow the four rows from raw to full model."],
      question: "Why do children under nets look no better off in the raw data?",
      answer: `The odds ratio goes from ${orText(fit("a_itn", "raw", 1))} raw to ${orText(fit("a_itn", "m4", 1))} in the full model. Nets go to high-malaria areas, and those areas raise infection whatever a child sleeps under. Adjustment removes the excess, but the interval still includes 1. A one-time survey also cannot place net use before infection, which is why trials are the evidence on whether nets work.`,
      discuss: "Name a confounder this model cannot include. How would it bias the result?" },
    { level: "Advanced", title: "When a gradient disappears", goal: "See how one explanation can absorb another.",
      steps: [`On <a href="people.html?test=rdt">People</a>, read the housing panel near the top.`, "Find the housing chart in the adjusted section and compare the open and filled dots."],
      question: "Does better housing protect children from malaria?",
      answer: `Raw, unfinished housing has an odds ratio of ${f(fit("a_hou", "raw", 3).or, 2)}. In the full model it is ${orText(fit("a_hou", "m4", 3))}. Most of the raw gap reflects wealth and place. This does not show that housing is irrelevant: the survey records floor, wall and roof materials, not eaves or window screens, and wealth may include housing quality.`,
      discuss: "How would you test the housing question with a better measure?" }
  ];

  const LEVELS = ["All", "Beginner", "Intermediate", "Advanced"];
  const S = { level: "All" };
  U.$("level").innerHTML = LEVELS.map((l) => `<button type="button" data-level="${l}">${l}</button>`).join("");

  function draw() {
    U.$("level").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.level === S.level)));
    U.$("exercises").innerHTML = EX.filter((e) => S.level === "All" || e.level === S.level).map((e) => `<article class="ume-insight">
      <div class="ume-tags">${e.level}</div><h2>${e.title}</h2><p>${e.goal}</p>
      <ol>${e.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
      <p><b>Question:</b> ${e.question}</p>
      <details class="ume-details"><summary>Check your answer</summary><p>${U.esc(e.answer)}</p><p><b>To discuss:</b> ${U.esc(e.discuss)}</p></details>
    </article>`).join("");
  }
  U.$("level").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { S.level = b.dataset.level; draw(); }
  });

  /* Downloads: the site's own aggregate estimates as CSV */
  const cell = (v) => (v == null ? "" : /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
  const toCsv = (rows, cols) => [cols.join(",")].concat(rows.map((r) => cols.map((c) => cell(r[c])).join(","))).join("\n");
  const LAB = Object.fromEntries(ind.map((i) => [i.key, i]));
  const allEst = Object.values(E).flatMap((byReg) => Object.values(byReg)).map((e) => ({
    indicator: LAB[e.key].lab, round: LAB[e.key].round, place: names[e.reg], estimate: e.b, ci_low: e.lb, ci_high: e.ub, unweighted_n: e.n, flag: e.flag }));
  const FILES = [
    ["Indicators by place", "umis_indicators.csv", () => toCsv(allEst, ["indicator", "round", "place", "estimate", "ci_low", "ci_high", "unweighted_n", "flag"])],
    ["Estimates by attribute", "umis_attributes.csv", () => toCsv(attrs.map((a) => ({ ...a, place: a.reg === 0 ? "Uganda" : names[a.reg] })), ["group", "outcome", "attr", "label", "place", "b", "lb", "ub", "n", "flag"])],
    ["Model odds ratios", "umis_models.csv", () => toCsv(models, ["outcome", "model", "term", "level", "or", "lb", "ub", "n"])],
    ["Indicator definitions", "umis_definitions.csv", () => toCsv(ind, ["key", "lab", "dom", "round", "denominator", "file"])]
  ];
  U.$("downloads").innerHTML = FILES.map((d, i) => `<button type="button" class="ume-btn" data-file="${i}">${d[0]} (CSV)</button>`).join("");
  U.$("downloads").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const [, name, make] = FILES[Number(b.dataset.file)];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([make()], { type: "text/csv" }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  U.$("cap").innerHTML = U.caption("Answers are computed from the same checked estimates as the rest of the site. The design effect is read back from the published interval, so it is approximate. Agreement averages count don't know answers, so they differ slightly from person-level measures of yes-saying.", "UMIS 2018 and UMIS 2024.");
  draw();
})();
