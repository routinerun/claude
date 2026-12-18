"""A stand-in for the Messages API, so the code of a problem runs in the browser with no key and no network.
It answers with the replies it was given, in order, and refuses a request the real API would refuse with a 400.
The answers are made up for the problem; the shape of requests and responses follows the Messages API."""
import json


class Obj(dict):
    """A dict you can also read as attributes, like the objects of the SDK: block.type, response.stop_reason."""
    __getattr__ = dict.get


def text(t):
    return Obj(type="text", text=t)


def tool_use(id, name, **input):
    return Obj(type="tool_use", id=id, name=name, input=input)


def reply(*content, stop=None):
    """A response of the model. stop_reason is tool_use when it asks for a tool, end_turn otherwise, unless given."""
    stop = stop or ("tool_use" if any(b.type == "tool_use" for b in content) else "end_turn")
    return Obj(type="message", role="assistant", content=list(content), stop_reason=stop, usage=Obj(input_tokens=0, output_tokens=0))


class BadRequest(Exception):
    """What the API answers with HTTP 400."""


def plain(x):
    return json.loads(json.dumps(x))


def refuse(messages):
    """The rules of tool results the real API holds you to; the first one broken, or None."""
    for i, m in enumerate(messages):
        if m["role"] not in ("user", "assistant"):
            return f"messages.{i}.role: must be user or assistant"
        blocks = m["content"] if isinstance(m["content"], list) else []
        if m["role"] == "assistant" and any(b.get("type") == "tool_result" for b in blocks):
            return f"messages.{i}: tool_result blocks go in a user message"
        asked = [b["id"] for b in blocks if b.get("type") == "tool_use"]
        if m["role"] == "assistant" and asked:
            after = messages[i + 1]["content"] if i + 1 < len(messages) and messages[i + 1]["role"] == "user" else []
            answered = [b.get("tool_use_id") for b in after if isinstance(b, dict) and b.get("type") == "tool_result"] if isinstance(after, list) else []
            missing = [x for x in asked if x not in answered]
            if missing:
                return (f"messages.{i + 1}: tool_use ids were found without tool_result blocks immediately after: {', '.join(missing)}. "
                        "Each tool_use block must have a corresponding tool_result block in the next message.")
    return None


class FakeClient:
    """client.messages.create(**request) as in the SDK. .requests keeps every request, as plain JSON."""

    def __init__(self, *replies):
        self.replies, self.requests, self.messages = list(replies), [], self

    def create(self, **request):
        self.requests.append(plain(request))
        said = refuse(self.requests[-1]["messages"])
        if said:
            raise BadRequest(said)
        n = len(self.requests)
        assert n <= len(self.replies), f"Claude was asked {n} times, the run has {len(self.replies)} replies"
        return self.replies[n - 1]
