"""Numbers of the AI answer linked to the entities they come from."""

import pytest

from custom_components.ai_coach.links import Source, build_links, link_numbers, parse_limits, restore_links

SOURCES = [
    Source("sensor.bedroom_t", "Temperatura", "Camera", 18.2, "°C"),
    Source("sensor.living_t", "Temperatura", "Soggiorno", 21.0, "°C"),
    Source("sensor.hall_co2", "CO2 corridoio", None, 1180.0, "ppm"),
    Source("sensor.pm25", "PM2.5", "Soggiorno", 5.04, "µg/m³"),
    Source("sensor.steps", "Passi giornalieri", None, 6850.0, "steps"),
]


def _ids(text: str) -> list[tuple[str, str]]:
    return [(text[x["start"] : x["end"]], x["entity_id"]) for x in link_numbers(text, SOURCES)]


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("In camera ci sono 18,2 °C.", [("18,2 °C", "sensor.bedroom_t")]),
        ("Bedroom at 18.2°C, CO2 at 1180 ppm.", [("18.2°C", "sensor.bedroom_t"), ("1180 ppm", "sensor.hall_co2")]),
        ("La CO₂ è a 1.180 ppm", [("1.180 ppm", "sensor.hall_co2")]),
        ("La CO2 è a 1\u202f180 ppm", [("1\u202f180 ppm", "sensor.hall_co2")]),
        ("PM2.5 a 5,0 μg/m3", [("5,0 μg/m3", "sensor.pm25")]),
        ("Hai fatto 6.850 passi", [("6.850", "sensor.steps")]),
        # targets, times and other quantities are not readings
        ("Porta la stanza a 21 °C entro le 18:20.", []),
        ("Apri dalle 10:00 per 18 minuti", []),
        ("Sono 18,2 kWh", []),
        ("Il soggiorno è a 21 °C", [("21 °C", "sensor.living_t")]),
        ("Temperatura: in camera 18,2 °C, scalda fino a 21 °C.", [("18,2 °C", "sensor.bedroom_t")]),
        (
            "In camera 18,2 °C, in soggiorno 21 °C.",
            [("18,2 °C", "sensor.bedroom_t"), ("21 °C", "sensor.living_t")],
        ),
        ("", []),
    ],
)
def test_link_numbers(text: str, expected: list[tuple[str, str]]) -> None:
    assert _ids(text) == expected


def test_same_value_is_linked_only_when_the_text_tells_which_one() -> None:
    twins = [
        Source("sensor.a", "Temperatura", "Camera", 20.4, "°C"),
        Source("sensor.b", "Temperatura", "Studio", 20.4, "°C"),
    ]
    assert [x["entity_id"] for x in link_numbers("Nello studio 20,4 °C.", twins)] == ["sensor.b"]
    assert link_numbers("Temperatura a 20,4 °C.", twins) == []


def test_offsets_are_utf16() -> None:
    link = link_numbers("\U0001f321 Camera 18,2 °C", SOURCES)[0]
    assert (link["start"], link["end"]) == (10, 17)


def test_limits() -> None:
    assert parse_limits(["18.2 °C | min 20", "1180 ppm | MAX 800 ppm", "nonsense", None]) == [
        (18.2, "°C", "min", 20.0),
        (1180.0, "ppm", "max", 800.0),
    ]
    assert parse_limits(None) == []
    links = build_links(["Camera 18,2 °C", "CO2 1.180 ppm"], SOURCES, ["18,2 °C | min 20"])
    assert links[0][0]["limit"] == ["min", 20.0]
    assert "limit" not in links[1][0]


def test_a_limit_counts_only_for_its_unit() -> None:
    twins = [
        Source("sensor.bath_t", "Temperatura", "Bagno", 20.0, "°C"),
        Source("sensor.bath_h", "Umidità", "Bagno", 20.0, "%"),
    ]
    links = build_links(["Umidità in bagno 20 %."], twins, ["20 °C | min 21", "20 % | min 40"])
    assert links[0][0]["limit"] == ["min", 40.0]
    assert "limit" not in build_links(["Umidità in bagno 20 %."], twins, ["20 °C | min 21"])[0][0]
    steps = build_links(["Hai fatto 6.850 passi"], SOURCES, ["6.850 passi | min 8000"])
    assert steps[0][0]["limit"] == ["min", 8000.0]


def test_restore() -> None:
    links = build_links(["Camera 18,2 °C"], SOURCES)
    assert restore_links(links, 1) == links
    assert restore_links(links, 2) == []
    assert restore_links([["x"]], 1) == []
    assert restore_links(None, 1) == []
