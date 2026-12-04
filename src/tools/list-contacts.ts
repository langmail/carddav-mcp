import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { GetClient } from "../carddav-client.js";
import { fetchCards } from "./fetch-cards.js";
import { parseVCard } from "./vcard.js";

type ListContactsInput = {
	addressBookUrl: string;
};

export const listContactsDefinition = {
	name: "list_contacts",
	description:
		"List all contacts in the address book specified by its URL. Returns a summary per contact; use get_contact for full details.",
	inputSchema: {
		addressBookUrl: z.string(),
	},
	returns:
		"A list of contacts, each containing `uid`, `fn` (formatted name), `emails`, and `phones`",
} as const;

export function registerListContacts(getClient: GetClient, server: McpServer) {
	server.registerTool(
		listContactsDefinition.name,
		{
			description: listContactsDefinition.description,
			inputSchema: listContactsDefinition.inputSchema,
		},
		async (args: ListContactsInput) => {
			const client = await getClient();
			const { addressBookUrl } = args;
			const cards = await fetchCards(client, addressBookUrl);
			const data = cards
				.filter((card) => typeof card.data === "string")
				.map((card) => {
					const parsed = parseVCard(card.data as string);
					return {
						...(parsed.uid !== undefined && { uid: parsed.uid }),
						...(parsed.fn !== undefined && { fn: parsed.fn }),
						emails: parsed.emails,
						phones: parsed.phones,
					};
				});
			return {
				content: [{ type: "text", text: JSON.stringify(data) }],
			};
		},
	);
}
