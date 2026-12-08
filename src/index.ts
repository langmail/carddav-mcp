#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createAccountGetter, startupHint } from "./carddav-client.js";
import { registerCreateContact } from "./tools/create-contact.js";
import { registerDeleteContact } from "./tools/delete-contact.js";
import { registerGetContact } from "./tools/get-contact.js";
import { registerListAddressBooks } from "./tools/list-address-books.js";
import { registerListContacts } from "./tools/list-contacts.js";
import { registerUpdateContact } from "./tools/update-contact.js";
import { insecureUrlError, postQuantumWarning } from "./transport-security.js";

const server = new McpServer({
	name: "carddav-mcp",
	version: "0.1.0",
});

async function main() {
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

	registerCreateContact(getAccount, server);
	registerListContacts(getAccount, server);
	registerGetContact(getAccount, server);
	registerUpdateContact(getAccount, server);
	registerDeleteContact(getAccount, server);
	registerListAddressBooks(getAccount, server);

	// Start receiving messages on stdin and sending messages on stdout
	const transport = new StdioServerTransport();
	await server.connect(transport);
}

main();
