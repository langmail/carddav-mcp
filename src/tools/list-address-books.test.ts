import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { DAVClient } from "tsdav";
import { describe, expect, test, vi } from "vitest";
import type { GetAccount } from "../carddav-client.js";
import { fetchAddressBooks } from "./address-books.js";
import { registerListAddressBooks } from "./list-address-books.js";

type ToolHandler = () => Promise<{
	content: { type: string; text: string }[];
}>;

function makeServer() {
	let toolHandler: ToolHandler | null = null;
	const server = new McpServer({ name: "test-server", version: "0.1.0" });
	const originalRegisterTool = server.registerTool.bind(server);
	server.registerTool = vi.fn(
		(name: string, config: unknown, handler: ToolHandler) => {
			if (name === "list_address_books") toolHandler = handler;
			return originalRegisterTool(name, config, handler);
		},
	) as typeof server.registerTool;
	return { server, getHandler: () => toolHandler };
}

/** An account whose list is fetched from `client` on each refresh. */
function accountOf(client: unknown): GetAccount {
	const davClient = client as DAVClient;
	const refresh = () =>
		fetchAddressBooks(davClient, "https://dav.example.org/");
	return async () => ({
		client: davClient,
		addressBooks: refresh,
		refreshAddressBooks: refresh,
	});
}

describe("registerListAddressBooks", () => {
	test("returns name and URL per address book", async () => {
		const mockClient = {
			fetchAddressBooks: vi.fn().mockResolvedValue([
				{ displayName: "Personal", url: "/dav/contacts/", ctag: "1" },
				{ displayName: {}, url: "/dav/shared/" },
			]),
		};

		const { server, getHandler } = makeServer();
		registerListAddressBooks(accountOf(mockClient), server);
		const handler = getHandler();
		if (!handler) throw new Error("handler not registered");

		const result = await handler();
		const text = result.content[0]?.text;
		if (!text) throw new Error("no text content");
		expect(JSON.parse(text)).toEqual([
			{ displayName: "Personal", url: "/dav/contacts/" },
			{ url: "/dav/shared/" },
		]);
	});

	test("fetches the address books again on each call", async () => {
		const mockClient = {
			fetchAddressBooks: vi
				.fn()
				.mockResolvedValueOnce([{ displayName: "Personal", url: "/dav/a/" }])
				.mockResolvedValueOnce([
					{ displayName: "Personal", url: "/dav/a/" },
					{ displayName: "Work", url: "/dav/b/" },
				]),
		};

		const { server, getHandler } = makeServer();
		registerListAddressBooks(accountOf(mockClient), server);
		const handler = getHandler();
		if (!handler) throw new Error("handler not registered");

		await handler();
		const result = await handler();
		expect(JSON.parse(result.content[0]?.text ?? "")).toHaveLength(2);
		expect(mockClient.fetchAddressBooks).toHaveBeenCalledTimes(2);
	});

	test("does not sign in or fetch while registering", () => {
		const getAccount = vi.fn();
		const { server } = makeServer();
		registerListAddressBooks(getAccount, server);
		expect(getAccount).not.toHaveBeenCalled();
	});
});
