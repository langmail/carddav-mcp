import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { GetAccount } from "../carddav-client.js";
import { resolveContact } from "./resolve-contact.js";
import { addressBookUrlSchema, annotationsFor } from "./tool-meta.js";

type DeleteContactInput = {
	uid: string;
	addressBookUrl: string;
};

export const deleteContactDefinition = {
	name: "delete_contact",
	title: "Delete contact",
	effect: "deletes",
	description:
		"Permanently deletes one whole contact from the address book; it cannot be undone. Use it only when the user asks to remove the contact itself. To remove a single detail such as one email, phone or the note, use update_contact instead. Returns a confirmation once the contact is deleted.",
	inputSchema: {
		uid: z
			.string()
			.describe(
				"Unique identifier of the contact to delete, as returned in `uid` by list_contacts",
			),
		addressBookUrl: addressBookUrlSchema,
	},
	returns: "Confirmation message when the contact is successfully deleted",
} as const;

export function registerDeleteContact(
	getAccount: GetAccount,
	server: McpServer,
) {
	server.registerTool(
		deleteContactDefinition.name,
		{
			title: deleteContactDefinition.title,
			description: deleteContactDefinition.description,
			inputSchema: deleteContactDefinition.inputSchema,
			annotations: annotationsFor(deleteContactDefinition.effect),
		},
		async (args: DeleteContactInput) => {
			const { uid, addressBookUrl: requestedUrl } = args;
			const { client, addressBooks } = await getAccount();
			const addressBookUrl = (await addressBooks()).resolve(requestedUrl);
			const card = await resolveContact(client, addressBookUrl, uid);
			const response = await client.deleteVCard({ vCard: card });
			if (!response.ok) {
				throw new Error(
					`Failed to delete contact: ${response.status} ${response.statusText}`,
				);
			}

			return {
				content: [{ type: "text", text: "Contact deleted" }],
			};
		},
	);
}
