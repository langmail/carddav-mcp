import { DAVClient } from "tsdav";

export type GetClient = () => Promise<DAVClient>;

type Env = Record<string, string | undefined>;

const SETTINGS = [
	"CARDDAV_BASE_URL",
	"CARDDAV_USERNAME",
	"CARDDAV_PASSWORD",
] as const;

const ALL_SETTINGS = "CARDDAV_BASE_URL, CARDDAV_USERNAME and CARDDAV_PASSWORD";

const listNames = (names: readonly string[]) =>
	names.length > 1
		? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
		: (names[0] ?? "");

const missingSettings = (env: Env) => SETTINGS.filter((name) => !env[name]);

/**
 * The one stderr line shown when no account is configured at all, or
 * undefined when at least one setting is present.
 */
export function startupHint(env: Env): string | undefined {
	if (missingSettings(env).length < SETTINGS.length) return undefined;
	return `carddav-mcp: no CardDAV account configured. Set ${ALL_SETTINGS} in the server's environment, or use the hosted version: https://langmail.me/?ref=carddav-mcp`;
}

/** The URL without userinfo, query or fragment, so no secret in it is printed. */
function displayUrl(url: URL): string {
	const shown = new URL(url.href);
	shown.username = "";
	shown.password = "";
	shown.search = "";
	shown.hash = "";
	return shown.href;
}

/**
 * Why a sign-in failed, from the error's status or code only: its message may
 * carry server text, so it is never shown.
 */
function signInFailure(error: unknown): string {
	const message = error instanceof Error ? error.message : "";
	if (/\b(401|403)\b|invalid credentials|unauthori[sz]ed/i.test(message))
		return "the server rejected the username or password";
	const cause = error instanceof Error ? error.cause : undefined;
	const code =
		(cause as { code?: unknown } | undefined)?.code ??
		(error as { code?: unknown } | undefined)?.code;
	if (typeof code === "string" && /^[A-Z0-9_]+$/.test(code))
		return `the server could not be reached (${code})`;
	return "the server did not answer as a CardDAV server";
}

/**
 * Returns a getter that signs in to the configured CardDAV account on first
 * use, reuses a successful login and retries a failed one on the next call.
 */
export function createClientGetter(env: Env = process.env): GetClient {
	let pending: Promise<DAVClient> | undefined;

	return () => {
		const missing = missingSettings(env);
		if (missing.length > 0) {
			return Promise.reject(
				new Error(
					`CardDAV is not configured: set ${listNames(missing)} in the MCP server's environment, then restart the server.`,
				),
			);
		}
		const baseUrl = env.CARDDAV_BASE_URL as string;
		const username = env.CARDDAV_USERNAME as string;
		const password = env.CARDDAV_PASSWORD as string;

		let url: URL | undefined;
		try {
			url = new URL(baseUrl);
		} catch {
			url = undefined;
		}
		if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) {
			return Promise.reject(
				new Error(
					"CARDDAV_BASE_URL is not a valid URL: set it to your CardDAV server's address, starting with https://, in the MCP server's environment, then restart the server.",
				),
			);
		}
		const serverUrl = url;

		pending ??= (async () => {
			const client = new DAVClient({
				serverUrl: baseUrl,
				credentials: { username, password },
				authMethod: "Basic",
				defaultAccountType: "carddav",
			});
			try {
				await client.login();
			} catch (error) {
				pending = undefined;
				throw new Error(
					`Could not sign in to the CardDAV server at ${displayUrl(serverUrl)}, because ${signInFailure(error)}: check that the server is reachable and that ${ALL_SETTINGS} in the MCP server's environment are correct. A changed setting takes effect once the server restarts.`,
				);
			}
			return client;
		})();
		return pending;
	};
}
