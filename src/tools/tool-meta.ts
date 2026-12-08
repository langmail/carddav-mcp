import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

/** What a tool does to the user's contacts; the annotations follow from it. */
export type ToolEffect = "reads" | "adds" | "overwrites" | "deletes";

// openWorldHint is false throughout: every tool reaches only the user's own
// CardDAV account, not an open set of entities.
const ANNOTATIONS: Record<ToolEffect, ToolAnnotations> = {
	reads: { readOnlyHint: true, openWorldHint: false },
	adds: {
		readOnlyHint: false,
		destructiveHint: false,
		idempotentHint: false,
		openWorldHint: false,
	},
	overwrites: {
		readOnlyHint: false,
		destructiveHint: true,
		idempotentHint: true,
		openWorldHint: false,
	},
	deletes: {
		readOnlyHint: false,
		destructiveHint: true,
		idempotentHint: true,
		openWorldHint: false,
	},
};

const EFFECT_LINES: Record<ToolEffect, string> = {
	reads: "Read-only: changes nothing in your address books.",
	adds: "Adds a contact; changes nothing that already exists.",
	overwrites: "Overwrites the fields it is given on an existing contact.",
	deletes: "Permanently deletes a contact; it cannot be undone.",
};

export function annotationsFor(effect: ToolEffect): ToolAnnotations {
	return ANNOTATIONS[effect];
}

/** One line for the README saying what the tool does to the user's data. */
export function effectLine(effect: ToolEffect): string {
	return EFFECT_LINES[effect];
}

export const addressBookUrlSchema = z
	.string()
	.describe(
		"URL of the address book, exactly as returned in `url` by list_address_books; any other URL is rejected",
	);
