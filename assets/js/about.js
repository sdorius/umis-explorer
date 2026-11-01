/* About: build record and indicator list, read from the pipeline's metadata. */
(async () => {
  "use strict";
  const U = window.UME;
  try {
    const { ind, meta } = await U.load(false);
    const zero = meta.boundary_rows === 1 ? "1 estimate" : `${meta.boundary_rows} estimates`;
    U.$("build").textContent = `Built ${meta.built} with ${meta.r} and survey ${meta.survey_pkg}. The build stops unless every estimate matches the Stata reference file. ${meta.validated_rows.toLocaleString("en-US")} estimates passed, covering ${meta.indicators} indicators plus the attribute, subregion, refugee, burden and belief tables, with a largest difference of ${meta.max_diff} percentage points. ${zero} at exactly 0% or 100% were compared on value and case count only. National belief shares were compared on the estimate only.`;
    U.$("table").innerHTML = `<table class="ume-t"><tr><th>Domain</th><th>Indicator</th><th>Denominator</th><th>Recode</th></tr>${
      ind.filter((i) => i.round === 2024).map((i) => `<tr><td>${U.esc(i.dom)}</td><td>${U.esc(i.lab)}</td><td>${U.esc(i.denominator)}</td><td>${i.file}</td></tr>`).join("")}</table>`;
  } catch (err) { U.fail(err); }
})();
