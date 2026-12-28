/**
 * Minimal vCard 3.0 helpers for the contact fields this server exposes.
 *
 * Parsing is line-based and tolerant: it unfolds continuation lines, ignores
 * property groups and parameters, and leaves properties it does not model
 * untouched. vCard 2.1 quoted-printable values (soft line breaks included)
 * are decoded, and values written into a 2.1 card follow 2.1 rules. Updates
 * are surgical — only the lines for the fields being changed are replaced, so data like PHOTO, ADR or BDAY written by other
 * clients survives a round-trip through update_contact.
 */

export type ContactName = {
	family?: string | undefined;
	given?: string | undefined;
	middle?: string | undefined;
	prefix?: string | undefined;
	suffix?: string | undefined;
};

export type ContactFields = {
	uid?: string;
	fn?: string;
	name?: ContactName;
	emails: string[];
	phones: string[];
	org?: string;
	title?: string;
	note?: string;
};

export type ContactUpdate = {
	fn?: string | undefined;
	name?: ContactName | undefined;
	emails?: string[] | undefined;
	phones?: string[] | undefined;
	org?: string | undefined;
	title?: string | undefined;
	note?: string | undefined;
};

function escapeText(value: string): string {
	return value
		.replace(/\\/g, "\\\\")
		.replace(/\r?\n/g, "\\n")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,");
}

function unescapeText(value: string): string {
	let out = "";
	for (let i = 0; i < value.length; i++) {
		const ch = value[i];
		if (ch !== "\\") {
			out += ch;
			continue;
		}
		const next = value[i + 1];
		if (next === "n" || next === "N") {
			out += "\n";
			i++;
		} else if (next !== undefined) {
			out += next;
			i++;
		}
	}
	return out;
}

/** Splits a property value on unescaped semicolons (vCard component lists). */
function splitComponents(value: string): string[] {
	const parts: string[] = [];
	let current = "";
	for (let i = 0; i < value.length; i++) {
		const ch = value[i];
		if (ch === "\\" && i + 1 < value.length) {
			current += ch + value[i + 1];
			i++;
		} else if (ch === ";") {
			parts.push(current);
			current = "";
		} else {
			current += ch;
		}
	}
	parts.push(current);
	return parts;
}

/**
 * Unfolds RFC 6350 line continuations and returns the logical lines.
 *
 * A vCard 2.1 quoted-printable value ending in `=` goes on at the start of the
 * next line, with no leading space. That soft break stays in the logical line
 * as `=\r\n`, so a kept line is written back exactly as it was, and
 * `propertyValue` removes it when decoding.
 */
function unfoldLines(data: string): string[] {
	const lines: string[] = [];
	for (const raw of data.split(/\r?\n/)) {
		const last = lines[lines.length - 1];
		// A writer that ends the last value with `=` must not swallow END:VCARD.
		const soft = !/^END:VCARD\s*$/i.test(raw);
		if (soft && last?.endsWith("=") && isQuotedPrintable(last)) {
			lines[lines.length - 1] = `${last}\r\n${raw}`;
		} else if (
			(raw.startsWith(" ") || raw.startsWith("\t")) &&
			lines.length > 0
		) {
			lines[lines.length - 1] += raw.slice(1);
		} else if (raw.length > 0) {
			lines.push(raw);
		}
	}
	return lines;
}

/** Parameters of a logical line, e.g. `["TYPE=work", "PREF=1"]`. */
function parameters(line: string): string[] {
	return splitLine(line)?.head.split(";").slice(1) ?? [];
}

/** `ENCODING=QUOTED-PRINTABLE`, or a bare `QUOTED-PRINTABLE` (vCard 2.1). */
function isQuotedPrintable(line: string): boolean {
	return parameters(line).some((p) =>
		/^(ENCODING=)?QUOTED-PRINTABLE$/i.test(p.trim()),
	);
}

const utf8 = new TextEncoder();

function decodeQuotedPrintable(value: string, charset: string): string {
	const bytes: number[] = [];
	const text = value.replace(/=(\r?\n|$)/g, "");
	for (const [i, part] of text.split(/=([0-9A-Fa-f]{2})/).entries()) {
		// split puts each captured hex byte at an odd index.
		if (i % 2 === 1) bytes.push(Number.parseInt(part, 16));
		else bytes.push(...utf8.encode(part));
	}
	let decoder: TextDecoder;
	try {
		decoder = new TextDecoder(charset);
	} catch {
		decoder = new TextDecoder("utf-8");
	}
	return decoder.decode(new Uint8Array(bytes)).replace(/\r\n/g, "\n");
}

/**
 * The raw value of a logical line, still escaped, with a quoted-printable
 * value decoded using the line's CHARSET (UTF-8 when it has none).
 */
function propertyValue(line: string): string {
	const value = splitLine(line)?.value ?? "";
	if (!isQuotedPrintable(line)) return value;
	const charset = parameters(line)
		.find((p) => /^CHARSET=/i.test(p))
		?.slice(8)
		.replace(/"/g, "");
	return decodeQuotedPrintable(value, charset || "utf-8");
}

/** Splits a logical line into its head (name + params) and raw value. */
function splitLine(line: string): { head: string; value: string } | null {
	let inQuotes = false;
	for (let i = 0; i < line.length; i++) {
		const ch = line[i];
		if (ch === '"') {
			inQuotes = !inQuotes;
		} else if (ch === ":" && !inQuotes) {
			return { head: line.slice(0, i), value: line.slice(i + 1) };
		}
	}
	return null;
}

/** Property name of a logical line, without group prefix or parameters. */
function propertyName(line: string): string | null {
	const split = splitLine(line);
	if (!split) return null;
	const name = split.head.split(";")[0] ?? "";
	const withoutGroup = name.includes(".")
		? (name.split(".").pop() ?? "")
		: name;
	return withoutGroup.toUpperCase();
}

/** Property group of a logical line, e.g. `item3` in `item3.X-ABLABEL:...`. */
function propertyGroup(line: string): string | null {
	const split = splitLine(line);
	if (!split) return null;
	const name = split.head.split(";")[0] ?? "";
	return name.includes(".") ? (name.split(".")[0] ?? "").toLowerCase() : null;
}

/** Apple writes its relation labels as `_$!<Spouse>!$_`. */
const APPLE_LABEL = /^_\$!<(.+)>!\$_$/;

/** `ENCODING=b` (3.0), `ENCODING=BASE64` (Outlook) or a bare `BASE64` (2.1). */
const BASE64_PARAM = /^(ENCODING=(B|BASE64)|BASE64)$/i;
const BASE64_DATA_URI = /^data:[^,]*;base64,/i;

/**
 * Replaces embedded binary payloads with a short marker.
 *
 * An inline PHOTO is base64 and routinely runs to tens of thousands of
 * characters — on a card carrying a portrait it is easily 95% of the vCard.
 * Handing that to a model wastes its context without telling it anything, so
 * the marker keeps the fact that a photo exists and drops the bytes. Folding
 * is not restored, the result is meant to be read rather than stored.
 */
export function stripBinaryValues(data: string): string {
	const lines = unfoldLines(data).map((line) => {
		const split = splitLine(line);
		if (!split) return line;
		const dataUri = BASE64_DATA_URI.exec(split.value);
		const base64Param = split.head
			.split(";")
			.slice(1)
			.some((p) => BASE64_PARAM.test(p));
		if (!dataUri && !base64Param) return line;
		const base64 = split.value
			.slice(dataUri?.[0].length ?? 0)
			.replace(/[\s=]/g, "");
		return `${split.head}:<${Math.floor((base64.length * 3) / 4)} bytes omitted>`;
	});
	return `${lines.join("\r\n")}\r\n`;
}

/** Role names from `RELATED;TYPE=spouse,friend`, capitalised like Apple's labels. */
function relatedRoles(head: string): string[] {
	const types = head
		.split(";")
		.slice(1)
		.flatMap((p) =>
			/^TYPE=/i.test(p) ? p.slice(5).replace(/"/g, "").split(",") : [],
		)
		.filter(Boolean);
	return types.length > 0
		? types.map((t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase())
		: ["Related"];
}

/**
 * Relations recorded on a card, keyed by role: `{ Spouse: ["Sam Example"] }`.
 *
 * Apple clients store these as a pair sharing a property group — `item3.X-ABLABEL`
 * holds the role and `item3.X-ABRELATEDNAMES` the person — which is tedious to
 * reassemble from raw vCard text and easy to get wrong. RFC 6350 `RELATED`
 * carries the role in TYPE. A name without a role is kept under `Related`.
 */
export function parseRelations(data: string): Record<string, string[]> {
	const labels = new Map<string, string>();
	const names: [group: string | null, person: string][] = [];
	// Roles are free text, so `constructor` must not hit Object.prototype.
	const relations: Record<string, string[]> = Object.create(null);

	// A role is not unique on a card: children, siblings and friends routinely
	// appear several times over. Collecting them keeps every name; the same
	// person reached twice, as X-SPOUSE usually is, is recorded once.
	const add = (role: string, person: string) => {
		if (!person) return;
		relations[role] ??= [];
		if (!relations[role].includes(person)) relations[role].push(person);
	};
	const text = (line: string) => unescapeText(propertyValue(line)).trim();

	for (const line of unfoldLines(data)) {
		switch (propertyName(line)) {
			case "X-SPOUSE":
				add("Spouse", text(line));
				break;
			case "RELATED":
				for (const role of relatedRoles(splitLine(line)?.head ?? "")) {
					add(role, text(line));
				}
				break;
			case "X-ABLABEL": {
				const group = propertyGroup(line);
				const label = text(line);
				if (group && label) {
					labels.set(group, APPLE_LABEL.exec(label)?.[1] ?? label);
				}
				break;
			}
			case "X-ABRELATEDNAMES":
				names.push([propertyGroup(line), text(line)]);
				break;
		}
	}

	for (const [group, person] of names) {
		add((group && labels.get(group)) ?? "Related", person);
	}
	return relations;
}

function parseName(value: string): ContactName {
	const [family, given, middle, prefix, suffix] = splitComponents(value).map(
		(c) => unescapeText(c),
	);
	return {
		...(family && { family }),
		...(given && { given }),
		...(middle && { middle }),
		...(prefix && { prefix }),
		...(suffix && { suffix }),
	};
}

export function parseVCard(data: string): ContactFields {
	const fields: ContactFields = { emails: [], phones: [] };
	for (const line of unfoldLines(data)) {
		const name = propertyName(line);
		if (!name) continue;
		const value = propertyValue(line);
		switch (name) {
			case "UID":
				fields.uid = unescapeText(value);
				break;
			case "FN":
				fields.fn = unescapeText(value);
				break;
			case "N":
				fields.name = parseName(value);
				break;
			case "EMAIL":
				fields.emails.push(unescapeText(value));
				break;
			case "TEL":
				fields.phones.push(unescapeText(value));
				break;
			case "ORG":
				fields.org = splitComponents(value)
					.map((c) => unescapeText(c))
					.filter((c) => c.length > 0)
					.join(", ");
				break;
			case "TITLE":
				fields.title = unescapeText(value);
				break;
			case "NOTE":
				fields.note = unescapeText(value);
				break;
		}
	}
	return fields;
}

/** Derives structured name parts from a formatted name (last token = family). */
function deriveName(fn: string): ContactName {
	const tokens = fn.trim().split(/\s+/).filter(Boolean);
	if (tokens.length === 0) return {};
	if (tokens.length === 1) {
		const given = tokens[0];
		return given === undefined ? {} : { given };
	}
	const family = tokens[tokens.length - 1];
	return {
		...(family !== undefined && { family }),
		given: tokens.slice(0, -1).join(" "),
	};
}

/** The vCard version a card declares, `3.0` when it declares none. */
function cardVersion(lines: string[]): string {
	const line = lines.find((l) => propertyName(l) === "VERSION");
	return line ? (splitLine(line)?.value ?? "").trim() : "3.0";
}

/** vCard 2.1 has no escapes but `\;` in values made of components. */
function escape21(value: string, components: boolean): string {
	const escaped = value.replace(/\\/g, "\\\\");
	return components ? escaped.replace(/;/g, "\\;") : escaped;
}

/**
 * Quoted-printable UTF-8, with soft line breaks keeping lines, the property's
 * `head` (written before the value) included, to 76 characters.
 */
function encodeQuotedPrintable(head: string, value: string): string {
	const tokens: string[] = [];
	for (const byte of utf8.encode(value.replace(/\r?\n/g, "\r\n"))) {
		const printable = byte >= 33 && byte <= 126 && byte !== 61;
		tokens.push(
			printable || byte === 32
				? String.fromCharCode(byte)
				: `=${byte.toString(16).toUpperCase().padStart(2, "0")}`,
		);
	}
	// A trailing space would be lost by readers that trim lines.
	if (tokens[tokens.length - 1] === " ") tokens[tokens.length - 1] = "=20";
	const lines: string[] = [];
	let current = head;
	for (const token of tokens) {
		if (current.length + token.length > 75) {
			lines.push(current);
			current = "";
		}
		current += token;
	}
	lines.push(current);
	return lines.join("=\r\n");
}

/** Writes one property line by the rules of the card's vCard version. */
function propertyLine(
	property: string,
	values: string[],
	version: string,
): string {
	if (version !== "2.1") {
		return `${property}:${values.map((v) => escapeText(v)).join(";")}`;
	}
	const components = property === "N" || property === "ORG";
	const value = values.map((v) => escape21(v, components)).join(";");
	// A newline or anything outside printable ASCII needs quoted-printable.
	if (!/[^\t -~]/.test(value)) return `${property}:${value}`;
	return encodeQuotedPrintable(
		`${property};ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:`,
		value,
	);
}

/**
 * Renders the vCard lines for the given fields. Fields set to an empty
 * string / empty array render no lines (used by updates to clear a field).
 */
function renderFieldLines(fields: ContactUpdate, version = "3.0"): string[] {
	const lines: string[] = [];
	const add = (property: string, ...values: string[]) =>
		lines.push(propertyLine(property, values, version));
	if (fields.fn !== undefined && fields.fn !== "") add("FN", fields.fn);
	if (fields.name !== undefined) {
		const { family, given, middle, prefix, suffix } = fields.name;
		add("N", ...[family, given, middle, prefix, suffix].map((c) => c ?? ""));
	}
	for (const email of fields.emails ?? []) add("EMAIL", email);
	for (const phone of fields.phones ?? []) add("TEL", phone);
	if (fields.org !== undefined && fields.org !== "") add("ORG", fields.org);
	if (fields.title !== undefined && fields.title !== "")
		add("TITLE", fields.title);
	if (fields.note !== undefined && fields.note !== "") add("NOTE", fields.note);
	return lines;
}

export function serializeVCard(
	fields: { uid: string; fn: string } & Omit<ContactUpdate, "fn">,
): string {
	const { uid, fn, name, ...rest } = fields;
	const lines = [
		"BEGIN:VCARD",
		"VERSION:3.0",
		`UID:${escapeText(uid)}`,
		...renderFieldLines({ fn, name: name ?? deriveName(fn), ...rest }),
		"END:VCARD",
	];
	return `${lines.join("\r\n")}\r\n`;
}

const PROPERTY_FOR_FIELD: Record<keyof ContactUpdate, string> = {
	fn: "FN",
	name: "N",
	emails: "EMAIL",
	phones: "TEL",
	org: "ORG",
	title: "TITLE",
	note: "NOTE",
};

/** Lowercases and trims an email so formatting alone never counts as a change. */
function emailKey(value: string): string {
	return value.trim().toLowerCase();
}

/** Digits plus a leading `+`, so `+1 (555) 010-0000` matches `+15550100000`. */
function phoneKey(value: string): string {
	const trimmed = value.trim().replace(/^tel:/i, "");
	const digits = trimmed.replace(/\D/g, "");
	if (digits === "") return trimmed.toLowerCase();
	return trimmed.startsWith("+") ? `+${digits}` : digits;
}

const LIST_FIELDS = [
	{ field: "emails", property: "EMAIL", key: emailKey },
	{ field: "phones", property: "TEL", key: phoneKey },
] as const;

/**
 * Applies a partial update to raw vCard data. Only lines for the provided
 * fields are replaced; every other property is preserved verbatim.
 *
 * `emails` and `phones` are the complete new lists, but an existing line whose
 * value is passed again is kept as it is, with its TYPE/PREF parameters and
 * its property group (Apple's `itemN.X-ABLabel`). Only values not on the card
 * yet are added, as plain lines; a dropped line takes its group along.
 */
export function updateVCardData(data: string, updates: ContactUpdate): string {
	const replaced = new Set(
		(Object.keys(PROPERTY_FOR_FIELD) as Array<keyof ContactUpdate>)
			.filter(
				(field) =>
					updates[field] !== undefined &&
					field !== "emails" &&
					field !== "phones",
			)
			.map((field) => PROPERTY_FOR_FIELD[field]),
	);
	const lines = unfoldLines(data);
	const dropped = new Set<number>();
	const droppedGroups = new Set<string>();
	const added: ContactUpdate = {};

	for (const { field, property, key } of LIST_FIELDS) {
		const values = updates[field];
		if (values === undefined) continue;
		// Each existing line matches at most one passed value, so duplicates
		// keep their count.
		const pending = values.map((value) => ({ value, key: key(value) }));
		for (const [index, line] of lines.entries()) {
			if (propertyName(line) !== property) continue;
			const existing = key(unescapeText(propertyValue(line)));
			const match = pending.findIndex((p) => p.key === existing);
			if (match >= 0) {
				pending.splice(match, 1);
			} else {
				dropped.add(index);
				const group = propertyGroup(line);
				if (group) droppedGroups.add(group);
			}
		}
		added[field] = pending.map((p) => p.value);
	}

	// A group still in use, by any line other than its label, keeps its label.
	const usedGroups = new Set(
		lines
			.filter(
				(line, index) =>
					!dropped.has(index) && propertyName(line) !== "X-ABLABEL",
			)
			.map((line) => propertyGroup(line)),
	);
	const kept = lines.filter((line, index) => {
		if (dropped.has(index)) return false;
		const name = propertyName(line);
		if (name === null) return true;
		if (replaced.has(name)) return false;
		// A dropped entry takes its group's label along.
		const group = propertyGroup(line);
		return !(group && droppedGroups.has(group) && !usedGroups.has(group));
	});
	const endIndex = kept.findIndex((line) => /^END:VCARD\s*$/i.test(line));
	if (endIndex === -1) {
		throw new Error("Invalid vCard: missing END:VCARD");
	}
	kept.splice(
		endIndex,
		0,
		...renderFieldLines(
			{ ...updates, emails: added.emails, phones: added.phones },
			cardVersion(lines),
		),
	);
	return `${kept.join("\r\n")}\r\n`;
}
