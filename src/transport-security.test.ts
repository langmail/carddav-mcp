import { describe, expect, test } from "vitest";

import { insecureUrlError, postQuantumWarning } from "./transport-security.js";

describe("postQuantumWarning", () => {
	test.each(["3.5.0", "3.5.4+quic", "3.6.1", "4.0.0"])(
		"stays silent on Node with OpenSSL %s",
		(openssl) => {
			expect(postQuantumWarning({ node: "22.20.0", openssl })).toBeUndefined();
		},
	);

	test.each(["3.0.13+quic", "3.0.16", "3.4.1", "1.1.1w"])(
		"warns on Node with OpenSSL %s, naming both versions",
		(openssl) => {
			const warning = postQuantumWarning({ node: "22.10.0", openssl });
			expect(warning).toContain("Node.js 22.10.0");
			expect(warning).toContain(`OpenSSL ${openssl}`);
			expect(warning).toContain("falls back to classical key exchange");
		},
	);

	test("warns when the TLS library version is unknown", () => {
		expect(postQuantumWarning({ node: "22.20.0" })).toContain(
			"OpenSSL unknown",
		);
	});

	test.each(["1.4.1", "1.5.0", "2.0.0"])(
		"stays silent on Bun %s, whatever OpenSSL it reports",
		(bun) => {
			expect(postQuantumWarning({ bun, openssl: "1.1.0" })).toBeUndefined();
		},
	);

	test.each(["1.3.9", "1.4.0"])("warns on Bun %s", (bun) => {
		const warning = postQuantumWarning({ bun, openssl: "3.5.0" });
		expect(warning).toContain(`Bun ${bun}`);
		expect(warning).toContain("falls back to classical key exchange");
	});
});

describe("insecureUrlError", () => {
	test.each([undefined, "false", "1"])(
		"refuses http:// on a remote host with CARDDAV_ALLOW_HTTP=%s",
		(allow) => {
			const error = insecureUrlError("http://carddav.example.com/dav", allow);
			expect(error).toContain("unencrypted");
			expect(error).toContain("https://");
			expect(error).toContain("CARDDAV_ALLOW_HTTP=true");
			expect(error).toContain("carddav.example.com");
		},
	);

	test("never repeats credentials embedded in the URL", () => {
		const error = insecureUrlError(
			"http://alice:s3cret@carddav.example.com/",
			undefined,
		);
		expect(error).not.toContain("s3cret");
	});

	test.each(["true", "TRUE"])(
		"allows http:// with CARDDAV_ALLOW_HTTP=%s",
		(allow) => {
			expect(
				insecureUrlError("http://carddav.example.com", allow),
			).toBeUndefined();
		},
	);

	test.each([
		"http://127.0.0.1:5232",
		"http://127.0.0.1:5232/test/contacts/",
		"http://127.5.0.1",
		"http://localhost",
		"http://localhost:5232/dav",
		"http://[::1]:5232",
		"https://carddav.example.com",
	])("allows %s without the setting", (url) => {
		expect(insecureUrlError(url, undefined)).toBeUndefined();
	});

	test("leaves an unparseable URL to the sign-in", () => {
		expect(insecureUrlError("", undefined)).toBeUndefined();
	});
});
