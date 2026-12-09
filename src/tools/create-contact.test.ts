import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DAVClient } from "tsdav";
import { describe, expect, test, vi } from "vitest";
import type { GetAccount } from "../carddav-client.js";
import { AddressBooks } from "./address-books.js";
import { hrefFor } from "./carddav-href.js";
import { registerCreateContact } from "./create-contact.js";

const accountOf =
	(client: unknown, books: AddressBooks): GetAccount =>
	async () => ({
		client: client as DAVClient,
		addressBooks: async () => books,
		refreshAddressBooks: async () => books,
	});

type ToolHandler = (params: {
	addressBookUrl: string;
	fn: string;
	name?: { family?: string; given?: string };
	emails?: string[];
	phones?: string[];
	org?: string;
	title?: string;
	note?: string;
}) => Promise<{ content: { type: string; text: string }[] }>;

const addressBooks = new AddressBooks(
	[{ url: "/dav/contacts/" }],
	"https://dav.example.org/",
);

function makeServer() {
	let toolHandler: ToolHandler | null = null;
	const server = new McpServer({ name: "test-server", version: "0.1.0" });
	const originalRegisterTool = server.registerTool.bind(server);
	server.registerTool = vi.fn(
		(name: string, config: unknown, handler: ToolHandler) => {
			if (name === "create_contact") toolHandler = handler;
			return originalRegisterTool(name, config, handler);
		},
	) as typeof server.registerTool;
	return { server, getHandler: () => toolHandler };
}

describe("registerCreateContact", () => {
	test("creates a vCard named <uid>.vcf and returns the uid", async () => {
		const mockClient = {
			createVCard: vi.fn().mockResolvedValue({ ok: true, status: 201 }),
		};

		const { server, getHandler } = makeServer();
		registerCreateContact(accountOf(mockClient, addressBooks), server);
		const handler = getHandler();
		if (!handler) throw new Error("handler not registered");

		const result = await handler({
			addressBookUrl: "/dav/contacts/",
			fn: "Ada Lovelace",
			emails: ["ada@example.com"],
			phones: ["+44 20 7946 0000"],
			org: "Analytical Engines Ltd",
		});
		const uid = result.content[0]?.text;
		expect(uid).toMatch(/^[0-9a-f-]{36}$/);

		const params = mockClient.createVCard.mock.calls[0]?.[0];
		expect(params.addressBook).toEqual({ url: "/dav/contacts/" });
		expect(params.filename).toBe(`${uid}.vcf`);
		expect(params.vCardString).toContain(`UID:${uid}`);
		expect(params.vCardString).toContain("FN:Ada Lovelace");
		expect(params.vCardString).toContain("N:Lovelace;Ada;;;");
		expect(params.vCardString).toContain("EMAIL:ada@example.com");
		expect(params.vCardString).toContain("TEL:+44 20 7946 0000");
		expect(params.vCardString).toContain("ORG:Analytical Engines Ltd");
	});

	test("prefers an explicit structured name over the derived one", async () => {
		const mockClient = {
			createVCard: vi.fn().mockResolvedValue({ ok: true, status: 201 }),
		};

		const { server, getHandler } = makeServer();
		registerCreateContact(accountOf(mockClient, addressBooks), server);
		const handler = getHandler();
		if (!handler) throw new Error("handler not registered");

		await handler({
			addressBookUrl: "/dav/contacts/",
			fn: "Grace Hopper",
			name: { family: "Hopper", given: "Grace" },
		});

		const params = mockClient.createVCard.mock.calls[0]?.[0];
		expect(params.vCardString).toContain("N:Hopper;Grace;;;");
	});

	test("throws a descriptive error when the server rejects the create", async () => {
		const mockClient = {
			createVCard: vi.fn().mockResolvedValue({
				ok: false,
				status: 403,
				statusText: "Forbidden",
			}),
		};

		const { server, getHandler } = makeServer();
		registerCreateContact(accountOf(mockClient, addressBooks), server);
		const handler = getHandler();
		if (!handler) throw new Error("handler not registered");

		await expect(
			handler({ addressBookUrl: "/dav/contacts/", fn: "Ada" }),
		).rejects.toThrow("Failed to create contact: 403 Forbidden");
	});
});

// A real DAVClient so the URL tsdav derives from the address book is what
// gets recorded, not just the arguments handed to it. tsdav adds a missing
// trailing slash itself since 2.5.2; these tests keep that from regressing
// (issue #49).
async function createAndCapturePut(reportedUrl: string, requestedUrl: string) {
	const fetch = vi
		.fn()
		.mockResolvedValue(
			new Response(null, { status: 201, statusText: "Created" }),
		);
	const client = new DAVClient({
		serverUrl: "https://dav.example.org",
		credentials: { username: "alice", password: "secret" },
		defaultAccountType: "carddav",
		fetch,
	});
	const books = new AddressBooks(
		[{ url: reportedUrl }],
		"https://dav.example.org/",
	);

	const { server, getHandler } = makeServer();
	registerCreateContact(accountOf(client, books), server);
	const handler = getHandler();
	if (!handler) throw new Error("handler not registered");

	const result = await handler({
		addressBookUrl: requestedUrl,
		fn: "Mira Testwood",
	});
	const uid = result.content[0]?.text ?? "";

	const puts = fetch.mock.calls.filter(
		([, init]) => (init as RequestInit | undefined)?.method === "PUT",
	);
	expect(puts).toHaveLength(1);
	return { uid, target: String(puts[0]?.[0]) };
}

describe("create_contact target URL", () => {
	const withSlash = "https://dav.example.org/addressbooks/alice/contacts/";
	const withoutSlash = "https://dav.example.org/addressbooks/alice/contacts";

	test.each([
		{
			reported: "without",
			requested: "without",
			reportedUrl: withoutSlash,
			requestedUrl: withoutSlash,
		},
		{
			reported: "without",
			requested: "with",
			reportedUrl: withoutSlash,
			requestedUrl: withSlash,
		},
		{
			reported: "with",
			requested: "without",
			reportedUrl: withSlash,
			requestedUrl: withoutSlash,
		},
		{
			reported: "with",
			requested: "with",
			reportedUrl: withSlash,
			requestedUrl: withSlash,
		},
	])("stores the card inside the address book (server URL $reported, input $requested trailing slash)", async ({
		reportedUrl,
		requestedUrl,
	}) => {
		const { uid, target } = await createAndCapturePut(
			reportedUrl,
			requestedUrl,
		);
		expect(target).toBe(`${withSlash}${uid}.vcf`);
		// Where get_contact, update_contact and delete_contact look it up.
		expect(target).toBe(hrefFor(reportedUrl, uid));
	});
});
