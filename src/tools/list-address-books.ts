import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GetClient } from "../carddav-client.js";

export const listAddressBooksDefinition = {
	name: "list_address_books",
	description: "List all address books returning both name and URL",
	inputSchema: {},
	returns: "List of all available address books",
} as const;

export function registerListAddressBooks(
	getClient: GetClient,
	server: McpServer,
) {
	server.registerTool(
		listAddressBooksDefinition.name,
		{
			description: listAddressBooksDefinition.description,
			inputSchema: listAddressBooksDefinition.inputSchema,
		},
		async () => {
			const client = await getClient();
			const addressBooks = await client.fetchAddressBooks();
			const data = addressBooks.map((book) => ({
				...(typeof book.displayName === "string" &&
					book.displayName !== "" && { displayName: book.displayName }),
				url: book.url,
			}));
			return { content: [{ type: "text", text: JSON.stringify(data) }] };
		},
	);
}
