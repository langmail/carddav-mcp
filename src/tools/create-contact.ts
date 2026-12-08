import { randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { GetAccount } from "../carddav-client.js";
import { addressBookUrlSchema, annotationsFor } from "./tool-meta.js";
import type { ContactName } from "./vcard.js";
import { serializeVCard } from "./vcard.js";

type CreateContactInput = {
	addressBookUrl: string;
	fn: string;
	name?: ContactName | undefined;
	emails?: string[] | undefined;
	phones?: string[] | undefined;
	org?: string | undefined;
	title?: string | undefined;
	note?: string | undefined;
};

const nameSchema = z.object({
	family: z.string().optional(),
	given: z.string().optional(),
	middle: z.string().optional(),
	prefix: z.string().optional(),
	suffix: z.string().optional(),
});

export const createContactDefinition = {
	name: "create_contact",
	title: "Create contact",
	effect: "adds",
	description:
		"Creates a new contact (vCard) in the address book. Use it only for someone not yet in the address book: check list_contacts first, and use update_contact to change or add details of a contact who exists. Every call adds another contact, so a repeat creates a duplicate. If `name` is omitted, structured name parts are derived from `fn`. Returns the `uid` of the new contact.",
	inputSchema: {
		addressBookUrl: addressBookUrlSchema,
		fn: z.string().min(1).describe("Formatted display name of the contact"),
		name: nameSchema
			.optional()
			.describe("Structured name parts (family, given, middle, ...)"),
		emails: z.array(z.string()).optional().describe("Email addresses"),
		phones: z.array(z.string()).optional().describe("Phone numbers"),
		org: z.string().optional().describe("Organization / company"),
		title: z.string().optional().describe("Job title or role"),
		note: z.string().optional().describe("Free-text note"),
	},
	returns: "The unique ID of the created contact",
} as const;

export function registerCreateContact(
	getAccount: GetAccount,
	server: McpServer,
) {
	server.registerTool(
		createContactDefinition.name,
		{
			title: createContactDefinition.title,
			description: createContactDefinition.description,
			inputSchema: createContactDefinition.inputSchema,
			annotations: annotationsFor(createContactDefinition.effect),
		},
		async (args: CreateContactInput) => {
			const {
				addressBookUrl: requestedUrl,
				fn,
				name,
				emails,
				phones,
				org,
				title,
				note,
			} = args;
			const { client, addressBooks } = await getAccount();
			const addressBookUrl = (await addressBooks()).resolve(requestedUrl);
			const uid = randomUUID();
			const vCardString = serializeVCard({
				uid,
				fn,
				...(name !== undefined && { name }),
				...(emails !== undefined && { emails }),
				...(phones !== undefined && { phones }),
				...(org !== undefined && { org }),
				...(title !== undefined && { title }),
				...(note !== undefined && { note }),
			});

			const response = await client.createVCard({
				addressBook: { url: addressBookUrl },
				filename: `${uid}.vcf`,
				vCardString,
			});
			if (!response.ok) {
				throw new Error(
					`Failed to create contact: ${response.status} ${response.statusText}`,
				);
			}

			return {
				content: [{ type: "text", text: uid }],
			};
		},
	);
}
