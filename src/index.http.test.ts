import { beforeAll, describe, expect, test, vi } from "vitest";

vi.mock("tsdav");
vi.mock("@modelcontextprotocol/sdk/server/mcp.js");
vi.mock("@modelcontextprotocol/sdk/server/stdio.js");
vi.mock("./transport-security.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("./transport-security.js")>()),
	postQuantumWarning: () => undefined,
}));

describe("MCP server with an http:// URL on a remote host", () => {
	let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeAll(async () => {
		process.env.CARDDAV_BASE_URL = "http://carddav.example.com/dav";
		process.env.CARDDAV_USERNAME = "testuser";
		process.env.CARDDAV_PASSWORD = "testpassword";
		delete process.env.CARDDAV_ALLOW_HTTP;

		consoleErrorSpy = vi
			.spyOn(console, "error")
			.mockImplementation(() => undefined);
		exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
			return undefined as never;
		});

		await import("./index.js");
		await new Promise((resolve) => setTimeout(resolve, 100));
	});

	test("exits with an error naming https:// and CARDDAV_ALLOW_HTTP", () => {
		expect(exitSpy).toHaveBeenCalledWith(1);
		const message = String(consoleErrorSpy.mock.calls[0]?.[0]);
		expect(message).toContain("unencrypted");
		expect(message).toContain("https://");
		expect(message).toContain("CARDDAV_ALLOW_HTTP=true");
	});

	test("sends no request to the server", async () => {
		const { DAVClient } = await import("tsdav");
		expect(DAVClient).not.toHaveBeenCalled();
	});
});
