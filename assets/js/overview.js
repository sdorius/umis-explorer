/* Overview: national summary tiles. */
(async () => {
  "use strict";
  const U = window.UME;
  try {
    const { E, meta } = await U.load(false);
    const tile = (k, t) => `<div class="ume-tile"><b>${U.fmt(E[k][0].b)}%</b><small>${t}</small></div>`;
    U.$("tiles").innerHTML = tile("rdt", "of children 6-59 months test positive by RDT")
      + tile("itnuse", "of people slept under an ITN last night")
      + tile("k_nm3", "of women name 3 or more ways to avoid malaria")
      + tile("msgs", "of women saw or heard malaria messages in the last 6 months");
    U.$("cap").innerHTML = U.caption(`${meta.sample}.`);
  } catch (err) { U.fail(err); }
})();
