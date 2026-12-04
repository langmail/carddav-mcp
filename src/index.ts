#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createClientGetter, startupHint } from "./carddav-client.js";
import { registerCreateContact } from "./tools/create-contact.js";
import { registerDeleteContact } from "./tools/delete-contact.js";
import { registerGetContact } from "./tools/get-contact.js";
import { registerListAddressBooks } from "./tools/list-address-books.js";
import { registerListContacts } from "./tools/list-contacts.js";
import { registerUpdateContact } from "./tools/update-contact.js";

const server = new McpServer({
	name: "carddav-mcp",
	version: "0.1.0",
});

async function main() {
	const hint = startupHint(process.env);
	if (hint) console.error(hint);

	// Signs in on the first tool call, so the server starts and lists its
	// tools without an account configured.
	const getClient = createClientGetter();

	registerCreateContact(getClient, server);
	registerListContacts(getClient, server);
	registerGetContact(getClient, server);
	registerUpdateContact(getClient, server);
	registerDeleteContact(getClient, server);
	registerListAddressBooks(getClient, server);

	// Start receiving messages on stdin and sending messages on stdout
	const transport = new StdioServerTransport();
	await server.connect(transport);
}

main();
