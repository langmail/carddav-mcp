import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { DAVClient } from "tsdav";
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

export async function registerListAddressBooks(
	client: DAVClient,
	server: McpServer,
) {
	const addressBooks = await client.fetchAddressBooks();
	const data = addressBooks.map((book) => ({
		...(typeof book.displayName === "string" &&
			book.displayName !== "" && { displayName: book.displayName }),
		url: book.url,
	}));

	server.registerTool(
		listAddressBooksDefinition.name,
		{
			title: listAddressBooksDefinition.title,
			description: listAddressBooksDefinition.description,
			inputSchema: listAddressBooksDefinition.inputSchema,
			annotations: annotationsFor(listAddressBooksDefinition.effect),
		},
		async () => {
			return { content: [{ type: "text", text: JSON.stringify(data) }] };
		},
	);
}
