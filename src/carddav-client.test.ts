import { DAVClient } from "tsdav";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createClientGetter, startupHint } from "./carddav-client.js";

vi.mock("tsdav");

const login = vi.fn();

beforeEach(() => {
	login.mockReset();
	vi.mocked(DAVClient).mockReset();
	vi.mocked(DAVClient).mockImplementation(
		class {
			login = login;
		} as unknown as typeof DAVClient,
	);
});

const configured = {
	CARDDAV_BASE_URL: "https://dav.example.com/carddav",
	CARDDAV_USERNAME: "ada",
	CARDDAV_PASSWORD: "s3cret-pw",
};

describe("startupHint", () => {
	test("names the three settings and the hosted version when nothing is set", () => {
		const hint = startupHint({});
		expect(hint).toContain("CARDDAV_BASE_URL");
		expect(hint).toContain("CARDDAV_USERNAME");
		expect(hint).toContain("CARDDAV_PASSWORD");
		expect(hint).toContain("https://langmail.me/?ref=carddav-mcp");
		expect(hint).not.toContain("\n");
	});

	test("is absent when some or all settings are set", () => {
		expect(
			startupHint({ CARDDAV_BASE_URL: configured.CARDDAV_BASE_URL }),
		).toBeUndefined();
		expect(startupHint(configured)).toBeUndefined();
	});
});

describe("createClientGetter", () => {
	test("names every setting when none is set, without signing in", async () => {
		const getClient = createClientGetter({});
		await expect(getClient()).rejects.toThrow(
			"set CARDDAV_BASE_URL, CARDDAV_USERNAME and CARDDAV_PASSWORD in the MCP server's environment, then restart the server",
		);
		expect(DAVClient).not.toHaveBeenCalled();
	});

	test("names only the missing settings", async () => {
		const getClient = createClientGetter({
			CARDDAV_BASE_URL: configured.CARDDAV_BASE_URL,
			CARDDAV_USERNAME: "",
		});
		const error = await getClient().catch((e: Error) => e);
		expect((error as Error).message).toContain(
			"set CARDDAV_USERNAME and CARDDAV_PASSWORD",
		);
		expect((error as Error).message).not.toContain("CARDDAV_BASE_URL");
		expect((error as Error).message).not.toContain("langmail.me");
	});

	test("rejects a base URL that is not an http(s) URL", async () => {
		for (const url of ["not a url", "dav.example.com:5232"]) {
			const getClient = createClientGetter({
				...configured,
				CARDDAV_BASE_URL: url,
			});
			await expect(getClient()).rejects.toThrow(
				"CARDDAV_BASE_URL is not a valid URL",
			);
		}
		expect(DAVClient).not.toHaveBeenCalled();
	});

	test("a failed login names the server and the settings, never the password", async () => {
		login.mockRejectedValue(
			new Error(`Invalid credentials: ${configured.CARDDAV_PASSWORD}`),
		);
		const getClient = createClientGetter({
			...configured,
			CARDDAV_BASE_URL: "https://ada:urlpw@dav.example.com/carddav",
		});
		const error = (await getClient().catch((e: Error) => e)) as Error;
		expect(error.message).toContain(
			"Could not sign in to the CardDAV server at https://dav.example.com/carddav",
		);
		expect(error.message).toContain(
			"CARDDAV_BASE_URL, CARDDAV_USERNAME and CARDDAV_PASSWORD",
		);
		expect(error.message).not.toContain(configured.CARDDAV_PASSWORD);
		expect(error.message).not.toContain("urlpw");
	});

	test("retries a failed login on the next call", async () => {
		login.mockRejectedValueOnce(new Error("ECONNREFUSED"));
		login.mockResolvedValueOnce(undefined);
		const getClient = createClientGetter(configured);
		await expect(getClient()).rejects.toThrow("Could not sign in");
		await expect(getClient()).resolves.toBeDefined();
		expect(login).toHaveBeenCalledTimes(2);
	});

	test("reuses a successful login", async () => {
		login.mockResolvedValue(undefined);
		const getClient = createClientGetter(configured);
		const first = await getClient();
		const second = await getClient();
		expect(second).toBe(first);
		expect(login).toHaveBeenCalledTimes(1);
		expect(DAVClient).toHaveBeenCalledWith(
			expect.objectContaining({
				serverUrl: configured.CARDDAV_BASE_URL,
				credentials: { username: "ada", password: "s3cret-pw" },
			}),
		);
	});
});
