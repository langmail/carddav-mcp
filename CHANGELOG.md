## [2.2.1](https://github.com/langmail/carddav-mcp/compare/v2.2.0...v2.2.1) (2026-12-14)


### Bug Fixes

* stop at start on an option other than --access ([#111](https://github.com/langmail/carddav-mcp/issues/111)) ([2426850](https://github.com/langmail/carddav-mcp/commit/24268502cbcb06ec6aca183829bceb0bbe233318)), closes [#110](https://github.com/langmail/carddav-mcp/issues/110)

# [2.2.0](https://github.com/langmail/carddav-mcp/compare/v2.1.1...v2.2.0) (2026-12-10)


### Features

* let users limit what the agent may do with access levels ([#108](https://github.com/langmail/carddav-mcp/issues/108)) ([c5fdd61](https://github.com/langmail/carddav-mcp/commit/c5fdd6188b9665527600cc31353d184573127e40)), closes [#75](https://github.com/langmail/carddav-mcp/issues/75)

## [2.1.1](https://github.com/langmail/carddav-mcp/compare/v2.1.0...v2.1.1) (2026-12-10)


### Bug Fixes

* show why the agent smoke failed when the Claude CLI fails ([#104](https://github.com/langmail/carddav-mcp/issues/104)) ([f44f5a1](https://github.com/langmail/carddav-mcp/commit/f44f5a110f7104f84535f22a4628367c85ecf822)), closes [#84](https://github.com/langmail/carddav-mcp/issues/84)

# [2.1.0](https://github.com/langmail/carddav-mcp/compare/v2.0.1...v2.1.0) (2026-12-09)


### Features

* speak MCP protocol 2026-07-28 on SDK v2 ([#101](https://github.com/langmail/carddav-mcp/issues/101)) ([483b93d](https://github.com/langmail/carddav-mcp/commit/483b93de8789e695a28c7723f1d2a7e08a05d315)), closes [#74](https://github.com/langmail/carddav-mcp/issues/74)

## [2.0.1](https://github.com/langmail/carddav-mcp/compare/v2.0.0...v2.0.1) (2026-12-08)


### Bug Fixes

* start and list tools without a CardDAV account configured ([#67](https://github.com/langmail/carddav-mcp/issues/67)) ([59813ce](https://github.com/langmail/carddav-mcp/commit/59813ce7054d96d20a6c6b3294de01f494664099)), closes [#56](https://github.com/langmail/carddav-mcp/issues/56)

# [2.0.0](https://github.com/langmail/carddav-mcp/compare/v1.1.2...v2.0.0) (2026-12-07)


### Features

* **security:** refuse http:// to remote CardDAV servers and warn without post-quantum TLS ([#79](https://github.com/langmail/carddav-mcp/issues/79)) ([79bc09c](https://github.com/langmail/carddav-mcp/commit/79bc09c20ae4ada5b0a8369e40a923f5c44854de)), closes [#78](https://github.com/langmail/carddav-mcp/issues/78)


### BREAKING CHANGES

* **security:** Node.js ^22.20.0 || >=24.5.0 is now required (was >=18).
An http:// CARDDAV_BASE_URL on a host other than localhost, 127.0.0.0/8 or
::1 is refused unless CARDDAV_ALLOW_HTTP=true is set.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GUiShGsMxdDd82AJoaGH4J

* docs(readme): say that a refused http:// URL also stops the server

Also point the post-quantum warning at the OpenSSL version, so a user on
Node 22.20 built against an older system OpenSSL is not told to upgrade
to the version they already run.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01GUiShGsMxdDd82AJoaGH4J

## [1.1.2](https://github.com/langmail/carddav-mcp/compare/v1.1.1...v1.1.2) (2026-12-07)


### Bug Fixes

* **update-contact:** keep the labels on emails and phones that stay ([#72](https://github.com/langmail/carddav-mcp/issues/72)) ([95a16e0](https://github.com/langmail/carddav-mcp/commit/95a16e0709f61918d98c56efa01139d62334857a)), closes [#65](https://github.com/langmail/carddav-mcp/issues/65)

## [1.1.1](https://github.com/langmail/carddav-mcp/compare/v1.1.0...v1.1.1) (2026-12-07)


### Bug Fixes

* **deps:** raise tsdav to 2.5.2 and tsx to 4.23.15 so npm run dev starts ([#73](https://github.com/langmail/carddav-mcp/issues/73)) ([65eb96d](https://github.com/langmail/carddav-mcp/commit/65eb96dc42012c94de8300c79aba9cdf5f095d8a)), closes [#71](https://github.com/langmail/carddav-mcp/issues/71)
* **tools:** send credentials only to the account's own address books ([#69](https://github.com/langmail/carddav-mcp/issues/69)) ([b34df94](https://github.com/langmail/carddav-mcp/commit/b34df949c9fe82eff3424d3cd5ce4103ae528a8e)), closes [#63](https://github.com/langmail/carddav-mcp/issues/63)

# [1.1.0](https://github.com/langmail/carddav-mcp/compare/v1.0.1...v1.1.0) (2026-12-04)


### Features

* **tools:** annotate tools and say when to use each ([#66](https://github.com/langmail/carddav-mcp/issues/66)) ([929acbb](https://github.com/langmail/carddav-mcp/commit/929acbb1930547218f4f7c84fa7fca34540252cf)), closes [#60](https://github.com/langmail/carddav-mcp/issues/60)

## [1.0.1](https://github.com/langmail/carddav-mcp/compare/v1.0.0...v1.0.1) (2026-12-02)


### Bug Fixes

* list contacts on servers that reject a bare prop-filter ([#3](https://github.com/langmail/carddav-mcp/issues/3)) ([a880859](https://github.com/langmail/carddav-mcp/commit/a8808599e03ebca72f0bb72066774cab096a938e))

# [1.0.0](https://github.com/langmail/carddav-mcp/compare/v0.2.0...v1.0.0) (2026-12-02)


### Features

* rename the tools to snake_case ([#40](https://github.com/langmail/carddav-mcp/issues/40)) ([c8b6646](https://github.com/langmail/carddav-mcp/commit/c8b6646cd522e60fdac8c6f754f1f19ccbc6d013)), closes [#38](https://github.com/langmail/carddav-mcp/issues/38)


### BREAKING CHANGES

* the tools are renamed: list-address-books to
list_address_books, list-contacts to list_contacts, get-contact to
get_contact, create-contact to create_contact, update-contact to
update_contact and delete-contact to delete_contact. Configs, prompts and
saved tool approvals that name the old names must use the new ones.

# [0.2.0](https://github.com/langmail/carddav-mcp/compare/v0.1.2...v0.2.0) (2026-11-23)


### Features

* return contact relations and omit binary vCard payloads ([#4](https://github.com/langmail/carddav-mcp/issues/4)) ([f34f0f0](https://github.com/langmail/carddav-mcp/commit/f34f0f0fe6baecdcafffb98c0a57d5faa26bfff2))

## [0.1.2](https://github.com/langmail/carddav-mcp/compare/v0.1.1...v0.1.2) (2026-11-19)


### Bug Fixes

* publish from the langmail GitHub org ([#10](https://github.com/langmail/carddav-mcp/issues/10)) ([e47b8cb](https://github.com/langmail/carddav-mcp/commit/e47b8cb9152b88bff30da472757dde06dad57b3d))

## [0.1.1](https://github.com/langmail/carddav-mcp/compare/v0.1.0...v0.1.1) (2026-11-18)


### Bug Fixes

* get releases into the MCP registry ([#6](https://github.com/langmail/carddav-mcp/issues/6)) ([02ab510](https://github.com/langmail/carddav-mcp/commit/02ab51025c723def8c684fbec863a52039bb2acb))
