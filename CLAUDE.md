# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project: AI Coach

Home Assistant custom integration (`ai_coach`, HACS category Integration) with a bundled dashboard card.
Each config entry is a "coach": on a schedule it sends the values of a group of entities (list and/or label)
to Home Assistant's AI Task integration and exposes the structured answer (score, summary, tips, confidence)
as entities. It replaces the standalone card `artech-lab/ai-coach-card` and the automations that fed it.

Answer the maintainer in the language they write in. Code, comments, commit messages, entity IDs and the
English README stay in English.

## Commands

```bash
python3.13 -m venv .venv && . .venv/bin/activate && pip install -r requirements_test.txt
npm run test:e2e                         # voice layout in a real browser (demo data)
scripts/check.sh                         # everything CI runs: ruff, card syntax, card tests (node), pytest
pytest tests/test_coach.py -k schedule   # one Python test
node --test tests/js/card.test.mjs       # card unit tests only
npm install && npx playwright install chromium && npm run screenshots   # README images (demo data)
```

`CHROME_PATH=/path/to/chrome` makes the screenshot script use an installed browser.

Slash commands: `/publish` (first publication, release, HACS default store) and `/release X.Y.Z`.

## Layout

| Path | Content |
| --- | --- |
| `custom_components/ai_coach/coach.py` | `Coach`: sources, data block, prompt, `ai_task.generate_data` call, schedule, `Store` |
| `.../links.py` | Pure functions: numbers of the answer -> the entities they come from, with the limits given by the AI |
| `.../prompt.py` | Pure functions (no HA imports): default prompt, structure, result validation, data lines |
| `.../sensor.py`, `binary_sensor.py`, `button.py`, `entity.py` | Entities; `entity.py` fixes English entity IDs |
| `.../config_flow.py` | Setup form and options form (with the prompt template) |
| `.../__init__.py` | Card serving (`/ai_coach/ai-coach-card.js?v=<version>`), actions, entry setup |
| `.../frontend/ai-coach-card.js` | The card: one dependency-free ES module, UTF-8. The `accv*` block is the voice layout |
| `tests/` | pytest on a real HA core with a fake `ai_task.generate_data`; `tests/js/` card unit tests, `e2e.mjs` browser tests |
| `scripts/demo.cjs`, `scripts/screenshots.cjs` | Demo data and README images |

## Architecture notes

- Entity IDs: `<platform>.ai_coach_<slug(title)>_<key>`, set explicitly in `CoachEntity`, never translated.
  `translation_key` = description key; the card finds the sibling entities on the device by
  `translation_key` (`ACC_SIBLINGS`). A unit test keeps the two lists in sync.
- The prompt is English and asks for the answer in `hass.config.language`. The user's prompt template, when
  set, replaces it entirely (`coach_data`, `topic`, `language`, `instructions`); the structure never changes.
- Data line format `- Name [Area]: value unit` must stay identical in `prompt.data_line` and the card's
  `accDataText` (the card keeps a browser-only analysis for setups without the integration).
- Scheduling: `async_track_time_change` every hour at :00, runs when `hour % interval == 0` inside the window;
  optional daily time; one run `SETUP_DELAY_S` after start-up when nothing is stored yet.
- Failures keep the previous result, set `last_error` (problem binary sensor, `error` attribute) and are
  raised to the button / action caller.
- Links: the AI is never asked for entity IDs. `link_numbers` compares every number with the values the sources
  (and what the prompt template read) had when the analysis started, same unit and precision; in doubt, no link.
  `limits` is an optional field of the structure. The sensors expose `links` (`_unrecorded_attributes`), one list
  per message of `{start, end, entity_id, value, limit?}` with UTF-16 offsets; the event and the action response
  do not include them (`CoachResult.as_answer`).
- Voice layout (default): `AccvVoice` is the player (text, box, bars, navigation), created by `_syncVoice` only
  when the result, the engine or the language change, never on a plain `hass` update. The end of a message comes
  from the audio events or a timer, `requestAnimationFrame` only draws and runs only while speaking on a visible
  page. `accvEngine` picks the `tts` entity and the language as the engine spells it. `_paint` computes readable
  tones (4.5:1) from the real colours. `ACCV_CSS` is added only in this layout.
- `ai_task` is an after-dependency, not a dependency: tests register a fake service.

## Rules

1. The card file is UTF-8 (no BOM, LF): write normal characters as they are, invisible ones as `\uXXXX`
   (checked by `tests/js/check-encoding.mjs`). Every user string goes in `ACC_I18N`, in `en`, `it` and `de`.
2. Integration strings go in `translations/en.json` and `it.json` with the same keys (tested).
3. Version only in `manifest.json` (tested). Releasing = bump it on `main` with a `CHANGELOG.md` section; the
   Validate workflow tags and releases when every check is green.
4. No personal data in the repository: no names, places, real entity IDs or measurements. Examples and
   images use demo data only. Copyright holder: "The ha-ai-coach contributors".
5. Diagnostics must never include entity lists, instructions or prompt templates.
6. Keep every option of the former standalone card working (`entities`/`label` built-in mode, helper mode,
   `custom:ai-coach-lite-card`). Layouts `full` and `compact` must not change when the voice layout does.
7. The card tells, it does not command the home: no action buttons, no score next to a tip. The voice starts only
   with a tap. Texts of the AI enter the page only with `textContent`.
8. `CLAUDE.md`, `.claude/` and `.vscode/` are local maintainer files, ignored by git as in the other repositories.
