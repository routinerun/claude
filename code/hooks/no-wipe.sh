#!/bin/bash
# A PreToolUse hook for Bash, in .claude/settings.json. The call comes as JSON on stdin.
command=$(jq -r '.tool_input.command')
if echo "$command" | grep -qE 'rm -rf|DROP TABLE|db:reset'; then
  echo "Blocked: '$command' deletes data. Ask the user to run it themselves." >&2
  exit 2
fi
exit 0
