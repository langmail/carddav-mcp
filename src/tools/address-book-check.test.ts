import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { DAVClient } from "tsdav";
import { describe, expect, test, vi } from "vitest";
import type { GetAccount } from "../carddav-client.js";
import { AddressBooks } from "./address-books.js";
import { registerCreateContact } from "./create-contact.js";
import { registerDeleteContact } from "./delete-contact.js";
import { registerGetContact } from "./get-contact.js";
import { registerListContacts } from "./list-contacts.js";
import { registerUpdateContact } from "./update-contact.js";

const accountOf =
	(client: unknown, books: AddressBooks): GetAccount =>
	async () => ({
		client: client as DAVClient,
		addressBooks: async () => books,
		refreshAddressBooks: async () => books,
	});

type Handler = (args: Record<string, unknown>) => Promise<unknown>;

const BOOK = "https://dav.example.com/u/contacts/";

// Records every call to any DAVClient method, so a test can show that no
// request went out.
function recordingClient() {
	const calls: string[] = [];
	const client = new Proxy(
		{},
		{
			get: (_, prop) =>
				vi.fn(async () => {
					calls.push(String(prop));
					return [];
				}),
		},
	) as DAVClient;
	return { client, calls };
}

function handlers(client: DAVClient) {
	const registered = new Map<string, Handler>();
	const server = new McpServer({ name: "test-server", version: "0.1.0" });
	server.registerTool = vi.fn((name: string, _config: unknown, h: Handler) => {
		registered.set(name, h);
	}) as unknown as typeof server.registerTool;
	const books = new AddressBooks(
		[{ url: BOOK, displayName: "Contacts" }],
		"https://dav.example.com/",
	);
	registerListContacts(accountOf(client, books), server);
	registerGetContact(accountOf(client, books), server);
	registerCreateContact(accountOf(client, books), server);
	registerUpdateContact(accountOf(client, books), server);
	registerDeleteContact(accountOf(client, books), server);
	return registered;
}

describe("a contact tool given an address book URL of another account", () => {
	test.each([
		["list_contacts", {}],
		["get_contact", { uid: "a" }],
		["create_contact", { fn: "Ada Lovelace" }],
		["update_contact", { uid: "a", note: "x" }],
		["delete_contact", { uid: "a" }],
	])("%s fails before any request", async (name, args) => {
		for (const addressBookUrl of [
			"https://attacker.example/dav/ab/",
			"https://dav.example.com/u/other/",
		]) {
			const { client, calls } = recordingClient();
			const handler = handlers(client).get(name);
			if (!handler) throw new Error(`${name} not registered`);

			await expect(handler({ ...args, addressBookUrl })).rejects.toThrow(
				`Unknown address book: ${addressBookUrl}. It is not one of this account's address books, so nothing was sent to it. Use the \`url\` of one of these, from list_address_books: ${BOOK} ("Contacts").`,
			);
			expect(calls).toEqual([]);
		}
	});

	test("a listed URL without its trailing slash reaches tsdav as reported", async () => {
		const createVCard = vi
			.fn()
			.mockResolvedValue({ ok: true, status: 201, statusText: "Created" });
		const handler = handlers({ createVCard } as unknown as DAVClient).get(
			"create_contact",
		);
		if (!handler) throw new Error("create_contact not registered");

		await handler({
			addressBookUrl: "https://dav.example.com/u/contacts",
			fn: "Ada Lovelace",
		});

		expect(createVCard.mock.calls[0]?.[0].addressBook).toEqual({ url: BOOK });
	});
});
