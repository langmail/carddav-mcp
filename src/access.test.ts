import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";
import type { AccessLevel } from "./access.js";
import { parseAccess, restrictToAccess, TOOL_ACCESS } from "./access.js";
import type { GetAccount } from "./carddav-client.js";
import { createServer } from "./server.js";

describe("parseAccess", () => {
	test("defaults to everything", () => {
		expect(parseAccess([], {})).toEqual({ ok: true, level: "everything" });
	});

	test("reads MCP_ACCESS", () => {
		expect(parseAccess([], { MCP_ACCESS: " read-only " })).toEqual({
			ok: true,
			level: "read-only",
		});
	});

	test("lets the flag win over MCP_ACCESS", () => {
		expect(
			parseAccess(["--access", "no-delete"], { MCP_ACCESS: "read-only" }),
		).toEqual({ ok: true, level: "no-delete" });
		expect(parseAccess(["--access=read-only"], {})).toEqual({
			ok: true,
			level: "read-only",
		});
	});

	test("refuses an unknown level and names the valid ones", () => {
		const result = parseAccess([], { MCP_ACCESS: "admin" });
		expect(result.ok).toBe(false);
		expect(!result.ok && result.message).toContain(
			'"admin" is not an access level; use read-only, no-delete, everything',
		);
	});

	test.each([
		[["--access read-only"], "--access read-only"],
		[["--acces", "read-only"], "--acces"],
		[["-access", "read-only"], "-access"],
		[["--Access", "read-only"], "--Access"],
	])("refuses the unknown option in %j", (argv, option) => {
		const result = parseAccess(argv, {});
		expect(result.ok).toBe(false);
		expect(!result.ok && result.message).toContain(
			`"${option}" is not an option; the server takes --access with one of read-only, no-delete, everything`,
		);
	});

	test("refuses a bare --access", () => {
		expect(parseAccess(["--access"], { MCP_ACCESS: "read-only" }).ok).toBe(
			false,
		);
	});
});

async function connect(server: McpServer): Promise<Client> {
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	const client = new Client({ name: "test", version: "0.0.0" });
	await server.connect(serverSide);
	await client.connect(clientSide);
	return client;
}

// Three stand-in tools, one per level.
const FAKE_ACCESS: Record<string, AccessLevel> = {
	read_thing: "read-only",
	save_thing: "no-delete",
	delete_thing: "everything",
};

async function fakeServerAt(level: AccessLevel): Promise<Client> {
	const server = new McpServer({ name: "test", version: "0.0.0" });
	restrictToAccess(server, level, FAKE_ACCESS);
	for (const name of Object.keys(FAKE_ACCESS)) {
		server.registerTool(
			name,
			{ description: name, inputSchema: z.object({}) },
			() => ({ content: [{ type: "text", text: `${name} ran` }] }),
		);
	}
	return await connect(server);
}

describe("restrictToAccess", () => {
	test("runs a tool the level offers", async () => {
		const client = await fakeServerAt("read-only");
		const result = await client.callTool({ name: "read_thing", arguments: {} });
		expect(result.isError).toBeFalsy();
		expect(JSON.stringify(result.content)).toContain("read_thing ran");
	});

	test("throws for a tool without a level", () => {
		const server = new McpServer({ name: "test", version: "0.0.0" });
		restrictToAccess(server, "everything", FAKE_ACCESS);
		expect(() =>
			server.registerTool("unknown_thing", { description: "x" }, () => ({
				content: [],
			})),
		).toThrow("has no access level");
	});

	test("answers tools/list when the level offers no tool", async () => {
		const server = new McpServer({ name: "test", version: "0.0.0" });
		restrictToAccess(server, "read-only", { delete_thing: "everything" });
		const client = await connect(server);
		expect((await client.listTools()).tools).toEqual([]);
	});
});

describe("createServer", () => {
	const READS = ["get_contact", "list_address_books", "list_contacts"];

	test.each([
		["read-only", READS],
		["no-delete", [...READS, "create_contact", "update_contact"].sort()],
		["everything", Object.keys(TOOL_ACCESS).sort()],
	] as const)("at %s lists exactly its tools", async (level, expected) => {
		const client = await connect(
			createServer(async () => {
				throw new Error("not reached");
			}, level),
		);
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name).sort()).toEqual(expected);
	});

	test.each([["read-only"], ["no-delete"]] as const)(
		"at %s tells the agent its level",
		async (level) => {
			const client = await connect(
				createServer(async () => {
					throw new Error("not reached");
				}, level),
			);
			const instructions = client.getInstructions() ?? "";
			expect(instructions).toContain(`${level} access`);
			expect(instructions).toContain("--access");
		},
	);

	test("at everything gives no access instructions", async () => {
		const client = await connect(
			createServer(async () => {
				throw new Error("not reached");
			}, "everything"),
		);
		expect(client.getInstructions()).toBeUndefined();
	});

	test.each([
		["read-only", "update_contact"],
		["read-only", "delete_contact"],
		["no-delete", "delete_contact"],
	] as const)(
		"at %s refuses %s without reaching the CardDAV server",
		async (level, tool) => {
			const getAccount = vi.fn<GetAccount>();
			const client = await connect(createServer(getAccount, level));
			const result = await client.callTool({
				name: tool,
				arguments: {
					uid: "x",
					addressBookUrl: "https://dav.example.org/ab/",
				},
			});
			expect(result.isError).toBe(true);
			const text = JSON.stringify(result.content);
			expect(text).toContain(
				`${tool} is not available: the user started this server with ${level} access`,
			);
			expect(text).toContain("Nothing was changed");
			expect(text).toContain("--access");
			expect(getAccount).not.toHaveBeenCalled();
		},
	);
});
