# docs.disc-tools.de

Public documentation for the Disc-Tools API, live at [docs.disc-tools.de](https://docs.disc-tools.de).

Covers the Link Cleaner, batch Link Cleaner, Discord timestamp, and API status endpoints, with curl, JavaScript, and Python examples.

## Machine-readable versions

- [documentation.md](documentation.md) — the full documentation as Markdown
- [openapi.json](openapi.json) — OpenAPI 3.1 description
- [llms.txt](llms.txt) — index for AI tools and crawlers

## Related

- [disc-tools.de](https://disc-tools.de) — free Discord tools
- [developers.disc-tools.de](https://developers.disc-tools.de) — developer portal, API keys, and usage
- [dash.disc-tools.de](https://dash.disc-tools.de) — server dashboard and Premium

## Editing

`index.html` is the docs page. When endpoint content changes, update
`index.html`, `documentation.md`, and `openapi.json` together so they don't drift.

Production serves these files from the Disc-Tools VPS (the cookie notice and
the Onest font are loaded from developers.disc-tools.de there). Changes go live
on production first, then get pushed here.

Built by Kebab. Not affiliated with Discord Inc.

Support: support@disc-tools.de
