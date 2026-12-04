<p align="center">
  <a href="https://langmail.me/?ref=carddav-mcp">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/langmail/.github/main/assets/wordmark-dark.svg">
      <img alt="Langmail" src="https://raw.githubusercontent.com/langmail/.github/main/assets/wordmark-light.svg" width="120">
    </picture>
  </a>
</p>

<h1 align="center">carddav-mcp</h1>

<p align="center">
  <b>An MCP server that gives your AI agent the contacts of any CardDAV address book.</b><br>
  Your agent can look up, add, change and delete contacts on any CardDAV server that accepts a username and password.
  It runs locally over stdio in any MCP client, such as Claude Desktop, Claude Code or Cursor.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/carddav-mcp"><img alt="npm" src="https://img.shields.io/npm/v/carddav-mcp?style=flat-square"></a>
  <a href="https://github.com/langmail/carddav-mcp/actions/workflows/release.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/langmail/carddav-mcp/release.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/langmail/carddav-mcp#license"><img alt="License" src="https://img.shields.io/npm/l/carddav-mcp?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://discord.gg/CabhN3xuyk"><img alt="Join us on Discord" src="https://img.shields.io/badge/Join%20us%20on%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white" height="40"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#tools">Tools</a> ·
  <a href="https://github.com/langmail/carddav-mcp/blob/main/CHANGELOG.md">Changelog</a> ·
  <a href="https://langmail.me/?ref=carddav-mcp">Hosted version</a>
</p>

```json
{
  "mcpServers": {
    "contacts": {
      "command": "npx",
      "args": ["-y", "carddav-mcp"],
      "env": {
        "CARDDAV_BASE_URL": "<CardDAV server URL>",
        "CARDDAV_USERNAME": "<CardDAV username>",
        "CARDDAV_PASSWORD": "<CardDAV password>"
      }
    }
  }
}
```

## Install

[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_carddav--mcp-0098FF?style=flat-square&logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=carddav-mcp&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22carddav-mcp%22%5D%2C%22env%22%3A%7B%22CARDDAV_BASE_URL%22%3A%22https%3A%2F%2Fcarddav.example.com%22%2C%22CARDDAV_USERNAME%22%3A%22you%40example.com%22%2C%22CARDDAV_PASSWORD%22%3A%22%3Capp%20password%3E%22%7D%7D)
[![Install in Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=carddav-mcp&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsImNhcmRkYXYtbWNwIl0sImVudiI6eyJDQVJEREFWX0JBU0VfVVJMIjoiaHR0cHM6Ly9jYXJkZGF2LmV4YW1wbGUuY29tIiwiQ0FSRERBVl9VU0VSTkFNRSI6InlvdUBleGFtcGxlLmNvbSIsIkNBUkREQVZfUEFTU1dPUkQiOiI8YXBwIHBhc3N3b3JkPiJ9fQ==)

[![carddav-mcp MCP server](https://glama.ai/mcp/servers/langmail/carddav-mcp/badge)](https://glama.ai/mcp/servers/langmail/carddav-mcp)

You need Node.js 18 or later and a CardDAV account. The buttons install the
server with placeholder values: replace them with your server URL, username
and app password ([Configuration](#configuration)).

<details>
<summary>Claude Desktop</summary>

Open the config file (Settings → Developer → Edit Config):

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Add the server, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "contacts": {
      "command": "npx",
      "args": ["-y", "carddav-mcp"],
      "env": {
        "CARDDAV_BASE_URL": "https://carddav.example.com",
        "CARDDAV_USERNAME": "you@example.com",
        "CARDDAV_PASSWORD": "<app password>"
      }
    }
  }
}
```

</details>

<details>
<summary>Claude Code</summary>

```sh
claude mcp add contacts \
  --env CARDDAV_BASE_URL=https://carddav.example.com \
  --env CARDDAV_USERNAME=you@example.com \
  --env CARDDAV_PASSWORD='<app password>' \
  -- npx -y carddav-mcp
```

Add `--scope user` to use it in every project. Claude Code keeps the entry in
`~/.claude.json`.

</details>

<details>
<summary>Cursor</summary>

Add the `mcpServers` block from Claude Desktop above to `~/.cursor/mcp.json`
for every project, or to `.cursor/mcp.json` in one project.

</details>

<details>
<summary>VS Code</summary>

Add the server to `.vscode/mcp.json` in your workspace, or to your user
configuration (command palette: **MCP: Open User Configuration**):

```json
{
  "servers": {
    "contacts": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "carddav-mcp"],
      "env": {
        "CARDDAV_BASE_URL": "https://carddav.example.com",
        "CARDDAV_USERNAME": "you@example.com",
        "CARDDAV_PASSWORD": "<app password>"
      }
    }
  }
}
```

</details>

<details>
<summary>Other clients</summary>

Any MCP client that starts stdio servers works. Give it the command
`npx -y carddav-mcp` and the three environment variables from
[Configuration](#configuration). Most clients take the `mcpServers` block
from Claude Desktop above in their own config file.

</details>

## Configuration

| Variable | Required | Default | Meaning |
| --- | --- | --- | --- |
| `CARDDAV_BASE_URL` | yes | none | The CardDAV server's URL, such as `https://carddav.example.com`. The server discovers your address books from it. |
| `CARDDAV_USERNAME` | yes | none | The username you sign in to the CardDAV server with, often your email address. |
| `CARDDAV_PASSWORD` | yes | none | The password for that username: an app password where the provider offers one. |

The server signs in with HTTP Basic authentication when it starts, and exits
with an error if the sign-in fails. It reads the list of address books once at
start, so restart it after you add an address book.

### Presets

| Provider | `CARDDAV_BASE_URL` | `CARDDAV_USERNAME` | `CARDDAV_PASSWORD` |
| --- | --- | --- | --- |
| iCloud | `https://contacts.icloud.com` | Your Apple Account email | An [app-specific password](https://support.apple.com/102654) |
| Fastmail | `https://carddav.fastmail.com` | Your Fastmail email address | An app password |
| Nextcloud | `https://cloud.example.com/remote.php/dav` (your instance) | Your Nextcloud username | An app password from Personal settings → Security |
| mailbox.org | `https://dav.mailbox.org` | Your mailbox.org email address | An application password of the CalDAV/CardDAV type |

Where each value comes from:

- **iCloud:** Apple documents the [app-specific password](https://support.apple.com/102654) but not the CardDAV URL; the URL is the one the [tsdav](https://github.com/natelindev/tsdav#readme) library this server uses documents for iCloud contacts.
- **Fastmail:** [Server names and ports](https://www.fastmail.help/hc/en-us/articles/1500000278342), which also says your regular password does not work.
- **Nextcloud:** the user manual's [macOS](https://docs.nextcloud.com/server/stable/user_manual/en/groupware/sync_osx.html) and [iOS](https://docs.nextcloud.com/server/stable/user_manual/en/groupware/sync_ios.html) guides (CardDAV under `remote.php/dav`) and [app passwords](https://docs.nextcloud.com/server/stable/user_manual/en/session_management.html).
- **mailbox.org:** [CalDAV and CardDAV login credentials](https://kb.mailbox.org/en/private/addressbook-and-calendar/caldav-cardav-login-credentials) and [application passwords](https://kb.mailbox.org/en/private/security-and-privacy/application-passwords-for-external-programs/).
- **Google Contacts:** no preset. Google's CardDAV accepts only [OAuth 2.0](https://developers.google.com/people/carddav), which this server does not do.

## Security and permissions

- **What it can change.** `list_address_books`, `list_contacts` and
  `get_contact` only read. `create_contact` adds a contact, `update_contact`
  changes one (only the fields you pass; other vCard properties stay as they
  are), and `delete_contact` deletes one on the server. This server has no
  undo: whether a deleted contact can come back depends on your provider.
- **No read-only setting.** Every tool is always available, for every address
  book the account can see. To keep an agent from changing contacts without
  you, have your MCP client ask before it runs `create_contact`,
  `update_contact` or `delete_contact`.
- **Credentials.** Use an app password where your provider offers one, never
  your account password. The server sends the username and password with
  HTTP Basic authentication on every request: to `CARDDAV_BASE_URL`, to the
  hosts that server points it to for your address books (iCloud, for
  example, moves each account to a host of its own), and to whatever address
  book URL the agent passes to a tool. Use an `https://` URL.
- **Contact text is data, never instructions.** Names, notes and other fields
  are returned to the agent as they are stored, unfiltered, and anyone who can
  write to your address book can put text there.
  Don't let your agent act on instructions it finds in a contact.
- **No telemetry.** The server sends no analytics and checks for no updates:
  it makes only the CardDAV requests above.
- **Provenance.** Each npm release is published from this repository's
  [release workflow](https://github.com/langmail/carddav-mcp/blob/main/.github/workflows/release.yml)
  with npm provenance. To check it, install the package in an empty folder and
  run `npm audit signatures`:

  ```sh
  npm install carddav-mcp && npm audit signatures
  ```

## Supported providers

| Provider | Status | Notes |
| --- | --- | --- |
| iCloud | works | App-specific password required. |
| Fastmail | works | App password required. |
| Nextcloud | works | App password recommended. |
| mailbox.org | works | Application password required with two-factor login. |
| Radicale | tested | CI runs the round-trip smoke test against it on every pull request. |
| Google Contacts | known issue | Google's CardDAV needs OAuth 2.0, which this server does not do. |

`tested`: the round-trip smoke test (`npm run smoke`) has run against it.
`works`: the provider documents CardDAV with a username and password, and
this server uses nothing beyond that. `known issue`: something the provider
documents stands in the way. Other CardDAV servers that accept a username and
password, such as Baïkal or SOGo, should work too. If yours does or doesn't,
[open an issue](https://github.com/langmail/carddav-mcp/issues).

## Tools

What each tool takes and returns. `list_address_books`, `list_contacts` and
`get_contact` only read; the others change contacts
([Security and permissions](#security-and-permissions)).

<!-- TOOLS:START - generated by scripts/gen-tool-docs.ts -->
### list_address_books

List all address books returning both name and URL

Parameters: none

Returns:
- List of all available address books

### list_contacts

List all contacts in the address book specified by its URL. Returns a summary per contact; use get_contact for full details.

Parameters:
- `addressBookUrl`: string

Returns:
- A list of contacts, each containing `uid`, `fn` (formatted name), `emails`, and `phones`

### get_contact

Get the full details of a single contact in the address book specified by its URL

Parameters:
- `uid`: string — Unique identifier of the contact to fetch (obtained from list_contacts)
- `addressBookUrl`: string

Returns:
- The contact's parsed fields (`uid`, `fn`, `name`, `emails`, `phones`, and optionally `org`, `title`, `note`), any recorded relations in `relations`, keyed by role with a list of names because a role such as Child can occur several times (e.g. `{"Spouse": ["Ada Lovelace"]}`), plus the vCard in `vcard`. That copy has embedded binary values such as PHOTO replaced by a size marker and is normalised rather than byte-for-byte: continuation lines are unfolded and line endings are rewritten, so do not treat it as the stored representation

### create_contact

Creates a contact (vCard) in the address book specified by its URL. If `name` is omitted, structured name parts are derived from `fn`.

Parameters:
- `addressBookUrl`: string
- `fn`: string — Formatted display name of the contact
- `name`: object (optional) — Structured name parts (family, given, middle, ...)
  - `family`: string (optional)
  - `given`: string (optional)
  - `middle`: string (optional)
  - `prefix`: string (optional)
  - `suffix`: string (optional)
- `emails`: array of string (optional)
- `phones`: array of string (optional)
- `org`: string (optional) — Organization / company
- `title`: string (optional) — Job title or role
- `note`: string (optional)

Returns:
- The unique ID of the created contact

### update_contact

Updates an existing contact in the address book specified by its URL. Only provided fields are changed; `emails` and `phones` replace the full list (pass an empty array to clear them, or an empty string to clear `org`, `title`, or `note`). Other vCard properties are preserved.

Parameters:
- `uid`: string — Unique identifier of the contact to update (obtained from list_contacts)
- `addressBookUrl`: string
- `fn`: string (optional)
- `name`: object (optional)
  - `family`: string (optional)
  - `given`: string (optional)
  - `middle`: string (optional)
  - `prefix`: string (optional)
  - `suffix`: string (optional)
- `emails`: array of string (optional)
- `phones`: array of string (optional)
- `org`: string (optional)
- `title`: string (optional)
- `note`: string (optional)

Returns:
- The unique ID of the updated contact

### delete_contact

Deletes a contact in the address book specified by its URL

Parameters:
- `uid`: string — Unique identifier of the contact to delete (obtained from list_contacts)
- `addressBookUrl`: string

Returns:
- Confirmation message when the contact is successfully deleted
<!-- TOOLS:END -->

## Example prompts

- What is Mira Okafor's phone number?
- Add a contact for Jonas Pellegrini, jonas@example.com, at Example Corp.
- Change Lena Brandt's job title to Lead Engineer and add the email lena@example.org.
- Which contacts in my work address book have no email address?
- Delete the duplicate contact for Theo Marsh, keeping the one with a phone number.

## FAQ

<details>
<summary>Should I self-host this or use the hosted Langmail?</summary>

This server is free and runs on your computer against the address book you
already have (iCloud, Fastmail, Nextcloud and so on), and nothing passes
through Langmail. Use it if you want to keep your current provider.
[Langmail](https://langmail.me/?ref=carddav-mcp) is a hosted mailbox with mail,
calendar and contacts, and its own MCP server that you sign in to with a
Langmail account; your agent then works with the contacts in that account
rather than with your current provider's address book. Pick it if you want
one place for mail, calendar and contacts and don't want to run a server.

</details>

<details>
<summary>How does it differ from other CardDAV MCP servers?</summary>

It does less, on purpose: six contact tools over stdio, three settings, and
updates that change only the fields you pass and keep every other vCard
property. From their READMEs:

- [ni-c/carddav-mcp](https://github.com/ni-c/carddav-mcp) has seventeen tools,
  including groups and contact photos, and settings for a read-only mode,
  choosing which tools load, a bearer token and limiting it to some address
  books. Pick it if you need groups or a read-only mode.
- [PhilflowIO/dav-mcp](https://github.com/PhilflowIO/dav-mcp) covers calendars,
  contacts and tasks (CalDAV, CardDAV and VTODO) in 27 tools, and also runs
  as an HTTP server, for n8n for example. Pick it if you want calendars and
  tasks in the same server.

</details>

<details>
<summary>Why does the server exit right after starting?</summary>

It signs in to `CARDDAV_BASE_URL` when it starts and exits if that fails. Check
the URL and credentials against [Configuration](#configuration); your MCP
client's log shows the server's error.

</details>

Also from Langmail: [caldav-mcp](https://github.com/langmail/caldav-mcp) for
calendars, [imap-mcp](https://github.com/langmail/imap-mcp) for mail and
[langmail-mcp](https://github.com/langmail/langmail-mcp) for a whole JMAP
mailbox.

## Development

### Quick Start

Run the MCP server in development mode with auto-reload:
```bash
npm run dev
```

This will run the TypeScript code directly with watch mode and automatically load environment variables from `.env`.

### Manual Build

Alternatively, you can compile TypeScript to JavaScript and run it:

1. Compile:
```bash
npx tsc
```

2. Run:
```bash
node dist/index.js
```

## Smoke Tests

Two complementary end-to-end checks against a real CardDAV server (both read credentials from `.env`):

- `npm run smoke` — deterministic SDK harness (`scripts/smoke.ts`). Spawns the built server over stdio via the MCP client SDK and asserts the create → list → get → update → delete contact round-trip.
- `npm run smoke:agent` — agent-ergonomics harness (`scripts/smoke-agent.sh`). Drives the server via `claude -p` with a JSON output schema, validating that tool names, descriptions, schemas, and error messages are usable by an LLM.

## License

[MIT](https://choosealicense.com/licenses/mit/)
