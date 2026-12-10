import type { z } from "zod";
import { createContactDefinition } from "./create-contact.js";
import { deleteContactDefinition } from "./delete-contact.js";
import { getContactDefinition } from "./get-contact.js";
import { listAddressBooksDefinition } from "./list-address-books.js";
import { listContactsDefinition } from "./list-contacts.js";
import type { ToolEffect } from "./tool-meta.js";
import { updateContactDefinition } from "./update-contact.js";

export type ToolDefinition = {
	name: string;
	title: string;
	effect: ToolEffect;
	description: string;
	inputSchema: Record<string, z.ZodTypeAny>;
	returns?: string;
};

/**
 * Every tool the server can offer, in the order the README lists them. A tool
 * missing here has no access level, so registering it fails (src/access.ts).
 */
export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
	listAddressBooksDefinition,
	listContactsDefinition,
	getContactDefinition,
	createContactDefinition,
	updateContactDefinition,
	deleteContactDefinition,
];
