/**
 * Builds the CardDAV object href (`<address book>/<uid>.vcf`) used to address
 * a single contact. Mirrors the filename create_contact uses when storing
 * cards, tolerating an address book URL with or without a trailing slash.
 */
export function hrefFor(addressBookUrl: string, uid: string): string {
	const base = addressBookUrl.endsWith("/")
		? addressBookUrl
		: `${addressBookUrl}/`;
	return `${base}${uid}.vcf`;
}

const safeDecode = (path: string) => {
	try {
		return decodeURIComponent(path);
	} catch {
		return path;
	}
};

/** The decoded path of `href` resolved against `base`, without trailing slashes. */
export const pathOf = (href: string, base: string) =>
	safeDecode(new URL(href, base).pathname).replace(/\/+$/, "");
