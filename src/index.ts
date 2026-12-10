#!/usr/bin/env node

import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { parseAccess } from "./access.js";
import { createAccountGetter, startupHint } from "./carddav-client.js";
import { createServer } from "./server.js";
import { insecureUrlError, postQuantumWarning } from "./transport-security.js";

function main() {
	const access = parseAccess(process.argv.slice(2), process.env);
	if (!access.ok) {
		console.error(access.message);
		process.exit(1);
		return;
	}

	const warning = postQuantumWarning(process.versions);
	if (warning) console.error(warning);

	const serverUrl = process.env.CARDDAV_BASE_URL || "";
	const urlError = insecureUrlError(serverUrl, process.env.CARDDAV_ALLOW_HTTP);
	if (urlError) {
		console.error(urlError);
		process.exit(1);
		return;
	}

	const hint = startupHint(process.env);
	if (hint) console.error(hint);

	// Signs in and fetches the address books on the first tool call, so the
	// server starts and lists its tools without an account configured.
	const getAccount = createAccountGetter();

	// serveStdio serves both protocol eras: a client opening with
	// `server/discover` gets 2026-07-28, one opening with `initialize` gets the
	// 2025 handshake.
	serveStdio(() => createServer(getAccount, access.level));
}

main();
