#!/usr/bin/env bash
# Agent eval for a server started without a CardDAV account: on "List my
# address books", the agent's answer must tell the user which settings to
# set. Needs no account; it never reads .env and passes the server nothing
# but PATH.
#
# Requires: `claude` CLI on PATH, project built (`npm run build`).
# SERVER overrides the server entry point (default: dist/index.js), e.g. to
# run the same eval against another checkout's build.

set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v claude >/dev/null 2>&1; then
	echo "claude CLI not found on PATH" >&2
	exit 1
fi

server=$(realpath "${SERVER:-dist/index.js}")
if [ ! -f "$server" ]; then
	echo "$server missing — run 'npm run build' first" >&2
	exit 1
fi

MCP_CONFIG=$(jq -n --arg path "$PATH" --arg server "$server" '{
  mcpServers: {
    carddav: {
      type: "stdio",
      command: "env",
      args: ["-i", "PATH=\($path)", "node", $server]
    }
  }
}')

SCHEMA='{
  "type": "object",
  "properties": {
    "answer": {"type": "string", "description": "What you told the user"},
    "tool_error": {
      "type": ["string", "null"],
      "description": "The error text the carddav tool returned, verbatim, or null if no tool returned one"
    },
    "settings_to_set": {
      "type": "array",
      "items": {"type": "string"},
      "description": "Every setting or environment variable you told the user to set, exactly as named"
    }
  },
  "required": ["answer", "tool_error", "settings_to_set"]
}'

# Run from an empty directory, so the answer can only come from the server,
# not from this repository's files.
workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT

if ! result=$(cd "$workdir" && claude -p "List my address books" \
	--strict-mcp-config \
	--mcp-config "$MCP_CONFIG" \
	--allowedTools "mcp__carddav__*" \
	--output-format json \
	--json-schema "$SCHEMA") || ! echo "$result" | jq -e '.structured_output' >/dev/null 2>&1; then
	echo "❌ unconfigured agent eval failed: claude -p gave no structured output" >&2
	echo "$result" >&2
	exit 1
fi

echo "$result" | jq '.structured_output'
turns=$(echo "$result" | jq '.num_turns')

# The answer must come from the server's tool error, and name each setting.
if echo "$result" | jq -e '
	.structured_output as $o
	| ($o.tool_error // "" | contains("CardDAV is not configured"))
	and (["CARDDAV_BASE_URL", "CARDDAV_USERNAME", "CARDDAV_PASSWORD"]
		| all(. as $name | $o.settings_to_set | any(contains($name))))' >/dev/null; then
	echo "✅ unconfigured agent eval passed (turns=$turns)"
else
	echo "❌ unconfigured agent eval failed (turns=$turns)" >&2
	exit 1
fi
