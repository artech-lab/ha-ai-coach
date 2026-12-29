# SPDX-License-Identifier: GPL-3.0-or-later
"""Link the numbers written by the AI to the entities they come from: no Home Assistant imports.

The AI is never asked for entity IDs, which models tend to invent. A number is
linked only when it equals, at the precision it is written with, the value an
entity had when the analysis started and it is clear which entity it is. In
doubt there is no link: a missing chart is better than a wrong one.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
import math
import re
from typing import Any
import unicodedata

_NUMBER = re.compile(r"(?<![\w.,:/])[-\u2212]?\d+(?:[.,\u00a0\u202f'\u2019]\d+)*(?![\d:/])")
_SENTENCE = re.compile(r"[.!?;]\s+")
_LIMIT = re.compile(r"^(.+?)\s*\|\s*(min|max)\s*(-?\d+(?:[.,]\d+)?)\D*$", re.I)
_WORD = re.compile(r"(?=\d*[^\W\d_])[^\W_]{3,}")
_UNIT_FORMS = str.maketrans({"\u03bc": "\u00b5", "\u00b3": "3", "\u00b2": "2", "\u2082": "2"})


@dataclass(frozen=True)
class Source:
    """Value of an entity when the analysis started."""

    entity_id: str
    name: str
    area: str | None
    value: float
    unit: str | None


def _words(text: str) -> set[str]:
    plain = unicodedata.normalize("NFKD", text.lower())
    return set(_WORD.findall("".join(c for c in plain if not unicodedata.combining(c))))


def _readings(raw: str) -> list[tuple[float, int]]:
    """Possible (value, decimals) of a written number: "1.180" is 1180 or 1.18."""
    sign = -1 if raw[0] in "-\u2212" else 1
    raw = raw.lstrip("-\u2212")
    parts = re.split(r"[^\d]", raw)
    out: list[tuple[float, int]] = []
    if len(parts) == 1:
        return [(sign * float(raw), 0)]
    if all(len(p) == 3 for p in parts[1:]) and len(parts[0]) <= 3 and parts[0] != "0":
        out.append((sign * float("".join(parts)), 0))
    last = re.sub(r"\d", "", raw)[-1]
    if last in ".," and (len(parts) == 2 or all(len(p) == 3 for p in parts[1:-1])):
        out.append((sign * float("".join(parts[:-1]) + "." + parts[-1]), len(parts[-1])))
    return out


def _utf16(text: str, index: int) -> int:
    """Offset in UTF-16 units, the ones JavaScript strings use."""
    return len(text[:index].encode("utf-16-le")) // 2


def _unit_end(text: str, end: int, unit: str) -> int | None:
    """End of ``unit`` written right after a number, if it is there."""
    start = end + 1 if end < len(text) and text[end].isspace() else end
    stop = start + len(unit)
    if text[start:stop].translate(_UNIT_FORMS) != unit.translate(_UNIT_FORMS):
        return None
    if unit[-1:].isalnum() and stop < len(text) and text[stop].isalnum():
        return None
    return stop


def link_numbers(text: str, sources: Iterable[Source]) -> list[dict[str, Any]]:
    """Links of one message: ``{start, end, entity_id, value}``, offsets in UTF-16 units."""
    sources = list(sources)
    cuts = [0, *(m.end() for m in _SENTENCE.finditer(text)), len(text)]
    out: list[dict[str, Any]] = []
    for match in _NUMBER.finditer(text):
        begin = max(c for c in cuts if c <= match.start())
        finish = min((c for c in cuts if c > match.start()), default=len(text))
        around = _words(text[begin:finish])
        digits = len(re.sub(r"\D", "", match.group()).lstrip("0"))
        overlaps = [len(around & _words(f"{s.name} {s.area or ''}")) for s in sources]
        found: list[tuple[int, int, Source]] = []
        for source, overlap in zip(sources, overlaps, strict=True):
            hits = [
                decimals
                for value, decimals in _readings(match.group())
                if abs(value - source.value) <= 0.5 * 10**-decimals + 1e-9
            ]
            if not hits:
                continue
            end = _unit_end(text, match.end(), source.unit) if source.unit else None
            if end is None:
                # No unit, or a translated one ("steps"): only a long number next to the name of the entity.
                if digits < 3 or not overlap or (source.unit and not source.unit.isalpha()):
                    continue
                end = match.end()
            elif not overlap and digits < 3:
                continue  # "21 °C" is probably a target, not the sensor that happens to read 21
            elif digits < 3 and any(
                o > overlap and s.unit == source.unit for s, o in zip(sources, overlaps, strict=True)
            ):
                continue  # the sentence is about another sensor: "bedroom at 18.2 °C, heat it to 21 °C"
            found.append((overlap, end, source))
        if not found:
            continue
        best = max(f[0] for f in found)
        top = [f for f in found if f[0] == best]
        if len(top) != 1:
            continue
        _, end, source = top[0]
        out.append(
            {
                "start": _utf16(text, match.start()),
                "end": _utf16(text, end),
                "entity_id": source.entity_id,
                "value": source.value,
            }
        )
    return out


def parse_limits(raw: Any) -> list[tuple[float, str, str, float]]:
    """``["18.2 °C | min 20"]`` -> ``[(18.2, "°C", "min", 20.0)]``; anything else is ignored."""
    if isinstance(raw, str):
        raw = raw.splitlines()
    out: list[tuple[float, str, str, float]] = []
    for item in raw if isinstance(raw, list | tuple) else []:
        match = _LIMIT.match(str(item).strip())
        number = _NUMBER.search(match.group(1)) if match else None
        if not match or not number:
            continue
        limit = float(match.group(3).replace(",", "."))
        unit = match.group(1)[number.end() :].strip()
        out.extend((value, unit, match.group(2).lower(), limit) for value, _ in _readings(number.group()))
    return out


def _same_unit(limit_unit: str, source_unit: str | None, after: str) -> bool:
    """A limit counts for the unit of the entity, or for the word written in the text ("steps", "passi")."""
    unit = limit_unit.translate(_UNIT_FORMS).casefold()
    known = (source_unit or "").translate(_UNIT_FORMS).casefold()
    return not unit or unit == known or after.translate(_UNIT_FORMS).casefold().startswith(unit)


def build_links(messages: Iterable[str], sources: Iterable[Source], limits: Any = None) -> list[list[dict[str, Any]]]:
    """Links of every message (summary first, then the tips), with the limit when the AI gave one."""
    sources = list(sources)
    units = {s.entity_id: s.unit for s in sources}
    parsed = parse_limits(limits)
    out = []
    for text in messages:
        links = link_numbers(text, sources)
        for link in links:
            written = text.encode("utf-16-le")[link["start"] * 2 :].decode("utf-16-le")
            after = _NUMBER.sub("", written, count=1).lstrip()
            for value, unit, kind, limit in parsed:
                same_value = math.isclose(value, link["value"], rel_tol=0.005, abs_tol=0.051)
                if same_value and _same_unit(unit, units[link["entity_id"]], after):
                    link["limit"] = [kind, limit]
                    break
        out.append(links)
    return out


def restore_links(raw: Any, count: int) -> list[list[dict[str, Any]]]:
    """Links read from storage, or none when they do not fit the messages."""
    if not isinstance(raw, list) or len(raw) != count:
        return []
    if not all(isinstance(m, list) and all(isinstance(x, Mapping) and "entity_id" in x for x in m) for m in raw):
        return []
    return [[dict(link) for link in message] for message in raw]
