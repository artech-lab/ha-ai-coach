/*
 * AI Coach Card for Home Assistant
 * https://github.com/artech-lab/ha-ai-coach
 *
 * Dashboard card bundled with the AI Coach integration, which serves and
 * loads it automatically (no dashboard resource needed). In the voice layout,
 * the default, the summary and the tips are messages the coach reads aloud:
 * the words light up while it speaks, and the wave becomes the 24 hour chart of
 * a sensor when its value is said. The full layout shows score, summary, tips
 * with colour-coded themes, confidence, up to three live statistics and a
 * sparkline; the compact layout keeps only the essentials.
 *
 * Three sources, chosen by the configuration:
 * - coach: "entity" is a sensor of an AI Coach entry. The integration runs the
 *   analysis on the server; every value is read from the device of that
 *   sensor and the refresh button presses its "Run analysis" button.
 * - helpers: summary_entity / score_entity / tipN_entity written by your own
 *   automations; refresh triggers update_automation.
 * - built-in: entities / label only. The card asks the AI Task integration
 *   itself while the dashboard is open and keeps the result per user.
 *
 * Copyright (C) 2026 The ha-ai-coach contributors
 *
 * This program is free software: you can redistribute it and/or modify it
 * under the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version. This program is distributed in the hope that it will be
 * useful, but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General
 * Public License for more details: <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The source is UTF-8: write letters and symbols as they are, and only invisible
 * characters as \u escapes (tests/js/check-encoding.mjs).
 */

/* The integration appends its manifest version to the URL of this module. */
const ACC_VERSION = new URL(import.meta.url).searchParams.get("v") || "dev";
const ACC_TAG = "ai-coach-card";
const ACC_EDITOR_TAG = ACC_TAG + "-editor";
/* Former name of the compact variant: still accepted, rendered with layout "compact". */
const ACC_LEGACY_TAG = "ai-coach-lite-card";
const ACC_REPO_URL = "https://github.com/artech-lab/ha-ai-coach";
const ACC_INTEGRATION = "ai_coach";
/* translation_key of the AI Coach entities -> role in the card */
const ACC_SIBLINGS = { score: "score", confidence: "confidence", summary: "summary", tips: "tips",
  last_analysis: "last", analysing: "running", problem: "problem", run_analysis: "button" };
const ACC_STORE_KEY = "ai_coach_card";
const ACC_STORE_MAX = 50;
const ACC_HOUR = 3600000;
const ACC_RETRY_MS = 15 * 60000;
const ACC_LAYOUTS = ["voice", "full", "compact"];
const ACC_MAX_TIPS = 5;
const ACC_MAX_SOURCES = 60;
const ACC_DOT = "·";

const ACC_DEFAULTS = {
  layout: "voice",
  icon: "mdi:robot",
  color: "red",
  update_interval: 6,
  graph_hours: 24
};

/* ------------------------------------------------------------------ */
/* Translations                                                        */
/* ------------------------------------------------------------------ */

const ACC_I18N = {
  en: {
    picker_name: "AI Coach Card",
    picker_desc: "AI coach for any group of entities: score, summary, actionable tips and confidence, from the AI Coach integration or the card itself. It can read them aloud.",
    default_name: "AI Coach",
    default_tips: "Tips",
    stub_topic: "indoor comfort and air quality at home",
    sub_ai: "AI analysis",
    sub_updated: "updated {ago}",
    sub_running: "analysing…",
    sub_failed: "analysis failed",
    refresh: "Refresh analysis",
    band_excellent: "Excellent",
    band_good: "Good",
    band_fair: "Needs attention",
    band_poor: "Critical",
    confidence: "Confidence",
    msg_no_ai: "No AI Task entity found. Set up an AI integration that supports AI tasks (for example OpenAI, Google Gemini, Anthropic or Ollama), then reload the page.",
    msg_no_data: "Choose the entities to analyse in the card editor.",
    msg_first: "Press refresh to run the first analysis.",
    msg_running: "The AI is analysing the data. It can take up to a minute.",
    msg_waiting: "Waiting for the first analysis.",
    msg_error: "The analysis failed: {error}",
    ai_language: "English",
    ai_example: "Energy",
    ed_name: "Name",
    ed_icon: "Icon",
    ed_color: "Colour",
    ed_layout: "Layout",
    ed_layout_full: "Full: statistics and graph",
    ed_layout_compact: "Compact: score, summary and tips",
    ed_tips_name: "Tips title",
    ed_g_ai: "AI analysis",
    ed_topic: "Topic",
    ed_entities: "Entities to analyse",
    ed_label: "Or every entity with this label",
    ed_instructions: "Extra instructions for the AI",
    ed_ai_task_entity: "AI Task entity",
    ed_update_interval: "Update every",
    ed_g_linked: "Linked helpers",
    ed_summary_entity: "Summary (input_text)",
    ed_score_entity: "Score (input_number)",
    ed_confidence_entity: "Confidence (input_number)",
    ed_tip1_entity: "Tip 1 (input_text)",
    ed_tip2_entity: "Tip 2 (input_text)",
    ed_tip3_entity: "Tip 3 (input_text)",
    ed_tip4_entity: "Tip 4 (input_text)",
    ed_tip5_entity: "Tip 5 (input_text)",
    ed_update_automation: "Automation of the analysis",
    ed_g_stats: "Statistics",
    ed_g_stat1: "Statistic 1",
    ed_g_stat2: "Statistic 2",
    ed_g_stat3: "Statistic 3",
    ed_stat_icon: "Icon",
    ed_stat_name: "Name",
    ed_stat_entity: "Entity",
    ed_stat_template: "Or a template",
    ed_stat_decimals: "Decimals",
    ed_stat_suffix: "Suffix",
    ed_stat_warn_above: "Highlight above",
    ed_g_graph: "Graph",
    ed_graph_entity: "Sensor",
    ed_graph_name: "Label",
    ed_graph_hours: "Period",
    edh_topic: "What the AI should evaluate, in a few words, for example \"energy use of the home\".",
    edh_label: "Entities and devices with this label are added to the list.",
    edh_ai_task_entity: "Empty: the first AI Task entity found.",
    edh_update_interval: "0 = only when you press refresh.",
    edh_stat_template: "Jinja template, for example {{ states('sensor.a') | float + states('sensor.b') | float }}.",
    edh_summary_entity: "When set, the card shows these helpers instead of its own analysis.",
    ed_entity: "AI Coach",
    edh_entity: "Any sensor of an AI Coach entry: the analysis then runs in Home Assistant and the AI analysis and linked helpers settings are not needed.",
    msg_no_coach: "This is not a sensor of the AI Coach integration. Choose one in the card editor.",
    v_msg: "Message from the coach",
    v_left: "{t} left",
    v_about: "about {t}",
    v_prep: "Preparing the voice…",
    v_loading: "Loading the history…",
    v_nohist: "No history in the last 24 hours",
    v_24h: "Last 24 hours",
    v_min: "minimum {v}",
    v_max: "limit {v}",
    v_now: "now",
    v_err: "The voice did not start: {error}",
    v_play: "Listen to the coach",
    v_stop: "Stop",
    v_spk: "Change speaker, now {name}",
    v_here: "Here",
    v_tip: "Tip {i} of {n}",
    v_sumn: "Summary, then {n} tips",
    v_sum1: "Summary, then 1 tip",
    v_sum0: "Summary",
    v_prev: "Previous message",
    v_next: "Next message",
    v_bars: "{name}, last 24 hours: from {min} to {max}",
    ed_layout_voice: "Voice: messages read aloud",
    ed_tts_entity: "Text-to-speech service",
    ed_tts_voice: "Voice",
    edh_tts_voice: "The voices of the service above. Empty: its default voice.",
    ed_speakers: "Speakers",
    edh_tts_entity: "The voice of this card. It does not depend on the one of Assist. Empty: the first one that speaks the language of Home Assistant.",
    edh_speakers: "Media players to choose from, besides the device you are using. Empty: the voice comes only from this device.",
  },
  it: {
    picker_name: "AI Coach Card",
    picker_desc: "Coach AI per qualunque gruppo di entità: punteggio, sintesi, consigli attuabili e affidabilità, dall’integrazione AI Coach o dalla card stessa. Può leggerli ad alta voce.",
    default_name: "Coach AI",
    default_tips: "Consigli",
    stub_topic: "comfort e qualità dell'aria in casa",
    sub_ai: "Analisi AI",
    sub_updated: "aggiornata {ago}",
    sub_running: "analisi in corso…",
    sub_failed: "analisi non riuscita",
    refresh: "Aggiorna analisi",
    band_excellent: "Ottimo",
    band_good: "Buono",
    band_fair: "Attenzione",
    band_poor: "Critico",
    confidence: "Affidabilità",
    msg_no_ai: "Nessuna entità AI Task trovata. Configura un'integrazione AI che supporta le attività AI (per esempio OpenAI, Google Gemini, Anthropic o Ollama), poi ricarica la pagina.",
    msg_no_data: "Scegli le entità da analizzare nell'editor della card.",
    msg_first: "Premi aggiorna per avviare la prima analisi.",
    msg_running: "L'AI sta analizzando i dati. Può richiedere fino a un minuto.",
    msg_waiting: "In attesa della prima analisi.",
    msg_error: "L'analisi non è riuscita: {error}",
    ai_language: "Italian",
    ai_example: "Energia",
    ed_name: "Nome",
    ed_icon: "Icona",
    ed_color: "Colore",
    ed_layout: "Layout",
    ed_layout_full: "Completo: statistiche e grafico",
    ed_layout_compact: "Compatto: punteggio, sintesi e consigli",
    ed_tips_name: "Titolo dei consigli",
    ed_g_ai: "Analisi AI",
    ed_topic: "Argomento",
    ed_entities: "Entità da analizzare",
    ed_label: "Oppure tutte le entità con questa etichetta",
    ed_instructions: "Istruzioni aggiuntive per l'AI",
    ed_ai_task_entity: "Entità AI Task",
    ed_update_interval: "Aggiorna ogni",
    ed_g_linked: "Helper collegati",
    ed_summary_entity: "Sintesi (input_text)",
    ed_score_entity: "Punteggio (input_number)",
    ed_confidence_entity: "Affidabilità (input_number)",
    ed_tip1_entity: "Consiglio 1 (input_text)",
    ed_tip2_entity: "Consiglio 2 (input_text)",
    ed_tip3_entity: "Consiglio 3 (input_text)",
    ed_tip4_entity: "Consiglio 4 (input_text)",
    ed_tip5_entity: "Consiglio 5 (input_text)",
    ed_update_automation: "Automazione dell'analisi",
    ed_g_stats: "Statistiche",
    ed_g_stat1: "Statistica 1",
    ed_g_stat2: "Statistica 2",
    ed_g_stat3: "Statistica 3",
    ed_stat_icon: "Icona",
    ed_stat_name: "Nome",
    ed_stat_entity: "Entità",
    ed_stat_template: "Oppure un template",
    ed_stat_decimals: "Decimali",
    ed_stat_suffix: "Suffisso",
    ed_stat_warn_above: "Evidenzia sopra",
    ed_g_graph: "Grafico",
    ed_graph_entity: "Sensore",
    ed_graph_name: "Etichetta",
    ed_graph_hours: "Periodo",
    edh_topic: "Cosa deve valutare l'AI, in poche parole, per esempio \"consumi energetici della casa\".",
    edh_label: "Le entità e i dispositivi con questa etichetta vengono aggiunti all'elenco.",
    edh_ai_task_entity: "Vuoto: la prima entità AI Task trovata.",
    edh_update_interval: "0 = solo quando premi aggiorna.",
    edh_stat_template: "Template Jinja, per esempio {{ states('sensor.a') | float + states('sensor.b') | float }}.",
    edh_summary_entity: "Se impostati, la card mostra questi helper al posto della propria analisi.",
    ed_entity: "AI Coach",
    edh_entity: "Un sensore qualsiasi di una voce AI Coach: l’analisi viene eseguita da Home Assistant e le impostazioni di analisi AI e helper collegati non servono.",
    msg_no_coach: "Questo non è un sensore dell’integrazione AI Coach. Scegline uno nell’editor della card.",
    v_msg: "Messaggio del coach",
    v_left: "mancano {t}",
    v_about: "circa {t}",
    v_prep: "Preparo la voce…",
    v_loading: "Carico lo storico…",
    v_nohist: "Nessuno storico nelle ultime 24 ore",
    v_24h: "Ultime 24 ore",
    v_min: "minimo {v}",
    v_max: "limite {v}",
    v_now: "adesso",
    v_err: "La voce non è partita: {error}",
    v_play: "Ascolta il coach",
    v_stop: "Ferma",
    v_spk: "Cambia altoparlante, ora {name}",
    v_here: "Qui",
    v_tip: "Consiglio {i} di {n}",
    v_sumn: "Sintesi, poi {n} consigli",
    v_sum1: "Sintesi, poi 1 consiglio",
    v_sum0: "Sintesi",
    v_prev: "Messaggio precedente",
    v_next: "Messaggio successivo",
    v_bars: "{name}, ultime 24 ore: da {min} a {max}",
    ed_layout_voice: "Voce: messaggi letti ad alta voce",
    ed_tts_entity: "Servizio di sintesi vocale (TTS)",
    ed_tts_voice: "Voce",
    edh_tts_voice: "Le voci del servizio qui sopra. Vuoto: la sua voce predefinita.",
    ed_speakers: "Altoparlanti",
    edh_tts_entity: "La voce di questa card. Non dipende da quella di Assist. Vuoto: il primo servizio che parla la lingua di Home Assistant.",
    edh_speakers: "Lettori multimediali tra cui scegliere, oltre al dispositivo che stai usando. Vuoto: la voce esce solo da questo dispositivo.",
  },
  de: {
    picker_name: "AI Coach Card",
    picker_desc: "KI-Coach für beliebige Gruppen von Entitäten: Punktzahl, Zusammenfassung, umsetzbare Tipps und Zuverlässigkeit, aus der Integration AI Coach oder aus der Karte selbst. Sie kann sie vorlesen.",
    default_name: "KI-Coach",
    default_tips: "Tipps",
    stub_topic: "Raumkomfort und Luftqualität zu Hause",
    sub_ai: "KI-Analyse",
    sub_updated: "aktualisiert {ago}",
    sub_running: "Analyse läuft…",
    sub_failed: "Analyse fehlgeschlagen",
    refresh: "Analyse aktualisieren",
    band_excellent: "Ausgezeichnet",
    band_good: "Gut",
    band_fair: "Achtung",
    band_poor: "Kritisch",
    confidence: "Zuverlässigkeit",
    msg_no_ai: "Keine AI-Task-Entität gefunden. Richte eine KI-Integration ein, die KI-Aufgaben unterstützt (zum Beispiel OpenAI, Google Gemini, Anthropic oder Ollama), und lade die Seite neu.",
    msg_no_data: "Wähle im Karteneditor die zu analysierenden Entitäten aus.",
    msg_first: "Drücke auf Aktualisieren, um die erste Analyse zu starten.",
    msg_running: "Die KI analysiert die Daten. Das kann bis zu einer Minute dauern.",
    msg_waiting: "Warten auf die erste Analyse.",
    msg_error: "Die Analyse ist fehlgeschlagen: {error}",
    ai_language: "German",
    ai_example: "Energie",
    ed_name: "Name",
    ed_icon: "Symbol",
    ed_color: "Farbe",
    ed_layout: "Layout",
    ed_layout_full: "Vollständig: Statistiken und Diagramm",
    ed_layout_compact: "Kompakt: Punktzahl, Zusammenfassung und Tipps",
    ed_tips_name: "Titel der Tipps",
    ed_g_ai: "KI-Analyse",
    ed_topic: "Thema",
    ed_entities: "Zu analysierende Entitäten",
    ed_label: "Oder alle Entitäten mit diesem Label",
    ed_instructions: "Zusätzliche Anweisungen für die KI",
    ed_ai_task_entity: "AI-Task-Entität",
    ed_update_interval: "Aktualisieren alle",
    ed_g_linked: "Verknüpfte Helfer",
    ed_summary_entity: "Zusammenfassung (input_text)",
    ed_score_entity: "Punktzahl (input_number)",
    ed_confidence_entity: "Zuverlässigkeit (input_number)",
    ed_tip1_entity: "Tipp 1 (input_text)",
    ed_tip2_entity: "Tipp 2 (input_text)",
    ed_tip3_entity: "Tipp 3 (input_text)",
    ed_tip4_entity: "Tipp 4 (input_text)",
    ed_tip5_entity: "Tipp 5 (input_text)",
    ed_update_automation: "Automation der Analyse",
    ed_g_stats: "Statistiken",
    ed_g_stat1: "Statistik 1",
    ed_g_stat2: "Statistik 2",
    ed_g_stat3: "Statistik 3",
    ed_stat_icon: "Symbol",
    ed_stat_name: "Name",
    ed_stat_entity: "Entität",
    ed_stat_template: "Oder ein Template",
    ed_stat_decimals: "Nachkommastellen",
    ed_stat_suffix: "Suffix",
    ed_stat_warn_above: "Hervorheben über",
    ed_g_graph: "Diagramm",
    ed_graph_entity: "Sensor",
    ed_graph_name: "Beschriftung",
    ed_graph_hours: "Zeitraum",
    edh_topic: "Was die KI bewerten soll, in wenigen Worten, zum Beispiel \"Energieverbrauch des Hauses\".",
    edh_label: "Entitäten und Geräte mit diesem Label werden zur Liste hinzugefügt.",
    edh_ai_task_entity: "Leer: die erste gefundene AI-Task-Entität.",
    edh_update_interval: "0 = nur wenn du auf Aktualisieren drückst.",
    edh_stat_template: "Jinja-Template, zum Beispiel {{ states('sensor.a') | float + states('sensor.b') | float }}.",
    edh_summary_entity: "Wenn gesetzt, zeigt die Karte diese Helfer statt der eigenen Analyse.",
    ed_entity: "AI Coach",
    edh_entity: "Ein beliebiger Sensor eines AI-Coach-Eintrags: Die Analyse läuft dann in Home Assistant, und die Einstellungen für KI-Analyse und verknüpfte Helfer werden nicht benötigt.",
    msg_no_coach: "Dies ist kein Sensor der Integration AI Coach. Wähle im Karteneditor einen aus.",
    v_msg: "Nachricht vom Coach",
    v_left: "noch {t}",
    v_about: "etwa {t}",
    v_prep: "Stimme wird vorbereitet…",
    v_loading: "Verlauf wird geladen…",
    v_nohist: "Kein Verlauf in den letzten 24 Stunden",
    v_24h: "Letzte 24 Stunden",
    v_min: "Minimum {v}",
    v_max: "Grenzwert {v}",
    v_now: "jetzt",
    v_err: "Die Stimme ist nicht gestartet: {error}",
    v_play: "Dem Coach zuhören",
    v_stop: "Stopp",
    v_spk: "Lautsprecher wechseln, jetzt {name}",
    v_here: "Hier",
    v_tip: "Tipp {i} von {n}",
    v_sumn: "Zusammenfassung, dann {n} Tipps",
    v_sum1: "Zusammenfassung, dann 1 Tipp",
    v_sum0: "Zusammenfassung",
    v_prev: "Vorherige Nachricht",
    v_next: "Nächste Nachricht",
    v_bars: "{name}, letzte 24 Stunden: von {min} bis {max}",
    ed_layout_voice: "Stimme: vorgelesene Nachrichten",
    ed_tts_entity: "Sprachausgabedienst (TTS)",
    ed_tts_voice: "Stimme",
    edh_tts_voice: "Die Stimmen des Dienstes oben. Leer: seine Standardstimme.",
    ed_speakers: "Lautsprecher",
    edh_tts_entity: "Die Stimme dieser Karte. Sie ist unabhängig von der von Assist. Leer: der erste Dienst, der die Sprache von Home Assistant spricht.",
    edh_speakers: "Mediaplayer zur Auswahl, zusätzlich zum Gerät, das du gerade verwendest. Leer: Die Stimme kommt nur aus diesem Gerät.",
  }
};

/* Language of the Home Assistant UI, falling back to the browser and then English. */
function accLang(hass) {
  let raw = "";
  if (hass && hass.locale && hass.locale.language) raw = hass.locale.language;
  else if (hass && hass.language) raw = hass.language;
  else if (typeof navigator !== "undefined" && navigator.language) raw = navigator.language;
  const l = String(raw || "en").toLowerCase().replace("_", "-");
  if (ACC_I18N[l]) return l;
  const base = l.split("-")[0];
  return ACC_I18N[base] ? base : "en";
}
/* BCP 47 locale of the user profile, for numbers, dates and times. */
function accLocale(hass) {
  const raw = (hass && hass.locale && hass.locale.language) || (hass && hass.language) ||
    (typeof navigator !== "undefined" && navigator.language) || "en";
  return String(raw).replace("_", "-");
}
/* Numbers and times as chosen in the profile (number format, 12 or 24 hours, time zone). */
function accProfileNum(hass, v, decimals) {
  const f = (hass && hass.locale && hass.locale.number_format) || "language";
  const as = { comma_decimal: "en-US", decimal_comma: "de", space_comma: "fr", quote_decimal: "de-CH", system: undefined };
  const opt = decimals === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  if (f === "none") opt.useGrouping = false;
  try { return new Intl.NumberFormat(f in as ? as[f] : accLocale(hass), opt).format(v); } catch (e) { return String(v); }
}
function accProfileTime(hass, ms) {
  const l = (hass && hass.locale) || {}, opt = { hour: "2-digit", minute: "2-digit" };
  if (l.time_format === "12" || l.time_format === "24") opt.hourCycle = l.time_format === "12" ? "h12" : "h23";
  if (l.time_zone === "server" && hass.config && hass.config.time_zone) opt.timeZone = hass.config.time_zone;
  try { return new Intl.DateTimeFormat(l.time_format === "system" ? undefined : accLocale(hass), opt).format(ms); } catch (e) { return new Date(ms).toTimeString().slice(0, 5); }
}
function accHasKey(lang, key) {
  return (ACC_I18N[lang] && ACC_I18N[lang][key] !== undefined) || ACC_I18N.en[key] !== undefined;
}
function accT(lang, key, vars) {
  const dict = ACC_I18N[lang] || ACC_I18N.en;
  let s = dict[key];
  if (s === undefined) s = ACC_I18N.en[key];
  if (s === undefined) s = key;
  return String(s).replace(/\{(\w+)\}/g, function (m, k) {
    return vars && vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m;
  });
}

/* ------------------------------------------------------------------ */
/* Generic helpers                                                     */
/* ------------------------------------------------------------------ */

function accState(hass, id) { return id && hass && hass.states ? hass.states[id] || null : null; }
function accVal(hass, id) {
  const st = accState(hass, id);
  if (!st) return null;
  const s = st.state;
  if (s === null || s === undefined || s === "unknown" || s === "unavailable" || s === "") return null;
  return s;
}
function accNum(hass, id) {
  const s = accVal(hass, id);
  if (s === null) return null;
  const n = Number(s);
  return isNaN(n) ? null : n;
}
function accEsc(t) {
  return String(t === undefined || t === null ? "" : t).replace(/[<>&"]/g, function (c) {
    return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c];
  });
}
function accClamp(v, lo, hi) {
  const n = Number(v);
  if (!isFinite(n)) return null;
  return Math.max(lo, Math.min(hi, n));
}
function accFmtNum(lang, v, dec) {
  const n = Number(v);
  if (!isFinite(n)) return String(v);
  const d = Math.max(0, Math.min(3, Number(dec) || 0));
  try {
    return new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  } catch (e) {
    return n.toFixed(d);
  }
}
/* "5 min ago", "2 hr. ago", "yesterday"... in the language of the UI */
function accAgo(lang, ms, now) {
  const s = Math.round(((now === undefined ? Date.now() : now) - ms) / 1000);
  let v, unit;
  if (s < 45) { v = 0; unit = "second"; }
  else if (s < 3600) { v = Math.max(1, Math.round(s / 60)); unit = "minute"; }
  else if (s < 86400) { v = Math.round(s / 3600); unit = "hour"; }
  else { v = Math.round(s / 86400); unit = "day"; }
  try {
    return new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" }).format(-v, unit);
  } catch (e) {
    return v + " " + unit.charAt(0);
  }
}
function accBand(score) {
  if (score >= 80) return { key: "band_excellent", color: "var(--green-color, #4caf50)" };
  if (score >= 60) return { key: "band_good", color: "var(--light-green-color, #8bc34a)" };
  if (score >= 40) return { key: "band_fair", color: "var(--amber-color, #ffc107)" };
  return { key: "band_poor", color: "var(--red-color, #f44336)" };
}
function accConfColor(v) {
  if (v >= 7) return "var(--green-color, #4caf50)";
  if (v >= 4) return "var(--amber-color, #ffc107)";
  return "var(--red-color, #f44336)";
}
/* Theme colour token ("red", "light-blue"...) to a CSS colour. */
function accColor(token) {
  const t = String(token || ACC_DEFAULTS.color).trim();
  if (/^(#|rgb|hsl|var\()/i.test(t)) return t;
  return "var(--" + t.replace(/[^a-z0-9-]/gi, "") + "-color, var(--primary-color))";
}
const ACC_DIACRITICS = new RegExp("[\u0300-\u036f]", "g");
function accNorm(s) { return String(s).toLowerCase().normalize("NFD").replace(ACC_DIACRITICS, ""); }
/* Object id that Home Assistant derives from a helper name (accents are transliterated). */
function accSlug(s) {
  return accNorm(s).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function accHash(s) {
  let h = 5381;
  const str = String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
function accErrText(err) {
  if (!err) return "unknown error";
  if (typeof err === "string") return err;
  if (err.body && err.body.message) return String(err.body.message);
  if (err.message) return String(err.message);
  if (err.error) return String(err.error);
  if (typeof err.body === "string" && err.body) return err.body;
  try { return JSON.stringify(err); } catch (e) { return String(err); }
}
function accDelay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* ------------------------------------------------------------------ */
/* Tip themes                                                          */
/* ------------------------------------------------------------------ */

/* Known theme labels (English and Italian, accents removed) and their colours. Tips
   written as "Label: text" get a chip; unknown labels get a stable colour from the palette. */
const ACC_THEME_GROUPS = [
  ["var(--green-color, #4caf50)", ["activity", "exercise", "movement", "steps", "attivita", "movimento", "passi", "esercizio"]],
  ["var(--purple-color, #9c27b0)", ["sleep", "rest", "sonno", "riposo"]],
  ["var(--cyan-color, #00bcd4)", ["hydration", "water", "idratazione", "acqua"]],
  ["var(--amber-color, #ffc107)", ["nutrition", "food", "diet", "alimentazione", "cibo", "dieta", "energy", "power", "energia", "consumi"]],
  ["var(--teal-color, #009688)", ["recovery", "stress", "relax", "recupero", "mindfulness"]],
  ["var(--blue-grey-color, #607d8b)", ["data", "sensors", "dati", "sensori"]],
  ["var(--light-blue-color, #03a9f4)", ["air", "ventilation", "co2", "aria", "ventilazione", "ricambio"]],
  ["var(--deep-orange-color, #ff5722)", ["temperature", "heating", "cooling", "climate", "temperatura", "riscaldamento", "raffrescamento", "clima"]],
  ["var(--indigo-color, #3f51b5)", ["humidity", "umidita"]],
  ["var(--light-green-color, #8bc34a)", ["savings", "cost", "solar", "risparmio", "costi", "solare", "fotovoltaico"]],
  ["var(--yellow-color, #ffeb3b)", ["light", "lighting", "luce", "luci", "illuminazione"]],
  ["var(--red-color, #f44336)", ["security", "safety", "alarm", "sicurezza", "allarme"]],
  ["var(--brown-color, #795548)", ["maintenance", "manutenzione", "devices", "dispositivi"]]
];
const ACC_THEMES = {};
for (const g of ACC_THEME_GROUPS) for (const k of g[1]) ACC_THEMES[k] = g[0];
const ACC_PALETTE = ["var(--blue-color, #2196f3)", "var(--orange-color, #ff9800)", "var(--pink-color, #e91e63)",
  "var(--deep-purple-color, #673ab7)", "var(--lime-color, #cddc39)", "var(--teal-color, #009688)"];

/* Splits "Label: text" into a chip and a body. */
function accParseTip(text) {
  const t = String(text || "").trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "");
  const m = t.match(/^([^\s:]{2,20})\s*:\s*([^]+)$/);
  if (m && !/^\d+$/.test(m[1]) && !/^https?$/i.test(m[1])) return { chip: m[1], body: m[2].trim() };
  return { chip: null, body: t };
}
function accThemeColor(chip, index) {
  if (chip) {
    const k = accNorm(chip);
    if (ACC_THEMES[k]) return ACC_THEMES[k];
    return ACC_PALETTE[parseInt(accHash(k), 36) % ACC_PALETTE.length];
  }
  return ACC_PALETTE[(index || 0) % ACC_PALETTE.length];
}

/* ------------------------------------------------------------------ */
/* Data sources and the AI request                                     */
/* ------------------------------------------------------------------ */

function accList(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v.filter(function (x) { return typeof x === "string" && x; });
  if (typeof v === "string") return v.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  return [];
}
/* Entity ids analysed by the card: the "entities" list, then every entity with the label
   and the sensors of every device with the label. */
function accSourceIds(hass, cfg) {
  const out = [];
  const add = function (id) { if (id && out.indexOf(id) < 0 && out.length < ACC_MAX_SOURCES) out.push(id); };
  accList(cfg.entities).forEach(add);
  const label = cfg.label;
  if (label && hass) {
    const ents = hass.entities || {}, devs = hass.devices || {};
    const ids = Object.keys(ents).sort();
    for (const id of ids) {
      const e = ents[id];
      if (e && Array.isArray(e.labels) && e.labels.indexOf(label) >= 0) add(id);
    }
    for (const id of ids) {
      const e = ents[id];
      const d = e && e.device_id ? devs[e.device_id] : null;
      if (d && Array.isArray(d.labels) && d.labels.indexOf(label) >= 0 &&
        (id.indexOf("sensor.") === 0 || id.indexOf("binary_sensor.") === 0) && !e.entity_category) add(id);
    }
  }
  return out;
}
function accAreaName(hass, id) {
  if (!hass) return "";
  const e = hass.entities && hass.entities[id];
  let area = e && e.area_id;
  if (!area && e && e.device_id && hass.devices && hass.devices[e.device_id]) area = hass.devices[e.device_id].area_id;
  return area && hass.areas && hass.areas[area] ? hass.areas[area].name || "" : "";
}
/* One line per entity, the same format the automation produces with Jinja. */
function accDataText(hass, ids) {
  const lines = [];
  for (const id of ids) {
    const st = accState(hass, id);
    if (!st) { lines.push("- " + id + ": missing"); continue; }
    const name = (st.attributes && st.attributes.friendly_name) || id;
    const area = accAreaName(hass, id);
    const unit = st.attributes && st.attributes.unit_of_measurement;
    const raw = st.state;
    const val = raw === "unavailable" || raw === "unknown" ? raw : raw + (unit ? " " + unit : "");
    lines.push("- " + name + (area ? " [" + area + "]" : "") + ": " + val);
  }
  return lines.length ? lines.join("\n") : "No data.";
}
function accTopic(lang, cfg) {
  return String(cfg.topic || cfg.name || accT(lang, "default_name")).trim();
}
/* Instructions of the AI task. The prompt is in English (best understood by every model);
   the answer is requested in the language of the UI. */
function accPrompt(lang, cfg, dataText, whenText) {
  const language = accT(lang, "ai_language");
  const extra = String(cfg.instructions || "").trim();
  return [
    "You are an AI coach inside the Home Assistant smart home app. You analyse real data collected automatically and propose practical, concrete actions.",
    "",
    "Topic of the analysis: " + accTopic(lang, cfg) + ".",
    "Date and time: " + whenText + ".",
    "",
    "Data (name [area]: value unit). \"unavailable\" means the sensor is offline and \"unknown\" or \"missing\" that it has no value: never invent those values and do not base advice on them, consider them only for the confidence.",
    dataText,
    extra ? "\nAdditional instructions from the user:\n" + extra + "\n" : "",
    "Write in " + language + ". Provide:",
    "1. summary: the current situation in at most 220 characters, citing the most relevant value with its unit and where it comes from.",
    "2. tips: from 3 to " + ACC_MAX_TIPS + " actionable tips, at most 250 characters each, each about a different theme. Start every tip with a one-word theme label in " + language + " followed by a colon (for example \"" + accT(lang, "ai_example") + ": ...\"). After the label cite the current value and how far it is from a sensible target, then a concrete action with quantity or duration and when to do it. No generic advice.",
    "3. score: overall score from 5 to 100, consistent with the summary: 80-100 excellent, 60-79 good, 40-59 needs attention, 5-39 critical.",
    "4. confidence: from 1 to 10, only about how complete and consistent the data is (10 = every value available and coherent), not about how good the situation is."
  ].join("\n");
}
const ACC_STRUCTURE = {
  summary: { description: "Current situation in at most 220 characters, with the most relevant value", required: true, selector: { text: {} } },
  score: { description: "Overall score from 5 to 100, consistent with the summary", required: true, selector: { number: { min: 5, max: 100 } } },
  tips: { description: "3 to 5 actionable tips, each starting with a one-word theme label and a colon", required: true, selector: { text: { multiple: true } } },
  confidence: { description: "Confidence from 1 to 10 about completeness and consistency of the data", required: true, selector: { number: { min: 1, max: 10 } } }
};
/* Validates the structured output of the AI task. */
function accNormalizeResult(data, now) {
  const d = data && typeof data === "object" ? data : {};
  let tips = d.tips;
  if (typeof tips === "string") tips = tips.split(/\n+/);
  tips = (Array.isArray(tips) ? tips : []).map(function (t) { return String(t || "").trim(); })
    .filter(Boolean).slice(0, ACC_MAX_TIPS);
  const score = accClamp(d.score, 0, 100);
  const conf = accClamp(d.confidence, 0, 10);
  return {
    t: now === undefined ? Date.now() : now,
    summary: String(d.summary || "").trim().slice(0, 500),
    score: score === null ? null : Math.round(score),
    confidence: conf === null ? null : Math.round(conf),
    tips: tips
  };
}
/* The AI Task entity: the configured one, otherwise the first one available. */
function accAiEntity(hass, cfg) {
  if (!hass || !hass.states) return null;
  if (cfg.ai_task_entity && hass.states[cfg.ai_task_entity]) return cfg.ai_task_entity;
  const ids = Object.keys(hass.states).filter(function (id) {
    return id.indexOf("ai_task.") === 0 && hass.states[id].state !== "unavailable";
  }).sort();
  return ids.length ? ids[0] : null;
}
function accWhen(lang, d) {
  try {
    return new Intl.DateTimeFormat("en-GB", { weekday: "long", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  } catch (e) { return d.toISOString(); }
}
async function accRunAnalysis(hass, cfg, aiEntity) {
  const lang = accLang(hass);
  const ids = accSourceIds(hass, cfg);
  const data = {
    task_name: "ai_coach_" + (accSlug(accTopic(lang, cfg)) || "analysis"),
    instructions: accPrompt(lang, cfg, accDataText(hass, ids), accWhen(lang, new Date())),
    structure: ACC_STRUCTURE
  };
  if (aiEntity) data.entity_id = aiEntity;
  const res = await hass.callWS({ type: "call_service", domain: "ai_task", service: "generate_data",
    service_data: data, return_response: true });
  const payload = res && res.response ? res.response : res;
  if (!payload || !payload.data || typeof payload.data !== "object") throw new Error("no structured data in the AI response");
  return accNormalizeResult(payload.data);
}

/* ------------------------------------------------------------------ */
/* Result store (frontend user data, per Home Assistant user)          */
/* ------------------------------------------------------------------ */

/* Key of a card in the store: changes when what is analysed changes. */
function accCardKey(cfg) {
  if (cfg.storage_key) return String(cfg.storage_key);
  return "k" + accHash(JSON.stringify([String(cfg.topic || ""), accList(cfg.entities), String(cfg.label || "")]));
}
function accStoreNormalize(value) {
  const v = value && typeof value === "object" ? value : {};
  const results = v.results && typeof v.results === "object" ? v.results : {};
  const out = {};
  for (const k of Object.keys(results)) {
    const r = results[k];
    if (r && typeof r === "object" && typeof r.t === "number") out[k] = r;
  }
  return { v: 1, results: out };
}
function accStorePut(store, key, result) {
  const s = accStoreNormalize(store);
  s.results[key] = result;
  const keys = Object.keys(s.results).sort(function (a, b) { return s.results[b].t - s.results[a].t; });
  for (const k of keys.slice(ACC_STORE_MAX)) delete s.results[k];
  return s;
}
let accStoreCache = null;
let accStoreLoading = null;
async function accStoreLoad(hass, force) {
  if (accStoreCache && !force) return accStoreCache;
  if (accStoreLoading && !force) return accStoreLoading;
  accStoreLoading = (async function () {
    try {
      const r = await hass.callWS({ type: "frontend/get_user_data", key: ACC_STORE_KEY });
      accStoreCache = accStoreNormalize(r && r.value);
    } catch (e) {
      accStoreCache = accStoreCache || accStoreNormalize(null);
    }
    accStoreLoading = null;
    return accStoreCache;
  })();
  return accStoreLoading;
}
/* Re-reads before writing, so results saved from other devices are kept. */
async function accStoreSave(hass, key, result) {
  const fresh = await accStoreLoad(hass, true);
  accStoreCache = accStorePut(fresh, key, result);
  try { await hass.callWS({ type: "frontend/set_user_data", key: ACC_STORE_KEY, value: accStoreCache }); } catch (e) { /* keep in memory */ }
  return accStoreCache;
}
/* Content of a result without its time: tells when an automation has written new values. */
function accContentSig(r) {
  return r ? JSON.stringify([r.summary, r.score, r.confidence, r.tips]) : "";
}
/* Cards on the page, to refresh every card that shows the same analysis. */
const accCards = new Set();
const accRunning = {};

/* ------------------------------------------------------------------ */
/* Sparkline                                                           */
/* ------------------------------------------------------------------ */

function accSparkSvg(pts, start, end, color) {
  if (!pts || !pts.length) return "";
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; }
  if (hi - lo < 0.001) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.1;
  lo -= pad; hi += pad;
  const W = 480, H = 70, span = Math.max(1, end - start);
  const step = Math.max(1, Math.floor(pts.length / 160));
  let line = "", lx = "0", ly = "0";
  const sel = [];
  for (let i = 0; i < pts.length; i += step) sel.push(pts[i]);
  if (sel[sel.length - 1] !== pts[pts.length - 1]) sel.push(pts[pts.length - 1]);
  for (let i = 0; i < sel.length; i++) {
    const p = sel[i];
    lx = Math.max(0, Math.min(W, (p[0] - start) / span * W)).toFixed(1);
    ly = (H - 4 - (p[1] - lo) / (hi - lo) * (H - 8)).toFixed(1);
    if (!line) line = "M0 " + ly + " L" + lx + " " + ly;
    else line += " L" + lx + " " + ly;
  }
  line += " L" + W + " " + ly;
  return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="' + line + " L" + W + " " + H + " L0 " + H + ' Z" fill="' + color + '" opacity="0.14" stroke="none"/>' +
    '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
}

/* ------------------------------------------------------------------ */
/* Voice layout: the message that speaks                               */
/* ------------------------------------------------------------------ */

const ACCV_BARS = 48;
const ACCV_DAY = 24 * ACC_HOUR;
const ACCV_HIST_MS = 15 * 60000;
const ACCV_CLIPS_MAX = 12;
const ACCV_IC = {
  play: "M8,5.14V19.14L19,12.14L8,5.14Z", stop: "M14,19H18V5H14M6,19H10V5H6V19Z",
  prev: "M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z", next: "M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z"
};
const ACCV_SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

/* Pieces of a message: words, and the numbers linked to an entity (offsets from the integration). */
function accvTokens(text, links) {
  const out = [];
  const words = function (from, to) {
    const re = /\S+/g; const part = text.slice(from, to); let m;
    while ((m = re.exec(part))) out.push({ s: from + m.index, e: from + m.index + m[0].length, t: m[0], link: null });
  };
  const valid = (Array.isArray(links) ? links : []).filter(function (l) {
    return l && Number.isInteger(l.start) && Number.isInteger(l.end) && typeof l.entity_id === "string";
  });
  let at = 0;
  for (const l of valid.sort(function (a, b) { return a.start - b.start; })) {
    if (!(l.start >= at && l.end > l.start && l.end <= text.length)) continue;
    words(at, l.start);
    out.push({ s: l.start, e: l.end, t: text.slice(l.start, l.end), link: l });
    at = l.end;
  }
  words(at, text.length);
  return out;
}
/* What the voice reads: the text of the card with units, signs and numbers written as they are spoken.
   Engines guess "L", "W" or "µg/m³", often wrong. Each unit: [one, more than one]. */
const ACCV_UNITS = {
  en: {
    "°C": ["degree", "degrees"], "°F": ["degree Fahrenheit", "degrees Fahrenheit"], "%": ["percent"], "L": ["litre", "litres"], "mL": ["millilitre", "millilitres"],
    "W": ["watt", "watts"], "kW": ["kilowatt", "kilowatts"], "Wh": ["watt hour", "watt hours"], "kWh": ["kilowatt hour", "kilowatt hours"], "MWh": ["megawatt hour", "megawatt hours"],
    "V": ["volt", "volts"], "A": ["ampere", "amperes"], "Hz": ["hertz"], "ppm": ["part per million", "parts per million"], "ppb": ["part per billion", "parts per billion"],
    "µg/m³": ["microgram per cubic metre", "micrograms per cubic metre"], "mg/m³": ["milligram per cubic metre", "milligrams per cubic metre"], "W/m²": ["watt per square metre", "watts per square metre"],
    "km/h": ["kilometre per hour", "kilometres per hour"], "m/s": ["metre per second", "metres per second"], "L/min": ["litre per minute", "litres per minute"],
    "mm": ["millimetre", "millimetres"], "cm": ["centimetre", "centimetres"], "m": ["metre", "metres"], "km": ["kilometre", "kilometres"], "m²": ["square metre", "square metres"], "m³": ["cubic metre", "cubic metres"],
    "mg": ["milligram", "milligrams"], "g": ["gram", "grams"], "kg": ["kilogram", "kilograms"], "s": ["second", "seconds"], "min": ["minute", "minutes"], "h": ["hour", "hours"],
    "hPa": ["hectopascal", "hectopascals"], "mbar": ["millibar", "millibars"], "bar": ["bar", "bars"], "lx": ["lux"], "dB": ["decibel", "decibels"], "bpm": ["beat per minute", "beats per minute"], "kcal": ["kilocalorie", "kilocalories"],
    "€/kWh": ["euro per kilowatt hour", "euros per kilowatt hour"], "€": ["euro", "euros"]
  },
  it: {
    "°C": ["grado", "gradi"], "°F": ["grado Fahrenheit", "gradi Fahrenheit"], "%": ["per cento"], "L": ["litro", "litri"], "mL": ["millilitro", "millilitri"],
    "W": ["watt"], "kW": ["chilowatt"], "Wh": ["wattora"], "kWh": ["chilowattora"], "MWh": ["megawattora"],
    "V": ["volt"], "A": ["ampere"], "Hz": ["hertz"], "ppm": ["parte per milione", "parti per milione"], "ppb": ["parte per miliardo", "parti per miliardo"],
    "µg/m³": ["microgrammo per metro cubo", "microgrammi per metro cubo"], "mg/m³": ["milligrammo per metro cubo", "milligrammi per metro cubo"], "W/m²": ["watt per metro quadrato"],
    "km/h": ["chilometro orario", "chilometri orari"], "m/s": ["metro al secondo", "metri al secondo"], "L/min": ["litro al minuto", "litri al minuto"],
    "mm": ["millimetro", "millimetri"], "cm": ["centimetro", "centimetri"], "m": ["metro", "metri"], "km": ["chilometro", "chilometri"], "m²": ["metro quadrato", "metri quadrati"], "m³": ["metro cubo", "metri cubi"],
    "mg": ["milligrammo", "milligrammi"], "g": ["grammo", "grammi"], "kg": ["chilogrammo", "chilogrammi"], "s": ["secondo", "secondi"], "min": ["minuto", "minuti"], "h": ["ora", "ore"],
    "hPa": ["ettopascal"], "mbar": ["millibar"], "bar": ["bar"], "lx": ["lux"], "dB": ["decibel"], "bpm": ["battito al minuto", "battiti al minuto"], "kcal": ["chilocaloria", "chilocalorie"],
    "€/kWh": ["euro al chilowattora"], "€": ["euro"]
  },
  de: {
    "°C": ["Grad"], "°F": ["Grad Fahrenheit"], "%": ["Prozent"], "L": ["Liter"], "mL": ["Milliliter"],
    "W": ["Watt"], "kW": ["Kilowatt"], "Wh": ["Wattstunde", "Wattstunden"], "kWh": ["Kilowattstunde", "Kilowattstunden"], "MWh": ["Megawattstunde", "Megawattstunden"],
    "V": ["Volt"], "A": ["Ampere"], "Hz": ["Hertz"], "ppm": ["Teil pro Million", "Teile pro Million"], "ppb": ["Teil pro Milliarde", "Teile pro Milliarde"],
    "µg/m³": ["Mikrogramm pro Kubikmeter"], "mg/m³": ["Milligramm pro Kubikmeter"], "W/m²": ["Watt pro Quadratmeter"],
    "km/h": ["Kilometer pro Stunde"], "m/s": ["Meter pro Sekunde"], "L/min": ["Liter pro Minute"],
    "mm": ["Millimeter"], "cm": ["Zentimeter"], "m": ["Meter"], "km": ["Kilometer"], "m²": ["Quadratmeter"], "m³": ["Kubikmeter"],
    "mg": ["Milligramm"], "g": ["Gramm"], "kg": ["Kilogramm"], "s": ["Sekunde", "Sekunden"], "min": ["Minute", "Minuten"], "h": ["Stunde", "Stunden"],
    "hPa": ["Hektopascal"], "mbar": ["Millibar"], "bar": ["Bar"], "lx": ["Lux"], "dB": ["Dezibel"], "bpm": ["Schlag pro Minute", "Schläge pro Minute"], "kcal": ["Kilokalorie", "Kilokalorien"],
    "€/kWh": ["Euro pro Kilowattstunde"], "€": ["Euro"]
  }
};
/* Other spellings of the same unit. */
const ACCV_ALIAS = { "l": "L", "ml": "mL", "KW": "kW", "Kw": "kW", "kwh": "kWh", "KWh": "kWh", "KWH": "kWh", "Kwh": "kWh", "l/min": "L/min", "BPM": "bpm", "PPM": "ppm",
  "\u03bcg/m³": "µg/m³", "µg/m3": "µg/m³", "\u03bcg/m3": "µg/m³", "ug/m3": "µg/m³", "mg/m3": "mg/m³", "W/m2": "W/m²", "m2": "m²", "m3": "m³", "Km": "km", "Kg": "kg", "lux": "lx", "º": "°C", "ºC": "°C", "°": "°C" };
const ACCV_SIGNS = {
  en: { "-": "minus ", to: " to ", "<": "less than ", ">": "more than ", "≤": "at most ", "≥": "at least ", "≈": "about ", "~": "about ", "±": "plus or minus " },
  it: { "-": "meno ", to: " a ", "<": "meno di ", ">": "più di ", "≤": "al massimo ", "≥": "almeno ", "≈": "circa ", "~": "circa ", "±": "più o meno " },
  de: { "-": "minus ", to: " bis ", "<": "weniger als ", ">": "mehr als ", "≤": "höchstens ", "≥": "mindestens ", "≈": "etwa ", "~": "etwa ", "±": "plus minus " }
};
const ACCV_NUM = "\\d+(?:[.,\\u00a0\\u202f]\\d+)*";
const ACCV_SAID = new RegExp("(^|[^\\p{L}\\p{N}.,:/])([-\\u2212]?)(" + ACCV_NUM + ")(?:\\s?[-\\u2013]\\s?(" + ACCV_NUM + "))?(?:\\s?(" +
  Object.keys(ACCV_UNITS.en).concat(Object.keys(ACCV_ALIAS)).sort(function (a, b) { return b.length - a.length; }).join("|") + ")(?![\\p{L}\\p{N}/'’]))?(?![\\p{N}:/])", "gu");
/* "1.180" and "18.2" as an engine of that language reads them; value: what the entity had, to tell 1.234 from 1234. */
function accvNumber(raw, lang, value) {
  const point = lang === "en" ? "." : ",", group = lang === "en" ? "," : ".";
  const parts = raw.split(/[^\d]/), last = parts[parts.length - 1], mark = raw.replace(/\d/g, "").slice(-1);
  if (parts.length === 1) return raw;
  const decimal = Number(parts.slice(0, -1).join("") + "." + last);
  const grouped = parts[0] !== "0" && parts[0].length <= 3 && parts.slice(1).every(function (p) { return p.length === 3; });
  if (grouped && mark !== point && !(parts.length === 2 && mark !== "\u00a0" && mark !== "\u202f" && typeof value === "number" && Math.abs(value - decimal) < 0.01)) return parts.join("");
  if (parts.length === 2 || (mark === point && raw.indexOf(group) >= 0)) return parts.slice(0, -1).join("") + point + last;
  return raw;
}
function accvSay(text, language, links) {
  const lang = String(language || "").split(/[-_]/)[0].toLowerCase(), units = ACCV_UNITS[lang], signs = ACCV_SIGNS[lang];
  let out = String(text);
  if (units) {
    out = out.replace(ACCV_SAID, function (all, before, minus, first, second, unit, at) {
      const start = at + before.length;
      const link = (links || []).find(function (l) { return l && l.start >= start && l.start <= start + 1; });
      /* without a unit only the thousands are sure: 7.30 can be a time, 2-3 a score */
      if (!unit) return second || !/^\d{1,3}([.,\u00a0\u202f]\d{3})+$/.test(first) ? all : before + (minus ? signs["-"] : "") + accvNumber(first, lang, link && link.value);
      const forms = units[ACCV_ALIAS[unit] || unit];
      return before + (minus ? signs["-"] : "") + accvNumber(first, lang, link && link.value) + (second ? signs.to + accvNumber(second, lang) : "") +
        " " + (first === "1" && !second ? forms[0] : forms[forms.length - 1]);
    });
    out = out.replace(/([<>≤≥≈~±])\s?(?=\d)/g, function (all, s) { return signs[s]; });
    if (lang === "it") out = out.replace(/(\d or[ae]) (?=\d+ minut)/g, "$1 e ");
  }
  return out.replace(/₂/g, "2").replace(/[*`]/g, "").replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "").normalize("NFC");
}
/* When each piece is spoken, as fractions 0-1. Speech engines do not tell it: this estimate gives
   digits the time their name takes and adds the pauses of the punctuation. */
function accvTiming(tokens, language) {
  let sum = 0;
  const w = tokens.map(function (k) {
    const said = accvSay(k.t, language), digits = (said.match(/\d/g) || []).length;
    let v = said.length - digits + 1 + digits * 4.5;
    if (/[.!?]$/.test(k.t)) v += 7; else if (/[,;:]$/.test(k.t)) v += 3.5;
    sum += v;
    return v;
  });
  let at = 0;
  return w.map(function (v) { const r = [at / sum, (at + v) / sum]; at += v; return r; });
}
/* Seconds, only until the real audio is loaded. */
function accvGuess(text) { return Math.max(2, String(text).length / 14); }
/* Text size by length: a 250 character tip must fit too. */
function accvSize(text, narrow) {
  const n = String(text).length + (narrow ? 60 : 0);
  return n <= 140 ? [25, 39] : n <= 200 ? [21, 34] : [18, 29];
}
/* Rows of history/history_during_period -> [ms, value]; offline or not numeric = null. */
function accvPoints(rows) {
  const out = [];
  for (const r of rows || []) {
    const raw = r.s !== undefined ? r.s : r.state;
    const at = r.lu !== undefined ? r.lu * 1000 : Date.parse(r.last_updated || r.last_changed);
    if (!isFinite(at)) continue;
    const v = raw === null || raw === undefined || String(raw).trim() === "" ? NaN : Number(raw);
    out.push([at, isFinite(v) ? v : null]);
  }
  return out;
}
/* 48 half hours: time weighted mean of a history; null where nothing is known. */
function accvBuckets(pts, start, end, n) {
  const step = (end - start) / n, out = [];
  for (let i = 0; i < n; i++) {
    const a = start + i * step, b = a + step;
    let area = 0, time = 0;
    for (let j = 0; j < pts.length; j++) {
      const from = Math.max(a, pts[j][0]), to = Math.min(b, j + 1 < pts.length ? pts[j + 1][0] : end);
      if (to > from && pts[j][1] !== null) { area += pts[j][1] * (to - from); time += to - from; }
    }
    out.push(time > 0 ? area / time : null);
  }
  return out;
}
function accvBeyond(v, limit) { return !!limit && v !== null && (limit[0] === "min" ? v < limit[1] : v > limit[1]); }
/* Loudness of the decoded audio in n slices, 0-1. */
function accvPeaks(data, n) {
  const size = Math.max(1, Math.floor(data.length / n)), out = [];
  let top = 0;
  for (let i = 0; i < n; i++) {
    let sum = 0, c = 0;
    for (let j = i * size; j < Math.min(data.length, (i + 1) * size); j += 8) { sum += data[j] * data[j]; c++; }
    const v = c ? Math.sqrt(sum / c) : 0;
    out.push(v); if (v > top) top = v;
  }
  return out.map(function (v) { return top ? v / top : 0; });
}
/* Wave shown before the first listen: always the same for the same text. */
function accvFakePeaks(text) {
  let h = 2166136261; const out = [];
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  for (let i = 0; i < ACCV_BARS; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6D2B79F5 | 0;
    out.push(0.12 + 0.88 * ((h >>> 8 & 1023) / 1023) * Math.abs(Math.sin(i * 0.5 + 1)));
  }
  return out;
}

/* The speech engine from tts/engine/list and the language as that engine spells it: Home Assistant
   refuses "it" when the engine only declares "it-IT". Without a choice, the first tts entity that
   speaks the language (tts.speak accepts only entities). */
function accvEngine(providers, wanted, language) {
  const norm = function (l) { return String(l).toLowerCase().replace("_", "-"); };
  const spell = function (p) {
    const all = (p && p.supported_languages) || [];
    return all.find(function (l) { return norm(l) === norm(language); }) ||
      all.find(function (l) { return norm(l).split("-")[0] === norm(language).split("-")[0]; }) || null;
  };
  const list = Array.isArray(providers) ? providers : [];
  if (wanted) return { id: wanted, language: spell(list.find(function (p) { return p.engine_id === wanted; })) || language };
  const p = list.find(function (x) { return String(x.engine_id).indexOf("tts.") === 0 && !x.deprecated && spell(x); });
  return p ? { id: p.engine_id, language: spell(p) } : null;
}

/* Language of the texts: the server writes in its own, the built-in analysis in the one of the user. */
function accvLanguage(hass, cfg) {
  const builtin = !(cfg.entity || cfg.summary_entity || cfg.score_entity || cfg.tip1_entity);
  return (!builtin && hass.config && hass.config.language) || accLang(hass);
}
/* The engine this configuration speaks with, null when there is none. */
async function accvFind(hass, cfg) {
  const lang = accvLanguage(hass, cfg), msg = { type: "tts/engine/list", language: lang };
  if (hass.config && hass.config.country) msg.country = hass.config.country;
  let found;
  try {
    const r = await hass.callWS(msg);
    found = accvEngine(r && r.providers, cfg.tts_entity, lang);
  } catch (e) { found = cfg.tts_entity ? { id: cfg.tts_entity, language: lang } : null; }
  if (found) found.voice = cfg.tts_voice || null;
  return found;
}
/* The voices of that engine: [{ value, label }], empty when it has only one. */
async function accvVoices(hass, cfg) {
  try {
    const engine = await accvFind(hass, cfg);
    if (!engine) return [];
    const r = await hass.callWS({ type: "tts/engine/voices", engine_id: engine.id, language: engine.language });
    return ((r && r.voices) || []).map(function (v) { return { value: v.voice_id, label: v.name || v.voice_id }; });
  } catch (e) { return []; }
}

/* Audio clips of the page, the most recently used last. */
const accvClips = new Map();
const accvLive = new Set();
function accvKey(engine, language, voice, text) { return [engine, language, voice || "", text].join("|"); }
function accvOptions(voice) { return voice ? { options: { voice: voice } } : {}; }
function accvForget(key) {
  const c = accvClips.get(key);
  if (!c) return;
  accvClips.delete(key);
  c.then(function (clip) { URL.revokeObjectURL(clip.url); }).catch(function () {});
}
function accvTrim() {
  const busy = [];
  accvLive.forEach(function (v) { if (v.on || v.busy) busy.push(v.key(v.sc), v.key(v.sc + 1)); });
  for (const key of Array.from(accvClips.keys())) {
    if (accvClips.size <= ACCV_CLIPS_MAX) return;
    if (busy.indexOf(key) < 0) accvForget(key);
  }
}
/* Audio of one message: whole file, so that length and wave are the real ones. */
function accvLoad(hass, engine, language, voice, text) {
  const key = accvKey(engine, language, voice, text);
  let clip = accvClips.get(key);
  if (clip) accvClips.delete(key);
  else {
    clip = accvFetch(hass, engine, language, voice, text);
    clip.catch(function () { if (accvClips.get(key) === clip) accvClips.delete(key); });
  }
  accvClips.set(key, clip);
  accvTrim();
  return clip;
}
async function accvFetch(hass, engine, language, voice, text) {
  const r = await hass.callApi("POST", "tts_get_url", Object.assign({ engine_id: engine, message: text, language: language, cache: true }, accvOptions(voice)));
  /* path, not url: behind a proxy the absolute one can be unreachable */
  const res = await fetch(hass.hassUrl ? hass.hassUrl(r.path) : r.path);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const buf = await res.arrayBuffer();
  if (!buf.byteLength) throw new Error("empty audio");
  const type = res.headers.get("content-type") || "audio/mpeg";
  let duration = accvGuess(text), peaks = accvFakePeaks(text);
  try {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const audio = await new Ctx(1, 1, 22050).decodeAudioData(buf.slice(0));
    duration = audio.duration; peaks = accvPeaks(audio.getChannelData(0), ACCV_BARS);
  } catch (e) { /* the player may still know the format: keep the estimate */ }
  return { url: URL.createObjectURL(new Blob([buf], { type: type })), duration: duration, peaks: peaks };
}

/* Colours: [r, g, b] 0-255, contrast as in WCAG 2. */
function accvLum(c) {
  const f = c.map(function (x) { const v = x / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
}
function accvContrast(a, b) {
  const x = accvLum(a), y = accvLum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function accvMix(a, b, part) { return a.map(function (v, i) { return v * part + b[i] * (1 - part); }); }
/* The colour nearest to "color", from "part" of it down, readable (4.5:1) on every background. */
function accvInk(color, towards, grounds, part) {
  for (let p = part; p > 0; p -= 0.04) {
    const c = accvMix(color, towards, p);
    if (grounds.every(function (g) { return accvContrast(c, g) >= 4.6; })) return c;
  }
  return towards;
}
function accvHue(c) {
  const hi = Math.max.apply(null, c), d = hi - Math.min.apply(null, c);
  if (d < 40) return null;
  const h = hi === c[0] ? (c[1] - c[2]) / d : hi === c[1] ? 2 + (c[2] - c[0]) / d : 4 + (c[0] - c[1]) / d;
  return (h * 60 + 360) % 360;
}
/* Readable variants of the colour of the card. "mark": the orange of the limits looks like it. */
function accvTones(accent, card, text, second, error, dark) {
  const far = dark ? [255, 255, 255] : [0, 0, 0], night = [0, 32, 46];
  const soft = accvMix(accent, card, 0.18), chart = accvMix(text, card, 0.06), hue = accvHue(accent);
  return {
    act: accvInk(accvMix(accent, dark ? text : far, dark ? 0.78 : 0.62), far, [card, soft], 1),
    on: accvContrast(night, accent) >= 4.5 ? night : accvContrast([0, 0, 0], accent) > accvContrast([255, 255, 255], accent) ? [0, 0, 0] : [255, 255, 255],
    second: accvInk(second, text, [card, soft, chart], 1),
    error: accvInk(error, far, [card, soft, chart], 1),
    mark: hue !== null && Math.min(Math.abs(hue - 33), 360 - Math.abs(hue - 33)) < 45
  };
}

class AccvVoice {
  /* o: root (the ha-card), hass(), t(key, vars), num(value, decimals), time(ms), name(entity), unit(entity),
     data: { messages, links, summary: false when the messages are only tips }, engine (null: none, undefined: not
     known yet), language, voice (null: the default one), speakers: [{ id: null = here, name }], out: index of the speaker, onOut(index),
     history(ids) -> { at: when it was asked, data: { id: [[ms, value]] } } */
  constructor(o) {
    this.o = o; this.sc = 0; this.q = 0; this.sel = null; this.hv = null; this.on = false; this.busy = false; this.err = null;
    this.out = o.speakers[o.out] ? o.out : 0; this.run = 0; this.hist = {}; this.audio = null; this.info = {}; this.sent = false; this.dead = false;
    const self = this;
    this.onShow = function () { if (!document.hidden && self.on) self.frame(); };
    document.addEventListener("visibilitychange", this.onShow);
    accvLive.add(this);
    this.build();
  }
  $(s) { return this.o.root.querySelector(s); }
  key(i) { return accvKey(this.o.engine, this.o.language, this.o.voice, this.say[i]); }
  icon(p, n) { return '<svg width="' + n + '" height="' + n + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + p + '"/></svg>'; }
  build() {
    const o = this.o, D = o.data, self = this, el = o.root.querySelector(".voice");
    el.innerHTML = '<div class="vtext"></div><div class="vbox"><div class="vtop"><div class="vlab" aria-live="polite"><div class="v1"></div><div class="v2"></div></div>' +
      '<button class="vspk" type="button"><ha-icon icon="mdi:speaker"></ha-icon><span></span></button></div><div class="vrow">' +
      '<button class="vplay" type="button"></button><div class="vbars" role="img"></div></div></div><div class="vtrk"></div>' +
      '<div class="vnav"><button class="vprev" type="button">' + this.icon(ACCV_IC.prev, 28) + '</button><span></span><button class="vnext" type="button">' + this.icon(ACCV_IC.next, 28) + "</button></div>";
    this.tok = D.messages.map(function (m, i) { return accvTokens(m, D.links[i]); });
    this.tim = this.tok.map(function (tk) { return accvTiming(tk, o.language); });
    this.say = D.messages.map(function (m, i) { return accvSay(m, o.language, D.links[i]); });
    const box = this.$(".vtext");
    this.nodes = this.tok.map(function (tk, i) {
      const p = document.createElement("div");
      p.className = "vmsg";
      const list = tk.map(function (k, j) {
        const n = document.createElement(k.link ? "button" : "span");
        n.textContent = k.t;
        if (k.link) {
          const lim = k.link.limit;
          n.type = "button"; n.className = "vnum" + (accvBeyond(k.link.value, lim) ? " warn " + lim[0] : "");
          if (lim) n.setAttribute("aria-label", k.t + ", " + self.limit(lim));
          n.addEventListener("click", function () {
            const was = self.sel === j && !self.on && !!o.engine;
            self.stop(); self.sel = was ? null : j; self.hv = null; self.err = null; self.need(); self.draw();
          });
        }
        if (j && tk[j - 1].e < k.s) p.appendChild(document.createTextNode(" "));
        p.appendChild(n);
        return n;
      });
      box.appendChild(p);
      return { p: p, list: list };
    });
    this.fit();
    if (typeof ResizeObserver === "function") { this.ro = new ResizeObserver(function () { self.fit(); }); this.ro.observe(o.root); }
    const bars = this.$(".vbars");
    this.bars = [];
    for (let i = 0; i < ACCV_BARS; i++) { const b = document.createElement("span"); b.style.left = (i * 100 / ACCV_BARS).toFixed(2) + "%"; b.style.transitionDelay = i * 6 + "ms"; bars.appendChild(b); this.bars.push(b); }
    this.line = document.createElement("i"); bars.appendChild(this.line);
    const at = function (e) { const r = bars.getBoundingClientRect(); return Math.max(0, Math.min(ACCV_BARS - 1, Math.floor((e.clientX - r.left) / r.width * ACCV_BARS))); };
    const hover = function (e) { if (self.sel === null || self.on) return; const i = at(e); if (i !== self.hv) { self.hv = i; self.draw(); } };
    bars.addEventListener("pointermove", hover); bars.addEventListener("pointerdown", hover);
    bars.addEventListener("pointerleave", function () { if (self.hv !== null) { self.hv = null; self.draw(); } });
    bars.addEventListener("click", function (e) { if (o.engine && (self.sel === null || self.on) && o.speakers[self.out].id === null) self.play(self.sc, at(e) / ACCV_BARS); });
    this.$(".vplay").addEventListener("click", function () { if (self.on || self.busy) { self.stop(); self.draw(); } else self.play(self.q >= 1 ? 0 : self.sc, self.q >= 1 ? 0 : self.q); });
    this.$(".vspk").addEventListener("click", function () { self.stop(); self.q = 0; self.err = null; self.out = (self.out + 1) % o.speakers.length; if (o.onOut) o.onOut(self.out); self.draw(); });
    this.$(".vprev").addEventListener("click", function () { self.go(self.sc - 1); });
    this.$(".vnext").addEventListener("click", function () { self.go(self.sc + 1); });
    const trk = this.$(".vtrk");
    D.messages.forEach(function () { const a = document.createElement("span"); a.appendChild(document.createElement("b")); trk.appendChild(a); });
    /* Without a voice the box is only the chart: gone when no message has a number, else its place is kept. */
    this.$(".vbox").hidden = o.engine === null && !this.tok.some(function (tk) { return tk.some(function (k) { return k.link; }); });
    if (o.engine === null) this.sel = this.first();
    this.need(); this.draw();
  }
  /* Text size of every message, again when the width changes. */
  fit() {
    const w = this.o.root.clientWidth, narrow = w > 0 && w < 360, self = this;
    if (narrow === this.narrow) return;
    this.narrow = narrow;
    this.nodes.forEach(function (n, i) {
      const sz = accvSize(self.o.data.messages[i], narrow);
      n.p.style.fontSize = sz[0] + "px"; n.p.style.lineHeight = sz[1] + "px"; n.p.style.setProperty("--v-pill", (sz[1] - 5) + "px");
    });
  }
  limit(l) { return this.o.t(l[0] === "min" ? "v_min" : "v_max", { v: this.o.num(l[1]) }); }
  first() { const i = this.tok[this.sc].findIndex(function (k) { return k.link; }); return i < 0 ? null : i; }
  go(i) {
    if (i < 0 || i >= this.tok.length) return;
    const was = this.on || this.busy;
    this.stop(); this.sc = i; this.q = 0; this.hv = null; this.err = null;
    this.sel = i || !this.o.engine ? this.first() : null;
    if (was) this.play(i, 0); else { this.need(); this.draw(); }
  }
  /* History of the linked entities: one request, only for what is shown, kept for 15 minutes. */
  async need() {
    const self = this, ids = [], now = Date.now();
    this.tok[this.sc].forEach(function (k) {
      if (!k.link || ids.indexOf(k.link.entity_id) >= 0) return;
      const h = self.hist[k.link.entity_id];
      if (!h || now - h.at > ACCV_HIST_MS) ids.push(k.link.entity_id);
    });
    if (!ids.length) return;
    /* an old chart stays until the new one is here */
    ids.forEach(function (id) { const old = self.hist[id]; self.hist[id] = { at: now, start: old ? old.start : 0, v: old ? old.v : null }; });
    let h = {}, end = now, at = now;
    try { const r = await this.o.history(ids); h = r.data; at = end = r.at; } catch (e) { at = now - ACCV_HIST_MS + 60000; /* shown as no history, asked again in a minute */ }
    const start = end - ACCV_DAY;
    ids.forEach(function (id) { self.hist[id] = { at: at, start: start, v: accvBuckets(h[id] || [], start, end, ACCV_BARS) }; });
    this.draw();
  }
  mediaStop(id) {
    Promise.resolve(this.o.hass().callService("media_player", "media_stop", { entity_id: id })).catch(function () {});
  }
  stop() {
    this.run++;
    if (this.audio) this.audio.pause();
    if (this.timer) { cancelAnimationFrame(this.timer); this.timer = 0; }
    clearTimeout(this.wait);
    const sp = this.o.speakers[this.out];
    if (sp.id && (this.on || this.busy)) this.q = 0;
    /* only what the coach started: not the music that was playing while the voice was being prepared */
    if (sp.id && this.sent) this.mediaStop(sp.id);
    this.sent = false; this.on = false; this.busy = false; this.gap = false;
  }
  async play(i, from) {
    this.stop();
    const run = this.run, o = this.o, sp = o.speakers[this.out], self = this, text = this.say[i];
    this.sc = i; this.q = sp.id ? 0 : from; this.sel = null; this.hv = null; this.err = null; this.busy = true;
    if (!sp.id) accvLive.forEach(function (v) { if (v !== self && (v.on || v.busy) && !v.o.speakers[v.out].id) { v.stop(); v.draw(); } });
    this.need(); this.draw();
    if (!this.audio) this.audio = new Audio();
    const audio = this.audio;
    /* The tap must start the player at once, or phones refuse to play after the download. */
    if (!sp.id && !this.unlocked) { audio.src = ACCV_SILENCE; Promise.resolve(audio.play()).catch(function () {}); this.unlocked = true; }
    try {
      const clip = await accvLoad(o.hass(), o.engine, o.language, o.voice, text);
      if (run !== this.run) return;
      this.info[i] = clip;
      if (i + 1 < this.tok.length) accvLoad(o.hass(), o.engine, o.language, o.voice, this.say[i + 1]).then(function (c) { self.info[i + 1] = c; }).catch(function () {});
      if (sp.id) {
        this.sent = true;
        await o.hass().callService("tts", "speak", Object.assign({ media_player_entity_id: sp.id, message: text, language: o.language, cache: true }, accvOptions(o.voice)), { entity_id: o.engine }, false);
        /* stopped while the speaker was being called: the message must not start later */
        if (run !== this.run) { if (!this.on && !this.busy) this.mediaStop(sp.id); return; }
        /* the clock starts when the speaker says it is playing, or after 4 seconds */
        const t0 = Date.now();
        while (run === this.run && Date.now() - t0 < 4000 && (o.hass().states[sp.id] || {}).state !== "playing") await accDelay(100);
        if (run !== this.run) return;
        const began = performance.now();
        this.clock = function () { return (performance.now() - began) / 1000 / clip.duration; };
        this.wait = setTimeout(function () { self.done(run); }, clip.duration * 1000);
      } else {
        audio.onended = null; audio.onpause = null;
        audio.src = clip.url;
        audio.currentTime = from * clip.duration;
        await audio.play();
        if (run !== this.run) return;
        this.clock = function () { return audio.currentTime / (isFinite(audio.duration) && audio.duration > 0 ? audio.duration : clip.duration); };
        /* events and not the animation, which stops when the page is hidden */
        audio.onended = function () { self.done(run); };
        /* paused by the phone: a call, the headphones, the media keys */
        audio.onpause = function () { if (run === self.run && self.on && !audio.ended) { self.stop(); self.draw(); } };
        if (audio.ended) { this.on = true; this.done(run); return; }
      }
      this.busy = false; this.on = true;
      this.frame();
    } catch (e) {
      if (run !== this.run) return;
      this.sent = false; this.stop(); this.q = 0; this.err = accErrText(e); this.draw();
    }
  }
  /* One animation frame: only while the voice speaks and the page is visible. */
  frame() {
    const self = this, run = this.run;
    cancelAnimationFrame(this.timer); this.timer = 0;
    if (!this.on || this.gap) return;
    this.q = Math.min(1, this.clock());
    this.follow(); this.draw();
    if (!document.hidden) this.timer = requestAnimationFrame(function () { if (run === self.run) self.frame(); });
  }
  /* A message is over: the next one, or the end. */
  done(run) {
    if (run !== this.run) return;
    const self = this, more = this.sc + 1 < this.tok.length;
    this.sent = false; this.stop(); /* the speaker is already silent */
    const mine = this.run;
    this.q = 1; this.sel = null;
    if (more) {
      this.on = true; this.gap = true;
      this.wait = setTimeout(function () { if (mine === self.run) self.play(self.sc + 1, 0); }, this.o.speakers[this.out].id ? 900 : 500);
    }
    this.draw();
  }
  /* The chart of a number stays for about three seconds after it is said. */
  follow() {
    const tm = this.tim[this.sc], tk = this.tok[this.sc], d = this.info[this.sc].duration;
    let hit = null;
    for (let j = 0; j < tk.length; j++) if (tk[j].link && this.q >= tm[j][0] && (this.q - tm[j][1]) * d < 3) hit = j;
    this.sel = hit;
  }
  draw() {
    if (this.dead) return;
    const self = this, o = this.o, t = o.t, L = this.tok[this.sc], tm = this.tim[this.sc], live = this.on || this.q > 0, act = this.on || this.busy;
    const k = this.sel === null ? null : L[this.sel], link = k && k.link, hist = link ? this.hist[link.entity_id] : null, H = hist ? hist.v : null;
    this.nodes.forEach(function (n, i) {
      const cur = i === self.sc;
      n.p.style.visibility = cur ? "visible" : "hidden"; n.p.setAttribute("aria-hidden", String(!cur));
      if (!cur) return;
      n.list.forEach(function (x, j) {
        if (L[j].link) { x.setAttribute("aria-pressed", String(self.sel === j)); return; }
        const c = !live ? "" : self.q >= tm[j][1] ? "" : self.q >= tm[j][0] ? "now" : "todo";
        if (x.className !== c) x.className = c;
      });
    });
    const chart = !!(link && H && H.some(function (v) { return v !== null; }));
    const known = chart ? H.filter(function (v) { return v !== null; }) : [];
    const show = function (v) { const u = o.unit(link.entity_id); return o.num(v, Math.abs(v) < 100 ? 1 : 0) + (u ? " " + u : ""); };
    let l1, l2, alt = t("v_msg");
    if (link) {
      l1 = o.name(link.entity_id);
      l2 = H === null ? t("v_loading") : !chart ? t("v_nohist") : t("v_24h") + (link.limit ? ", " + this.limit(link.limit) : "");
      alt = chart ? t("v_bars", { name: l1, min: show(Math.min.apply(null, known)), max: show(Math.max.apply(null, known)) }) : l1 + ", " + l2;
      if (chart && this.hv !== null) {
        const v = H[this.hv];
        l1 = v === null ? "--" : show(v);
        l2 = this.hv === ACCV_BARS - 1 ? t("v_now") : o.time(hist.start + (this.hv + 0.5) * ACCV_DAY / ACCV_BARS);
      }
    } else {
      const sec = this.info[this.sc] ? this.info[this.sc].duration : accvGuess(this.say[this.sc]);
      const left = Math.max(0, Math.round(sec * (1 - (this.q >= 1 ? 0 : this.q)))), mm = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
      l1 = t("v_msg"); l2 = this.busy ? t("v_prep") : live && this.q < 1 ? t("v_left", { t: mm }) : this.info[this.sc] ? mm : t("v_about", { t: mm });
    }
    if (this.err) { l1 = t("v_msg"); l2 = t("v_err", { error: this.err }); }
    const set = function (s, v) { const e = self.$(s); if (e.textContent !== v) e.textContent = v; };
    this.$(".vlab").setAttribute("aria-live", act || this.hv !== null ? "off" : "polite");
    set(".v1", l1); set(".v2", l2); this.$(".v2").classList.toggle("err", !!this.err);
    this.$(".vbox").classList.toggle("chart", chart);
    this.$(".vbox").style.visibility = o.engine === undefined || (o.engine === null && !link) ? "hidden" : "";
    if (this.alt !== alt) { this.alt = alt; this.$(".vbars").setAttribute("aria-label", alt); }
    this.line.style.opacity = "0";
    if (chart) {
      const vals = known.concat(link.limit ? [link.limit[1]] : []);
      let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
      lo -= (hi - lo) * 0.35;
      const y = function (v) { return 8 + (v - lo) / (hi - lo) * 84; };
      this.bars.forEach(function (b, i) {
        const v = H[i], h = v === null ? 2 : y(v);
        b.style.top = (92 - h).toFixed(1) + "px"; b.style.height = h.toFixed(1) + "px";
        b.className = v === null ? "" : self.hv === i ? "hov" : accvBeyond(v, link.limit) ? "warn" : "ok";
      });
      if (link.limit) { this.line.style.top = (91 - y(link.limit[1])).toFixed(1) + "px"; this.line.style.opacity = ".7"; }
    } else {
      const p = this.info[this.sc] ? this.info[this.sc].peaks : accvFakePeaks(this.say[this.sc]);
      this.bars.forEach(function (b, i) {
        const h = link || !o.engine ? 2 : Math.max(6, p[i] * 86);
        b.style.top = (46 - h / 2).toFixed(1) + "px"; b.style.height = h.toFixed(1) + "px";
        b.className = live && i / ACCV_BARS < self.q ? "ok" : "";
      });
    }
    const pb = this.$(".vplay");
    pb.hidden = !o.engine;
    if (pb._a !== act) { pb._a = act; pb.innerHTML = this.icon(act ? ACCV_IC.stop : ACCV_IC.play, 32); }
    pb.setAttribute("aria-label", t(act ? "v_stop" : "v_play")); pb.classList.toggle("busy", this.busy);
    const sb = this.$(".vspk"); sb.hidden = !o.engine || o.speakers.length < 2;
    set(".vspk span", o.speakers[this.out].name); sb.setAttribute("aria-label", t("v_spk", { name: o.speakers[this.out].name }));
    const n = this.tok.length, lead = o.data.summary === false ? 0 : 1, tips = n - lead;
    this.$(".vtrk").querySelectorAll("b").forEach(function (b, i) { b.style.width = (i < self.sc ? 100 : i > self.sc ? 0 : self.on ? self.q * 100 : 100) + "%"; });
    set(".vnav span", this.sc >= lead ? t("v_tip", { i: this.sc + 1 - lead, n: tips }) : tips > 1 ? t("v_sumn", { n: tips }) : tips === 1 ? t("v_sum1") : t("v_sum0"));
    const a = this.$(".vprev"), z = this.$(".vnext");
    a.disabled = this.sc === 0; z.disabled = this.sc === n - 1; a.setAttribute("aria-label", t("v_prev")); z.setAttribute("aria-label", t("v_next"));
    this.$(".vnav").hidden = n < 2; this.$(".vtrk").hidden = n < 2;
  }
  /* "drop": the texts are gone for good, so are their clips (unless another card shows them). */
  destroy(drop) {
    this.stop(); this.dead = true;
    accvLive.delete(this);
    document.removeEventListener("visibilitychange", this.onShow);
    if (this.ro) this.ro.disconnect();
    if (this.audio) { this.audio.onended = null; this.audio.onpause = null; this.audio.removeAttribute("src"); this.audio = null; }
    if (!drop) return;
    const used = [];
    accvLive.forEach(function (v) { v.tok.forEach(function (x, i) { used.push(v.key(i)); }); });
    for (let i = 0; i < this.tok.length; i++) if (used.indexOf(this.key(i)) < 0) accvForget(this.key(i));
  }
}

/* Only in the page with the voice layout: the other layouts never see these rules. */
const ACCV_CSS = `
ha-card{--v-ac:var(--acc-color);--v-act:var(--acc-color);--v-acs:color-mix(in srgb,var(--acc-color) 18%,transparent);
--v-sf:color-mix(in srgb,var(--primary-text-color) 6%,transparent);--v-sf2:color-mix(in srgb,var(--primary-text-color) 14%,transparent);--v-w:#ffb74d;--v-wt:#ffb74d;--v-ws:rgba(255,183,77,.18);--v-onw:#1b1b1b;--v-ona:#00202e;
--v-sec:var(--secondary-text-color);--v-err:var(--error-color,#db4437);padding:15px}
ha-card.light{--v-w:#b45500;--v-wt:#a14a00;--v-ws:rgba(230,115,0,.15);--v-onw:#fff}
.voice{display:flex;flex-direction:column;gap:14px;color:var(--primary-text-color)}
.voice button{font:inherit;color:inherit;cursor:pointer;border:0;margin:0;padding:0;background:none;touch-action:manipulation}
.voice button:focus-visible,.hs:focus-visible,.refresh:focus-visible{outline:2px solid var(--primary-text-color);outline-offset:2px}
.voice svg{display:block}
.vtext{display:grid;font-weight:400;overflow-wrap:anywhere}
.vmsg{grid-area:1/1;min-width:0}
.vmsg span{transition:color .2s}.vmsg .now{color:var(--v-act)}.vmsg .todo{color:var(--secondary-text-color)}
.voice .vnum{position:relative;display:inline-block;vertical-align:baseline;border-radius:10px;padding:0 8px;background:var(--v-acs);color:var(--v-act);font-weight:500;line-height:var(--v-pill,34px);white-space:nowrap;transition:background .3s,color .3s}
.voice .vnum::after{content:"";position:absolute;inset:-5px -3px}
.voice .vnum.warn{background:var(--v-ws);color:var(--v-wt)}
.voice .vnum[aria-pressed=true]{background:var(--v-act);color:var(--ha-card-background,var(--card-background-color,#fff))}
.voice .vnum.warn[aria-pressed=true]{background:var(--v-w);color:var(--v-onw)}
.mark .vnum.warn::before{content:"▲";font-size:.6em;margin-right:5px;vertical-align:.2em}.mark .vnum.warn.min::before{content:"▼"}
.vbox{background:var(--v-acs);border-radius:20px;padding:12px 14px 12px 12px;transition:background .4s}.vbox.chart{background:var(--v-sf)}
.vtop{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding-left:4px}
.vlab{min-width:0;flex:1}.v1{font-size:14px;line-height:20px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v2{font-size:12px;line-height:16px;color:var(--v-sec);overflow-wrap:anywhere}.v2.err{color:var(--v-err)}
.voice .vspk{min-height:44px;max-width:45%;padding:0 4px 0 10px;display:flex;align-items:center;gap:6px;font-size:14px;font-weight:500}
.vspk span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vspk ha-icon{--mdc-icon-size:20px;flex:none}
.vrow{display:flex;align-items:center;gap:14px;margin-top:6px}
.voice .vplay{width:64px;height:64px;border-radius:32px;background:var(--v-ac);color:var(--v-ona);display:flex;align-items:center;justify-content:center;flex:none}
.vplay.busy{animation:accvbusy 1s ease-in-out infinite alternate}@keyframes accvbusy{to{opacity:.45}}
.vbars{position:relative;flex:1;height:92px;touch-action:pan-y;cursor:pointer}
.vbars span{position:absolute;width:1.35%;border-radius:2px;background:var(--v-sf2);transition:top .55s cubic-bezier(.3,1.2,.5,1),height .55s cubic-bezier(.3,1.2,.5,1),background .3s}
.vbars .ok{background:var(--v-act)}.vbars .warn{background:var(--v-w)}.vbars .hov{background:var(--primary-text-color)}
.vbars i{position:absolute;left:0;right:0;border-top:2px dashed var(--primary-text-color);opacity:0;transition:opacity .4s,top .5s}
.vtrk{display:flex;gap:6px}.vtrk span{flex:1;height:4px;border-radius:2px;background:var(--v-sf2);overflow:hidden}.vtrk b{display:block;height:4px;border-radius:2px;background:var(--v-ac)}
.vnav{display:flex;gap:8px;align-items:center}.vnav span{flex:1;text-align:center;font-size:14px;line-height:20px;color:var(--secondary-text-color)}
.voice .vnav button{width:64px;height:52px;border-radius:26px;background:var(--v-sf2);display:flex;align-items:center;justify-content:center;flex:none}.voice .vnav button:disabled{opacity:.35;cursor:default}
.head{gap:12px;min-height:44px;padding:0;margin-bottom:14px}.hic{width:40px;height:40px;min-width:40px;background:var(--v-acs);color:var(--v-act)}.hic ha-icon{--mdc-icon-size:24px}
.htitle{font-size:14px;font-weight:500;line-height:20px}.hsub{line-height:16px;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow-wrap:anywhere}.hsub.err{color:var(--v-err)}
.hs{font:inherit;min-width:44px;min-height:44px;border:0;margin:0;padding:0;background:none;color:var(--primary-text-color);text-align:right;cursor:pointer;flex:none;max-width:40%}.hs:disabled{cursor:default}
.hs b{display:block;font-size:30px;font-weight:400;line-height:32px}.hs span{display:block;font-size:12px;line-height:16px;font-weight:400}
.refresh{width:44px;height:44px;min-width:44px;margin:0 -8px 0 -6px}
.box{margin-bottom:0}
@media (prefers-reduced-motion:reduce){.voice *,.refresh ha-icon{animation:none!important;transition:none!important}}
`;

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

const ACC_CSS =
  ":host{display:block}" +
  "ha-card{padding:12px 16px 14px;height:100%;box-sizing:border-box}" +
  ".head{display:flex;align-items:center;gap:10px;padding:2px 0 10px}" +
  ".hic{width:38px;height:38px;min-width:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;" +
  "color:var(--acc-color);background:color-mix(in srgb, var(--acc-color) 20%, transparent)}" +
  ".hic ha-icon{--mdc-icon-size:21px}" +
  ".ht{flex:1;min-width:0}" +
  ".htitle{font-size:16px;font-weight:600;color:var(--primary-text-color);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".hsub{font-size:12px;color:var(--secondary-text-color);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".hsub.err{color:var(--error-color, #db4437)}" +
  ".refresh{width:36px;height:36px;min-width:36px;border-radius:50%;border:none;background:none;padding:0;display:flex;" +
  "align-items:center;justify-content:center;cursor:pointer;color:var(--secondary-text-color)}" +
  ".refresh:hover{background:color-mix(in srgb, var(--primary-text-color) 8%, transparent)}" +
  ".refresh:focus-visible{outline:2px solid var(--primary-color);outline-offset:1px}" +
  ".refresh[hidden]{display:none}" +
  ".refresh.spin ha-icon{animation:accspin 1s linear infinite}" +
  "@keyframes accspin{from{transform:rotate(0)}to{transform:rotate(360deg)}}" +
  "[hidden]{display:none !important}" +
  ".scorerow{display:flex;align-items:baseline;gap:6px}" +
  ".score{font-size:26px;font-weight:700;color:var(--primary-text-color);line-height:1}" +
  ".scoremax{font-size:13px;color:var(--secondary-text-color)}" +
  ".band{margin-left:auto;font-size:13px;font-weight:600}" +
  ".bar{height:8px;border-radius:4px;background:color-mix(in srgb, var(--primary-text-color) 12%, transparent);overflow:hidden}" +
  ".sbar{margin:8px 0 12px}" +
  ".fill{height:100%;border-radius:4px;transition:width .4s ease}" +
  ".box{border-radius:14px;background:color-mix(in srgb, var(--primary-text-color) 7%, transparent);padding:10px 12px;" +
  "display:flex;gap:10px;align-items:flex-start;margin-bottom:12px}" +
  ".box ha-icon{--mdc-icon-size:18px;color:var(--secondary-text-color);margin-top:1px;flex:none}" +
  ".summary{font-size:13.5px;font-style:italic;color:var(--primary-text-color);line-height:1.45;min-width:0}" +
  ".msg{font-size:13px;color:var(--secondary-text-color);line-height:1.45;min-width:0}" +
  ".msg.err{color:var(--error-color, #db4437)}" +
  ".stats{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}" +
  ".stat{display:flex;align-items:center;gap:6px;border:1px solid var(--divider-color);border-radius:12px;padding:6px 10px;min-width:0}" +
  ".stat ha-icon{--mdc-icon-size:16px;color:var(--acc-color)}" +
  ".statv{font-size:13px;font-weight:700;color:var(--primary-text-color);white-space:nowrap}" +
  ".statv.warn{color:var(--warning-color, #ff9800)}" +
  ".statn{font-size:11.5px;color:var(--secondary-text-color);white-space:nowrap}" +
  ".tipshead{font-size:12px;font-weight:600;letter-spacing:.8px;text-transform:uppercase;color:var(--secondary-text-color);margin:2px 0 8px}" +
  ".tipshead b{color:var(--acc-color)}" +
  ".tip{border-radius:12px;background:color-mix(in srgb, var(--primary-text-color) 6%, transparent);" +
  "border-left:4px solid var(--tipc);padding:8px 12px 9px;margin-bottom:8px}" +
  ".chip{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--tipc);" +
  "background:color-mix(in srgb, var(--tipc) 16%, transparent);border-radius:9px;padding:2px 8px;margin-bottom:4px}" +
  ".tiptext{font-size:13px;color:var(--primary-text-color);line-height:1.45}" +
  ".conf{display:flex;align-items:center;gap:10px;margin-top:12px}" +
  ".conflab{font-size:12px;font-weight:600;letter-spacing:.8px;text-transform:uppercase;color:var(--secondary-text-color)}" +
  ".conf .bar{flex:1;height:7px}" +
  ".confval{font-size:12px;font-weight:600;color:var(--primary-text-color);white-space:nowrap}" +
  ".graph{margin-top:12px;padding-top:10px;border-top:1px solid var(--divider-color);cursor:pointer}" +
  ".ghead{display:flex;align-items:baseline;gap:8px;margin-bottom:4px}" +
  ".gval{font-size:16px;font-weight:700;color:var(--primary-text-color);white-space:nowrap}" +
  ".gname{font-size:12px;color:var(--secondary-text-color);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".ghead ha-icon{--mdc-icon-size:16px;color:var(--secondary-text-color)}" +
  ".gplot svg{display:block;width:100%;height:56px}";

class AiCoachCard extends HTMLElement {
  static getConfigElement() { return document.createElement(ACC_EDITOR_TAG); }
  /* A working card for the picker: environmental sensors of the instance, if any. */
  static getStubConfig(hass) {
    const lang = accLang(hass);
    const coach = accFirstCoach(hass);
    if (coach) return { entity: coach };
    const states = (hass && hass.states) || {};
    const wanted = ["temperature", "humidity", "carbon_dioxide", "pm25", "volatile_organic_compounds"];
    const ids = Object.keys(states).filter(function (id) {
      return id.indexOf("sensor.") === 0 && wanted.indexOf(states[id].attributes && states[id].attributes.device_class) >= 0;
    }).sort().slice(0, 8);
    const cfg = { name: "Comfort", icon: "mdi:home-thermometer", color: "light-blue", topic: accT(lang, "stub_topic") };
    if (ids.length) cfg.entities = ids;
    return cfg;
  }

  constructor() {
    super();
    this._legacy = false;
    this._tpl = {};
    this._unsubs = [];
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    const base = Object.assign({}, ACC_DEFAULTS, this._legacy ? { layout: "compact" } : {});
    this._c = Object.assign(base, config);
    if (ACC_LAYOUTS.indexOf(this._c.layout) < 0) this._c.layout = this._legacy ? "compact" : ACC_DEFAULTS.layout;
    this._key = accCardKey(this._c);
    this._built = false;
    this._sig = null;
    this._graph = null;
    this._lastGraph = 0;
    this._error = null;
    this._lastAttempt = 0;
    this._unsubscribe();
    this._dropVoice();
    this._tts = undefined;
    this._ttsSeen = "";
    this._out = 0;
    if (this.isConnected) { this._build(); this._subscribe(); }
  }

  getCardSize() { return this._c && this._c.layout === "compact" ? 5 : 7; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }

  connectedCallback() {
    accCards.add(this);
    if (!this._built && this._c) this._build();
    else if (this._voice()) { this._sig = null; this._update(); }
    this._subscribe();
    const self = this;
    if (!this._timer) this._timer = setInterval(function () { self._tick(); }, 60000);
  }
  disconnectedCallback() {
    accCards.delete(this);
    this._dropVoice();
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    this._unsubscribe();
  }

  /* Analysis mode: "entities" when helpers are linked, "builtin" otherwise. */
  _mode() {
    const c = this._c;
    if (c.entity) return "coach";
    if (c.summary_entity || c.score_entity || c.tip1_entity) return "entities";
    return "builtin";
  }
  _full() { return this._c.layout === "full"; }
  _voice() { return !!this._c && this._c.layout === "voice"; }
  _sib() { return this._c.entity ? accSiblings(this._h, this._c.entity) : {}; }
  _lang() { return accLang(this._h); }

  _stats() {
    const c = this._c, out = [];
    if (!this._full()) return out;
    for (let i = 1; i <= 3; i++) {
      const p = "stat" + i + "_";
      if (c[p + "entity"] || c[p + "template"]) {
        out.push({ i: i, icon: c[p + "icon"] || "mdi:chart-box-outline", name: c[p + "name"] || "",
          entity: c[p + "entity"], template: c[p + "template"], decimals: c[p + "decimals"],
          suffix: c[p + "suffix"] || "", warn: c[p + "warn_above"] });
      }
    }
    return out;
  }
  _tipIds() {
    const c = this._c, out = [];
    for (let i = 1; i <= ACC_MAX_TIPS; i++) if (c["tip" + i + "_entity"]) out.push(c["tip" + i + "_entity"]);
    return out;
  }

  _build() {
    if (!this._c) return;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (this._voice()) { this._buildVoice(); return; }
    const c = this._c, lang = this._lang();
    let statsHtml = "";
    for (const s of this._stats()) {
      statsHtml += '<div class="stat"><ha-icon icon="' + accEsc(s.icon) + '"></ha-icon>' +
        '<span class="statv" id="sv' + s.i + '">--</span><span class="statn">' + accEsc(s.name) + "</span></div>";
    }
    const graph = this._full() && c.graph_entity;
    this.shadowRoot.innerHTML = "<style>" + ACC_CSS + "</style>" +
      '<ha-card style="--acc-color:' + accEsc(accColor(c.color)) + '">' +
      '<div class="head"><div class="hic"><ha-icon icon="' + accEsc(c.icon || ACC_DEFAULTS.icon) + '"></ha-icon></div>' +
      '<div class="ht"><div class="htitle">' + accEsc(c.name || accT(lang, "default_name")) + "</div>" +
      '<div class="hsub" id="sub"></div></div>' +
      '<button class="refresh" id="refresh" type="button"><ha-icon icon="mdi:refresh"></ha-icon></button></div>' +
      '<div class="scorerow" id="scorerow" hidden><span class="score" id="score">--</span>' +
      '<span class="scoremax">/100</span><span class="band" id="band"></span></div>' +
      '<div class="bar sbar" id="sbar" hidden><div class="fill" id="sfill"></div></div>' +
      '<div class="box" id="sumbox" hidden><ha-icon icon="mdi:robot-outline"></ha-icon><div class="summary" id="summary"></div></div>' +
      '<div class="box" id="msgbox" hidden><ha-icon id="msgicon" icon="mdi:information-outline"></ha-icon><div class="msg" id="msg"></div></div>' +
      (statsHtml ? '<div class="stats">' + statsHtml + "</div>" : "") +
      '<div class="tipshead" id="tipshead" hidden></div><div id="tips"></div>' +
      '<div class="conf" id="conf" hidden><span class="conflab">' + accEsc(accT(lang, "confidence")) + "</span>" +
      '<div class="bar"><div class="fill" id="cfill"></div></div><span class="confval" id="cval"></span></div>' +
      (graph ? '<div class="graph" id="graph" role="button" tabindex="0"><div class="ghead"><span class="gval" id="gval">--</span>' +
        '<span class="gname">' + accEsc(c.graph_name || "") + '</span><ha-icon icon="mdi:chevron-right"></ha-icon></div>' +
        '<div class="gplot" id="gplot"></div></div>' : "") +
      "</ha-card>";
    const self = this, root = this.shadowRoot;
    root.getElementById("refresh").addEventListener("click", function () { self._refresh(); });
    const gr = root.getElementById("graph");
    if (gr) {
      const open = function () {
        self.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: self._c.graph_entity }, bubbles: true, composed: true }));
      };
      gr.addEventListener("click", open);
      gr.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(); } });
    }
    this._built = true;
    this._builtLang = lang;
    this._sig = null;
    if (this._h) { this._update(); this._renderGraph(); }
  }

  set hass(h) {
    const first = !this._h;
    this._h = h;
    if (!this._c) return;
    /* the static texts follow the language of the user profile */
    if (!this._built || this._builtLang !== accLang(h)) this._build();
    if (first) {
      this._subscribe();
      this._fetchGraph();
      if (this._mode() === "builtin") {
        const self = this;
        accStoreLoad(h).then(function () { self._sig = null; self._update(); self._maybeAuto(); });
      }
    }
    this._update();
  }
  get hass() { return this._h; }

  _tick() {
    this._sig = null;
    this._update();
    if (this._full() && this._c.graph_entity && Date.now() - this._lastGraph > 15 * 60000) this._fetchGraph();
    if (this._player) {
      if (this._player.sel !== null) this._player.need();
      if (!this._tts && Date.now() - this._ttsAt > 15 * 60000) { this._ttsSeen = ""; this._findTts(); }
    }
    this._maybeAuto();
  }

  /* Statistics from templates: live through the render_template subscription. */
  _subscribe() {
    const h = this._h;
    if (!h || !h.connection || !this._c || this._unsubs.length || !this.isConnected) return;
    const self = this;
    for (const s of this._stats()) {
      if (!s.template || s.entity) continue;
      const p = h.connection.subscribeMessage(function (msg) {
        if (msg && msg.result !== undefined) { self._tpl[s.i] = msg.result; self._setStat(s, msg.result); }
      }, { type: "render_template", template: s.template, report_errors: false });
      this._unsubs.push(p);
    }
  }
  _unsubscribe() {
    for (const p of this._unsubs) Promise.resolve(p).then(function (u) { if (typeof u === "function") u(); }).catch(function () {});
    this._unsubs = [];
    this._tpl = {};
  }

  _setStat(s, raw) {
    const el = this.shadowRoot && this.shadowRoot.getElementById("sv" + s.i);
    if (!el) return;
    if (raw === null || raw === undefined || raw === "" || raw === "unknown" || raw === "unavailable") {
      el.textContent = "--"; el.className = "statv"; return;
    }
    const n = Number(raw);
    el.textContent = (isFinite(n) ? accFmtNum(this._lang(), n, s.decimals) : String(raw)) + (s.suffix || "");
    el.className = "statv" + (s.warn !== undefined && s.warn !== null && s.warn !== "" && isFinite(n) && n > Number(s.warn) ? " warn" : "");
  }

  async _fetchGraph() {
    const c = this._c, h = this._h;
    if (!h || !c || !this._full() || !c.graph_entity || !h.callWS) return;
    this._lastGraph = Date.now();
    try {
      const hours = Math.max(1, Number(c.graph_hours) || ACC_DEFAULTS.graph_hours);
      const end = Date.now(), start = end - hours * ACC_HOUR;
      const resp = await h.callWS({ type: "history/history_during_period", start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(), entity_ids: [c.graph_entity], significant_changes_only: false,
        minimal_response: true, no_attributes: true });
      const rows = (resp && resp[c.graph_entity]) || [];
      const pts = [];
      for (const r of rows) {
        const sv = r.s !== undefined ? r.s : r.state;
        const lu = r.lu !== undefined ? r.lu * 1000 : (r.last_updated ? Date.parse(r.last_updated) : (r.last_changed ? Date.parse(r.last_changed) : null));
        const v = Number(sv);
        if (lu === null || !isFinite(v) || sv === "" || sv === null) continue;
        pts.push([Math.max(start, lu), v]);
      }
      this._graph = { pts: pts, start: start, end: end };
      this._renderGraph();
    } catch (e) { /* graph is optional */ }
  }
  _renderGraph() {
    const plot = this.shadowRoot && this.shadowRoot.getElementById("gplot");
    if (!plot || !this._graph) return;
    plot.innerHTML = accSparkSvg(this._graph.pts, this._graph.start, this._graph.end, accColor(this._c.color));
  }

  /* The result to show: helpers in "entities" mode, the stored analysis otherwise. */
  _result() {
    const c = this._c, h = this._h;
    if (this._mode() === "coach") {
      const sib = this._sib();
      const sm = accState(h, sib.summary), tp = accState(h, sib.tips);
      const summary = (sm && sm.attributes && sm.attributes.text) || accVal(h, sib.summary) || "";
      const tips = tp && tp.attributes && Array.isArray(tp.attributes.tips) ? tp.attributes.tips : [];
      const score = accNum(h, sib.score), conf = accNum(h, sib.confidence);
      const last = accVal(h, sib.last);
      if (!summary && !tips.length && score === null) return null;
      return { t: last ? Date.parse(last) : 0, summary: summary, score: score, confidence: conf, tips: tips };
    }
    if (this._mode() === "entities") {
      const sm = accState(h, c.summary_entity);
      const au = accState(h, c.update_automation);
      const t = au && au.attributes && au.attributes.last_triggered ? Date.parse(au.attributes.last_triggered)
        : (sm && sm.last_updated ? Date.parse(sm.last_updated) : 0);
      const tips = [];
      for (const id of this._tipIds()) { const v = accVal(h, id); if (v && v.trim()) tips.push(v.trim()); }
      const summary = accVal(h, c.summary_entity) || "";
      const score = accNum(h, c.score_entity), conf = accNum(h, c.confidence_entity);
      if (!summary && !tips.length && score === null) return null;
      return { t: t, summary: summary, score: score, confidence: conf, tips: tips };
    }
    const store = accStoreCache;
    return store && store.results[this._key] ? store.results[this._key] : null;
  }

  /* What prevents the built-in analysis from running, if anything. */
  _blocker() {
    if (this._mode() === "coach") return !this._h ? "wait" : (this._sib().score ? null : "msg_no_coach");
    if (this._mode() !== "builtin") return null;
    if (!this._h) return "wait";
    if (!accAiEntity(this._h, this._c)) return "msg_no_ai";
    if (!accSourceIds(this._h, this._c).length) return "msg_no_data";
    return null;
  }

  _maybeAuto() {
    if (this.preview || this._mode() !== "builtin" || !this._h || !accStoreCache) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    const hours = Number(this._c.update_interval);
    if (!isFinite(hours) || hours <= 0 || this._blocker()) return;
    const r = this._result();
    const now = Date.now();
    if (r && now - r.t < hours * ACC_HOUR) return;
    if (accRunning[this._key] || now - this._lastAttempt < ACC_RETRY_MS) return;
    this._run();
  }

  _refresh() {
    const h = this._h;
    if (!h) return;
    if (this._mode() === "coach") {
      const btn = this._sib().button;
      if (!btn) return;
      this._spinUntil = Date.now() + 5000;
      this._spinSig = accContentSig(this._result());
      this._update(true);
      h.callService("button", "press", { entity_id: btn });
      return;
    }
    if (this._mode() === "entities") {
      if (!this._c.update_automation) return;
      this._spinUntil = Date.now() + 90000;
      this._spinSig = accContentSig(this._result());
      this._update(true);
      h.callService("automation", "trigger", { entity_id: this._c.update_automation });
      return;
    }
    if (!this._blocker()) this._run();
  }

  async _run() {
    const key = this._key, h = this._h, cfg = this._c;
    this._lastAttempt = Date.now();
    this._error = null;
    if (!accRunning[key]) {
      accRunning[key] = (async function () {
        try {
          const result = await accRunAnalysis(h, cfg, accAiEntity(h, cfg));
          await accStoreSave(h, key, result);
          return null;
        } catch (e) {
          return accErrText(e);
        } finally {
          delete accRunning[key];
        }
      })();
    }
    const p = accRunning[key];
    for (const card of accCards) if (card._key === key) { card._sig = null; card._update(); }
    const err = await p;
    for (const card of accCards) {
      if (card._key !== key) continue;
      card._error = err;
      card._lastAttempt = Date.now();
      card._sig = null;
      card._update();
    }
    if (!accCards.has(this)) { this._error = err; this._sig = null; this._update(); }
  }

  _update(force) {
    const h = this._h, c = this._c, root = this.shadowRoot;
    if (!h || !c || !root || !this._built) return;
    const lang = this._lang();
    const mode = this._mode();
    const voice = this._voice();
    if (voice) this._syncVoice();
    const r = this._result();
    const sib = mode === "coach" ? this._sib() : {};
    const spinning = !!(this._spinUntil && Date.now() < this._spinUntil && accContentSig(r) === this._spinSig);
    const running = mode === "builtin" ? !!accRunning[this._key]
      : (mode === "coach" ? accVal(h, sib.running) === "on" || spinning : spinning);
    if (!running) this._spinUntil = 0;
    let error = this._error;
    if (mode === "coach") {
      const last = accState(h, sib.last);
      error = !running && last && last.attributes && last.attributes.error ? String(last.attributes.error) : null;
    }
    const blocker = this._blocker();
    let sig = JSON.stringify([r, running, error, blocker, lang, r ? Math.floor((Date.now() - r.t) / 60000) : 0]);
    for (const s of this._stats()) if (s.entity) sig += "|" + accVal(h, s.entity);
    if (c.graph_entity) sig += "|" + accVal(h, c.graph_entity);
    if (voice) sig += "|" + this._dark();
    if (!force && sig === this._sig) return;
    this._sig = sig;

    /* header: in coach mode the default title is the name of the AI Coach device */
    const title = root.querySelector(".htitle");
    if (title) {
      let devName = null;
      if (mode === "coach" && h.entities && h.devices) {
        const own = h.entities[c.entity];
        const dev = own && own.device_id ? h.devices[own.device_id] : null;
        devName = dev ? dev.name_by_user || dev.name : null;
      }
      title.textContent = c.name || devName || accT(lang, "default_name");
    }
    const sub = root.getElementById("sub");
    let subText = accT(lang, "sub_ai"), subErr = false;
    if (running) subText += " " + ACC_DOT + " " + accT(lang, "sub_running");
    else if (error) { subText += " " + ACC_DOT + " " + accT(lang, "sub_failed"); subErr = true; }
    else if (r && r.t) subText += " " + ACC_DOT + " " + (voice ? accAgo(lang, r.t) : accT(lang, "sub_updated", { ago: accAgo(lang, r.t) }));
    if (voice && subErr && r) subText += ": " + error;
    sub.textContent = subText;
    sub.className = "hsub" + (subErr ? " err" : "");
    const rb = root.getElementById("refresh");
    rb.hidden = mode === "coach" ? !sib.button : (mode === "entities" ? !c.update_automation : (blocker === "msg_no_ai" || blocker === "msg_no_data"));
    rb.disabled = running;
    rb.className = "refresh" + (running ? " spin" : "");
    rb.title = accT(lang, "refresh");
    rb.setAttribute("aria-label", accT(lang, "refresh"));

    if (voice) { this._updateVoice(r, sib, running, error, blocker); return; }

    /* score */
    const score = r && r.score !== null && r.score !== undefined ? Number(r.score) : null;
    const showScore = score !== null && isFinite(score);
    root.getElementById("scorerow").hidden = !showScore;
    root.getElementById("sbar").hidden = !showScore;
    if (showScore) {
      const b = accBand(score);
      root.getElementById("score").textContent = String(Math.round(score));
      const band = root.getElementById("band");
      band.textContent = accT(lang, b.key);
      band.style.color = b.color;
      const f = root.getElementById("sfill");
      f.style.width = Math.max(2, Math.min(100, score)) + "%";
      f.style.background = b.color;
    }

    /* summary or message */
    const summary = r && r.summary ? r.summary : "";
    root.getElementById("sumbox").hidden = !summary;
    root.getElementById("summary").textContent = summary;
    this._message(r, running, error, blocker);

    /* statistics */
    for (const s of this._stats()) {
      if (s.entity) this._setStat(s, accVal(h, s.entity));
      else if (this._tpl[s.i] !== undefined) this._setStat(s, this._tpl[s.i]);
    }

    /* tips */
    const tips = r && Array.isArray(r.tips) ? r.tips : [];
    const th = root.getElementById("tipshead");
    th.hidden = !tips.length;
    th.innerHTML = accEsc(c.tips_name || accT(lang, "default_tips")) + " " + ACC_DOT + " <b>" + tips.length + "</b>";
    let html = "", plain = 0;
    for (const t of tips) {
      const p = accParseTip(t);
      const color = accThemeColor(p.chip, plain);
      if (!p.chip) plain += 1;
      html += '<div class="tip" style="--tipc:' + color + '">' +
        (p.chip ? '<span class="chip">' + accEsc(p.chip) + "</span>" : "") +
        '<div class="tiptext">' + accEsc(p.body) + "</div></div>";
    }
    root.getElementById("tips").innerHTML = html;

    /* confidence */
    const cv = r && r.confidence !== null && r.confidence !== undefined ? Number(r.confidence) : null;
    const showConf = cv !== null && isFinite(cv);
    root.getElementById("conf").hidden = !showConf;
    if (showConf) {
      const cf = root.getElementById("cfill");
      cf.style.width = Math.max(0, Math.min(100, cv * 10)) + "%";
      cf.style.background = accConfColor(cv);
      root.getElementById("cval").textContent = Math.round(cv) + "/10";
    }

    /* graph value */
    const gval = root.getElementById("gval");
    if (gval) {
      const st = accState(h, c.graph_entity);
      const gv = accNum(h, c.graph_entity);
      const unit = st && st.attributes ? st.attributes.unit_of_measurement || "" : "";
      gval.textContent = gv === null ? "--" : accFmtNum(lang, gv, Math.abs(gv) < 100 ? 1 : 0) + (unit ? " " + unit : "");
    }
  }

  /* Error, notice or waiting text in its box. */
  _message(r, running, error, blocker) {
    const root = this.shadowRoot, lang = this._lang(), mode = this._mode();
    let msg = null, msgErr = false;
    if (error) { msg = accT(lang, "msg_error", { error: error }); msgErr = true; }
    else if (blocker && blocker !== "wait") msg = accT(lang, blocker);
    else if (!r) {
      const auto = mode === "builtin" && Number(this._c.update_interval) > 0 && !this.preview;
      msg = accT(lang, running ? "msg_running" : (mode !== "builtin" || auto ? "msg_waiting" : "msg_first"));
    }
    root.getElementById("msgbox").hidden = !msg;
    const me = root.getElementById("msg");
    me.textContent = msg || "";
    me.className = "msg" + (msgErr ? " err" : "");
    root.getElementById("msgicon").setAttribute("icon", msgErr ? "mdi:alert-circle-outline" : (running ? "mdi:progress-clock" : "mdi:information-outline"));
  }

  /* ---------------------------------------------------- voice layout */
  _buildVoice() {
    const c = this._c, lang = this._lang(), self = this;
    this._dropVoice();
    this.shadowRoot.innerHTML = "<style>" + ACC_CSS + ACCV_CSS + "</style>" +
      '<ha-card style="--acc-color:' + accEsc(accColor(c.color)) + '">' +
      '<div class="head"><div class="hic"><ha-icon icon="' + accEsc(c.icon || ACC_DEFAULTS.icon) + '"></ha-icon></div>' +
      '<div class="ht"><div class="htitle">' + accEsc(c.name || accT(lang, "default_name")) + "</div>" +
      '<div class="hsub" id="sub"></div></div>' +
      '<button class="hs" id="vscore" type="button" hidden><b></b><span></span></button>' +
      '<button class="refresh" id="refresh" type="button"><ha-icon icon="mdi:refresh"></ha-icon></button></div>' +
      '<div class="box" id="msgbox" hidden><ha-icon id="msgicon" icon="mdi:information-outline"></ha-icon><div class="msg" id="msg"></div></div>' +
      '<div class="voice" hidden></div></ha-card>';
    const root = this.shadowRoot;
    root.getElementById("refresh").addEventListener("click", function () { self._refresh(); });
    root.getElementById("vscore").addEventListener("click", function () {
      const id = self._scoreId();
      if (id) self.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
    });
    this._built = true;
    this._builtLang = lang;
    this._sig = null;
    if (this._h) this._update();
  }
  _scoreId() {
    const m = this._mode();
    return m === "coach" ? this._sib().score || null : m === "entities" ? this._c.score_entity || null : null;
  }
  _dropVoice(gone) {
    if (this._player) this._player.destroy(gone);
    this._player = null;
    this._playerSig = null;
  }
  _dark() { const t = this._h && this._h.themes; return !!(t && t.darkMode); }
  /* The speech engine: asked once for the language, again now and then while there is none. */
  async _findTts() {
    const h = this._h, cfg = this._c;
    if (!h || !h.callWS) return;
    const lang = accvLanguage(h, cfg);
    if (this._ttsSeen === lang) return;
    this._ttsSeen = lang;
    this._ttsAt = Date.now();
    const found = await accvFind(h, cfg);
    if (this._ttsSeen !== lang || this._c !== cfg) return;
    this._tts = found;
    this._syncVoice();
  }
  /* What is said, and the numbers in it that belong to an entity. */
  _messages(r) {
    if (!r) return null;
    const h = this._h, sib = this._mode() === "coach" ? this._sib() : {};
    const links = function (id, i) {
      const st = accState(h, id), all = st && st.attributes && st.attributes.links;
      const list = Array.isArray(all) && Array.isArray(all[i]) ? all[i] : [];
      return list.filter(function (l) { return l && accState(h, l.entity_id); }).map(function (l) {
        const m = l.limit, ok = Array.isArray(m) && (m[0] === "min" || m[0] === "max") && typeof m[1] === "number" && isFinite(m[1]);
        return { start: l.start, end: l.end, entity_id: l.entity_id, value: Number(l.value), limit: ok ? [m[0], m[1]] : null };
      });
    };
    const out = { messages: [], links: [], summary: !!r.summary };
    if (r.summary) { out.messages.push(String(r.summary)); out.links.push(links(sib.summary, 0)); }
    (Array.isArray(r.tips) ? r.tips : []).slice(0, ACC_MAX_TIPS).forEach(function (t, i) { out.messages.push(String(t)); out.links.push(links(sib.tips, i)); });
    return out.messages.length ? out : null;
  }
  /* The text is rebuilt only when the result or the way to say it changes: a new state of
     Home Assistant must not interrupt the voice nor close the chart. */
  _syncVoice() {
    const root = this.shadowRoot, self = this, h = this._h;
    if (!this.isConnected || !root || !this._built || !this._voice()) return;
    this._findTts();
    const r = this._result(), data = this._messages(r);
    const what = JSON.stringify([data, this._mode() === "entities" || !r ? 0 : r.t]);
    const sig = what + JSON.stringify([this._tts === undefined ? 0 : this._tts, this._lang()]);
    if (sig === this._playerSig) return;
    const last = this._player;
    const place = last && this._playerWhat === what ? last.sc : 0;
    this._dropVoice(this._playerWhat !== what);
    this._playerSig = sig;
    this._playerWhat = what;
    const el = root.querySelector(".voice");
    el.hidden = !data;
    el.textContent = "";
    if (!data) return;
    const t = function (k, v) { return accT(self._lang(), k, v); };
    const attr = function (id, k) { const st = accState(self._h, id); return st && st.attributes ? st.attributes[k] : null; };
    const speakers = [{ id: null, name: t("v_here") }].concat(accList(this._c.speakers).map(function (id) {
      return { id: id, name: attr(id, "friendly_name") || id };
    }));
    this._player = new AccvVoice({
      root: root.querySelector("ha-card"), data: data, t: t, speakers: speakers, out: this._out,
      onOut: function (i) { self._out = i; },
      hass: function () { return self._h; },
      num: function (v, d) { return accProfileNum(self._h, v, d); },
      time: function (ms) { return accProfileTime(self._h, ms); },
      name: function (id) { return attr(id, "friendly_name") || id; },
      unit: function (id) { return attr(id, "unit_of_measurement") || ""; },
      engine: this._tts === undefined ? undefined : this._tts ? this._tts.id : null,
      language: this._tts ? this._tts.language : null,
      voice: this._tts ? this._tts.voice : null,
      history: function (ids) { return self._history(ids); }
    });
    if (place) this._player.go(place);
    if (h) this._paint();
  }
  /* Last 24 hours of some sensors, kept for 15 minutes: the player can be rebuilt meanwhile. */
  _history(ids) {
    const key = ids.join(), now = Date.now(), all = this._hist || (this._hist = {});
    for (const k of Object.keys(all)) if (now - all[k].at > ACCV_HIST_MS) delete all[k];
    if (!all[key]) {
      const h = this._h;
      all[key] = { at: now, p: (async function () {
        const resp = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - ACCV_DAY).toISOString(),
          end_time: new Date(now).toISOString(), entity_ids: ids, significant_changes_only: false, minimal_response: true, no_attributes: true });
        const data = {};
        for (const id of ids) data[id] = accvPoints(resp && resp[id]);
        return { at: now, data: data };
      })() };
      all[key].p.catch(function () { delete all[key]; });
    }
    return all[key].p;
  }
  /* Readable tones from the real colours: themes and the colour option can be anything. */
  _paint() {
    const card = this.shadowRoot && this.shadowRoot.querySelector("ha-card");
    if (!card || !this.isConnected) return;
    const dark = this._dark();
    card.classList.toggle("light", !dark);
    const cv = document.createElement("canvas"), probe = document.createElement("span");
    cv.width = cv.height = 1;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    if (!cx) return;
    card.appendChild(probe);
    const rgb = function (css, fallback) {
      probe.style.color = ""; probe.style.color = css;
      cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = getComputedStyle(probe).color; cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      return d[3] < 250 ? fallback : [d[0], d[1], d[2]];
    };
    const base = dark ? [28, 28, 28] : [255, 255, 255], ink = dark ? [225, 225, 225] : [33, 33, 33];
    const ground = rgb("var(--ha-card-background, var(--card-background-color, rgb(" + base + ")))", base);
    const text = rgb("var(--primary-text-color)", ink);
    const tones = accvTones(rgb("var(--acc-color)", [3, 169, 244]), ground, text, rgb("var(--secondary-text-color)", ink),
      rgb("var(--error-color, #db4437)", [219, 68, 55]), dark);
    const band = rgb(this._bandColor || "var(--primary-text-color)", ink);
    probe.remove();
    const css = function (c) { return "rgb(" + c.map(Math.round).join(",") + ")"; };
    card.style.setProperty("--v-act", css(tones.act));
    card.style.setProperty("--v-ona", css(tones.on));
    card.style.setProperty("--v-sec", css(tones.second));
    card.style.setProperty("--v-err", css(tones.error));
    card.style.setProperty("--v-band", css(accvInk(band, dark ? [255, 255, 255] : [0, 0, 0], [ground], 1)));
    card.classList.toggle("mark", tones.mark);
  }
  /* Header and messages; the text and the voice belong to the player. */
  _updateVoice(r, sib, running, error, blocker) {
    const root = this.shadowRoot, lang = this._lang();
    const score = r && r.score !== null && r.score !== undefined ? Number(r.score) : NaN;
    const sb = root.getElementById("vscore");
    sb.hidden = !isFinite(score);
    if (isFinite(score)) {
      const b = accBand(score), label = accT(lang, b.key);
      sb.querySelector("b").textContent = String(Math.round(score));
      sb.querySelector("span").textContent = label;
      sb.querySelector("span").style.color = "var(--v-band)";
      sb.setAttribute("aria-label", Math.round(score) + "/100, " + label);
      sb.disabled = !this._scoreId();
      this._bandColor = b.color;
    }
    /* with a previous result the error is in the subtitle and the text stays */
    if (r) root.getElementById("msgbox").hidden = true;
    else this._message(r, running, error, blocker);
    this._paint();
  }
}

/* Former compact card: same element, compact layout by default. */
class AiCoachLiteCard extends AiCoachCard {
  constructor() { super(); this._legacy = true; }
}

/* ------------------------------------------------------------------ */
/* AI Coach integration                                                */
/* ------------------------------------------------------------------ */

/* Entities of the AI Coach device that ``entityId`` belongs to, by role. */
function accSiblings(hass, entityId) {
  const out = {};
  const ents = (hass && hass.entities) || {};
  const own = ents[entityId];
  if (!own || own.platform !== ACC_INTEGRATION) return out;
  for (const id of Object.keys(ents)) {
    const e = ents[id];
    if (!e || e.platform !== ACC_INTEGRATION) continue;
    if (own.device_id ? e.device_id !== own.device_id : id !== entityId) continue;
    const role = ACC_SIBLINGS[e.translation_key];
    if (role && !out[role]) out[role] = id;
  }
  return out;
}
/* First score sensor of the integration, for the card picker. */
function accFirstCoach(hass) {
  const ents = (hass && hass.entities) || {};
  const ids = Object.keys(ents).filter(function (id) {
    return ents[id].platform === ACC_INTEGRATION && ents[id].translation_key === "score";
  }).sort();
  return ids.length ? ids[0] : null;
}

/* ------------------------------------------------------------------ */
/* Visual editor                                                       */
/* ------------------------------------------------------------------ */

/* Defaults of a card configuration: the former compact card has its own layout. */
function accDefaults(cfg) {
  return Object.assign({}, ACC_DEFAULTS, cfg && cfg.type === "custom:" + ACC_LEGACY_TAG ? { layout: "compact" } : {});
}
function accLayout(cfg) {
  return cfg && ACC_LAYOUTS.indexOf(cfg.layout) >= 0 ? cfg.layout : accDefaults(cfg).layout;
}

function accEditorSchema(lang, cfg, voices) {
  const t = function (k) { return accT(lang, "ed_" + k); };
  const ent = function (name, domain) { return { name: name, selector: { entity: domain ? { domain: domain } : {} } }; };
  const layout = accLayout(cfg);
  const coach = !!(cfg && cfg.entity);
  const schema = [
    { name: "entity", selector: { entity: { filter: { integration: ACC_INTEGRATION, domain: "sensor" } } } },
    { name: "name", selector: { text: {} } },
    { type: "grid", name: "", schema: [
      { name: "icon", selector: { icon: {} } },
      { name: "color", selector: { ui_color: { default_color: ACC_DEFAULTS.color } } }
    ] },
    { name: "layout", selector: { select: { mode: "box", options: [
      { value: "voice", label: t("layout_voice") },
      { value: "full", label: t("layout_full") },
      { value: "compact", label: t("layout_compact") }
    ] } } }
  ];
  if (layout === "voice") {
    schema.push(ent("tts_entity", "tts"));
    if ((voices && voices.length) || cfg.tts_voice) {
      schema.push({ name: "tts_voice", selector: { select: { mode: "dropdown", custom_value: true, options: voices || [] } } });
    }
    schema.push({ name: "speakers", selector: { entity: { domain: "media_player", multiple: true } } });
  } else schema.push({ name: "tips_name", selector: { text: {} } });
  if (!coach) {
    schema.push(
      { type: "expandable", name: "g_ai", flatten: true, title: t("g_ai"), icon: "mdi:creation-outline", schema: [
        { name: "topic", selector: { text: {} } },
        { name: "entities", selector: { entity: { multiple: true } } },
        { name: "label", selector: { label: {} } },
        { name: "instructions", selector: { text: { multiline: true } } },
        ent("ai_task_entity", "ai_task"),
        { name: "update_interval", selector: { number: { min: 0, max: 24, step: 1, mode: "box", unit_of_measurement: "h" } } }
      ] },
      { type: "expandable", name: "g_linked", flatten: true, title: t("g_linked"), icon: "mdi:link-variant", schema: [
        ent("summary_entity", "input_text"),
        ent("score_entity", "input_number"),
        ent("confidence_entity", "input_number"),
        ent("tip1_entity", "input_text"),
        ent("tip2_entity", "input_text"),
        ent("tip3_entity", "input_text"),
        ent("tip4_entity", "input_text"),
        ent("tip5_entity", "input_text"),
        ent("update_automation", "automation")
      ] }
    );
  }
  if (layout === "full") {
    const stat = function (i) {
      const p = "stat" + i + "_";
      return { type: "expandable", name: "g_stat" + i, flatten: true, title: t("g_stat" + i), schema: [
        { type: "grid", name: "", schema: [
          { name: p + "icon", selector: { icon: {} } },
          { name: p + "name", selector: { text: {} } }
        ] },
        ent(p + "entity"),
        { name: p + "template", selector: { template: {} } },
        { type: "grid", name: "", schema: [
          { name: p + "decimals", selector: { number: { min: 0, max: 3, step: 1, mode: "box" } } },
          { name: p + "suffix", selector: { text: {} } },
          { name: p + "warn_above", selector: { number: { mode: "box", step: "any" } } }
        ] }
      ] };
    };
    schema.push({ type: "expandable", name: "g_stats", flatten: true, title: t("g_stats"), icon: "mdi:chart-box-outline",
      schema: [stat(1), stat(2), stat(3)] });
    schema.push({ type: "expandable", name: "g_graph", flatten: true, title: t("g_graph"), icon: "mdi:chart-line", schema: [
      ent("graph_entity", "sensor"),
      { name: "graph_name", selector: { text: {} } },
      { name: "graph_hours", selector: { number: { min: 1, max: 168, step: 1, mode: "box", unit_of_measurement: "h" } } }
    ] });
  }
  return schema;
}
/* Label of a schema field: stat fields share one translation. */
function accEditorLabel(lang, name) {
  const m = /^stat\d_(.+)$/.exec(name);
  return accT(lang, "ed_" + (m ? "stat_" + m[1] : name));
}
function accEditorHelper(lang, name) {
  const m = /^stat\d_(.+)$/.exec(name);
  const k = "edh_" + (m ? "stat_" + m[1] : name);
  return accHasKey(lang, k) ? accT(lang, k) : undefined;
}

/* ha-form is lazy-loaded by Home Assistant: load it through a built-in card editor. */
async function accEnsureHaForm() {
  if (customElements.get("ha-form")) return;
  try {
    const helpers = await window.loadCardHelpers();
    const card = await helpers.createCardElement({ type: "entities", entities: [] });
    if (card && card.constructor && card.constructor.getConfigElement) await card.constructor.getConfigElement();
  } catch (e) { /* ignore */ }
  await Promise.race([customElements.whenDefined("ha-form"), new Promise(function (r) { setTimeout(r, 2000); })]);
}

class AiCoachCardEditor extends HTMLElement {
  setConfig(config) { this._config = Object.assign({}, config); this._render(); }
  set hass(h) {
    const changed = !this._hass || accLang(h) !== accLang(this._hass);
    this._hass = h;
    if (this._form) {
      this._form.hass = h;
      if (changed) this._reschema();
      if (!this._voicesOf) this._findVoices();
    }
  }
  connectedCallback() { this._render(); }
  _reschema() { this._form.schema = accEditorSchema(accLang(this._hass), this._config, this._voices); }
  /* The voices to choose from follow the service and the language. */
  async _findVoices() {
    const h = this._hass, cfg = this._config;
    if (!h || !h.callWS || accLayout(cfg) !== "voice") return;
    const of = [accvLanguage(h, cfg), cfg.tts_entity || ""].join("|");
    if (this._voicesOf === of) return;
    this._voicesOf = of;
    const list = await accvVoices(h, cfg);
    if (this._voicesOf !== of) return;
    this._voices = list;
    if (this._form) this._reschema();
  }
  async _render() {
    if (!this._config) return;
    if (!this._form) {
      await accEnsureHaForm();
      if (this._form) return;
      const form = document.createElement("ha-form");
      const self = this;
      form.computeLabel = function (s) { return s.title || accEditorLabel(accLang(self._hass), s.name); };
      form.computeHelper = function (s) { return accEditorHelper(accLang(self._hass), s.name); };
      form.addEventListener("value-changed", function (ev) {
        const cfg = Object.assign({}, self._config, ev.detail.value);
        const base = accDefaults(cfg);
        /* a voice belongs to its service */
        const service = (cfg.tts_entity || "") !== (self._config.tts_entity || "");
        if (service) { delete cfg.tts_voice; self._voices = []; }
        for (const k of Object.keys(cfg)) {
          const v = cfg[k];
          /* keep the YAML minimal: drop empty values and values equal to the defaults */
          if (v === "" || v === undefined || v === null || (Array.isArray(v) && !v.length) || v === base[k]) delete cfg[k];
        }
        const relayout = accLayout(cfg) !== accLayout(self._config) || !cfg.entity !== !self._config.entity;
        self._config = cfg;
        if (relayout || service) self._reschema();
        if (service) self._form.data = Object.assign(accDefaults(cfg), cfg);
        self._findVoices();
        self.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
      });
      this._form = form;
      this.appendChild(form);
    }
    this._form.hass = this._hass;
    this._reschema();
    this._findVoices();
    this._form.data = Object.assign(accDefaults(this._config), this._config);
  }
}

/* ------------------------------------------------------------------ */
/* Registration                                                        */
/* ------------------------------------------------------------------ */

if (customElements.get(ACC_TAG)) {
  console.warn("AI-COACH-CARD: another copy of the card is already loaded. Remove the dashboard resource of the standalone AI Coach Card (HACS Dashboard or an old inline copy): the AI Coach integration loads the card by itself.");
} else {
  customElements.define(ACC_TAG, AiCoachCard);
}
if (!customElements.get(ACC_LEGACY_TAG)) customElements.define(ACC_LEGACY_TAG, AiCoachLiteCard);
if (!customElements.get(ACC_EDITOR_TAG)) customElements.define(ACC_EDITOR_TAG, AiCoachCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some(function (c) { return c.type === ACC_TAG; })) {
  const navLang = accLang(null);
  window.customCards.push({
    type: ACC_TAG,
    name: accT(navLang, "picker_name"),
    description: accT(navLang, "picker_desc"),
    preview: true,
    documentationURL: ACC_REPO_URL
  });
}
console.info("%c AI-COACH-CARD %c v" + ACC_VERSION + " ",
  "background:#e53935;color:#fff;padding:2px 6px;border-radius:3px 0 0 3px;",
  "background:#424242;color:#fff;padding:2px 6px;border-radius:0 3px 3px 0;");
