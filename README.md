# AI Coach

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/ha-ai-coach)](https://github.com/artech-lab/ha-ai-coach/releases)
[![Downloads](https://img.shields.io/github/downloads/artech-lab/ha-ai-coach/total)](https://github.com/artech-lab/ha-ai-coach/releases)
[![Validate](https://github.com/artech-lab/ha-ai-coach/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/ha-ai-coach/actions/workflows/validate.yml)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

**English** | [Italiano](README.it.md)

A Home Assistant integration that turns any group of entities into an **AI coach**: on a schedule it asks the
AI model you already use, through Home Assistant's [AI Task](https://www.home-assistant.io/integrations/ai_task/),
for a **score**, a short **summary**, up to five **actionable tips** and how **reliable** the data are. The
results are regular entities, with history and long-term statistics, and a dashboard card is included.

<img src="https://raw.githubusercontent.com/artech-lab/ha-ai-coach/main/images/preview.png" alt="The card with demo data: the coach reads the summary, the chart of the last 24 hours of a value" width="760">

<sub>Screenshots made with demo data.</sub>

## Features

- **Any topic**: indoor comfort, energy, wellbeing, the garden, a 3D printer... One entry per coach.
- **Pick the data** with an entity list and/or a [label](https://www.home-assistant.io/docs/organizing/labels/):
  name, area, value and unit of every entity are sent to the AI; offline values are marked and only
  lower the confidence.
- **Runs by itself**: every N hours, optionally only inside a time window, and/or at a fixed time each day;
  the first analysis starts right after setup. A button and an action run it on demand.
- **Your prompt, if you want**: extra instructions on top of the standard prompt, or a full Jinja prompt
  template with access to every state, for coaches tuned to your home.
- **Entities**: score and confidence with long-term statistics, summary, tips (as a list attribute),
  time of the last analysis, analysis running, analysis problem, *Run analysis* button.
- **Event** `ai_coach_analysis_completed` after every analysis, for notifications and automations.
- **A coach that speaks**: the bundled card, loaded automatically, reads the summary and the tips aloud, on
  the phone, the wall tablet or a speaker of the home. The words light up while it speaks, and when it says a
  value the wave of the voice becomes the chart of the last 24 hours of that sensor.
- **Two more layouts**: full, with tips by theme, confidence, live statistics and a sparkline, or compact.
- **Any AI provider** supported by AI Task (OpenAI, Google Gemini, Anthropic, Ollama and others), local or
  in the cloud. Answers follow the language of Home Assistant.
- **English and Italian** user interface, German too in the card; entity IDs are always English.

## Requirements

- Home Assistant **2025.8** or newer.
- An AI integration that provides an **AI Task** entity. The coach uses the one you choose, or the first
  one it finds.
- To hear the coach, a [text-to-speech](https://www.home-assistant.io/integrations/tts/) integration with a
  `tts` entity that speaks the language of Home Assistant (Home Assistant Cloud, Piper, Google Translate and
  others). Without it the card shows texts and charts.

## Installation

### HACS (recommended)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=artech-lab&repository=ha-ai-coach&category=integration)

1. In HACS (*Marketplace* from Home Assistant 2026.11) search for **AI Coach**. If it is not listed, add
   `https://github.com/artech-lab/ha-ai-coach` as a custom repository with type **Integration**.
2. Download it and restart Home Assistant.

### Manual

Copy `custom_components/ai_coach` from the [latest release](https://github.com/artech-lab/ha-ai-coach/releases/latest)
to `/config/custom_components/ai_coach` and restart Home Assistant.

## Setup

[![Open your Home Assistant instance and start setting up AI Coach.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=ai_coach)

Settings > Devices & services > **Add integration** > **AI Coach**, then fill in:

| Field | Description |
| --- | --- |
| Name | Device name and entity IDs: *Energy* gives `sensor.ai_coach_energy_score` and so on |
| Topic | What the AI evaluates, for example *energy use of the home* |
| Entities to analyse / Label | The data: a list of entities, every entity and device sensor with a label, or both (max 60) |
| Extra instructions | Goals, context and references, added to the standard prompt |
| AI Task entity | Empty: the first one found |
| Analyse every | Hours between analyses, `0` = none |
| Only from / Until | Optional time window for the periodic analysis (also across midnight) |
| Also every day at | Optional fixed daily analysis |

Add one entry per coach. Every option can be changed later with **Configure**, which also has the
**prompt template**.

### Prompt template (advanced)

Leave it empty to use the standard prompt. When set, it replaces the whole instructions sent to the AI and is
rendered as a Jinja template at every analysis, with every Home Assistant function plus these variables:

| Variable | Content |
| --- | --- |
| `coach_data` | The selected entities, one per line: `- Name [Area]: value unit` |
| `topic` | The topic |
| `language` | Language of Home Assistant in English, for example `Italian` |
| `instructions` | The extra instructions |

The answer is always structured as `summary`, `score` (5-100), `tips` (3-5) and `confidence` (1-10), so
describe those four in your prompt. A fifth field, `key_values`, is requested by the integration itself: the
values cited in the text with the name of their sensor and the threshold; nothing to add to your template. Example: [`examples/prompt_template.jinja`](examples/prompt_template.jinja).

## Entities

For a coach named *Energy*:

| Entity | Description |
| --- | --- |
| `sensor.ai_coach_energy_score` | Score 0-100, with long-term statistics |
| `sensor.ai_coach_energy_confidence` | Confidence 0-10 about the data, with long-term statistics |
| `sensor.ai_coach_energy_summary` | Summary (first 255 characters); attribute `text` holds the whole summary, `links` the values in it |
| `sensor.ai_coach_energy_tips` | Number of tips; attribute `tips` holds the list, `links` the values in each tip |
| `sensor.ai_coach_energy_last_analysis` | Time of the last analysis; attributes `error`, `duration`, `topic` |
| `binary_sensor.ai_coach_energy_analysing` | On while the AI is working |
| `binary_sensor.ai_coach_energy_problem` | On when the last analysis failed (the previous result stays) |
| `button.ai_coach_energy_run_analysis` | Runs the analysis now |

The last result is stored and restored after a restart.

## Actions and events

- `ai_coach.run_analysis` (`config_entry_id`): runs the analysis now and returns the result.
- `ai_coach.set_result` (`config_entry_id`, `summary`, `score`, `confidence`, `tips`): writes a result by hand,
  for example to carry over the last analysis when migrating from helpers.
- Event `ai_coach_analysis_completed` with `config_entry_id`, `name`, `time`, `summary`, `score`, `confidence`,
  `tips`. Example notification: [`examples/notify_low_score.yaml`](examples/notify_low_score.yaml).

## Card

The integration serves and loads the card by itself: no dashboard resource to add. Edit a dashboard, add the
card **AI Coach Card** and pick a coach (any of its sensors), or in YAML:

```yaml
type: custom:ai-coach-card
entity: sensor.ai_coach_energy_score
color: amber
icon: mdi:lightning-bolt
```

With a chosen voice and speakers: [`examples/card.yaml`](examples/card.yaml).

The title defaults to the coach name; the refresh button presses *Run analysis*; tapping the score opens its
history. Every option is in the visual editor.

| Option | Description |
| --- | --- |
| `entity` | Any sensor of the coach |
| `name`, `icon`, `color` | Title, icon and colour |
| `layout` | `voice` (default), `full` or `compact` |
| `tts_entity` | Voice layout: the text-to-speech service (a `tts` entity). Empty: the first one that speaks the language of Home Assistant |
| `tts_voice` | Voice layout: a voice of that service, by its ID; the visual editor lists them. Empty: the default voice of the service |
| `speakers` | Voice layout: media players to choose from, besides the device in use. Empty: only this device |

### Voice layout

- **Listen**: tap play. The coach reads the summary and then every tip; the arrows skip to another message,
  tapping the wave jumps to that point, play again after the end starts from the summary. The voice never
  starts by itself, and it stops when a new analysis arrives or the card leaves the screen.
- **Choose the speaker**: with `speakers` set, the button at the top of the box switches between *Here* (the
  device in your hand) and those media players. On a speaker the voice cannot be paused: after a stop it starts
  again from the beginning of the message.
- **Choose the voice**: `tts_entity`, *Text-to-speech service* in the visual editor, can be any `tts` entity, and
  `tts_voice` one of its voices, when it has more than one. They do not depend on the voice of Assist, which
  stays as it is, and every card can have its own.
- **Coloured values** come from a sensor: tap one to see its last 24 hours. The colour of the card means fine,
  or that there is no threshold; orange means beyond the limit, with an arrow when the colour of the card is
  similar to orange.
- **The chart** has a bar every half hour, the average of the sensor. The dashed line is the limit, orange bars
  are beyond it, missing bars are times when the sensor was offline. Slide a finger over the bars to read value
  and time.

Good to know:

- Text-to-speech engines do not tell when each word is spoken: the highlighted words follow an estimate, which
  starts afresh at every message and can be slightly early or late.
- Units are read in full in English, Italian and German: "1.1 L" on the card is "1.1 litres" for the voice. In
  the other languages the text is sent as it is.
- The AI says which sensor each value comes from, and the integration checks that the sensor really had that
  value. A value is linked only when there is no doubt; otherwise it stays plain text. The limits are suggested by the AI, not by a standard.
- After updating from 1.x, coloured values appear from the next analysis. They need a coach: with the two other
  sources below the card speaks, but has no coloured values.

### Back to the previous card

Until 1.x the default layout was the full one. Add `layout: full`, or choose it in the visual editor, to have it
back with the options it had.

<img src="https://raw.githubusercontent.com/artech-lab/ha-ai-coach/main/images/layouts.png" alt="Full layout with statistics and graph, compact layout" width="760">

### Full and compact layouts

Both show score, summary, tips and confidence. The full layout also takes up to three statistics (`stat1_entity` or
`stat1_template`, `stat1_name`, `stat1_icon`, `stat1_decimals`, `stat1_suffix`, `stat1_warn_above`) and a
sparkline (`graph_entity`, `graph_name`, `graph_hours`): see
[`examples/card_full.yaml`](examples/card_full.yaml). `tips_name` changes the title of the tips.

Tips written as `Theme: text` get a coloured chip: *Activity*, *Sleep*, *Hydration*, *Nutrition*, *Recovery*,
*Data*, *Air*, *Temperature*, *Humidity*, *Energy*, *Savings*, *Light*, *Security* and *Maintenance* (and
their Italian names) have fixed colours, any other theme gets a stable colour of its own.

### Without the integration

The card still works without the integration, with its two former sources: helpers written by your own
automations (`summary_entity`, `score_entity`, `tip1_entity`... and `update_automation`), or its built-in
browser analysis (`entities`, `label`, `topic`), which runs only while the dashboard is open.

## Coming from AI Coach Card (HACS Dashboard)

This integration replaces the standalone card `artech-lab/ai-coach-card`, which is no longer maintained:

1. Remove *AI Coach Card* from HACS (or its dashboard resource), so that only the copy bundled with the
   integration is loaded; the console warns about duplicates.
2. Create one AI Coach entry per coach. To keep a prompt you tuned in an automation, paste it into the prompt
   template, with the automation variables as `{% set %}` blocks.
3. Optionally carry over the last result with `ai_coach.set_result`, then point the cards to the new entity
   (`entity:`) and disable the old automation and helpers.

Existing card configurations keep working, `custom:ai-coach-lite-card` included; without a `layout` option they
show the voice layout.

## Languages

The card follows the language of your Home Assistant user profile, with its number and time formats: English,
Italian and German are included, any other language falls back to English. The answers of the AI and the voice
follow the language of the Home Assistant server. To add a language (`xx`), translate the values, not the keys
nor the `{placeholders}`:

1. `ACC_I18N` in [`frontend/ai-coach-card.js`](custom_components/ai_coach/frontend/ai-coach-card.js): copy the
   `en` block (the card).
2. `custom_components/ai_coach/translations/xx.json`: copy `en.json` (setup forms and entity names).

Write accented letters and symbols as they are: the files are UTF-8. Then open a pull request: the tests check
that every key and placeholder is present.

## Privacy

The values of the chosen entities, and whatever your prompt template reads, are sent to the AI integration
configured in Home Assistant: with a cloud provider they leave your network, with a local model they do not.
The voice sends the text of the messages to the text-to-speech engine, which can be a cloud service too.
Diagnostics leave out entity lists, instructions and prompt templates.

## Troubleshooting

- **Problem sensor on and no analysis**: there is no AI Task entity; set up an AI integration
  and pick its AI Task entity in the options.
- **Error from the model** (model not found, quota, timeout): see the `error` attribute of the last analysis
  sensor. Local models can take a minute on the first request.
- **No play button**: there is no `tts` entity that speaks the language of Home Assistant; add a
  text-to-speech integration, then reload the page.
- **"The voice did not start"**: the message comes from the text-to-speech engine; tap play to try again.
- **No coloured values**: run a new analysis; values that could belong to more than one sensor stay plain.
- **The card shows "This is not a sensor of the AI Coach integration"**: choose one of the coach sensors.
- **Two copies of the card**: remove the standalone *AI Coach Card* from HACS or from Settings > Dashboards >
  Resources.

## Development

```bash
python3.13 -m venv .venv && . .venv/bin/activate && pip install -r requirements_test.txt
scripts/check.sh     # ruff, card syntax, card unit tests (node), integration tests (pytest)
npm install && npx playwright install chromium
npm run test:e2e     # the voice layout in a real browser, with demo data
npm run screenshots  # images of this page
```

The card is a single dependency-free ES module, `custom_components/ai_coach/frontend/ai-coach-card.js`. The
version lives only in `manifest.json`; pushing a new one to `main` publishes the release once the checks pass.

## Disclaimer

The tips are generated by an AI model and can be wrong. They are not professional advice: for health, safety
or electrical work always rely on a qualified person.

## License

Copyright © 2026 The ha-ai-coach contributors. Released under the
[GNU General Public License v3.0 or later](LICENSE).
