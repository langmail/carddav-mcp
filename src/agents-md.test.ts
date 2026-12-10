import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The root AGENTS.md is what agents read as truth about this repository, so
// the facts it states that package.json also owns must agree with it.
const agentsMd = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
const pkg = JSON.parse(
	readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { dependencies: Record<string, string> };

describe("AGENTS.md", () => {
	it("lists exactly the runtime dependencies in package.json", () => {
		const line = agentsMd
			.split("\n")
			.find((l) => l.startsWith("- Runtime deps:"));
		expect(line).toBeDefined();
		const listed = [...(line ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]);
		expect(listed.sort()).toEqual(Object.keys(pkg.dependencies).sort());
	});
});
