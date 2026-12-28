import { describe, expect, test } from "vitest";
import {
	parseRelations,
	parseVCard,
	serializeVCard,
	stripBinaryValues,
	updateVCardData,
} from "./vcard.js";

describe("serializeVCard", () => {
	test("produces a CRLF-terminated vCard 3.0 with UID, FN and derived N", () => {
		const card = serializeVCard({ uid: "abc-123", fn: "Ada Lovelace" });
		const lines = card.split("\r\n");
		expect(lines[0]).toBe("BEGIN:VCARD");
		expect(lines[1]).toBe("VERSION:3.0");
		expect(lines).toContain("UID:abc-123");
		expect(lines).toContain("FN:Ada Lovelace");
		expect(lines).toContain("N:Lovelace;Ada;;;");
		expect(card.endsWith("END:VCARD\r\n")).toBe(true);
	});

	test("uses explicit structured name over the derived one", () => {
		const card = serializeVCard({
			uid: "u1",
			fn: "Dr. Grace Hopper",
			name: { family: "Hopper", given: "Grace", prefix: "Dr." },
		});
		expect(card).toContain("N:Hopper;Grace;;Dr.;");
	});

	test("writes one line per email and phone", () => {
		const card = serializeVCard({
			uid: "u1",
			fn: "Ada",
			emails: ["ada@example.com", "ada@work.example"],
			phones: ["+44 20 7946 0000"],
		});
		expect(card).toContain("EMAIL:ada@example.com\r\n");
		expect(card).toContain("EMAIL:ada@work.example\r\n");
		expect(card).toContain("TEL:+44 20 7946 0000\r\n");
	});

	test("escapes special characters in text values", () => {
		const card = serializeVCard({
			uid: "u1",
			fn: "Ada; Countess, of\nLovelace",
			note: "back\\slash",
		});
		expect(card).toContain("FN:Ada\\; Countess\\, of\\nLovelace");
		expect(card).toContain("NOTE:back\\\\slash");
	});
});

describe("parseVCard", () => {
	test("round-trips everything serializeVCard writes", () => {
		const fields = {
			uid: "round-trip-1",
			fn: "Ada; Countess, of\nLovelace",
			name: { family: "Lovelace", given: "Ada" },
			emails: ["ada@example.com"],
			phones: ["+44 20 7946 0000"],
			org: "Analytical Engines Ltd",
			title: "Mathematician",
			note: "first programmer",
		};
		const parsed = parseVCard(serializeVCard(fields));
		expect(parsed).toEqual(fields);
	});

	test("unfolds continuation lines and tolerates bare LF endings", () => {
		const data = [
			"BEGIN:VCARD",
			"VERSION:3.0",
			"UID:u1",
			"FN:Ada Love",
			" lace",
			"END:VCARD",
		].join("\n");
		expect(parseVCard(data).fn).toBe("Ada Lovelace");
	});

	test("ignores property groups and parameters", () => {
		const data = [
			"BEGIN:VCARD",
			"VERSION:3.0",
			"UID:u1",
			"FN:Ada",
			'item1.EMAIL;TYPE=WORK;X-LABEL="a:b":ada@work.example',
			"TEL;TYPE=CELL:+1 555 0100",
			"END:VCARD",
		].join("\r\n");
		const parsed = parseVCard(data);
		expect(parsed.emails).toEqual(["ada@work.example"]);
		expect(parsed.phones).toEqual(["+1 555 0100"]);
	});

	test("joins multi-unit ORG values", () => {
		const data = [
			"BEGIN:VCARD",
			"VERSION:3.0",
			"UID:u1",
			"FN:Ada",
			"ORG:Analytical Engines Ltd;Research",
			"END:VCARD",
		].join("\r\n");
		expect(parseVCard(data).org).toBe("Analytical Engines Ltd, Research");
	});
});

describe("updateVCardData", () => {
	const existing = [
		"BEGIN:VCARD",
		"VERSION:3.0",
		"UID:u1",
		"FN:Ada Lovelace",
		"N:Lovelace;Ada;;;",
		"EMAIL:old@example.com",
		"EMAIL:older@example.com",
		"TEL:+1 555 0100",
		"BDAY:1815-12-10",
		"item1.X-ABLabel:_$!<HomePage>!$_",
		"END:VCARD",
		"",
	].join("\r\n");

	test("replaces only the updated fields", () => {
		const updated = updateVCardData(existing, { fn: "Ada King" });
		expect(updated).toContain("FN:Ada King");
		expect(updated).not.toContain("FN:Ada Lovelace");
		expect(updated).toContain("EMAIL:old@example.com");
		expect(updated).toContain("N:Lovelace;Ada;;;");
	});

	test("preserves properties it does not model", () => {
		const updated = updateVCardData(existing, {
			fn: "Ada King",
			emails: ["new@example.com"],
		});
		expect(updated).toContain("BDAY:1815-12-10");
		expect(updated).toContain("item1.X-ABLabel:_$!<HomePage>!$_");
		expect(updated).toContain("UID:u1");
	});

	test("replaces the full email list", () => {
		const updated = updateVCardData(existing, { emails: ["new@example.com"] });
		expect(updated).toContain("EMAIL:new@example.com");
		expect(updated).not.toContain("EMAIL:old@example.com");
		expect(updated).not.toContain("EMAIL:older@example.com");
	});

	test("clears list fields with an empty array and text fields with an empty string", () => {
		const withOrg = updateVCardData(existing, { org: "Acme" });
		expect(withOrg).toContain("ORG:Acme");
		const cleared = updateVCardData(withOrg, { org: "", phones: [] });
		expect(cleared).not.toContain("ORG:");
		expect(cleared).not.toContain("TEL:");
	});

	test("keeps END:VCARD last", () => {
		const updated = updateVCardData(existing, { note: "hi" });
		expect(updated.trimEnd().endsWith("END:VCARD")).toBe(true);
		expect(updated).toContain("NOTE:hi\r\nEND:VCARD");
	});

	describe("keeps the labels on emails and phones that stay", () => {
		const labelled = [
			"BEGIN:VCARD",
			"VERSION:3.0",
			"UID:u2",
			"FN:Ada Example",
			"item1.EMAIL;type=INTERNET:ada@work.example",
			"item1.X-ABLabel:_$!<Work>!$_",
			"EMAIL;TYPE=HOME:ada@home.example",
			"item2.TEL;type=CELL;type=pref:+1 (555) 010-0000",
			"item2.X-ABLabel:_$!<Mobile>!$_",
			"TEL;TYPE=WORK:+1 555 0199",
			"END:VCARD",
			"",
		].join("\r\n");

		test("adding an email keeps the existing lines and adds a plain one", () => {
			const updated = updateVCardData(labelled, {
				emails: ["ada@work.example", "ada@home.example", "ada.new@example.org"],
			});
			expect(updated).toBe(
				labelled.replace("END:VCARD", "EMAIL:ada.new@example.org\r\nEND:VCARD"),
			);
		});

		test("removing an email drops its group's label too", () => {
			const updated = updateVCardData(labelled, {
				emails: ["ada@home.example"],
			});
			expect(updated).not.toContain("item1.");
			expect(updated).toContain("EMAIL;TYPE=HOME:ada@home.example");
			expect(updated).toContain("item2.X-ABLabel:_$!<Mobile>!$_");
		});

		test("removing a phone keeps the other phone's parameters", () => {
			const updated = updateVCardData(labelled, {
				phones: ["+15550100000"],
			});
			expect(updated).toContain(
				"item2.TEL;type=CELL;type=pref:+1 (555) 010-0000",
			);
			expect(updated).toContain("item2.X-ABLabel:_$!<Mobile>!$_");
			expect(updated).not.toContain("0199");
			expect(updated).not.toContain("TEL:");
		});

		test("matches emails ignoring case and surrounding spaces", () => {
			const updated = updateVCardData(labelled, {
				emails: [" ADA@Work.Example ", "ada@home.example"],
			});
			expect(updated).toBe(labelled);
		});

		test("matches each existing line at most once", () => {
			const twice = labelled.replace(
				"END:VCARD",
				"EMAIL;TYPE=HOME:ada@home.example\r\nEND:VCARD",
			);
			const one = updateVCardData(twice, {
				emails: ["ada@work.example", "ada@home.example"],
			});
			expect(one.match(/ada@home\.example/g)).toHaveLength(1);
			const three = updateVCardData(labelled, {
				emails: ["ada@work.example", "ada@home.example", "ada@home.example"],
			});
			expect(three).toContain("EMAIL;TYPE=HOME:ada@home.example");
			expect(three).toContain("EMAIL:ada@home.example");
		});

		test("keeps a group's label while an entry in the group stays", () => {
			const shared = labelled.replace(
				"item2.X-ABLabel",
				"item2.EMAIL:ada@old.example\r\nitem2.X-ABLabel",
			);
			const updated = updateVCardData(shared, {
				emails: ["ada@work.example", "ada@home.example"],
			});
			expect(updated).not.toContain("ada@old.example");
			expect(updated).toContain("item2.X-ABLabel:_$!<Mobile>!$_");
		});

		test("matches folded lines and tel: URIs", () => {
			const card = [
				"BEGIN:VCARD",
				"VERSION:3.0",
				"item1.EMAIL;type=INTERNET:ada@work.exa",
				" mple",
				"item1.X-ABLabel:_$!<Work>!$_",
				"TEL;VALUE=uri;TYPE=CELL:tel:+1-555-0100",
				"END:VCARD",
				"",
			].join("\r\n");
			const updated = updateVCardData(card, {
				emails: ["ada@work.example"],
				phones: ["+1 555 0100"],
			});
			expect(updated).toContain("item1.EMAIL;type=INTERNET:ada@work.example");
			expect(updated).toContain("item1.X-ABLabel:_$!<Work>!$_");
			expect(updated).toContain("TEL;VALUE=uri;TYPE=CELL:tel:+1-555-0100");
			expect(updated).not.toContain("TEL:+1 555 0100");
		});

		test("an empty array removes every entry and its labels", () => {
			const updated = updateVCardData(labelled, { emails: [], phones: [] });
			expect(updated).not.toMatch(/EMAIL|TEL|X-ABLabel/);
		});

		test("leaving the lists out keeps them", () => {
			expect(updateVCardData(labelled, { note: "hi" })).toBe(
				labelled.replace("END:VCARD", "NOTE:hi\r\nEND:VCARD"),
			);
		});
	});

	test("throws on data without END:VCARD", () => {
		expect(() => updateVCardData("BEGIN:VCARD\r\nUID:u1", { fn: "x" })).toThrow(
			/END:VCARD/,
		);
	});
});

describe("stripBinaryValues", () => {
	test.each([
		["vCard 3.0", "PHOTO;ENCODING=b;TYPE=jpeg:", "QUJD"],
		["Outlook", "X-MS-CARDPICTURE;TYPE=JPEG;ENCODING=BASE64:", "QUJD"],
		["vCard 2.1", "PHOTO;JPEG;BASE64:", "QUJD"],
		["a data: URI", "PHOTO:", "data:image/jpeg;base64,QUJD"],
	])("strips a %s base64 value and counts decoded bytes", (_, head, value) => {
		const card = `BEGIN:VCARD\r\n${head}${value}\r\nEND:VCARD`;
		const stripped = stripBinaryValues(card);
		expect(stripped).toContain(`${head}<3 bytes omitted>`);
		expect(stripped).not.toContain(value);
	});

	test("leaves a photo reference by URL alone", () => {
		const card = [
			"BEGIN:VCARD",
			"PHOTO;VALUE=uri:https://example.com/ada.jpg",
			"END:VCARD",
		].join("\r\n");
		expect(stripBinaryValues(card)).toContain(
			"PHOTO;VALUE=uri:https://example.com/ada.jpg",
		);
	});
});

describe("parseRelations", () => {
	test("pairs a label with the related name by property group", () => {
		const card = [
			"BEGIN:VCARD",
			"FN:Alex Example",
			"X-SPOUSE:Sam Example",
			"item1.X-ABLABEL:homePage",
			"item2.X-ABLABEL:_$!<Mother>!$_",
			"item2.X-ABRELATEDNAMES:Kim Example",
			"item4.X-ABLABEL:_$!<Brother>!$_",
			"item4.X-ABRELATEDNAMES:Robin Example",
			"END:VCARD",
		].join("\r\n");
		expect(parseRelations(card)).toEqual({
			Spouse: ["Sam Example"],
			Mother: ["Kim Example"],
			Brother: ["Robin Example"],
		});
	});

	test("keeps every name when a role appears more than once", () => {
		const card = [
			"BEGIN:VCARD",
			"FN:Alex Example",
			"item1.X-ABLABEL:_$!<Child>!$_",
			"item1.X-ABRELATEDNAMES:Alice Example",
			"item2.X-ABLABEL:_$!<Child>!$_",
			"item2.X-ABRELATEDNAMES:Bob Example",
			"END:VCARD",
		].join("\r\n");
		expect(parseRelations(card)).toEqual({
			Child: ["Alice Example", "Bob Example"],
		});
	});

	test("records a person reached twice only once", () => {
		// X-SPOUSE and an item pair commonly name the same person.
		const card = [
			"BEGIN:VCARD",
			"FN:Alex Example",
			"X-SPOUSE:Sam Example",
			"item1.X-ABLABEL:_$!<Spouse>!$_",
			"item1.X-ABRELATEDNAMES:Sam Example",
			"END:VCARD",
		].join("\r\n");
		expect(parseRelations(card)).toEqual({ Spouse: ["Sam Example"] });
	});

	test("accepts a custom label that names an Object.prototype member", () => {
		const card = [
			"BEGIN:VCARD",
			"item1.X-ABLABEL:constructor",
			"item1.X-ABRELATEDNAMES:Bob Example",
			"END:VCARD",
		].join("\r\n");
		expect(parseRelations(card)).toEqual({ constructor: ["Bob Example"] });
	});

	test("reads RFC 6350 RELATED with its TYPE as the role", () => {
		const card = [
			"BEGIN:VCARD",
			"VERSION:4.0",
			"RELATED;TYPE=spouse;VALUE=text:Sam Example",
			"RELATED;TYPE=child,friend;VALUE=text:Alice Example",
			"RELATED:urn:uuid:f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
			"END:VCARD",
		].join("\r\n");
		expect(parseRelations(card)).toEqual({
			Spouse: ["Sam Example"],
			Child: ["Alice Example"],
			Friend: ["Alice Example"],
			Related: ["urn:uuid:f81d4fae-7dec-11d0-a765-00a0c91e6bf6"],
		});
	});

	test("keeps a related name that has no label under Related", () => {
		const card = [
			"BEGIN:VCARD",
			"X-ABRELATEDNAMES;TYPE=pref:Kim Example",
			"item3.X-ABRELATEDNAMES:Robin Example",
			"END:VCARD",
		].join("\r\n");
		expect(parseRelations(card)).toEqual({
			Related: ["Kim Example", "Robin Example"],
		});
	});

	test("returns nothing for a card without relations", () => {
		expect(parseRelations("BEGIN:VCARD\r\nFN:Ada\r\nEND:VCARD")).toEqual({});
	});
});

describe("vCard 2.1 quoted-printable", () => {
	const softBreakCard = [
		"BEGIN:VCARD",
		"VERSION:2.1",
		"UID:b",
		"FN:Bob",
		"NOTE;ENCODING=QUOTED-PRINTABLE:Call me=",
		"TEL: 555 0100 after 6pm",
		"END:VCARD",
		"",
	].join("\r\n");

	test("joins a soft line break into the value it continues", () => {
		const fields = parseVCard(softBreakCard);
		expect(fields.note).toBe("Call meTEL: 555 0100 after 6pm");
		expect(fields.phones).toEqual([]);
	});

	test("keeps the space a soft-break continuation starts with", () => {
		const card = softBreakCard.replace("TEL: 555 0100 after 6pm", " me");
		expect(parseVCard(card).note).toBe("Call me me");
	});

	test.each([
		["CHARSET=UTF-8", "M=C3=BCller"],
		["CHARSET=ISO-8859-1", "M=FCller"],
		["CHARSET=windows-1252", "M=FCller"],
		["", "M=C3=BCller"],
	])("decodes the bytes with %s", (charset, encoded) => {
		const params = ["ENCODING=QUOTED-PRINTABLE", charset].filter(Boolean);
		const card = `BEGIN:VCARD\r\nVERSION:2.1\r\nN;${params.join(";")}:${encoded};Anna\r\nEND:VCARD\r\n`;
		expect(parseVCard(card).name).toEqual({ family: "Müller", given: "Anna" });
	});

	test("does not join END:VCARD to a value ending in a soft break", () => {
		const card = softBreakCard.replace("TEL: 555 0100 after 6pm\r\n", "");
		expect(parseVCard(card).note).toBe("Call me");
		expect(updateVCardData(card, { title: "CEO" })).toContain(
			"TITLE:CEO\r\nEND:VCARD\r\n",
		);
	});

	test("reads a bare QUOTED-PRINTABLE parameter and an encoded newline", () => {
		const card =
			"BEGIN:VCARD\r\nVERSION:2.1\r\nNOTE;QUOTED-PRINTABLE:line one=0D=0Aline two\r\nEND:VCARD\r\n";
		expect(parseVCard(card).note).toBe("line one\nline two");
	});

	test("removing phones leaves the note and its continuation as they were", () => {
		const updated = updateVCardData(softBreakCard, { phones: [] });
		expect(updated).toBe(softBreakCard);
		expect(parseVCard(updated).note).toBe("Call meTEL: 555 0100 after 6pm");
	});

	test("a new note replaces the whole note, continuation included", () => {
		const updated = updateVCardData(softBreakCard, { note: "Call later" });
		expect(updated).not.toContain("555 0100");
		expect(updated).toContain("NOTE:Call later\r\n");
		expect(parseVCard(updated)).toMatchObject({
			note: "Call later",
			phones: [],
		});
	});

	test("writes plain ASCII into a 2.1 card without 3.0 escaping", () => {
		const updated = updateVCardData(softBreakCard, {
			note: "Call me, later",
			org: "Sales; EMEA",
			name: { family: "Builder", given: "Bob" },
		});
		const lines = updated.split("\r\n");
		expect(lines).toContain("VERSION:2.1");
		expect(lines).toContain("NOTE:Call me, later");
		expect(lines).toContain("ORG:Sales\\; EMEA");
		expect(lines).toContain("N:Builder;Bob;;;");
		expect(parseVCard(updated)).toMatchObject({
			note: "Call me, later",
			org: "Sales; EMEA",
			name: { family: "Builder", given: "Bob" },
		});
	});

	test("writes newlines and non-ASCII into a 2.1 card as quoted-printable UTF-8", () => {
		const note = `Grüße aus Köln,\nsee you ${"soon ".repeat(20)}`;
		const updated = updateVCardData(softBreakCard, {
			note,
			fn: "Zoë Example",
			name: { family: "Müller", given: "Zoë" },
		});
		expect(updated).toContain("VERSION:2.1\r\n");
		expect(updated).toContain(
			"FN;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:Zo=C3=AB Example\r\n",
		);
		expect(updated).toContain(
			"NOTE;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:Gr=C3=BC=C3=9Fe aus K=C3=B6ln,=\r\n=0D=0Asee",
		);
		for (const line of updated.split("\r\n")) {
			expect(line.length).toBeLessThanOrEqual(76);
		}
		expect(parseVCard(updated)).toMatchObject({
			note,
			fn: "Zoë Example",
			name: { family: "Müller", given: "Zoë" },
		});
		// Read back and updated again, the note stays as it was written.
		expect(updateVCardData(updated, { phones: ["+1 555 0100"] })).toContain(
			updated.slice(updated.indexOf("NOTE"), updated.indexOf("END:VCARD")),
		);
	});
});
