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
