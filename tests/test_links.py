"""Numbers of the AI answer linked to the entities they come from."""

import pytest

from custom_components.ai_coach.links import Source, build_links, restore_links


def link_numbers(text: str, sources: list[Source]) -> list[dict]:
    return build_links([text], sources)[0]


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


# Names in another language than the text, like many real installations.
FOREIGN = [
    Source("sensor.lr_h", "Living room humidity", None, 58.0, "%"),
    Source("sensor.battery", "Phone battery", None, 58.0, "%"),
    Source("sensor.water", "Daily hydration", None, 1.1, "L"),
    Source("sensor.power", "Home power", None, 1184.0, "W"),
    Source("sensor.sleep", "Sleep duration", None, 7.33, "h"),
    Source("sensor.bed_t", "Bedroom temperature", None, 18.26, "°C"),
    Source("sensor.steps", "Daily steps", None, 6850.0, "steps"),
]


@pytest.mark.parametrize(
    ("text", "key", "written", "entity_id", "limit"),
    [
        ("Umidità: 58 %, vicina al 60 %.", "58 % | Living room humidity | max 60", "58 %", "sensor.lr_h", ["max", 60]),
        ("Idratazione: 1,1 L finora.", "1,1 L | Daily hydration | min 2", "1,1 L", "sensor.water", ["min", 2]),
        ("Idratazione: 1,1 litri finora.", "1,1 L | Daily hydration", "1,1 litri", "sensor.water", None),
        ("Bevuti 1100 ml.", "1100 mL | Daily hydration | min 2000", "1100 ml", "sensor.water", ["min", 2]),
        ("Consumo: 1,2 kW adesso.", "1,2 kW | Home power | max 1", "1,2 kW", "sensor.power", ["max", 1000]),
        (
            "Riposo: 7 h 20 min stanotte.",
            "7 h 20 min | Sleep duration | min 8",
            "7 h 20 min",
            "sensor.sleep",
            ["min", 8],
        ),
        ("Clima: 18,2 gradi.", "18,2 °C | Bedroom temperature | min 20", "18,2 gradi", "sensor.bed_t", ["min", 20]),
        ("Passi: 6.850 finora.", "6.850 passi | Daily steps | min 8000", "6.850", "sensor.steps", ["min", 8000]),
    ],
)
def test_declared_values(text: str, key: str, written: str, entity_id: str, limit: list | None) -> None:
    (link,) = build_links([text], FOREIGN, [key])[0]
    assert text[link["start"] : link["end"]] == written
    assert link["entity_id"] == entity_id
    assert link.get("limit") == limit


@pytest.mark.parametrize(
    ("text", "keys"),
    [
        ("Umidità al 58 %.", ["58 % | Sala"]),  # two sensors read 58 % and the name is of neither
        ("Umidità al 45 %.", ["45 % | Living room humidity"]),  # never had that value
        ("Umidità al 58 %.", ["58 °C | Living room humidity"]),  # another unit
        ("Umidità al 58 %.", ["", "|", "nonsense", None, "x | y | min z"]),
        ("Apri per 58 minuti.", ["58 % | Living room humidity"]),
    ],
)
def test_wrong_declarations_are_ignored(text: str, keys: list) -> None:
    assert build_links([text], FOREIGN, keys) == [[]]


def test_declared_twins_are_told_apart_by_area_or_sentence() -> None:
    twins = [
        Source("sensor.a", "Temperatura", "Camera", 20.4, "°C"),
        Source("sensor.b", "Temperatura", "Studio", 20.4, "°C"),
    ]
    assert build_links(["Ci sono 20,4 °C."], twins, ["20,4 °C | Temperatura [Studio]"])[0][0]["entity_id"] == "sensor.b"
    assert build_links(["Ci sono 20,4 °C."], twins, ["20,4 °C | Temperatura"]) == [[]]
    assert build_links(["Nello studio 20,4 °C."], twins, ["20,4 °C | Temperatura"])[0][0]["entity_id"] == "sensor.b"


def test_a_limit_follows_the_sensor_in_every_message() -> None:
    links = build_links(
        ["In camera 18,2 °C.", "Camera a 18,2 °C."], SOURCES, ["18,2 °C | Temperatura [Camera] | min 20"]
    )
    assert [m[0]["limit"] for m in links] == [["min", 20.0]] * 2
    assert "limit" not in build_links(["CO2 1.180 ppm"], SOURCES, ["18,2 °C | Temperatura | min 20"])[0][0]


def test_a_declared_value_is_not_a_target_of_another_sensor() -> None:
    keys = ["21 °C | Temperatura [Soggiorno]", "18,2 °C | Temperatura [Camera] | min 20"]
    links = build_links(["Temperatura: in camera 18,2 °C, scalda fino a 21 °C."], SOURCES, keys)[0]
    assert [x["entity_id"] for x in links] == ["sensor.bedroom_t"]


def test_restore() -> None:
    links = build_links(["Camera 18,2 °C"], SOURCES)
    assert restore_links(links, 1) == links
    assert restore_links(links, 2) == []
    assert restore_links([["x"]], 1) == []
    assert restore_links(None, 1) == []
