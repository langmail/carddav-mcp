import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { DAVClient } from "tsdav";
import { describe, expect, test } from "vitest";
import type { GetAccount } from "../carddav-client.js";
import { AddressBooks } from "./address-books.js";
import { registerCreateContact } from "./create-contact.js";
import { registerDeleteContact } from "./delete-contact.js";
import { registerGetContact } from "./get-contact.js";
import { registerListAddressBooks } from "./list-address-books.js";
import { registerListContacts } from "./list-contacts.js";
import { registerUpdateContact } from "./update-contact.js";

const accountOf =
	(client: unknown, books: AddressBooks): GetAccount =>
	async () => ({
		client: client as DAVClient,
		addressBooks: async () => books,
		refreshAddressBooks: async () => books,
	});

async function listTools() {
	const davClient = {} as DAVClient;
	const books = new AddressBooks([], "https://dav.example.org/");
	const server = new McpServer({ name: "test-server", version: "0.1.0" });
	registerCreateContact(accountOf(davClient, books), server);
	registerListContacts(accountOf(davClient, books), server);
	registerGetContact(accountOf(davClient, books), server);
	registerUpdateContact(accountOf(davClient, books), server);
	registerDeleteContact(accountOf(davClient, books), server);
	registerListAddressBooks(accountOf(undefined, books), server);

	const [clientTransport, serverTransport] =
		InMemoryTransport.createLinkedPair();
	await server.connect(serverTransport);
	const client = new Client({ name: "test-client", version: "0.0.0" });
	await client.connect(clientTransport);
	const { tools } = await client.listTools();
	await client.close();
	return tools;
}

const READS = { readOnlyHint: true, openWorldHint: false };
const DESTRUCTIVE = {
	readOnlyHint: false,
	destructiveHint: true,
	idempotentHint: true,
	openWorldHint: false,
};

describe("tool metadata", () => {
	test("every tool carries a title and its risk annotations", async () => {
		const tools = await listTools();
		const byName = Object.fromEntries(
			tools.map((t) => [
				t.name,
				{ title: t.title, annotations: t.annotations },
			]),
		);
		expect(byName).toEqual({
			list_address_books: { title: "List address books", annotations: READS },
			list_contacts: { title: "List contacts", annotations: READS },
			get_contact: { title: "Get contact", annotations: READS },
			create_contact: {
				title: "Create contact",
				annotations: {
					readOnlyHint: false,
					destructiveHint: false,
					idempotentHint: false,
					openWorldHint: false,
				},
			},
			update_contact: { title: "Update contact", annotations: DESTRUCTIVE },
			delete_contact: { title: "Delete contact", annotations: DESTRUCTIVE },
		});
	});

	test("addressBookUrl says it comes from list_address_books in every tool", async () => {
		const tools = await listTools();
		const described = tools
			.map((t) => t.inputSchema.properties?.addressBookUrl)
			.filter((p) => p !== undefined) as { description?: string }[];
		expect(described).toHaveLength(5);
		for (const property of described) {
			expect(property.description).toMatch(/list_address_books/);
		}
	});
});
