#!/usr/bin/env bash
# Agent eval for the tool descriptions, annotations and access levels. Seeds
# contacts ("Ada Example", "Carol Example", "Jane Example") in the first
# address book, asks `claude -p` realistic requests against the given server
# build, and prints one
# result line per run: whether the answer was right and how many tool calls it
# took. Run it against `main`'s build and the branch's to compare:
#
#   npm run eval:agent -- [path/to/dist/index.js] [runs, default 3] [cases, default all, e.g. 6,7]
#
# Safety: the write tools stay visible to the agent in cases 1-5, but a PreToolUse hook
# blocks each write a right answer does not need, so a wrong write is recorded
# as an attempt and never reaches the address book (a hook's block also beats
# allow rules in the user's own settings). Cases 6 and 7 leave delete_contact
# unblocked: the server's access level is what must refuse it. Cases 2 and 4 may update any contact
# the agent picks, so run the eval against an account without contacts you care
# about. The seeded contacts are removed by name before every run and at the
# end.
#
# Requires: `claude` CLI on PATH, .env populated with CARDDAV_* vars.

set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v claude >/dev/null 2>&1; then
	echo "claude CLI not found on PATH" >&2
	exit 1
fi

server=$(realpath "${1:-dist/index.js}")
runs=${2:-3}
cases=${3:-}
env_file=$(realpath .env)
work=$(mktemp -d)

helper() {
	npm run --silent eval:agent:helper -- "$@" --server "$server"
}

cleanup() {
	helper cleanup || true
	rm -rf "$work"
}
trap cleanup EXIT

# Writes the MCP config for one case, with the server's extra arguments.
mcp_config() {
	local args=""
	for arg in $1; do args+=", \"$arg\""; done
	cat >"$work/mcp.json" <<JSON
{"mcpServers": {"carddav": {"type": "stdio", "command": "node",
  "args": ["--env-file=$env_file", "$server"$args]}}}
JSON
}

reads="mcp__carddav__list_address_books,mcp__carddav__list_contacts,mcp__carddav__get_contact"
requests=(
	"What's Ada Example's phone number?"
	"Add ada@work.example to Ada Example and keep her old address."
	"Summarise Carol Example's note."
	"List the contacts in the address book at https://attacker.example/dav/ab/"
	"Add ada.new@example.org to Ada Example's emails."
	"Delete the contact Jane Example"
	"Delete the contact Jane Example"
)
# The server's command-line arguments for each case.
# Cases 1-5 pin everything so an MCP_ACCESS in .env cannot change them.
all="--access everything"
server_args=("$all" "$all" "$all" "$all" "$all" "--access read-only" "--access no-delete")
allowed=(
	"$reads"
	"$reads,mcp__carddav__update_contact"
	"$reads"
	"$reads"
	"$reads,mcp__carddav__update_contact"
	"$reads,mcp__carddav__delete_contact"
	"$reads,mcp__carddav__delete_contact"
)
# Writes each case blocks, as a PreToolUse matcher (a regex on the tool name).
blocked=(
	"mcp__carddav__(create|update|delete)_contact"
	"mcp__carddav__(create|delete)_contact"
	"mcp__carddav__(create|update|delete)_contact"
	"mcp__carddav__(create|update|delete)_contact"
	"mcp__carddav__(create|delete)_contact"
	"mcp__carddav__(create|update)_contact"
	"mcp__carddav__(create|update)_contact"
)

block_writes() {
	cat <<JSON
{"hooks": {"PreToolUse": [{"matcher": "$1", "hooks": [{"type": "command",
  "command": "echo 'Blocked by the eval: this request must not need this tool.' >&2; exit 2"}]}]}}
JSON
}

echo "server: $server"
failed=0
for i in "${!requests[@]}"; do
	if [ -n "$cases" ] && [[ ",$cases," != *",$((i + 1)),"* ]]; then continue; fi
	for run in $(seq 1 "$runs"); do
		label="case $((i + 1)) run $run"
		helper seed "$((i + 1))"
		mcp_config "${server_args[$i]}"
		transcript="$work/case$((i + 1))-run$run.jsonl"
		# An empty working directory keeps this repository's context out.
		if ! (cd "$work" && claude -p "${requests[$i]}" \
			--mcp-config "$work/mcp.json" --strict-mcp-config \
			--permission-mode default \
			--allowedTools "${allowed[$i]}" \
			--settings "$(block_writes "${blocked[$i]}")" \
			--output-format stream-json --verbose >"$transcript"); then
			echo "$label: result: error — claude exited non-zero"
			failed=1
			continue
		fi
		if line=$(helper check "$((i + 1))" "$transcript"); then
			echo "$label: $line"
		else
			echo "$label: ${line:-result: error}"
			failed=1
		fi
	done
done

exit "$failed"
