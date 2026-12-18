import anthropic

client = anthropic.Anthropic()   # the key from ANTHROPIC_API_KEY, or the sign-in of `ant auth login`
article = open("article.txt").read()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Retell this article in three sentences:\n\n" + article}],
)
if response.stop_reason == "max_tokens":
    print("Cut short: raise max_tokens or ask for less.")
print("".join(block.text for block in response.content if block.type == "text"))
print("tokens in:", response.usage.input_tokens, "out:", response.usage.output_tokens)
