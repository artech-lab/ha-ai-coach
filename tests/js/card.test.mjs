// Unit tests for the pure logic of the card. Run with: npm test
// The card file is loaded in a sandbox with minimal DOM stubs, then its
// top-level functions are exercised directly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { checkEncoding } from "./check-encoding.mjs";

process.env.TZ = "UTC";

const src = readFileSync(new URL("../../custom_components/ai_coach/frontend/ai-coach-card.js", import.meta.url), "utf8");
// The card is an ES module: emulate the URL the integration loads it from.
const script = src.replace("new URL(import.meta.url)", "new URL(\"http://ha.local/ai_coach/ai-coach-card.js?v=9.9.9\")");
const defined = {};
const ctx = {
  console: { info() {}, warn() {}, log() {} },
  HTMLElement: class {},
  customElements: { get: (t) => defined[t], define(t, c) { defined[t] = c; } },
  window: {},
  navigator: { language: "en-US" },
  document: {},
  Intl,
  URL,
  setTimeout
};
vm.createContext(ctx);
vm.runInContext(
  script + "\n;globalThis.__api = { ACC_I18N, ACC_DEFAULTS, ACC_STRUCTURE, ACC_MAX_TIPS, ACC_VERSION, accSiblings, accFirstCoach," +
  " accLang, accT, accBand, accColor, accSlug, accParseTip, accThemeColor, accNormalizeResult, accSourceIds," +
  " accDataText, accPrompt, accCardKey, accStoreNormalize, accStorePut, accAiEntity," +
  " accRunAnalysis, accEditorSchema, accEditorLabel," +
  " accSparkSvg, accAgo, accFmtNum, accLocale, accProfileNum, accProfileTime, accLayout, accvTokens, accvTiming, accvSay, ACCV_UNITS, ACCV_ALIAS," +
  " accvSize, accvPoints, accvBuckets, accvBeyond, accvPeaks, accvFakePeaks, accvEngine, accvContrast, accvMix, accvTones };",
  ctx
);
const api = ctx.__api;
const LANGS = ["en", "it", "de"];
/* Values made in the sandbox, comparable with the ones of the test. */
const plain = (v) => JSON.parse(JSON.stringify(v));

/* Fake Home Assistant used by several tests (demo data only). */
function demoHass(extra) {
  return Object.assign({
    language: "en", locale: { language: "en" }, user: { is_admin: true },
    states: {
      "sensor.living_room_temperature": { state: "24.6", attributes: { friendly_name: "Living room temperature", unit_of_measurement: "°C", device_class: "temperature" } },
      "sensor.living_room_co2": { state: "1180", attributes: { friendly_name: "Living room CO2", unit_of_measurement: "ppm", device_class: "carbon_dioxide" } },
      "sensor.bedroom_humidity": { state: "unavailable", attributes: { friendly_name: "Bedroom humidity", unit_of_measurement: "%" } },
      "sensor.kitchen_pm25": { state: "8.1", attributes: { friendly_name: "Kitchen PM2.5", unit_of_measurement: "µg/m³" } },
      "ai_task.zeta": { state: "unknown", attributes: {} },
      "ai_task.alpha": { state: "unknown", attributes: {} }
    },
    entities: {
      "sensor.living_room_temperature": { entity_id: "sensor.living_room_temperature", area_id: "living", labels: [] },
      "sensor.living_room_co2": { entity_id: "sensor.living_room_co2", device_id: "d1", labels: [] },
      "sensor.bedroom_humidity": { entity_id: "sensor.bedroom_humidity", device_id: "d2", labels: ["comfort"] },
      "sensor.kitchen_pm25": { entity_id: "sensor.kitchen_pm25", device_id: "d1", labels: [] }
    },
    devices: { d1: { id: "d1", area_id: "kitchen", labels: ["comfort"] }, d2: { id: "d2", area_id: null, labels: [] } },
    areas: { living: { area_id: "living", name: "Living room" }, kitchen: { area_id: "kitchen", name: "Kitchen" } }
  }, extra || {});
}

test("the card registers itself in the card picker, with the former compact tag as an alias", () => {
  assert.equal(ctx.window.customCards.length, 1);
  assert.equal(ctx.window.customCards[0].type, "ai-coach-card");
  assert.ok(defined["ai-coach-card"] && defined["ai-coach-card-editor"] && defined["ai-coach-lite-card"]);
  assert.equal(api.ACC_VERSION, "9.9.9", "version comes from the URL the integration serves");
  assert.ok(Object.getPrototypeOf(defined["ai-coach-lite-card"]) === defined["ai-coach-card"]);
});

test("source file is clean UTF-8 and has no hard-coded version", () => {
  assert.deepEqual(checkEncoding(Buffer.from(src)), []);
  assert.deepEqual(checkEncoding("Düse 18 °C · ok…\n"), []);
  for (const bad of ["a\u202Eb", "a\u200Bb", "\uFEFFa", "a\u00A0b", "a\r\n", "e\u0301"]) assert.equal(checkEncoding(bad).length, 1);
  assert.match(checkEncoding(Buffer.from([0x61, 0xc3, 0x28]))[0], /invalid UTF-8/);
  assert.ok(!/\d+\.\d+\.\d+/.test(src.replace(/https?:\/\/\S+/g, "")), "version only in manifest.json");
});

test("every language has exactly the keys of the English dictionary", () => {
  const en = Object.keys(api.ACC_I18N.en).sort();
  assert.deepEqual(Object.keys(api.ACC_I18N), LANGS);
  for (const lang of Object.keys(api.ACC_I18N)) {
    assert.deepEqual(Object.keys(api.ACC_I18N[lang]).sort(), en, "keys of '" + lang + "' differ from 'en'");
    for (const k of en) {
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).filter((p) => p !== "{{").sort().join();
      assert.equal(ph(api.ACC_I18N[lang][k]), ph(api.ACC_I18N.en[k]), "placeholders of '" + lang + "." + k + "'");
    }
  }
});

test("language follows Home Assistant, then the browser, then English", () => {
  assert.equal(api.accLang({ locale: { language: "it" } }), "it");
  assert.equal(api.accLang({ locale: { language: "it-IT" } }), "it");
  assert.equal(api.accLang({ language: "it_CH" }), "it");
  assert.equal(api.accLang({ locale: { language: "de-AT" } }), "de");
  assert.equal(api.accLang({ locale: { language: "fr" } }), "en");
  assert.equal(api.accLang(null), "en");
  assert.equal(api.accT("it", "msg_error", { error: "x" }), "L'analisi non \u00e8 riuscita: x");
  assert.equal(api.accT("fr", "band_good"), "Good");
});

test("score bands and colours", () => {
  assert.equal(api.accBand(92).key, "band_excellent");
  assert.equal(api.accBand(60).key, "band_good");
  assert.equal(api.accBand(45).key, "band_fair");
  assert.equal(api.accBand(12).key, "band_poor");
  assert.equal(api.accColor("light-blue"), "var(--light-blue-color, var(--primary-color))");
  assert.equal(api.accColor("#ff0000"), "#ff0000");
  assert.equal(api.accColor(undefined), "var(--red-color, var(--primary-color))");
});

test("tips: theme chips in English and Italian, plain tips without chip", () => {
  assert.deepEqual({ ...api.accParseTip("Sleep: go to bed by 23:00") }, { chip: "Sleep", body: "go to bed by 23:00" });
  assert.deepEqual({ ...api.accParseTip("Attività: 20 min di camminata") }, { chip: "Attività", body: "20 min di camminata" });
  assert.equal(api.accParseTip("CO2 at 1180 ppm: open the windows").chip, null);
  assert.equal(api.accParseTip("1. Energy: shift the dishwasher").chip, "Energy");
  assert.equal(api.accParseTip("12: nothing").chip, null);
  assert.equal(api.accParseTip("https://example.org").chip, null);
  assert.equal(api.accThemeColor("Attività"), api.accThemeColor("activity"));
  assert.equal(api.accThemeColor("Aria"), api.accThemeColor("Air"));
  assert.equal(api.accThemeColor("Sonno"), "var(--purple-color, #9c27b0)");
  assert.equal(api.accThemeColor("Whatever"), api.accThemeColor("whatever"), "unknown labels get a stable colour");
});

test("AI result: clamped numbers, tips as list, at most five", () => {
  const r = api.accNormalizeResult({ summary: "  ok  ", score: 104.6, confidence: -3,
    tips: ["a", "", "b", "c", "d", "e", "f"] }, 1000);
  assert.equal(r.summary, "ok");
  assert.equal(r.score, 100);
  assert.equal(r.confidence, 0);
  assert.equal(r.tips.length, 5);
  assert.equal(r.t, 1000);
  assert.deepEqual([...api.accNormalizeResult({ tips: "one\n\ntwo" }).tips], ["one", "two"]);
  assert.equal(api.accNormalizeResult({ score: "n/a" }).score, null);
  assert.equal(api.accNormalizeResult(null).summary, "");
});

test("data sources: entities list, then label on entities and devices", () => {
  const h = demoHass();
  assert.deepEqual([...api.accSourceIds(h, { entities: ["sensor.living_room_temperature"] })], ["sensor.living_room_temperature"]);
  assert.deepEqual([...api.accSourceIds(h, { entities: ["sensor.living_room_temperature"], label: "comfort" })],
    ["sensor.living_room_temperature", "sensor.bedroom_humidity", "sensor.kitchen_pm25", "sensor.living_room_co2"]);
  assert.deepEqual([...api.accSourceIds(h, { entities: "sensor.a, sensor.b" })], ["sensor.a", "sensor.b"]);
  assert.equal(api.accSourceIds(h, {}).length, 0);
});

test("data text: name, area, value with unit, offline and missing entities", () => {
  const h = demoHass();
  const txt = api.accDataText(h, ["sensor.living_room_temperature", "sensor.living_room_co2", "sensor.bedroom_humidity", "sensor.nope"]);
  assert.equal(txt, [
    "- Living room temperature [Living room]: 24.6 °C",
    "- Living room CO2 [Kitchen]: 1180 ppm",
    "- Bedroom humidity: unavailable",
    "- sensor.nope: missing"
  ].join("\n"));
  assert.equal(api.accDataText(h, []), "No data.");
});

test("prompt: topic, data, language of the UI and extra instructions", () => {
  const p = api.accPrompt("it", { topic: "home energy", instructions: "Night tariff from 23:00." }, "- Power: 300 W", "Monday");
  assert.ok(p.includes("Topic of the analysis: home energy."));
  assert.ok(p.includes("- Power: 300 W"));
  assert.ok(p.includes("Write in Italian."));
  assert.ok(p.includes("\"Energia: ...\""));
  assert.ok(p.includes("Night tariff from 23:00."));
  assert.ok(api.accPrompt("en", { name: "Comfort" }, "x", "y").includes("Topic of the analysis: Comfort."));
  assert.deepEqual(Object.keys(api.ACC_STRUCTURE).sort(), ["confidence", "score", "summary", "tips"]);
});

test("store: key per analysed data, normalization and cap", () => {
  const a = api.accCardKey({ topic: "x", entities: ["sensor.a"], name: "One" });
  assert.equal(a, api.accCardKey({ topic: "x", entities: ["sensor.a"], name: "Two" }), "renaming keeps the result");
  assert.notEqual(a, api.accCardKey({ topic: "x", entities: ["sensor.b"] }));
  assert.equal(api.accCardKey({ storage_key: "mine" }), "mine");
  assert.deepEqual(Object.keys(api.accStoreNormalize({ results: { a: { t: 1 }, b: "bad", c: {} } }).results), ["a"]);
  let s = null;
  for (let i = 0; i < 60; i++) s = api.accStorePut(s, "k" + i, { t: i });
  assert.equal(Object.keys(s.results).length, 50);
  assert.ok(s.results.k59 && !s.results.k0, "the oldest results are dropped");
});

test("AI Task entity: configured one, otherwise the first available", () => {
  const h = demoHass();
  assert.equal(api.accAiEntity(h, {}), "ai_task.alpha");
  assert.equal(api.accAiEntity(h, { ai_task_entity: "ai_task.zeta" }), "ai_task.zeta");
  assert.equal(api.accAiEntity(h, { ai_task_entity: "ai_task.gone" }), "ai_task.alpha");
  assert.equal(api.accAiEntity({ states: {} }, {}), null);
});

test("built-in analysis calls ai_task.generate_data with a structured output", async () => {
  const calls = [];
  const h = demoHass({
    callWS: async (msg) => {
      calls.push(msg);
      return { response: { conversation_id: "x", data: { summary: "CO2 1180 ppm in the kitchen.", score: 58, confidence: 8,
        tips: ["Air: open the windows for 10 min now", "Sleep: 19 °C in the bedroom"] } } };
    }
  });
  const r = await api.accRunAnalysis(h, { topic: "indoor comfort", label: "comfort" }, "ai_task.alpha");
  assert.equal(calls.length, 1);
  const m = calls[0];
  assert.equal(m.type, "call_service");
  assert.equal(m.domain + "." + m.service, "ai_task.generate_data");
  assert.equal(m.return_response, true);
  assert.equal(m.service_data.entity_id, "ai_task.alpha");
  assert.equal(m.service_data.task_name, "ai_coach_indoor_comfort");
  assert.ok(m.service_data.instructions.includes("- Kitchen PM2.5 [Kitchen]: 8.1"));
  assert.equal(r.score, 58);
  assert.equal(r.tips.length, 2);
  await assert.rejects(api.accRunAnalysis(demoHass({ callWS: async () => ({ response: {} }) }), { entities: ["sensor.a"] }, null));
});

test("editor schema is localized, covers every option and follows the layout", () => {
  const leaves = (schema, out = []) => {
    for (const s of schema) {
      if (s.schema) leaves(s.schema, out);
      else out.push(s.name);
    }
    return out;
  };
  for (const lang of LANGS) {
    const names = leaves(api.accEditorSchema(lang, { layout: "full" }));
    for (const n of names) {
      const label = api.accEditorLabel(lang, n);
      assert.ok(label && !label.startsWith("ed_"), "label of " + n + " in " + lang);
    }
    for (const k of ["entities", "label", "topic", "ai_task_entity", "update_interval", "summary_entity", "update_automation",
      "stat1_template", "stat3_warn_above", "graph_entity", "layout", "tips_name"]) {
      assert.ok(names.includes(k), k + " is in the editor");
    }
    const compact = leaves(api.accEditorSchema(lang, { layout: "compact" }));
    assert.ok(!compact.includes("graph_entity") && !compact.includes("stat1_entity"), "compact hides stats and graph");
  }
});

test("sparkline, relative time and numbers", () => {
  assert.equal(api.accSparkSvg([], 0, 1, "red"), "");
  const svg = api.accSparkSvg([[0, 1], [50, 3], [100, 2]], 0, 100, "red");
  assert.ok(svg.startsWith("<svg") && svg.includes("stroke=\"red\""));
  assert.equal(api.accAgo("en", 1000, 1000 + 5 * 60000), "5 min. ago");
  assert.equal(api.accFmtNum("it", 1234.5, 1), "1234,5");
  assert.equal(api.accFmtNum("en", 3, 0), "3");
});

test("coach mode: entities are found on the device of the configured sensor", () => {
  const ents = {
    "sensor.ai_coach_energy_score": { platform: "ai_coach", device_id: "d1", translation_key: "score" },
    "sensor.ai_coach_energy_summary": { platform: "ai_coach", device_id: "d1", translation_key: "summary" },
    "sensor.ai_coach_energy_tips": { platform: "ai_coach", device_id: "d1", translation_key: "tips" },
    "button.ai_coach_energy_run_analysis": { platform: "ai_coach", device_id: "d1", translation_key: "run_analysis" },
    "binary_sensor.ai_coach_energy_analysing": { platform: "ai_coach", device_id: "d1", translation_key: "analysing" },
    "sensor.ai_coach_comfort_score": { platform: "ai_coach", device_id: "d2", translation_key: "score" },
    "sensor.other": { platform: "template", device_id: "d1", translation_key: "score" }
  };
  const sib = api.accSiblings({ entities: ents }, "sensor.ai_coach_energy_summary");
  assert.equal(sib.score, "sensor.ai_coach_energy_score");
  assert.equal(sib.tips, "sensor.ai_coach_energy_tips");
  assert.equal(sib.button, "button.ai_coach_energy_run_analysis");
  assert.equal(sib.running, "binary_sensor.ai_coach_energy_analysing");
  assert.deepEqual({ ...api.accSiblings({ entities: ents }, "sensor.other") }, {});
  assert.equal(api.accFirstCoach({ entities: ents }), "sensor.ai_coach_comfort_score");
  assert.equal(api.accFirstCoach({ entities: {} }), null);
});

test("editor: choosing an AI Coach entity hides the settings of the other sources", () => {
  const leaves = (schema, out = []) => { for (const s of schema) { if (s.schema) leaves(s.schema, out); else out.push(s.name); } return out; };
  const withCoach = leaves(api.accEditorSchema("en", { layout: "full", entity: "sensor.ai_coach_energy_score" }));
  assert.ok(withCoach.includes("entity") && withCoach.includes("stat1_entity"));
  assert.ok(!withCoach.includes("topic") && !withCoach.includes("summary_entity"));
  assert.equal(leaves(api.accEditorSchema("en", {}))[0], "entity");
});

/* ---------------------------------------------------------------- voice layout */

const element = (tag, config) => { const el = new defined[tag](); el.setConfig(config); return el; };

test("voice is the default layout, full and compact stay available", () => {
  assert.equal(api.ACC_DEFAULTS.layout, "voice");
  assert.equal(element("ai-coach-card", {})._c.layout, "voice");
  assert.equal(element("ai-coach-card", { layout: "nope" })._c.layout, "voice");
  assert.equal(element("ai-coach-card", { layout: "full" })._c.layout, "full");
  assert.equal(element("ai-coach-card", { layout: "compact" })._c.layout, "compact");
  assert.equal(element("ai-coach-lite-card", {})._c.layout, "compact");
  assert.equal(api.accLayout({ type: "custom:ai-coach-lite-card" }), "compact");
});

test("every 1.x configuration is accepted and keeps its options", () => {
  const old = [
    { entity: "sensor.ai_coach_energy_score", color: "amber", icon: "mdi:lightning-bolt" },
    { entity: "sensor.ai_coach_energy_score", tips_name: "Tips", stat1_template: "{{ 1 }}", stat1_warn_above: 5, graph_entity: "sensor.a", graph_hours: 48 },
    { summary_entity: "input_text.s", score_entity: "input_number.s", confidence_entity: "input_number.c", tip1_entity: "input_text.t", update_automation: "automation.a" },
    { topic: "x", entities: ["sensor.a"], label: "l", instructions: "i", ai_task_entity: "ai_task.a", update_interval: 0, storage_key: "k" }
  ];
  for (const cfg of old) for (const tag of ["ai-coach-card", "ai-coach-lite-card"]) {
    const el = element(tag, cfg);
    for (const k of Object.keys(cfg)) assert.deepEqual(el._c[k], cfg[k]);
    assert.ok(el.getCardSize() > 0);
  }
});

test("editor of the voice layout: voice and speakers, no statistics, graph or tips title", () => {
  const leaves = (schema, out = []) => { for (const s of schema) { if (s.schema) leaves(s.schema, out); else out.push(s.name); } return out; };
  for (const lang of LANGS) {
    const names = leaves(api.accEditorSchema(lang, {}));
    for (const n of names) assert.ok(!api.accEditorLabel(lang, n).startsWith("ed_"), n);
    assert.ok(names.includes("tts_entity") && names.includes("speakers") && names.includes("summary_entity"));
    assert.ok(!names.some((n) => /^stat|^graph|^tips_name$/.test(n)));
  }
  assert.ok(!leaves(api.accEditorSchema("en", {}, [])).includes("tts_voice"), "no choice when the service has one voice");
  assert.ok(leaves(api.accEditorSchema("en", {}, [{ value: "a", label: "A" }])).includes("tts_voice"));
  assert.ok(leaves(api.accEditorSchema("en", { tts_voice: "a" })).includes("tts_voice"), "a saved voice can be removed");
  for (const lang of LANGS) assert.ok(!api.accEditorLabel(lang, "tts_voice").startsWith("ed_"));
  const full = leaves(api.accEditorSchema("en", { layout: "full" }));
  assert.ok(full.includes("tips_name") && !full.includes("tts_entity"));
});

test("tokens: words and linked numbers, wrong links become plain text", () => {
  const text = "Bedroom at (18.2 °C), CO2 fine.";
  const link = { start: 12, end: 19, entity_id: "sensor.a", value: 18.2 };
  assert.equal(text.slice(12, 19), "18.2 °C");
  const tk = api.accvTokens(text, [link]);
  assert.deepEqual(plain(tk.map((k) => k.t)), ["Bedroom", "at", "(", "18.2 °C", "),", "CO2", "fine."]);
  assert.equal(tk[3].link.entity_id, "sensor.a");
  const words = plain(api.accvTokens(text, []).map((k) => k.t));
  for (const bad of [{ ...link, end: 99 }, { ...link, start: 19, end: 12 }, { ...link, start: -1 }, { ...link, start: null }, { ...link, start: "12" },
    { start: 12, end: 19 }, null]) assert.deepEqual(plain(api.accvTokens(text, [bad]).map((k) => k.t)), words);
  assert.equal(api.accvTokens(text, [link, { ...link, start: 14 }]).filter((k) => k.link).length, 1, "overlapping links");
  assert.equal(api.accvTokens("🌡 18 °C", [{ ...link, start: 3, end: 8 }])[1].t, "18 °C", "offsets are UTF-16");
  assert.equal(api.accvTokens("", undefined).length, 0);
});

test("timing: contiguous fractions from 0 to 1, digits and pauses take longer", () => {
  const tm = api.accvTiming(api.accvTokens("abcd 1234 abcd. end", []));
  assert.equal(tm[0][0], 0);
  assert.ok(Math.abs(tm.at(-1)[1] - 1) < 1e-9);
  for (let i = 1; i < tm.length; i++) assert.equal(tm[i][0], tm[i - 1][1]);
  const len = (i) => tm[i][1] - tm[i][0];
  assert.ok(len(1) > len(0) && len(2) > len(0));
  assert.equal(api.accvTiming([]).length, 0);
});

test("text size follows the length and the width", () => {
  const size = (n, narrow) => api.accvSize("x".repeat(n), narrow)[0];
  assert.deepEqual([size(140), size(141), size(200), size(201), size(250)], [25, 21, 21, 18, 18]);
  assert.deepEqual([size(80, true), size(81, true), size(141, true)], [25, 21, 18]);
});

test("history: time weighted means, offline is empty and never zero", () => {
  const pts = plain(api.accvPoints([{ s: "10", lu: 0 }, { s: "20", lu: 0.075 }, { s: "unavailable", lu: 0.1 }, { s: "", lu: 0.2 },
    { state: "0", last_changed: "1970-01-01T00:00:00.300Z" }, { s: "5" }]));
  assert.deepEqual(pts, [[0, 10], [75, 20], [100, null], [200, null], [300, 0]]);
  assert.deepEqual(plain(api.accvBuckets(pts, 0, 400, 4)), [12.5, null, null, 0]);
  assert.deepEqual(plain(api.accvBuckets([[150, 7]], 0, 400, 4)), [null, 7, 7, 7], "nothing before the first value");
  assert.deepEqual(plain(api.accvBuckets([], 0, 400, 2)), [null, null]);
  assert.ok(api.accvBeyond(18, ["min", 20]) && !api.accvBeyond(18, ["max", 20]) && !api.accvBeyond(18, null) && !api.accvBeyond(null, ["min", 20]));
});

test("wave: loudness of the slices, 0 to 1", () => {
  const data = Float32Array.from({ length: 800 }, (_, i) => (i < 400 ? 0.1 : 0.4));
  const p = plain(api.accvPeaks(data, 4)).map((v) => Math.round(v * 100) / 100);
  assert.deepEqual(p, [0.25, 0.25, 1, 1]);
  assert.deepEqual(plain(api.accvPeaks(new Float32Array(80), 2)), [0, 0]);
  const fake = plain(api.accvFakePeaks("hello"));
  assert.equal(fake.length, 48);
  assert.deepEqual(fake, plain(api.accvFakePeaks("hello")));
  assert.ok(fake.every((v) => v > 0 && v <= 1));
});

test("speech engine: first entity that speaks the language, spelled its way", () => {
  const list = [{ engine_id: "legacy", supported_languages: ["it"] }, { engine_id: "tts.english", supported_languages: [] },
    { engine_id: "tts.old", supported_languages: ["it"], deprecated: true }, { engine_id: "tts.cloud", supported_languages: ["it-CH", "it-IT"] }];
  assert.deepEqual(plain(api.accvEngine(list, undefined, "it")), { id: "tts.cloud", language: "it-CH" });
  assert.deepEqual(plain(api.accvEngine(list, "", "it_IT")), { id: "tts.cloud", language: "it-IT" });
  assert.deepEqual(plain(api.accvEngine(list, "tts.english", "it")), { id: "tts.english", language: "it" });
  assert.equal(api.accvEngine(list, undefined, "de"), null);
  assert.equal(api.accvEngine(undefined, undefined, "it"), null);
});

test("numbers and times in the format of the profile", () => {
  const h = (locale, config) => ({ locale: Object.assign({ language: "en" }, locale), config });
  assert.equal(api.accProfileNum(h({}), 1180.5), "1,180.5");
  assert.equal(api.accProfileNum(h({ number_format: "decimal_comma" }), 1180.5, 1), "1.180,5");
  assert.equal(api.accProfileNum(h({ number_format: "none" }), 1180, 0), "1180");
  assert.equal(api.accProfileNum(h({ language: "it" }), 18.2, 1), "18,2");
  assert.equal(api.accProfileTime(h({ time_format: "24" }), 13.5 * 3600000), "13:30");
  assert.match(api.accProfileTime(h({ time_format: "12" }), 13.5 * 3600000), /^0?1:30\sPM$/);
  assert.equal(api.accProfileTime(h({ time_format: "24", time_zone: "server" }, { time_zone: "Asia/Tokyo" }), 0), "09:00");
});

test("colours stay readable (4.5:1) for every theme colour, light and dark", () => {
  const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const colours = { red: "#f44336", pink: "#e91e63", purple: "#9c27b0", deepPurple: "#673ab7", indigo: "#3f51b5", blue: "#2196f3", lightBlue: "#03a9f4",
    cyan: "#00bcd4", teal: "#009688", green: "#4caf50", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", brown: "#795548", grey: "#9e9e9e", black: "#000000", white: "#ffffff" };
  for (const dark of [true, false]) {
    const card = rgb(dark ? "#1c1c1c" : "#ffffff"), text = rgb(dark ? "#e1e1e1" : "#212121"), second = rgb(dark ? "#9b9b9b" : "#727272");
    for (const [name, hex] of Object.entries(colours)) {
      const accent = rgb(hex), t = api.accvTones(accent, card, text, second, rgb("#db4437"), dark), soft = api.accvMix(accent, card, 0.18);
      const check = (what, a, b, min) => assert.ok(api.accvContrast(a, b) >= min, name + " " + (dark ? "dark" : "light") + ": " + what + " " + api.accvContrast(a, b).toFixed(2));
      check("pill", t.act, soft, 4.5); check("pressed pill", card, t.act, 4.5); check("play", t.on, accent, 4.5);
      check("time", t.second, soft, 4.5); check("error", t.error, soft, 4.5);
    }
  }
  const mark = (hex) => api.accvTones(rgb(hex), [255, 255, 255], [33, 33, 33], [114, 114, 114], [219, 68, 55], false).mark;
  assert.ok(mark(colours.red) && mark(colours.yellow) && mark(colours.orange));
  assert.ok(!mark(colours.lightBlue) && !mark(colours.purple) && !mark(colours.grey));
});

test("spoken text: units in full, numbers as the engine reads them", () => {
  const say = (lang, cases) => { for (const [text, expected] of cases) assert.equal(api.accvSay(text, lang), expected); };
  say("it-IT", [
    ["Bevuti 1,1 L, mancano 0.9 l.", "Bevuti 1,1 litri, mancano 0,9 litri."],
    ["Ancora 1 L e 1 h.", "Ancora 1 litro e 1 ora."],
    ["CO₂ a 1.180 ppm (limite <1.000 ppm)", "CO2 a 1180 parti per milione (limite meno di 1000 parti per milione)"],
    ["Porta da 18.2 °C a 20-21°C", "Porta da 18,2 gradi a 20 a 21 gradi"],
    ["Fuori -3 °C, umidità 58 %.", "Fuori meno 3 gradi, umidità 58 per cento."],
    ["Dormito 7 h 20 min", "Dormito 7 ore e 20 minuti"],
    ["1,2 kW, 3,5 kWh a 0,25 €/kWh", "1,2 chilowatt, 3,5 chilowattora a 0,25 euro al chilowattora"],
    ["PM2.5 a 12 µg/m³, 12 \u03bcg/m3", "PM2.5 a 12 microgrammi per metro cubo, 12 microgrammi per metro cubo"],
    ["6.850 passi entro le 17:30 del 29/12, alle 7.30", "6850 passi entro le 17:30 del 29/12, alle 7.30"],
    ["Alle 21 l'aria: perche\u0301 è più, così", "Alle 21 l'aria: perché è più, così"]
  ]);
  say("en", [["1,180 ppm, 1.1 L, 1 h, 24.6 °C", "1180 parts per million, 1.1 litres, 1 hour, 24.6 degrees"], ["at 5 in Milan, 3 steps", "at 5 in Milan, 3 steps"]]);
  say("de_DE", [["1.180 ppm, 18,2 °C und 2 h", "1180 Teile pro Million, 18,2 Grad und 2 Stunden"]]);
  say("fr-FR", [["1,1 L à 58 %", "1,1 L à 58 %"]]);
  assert.equal(api.accvSay("Oggi 1.234 kWh", "it", [{ start: 5, end: 14, value: 1.234 }]), "Oggi 1,234 chilowattora", "the sensor tells 1.234 from 1234");
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(api.ACCV_UNITS[lang]), Object.keys(api.ACCV_UNITS.en), lang);
    for (const unit of Object.values(api.ACCV_ALIAS)) assert.ok(api.ACCV_UNITS[lang][unit], unit);
  }
});
