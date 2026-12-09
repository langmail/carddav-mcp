import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { GetAccount } from "../carddav-client.js";
import { annotationsFor } from "./tool-meta.js";

export const listAddressBooksDefinition = {
	name: "list_address_books",
	title: "List address books",
	effect: "reads",
	description:
		"Lists the user's address books. Call it first: every other contact tool needs an `addressBookUrl`, which is the `url` of one of these address books. Returns each address book's `url` and, when the server has one, its `displayName`. To see the contacts in an address book, use list_contacts with its `url`.",
	inputSchema: {},
	returns:
		"List of all available address books, each with `url` and optionally `displayName`",
} as const;

export function registerListAddressBooks(
	getAccount: GetAccount,
	server: McpServer,
) {
	server.registerTool(
		listAddressBooksDefinition.name,
		{
			title: listAddressBooksDefinition.title,
			description: listAddressBooksDefinition.description,
			inputSchema: z.object(listAddressBooksDefinition.inputSchema),
			annotations: annotationsFor(listAddressBooksDefinition.effect),
		},
		async () => {
			// Fetched on each call, and shared with the other tools' check, so a
			// book listed here is one they accept.
			const addressBooks = await (await getAccount()).refreshAddressBooks();
			const data = addressBooks.list.map(({ displayName, url }) => ({
				...(displayName !== undefined && { displayName }),
				url,
			}));
			return { content: [{ type: "text", text: JSON.stringify(data) }] };
		},
	);
}
