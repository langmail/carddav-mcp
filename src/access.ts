// Access levels: what an agent may do through this server, set by the user
// with --access or MCP_ACCESS. Each level offers its own tools plus those of
// the levels below.
//
//   read-only    reads address books and contacts, changes nothing.
//   no-delete    also adds contacts and changes their fields, but never
//                deletes one.
//   everything   also deletes contacts (the default).
//
// A tool's level follows from its effect in src/tools/tool-meta.ts, so the
// README's effect line and its level never disagree.
//
// A tool outside the level is left out of the tool list. A client may still
// call it from a list it cached at a higher level; that call gets an in-band
// `isError` result that says why and how the level is changed, rather than
// the SDK's "Tool X not found", which gives the agent no reason and no next
// step.

import { parseArgs } from "node:util";
import type {
	CallToolResult,
	McpServer,
	RegisteredTool,
} from "@modelcontextprotocol/server";
import { TOOL_DEFINITIONS } from "./tools/definitions.js";
import type { ToolEffect } from "./tools/tool-meta.js";

export type AccessLevel = "read-only" | "no-delete" | "everything";

const ACCESS_LEVELS: readonly AccessLevel[] = [
	"read-only",
	"no-delete",
	"everything",
];

const DEFAULT_ACCESS: AccessLevel = "everything";

const LEVEL_OF_EFFECT: Record<ToolEffect, AccessLevel> = {
	reads: "read-only",
	adds: "no-delete",
	overwrites: "no-delete",
	deletes: "everything",
};

/** The lowest level that offers a tool with this effect. */
export function levelFor(effect: ToolEffect): AccessLevel {
	return LEVEL_OF_EFFECT[effect];
}

/**
 * The level of every tool. Registering a tool that has none here fails, so
 * every test that builds the server fails until the tool is in
 * TOOL_DEFINITIONS.
 */
export const TOOL_ACCESS: Readonly<Record<string, AccessLevel>> =
	Object.fromEntries(TOOL_DEFINITIONS.map((t) => [t.name, levelFor(t.effect)]));

const ALLOWS: Record<AccessLevel, string> = {
	"read-only":
		", which lets it read address books and contacts but not change anything",
	"no-delete":
		", which lets it read, add and change contacts but not delete any",
	everything: "",
};

const isAccessLevel = (raw: string): raw is AccessLevel =>
	(ACCESS_LEVELS as readonly string[]).includes(raw);

/**
 * Reads the level from `--access`, else `MCP_ACCESS`, else the default, and
 * refuses any other option. Pure: the caller prints the message and exits.
 */
export function parseAccess(
	argv: string[],
	env: Record<string, string | undefined>,
): { ok: true; level: AccessLevel } | { ok: false; message: string } {
	const { values, tokens } = parseArgs({
		args: argv,
		allowPositionals: true,
		strict: false,
		tokens: true,
		options: { access: { type: "string" } },
	});
	// Not strict, so a bare `--access` gets the level message below; any
	// other option is a slip, such as `--acces` or `"--access read-only"` as
	// one argument, that would otherwise leave the server at the default.
	const unknown = tokens.find(
		(t) => t.kind === "option" && t.name !== "access",
	);
	if (unknown) {
		return {
			ok: false,
			message: `carddav-mcp cannot start: "${argv[unknown.index]}" is not an option; the server takes --access with one of ${ACCESS_LEVELS.join(", ")}`,
		};
	}
	// A bare `--access` comes back as true: an empty level, not an unset one.
	let flag: string | undefined;
	if (typeof values.access === "string") {
		flag = values.access.trim();
	} else if (values.access !== undefined) {
		flag = "";
	}
	const raw = flag ?? (env.MCP_ACCESS?.trim() || DEFAULT_ACCESS);
	if (isAccessLevel(raw)) return { ok: true, level: raw };
	return {
		ok: false,
		message: `carddav-mcp cannot start: MCP_ACCESS (--access): "${raw}" is not an access level; use ${ACCESS_LEVELS.join(", ")}`,
	};
}

/** Whether `level` offers `tool`, whose level is in `toolAccess`. */
function allows(
	level: AccessLevel,
	tool: string,
	toolAccess: Readonly<Record<string, AccessLevel>> = TOOL_ACCESS,
): boolean {
	const required = toolAccess[tool];
	return (
		required !== undefined &&
		ACCESS_LEVELS.indexOf(required) <= ACCESS_LEVELS.indexOf(level)
	);
}

const RESTART_HINT =
	"The user can change the access level by restarting the server with the --access option.";

const refusalText = (tool: string, level: AccessLevel): string =>
	`${tool} is not available: the user started this server with ${level} access${ALLOWS[level]}. Nothing was changed in the address book. ${RESTART_HINT}`;

/**
 * The server instructions for `level`, so an agent asked for something the
 * level leaves out can tell the user why: it never sees the missing tool, so
 * it never gets the refusal. None at `everything`.
 */
export function accessInstructions(level: AccessLevel): string | undefined {
	if (level === "everything") return undefined;
	return `The user started this server with ${level} access${ALLOWS[level]}. When the user asks for something this level does not allow, tell them so, name the ${level} access level, and say that nothing was changed. ${RESTART_HINT}`;
}

type OpaqueRegisterTool = (
	name: string,
	config: unknown,
	cb: unknown,
) => RegisteredTool;
type OpaqueSetRequestHandler = (method: string, ...rest: unknown[]) => void;
type OpaqueRequestHandler = (request: unknown, ctx: unknown) => unknown;

/**
 * Offers only the tools `level` allows. Call right after constructing the
 * server, before any tool is registered.
 */
export function restrictToAccess(
	server: McpServer,
	level: AccessLevel,
	toolAccess: Readonly<Record<string, AccessLevel>> = TOOL_ACCESS,
): void {
	const excluded = new Set<string>();

	const register = server.registerTool.bind(
		server,
	) as unknown as OpaqueRegisterTool;
	const restricted: OpaqueRegisterTool = (name, config, cb) => {
		if (!Object.hasOwn(toolAccess, name)) {
			throw new Error(
				`Tool ${name} has no access level: add its definition to TOOL_DEFINITIONS in src/tools/definitions.ts`,
			);
		}
		if (allows(level, name, toolAccess)) return register(name, config, cb);
		excluded.add(name);
		// Nothing uses the handle registerTool returns; an excluded tool has
		// none to give.
		return undefined as unknown as RegisteredTool;
	};
	server.registerTool = restricted as unknown as typeof server.registerTool;

	// McpServer installs its tools/call handler through this method. Wrap it
	// as it is installed, so a call to an excluded tool is answered here and
	// never reaches the CardDAV server.
	const lowLevel = server.server;
	const setRequestHandler = lowLevel.setRequestHandler.bind(
		lowLevel,
	) as unknown as OpaqueSetRequestHandler;
	const patched: OpaqueSetRequestHandler = (method, ...rest) => {
		const handler = rest.at(-1);
		if (
			method !== "tools/call" ||
			rest.length !== 1 ||
			typeof handler !== "function"
		) {
			setRequestHandler(method, ...rest);
			return;
		}
		const call = handler as OpaqueRequestHandler;
		const guarded: OpaqueRequestHandler = (request, ctx) => {
			const name = (request as { params?: { name?: unknown } } | undefined)
				?.params?.name;
			if (typeof name === "string" && excluded.has(name)) {
				const result: CallToolResult = {
					content: [{ type: "text", text: refusalText(name, level) }],
					isError: true,
				};
				return Promise.resolve(result);
			}
			return call(request, ctx);
		};
		setRequestHandler(method, guarded);
	};
	lowLevel.setRequestHandler =
		patched as unknown as typeof lowLevel.setRequestHandler;

	// McpServer installs tools/list and tools/call only with the first tool it
	// registers, so a level that offers no tool would answer tools/list with
	// "method not found". Install them now, through the wrapper. access.test.ts
	// fails if the SDK renames this method.
	(
		server as unknown as { setToolRequestHandlers: () => void }
	).setToolRequestHandlers();
}
