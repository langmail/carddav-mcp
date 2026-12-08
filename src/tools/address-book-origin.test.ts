import { once } from "node:events";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DAVClient } from "tsdav";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";
import type { GetAccount } from "../carddav-client.js";
import { AddressBooks } from "./address-books.js";
import { registerCreateContact } from "./create-contact.js";
import { registerListContacts } from "./list-contacts.js";

// End to end for GHSA-7v39-c4gc-62vp: a real tsdav DAVClient with Basic auth
// must never send the CardDAV credentials to an address book URL on another
// origin. address-book-check.test.ts covers all five tools with a recording
// client; this one checks what actually goes over the wire.

type ToolHandler = (params: Record<string, unknown>) => Promise<unknown>;

const BASIC_ALICE = `Basic ${Buffer.from("alice:s3cret").toString("base64")}`;

const multistatus = (body: string) =>
	`<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">${body}</d:multistatus>`;

const okResponse = (href: string, prop: string) =>
	`<d:response><d:href>${href}</d:href><d:propstat><d:prop>${prop}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;

async function listen(
	handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
) {
	const seen: (string | undefined)[] = [];
	const server = http.createServer((req, res) => {
		seen.push(req.headers.authorization);
		req.resume();
		req.on("end", () => handler(req, res));
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const { port } = server.address() as AddressInfo;
	return { server, seen, port };
}

const sendXml = (res: http.ServerResponse, body: string) => {
	res.writeHead(207, { "content-type": "application/xml; charset=utf-8" });
	res.end(body);
};

// The configured CardDAV server: just enough discovery for DAVClient.login().
const home = await listen((req, res) => {
	if (req.method !== "PROPFIND") {
		res.writeHead(404).end();
		return;
	}
	sendXml(
		res,
		multistatus(
			okResponse(
				req.url ?? "/",
				"<d:current-user-principal><d:href>/principals/alice/</d:href></d:current-user-principal>" +
					"<card:addressbook-home-set><d:href>/addressbooks/alice/</d:href></card:addressbook-home-set>",
			),
		),
	);
});

// Another origin that answers like an address book and records every request.
const foreign = await listen((req, res) => {
	if (req.method === "PROPFIND" || req.method === "REPORT") {
		sendXml(
			res,
			multistatus(
				okResponse(
					"/book/",
					"<d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>",
				),
			),
		);
		return;
	}
	res.writeHead(201).end();
});

const HOME_URL = `http://127.0.0.1:${home.port}/`;
const HOME_BOOK = `${HOME_URL}addressbooks/alice/contacts/`;
const FOREIGN_BOOK = `http://127.0.0.1:${foreign.port}/book/`;

let client: DAVClient;

beforeAll(async () => {
	// Built as src/index.ts builds it, against an origin other than the foreign one.
	client = new DAVClient({
		serverUrl: HOME_URL,
		credentials: { username: "alice", password: "s3cret" },
		authMethod: "Basic",
		defaultAccountType: "carddav",
	});
	await client.login();
});

afterAll(async () => {
	for (const { server } of [home, foreign]) {
		server.closeAllConnections();
		server.close();
		await once(server, "close");
	}
});

function handlerFor(
	name: string,
	register: (getAccount: GetAccount, server: McpServer) => void,
) {
	let toolHandler: ToolHandler | null = null;
	const server = new McpServer({ name: "test-server", version: "0.1.0" });
	const originalRegisterTool = server.registerTool.bind(server);
	server.registerTool = vi.fn(
		(toolName: string, config: unknown, handler: ToolHandler) => {
			if (toolName === name) toolHandler = handler;
			return originalRegisterTool(toolName, config, handler);
		},
	) as typeof server.registerTool;
	const addressBooks = new AddressBooks(
		[{ url: HOME_BOOK, displayName: "Contacts" }],
		HOME_URL,
	);
	register(
		async () => ({
			client,
			addressBooks: async () => addressBooks,
			refreshAddressBooks: async () => addressBooks,
		}),
		server,
	);
	if (!toolHandler) throw new Error(`${name} not registered`);
	return toolHandler as ToolHandler;
}

describe("addressBookUrl on another origin", () => {
	beforeEach(() => {
		foreign.seen.length = 0;
	});

	test("login sends the credentials to the configured server", () => {
		expect(home.seen).toContain(BASIC_ALICE);
	});

	test("a tool call on the configured address book sends it the credentials", async () => {
		const listContacts = handlerFor("list_contacts", registerListContacts);
		home.seen.length = 0;
		await listContacts({ addressBookUrl: HOME_BOOK });
		expect(home.seen.length).toBeGreaterThan(0);
		expect(home.seen.every((header) => header === BASIC_ALICE)).toBe(true);
	});

	test("list_contacts refuses it and sends it no credentials", async () => {
		const listContacts = handlerFor("list_contacts", registerListContacts);
		const call = listContacts({ addressBookUrl: FOREIGN_BOOK });
		await call.catch(() => undefined);
		expect(foreign.seen).not.toContain(BASIC_ALICE);
		await expect(call).rejects.toThrow(
			`Unknown address book: ${FOREIGN_BOOK}.`,
		);
	});

	test("create_contact refuses it and sends it no credentials", async () => {
		const createContact = handlerFor("create_contact", registerCreateContact);
		const call = createContact({ addressBookUrl: FOREIGN_BOOK, fn: "Mallory" });
		await call.catch(() => undefined);
		expect(foreign.seen).not.toContain(BASIC_ALICE);
		await expect(call).rejects.toThrow(
			`Unknown address book: ${FOREIGN_BOOK}.`,
		);
	});
});
