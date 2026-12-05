import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { DAVClient } from "tsdav";
import { describe, expect, test, vi } from "vitest";
import { AddressBooks, fetchAddressBooks } from "./address-books.js";
import { registerCreateContact } from "./create-contact.js";
import { registerDeleteContact } from "./delete-contact.js";
import { registerGetContact } from "./get-contact.js";
import { registerListContacts } from "./list-contacts.js";
import { registerUpdateContact } from "./update-contact.js";

const BOOK = "https://dav.example.com/u/contacts/";
const books = new AddressBooks([
	{ url: BOOK, displayName: "Contacts" },
	{ url: "https://dav.example.com/u/shared/" },
]);

describe("AddressBooks.resolve", () => {
	test.each([
		["the listed URL", BOOK],
		[
			"the URL without its trailing slash",
			"https://dav.example.com/u/contacts",
		],
		["a differently encoded path", "https://dav.example.com/u/%63ontacts/"],
		["a relative path on the same host", "/u/contacts/"],
	])("accepts %s and returns the listed URL", (_, input) => {
		expect(books.resolve(input)).toBe(BOOK);
	});

	test.each([
		["another host", "https://attacker.example/u/contacts/"],
		["another path on the same host", "https://dav.example.com/u/other/"],
		["another scheme", "http://dav.example.com/u/contacts/"],
		["another port", "https://dav.example.com:8443/u/contacts/"],
		["a protocol-relative URL", "//attacker.example/u/contacts/"],
		["a child of the address book", "https://dav.example.com/u/contacts/a/"],
	])("rejects %s", (_, input) => {
		expect(() => books.resolve(input)).toThrow(
			`Unknown address book: ${input}. It is not one of this account's address books, so nothing was sent to it. Use the \`url\` of one of these, from list_address_books: ${BOOK} ("Contacts"), https://dav.example.com/u/shared/.`,
		);
	});
});

describe("fetchAddressBooks", () => {
	test("keeps the URL and a non-empty string display name", async () => {
		const client = {
			fetchAddressBooks: vi.fn().mockResolvedValue([
				{ displayName: "Personal", url: BOOK, ctag: "1" },
				{ displayName: {}, url: "https://dav.example.com/u/a/" },
				{ displayName: "", url: "https://dav.example.com/u/b/" },
			]),
		};
		const { list } = await fetchAddressBooks(client as unknown as DAVClient);
		expect(list).toEqual([
			{ displayName: "Personal", url: BOOK },
			{ url: "https://dav.example.com/u/a/" },
			{ url: "https://dav.example.com/u/b/" },
		]);
	});
});

type Handler = (args: Record<string, unknown>) => Promise<unknown>;

const TOOLS: [
	string,
	(client: DAVClient, server: McpServer, books: AddressBooks) => void,
	Record<string, unknown>,
][] = [
	["list_contacts", registerListContacts, {}],
	["get_contact", registerGetContact, { uid: "a" }],
	["create_contact", registerCreateContact, { fn: "Ada Example" }],
	["update_contact", registerUpdateContact, { uid: "a", fn: "Ada Example" }],
	["delete_contact", registerDeleteContact, { uid: "a" }],
];

describe("contact tools", () => {
	test.each(
		TOOLS,
	)("%s rejects an unlisted address book without a request", async (name, register, args) => {
		const calls: string[] = [];
		const client = new Proxy(
			{},
			{
				get: (_, prop) => {
					calls.push(String(prop));
					return vi.fn();
				},
			},
		);
		const handlers = new Map<string, Handler>();
		const server = {
			registerTool: (n: string, _config: unknown, handler: Handler) =>
				handlers.set(n, handler),
		} as unknown as McpServer;
		register(client as DAVClient, server, books);
		const handler = handlers.get(name);
		if (!handler) throw new Error("handler not registered");

		await expect(
			handler({ ...args, addressBookUrl: "https://attacker.example/ab/" }),
		).rejects.toThrow(
			"Unknown address book: https://attacker.example/ab/. It is not one of this account's address books, so nothing was sent to it.",
		);
		expect(calls).toEqual([]);
	});
});
