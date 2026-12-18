def weather(city):
    if city == "Atlantis":
        raise ValueError(f"no such city: {city}")
    return {"Paris": "18°C, clear", "Oslo": "4°C, rain"}[city]


def three_at_once():
    return FakeClient(
        reply(tool_use("toolu_01", "get_weather", city="Paris"), tool_use("toolu_02", "get_weather", city="Atlantis"),
              tool_use("toolu_03", "get_weather", city="Oslo")),
        reply(text("Paris 18°C, Oslo 4°C. I could not find Atlantis.")))


def test_one_fails():
    client = three_at_once()
    answer = ask(client, "Weather in Paris, Atlantis and Oslo?", {"get_weather": weather})
    assert answer == "Paris 18°C, Oslo 4°C. I could not find Atlantis.", f"the user got: {answer!r}"
    sent = [b for m in client.requests[1]["messages"] if m["role"] == "user" for b in m["content"] if isinstance(b, dict)]
    bad = [b for b in sent if b.get("tool_use_id") == "toolu_02"]
    assert bad and bad[0].get("is_error") is True, f"the failed call was sent back as {bad}: Claude cannot tell it failed"
    assert "no such city" in bad[0]["content"], "the error does not say what went wrong"


def test_one_message():
    client = three_at_once()
    ask(client, "Weather in Paris, Atlantis and Oslo?", {"get_weather": weather})
    users = [m for m in client.requests[1]["messages"] if m["role"] == "user"]
    assert len(users) == 2, f"the three results went in {len(users) - 1} messages, not one"
    assert [b["tool_use_id"] for b in users[-1]["content"]] == ["toolu_01", "toolu_02", "toolu_03"], "not every result, or not in order"


def test_all_fine():
    client = FakeClient(reply(tool_use("toolu_01", "get_weather", city="Paris"), tool_use("toolu_02", "get_weather", city="Oslo")),
                        reply(text("Paris 18°C, Oslo 4°C.")))
    answer = ask(client, "Paris and Oslo?", {"get_weather": weather})
    sent = client.requests[1]["messages"][-1]["content"]
    assert not any(b.get("is_error") for b in sent), "a result that worked is marked as an error"
    assert answer == "Paris 18°C, Oslo 4°C.", f"the user got: {answer!r}"
