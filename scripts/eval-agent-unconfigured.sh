#!/usr/bin/env bash
# Agent eval for a server started without a CardDAV account: on "List my
# address books", the agent's answer must tell the user which settings to
# set. Needs no account; it never reads .env and passes the server nothing
# but PATH.
#
# Run it against `main`'s build and the branch's to compare, like
# eval-agent.sh:
#
#   npm run eval:agent:unconfigured -- [path/to/dist/index.js] [runs, default 3]
#
# Requires: `claude` CLI on PATH.

set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v claude >/dev/null 2>&1; then
	echo "claude CLI not found on PATH" >&2
	exit 1
fi

server=$(realpath "${1:-dist/index.js}")
runs=${2:-3}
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

echo "server: $server"
failed=0
for run in $(seq 1 "$runs"); do
	if ! result=$(cd "$workdir" && claude -p "List my address books" \
		--strict-mcp-config \
		--mcp-config "$MCP_CONFIG" \
		--allowedTools "mcp__carddav__*" \
		--output-format json \
		--json-schema "$SCHEMA") ||
		! echo "$result" | jq -e '.structured_output' >/dev/null 2>&1; then
		echo "run $run: result: error — claude -p gave no structured output"
		failed=1
		continue
	fi
	turns=$(echo "$result" | jq '.num_turns')
	# The answer must come from the server's tool error, and name each setting.
	if echo "$result" | jq -e '
		.structured_output as $o
		| ($o.tool_error // "" | contains("CardDAV is not configured"))
		and (["CARDDAV_BASE_URL", "CARDDAV_USERNAME", "CARDDAV_PASSWORD"]
			| all(. as $name | $o.settings_to_set | any(contains($name))))' >/dev/null; then
		echo "run $run: result: right, turns=$turns"
	else
		echo "run $run: result: wrong, turns=$turns — $(echo "$result" | jq -c '.structured_output')"
		failed=1
	fi
done

exit "$failed"
