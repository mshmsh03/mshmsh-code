// Tests for the guides: facts a model trained before 2026 gets wrong, which the guides must carry
// with their date (browser support, WCAG 2.2 by name, the European Accessibility Act, number
// fields, dark mode, right-to-left mirroring, platform design languages). A guide that loses one
// fails here. Run from the repo root: node skills/mshmsh-code/scripts/tests/guides.test.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const skill = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (file) => fs.readFileSync(path.join(skill, "references", file), "utf8");

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures++;
};
// A section: from its heading to the next heading of the same level.
const section = (text, heading) => {
  const start = text.indexOf(heading);
  if (start < 0) return "";
  const level = heading.match(/^#+/)[0];
  const next = text.slice(start + heading.length).search(new RegExp(`\\n${level} `));
  return next < 0 ? text.slice(start) : text.slice(start, start + heading.length + next);
};

const web = read("platforms/web.md");
const css = section(web, "## 14. New CSS");
check(css && /checked on 2026-12-19/i.test(css) && /webstatus\.dev/.test(css), "web.md §14: new CSS by browser support, with the date it was checked and where to check again");
check(/animation-timeline/.test(css) && /@supports/.test(css) && /visible state/.test(css), "web.md §14: a scroll reveal keeps the visible state as the default and puts the effect in @supports");
check(/interpolate-size/.test(css) && /grid-template-rows/.test(css), "web.md §14: Chrome-only height animation, with the grid fallback");
check(/anchor/.test(css) && /Firefox 162/.test(css), "web.md §14: anchor positioning and cross-document view transitions arrived in Firefox 162");
check(/2\.4\.11/.test(web) && /2\.5\.7/.test(web) && /3\.3\.7/.test(web) && /3\.3\.8/.test(web), "web.md: WCAG 2.2's new criteria named, so specs and audits can cite them");
check(/APCA/.test(web) && /WCAG 3/.test(web), "web.md: WCAG 3 is a draft and APCA isn't the legal test");
check(/cookie bar/.test(section(web, "## 2. Focus")), "web.md §2: every fixed bar, not only the header, keeps clear of the focused control");
check(/type="number"/.test(section(web, "## 1. Forms")) && /inputmode="decimal"/.test(web), "web.md §1: no type=\"number\" for phones, prices and codes");
check(/novalidate/.test(web) && /submit only/i.test(web), "web.md §1: when to validate is offered as a choice, with the browser's bubbles off");
check(/full-page load/.test(section(web, "## 3. Every")), "web.md §3: skeletons only for a full-page load");
check(/aria-sort/.test(web) && /<caption>/.test(web), "web.md: a table stays a table on phones and sorts accessibly");
check(/light-dark\(/.test(web) && /raised layer[^\n]*lighter/.test(web) && /forced-colors/.test(web), "web.md §4: a dark-mode recipe (light-dark(), raised surfaces lighter, forced colours)");
{
  const cwv = section(web, "## 7. Core Web Vitals");
  check(/size-adjust[^\n]*Safari 17/.test(cwv) && /ascent-override[^\n]*27\.3/.test(cwv) && !/ignored these until 27\.3/.test(cwv),
    "web.md §7: Safari has applied size-adjust since 17; only ascent-override and the other metric overrides waited for 27.3");
}
check(/Vazirmatn/.test(web) && /162 KB/.test(web), "web.md §8: a Sorani font has its own budget, with measured sizes");
{
  const own = web.match(/\*\*Self-hosting a Kurdish or Arabic font\*\*[^\n]*(\n {4}[^\n]*)*/)?.[0] ?? "";
  check(/pyftsubset/.test(own) && /U\+0600-06FF/.test(own) && /U\+200C/.test(own), "web.md §8: how to cut a self-hosted Kurdish font down to the letters a site uses (keeping the joiners)");
  check(/108 KB to 68 KB/.test(own) && /HarfBuzz/.test(own) && /2026-12-19/.test(own), "web.md §8: what the cut saves, measured, and that the text shapes the same after it");
  check(/U\+FB50-FDFF/.test(own) && /leave out/i.test(own) && /default feature/i.test(own), "web.md §8: the presentation-form blocks cost bytes for nothing, and the default features keep the joins");
}

const discovery = read("build/discovery-and-specs.md");
check(/European Accessibility Act/.test(discovery) && /EN 301 549/.test(discovery), "discovery-and-specs.md: the EU question and its standard");

const visual = read("concerns/visual-design-and-ux-writing.md");
check(/glass/i.test(section(visual, "## 3. Check the plan")) && /navigation/.test(section(visual, "## 3. Check the plan")), "visual-design-and-ux-writing.md §3: glass on content is a default, and it belongs to navigation");
check(/two-line rows/.test(visual) && /table semantics|real `<table>`/.test(section(visual, "## 9. Screens")), "visual-design-and-ux-writing.md §9: phone tables keep their table semantics");

const rtl = read("concerns/localization-and-rtl.md");
const rtlWeb = section(rtl, "## 6. Right-to-left on the web");
check(/progress bars/.test(rtlWeb) && /clocks/.test(rtlWeb) && /media controls/.test(rtlWeb), "localization-and-rtl.md §6: what mirrors (progress, sliders) and what doesn't (clocks, media controls)");
check(/back points right/.test(rtlWeb) && /never mirror an icon already drawn/i.test(rtlWeb), "localization-and-rtl.md §6: in RTL back points right; draw the left-to-right icon and mirror it once (a test build flipped an arrow twice)");
check(/three lines/.test(rtlWeb) && /dirname/.test(rtlWeb), "localization-and-rtl.md §6: a paragraph aligns by its own language; dir=auto and dirname on fields");
check(/Kurmanji/.test(rtl), "localization-and-rtl.md: `ku` is Kurmanji in Latin letters, Sorani is `ckb`");
{
  const sizes = rtl.match(/How much larger depends on the Kurdish face[^\n]*/)?.[0] ?? "";
  check(/Kufi[^\n]*1\.0/.test(sizes) && /Naskh[^\n]*1\.2/.test(sizes) && /2026-12-19/.test(sizes), "localization-and-rtl.md: how much larger Sorani is set depends on the face, measured (Kufi about 1.0x, Naskh about 1.25x)");
  check(/size-adjust/.test(sizes) && /unicode-range/.test(sizes) && /Safari 17/.test(sizes), "localization-and-rtl.md: set the Kurdish size once with size-adjust on its @font-face");
}

const mobile = read("platforms/mobile.md");
check(/haptic/i.test(mobile) && /reject/.test(section(mobile, "## 3. Permissions")), "mobile.md §3: haptics by meaning, and the pre-permission screens Apple rejects");

const conventions = read("concerns/platform-conventions.md");
check(/material-web/.test(conventions) && /maintenance/.test(conventions), "platform-conventions.md: Material Web is frozen, no official Expressive on the web");
check(/navigation layer/.test(conventions) && /Reduce Transparency/.test(conventions), "platform-conventions.md: Liquid Glass belongs to the navigation layer");

const scenes = read("platforms/web-scenes.md");
check(/animation-timeline/.test(scenes), "web-scenes.md: native scroll-driven animations for the simple cases");
check(/data-fill|fill-in/.test(section(scenes, "## 10. Check it")) && /\baxe\b/.test(section(scenes, "## 10. Check it")), "web-scenes.md §10: what the check says about the fill-in sentence's unlit words");

if (failures) {
  console.log(`\n${failures} check${failures === 1 ? "" : "s"} failed`);
  process.exit(1);
}
console.log("\nAll guide checks pass.");
