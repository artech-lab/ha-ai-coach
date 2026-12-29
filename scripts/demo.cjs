// Demo Home Assistant shared by the screenshots and the browser tests.
// Every value is invented: no real measurements, names or places.
const path = require("path");
const mdi = require("@mdi/js");

const ROOT = path.join(__dirname, "..");
const CARD = path.join(ROOT, "custom_components", "ai_coach", "frontend", "ai-coach-card.js");

const ICON_NAMES = ["mdiRobot", "mdiRobotOutline", "mdiRefresh", "mdiHomeThermometer", "mdiHeartPulse", "mdiThermometer",
  "mdiMoleculeCo2", "mdiWaterPercent", "mdiChevronRight", "mdiInformationOutline", "mdiAlertCircleOutline",
  "mdiProgressClock", "mdiSpeaker", "mdiLightningBolt", "mdiChartBoxOutline", "mdiSolarPower", "mdiCounter"];
const ICONS = {};
for (const n of ICON_NAMES) ICONS["mdi:" + n.slice(3).replace(/[A-Z]/g, (c, i) => (i ? "-" : "") + c.toLowerCase())] = mdi[n];

const THEMES = {
  dark: "--primary-color:#03a9f4;--primary-text-color:#e1e1e1;--secondary-text-color:#9b9b9b;--card-background-color:#1c1c1c;--divider-color:rgba(225,225,225,.12);--warning-color:#ffa600;--error-color:#db4437;background:#111111;",
  light: "--primary-color:#03a9f4;--primary-text-color:#212121;--secondary-text-color:#727272;--card-background-color:#ffffff;--divider-color:rgba(0,0,0,.12);--warning-color:#ffa600;--error-color:#db4437;background:#fafafa;"
};

/* The colour names of the card, as Home Assistant defines them. */
const COLORS = "--red-color:#f44336;--purple-color:#9c27b0;--light-blue-color:#03a9f4;--cyan-color:#00bcd4;--teal-color:#009688;--green-color:#4caf50;" +
  "--light-green-color:#8bc34a;--yellow-color:#ffeb3b;--amber-color:#ffc107;--orange-color:#ff9800;--deep-orange-color:#ff5722;--indigo-color:#3f51b5;";
const page = (theme, width) => `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;padding:20px;font-family:Roboto,Inter,"DejaVu Sans",sans-serif;-webkit-font-smoothing:antialiased;${COLORS}${THEMES[theme]}}
#host{width:${width || 430}px}</style></head><body><div id="host"></div><script>
const ICONS = ${JSON.stringify(ICONS)};
customElements.define("ha-card", class extends HTMLElement { constructor(){ super(); this.attachShadow({mode:"open"}).innerHTML =
 '<style>:host{display:block;background:var(--card-background-color);border-radius:12px;border:1px solid var(--divider-color);color:var(--primary-text-color);box-sizing:border-box}</style><slot></slot>'; } });
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes(){ return ["icon"]; }
  connectedCallback(){ this.render(); } attributeChangedCallback(){ this.render(); }
  render(){ if(!this.shadowRoot) this.attachShadow({mode:"open"}); const p = ICONS[this.getAttribute("icon")] || "";
    this.shadowRoot.innerHTML = '<style>:host{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}svg{width:100%;height:100%;fill:currentColor}</style><svg viewBox="0 0 24 24"><path d="'+p+'"/></svg>'; }
});
</script></body></html>`;

/* Fake entities of a demo home. */
function demoStates() {
  const s = (state, name, unit, dc) => ({ state: String(state), attributes: Object.assign({ friendly_name: name },
    unit ? { unit_of_measurement: unit } : {}, dc ? { device_class: dc } : {}) });
  return {
    "ai_task.demo_ai": { state: "unknown", attributes: { friendly_name: "Demo AI" } },
    "sensor.home_temperature": s(24.6, "Home temperature", "°C", "temperature"),
    "sensor.home_humidity": s(58, "Home humidity", "%", "humidity"),
    "sensor.living_room_co2": s(1180, "Living room CO2", "ppm", "carbon_dioxide"),
    "sensor.daily_steps": s(6850, "Daily steps", "steps"),
    "sensor.sleep_duration": s(7.3, "Sleep duration", "h"),
    "sensor.water_today": s(1.1, "Water today", "L")
  };
}
/* A smooth day of indoor temperature for the sparkline. */
function demoHistory(now) {
  const rows = [];
  for (let i = 0; i <= 96; i++) {
    const t = now - (96 - i) * 15 * 60000;
    const h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
    const v = 23.4 + 1.5 * Math.sin((h - 9) / 24 * 2 * Math.PI) + 0.15 * Math.sin(i * 1.7);
    rows.push({ s: v.toFixed(1), lu: t / 1000 });
  }
  return rows;
}

const CARDS = {
  comfort: {
    type: "custom:ai-coach-card", name: "Comfort", icon: "mdi:home-thermometer", color: "light-blue",
    topic: "indoor comfort and air quality", entities: ["sensor.home_temperature", "sensor.home_humidity", "sensor.living_room_co2"],
    tips_name: "Comfort tips",
    stat1_icon: "mdi:thermometer", stat1_name: "average", stat1_entity: "sensor.home_temperature", stat1_decimals: 1, stat1_suffix: " °C",
    stat2_icon: "mdi:molecule-co2", stat2_name: "CO₂", stat2_entity: "sensor.living_room_co2", stat2_suffix: " ppm", stat2_warn_above: 1000,
    stat3_icon: "mdi:water-percent", stat3_name: "RH", stat3_entity: "sensor.home_humidity", stat3_suffix: " %",
    graph_entity: "sensor.home_temperature", graph_name: "Average temperature · 24 h", graph_hours: 24
  },
  wellbeing: {
    type: "custom:ai-coach-card", layout: "compact", name: "Wellbeing", icon: "mdi:heart-pulse", color: "red",
    topic: "daily wellbeing and lifestyle (not medical advice)", entities: ["sensor.daily_steps", "sensor.sleep_duration", "sensor.water_today"],
    tips_name: "Wellbeing tips"
  }
};
const RESULTS = {
  en: {
    comfort: { ago: 18, score: 64, confidence: 8,
      summary: "CO₂ at 1,180 ppm in the living room is above the 1,000 ppm limit; temperature 24.6 °C and humidity 58 % are in range.",
      tips: [
        "Air: CO₂ 1,180 ppm in the living room. Open two windows for 10 min now and again at 21:00 to get back below 800 ppm.",
        "Temperature: 24.6 °C inside, 29 °C outside. Keep the windows closed from 13:00 to 18:00 and lower the south blinds.",
        "Humidity: 58 % is close to the 60 % limit. Run the air conditioner in dry mode at 26 °C for an hour before bedtime."
      ] },
    wellbeing: { ago: 42, score: 78, confidence: 7,
      summary: "6,850 steps by 17:00, 1,150 short of the 8,000 goal; 7 h 20 min of sleep last night.",
      tips: [
        "Activity: 6,850 steps at 17:00. A brisk 15-minute walk after dinner (about 1,500 steps) reaches the 8,000 goal.",
        "Hydration: 1.1 L logged so far. Drink a glass of water every hour until 21:00 to get close to 2 L.",
        "Sleep: 7 h 20 min last night. Keep the same bedtime, 23:00, and put screens away 30 min earlier."
      ] }
  },
  it: {
    comfort: { ago: 18, score: 64, confidence: 8,
      summary: "CO₂ a 1.180 ppm in soggiorno, sopra il limite di 1.000 ppm; temperatura 24,6 °C e umidità 58 % nella norma.",
      tips: [
        "Aria: CO₂ a 1.180 ppm in soggiorno. Apri due finestre per 10 min adesso e di nuovo alle 21:00 per tornare sotto 800 ppm.",
        "Temperatura: 24,6 °C dentro e 29 °C fuori. Tieni chiuse le finestre dalle 13:00 alle 18:00 e abbassa le tapparelle a sud.",
        "Umidità: 58 %, vicina al limite del 60 %. Condizionatore in deumidificazione a 26 °C per un'ora prima di dormire."
      ] },
    wellbeing: { ago: 42, score: 78, confidence: 7,
      summary: "6.850 passi alle 17:00, 1.150 dall'obiettivo di 8.000; 7 h 20 min di sonno la notte scorsa.",
      tips: [
        "Attività: 6.850 passi alle 17:00. Una camminata veloce di 15 min dopo cena (circa 1.500 passi) raggiunge gli 8.000.",
        "Idratazione: 1,1 L registrati finora. Un bicchiere d'acqua ogni ora fino alle 21:00 per avvicinarti ai 2 L.",
        "Sonno: 7 h 20 min la notte scorsa. Mantieni lo stesso orario, le 23:00, e spegni gli schermi 30 min prima."
      ] }
  }
};

/* Texts of the card configuration for the Italian screenshots. */
const CARDS_IT = {
  comfort: Object.assign({}, CARDS.comfort, { tips_name: "Consigli per il comfort", stat1_name: "media", stat3_name: "UR",
    graph_name: "Temperatura media \u00b7 24 h" }),
  wellbeing: Object.assign({}, CARDS.wellbeing, { name: "Benessere", tips_name: "Consigli di benessere" })
};

/* Links as the integration writes them: [text of the number, entity, value, limit]. */
function link(text, ...numbers) {
  return numbers.map(([s, entity_id, value, limit]) => {
    const start = text.indexOf(s);
    if (start < 0) throw new Error("not in the text: " + s);
    return Object.assign({ start, end: start + s.length, entity_id, value }, limit ? { limit } : {});
  });
}
const CO2 = "sensor.living_room_co2", TEMP = "sensor.home_temperature", RH = "sensor.home_humidity";
const LIMITS = { [CO2]: ["max", 1000], [RH]: ["max", 60] };
const COMFORT_NUMBERS = {
  en: [[["1,180 ppm", CO2, 1180], ["24.6 °C", TEMP, 24.6], ["58 %", RH, 58]], [["1,180 ppm", CO2, 1180]], [["24.6 °C", TEMP, 24.6]], [["58 %", RH, 58]]],
  it: [[["1.180 ppm", CO2, 1180], ["24,6 °C", TEMP, 24.6], ["58 %", RH, 58]], [["1.180 ppm", CO2, 1180]], [["24,6 °C", TEMP, 24.6]], [["58 %", RH, 58]]]
};
for (const lang of ["en", "it"]) {
  const r = RESULTS[lang].comfort;
  r.links = [r.summary, ...r.tips].map((text, i) => link(text, ...COMFORT_NUMBERS[lang][i].map((n) => [...n, LIMITS[n[1]]])));
}

/* Runs in the page: a simulated Home Assistant with one coach and the card on it.
   o: lang, dark, tag, config, result, states, history ("day", "none" or "error"), tts ("ok", "fail", "none"),
   mode ("coach", "helpers", "builtin"). Everything it was asked is in window.ha.log. */
function mount(o) {
  const now = Date.now(), H = 3600000;
  const ha = window.ha = { log: { ws: [], api: [], services: [], more: [] }, states: Object.assign({}, o.states), entities: {}, tts: o.tts || "ok" };
  const add = (domain, role, state, attributes) => {
    const id = domain + ".ai_coach_demo_" + role;
    ha.entities[id] = { entity_id: id, platform: "ai_coach", device_id: "dev", translation_key: role };
    ha.states[id] = { state: String(state), attributes: attributes || {} };
    return id;
  };
  ha.publish = (r, extra) => {
    const x = Object.assign({ running: false, error: null }, extra);
    if (r) {
      add("sensor", "score", r.score === null ? "unknown" : r.score);
      add("sensor", "confidence", r.confidence);
      add("sensor", "summary", r.summary.slice(0, 255), Object.assign({ text: r.summary }, r.links ? { links: r.links.slice(0, 1) } : {}));
      add("sensor", "tips", r.tips.length, Object.assign({ tips: r.tips }, r.links ? { links: r.links.slice(1) } : {}));
    } else for (const k of ["score", "confidence", "summary", "tips"]) add("sensor", k, "unknown");
    add("sensor", "last_analysis", r ? new Date(now - (r.ago || 0) * 60000).toISOString() : "unknown", { error: x.error });
    add("binary_sensor", "analysing", x.running ? "on" : "off");
    add("button", "run_analysis", "unknown");
  };
  /* a humming voice, 14 characters a second */
  const wav = (text) => {
    const rate = 8000, n = Math.round(text.length / 14 * rate), b = new DataView(new ArrayBuffer(44 + n * 2));
    const w = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
    w(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, "data"); b.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const c = text[Math.floor(i / n * text.length)], a = /[\s.,:]/.test(c) ? 0.02 : /[aeiou]/i.test(c) ? 0.5 : 0.2;
      b.setInt16(44 + i * 2, Math.sin(i / rate * 6.28 * (120 + c.charCodeAt(0) % 40)) * a * 16000, true);
    }
    return URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }));
  };
  const day = (id) => {
    const v = Number(o.states[id] && o.states[id].state) || 0, rows = [];
    for (let i = 0; i <= 96; i++) {
      const back = (96 - i) / 96, wave = Math.sin(i / 9) * 0.05 * back - 0.22 * back * (id.includes("co2") ? 1 : 0.4);
      rows.push({ s: (v * (1 + wave)).toFixed(1), lu: (now - back * 24 * H) / 1000 });
    }
    return rows;
  };
  const calls = {
    callWS: async (m) => {
      ha.log.ws.push(m);
      if (m.type === "history/history_during_period") {
        if (o.history === "error") throw new Error("history");
        const out = {};
        for (const id of m.entity_ids) if (o.history !== "none") out[id] = day(id);
        return out;
      }
      if (m.type === "tts/engine/list") return { providers: ha.tts === "none" ? [] : [{ engine_id: "tts.demo", supported_languages: [m.language] }] };
      if (m.type === "frontend/get_user_data") return { value: o.stored || null };
      return null;
    },
    callApi: async (method, path, data) => {
      ha.log.api.push(data);
      await new Promise((r) => setTimeout(r, ha.slow || 30));
      if (ha.tts === "fail") throw { status_code: 500, body: { message: "engine offline" } };
      return { path: wav(data.message), url: "http://unreachable.invalid/x" };
    },
    callService: async (domain, service, data, target) => {
      ha.log.services.push({ call: domain + "." + service, data, target });
      const id = data && data.media_player_entity_id;
      if (service === "speak") setTimeout(() => { ha.states[id] = Object.assign({}, ha.states[id], { state: "playing" }); ha.push(); }, 150);
    }
  };
  ha.push = () => {
    ha.card.hass = Object.assign({ language: o.lang, locale: { language: o.lang, number_format: "language", time_format: "24" }, config: { language: o.lang },
      states: Object.assign({}, ha.states), entities: Object.assign({}, ha.entities), devices: { dev: { name: "Coach" } }, areas: {},
      user: { is_admin: true }, themes: { darkMode: o.dark } }, calls);
  };
  let config = Object.assign({}, o.config);
  if (o.mode === "helpers") {
    const r = o.result, set = (id, v) => { ha.states[id] = { state: String(v), attributes: {}, last_updated: new Date(now - 18 * 60000).toISOString() }; return id; };
    Object.assign(config, { summary_entity: set("input_text.summary", r.summary), score_entity: set("input_number.score", r.score), confidence_entity: set("input_number.confidence", r.confidence) });
    r.tips.forEach((t, i) => { config["tip" + (i + 1) + "_entity"] = set("input_text.tip" + (i + 1), t); });
  } else if (o.mode !== "builtin") {
    ha.publish(o.result, o.extra);
    delete config.entities; delete config.topic;
    config.entity = "sensor.ai_coach_demo_score";
  }
  const el = ha.card = document.createElement(o.tag || "ai-coach-card");
  el.addEventListener("hass-more-info", (e) => ha.log.more.push(e.detail.entityId));
  el.setConfig(config);
  document.getElementById("host").replaceChildren(el);
  ha.push();
  window.card = el;
}

module.exports = { ROOT, CARD, page, demoStates, demoHistory, CARDS, CARDS_IT, RESULTS, link, mount };
