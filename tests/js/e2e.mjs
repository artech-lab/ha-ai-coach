// The voice layout in a real browser, with a simulated Home Assistant and invented data.
// Requires the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run test:e2e   (CHROME_PATH=/path/to/chrome to use an installed browser,
// SHOTS=folder to keep a picture of every case)
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { CARD, page: html, demoStates, RESULTS, link, mount } = require("../../scripts/demo.cjs");
const SRC = readFileSync(CARD, "utf8");
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const CO2 = "sensor.living_room_co2", TEMP = "sensor.home_temperature", RH = "sensor.home_humidity";
const BASE = { ago: 18, score: 64, confidence: 8 };
const cut = (s, n) => s.repeat(Math.ceil(n / s.length)).slice(0, n - 1) + ".";
const make = (texts, numbers) => ({ ...BASE, summary: texts[0], tips: texts.slice(1), links: texts.map((t, i) => link(t, ...(numbers[i] || []))) });
const LONG_S = cut("Living room CO2 is at 1180 ppm, well above the limit, while the other rooms are fine and stable since the morning. ", 220);
const LONG_T = cut("Air: 1180 ppm in the living room. Open two windows on opposite sides for ten minutes, then again after dinner and before going to bed. ", 250);
const n1180 = ["1180 ppm", CO2, 1180, ["max", 1000]];
const RES = {
  long: make([LONG_S, LONG_T, LONG_T, LONG_T, LONG_T, LONG_T], Array(6).fill([n1180])),
  plain: make(["All quiet, nothing to fix.", "Rest: carry on like this."], []),
  only: make(["All quiet, nothing to fix."], []),
  twins: make(["CO2 at 1180 ppm now, it was 1180 ppm an hour ago too."], [[n1180]]),
  short: make(["CO2 1180 ppm.", "Air: 24.6 °C."], [[n1180], [["24.6 °C", TEMP, 24.6]]])
};
{
  const t = RES.twins.summary, at = t.lastIndexOf("1180 ppm");
  RES.twins.links[0].push({ start: at, end: at + 8, entity_id: CO2, value: 1180, limit: ["max", 1000] });
}
/* what the voice reads for RES.short.summary */
const SAID = "CO2 1180 parts per million.";
const states = () => ({ ...demoStates(), "media_player.kitchen": { state: "idle", attributes: { friendly_name: "Kitchen" } } });

const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ["--mute-audio"] });
const tests = [];
const test = (name, opts, run) => tests.push({ name, opts, run });

async function one({ name, opts, run }) {
  const p = await browser.newPage({ viewport: { width: 480, height: 1100 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
  try {
    const o = { lang: "en", dark: true, width: 430, config: { name: "Comfort", icon: "mdi:home-thermometer", color: "light-blue" }, result: RESULTS.en.comfort, states: states(), ...opts };
    await p.setContent(html(o.dark ? "dark" : "light", o.width));
    await p.addScriptTag({ content: SRC, type: "module" });
    await p.waitForFunction(() => customElements.get("ai-coach-card"));
    await p.evaluate(mount, o);
    await p.waitForTimeout(150);
    const q = (s) => p.locator("ai-coach-card, ai-coach-lite-card").locator(s);
    const x = {
      p, q, o,
      text: (s) => q(s).textContent(),
      js: (f, a) => p.evaluate(f, a),
      shot: async (n) => { if (SHOTS) { await p.waitForTimeout(700); await p.locator("#host").screenshot({ path: path.join(SHOTS, n + ".png") }); } },
      speaking: () => p.waitForFunction(() => window.card._player && window.card._player.on, null, { timeout: 5000 }),
      calls: (c) => p.evaluate((n) => window.ha.log.services.filter((s) => s.call === n).length, c),
      height: () => p.evaluate(() => window.card.shadowRoot.querySelector("ha-card").offsetHeight)
    };
    await run(x);
    assert.deepEqual(errors, [], "no errors in the console");
    const wide = await p.evaluate(() => { const c = window.card.shadowRoot.querySelector("ha-card"); return c.scrollWidth - c.clientWidth; });
    assert.ok(wide <= 0, "nothing sticks out of the card");
    console.log("ok   " + name);
    return true;
  } catch (e) {
    console.error("FAIL " + name + "\n     " + String(e.stack || e).split("\n").slice(0, 6).join("\n     "));
    return false;
  } finally { await p.close(); }
}

for (const lang of ["en", "it"]) for (const dark of [true, false]) for (const width of [430, 300]) {
  const id = [lang, dark ? "dark" : "light", width].join("-");
  test("normal " + id, { lang, dark, width, result: RESULTS[lang].comfort }, async (x) => {
    assert.equal(await x.q(".vmsg").first().locator(".vnum").count(), 3);
    assert.equal(await x.q(".vnum.warn").first().textContent(), lang === "it" ? "1.180 ppm" : "1,180 ppm");
    assert.match(await x.text("#sub"), lang === "it" ? /^Analisi AI · 18 min(\.)? fa$/ : /^AI analysis · 18 min\. ago$/);
    assert.equal(await x.text(".vnav span"), lang === "it" ? "Sintesi, poi 3 consigli" : "Summary, then 3 tips");
    const h = await x.height();
    await x.shot("normal-" + id);
    await x.q(".vnext").click();
    assert.equal(await x.text(".vnav span"), lang === "it" ? "Consiglio 1 di 3" : "Tip 1 of 3");
    assert.equal(await x.height(), h, "same height for every message");
    await x.shot("tip-" + id);
    assert.equal(await x.js(() => window.ha.log.services.length + window.ha.log.api.length), 0, "silent until a tap");
    for (const s of [".vplay", ".vprev", ".vnext", "#refresh", "#vscore"]) {
      const b = await x.q(s).boundingBox();
      assert.ok(b.width >= 44 && b.height >= 44, s + " is at least 44 px");
      assert.ok(await x.q(s).getAttribute("aria-label"), s + " has a label");
    }
  });
}
for (const width of [430, 300]) test("long texts " + width, { width, dark: false, result: RES.long }, async (x) => {
  assert.equal(await x.q(".vtrk > span").count(), 5 + 1);
  const h = await x.height();
  await x.shot("long-" + width);
  for (let i = 0; i < 5; i++) await x.q(".vnext").click();
  assert.equal(await x.text(".vnav span"), "Tip 5 of 5");
  assert.ok(await x.q(".vnext").isDisabled());
  assert.equal(await x.height(), h);
});
test("no linked number", { result: RES.plain }, async (x) => {
  assert.equal(await x.q(".vnum").count(), 0);
  assert.equal(await x.text(".vnav span"), "Summary, then 1 tip");
  await x.shot("no-numbers");
});
test("only the summary", { result: RES.only }, async (x) => {
  assert.ok(await x.q(".vnav").isHidden() && await x.q(".vtrk").isHidden() && await x.q(".vplay").isVisible());
  await x.shot("only-summary");
});
test("result of 1.x without links, no score", { result: { ...RES.long, links: undefined, score: null } }, async (x) => {
  assert.equal(await x.q(".vnum").count(), 0);
  assert.ok(await x.q("#vscore").isHidden() && await x.q(".vplay").isVisible());
});
test("chart: two numbers of one sensor, bars, one request", { result: RES.twins }, async (x) => {
  const pill = x.q(".vnum");
  await pill.nth(1).click();
  assert.deepEqual([await pill.nth(0).getAttribute("aria-pressed"), await pill.nth(1).getAttribute("aria-pressed")], ["false", "true"]);
  assert.equal(await x.text(".v1"), "Living room CO2");
  assert.equal(await x.text(".v2"), "Last 24 hours, limit 1,000");
  assert.match(await x.q(".vbars").getAttribute("aria-label"), /^Living room CO2, last 24 hours: from [\d,]+ ppm to 1,1\d\d ppm$/);
  const box = await x.q(".vbars").boundingBox();
  await x.p.mouse.move(box.x + box.width / 2, box.y + 40);
  assert.match(await x.text(".v1"), /^[\d,]+ ppm$/);
  assert.match(await x.text(".v2"), /^\d\d:\d\d$/);
  await x.shot("chart-finger");
  await x.p.mouse.move(box.x + box.width - 2, box.y + 40);
  assert.equal(await x.text(".v2"), "now");
  await pill.nth(0).click(); await pill.nth(0).click();
  assert.equal(await x.text(".v1"), "Message from the coach");
  const hist = await x.js(() => window.ha.log.ws.filter((m) => m.type.startsWith("history")));
  assert.equal(hist.length, 1);
  assert.deepEqual(hist[0].entity_ids, [CO2]);
  /* a new state of Home Assistant neither rebuilds the text nor closes the chart */
  await pill.nth(1).click();
  await x.js(() => { window.keep = window.card.shadowRoot.querySelector(".vmsg"); window.ha.push(); });
  assert.ok(await x.js(() => window.keep === window.card.shadowRoot.querySelector(".vmsg") && window.card._player.sel !== null));
});
for (const history of ["none", "error"]) test("sensor without history: " + history, { result: RES.twins, history }, async (x) => {
  await x.q(".vnum").first().click();
  assert.equal(await x.text(".v2"), "No history in the last 24 hours");
  await x.shot("no-history-" + history);
});
test("sensor that no longer exists", { result: RES.twins, states: (() => { const s = states(); delete s[CO2]; return s; })() }, async (x) => {
  assert.equal(await x.q(".vnum").count(), 0);
  assert.equal(await x.text(".vmsg"), RES.twins.summary);
});
test("the voice: words, charts, next message, end", { result: RES.short }, async (x) => {
  await x.js(() => { window.frames0 = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.frames0++; return r(f); }; });
  await x.q(".vplay").click();
  await x.speaking();
  assert.equal(await x.q(".vplay").getAttribute("aria-label"), "Stop");
  assert.equal(await x.q(".vlab").getAttribute("aria-live"), "off");
  await x.p.waitForFunction(() => window.card._player.sel !== null);
  assert.equal(await x.q(".vnum").first().getAttribute("aria-pressed"), "true");
  await x.p.waitForFunction(() => window.card._player.sc === 1, null, { timeout: 8000 });
  await x.p.waitForFunction(() => !window.card._player.on && !window.card._player.busy && window.card._player.q === 1, null, { timeout: 8000 });
  await x.js(() => { window.frames0 = 0; });
  await x.p.waitForTimeout(300);
  assert.equal(await x.js(() => window.frames0), 0, "nothing runs at rest");
  assert.equal(await x.js(() => window.ha.log.api.length), 2, "one audio per message");
  assert.deepEqual(await x.js(() => window.ha.log.api[0]), { engine_id: "tts.demo", message: SAID, language: "en", cache: true });
  await x.q(".vplay").click();
  await x.speaking();
  assert.equal(await x.js(() => window.card._player.sc), 0, "play starts again from the summary");
});
test("the voice goes on when the page is hidden, the animation does not", { result: RES.short }, async (x) => {
  await x.q(".vplay").click();
  await x.speaking();
  await x.js(() => { Object.defineProperty(document, "hidden", { get: () => window.away !== false }); });
  await x.p.waitForTimeout(100);
  const q = await x.js(() => window.card._player.q);
  await x.p.waitForTimeout(300);
  assert.equal(await x.js(() => window.card._player.q), q);
  await x.p.waitForFunction(() => window.card._player.sc === 1, null, { timeout: 8000 });
  await x.speaking();
  await x.js(() => { window.away = false; document.dispatchEvent(new Event("visibilitychange")); });
  await x.p.waitForFunction(() => window.card._player.q > 0.3, null, { timeout: 5000 });
});
test("speaking, stop and resume", { result: RESULTS.en.comfort }, async (x) => {
  await x.q(".vplay").click();
  await x.speaking();
  await x.p.waitForTimeout(900);
  await x.shot("speaking");
  await x.q(".vplay").click();
  const q = await x.js(() => window.card._player.q);
  assert.ok(q > 0 && q < 1);
  assert.ok(await x.js(() => window.card._player.audio.paused));
  await x.q(".vplay").click();
  await x.speaking();
  assert.ok(await x.js((v) => window.card._player.q >= v - 0.02, q), "it resumes where it was");
});
test("the voice fails, then works", { dark: false, tts: "fail", result: RES.plain }, async (x) => {
  await x.q(".vplay").click();
  await x.p.waitForFunction(() => window.card._player.err);
  assert.equal(await x.text(".v2"), "The voice did not start: engine offline");
  await x.shot("voice-error");
  await x.q(".vnext").click();
  await x.js(() => { window.ha.tts = "ok"; });
  await x.q(".vplay").click();
  await x.speaking();
});
test("no text-to-speech: the chart of the first number", { dark: false, tts: "none" }, async (x) => {
  assert.ok(await x.q(".vplay").isHidden() && await x.q(".vspk").isHidden());
  assert.equal(await x.text(".v1"), "Living room CO2");
  await x.shot("no-tts");
});
test("no text-to-speech and no number: no box", { tts: "none", result: RES.plain }, async (x) => {
  assert.ok(await x.q(".vbox").isHidden());
  await x.shot("no-tts-no-numbers");
});
const SPK = { config: { name: "Comfort", color: "light-blue", speakers: ["media_player.kitchen"] }, result: RES.short };
test("home speaker", SPK, async (x) => {
  assert.equal(await x.text(".vspk span"), "Here");
  await x.q(".vspk").click();
  assert.equal(await x.text(".vspk span"), "Kitchen");
  await x.q(".vplay").click();
  await x.speaking();
  await x.shot("speaker");
  const call = await x.js(() => window.ha.log.services.find((s) => s.call === "tts.speak"));
  assert.deepEqual(call.data, { media_player_entity_id: "media_player.kitchen", message: SAID, language: "en", cache: true });
  assert.deepEqual(call.target, { entity_id: "tts.demo" });
  await x.p.waitForFunction(() => window.card._player.sc === 1, null, { timeout: 8000 });
  assert.equal(await x.calls("media_player.media_stop"), 0, "no stop between two messages");
  await x.speaking();
  await x.q(".vplay").click();
  assert.equal(await x.calls("media_player.media_stop"), 1);
  assert.equal(await x.js(() => window.card._player.q), 0, "it starts again from the beginning of the message");
});
test("another text-to-speech service, here and on a speaker", { ...SPK, engines: ["tts.assist", "tts.other"] }, async (x) => {
  const listen = async () => { await x.q(".vplay").click(); await x.speaking(); await x.q(".vplay").click(); };
  await listen();
  assert.equal(await x.js(() => window.ha.log.api[0].engine_id), "tts.assist", "without a choice, the first one");
  await x.js(() => { window.ha.log.api.length = 0; window.card.setConfig({ entity: "sensor.ai_coach_demo_score", tts_entity: "tts.other", speakers: ["media_player.kitchen"] }); });
  await x.p.waitForFunction(() => window.card._tts);
  await listen();
  assert.deepEqual(await x.js(() => [...new Set(window.ha.log.api.map((a) => a.engine_id))]), ["tts.other"], "the audio of the first service is not reused");
  await x.q(".vspk").click();
  await listen();
  assert.deepEqual(await x.js(() => window.ha.log.services.find((s) => s.call === "tts.speak").target), { entity_id: "tts.other" });
});
test("another voice of the same service, here and on a speaker", SPK, async (x) => {
  const listen = async () => { await x.q(".vplay").click(); await x.speaking(); await x.q(".vplay").click(); };
  await listen();
  assert.ok(!(await x.js(() => "options" in window.ha.log.api[0])), "default voice: no options");
  await x.js(() => { window.ha.log.api.length = 0; window.card.setConfig({ entity: "sensor.ai_coach_demo_score", tts_voice: "anna", speakers: ["media_player.kitchen"] }); });
  await x.p.waitForFunction(() => window.card._tts);
  await listen();
  assert.deepEqual(await x.js(() => window.ha.log.api[0].options), { voice: "anna" }, "not the audio of the other voice");
  await x.q(".vspk").click();
  await listen();
  assert.deepEqual(await x.js(() => window.ha.log.services.find((s) => s.call === "tts.speak").data.options), { voice: "anna" });
});
test("editor: the voices follow the service", { engines: ["tts.one", "tts.two", "tts.single"],
  voices: { "tts.one": [{ voice_id: "anna", name: "Anna" }], "tts.two": [{ voice_id: "bruno", name: "Bruno" }] } }, async (x) => {
  const r = await x.js(async () => {
    customElements.define("ha-form", class extends HTMLElement {});
    const ed = document.createElement("ai-coach-card-editor"), saved = [], out = {};
    ed.addEventListener("config-changed", (e) => saved.push(e.detail.config));
    ed.setConfig({ type: "custom:ai-coach-card", entity: "sensor.ai_coach_demo_score", stat1_name: "kept" });
    ed.hass = window.card.hass;
    document.body.appendChild(ed);
    const settle = () => new Promise((r) => setTimeout(r, 60));
    const voices = () => { const f = ed._form.schema.find((s) => s.name === "tts_voice"); return f ? f.selector.select.options.map((v) => v.value) : null; };
    const change = async (v) => { ed._form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: Object.assign({}, ed._form.data, v) } })); await settle(); return saved.at(-1); };
    await settle(); out.auto = voices();
    out.anna = await change({ tts_voice: "anna" });
    out.two = await change({ tts_entity: "tts.two" }); out.twoVoices = voices();
    await change({ tts_entity: "tts.single" }); out.single = voices();
    out.full = await change({ layout: "full" });
    ed.remove();
    return out;
  });
  assert.deepEqual(r.auto, ["anna"], "without a choice, the voices of the first service");
  assert.equal(r.anna.tts_voice, "anna");
  assert.ok(r.two.tts_entity === "tts.two" && !("tts_voice" in r.two), "a voice of another service is dropped");
  assert.deepEqual(r.twoVoices, ["bruno"]);
  assert.equal(r.single, null);
  assert.equal(r.full.stat1_name, "kept");
});
test("home speaker: stopping before the voice is ready leaves the music alone", SPK, async (x) => {
  await x.js(() => { window.ha.slow = 400; });
  await x.q(".vspk").click(); await x.q(".vplay").click(); await x.q(".vplay").click();
  await x.p.waitForTimeout(600);
  assert.deepEqual(await x.js(() => window.ha.log.services), []);
});
test("a new analysis while it speaks", {}, async (x) => {
  await x.q(".vplay").click();
  await x.speaking();
  await x.js(() => { window.old = window.card._player; window.oldAudio = window.old.audio; });
  await x.js((r) => { window.ha.publish(r); window.ha.push(); }, { ...RES.plain, ago: 0 });
  assert.ok(await x.js(() => window.oldAudio.paused && window.old.dead && !window.card._player.on));
  assert.equal(await x.text(".vmsg >> nth=0"), RES.plain.summary);
});
test("running and failed analysis keep the text", { width: 300 }, async (x) => {
  await x.q(".vplay").click();
  await x.speaking();
  await x.js((r) => { window.ha.publish(r, { running: true }); window.ha.push(); }, RESULTS.en.comfort);
  assert.ok(await x.js(() => window.card._player.on), "the voice is not interrupted by the start of an analysis");
  await x.js((r) => { window.ha.publish(r, { error: "model not found" }); window.ha.push(); }, RESULTS.en.comfort);
  assert.equal(await x.text("#sub"), "AI analysis · analysis failed: model not found");
  assert.ok(await x.q(".vmsg").first().isVisible());
  await x.q(".vplay").click();
  await x.shot("analysis-failed");
});
test("no analysis yet, then an error", { result: null }, async (x) => {
  assert.equal(await x.text("#msg"), "Waiting for the first analysis.");
  assert.ok(await x.q(".voice").isHidden() && await x.q("#vscore").isHidden());
  await x.shot("waiting");
  await x.js(() => { window.ha.publish(null, { error: "no model" }); window.ha.push(); });
  assert.equal(await x.text("#msg"), "The analysis failed: no model");
});
test("removed or reconfigured while it speaks", {}, async (x) => {
  await x.q(".vplay").click();
  await x.speaking();
  assert.ok(await x.js(() => { const a = window.card._player.audio; window.card.remove(); return a.paused && !window.card._player; }));
  await x.js(() => document.getElementById("host").appendChild(window.card));
  assert.ok(await x.q(".vplay").isVisible(), "it comes back");
  await x.q(".vplay").click();
  await x.speaking();
  assert.ok(await x.js(() => { const a = window.card._player.audio; window.card.setConfig({ entity: "sensor.ai_coach_demo_score", color: "purple" }); return a.paused; }));
});
test("only one card speaks from here", {}, async (x) => {
  await x.q(".vplay").click();
  await x.speaking();
  const both = await x.js(async () => {
    const c = document.createElement("ai-coach-card");
    c.setConfig({ entity: "sensor.ai_coach_demo_score" });
    document.getElementById("host").appendChild(c);
    c.hass = window.card.hass;
    await new Promise((r) => setTimeout(r, 50));
    c.shadowRoot.querySelector(".vplay").click();
    await new Promise((r) => setTimeout(r, 300));
    const out = [window.card._player.on, c._player.on];
    c.remove();
    return out;
  });
  assert.deepEqual(both, [false, true]);
});
test("the audio cache keeps twelve messages and frees the rest", { result: RES.only }, async (x) => {
  const left = await x.js(async () => {
    const urls = new Set(), make = URL.createObjectURL, free = URL.revokeObjectURL;
    URL.createObjectURL = (b) => { const u = make.call(URL, b); if (!b.demo) urls.add(u); return u; };
    URL.revokeObjectURL = (u) => { urls.delete(u); free.call(URL, u); };
    const api = window.card.hass.callApi, H = window.card.hass;
    for (let i = 0; i < 20; i++) {
      window.ha.publish({ score: 1, confidence: 1, summary: "Message number " + i + ".", tips: [], ago: 0 });
      window.ha.push();
      window.card.shadowRoot.querySelector(".vplay").click();
      while (!window.card._player.on) await new Promise((r) => setTimeout(r, 10));
    }
    return urls.size;
  });
  /* the fake server makes one blob per message too: 20 of them, plus the clip still in use */
  assert.equal(left, 21);
});
for (const mode of ["helpers", "builtin"]) test("source: " + mode, {
  mode, lang: "it", result: RESULTS.it.comfort,
  config: { name: "Comfort", color: "green", storage_key: "demo", update_interval: 0, ...(mode === "builtin" ? { entities: [TEMP] } : {}) },
  states: { ...states(), "ai_task.demo_ai": { state: "unknown", attributes: {} } },
  stored: { v: 1, results: { demo: { ...RESULTS.it.comfort, links: undefined, t: Date.now() - 60000 } } }
}, async (x) => {
  await x.p.waitForFunction(() => window.card._player);
  assert.equal(await x.q(".vnum").count(), 0);
  assert.equal(await x.text(".vmsg >> nth=0"), RESULTS.it.comfort.summary);
  await x.q(".vplay").click();
  await x.speaking();
  assert.equal(await x.js(() => window.ha.log.api[0].language), "it");
  await x.shot("source-" + mode);
  await x.q("#vscore").click({ force: true });
  assert.deepEqual(await x.js(() => window.ha.log.more), mode === "helpers" ? ["input_number.score"] : []);
});
test("refresh and more-info", {}, async (x) => {
  await x.q("#vscore").click();
  assert.deepEqual(await x.js(() => window.ha.log.more), ["sensor.ai_coach_demo_score"]);
  await x.q("#refresh").click();
  assert.equal(await x.calls("button.press"), 1);
  assert.ok(await x.q("#refresh").isDisabled());
});
test("texts of the AI are never HTML", { result: make(['<img src=x onerror="window.bad=1"> 1180 ppm', "<b>Air</b>: ok"], [[n1180]]) }, async (x) => {
  assert.equal(await x.q(".vmsg img, .vmsg b").count(), 0);
  assert.equal(await x.js(() => window.bad), undefined);
});
/* The contrast measured on the page, for the colours most at risk. */
for (const color of ["red", "yellow", "purple", "light-blue"]) for (const dark of [true, false]) {
  test("contrast " + color + (dark ? " dark" : " light"), { dark, config: { name: "Comfort", icon: "mdi:home-thermometer", color, speakers: ["media_player.kitchen"] } }, async (x) => {
    await x.p.emulateMedia({ reducedMotion: "reduce" });
    const read = () => x.js(() => {
      const root = window.card.shadowRoot, cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
      cv.width = cv.height = 1;
      const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
      const paint = (list) => { cx.clearRect(0, 0, 1, 1); for (const c of list) { cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); } return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const out = {};
      const card = getComputedStyle(window.card.shadowRoot.querySelector("ha-card")).getPropertyValue("--card-background-color") || "#fff";
      for (const s of [".vnum:not(.warn)", ".vnum.warn", ".vplay", ".v1", ".v2", ".vspk", ".hsub", "#vscore span", ".vnav span"]) {
        const el = root.querySelector(s), stack = [];
        for (let e = el; e && e !== root; e = e.parentElement) stack.unshift(getComputedStyle(e).backgroundColor);
        const bg = [card.trim(), ...stack], a = lum(paint(bg)), b = lum(paint([...bg, getComputedStyle(el).color]));
        out[s] = Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100;
      }
      return out;
    });
    const check = (r, when) => { for (const [s, v] of Object.entries(r)) assert.ok(v >= 4.5, s + " " + when + " " + v); };
    check(await read(), "at rest");
    await x.shot("colour-" + color + (dark ? "-dark" : "-light"));
    await x.q(".vnum").first().click();
    check(await read(), "pressed limit");
    await x.q(".vnum").nth(1).click();
    check(await read(), "pressed");
    assert.equal(await x.js(() => window.card.shadowRoot.querySelector("ha-card").classList.contains("mark")), color === "red" || color === "yellow");
  });
}

/* A few pages at a time: the voices are real time. */
const only = process.argv[2], queue = tests.filter((t) => !only || t.name.includes(only));
let failed = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) if (!(await one(queue.shift()))) failed++; }));
await browser.close();
console.log(failed ? failed + " failed" : "all passed");
process.exit(failed ? 1 : 0);
