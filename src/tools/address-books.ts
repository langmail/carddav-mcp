import type { DAVClient } from "tsdav";

export type AddressBook = { url: string; displayName?: string };

// tsdav reports absolute URLs; this base only lets relative ones be compared.
const RELATIVE_BASE = "http://relative.invalid/";

const safeDecode = (path: string) => {
	try {
		return decodeURIComponent(path);
	} catch {
		return path;
	}
};

const keyOf = (url: URL) =>
	`${url.origin}${safeDecode(url.pathname).replace(/\/+$/, "")}`;

/**
 * The account's address books, fetched once at startup. Every tool that takes
 * an `addressBookUrl` resolves it here first, so the credentials tsdav sends
 * with each request only ever go to one of these address books.
 */
export class AddressBooks {
	constructor(readonly list: readonly AddressBook[]) {}

	/** Returns the address book's URL as the server reported it, or throws before any request is made. */
	resolve(addressBookUrl: string): string {
		for (const book of this.list) {
			const bookUrl = new URL(book.url, RELATIVE_BASE);
			let input: URL;
			try {
				input = new URL(addressBookUrl, bookUrl);
			} catch {
				break;
			}
			if (keyOf(input) === keyOf(bookUrl)) return book.url;
		}
		const options =
			this.list
				.map((book) =>
					book.displayName === undefined
						? book.url
						: `${book.url} (${JSON.stringify(book.displayName)})`,
				)
				.join(", ") || "none";
		throw new Error(
			`Unknown address book: ${addressBookUrl}. It is not one of this account's address books, so nothing was sent to it. Use the \`url\` of one of these, from list_address_books: ${options}.`,
		);
	}
}

export async function fetchAddressBooks(
	client: DAVClient,
): Promise<AddressBooks> {
	const books = await client.fetchAddressBooks();
	return new AddressBooks(
		books.map((book) => ({
			...(typeof book.displayName === "string" &&
				book.displayName !== "" && { displayName: book.displayName }),
			url: book.url,
		})),
	);
}
