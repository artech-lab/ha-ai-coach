// Regenerates the README images with demo data (no real measurements).
// Needs the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run screenshots   (CHROME_PATH=/path/to/chrome to use an installed browser)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const { ROOT, CARD, page: html, demoStates, CARDS, CARDS_IT, RESULTS, mount } = require("./demo.cjs");
const OUT = path.join(ROOT, "images");

(async () => {
  const browser = await chromium.launch(Object.assign({ args: ["--mute-audio"] }, process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}));
  /* One card as a PNG; "act" runs in the page before the picture. */
  const shot = async (theme, lang, card, layout, act) => {
    const p = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 470, height: 1200 } });
    p.on("pageerror", (e) => { console.error("PAGE ERROR", e.message); process.exitCode = 1; });
    await p.setContent(html(theme));
    await p.addScriptTag({ content: fs.readFileSync(CARD, "utf8"), type: "module" });
    await p.waitForFunction(() => customElements.get("ai-coach-card"));
    await p.evaluate(mount, { lang, dark: theme === "dark", states: demoStates(), result: RESULTS[lang][card],
      config: Object.assign({}, (lang === "it" ? CARDS_IT : CARDS)[card], { layout }) });
    await p.waitForTimeout(300);
    if (act) await p.evaluate(act);
    await p.waitForTimeout(900);
    /* speaking: far enough to have said the first value */
    if (act === speak) await p.waitForFunction(() => window.card._player.q > 0.25);
    const png = await p.locator("#host").screenshot();
    await p.close();
    return png;
  };
  /* Several cards side by side, with a caption. */
  const sheet = async (file, theme, cards) => {
    const p = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1500, height: 1200 } });
    const figures = cards.map(([png, t]) => `<figure><img src="data:image/png;base64,${png.toString("base64")}"><figcaption>${t}</figcaption></figure>`).join("");
    await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;font-family:Roboto,Inter,"DejaVu Sans",sans-serif;-webkit-font-smoothing:antialiased}
      #c{display:inline-flex;gap:28px;align-items:flex-start;padding:30px 32px 26px;background:${theme === "dark" ? "#111111" : "#fafafa"}}
      figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:10px}
      img{width:430px;display:block}
      figcaption{color:${theme === "dark" ? "#9b9b9b" : "#727272"};font-size:15px;letter-spacing:.2px}
    </style></head><body><div id="c">${figures}</div></body></html>`);
    await p.waitForTimeout(300);
    await p.locator("#c").screenshot({ path: path.join(OUT, file) });
    await p.close();
    console.log("wrote images/" + file);
  };
  const speak = () => window.card.shadowRoot.querySelector(".vplay").click();
  const chart = () => window.card.shadowRoot.querySelector(".vnum").click();
  await Promise.all([
    (async () => sheet("preview.png", "dark", [
      [await shot("dark", "en", "comfort", "voice", speak), "The coach is speaking"],
      [await shot("dark", "en", "comfort", "voice", chart), "The last 24 hours of a value"]
    ]))(),
    (async () => sheet("light-it.png", "light", [
      [await shot("light", "it", "comfort", "voice", speak), "Il coach sta parlando"],
      [await shot("light", "it", "comfort", "voice", chart), "Le ultime 24 ore di un valore"]
    ]))(),
    (async () => sheet("layouts.png", "dark", [
      [await shot("dark", "en", "comfort", "full"), "layout: full"],
      [await shot("dark", "en", "wellbeing", "compact"), "layout: compact"]
    ]))()
  ]);
  await browser.close();
})();
