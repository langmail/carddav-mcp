import { readFileSync } from "node:fs";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { describe, expect, test } from "vitest";
import type { GetAccount } from "./carddav-client.js";
import { createServer } from "./server.js";

const unconfigured: GetAccount = async () => {
	throw new Error("no CardDAV account in this test");
};

async function connect(client: Client) {
	const [clientTransport, serverTransport] =
		InMemoryTransport.createLinkedPair();
	const handle = serveStdio(() => createServer(unconfigured, "everything"), {
		transport: serverTransport,
	});
	await client.connect(clientTransport);
	return handle;
}

const TOOLS = [
	"create_contact",
	"delete_contact",
	"get_contact",
	"list_address_books",
	"list_contacts",
	"update_contact",
];

describe("protocol revisions", () => {
	test("a client asking for 2026-07-28 gets it and can call the tools", async () => {
		const client = new Client(
			{ name: "modern-client", version: "0.0.0" },
			{ versionNegotiation: { mode: { pin: "2026-07-28" } } },
		);
		const handle = await connect(client);

		expect(client.getNegotiatedProtocolVersion()).toBe("2026-07-28");
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name).sort()).toEqual(TOOLS);
		const result = await client.callTool({
			name: "list_address_books",
			arguments: {},
		});
		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).toContain("no CardDAV account");

		await client.close();
		await handle.close();
	});

	test("a client on the 2025 initialize handshake still connects", async () => {
		const client = new Client({ name: "legacy-client", version: "0.0.0" });
		const handle = await connect(client);

		expect(client.getNegotiatedProtocolVersion()).toMatch(/^2025-/);
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name).sort()).toEqual(TOOLS);

		await client.close();
		await handle.close();
	});
});

describe("server info", () => {
	test("reports the version in package.json", async () => {
		const { version } = JSON.parse(
			readFileSync(new URL("../package.json", import.meta.url), "utf8"),
		) as { version: string };
		const client = new Client({ name: "test-client", version: "0.0.0" });
		const handle = await connect(client);

		expect(client.getServerVersion()).toEqual({ name: "carddav-mcp", version });

		await client.close();
		await handle.close();
	});
});
