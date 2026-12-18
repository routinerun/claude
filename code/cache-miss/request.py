from datetime import datetime

HANDBOOK = open("handbook.md").read()   # 12,000 tokens, the same for everybody


def request(question, user):
    return {
        "model": "claude-opus-5-5",
        "max_tokens": 1024,
        "system": [
            {"type": "text", "text": "You answer questions about the HR handbook. Quote the section you used.\n\n" + HANDBOOK,
             "cache_control": {"type": "ephemeral"}},
        ],
        # what changes from request to request goes after the cache breakpoint
        "messages": [{"role": "user", "content": f"Now: {datetime.now():%Y-%m-%d %H:%M}. I am {user}.\n\n{question}"}],
    }
