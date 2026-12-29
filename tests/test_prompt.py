"""Pure functions of the AI request."""

import pytest

from custom_components.ai_coach.prompt import (
    STRUCTURE,
    CoachResult,
    clean_text,
    data_line,
    data_text,
    default_prompt,
    language_name,
    normalize_result,
)


def test_language_name() -> None:
    assert language_name("it") == "Italian"
    assert language_name("it-IT") == "Italian"
    assert language_name("pt_BR") == "Portuguese"
    assert language_name("xx") == "English"
    assert language_name(None) == "English"


def test_normalize_result_clamps_and_cleans() -> None:
    result = normalize_result(
        {"summary": "  ok ", "score": 104.6, "confidence": -2, "tips": ["- Air: open", "", "2) Sleep: 23:00", *"abcd"]},
        "2026-01-01T00:00:00+00:00",
    )
    assert result.summary == "ok"
    assert result.score == 100
    assert result.confidence == 0
    assert result.tips == ["Air: open", "Sleep: 23:00", "a", "b", "c"]
    assert normalize_result({"tips": "one\n\ntwo", "score": "n/a"}, "t").tips == ["one", "two"]
    assert normalize_result({"score": "n/a"}, "t").score is None
    assert normalize_result({"score": float("nan")}, "t").score is None


def test_result_round_trip() -> None:
    result = CoachResult(time="2026-01-01T00:00:00+00:00", summary="s", score=70, confidence=8, tips=["a"])
    assert CoachResult.from_dict(result.as_dict()) == result
    assert CoachResult.from_dict({}) is None
    assert CoachResult.from_dict({"time": 5}) is None


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("L'umiditÃ\u00a0 Ã¨ al 58 %, 24Â°C, lâ€™aria", "L'umidità è al 58 %, 24°C, l’aria"),
        ("Umidit\\u00e0 pi\\u00f9 alta &egrave; 5 \u00b5g", "Umidità più alta è 5 \u00b5g"),
        ("Umidita\u0300 e\u0300", "Umidità è"),
        (
            "E' alta perche' l'umidita' e' troppa, un po' piu' di ieri",
            "È alta perché l'umidità è troppa, un po' più di ieri",
        ),
        ("Umidita alta, puo salire: gia piu di ieri", "Umidità alta, può salire: già più di ieri"),
        ("Imposta 'casa' e 'notte'", "Imposta 'casa' e 'notte'"),
        ("L'aria è già pulita, città", "L'aria è già pulita, città"),
    ],
)
def test_accented_letters_are_repaired(raw: str, expected: str) -> None:
    assert clean_text(raw, "it-IT") == expected
    assert clean_text(expected, "it") == expected


def test_italian_rules_only_in_italian() -> None:
    assert clean_text("The windows' piu", "en") == "The windows' piu"
    assert clean_text(None) == ""


def test_stored_links_are_dropped_when_the_text_changes() -> None:
    link = {"start": 0, "end": 1, "entity_id": "sensor.a", "value": 1}
    stored = {"time": "t", "summary": "è 5", "tips": [], "links": [[link]]}
    assert CoachResult.from_dict(stored).links == [[link]]
    assert CoachResult.from_dict({**stored, "summary": "Ã¨ 5"}).links == []


def test_data_lines_match_the_card() -> None:
    assert data_line("Living room CO2", "Living room", "1180", "ppm") == "- Living room CO2 [Living room]: 1180 ppm"
    assert data_line("Humidity", None, "unavailable", "%") == "- Humidity: unavailable"
    assert data_line("sensor.gone", None, None, None) == "- sensor.gone: missing"
    assert data_text([]) == "No data."


def test_default_prompt() -> None:
    prompt = default_prompt(
        "home energy", "- Power: 300 W", "Monday", "Italian", "Energia", "Night tariff after 23:00."
    )
    assert "Topic of the analysis: home energy." in prompt
    assert "- Power: 300 W" in prompt
    assert "Write in Italian." in prompt
    assert '"Energia: ..."' in prompt
    assert "Night tariff after 23:00." in prompt
    assert "Additional instructions" not in default_prompt("t", "d", "w", "English", "Energy")
    assert set(STRUCTURE) == {"summary", "score", "tips", "confidence", "key_values"}
    assert "key_values:" in prompt and "accented letters" in prompt
