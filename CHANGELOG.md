# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.1.0] - 2026-12-29

### Added

- The voice reads units in full ("1.1 L" becomes "1.1 litres"), numbers, minus signs and ranges as they are
  spoken, in English, Italian and German. The text on the card does not change.

### Changed

- The AI now lists the values it cites with the name of their sensor (field `key_values`, in place of `limits`),
  so that values are found in the tips too, also when the sensor has a name in another language, when the unit is
  converted (kW and W) or written in full. Each one is still checked against the real value of the sensor.
- The default prompt asks for digits, unit symbols and accented letters. The same request reaches the AI with
  your own prompt template too.
- Lighter text in the voice layout.

### Fixed

- Accented letters lost or damaged in the answer of the AI are repaired before they are shown, sent and read:
  wrong encodings in every language, and in Italian also "e'", "perche'" and common words without the accent.

## [2.0.0] - 2026-12-29

**The default layout of the card changes.** Cards without a `layout` option, that is every card that showed
the full layout until now, switch to the new *voice* layout. To go back to the previous card, choose *Full* in
the visual editor or add `layout: full`: your statistics, graph and tips title are still saved and come back.
Cards with `layout: compact` and `custom:ai-coach-lite-card` do not change.

### Added

- Voice layout: the summary and the tips are messages the coach reads aloud, on the device in use or on a
  speaker of the home. The words light up while it speaks, and when it says a value the wave of the voice
  becomes the chart of the last 24 hours of that sensor. It needs a text-to-speech integration; without one
  the card shows texts and charts. The voice starts only with a tap.
- Values in the text are linked to the sensor they come from, orange when they are beyond the limit suggested
  by the AI. A value is linked only when there is no doubt about the sensor. Links appear from the first
  analysis after the update.
- Card options `tts_entity` (the text-to-speech service), `tts_voice` (one of its voices), both independent of
  Assist, and `speakers`, also in the visual editor.
- Attribute `links` of the summary and tips sensors, not stored in the database.
- German translation of the card.
- Numbers and times of the voice layout follow the formats of the user profile.

### Changed

- The structured output requested from the AI has the optional field `limits`. Prompts, templates, actions,
  event, entities and stored results do not change.
- The source of the card is UTF-8, so that translations are easier to write.
- Releases include `ai_coach.zip`, which HACS installs.

## [1.0.0] - 2026-11-15

First release. It replaces the standalone dashboard card `artech-lab/ai-coach-card` and the automations
that used to feed it.

### Added

- Config flow: one entry per coach with name, topic, entities and/or label, extra instructions, AI Task
  entity and schedule (every N hours with an optional time window, and/or a fixed daily time).
- Options flow with an advanced Jinja prompt template (`coach_data`, `topic`, `language`, `instructions`).
- Analysis through `ai_task.generate_data` with a structured output (summary, score, tips, confidence); first
  analysis right after setup; the last result is stored and restored after a restart.
- Entities: score and confidence (long-term statistics), summary, tips, last analysis, analysing, problem,
  *Run analysis* button; English entity IDs `<platform>.ai_coach_<name>_<key>`.
- Actions `ai_coach.run_analysis` (returns the result) and `ai_coach.set_result`; event
  `ai_coach_analysis_completed`.
- Diagnostics without entity lists and prompts.
- Bundled card loaded automatically, with the new `entity` option (any sensor of a coach); the former
  helper and built-in sources and `custom:ai-coach-lite-card` keep working.
- English and Italian translations.

[Unreleased]: https://github.com/artech-lab/ha-ai-coach/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/artech-lab/ha-ai-coach/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/artech-lab/ha-ai-coach/releases/tag/v1.0.0
