// Checks on how the credentials and contacts travel to the CardDAV server:
// over TLS, and with post-quantum key exchange where the runtime offers it.

interface RuntimeVersions {
	node?: string;
	openssl?: string;
	bun?: string;
}

/** Major, minor and patch of a version such as `3.5.4+quic`; `undefined` if unreadable. */
function parseVersion(version: string | undefined): number[] | undefined {
	const match = version?.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
	if (!match) return undefined;
	return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

function atLeast(version: string | undefined, minimum: number[]): boolean {
	const parsed = parseVersion(version);
	if (!parsed) return false;
	for (const [i, min] of minimum.entries()) {
		const part = parsed[i] ?? 0;
		if (part !== min) return part > min;
	}
	return true;
}

/**
 * The startup warning for a runtime whose TLS library does not offer the
 * X25519MLKEM768 key exchange (OpenSSL below 3.5, Bun below 1.4.1), or
 * `undefined` when it does. Bun also reports an `openssl` version, so Bun is
 * checked first.
 */
export function postQuantumWarning(
	versions: RuntimeVersions,
): string | undefined {
	if (versions.bun !== undefined) {
		if (atLeast(versions.bun, [1, 4, 1])) return undefined;
		return `⚠️ Bun ${versions.bun} does not offer post-quantum key exchange (X25519MLKEM768), so the connection to the CardDAV server falls back to classical key exchange. Use Bun 1.4.1 or later.`;
	}
	if (atLeast(versions.openssl, [3, 5])) return undefined;
	return `⚠️ Node.js ${versions.node ?? "unknown"} with OpenSSL ${versions.openssl ?? "unknown"} does not offer post-quantum key exchange (X25519MLKEM768), so the connection to the CardDAV server falls back to classical key exchange. Use a Node.js built with OpenSSL 3.5 or later, such as the official builds of Node.js 22.20 or later in the 22 line, or 24.5 or later.`;
}

function isLoopback(hostname: string): boolean {
	return (
		hostname === "localhost" ||
		hostname === "[::1]" ||
		/^127\.\d+\.\d+\.\d+$/.test(hostname)
	);
}

/**
 * The startup error for an `http://` server URL on a host other than
 * loopback, unless `allowHttp` is `true`; `undefined` when the URL may be
 * used. An unparseable URL is left to the sign-in to report.
 */
export function insecureUrlError(
	baseUrl: string,
	allowHttp: string | undefined,
): string | undefined {
	let url: URL;
	try {
		url = new URL(baseUrl);
	} catch {
		return undefined;
	}
	if (url.protocol !== "http:" || isLoopback(url.hostname)) return undefined;
	if (allowHttp?.toLowerCase() === "true") return undefined;
	return `❌ CARDDAV_BASE_URL uses http:// for ${url.hostname}, so your CardDAV password and contacts would go out unencrypted. Use an https:// URL, or set CARDDAV_ALLOW_HTTP=true to allow http:// on purpose.`;
}
