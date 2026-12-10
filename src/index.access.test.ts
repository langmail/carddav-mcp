import { beforeAll, describe, expect, test, vi } from "vitest";

vi.mock("tsdav");
vi.mock("@modelcontextprotocol/server/stdio");
vi.mock("./transport-security.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("./transport-security.js")>()),
	postQuantumWarning: () => undefined,
}));

describe("MCP server with an unknown access level", () => {
	let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeAll(async () => {
		process.env.CARDDAV_BASE_URL = "https://carddav.example.com/dav";
		process.env.MCP_ACCESS = "admin";
		consoleErrorSpy = vi
			.spyOn(console, "error")
			.mockImplementation(() => undefined);
		exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
			return undefined as never;
		});

		await import("./index.js");
	});

	test("exits at startup with the valid levels", async () => {
		expect(exitSpy).toHaveBeenCalledWith(1);
		const message = String(consoleErrorSpy.mock.calls[0]?.[0]);
		expect(message).toContain('"admin" is not an access level');
		expect(message).toContain("read-only, no-delete, everything");
		const { serveStdio } = await import("@modelcontextprotocol/server/stdio");
		expect(serveStdio).not.toHaveBeenCalled();
	});
});
