#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { DAVClient } from "tsdav";

import { fetchAddressBooks } from "./tools/address-books.js";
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

	const client = new DAVClient({
		serverUrl,
		credentials: {
			username: process.env.CARDDAV_USERNAME || "",
			password: process.env.CARDDAV_PASSWORD || "",
		},
		authMethod: "Basic",
		defaultAccountType: "carddav",
	});

	// Test connection on startup
	try {
		await client.login();
	} catch (error) {
		console.error("❌ Failed to connect to CardDAV server:", error);
		process.exit(1);
	}

	// One list for list_address_books and for the check every other tool
	// makes before sending the credentials anywhere.
	const addressBooks = await fetchAddressBooks(client, serverUrl);

	registerCreateContact(client, server, addressBooks);
	registerListContacts(client, server, addressBooks);
	registerGetContact(client, server, addressBooks);
	registerUpdateContact(client, server, addressBooks);
	registerDeleteContact(client, server, addressBooks);
	registerListAddressBooks(server, addressBooks);

	// Start receiving messages on stdin and sending messages on stdout
	const transport = new StdioServerTransport();
	await server.connect(transport);
}

main();
