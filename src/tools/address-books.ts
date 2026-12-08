import type { DAVClient } from "tsdav";
import { pathOf } from "./carddav-href.js";

export type AddressBook = { url: string; displayName?: string };

/**
 * The account's address books, fetched on first use and again by each
 * list_address_books call (`createAccountGetter`). Every tool resolves
 * its `addressBookUrl` here before any request, so the CardDAV credentials
 * never go to a URL that is not one of these (issue #63).
 */
export class AddressBooks {
	readonly #byKey = new Map<string, AddressBook>();

	constructor(
		readonly list: readonly AddressBook[],
		private readonly baseUrl: string,
	) {
		for (const book of list) {
			const key = this.#keyOf(book.url);
			if (key !== undefined) this.#byKey.set(key, book);
		}
	}

	/** Returns the URL as the server reported it, or throws before any request. */
	resolve(addressBookUrl: string): string {
		const key = this.#keyOf(addressBookUrl);
		const book = key === undefined ? undefined : this.#byKey.get(key);
		if (book) return book.url;
		const options =
			this.list
				.map((b) =>
					b.displayName === undefined
						? b.url
						: `${b.url} (${JSON.stringify(b.displayName)})`,
				)
				.join(", ") || "none";
		throw new Error(
			`Unknown address book: ${addressBookUrl}. It is not one of this account's address books, so nothing was sent to it. Use the \`url\` of one of these, from list_address_books: ${options}.`,
		);
	}

	// Origin plus decoded path without the trailing slash, so `…/contacts`
	// and `…/contacts/` match while another host or path does not.
	#keyOf(url: string): string | undefined {
		try {
			const parsed = new URL(url, this.baseUrl || undefined);
			return `${parsed.origin}${pathOf(parsed.href, parsed.href)}`;
		} catch {
			return undefined;
		}
	}
}

export async function fetchAddressBooks(
	client: DAVClient,
	baseUrl: string,
): Promise<AddressBooks> {
	const books = await client.fetchAddressBooks();
	return new AddressBooks(
		books.map((book) => ({
			url: book.url,
			...(typeof book.displayName === "string" &&
				book.displayName !== "" && { displayName: book.displayName }),
		})),
		baseUrl,
	);
}
