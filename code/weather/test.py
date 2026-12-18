WEATHER = {"Paris": "18°C, clear", "Oslo": "4°C, rain"}


def test_two_cities():
    client = FakeClient(
        reply(text("Let me check Paris first."), tool_use("toolu_01", "get_weather", city="Paris")),
        reply(tool_use("toolu_02", "get_weather", city="Oslo")),
        reply(text("Paris is warmer: 18°C against 4°C in Oslo.")))
    answer = ask(client, "Is it warmer in Paris or in Oslo?", {"get_weather": lambda city: WEATHER[city]})
    assert len(client.requests) == 3, f"Claude was asked {len(client.requests)} times, it needed 3"
    assert answer == "Paris is warmer: 18°C against 4°C in Oslo.", f"the user got: {answer!r}"


def test_one_city():
    client = FakeClient(reply(tool_use("toolu_01", "get_weather", city="Oslo")), reply(text("4°C and rain.")))
    answer = ask(client, "Weather in Oslo?", {"get_weather": lambda city: WEATHER[city]})
    sent = client.requests[1]["messages"][-1]["content"][0]
    assert sent["tool_use_id"] == "toolu_01" and sent["content"] == "4°C, rain", f"the result sent back: {sent}"
    assert answer == "4°C and rain.", f"the user got: {answer!r}"


def test_no_tool():
    client = FakeClient(reply(text("Hello! Ask me about the weather.")))
    answer = ask(client, "Hi", {"get_weather": lambda city: WEATHER[city]})
    assert answer == "Hello! Ask me about the weather.", f"the user got: {answer!r}"


def test_cut_short():
    client = FakeClient(reply(text("In Paris it is"), stop="max_tokens"))
    answer = ask(client, "Weather in Paris?", {"get_weather": lambda city: WEATHER[city]})
    assert len(client.requests) == 1, f"Claude was asked {len(client.requests)} times: max_tokens is not a call for a tool"
    assert answer == "In Paris it is", f"the user got: {answer!r}"
