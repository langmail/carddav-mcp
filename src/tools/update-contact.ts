import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { GetAccount } from "../carddav-client.js";
import { resolveContact } from "./resolve-contact.js";
import { addressBookUrlSchema, annotationsFor } from "./tool-meta.js";
import type { ContactName } from "./vcard.js";
import { updateVCardData } from "./vcard.js";

type UpdateContactInput = {
	uid: string;
	addressBookUrl: string;
	fn?: string | undefined;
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

export const updateContactDefinition = {
	name: "update_contact",
	title: "Update contact",
	effect: "overwrites",
	description:
		"Changes fields of a contact who already exists, including adding or removing a single email or phone; use create_contact only for someone new and delete_contact only to remove the whole contact. Only the fields you pass change, and other vCard properties are kept. `emails` and `phones` replace the whole list: to add one, pass the current list (from list_contacts or get_contact) plus the new entry. Entries you pass again keep their labels such as work or home; new entries are added without a label. Returns the contact's `uid`.",
	inputSchema: {
		uid: z
			.string()
			.describe(
				"Unique identifier of the contact to update, as returned in `uid` by list_contacts",
			),
		addressBookUrl: addressBookUrlSchema,
		fn: z
			.string()
			.min(1)
			.optional()
			.describe("New formatted display name; omit to keep the current one"),
		name: nameSchema
			.optional()
			.describe(
				"New structured name parts, replacing the current ones; omit to keep them",
			),
		emails: z
			.array(z.string())
			.optional()
			.describe(
				"The complete new list of email addresses, replacing the current list: include the existing addresses you want to keep. An empty array removes all; omit to keep them",
			),
		phones: z
			.array(z.string())
			.optional()
			.describe(
				"The complete new list of phone numbers, replacing the current list: include the existing numbers you want to keep. An empty array removes all; omit to keep them",
			),
		org: z
			.string()
			.optional()
			.describe(
				"New organization / company; an empty string clears it, omit to keep it",
			),
		title: z
			.string()
			.optional()
			.describe(
				"New job title or role; an empty string clears it, omit to keep it",
			),
		note: z
			.string()
			.optional()
			.describe(
				"New note, replacing the current one; an empty string clears it, omit to keep it",
			),
	},
	returns: "The unique ID of the updated contact",
} as const;

export function registerUpdateContact(
	getAccount: GetAccount,
	server: McpServer,
) {
	server.registerTool(
		updateContactDefinition.name,
		{
			title: updateContactDefinition.title,
			description: updateContactDefinition.description,
			inputSchema: updateContactDefinition.inputSchema,
			annotations: annotationsFor(updateContactDefinition.effect),
		},
		async (args: UpdateContactInput) => {
			const {
				uid,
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

			const existing = await resolveContact(client, addressBookUrl, uid);
			const data = updateVCardData(existing.data as string, {
				...(fn !== undefined && { fn }),
				...(name !== undefined && { name }),
				...(emails !== undefined && { emails }),
				...(phones !== undefined && { phones }),
				...(org !== undefined && { org }),
				...(title !== undefined && { title }),
				...(note !== undefined && { note }),
			});

			const response = await client.updateVCard({
				vCard: { ...existing, data },
			});
			if (!response.ok) {
				throw new Error(
					`Failed to update contact: ${response.status} ${response.statusText}`,
				);
			}

			return {
				content: [{ type: "text", text: uid }],
			};
		},
	);
}
