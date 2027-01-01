import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/server";
import {
	type AccessLevel,
	accessInstructions,
	restrictToAccess,
} from "./access.js";
import type { GetAccount } from "./carddav-client.js";
import { registerCreateContact } from "./tools/create-contact.js";
import { registerDeleteContact } from "./tools/delete-contact.js";
import { registerGetContact } from "./tools/get-contact.js";
import { registerListAddressBooks } from "./tools/list-address-books.js";
import { registerListContacts } from "./tools/list-contacts.js";
import { registerUpdateContact } from "./tools/update-contact.js";

// `../package.json` resolves from `src/` in dev and from `dist/` when built or
// installed, so `serverInfo.version` follows every release.
const { version } = createRequire(import.meta.url)("../package.json") as {
	version: string;
};

/** The MCP server with every contact tool that `level` allows registered. */
export function createServer(
	getAccount: GetAccount,
	level: AccessLevel,
): McpServer {
	const instructions = accessInstructions(level);
	const server = new McpServer(
		{ name: "carddav-mcp", version },
		instructions ? { instructions } : undefined,
	);
	restrictToAccess(server, level);
	registerCreateContact(getAccount, server);
	registerListContacts(getAccount, server);
	registerGetContact(getAccount, server);
	registerUpdateContact(getAccount, server);
	registerDeleteContact(getAccount, server);
	registerListAddressBooks(getAccount, server);
	return server;
}
