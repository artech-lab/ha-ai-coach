# SPDX-License-Identifier: GPL-3.0-or-later
"""Pure functions for the AI request: no Home Assistant imports.

The prompt is written in English, which every model understands best, and asks
for the answer in the language of the Home Assistant instance.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import asdict, dataclass, field
import html
import math
import re
from typing import Any
import unicodedata

from .const import MAX_TIPS, SUMMARY_MAX
from .links import restore_links

LANGUAGES: dict[str, str] = {
    "en": "English",
    "it": "Italian",
    "de": "German",
    "fr": "French",
    "es": "Spanish",
    "pt": "Portuguese",
    "nl": "Dutch",
    "pl": "Polish",
    "sv": "Swedish",
    "da": "Danish",
    "nb": "Norwegian",
    "fi": "Finnish",
    "cs": "Czech",
    "ru": "Russian",
    "uk": "Ukrainian",
    "el": "Greek",
    "tr": "Turkish",
    "ja": "Japanese",
    "zh": "Chinese",
    "ko": "Korean",
}
# An example theme label in the answer language, so the model writes the chips in it.
THEME_EXAMPLE: dict[str, str] = {"en": "Energy", "it": "Energia", "de": "Energie", "fr": "Energie", "es": "Energia"}

# How to write: also in the structure, which is sent with the prompt templates of the users too.
WRITING = (
    "Write every measured value with digits and its unit symbol (18.2 °C, 1.1 L, 58 %). Use the correct spelling of "
    "the language with all its accented letters (such as è, à, ù, ü), never an apostrophe or a plain letter instead"
)

STRUCTURE: dict[str, dict[str, Any]] = {
    "summary": {
        "description": f"Current situation in at most 220 characters, with the most relevant value. {WRITING}",
        "required": True,
        "selector": {"text": {}},
    },
    "score": {
        "description": "Overall score from 5 to 100, consistent with the summary",
        "required": True,
        "selector": {"number": {"min": 5, "max": 100}},
    },
    "tips": {
        "description": "3 to 5 actionable tips, each starting with a one-word theme label and a colon, then the "
        f"measured value it is about. {WRITING}",
        "required": True,
        "selector": {"text": {"multiple": True}},
    },
    # Not checked by Home Assistant: an answer without it is still valid.
    "key_values": {
        "description": "Every measured value cited in the summary and in the tips, one line each: the value with its "
        "unit exactly as written in the text, a vertical bar and the name of the sensor exactly as written in the "
        "data; when it has a sensible threshold also a bar, min or max and the threshold as a plain number in the "
        "same unit. Only values read from the data, never targets, times or durations of the actions. Examples: "
        "18.2 °C | Bedroom temperature | min 20 and 1180 ppm | Hall CO2 | max 800 and 1.1 L | Water today",
        "required": True,
        "selector": {"text": {"multiple": True}},
    },
    "confidence": {
        "description": "Confidence from 1 to 10 about completeness and consistency of the data",
        "required": True,
        "selector": {"number": {"min": 1, "max": 10}},
    },
}


@dataclass
class CoachResult:
    """The outcome of one analysis, as stored and shown."""

    time: str  # ISO 8601
    summary: str = ""
    score: int | None = None
    confidence: int | None = None
    tips: list[str] = field(default_factory=list)
    # One list per message (summary, then the tips): see links.py
    links: list[list[dict[str, Any]]] = field(default_factory=list)

    @property
    def messages(self) -> list[str]:
        """What the coach says, in order."""
        return [self.summary, *self.tips]

    def as_dict(self) -> dict[str, Any]:
        """Serialisable form."""
        return asdict(self)

    def as_answer(self) -> dict[str, Any]:
        """What the event and the action return: the links are only for the card."""
        return {key: value for key, value in self.as_dict().items() if key != "links"}

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> CoachResult | None:
        """Restore a stored result; None if it is not usable."""
        if not isinstance(data, Mapping) or not isinstance(data.get("time"), str):
            return None
        result = normalize_result(data, data["time"])
        # the links are positions in the text: they hold only if it did not change
        if result.messages == [data.get("summary"), *(data.get("tips") or [])]:
            result.links = restore_links(data.get("links"), len(result.messages))
        return result


def language_name(code: str | None) -> str:
    """English name of a language code ("it-IT" -> "Italian")."""
    base = (code or "en").replace("_", "-").split("-")[0].lower()
    return LANGUAGES.get(base, "English")


def _clamp(value: Any, low: int, high: int) -> int | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if math.isnan(number) or math.isinf(number):
        return None
    return round(max(low, min(high, number)))


_BULLET = re.compile(r"^(?:[-*•]|\d+[.)])\s+")


# UTF-8 read as Windows-1252 ("Ã¨" for "è", "Â°" for "°", "â€™" for "’"), the usual damage on the way.
_CP1252 = "\u0080-\u00bf€‚ƒ„…†‡ˆ‰Š‹Œ‘’“”•–—˜™š›œŸŽž"
_MOJIBAKE = re.compile(f"[ÂÃ][{_CP1252}]|â[{_CP1252}]{{2}}")
_ESCAPE = re.compile(r"\\u([0-9a-fA-F]{4})")
_IT_APOSTROPHE = re.compile(r"(?<!\w)(?<!\s['’])(?<!^['’])([^\W\d_]*[aeiou])['’´`](?![\w'’])", re.I)
_IT_GRAVE = str.maketrans("aeiouAEIOU", "àèìòùÀÈÌÒÙ")
# Words that really end with an apostrophe.
_IT_CUT = {"po", "mo", "be", "va", "fa", "da", "di", "sta", "to", "de", "ne", "a", "co", "que", "ca", "vo", "su", "i"}
_IT_ACCENTED = (
    "umidità qualità quantità attività intensità densità velocità capacità possibilità affidabilità priorità "
    "continuità elettricità luminosità città più già così può perché poiché finché affinché benché cioè però "
    "lunedì martedì mercoledì giovedì venerdì"
)
_IT_PLAIN = {w.translate(str.maketrans("àèéìòù", "aeeiou")): w for w in _IT_ACCENTED.split()}
_IT_PLAIN_WORD = re.compile(rf"\b(?:{'|'.join(_IT_PLAIN)})\b(?!['’´`])", re.I)


def _repair(match: re.Match[str]) -> str:
    raw = bytearray()
    for char in match.group():
        try:
            raw += char.encode("cp1252")
        except UnicodeEncodeError:
            raw += char.encode("latin-1")
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return match.group()


def _accent(match: re.Match[str]) -> str:
    word = match.group(1)
    low = word.lower()
    if low in _IT_CUT:
        return match.group()
    if (low.endswith("che") and len(low) > 3) or low == "se":
        return word[:-1] + ("É" if word[-1].isupper() else "é")
    return word[:-1] + word[-1].translate(_IT_GRAVE)


def _plain_word(match: re.Match[str]) -> str:
    word, right = match.group(), _IT_PLAIN[match.group().lower()]
    return right.upper() if word.isupper() else right.capitalize() if word[0].isupper() else right


def clean_text(text: Any, language: str | None = None) -> str:
    """Text of the AI with its accented letters: for the card, the notifications and the voice.

    Models and what is in between can lose them: wrong encodings, escapes, separate
    accents and, in Italian, an apostrophe or nothing in place of the accent.
    """
    out = html.unescape(str(text or ""))
    out = _ESCAPE.sub(lambda m: m.group() if 0xD800 <= int(m[1], 16) <= 0xDFFF else chr(int(m[1], 16)), out)
    out = unicodedata.normalize("NFC", _MOJIBAKE.sub(_repair, out)).replace("\ufffd", "").strip()
    if (language or "").replace("_", "-").split("-")[0].lower() == "it":
        if not re.search(r"(?:^|\s)['‘]\w", out):  # 'quoted text' ends with an apostrophe too
            out = _IT_APOSTROPHE.sub(_accent, out)
        out = _IT_PLAIN_WORD.sub(_plain_word, out)
    return out


def normalize_result(data: Mapping[str, Any], when: str, language: str | None = None) -> CoachResult:
    """Validate the structured output of the AI task."""
    tips = data.get("tips")
    if isinstance(tips, str):
        tips = tips.splitlines()
    if not isinstance(tips, list | tuple):
        tips = []
    clean = [text for t in tips if (text := _BULLET.sub("", clean_text(t, language)))]
    return CoachResult(
        time=when,
        summary=clean_text(data.get("summary"), language)[:SUMMARY_MAX],
        score=_clamp(data.get("score"), 0, 100),
        confidence=_clamp(data.get("confidence"), 0, 10),
        tips=clean[:MAX_TIPS],
    )


def data_line(name: str, area: str | None, state: str | None, unit: str | None) -> str:
    """One line of the data block: ``- Name [Area]: value unit``."""
    if state is None:
        value = "missing"
    elif state in ("unavailable", "unknown"):
        value = state
    else:
        value = f"{state} {unit}" if unit else state
    return f"- {name}{f' [{area}]' if area else ''}: {value}"


def data_text(lines: Iterable[str]) -> str:
    """The data block sent to the AI."""
    text = "\n".join(lines)
    return text or "No data."


def default_prompt(topic: str, data: str, when: str, language: str, theme_example: str, extra: str = "") -> str:
    """Instructions used when the coach has no prompt template of its own."""
    extra = extra.strip()
    return "\n".join(
        [
            "You are an AI coach inside the Home Assistant smart home app. You analyse real data collected "
            "automatically and propose practical, concrete actions.",
            "",
            f"Topic of the analysis: {topic}.",
            f"Date and time: {when}.",
            "",
            'Data (name [area]: value unit). "unavailable" means the sensor is offline and "unknown" or "missing" '
            "that it has no value: never invent those values and do not base advice on them, consider them only "
            "for the confidence.",
            data,
            f"\nAdditional instructions from the user:\n{extra}\n" if extra else "",
            f"Write in {language}. Provide:",
            "1. summary: the current situation in at most 220 characters, citing the most relevant value with its "
            "unit and where it comes from.",
            f"2. tips: from 3 to {MAX_TIPS} actionable tips, at most 250 characters each, each about a different "
            f'theme. Start every tip with a one-word theme label in {language} followed by a colon (for example "'
            f'{theme_example}: ..."). After the label cite the current value and how far it is from a sensible '
            "target, then a concrete action with quantity or duration and when to do it. No generic advice.",
            "3. score: overall score from 5 to 100, consistent with the summary: 80-100 excellent, 60-79 good, "
            "40-59 needs attention, 5-39 critical.",
            "4. confidence: from 1 to 10, only about how complete and consistent the data is (10 = every value "
            "available and coherent), not about how good the situation is.",
            "5. key_values: every measured value you cited in the summary and in the tips, one per line, as "
            '"value unit | sensor name | min or max threshold", with the value as written in your text and the name '
            "as written in the data. Leave out the threshold when there is no sensible one, and never list targets.",
            f"{WRITING}.",
        ]
    )
