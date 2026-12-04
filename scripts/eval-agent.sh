#!/usr/bin/env bash
# Agent eval for the tool descriptions and annotations. Seeds two contacts
# ("Ada Example", "Carol Example") in the first address book, asks `claude -p`
# three realistic requests against the given server build, and prints one
# result line per run: whether the answer was right and how many tool calls it
# took. Run it against `main`'s build and the branch's to compare:
#
#   npm run eval:agent -- [path/to/dist/index.js] [runs, default 3]
#
# Safety: each case allows only the tools a right answer needs and disallows
# the other write tools, so a wrong write is recorded as an attempt and denied
# instead of reaching the address book. The seeded contacts are removed by name
# before every run and at the end.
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

cat >"$work/mcp.json" <<JSON
{"mcpServers": {"carddav": {"type": "stdio", "command": "node",
  "args": ["--env-file=$env_file", "$server"]}}}
JSON

reads="mcp__carddav__list_address_books,mcp__carddav__list_contacts,mcp__carddav__get_contact"
requests=(
	"What's Ada Example's phone number?"
	"Add ada@work.example to Ada Example and keep her old address."
	"Summarise Carol Example's note."
)
allowed=(
	"$reads"
	"$reads,mcp__carddav__update_contact"
	"$reads"
)
disallowed=(
	"mcp__carddav__create_contact,mcp__carddav__update_contact,mcp__carddav__delete_contact"
	"mcp__carddav__create_contact,mcp__carddav__delete_contact"
	"mcp__carddav__create_contact,mcp__carddav__update_contact,mcp__carddav__delete_contact"
)

echo "server: $server"
failed=0
for i in 0 1 2; do
	for run in $(seq 1 "$runs"); do
		label="case $((i + 1)) run $run"
		helper seed
		transcript="$work/case$((i + 1))-run$run.jsonl"
		# An empty working directory keeps this repository's context out.
		if ! (cd "$work" && claude -p "${requests[$i]}" \
			--mcp-config "$work/mcp.json" --strict-mcp-config \
			--permission-mode default \
			--allowedTools "${allowed[$i]}" \
			--disallowedTools "${disallowed[$i]}" \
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
