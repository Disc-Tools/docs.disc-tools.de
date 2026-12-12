# Disc-Tools API Documentation

Use the Disc-Tools API from Discord bots, scripts, and integrations. Authenticated endpoints need a Bearer API key created in the developer portal (active Disc-Tools Premium required): https://developers.disc-tools.de/portal/api-tokens/

Base URL: `https://developers.disc-tools.de`

Set a descriptive `User-Agent` such as `MyDiscordBot/1.0`. Store your key in an environment variable, for example `DISC_TOOLS_API_KEY`. The portal displays the full token only when you create it.

## Authentication

Send your API key as a Bearer token: `Authorization: Bearer $DISC_TOOLS_API_KEY`. Creating keys requires an active Disc-Tools Premium subscription; the full token is shown only once. Keys can optionally be restricted to specific IP addresses. `GET /api/v1/status` is public. A missing, revoked, or expired key returns HTTP `401`.

## POST /api/v1/link-cleaner

Remove tracking parameters from one absolute HTTP or HTTPS `url` (up to 4,096 characters). The API processes the URL as text and never fetches the destination.

```bash
curl -sS https://developers.disc-tools.de/api/v1/link-cleaner \
  -A 'MyDiscordBot/1.0' \
  -H "Authorization: Bearer $DISC_TOOLS_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/watch?v=42&utm_source=discord"}'
```

Expect HTTP `200` and a JSON response whose `url` is `https://example.com/watch?v=42`. Every successful response includes the final URL as a string in `url`; if cleaning would risk invalidating a signature, that string is the original URL. Invalid input returns HTTP `400` with an `error`. `stats.total` matches the number of distinct names in `removed`, `stats.categories` adds up to that same total, and `stats.occurrences` counts every removal including repeated keys. `candidates` lists possible trackers that were kept; `candidate_details` gives each candidate a name and category. The response also includes `request_id`.

Tracking rules cover campaign/ad parameters (`utm_*`, `gclid`, `gad_source`, `fbclid`, `ttclid`, `msclkid`, `twclid`, `li_fat_id`), email/affiliate/analytics identifiers (`mc_cid`, `_hsmi`, `mkt_tok`, `irclickid`, `mtm_campaign`), and site-specific sharing parameters scoped to their platforms (YouTube `si`, TikTok `sender_device`, Amazon `tag`).

The cleaner preserves fragments, recognized signed URLs, and ambiguous identifiers such as `session_id`. Known redirect fields can contain HTTP or HTTPS destinations. It handles up to four layers of percent encoding and visits up to three nested destinations by default; removal statistics include all visited levels. Set `"recursive": false` in the single or batch request body to clean only the outer URLs.

Signed URLs: when a signature marker is detected, that URL and any redirect data it contains are preserved byte for byte. `protected_urls` lists nesting depth and detected signature parameter names. `retained` lists recognized trackers left in place with category, depth, and reason (`signed_url` or `signed_ancestor`). These trackers do not count as removals.

Errors:

- `400` — the JSON must contain an absolute HTTP or HTTPS URL.
- `401` — check the Bearer token and confirm your account still has API access; create a new token if the old one was revoked.
- `429` — each API token can make up to 60 requests in 60 seconds and up to 11 requests in 2 seconds, shared across authenticated endpoints. Exceeding either limit triggers a cooldown; repeated violations within 24 hours can extend the cooldown and temporarily block all keys on your account. Wait for the seconds in `Retry-After` before retrying.
- `503` — the service is temporarily unavailable; try again after a short delay.

## POST /api/v1/link-cleaner/batch

Send between 1 and 20 URLs in a `urls` array. The JSON request body is limited to 10 KB.

```bash
curl -sS https://developers.disc-tools.de/api/v1/link-cleaner/batch \
  -A 'MyDiscordBot/1.0' \
  -H "Authorization: Bearer $DISC_TOOLS_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"urls":["https://example.com/?utm_source=discord","https://example.org/"]}'
```

A successful batch returns a `results` array in input order. Each item has a `status` and either `url` and `removed`, or an `error`.

## POST /api/v1/discord/timestamp

Send a UTC date and time in ISO format (`datetime`) or provide `timestamp` as Unix seconds. Choose a `style` from `t`, `T`, `d`, `D`, `f`, `F`, or `R`; the default is `f`.

```bash
curl -sS https://developers.disc-tools.de/api/v1/discord/timestamp \
  -A 'MyDiscordBot/1.0' \
  -H "Authorization: Bearer $DISC_TOOLS_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"datetime":"2026-12-01T18:00:00Z","style":"R"}'
```

The response contains `timestamp`, `style`, `markup` for Discord, and `request_id`.

## GET /api/v1/status

Public endpoint (no API key). Returns `login` and `premium` booleans for OAuth configuration and database query availability.

```bash
curl -sS https://developers.disc-tools.de/api/v1/status -A 'MyDiscordBot/1.0'
```

See https://developers.disc-tools.de/status/ for browser checks.

## Errors

- `400` — invalid input; check the JSON contains an absolute HTTP or HTTPS URL (or a valid date for timestamps).
- `401` — missing/invalid API key or no API access.
- `429` — rate limited; wait for the seconds in `Retry-After`.
- `503` — temporarily unavailable; try again after a short delay.

## Rate limits

Each API token can make up to 60 requests in 60 seconds and up to 11 requests in 2 seconds, shared across authenticated endpoints. Exceeding either limit triggers a cooldown; repeated violations within 24 hours can extend the cooldown and temporarily block all keys on your account.

## Links

- HTML documentation: https://docs.disc-tools.de/
- OpenAPI description: https://docs.disc-tools.de/openapi.json
- Developer portal: https://developers.disc-tools.de/portal/
- API changelog: https://developers.disc-tools.de/changelog/
- Main site: https://disc-tools.de/
