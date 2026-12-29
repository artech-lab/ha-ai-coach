# SPDX-License-Identifier: GPL-3.0-or-later
"""Link the numbers written by the AI to the entities they come from: no Home Assistant imports.

The AI declares the values it cites with the name of the sensor, as in the data it
received ("18.2 °C | Bedroom temperature | min 20"). It is never asked for entity IDs,
which models tend to invent, and it is not trusted: a number is linked only when the
entity really had that value when the analysis started. Numbers the AI did not declare
are linked when the sentence tells which entity they belong to. In doubt there is no
link: a missing chart is better than a wrong one.
"""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Mapping
from dataclasses import dataclass
import math
import re
from typing import Any
import unicodedata

_NUMBER = re.compile(r"(?<![\w.,:/])[-\u2212]?\d+(?:[.,\u00a0\u202f'\u2019]\d+)*(?![\d:/])")
_SENTENCE = re.compile(r"[.!?;]\s+")
_LIMIT = re.compile(r"^(min|max)\w*\.?\s*:?\s*([-\u2212]?\d+(?:[.,]\d+)?)", re.I)
_WORD = re.compile(r"(?=\d*[^\W\d_])[^\W_]{3,}")
_MINUTES = re.compile(r"\s?(?:e |and |und )?(\d{1,2})\s?(?:minut\w*|min\b|m\b)", re.I)
_UNIT_FORMS = str.maketrans({"\u03bc": "\u00b5", "\u00b3": "3", "\u00b2": "2", "\u2082": "2"})

# Units the AI can convert or spell out: quantity, size in the first unit of the quantity, spoken forms.
_UNITS: dict[str, tuple[str, float, tuple[str, ...]]] = {
    "°C": ("temperature", 1, ("gradi", "grado", "degrees", "degree", "grad")),
    "%": ("share", 1, ("per cento", "percento", "percent", "prozent")),
    "L": ("volume", 1, ("litri", "litro", "litres", "litre", "liters", "liter")),
    "mL": ("volume", 0.001, ("millilitri", "millilitres", "milliliters", "milliliter")),
    "W": ("power", 1, ("watt", "watts")),
    "kW": ("power", 1000, ("chilowatt", "kilowatt", "kilowatts")),
    "Wh": ("energy", 1, ("wattora", "watt hours", "wattstunden")),
    "kWh": ("energy", 1000, ("chilowattora", "kilowattora", "kilowatt hours", "kilowattstunden")),
    "MWh": ("energy", 1000000, ()),
    "m": ("length", 1, ("metri", "metro", "metres", "meters", "meter")),
    "km": ("length", 1000, ("chilometri", "kilometres", "kilometers", "kilometer")),
    "g": ("mass", 1, ("grammi", "grams", "gramm")),
    "kg": ("mass", 1000, ("chili", "chilogrammi", "kilograms", "kilos", "kilogramm")),
    "min": ("time", 1, ("minuti", "minuto", "minutes", "minute", "minuten")),
    "h": ("time", 60, ("ore", "ora", "hours", "hour", "stunden", "stunde")),
    "ppm": ("ppm", 1, ("parti per milione", "parts per million")),
}


@dataclass(frozen=True)
class Source:
    """Value of an entity when the analysis started."""

    entity_id: str
    name: str
    area: str | None
    value: float
    unit: str | None


@dataclass(frozen=True)
class KeyValue:
    """A value declared by the AI, with the entities it can be."""

    readings: list[tuple[float, int]]
    unit: str
    sources: list[Source]
    limit: tuple[str, float] | None  # in the unit written by the AI


def _plain(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in text if not unicodedata.combining(c))


def _words(text: str) -> set[str]:
    return set(_WORD.findall(_plain(text)))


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


def _digits(raw: str) -> int:
    return len(re.sub(r"\D", "", raw).lstrip("0"))


def _utf16(text: str, index: int) -> int:
    """Offset in UTF-16 units, the ones JavaScript strings use."""
    return len(text[:index].encode("utf-16-le")) // 2


def _unit_end(text: str, end: int, unit: str, fold: bool = False) -> int | None:
    """End of ``unit`` written right after a number, if it is there."""
    start = end + 1 if end < len(text) and text[end].isspace() else end
    stop = start + len(unit)
    written, wanted = text[start:stop].translate(_UNIT_FORMS), unit.translate(_UNIT_FORMS)
    if written != wanted and not (fold and written.casefold() == wanted.casefold()):
        return None
    if unit[-1:].isalnum() and stop < len(text) and (text[stop].isalnum() or text[stop] == "/"):
        return None
    return stop


def _written_units(text: str, end: int, unit: str) -> Iterator[tuple[int, float]]:
    """(end, factor) of every way ``unit`` can be written after a number, conversions included."""
    if (stop := _unit_end(text, end, unit, fold=True)) is not None:
        yield stop, 1.0
    known = _UNITS.get(unit)
    if known is None:
        return
    for symbol, (quantity, size, words) in _UNITS.items():
        if quantity != known[0]:
            continue
        for form in (symbol, *words):
            if (stop := _unit_end(text, end, form, fold=form != "MWh")) is not None:
                yield stop, size / known[1]


def _has_known_unit(text: str, end: int) -> bool:
    return any(
        _unit_end(text, end, form, fold=form != "MWh") is not None
        for symbol, (_, _, words) in _UNITS.items()
        for form in (symbol, *words)
    )


def _fits(
    text: str, match: re.Match[str], source: Source, declared: str | None = None
) -> tuple[int, float, bool] | None:
    """(end, factor to the unit of the entity, unit written) when the number is the value of the entity.

    With ``declared`` (the unit written by the AI) the entity is already named: the rounding can be looser.
    """
    readings = _readings(match.group())

    def same(value: float, half: float, factor: float) -> bool:
        gap = abs(value * factor - source.value)
        return gap <= half * factor + 1e-9 or (declared is not None and gap <= 0.02 * abs(source.value))

    for end, factor in _written_units(text, match.end(), source.unit) if source.unit else ():
        hours = _UNITS.get(source.unit or "", ("",))[0] == "time" and factor * _UNITS[source.unit or ""][1] == 60
        if hours and (minutes := _MINUTES.match(text, end)):  # 7 h 20 min
            if any(same(v + int(minutes.group(1)) / 60, 1 / 120, factor) for v, d in readings if d == 0):
                return minutes.end(), factor, True
        elif any(same(value, 0.5 * 10**-decimals, factor) for value, decimals in readings):
            return end, factor, True
    if _has_known_unit(text, match.end()) or not any(same(v, 0.5 * 10**-d, 1) for v, d in readings):
        return None
    if declared and (end := _unit_end(text, match.end(), declared, fold=True)) is not None:
        return end, 1.0, True
    # No unit, or a translated one ("steps"): only a long number.
    if _digits(match.group()) < 3 or (source.unit and not source.unit.isalpha()):
        return None
    return match.end(), 1.0, False


def _sentence(text: str, position: int) -> str:
    cuts = [0, *(m.end() for m in _SENTENCE.finditer(text)), len(text)]
    begin = max(c for c in cuts if c <= position)
    return text[begin : min((c for c in cuts if c > position), default=len(text))]


def _named(source: Source) -> set[str]:
    return _words(f"{source.name} {source.area or ''}")


def _from_context(
    text: str, match: re.Match[str], sources: list[Source], overlaps: list[int]
) -> tuple[Source, int] | None:
    """The entity of a number the AI did not declare, when the sentence tells which one it is."""
    short = _digits(match.group()) < 3
    found: list[tuple[int, int, Source]] = []
    for source, overlap in zip(sources, overlaps, strict=True):
        fit = _fits(text, match, source)
        if fit is None:
            continue
        end, factor, has_unit = fit
        if not overlap and (short or not has_unit or factor != 1):
            continue  # "21 °C" is probably a target, not the sensor that happens to read 21
        if short and _other_subject(source, overlap, sources, overlaps):
            continue
        found.append((overlap, end, source))
    best = [f for f in found if f[0] == max(x[0] for x in found)]
    return (best[0][2], best[0][1]) if len(best) == 1 else None


def _other_subject(source: Source, overlap: int, sources: list[Source], overlaps: list[int]) -> bool:
    """The sentence is about another sensor: "bedroom at 18.2 °C, heat it to 21 °C"."""
    return any(o > overlap and s.unit == source.unit for s, o in zip(sources, overlaps, strict=True))


def parse_key_values(raw: Any, sources: Iterable[Source]) -> list[KeyValue]:
    """``["18.2 °C | Bedroom temperature | min 20"]``: declared values that a source really had."""
    sources = list(sources)
    if isinstance(raw, str):
        raw = raw.splitlines()
    out = []
    for item in raw if isinstance(raw, list | tuple) else []:
        text, *rest = (part.strip() for part in str(item).split("|"))
        number = _NUMBER.search(text)
        if number is None:
            continue
        limit, names = None, []
        for part in rest:
            if found := _LIMIT.match(part):
                limit = (found.group(1).lower(), float(found.group(2).replace(",", ".").replace("\u2212", "-")))
            elif part:
                names.append(part)
        unit = text[number.end() :].strip()
        name = " ".join(names)
        ranked = []
        for source in sources:
            strict, loose = _fits(text, number, source), _fits(text, number, source, unit)
            if loose is None:
                continue
            full = _plain(name)
            label, area = _plain(source.name), _plain(source.area or "")
            exact = (label in full) + (label in full and bool(area) and area in full) if full else 0
            rank = (exact, len(_words(name) & _named(source)))
            if rank > (0, 0) or (strict is not None and strict[2] and _digits(number.group()) >= 3):
                ranked.append((rank, strict is not None, source))
        top = max((r[:2] for r in ranked), default=None)
        best = [r[2] for r in ranked if r[:2] == top]
        if best:
            out.append(KeyValue(_readings(number.group()), unit, best, limit))
    return out


def build_links(
    messages: Iterable[str], sources: Iterable[Source], key_values: Any = None
) -> list[list[dict[str, Any]]]:
    """Links of every message (summary first, then the tips), offsets in UTF-16 units.

    ``{start, end, entity_id, value}`` and the ``limit`` when the AI gave one.
    """
    sources = list(sources)
    keys = parse_key_values(key_values, sources)
    limits: dict[str, list[Any]] = {}
    out = []
    for text in messages:
        links: list[dict[str, Any]] = []
        after = 0
        for match in _NUMBER.finditer(text):
            if match.start() < after:
                continue
            around = _words(_sentence(text, match.start()))
            overlaps = [len(around & _named(s)) for s in sources]
            context = _from_context(text, match, sources, overlaps)
            pool: dict[str, tuple[Source, int, float, KeyValue]] = {}
            for key in keys:
                if not any(math.isclose(a, b) for a, _ in key.readings for b, _ in _readings(match.group())):
                    continue
                for source in key.sources:
                    fit = _fits(text, match, source, key.unit)
                    overlap = overlaps[sources.index(source)]
                    if fit is None or (
                        _digits(match.group()) < 3 and _other_subject(source, overlap, sources, overlaps)
                    ):
                        continue
                    known = pool.get(source.entity_id)
                    if known is None or (known[3].limit is None and key.limit is not None):
                        pool[source.entity_id] = (source, fit[0], fit[1], key)
            if len(pool) > 1:
                rank = {i: overlaps[sources.index(p[0])] for i, p in pool.items()}
                best = [i for i in pool if rank[i] == max(rank.values())]
                pool = {best[0]: pool[best[0]]} if len(best) == 1 else {}
                if not pool:
                    continue
            if pool:
                source, end, factor, key = next(iter(pool.values()))
                if key.limit:
                    limits.setdefault(source.entity_id, [key.limit[0], round(key.limit[1] * factor, 6)])
            elif context:
                source, end = context
            else:
                continue
            after = end
            links.append(
                {
                    "start": _utf16(text, match.start()),
                    "end": _utf16(text, end),
                    "entity_id": source.entity_id,
                    "value": source.value,
                }
            )
        out.append(links)
    for link in (link for links in out for link in links):
        if link["entity_id"] in limits:
            link["limit"] = list(limits[link["entity_id"]])
    return out


def restore_links(raw: Any, count: int) -> list[list[dict[str, Any]]]:
    """Links read from storage, or none when they do not fit the messages."""
    if not isinstance(raw, list) or len(raw) != count:
        return []
    if not all(isinstance(m, list) and all(isinstance(x, Mapping) and "entity_id" in x for x in m) for m in raw):
        return []
    return [[dict(link) for link in message] for message in raw]
