MODEL = "claude-opus-5-5"
TOOLS = [{
    "name": "get_weather",
    "description": "The weather now in a city: temperature and sky.",
    "input_schema": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]},
}]


def ask(client, question, functions):
    """Ask Claude; run every function it asks for, and send all the results back in one message, failures too."""
    messages = [{"role": "user", "content": question}]
    response = client.messages.create(model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages)
    while response.stop_reason == "tool_use":
        messages.append({"role": "assistant", "content": response.content})
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": functions[block.name](**block.input)})
            except Exception as e:
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": f"Error: {e}", "is_error": True})
        messages.append({"role": "user", "content": results})
        response = client.messages.create(model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages)
    return "".join(block.text for block in response.content if block.type == "text")
