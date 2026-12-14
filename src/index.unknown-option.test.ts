import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

vi.mock("tsdav");
vi.mock("@modelcontextprotocol/server/stdio");
vi.mock("./transport-security.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("./transport-security.js")>()),
	postQuantumWarning: () => undefined,
}));

describe("MCP server with an unknown option", () => {
	let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
	let exitSpy: ReturnType<typeof vi.spyOn>;
	const argv = process.argv;

	afterAll(() => {
		process.argv = argv;
	});

	beforeAll(async () => {
		process.env.CARDDAV_BASE_URL = "https://carddav.example.com/dav";
		process.argv = [...process.argv.slice(0, 2), "--acces", "read-only"];
		consoleErrorSpy = vi
			.spyOn(console, "error")
			.mockImplementation(() => undefined);
		exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
			return undefined as never;
		});

		await import("./index.js");
	});

	test("exits at startup naming the option and --access", async () => {
		expect(exitSpy).toHaveBeenCalledWith(1);
		const message = String(consoleErrorSpy.mock.calls[0]?.[0]);
		expect(message).toContain('"--acces" is not an option');
		expect(message).toContain("--access with one of read-only, no-delete");
		const { serveStdio } = await import("@modelcontextprotocol/server/stdio");
		expect(serveStdio).not.toHaveBeenCalled();
	});
});
