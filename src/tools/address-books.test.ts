import { describe, expect, test } from "vitest";
import { AddressBooks } from "./address-books.js";

const BOOK = "https://dav.example.com/u/contacts/";
const books = new AddressBooks(
	[
		{ url: BOOK, displayName: "Contacts" },
		{ url: "https://dav.example.com/u/shared%20book/" },
	],
	"https://dav.example.com/",
);

describe("AddressBooks.resolve", () => {
	test.each([
		BOOK,
		"https://dav.example.com/u/contacts",
		"https://DAV.example.com/u/contacts/",
		"/u/contacts/",
	])("returns the reported URL for %s", (input) => {
		expect(books.resolve(input)).toBe(BOOK);
	});

	test("matches a differently percent-encoded path", () => {
		expect(books.resolve("https://dav.example.com/u/shared book")).toBe(
			"https://dav.example.com/u/shared%20book/",
		);
	});

	test.each([
		"https://attacker.example/ab/",
		"https://attacker.example/u/contacts/",
		"http://dav.example.com/u/contacts/",
		"https://dav.example.com:8443/u/contacts/",
		"https://dav.example.com/u/other/",
		"https://dav.example.com/u/",
		"https://dav.example.com/u/contacts/sub/",
		"not a url",
	])("rejects %s and names the account's address books", (input) => {
		expect(() => books.resolve(input)).toThrow(
			`Unknown address book: ${input}. It is not one of this account's address books, so nothing was sent to it. Use the \`url\` of one of these, from list_address_books: ${BOOK} ("Contacts"), https://dav.example.com/u/shared%20book/.`,
		);
	});

	test("matches a book on another host than the base URL", () => {
		const url = "https://p42.example.com/u/ab/";
		const moved = new AddressBooks([{ url }], "https://contacts.example.com/");
		expect(moved.resolve("https://p42.example.com/u/ab")).toBe(url);
		expect(() => moved.resolve("https://contacts.example.com/u/ab/")).toThrow(
			"Unknown address book",
		);
	});
});
