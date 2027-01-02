# [mouse.rip](https://mouse.rip): MouseHunt guides, tools, and resources

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Build Status](https://github.com/MHCommunity/mouse.rip/actions/workflows/lint.yml/badge.svg)](https://github.com/MHCommunity/mouse.rip/actions/workflows/lint.yml)
[![Discord](https://img.shields.io/badge/mousehunt-discord-blue)](https://discord.gg/mousehunt)

Look up mice and items, compare traps, and plan hunts on [mouse.rip](https://mouse.rip).

## Getting started

```bash
  git clone https://github.com/MHCommunity/mouse.rip.git mouse-rip
```

```bash
  cd mouse-rip
```

Start the development server with [Bun](https://bun.sh/).

```bash
  bun install
```

```bash
  bun run dev
```

Open `http://localhost:3000`.

Check lint, formatting, types, unit tests, and the catch rate package.

```bash
  bun run check
```

Run `bun run format` to apply formatting and `bun run build` to generate production pages.

For custom social cards, set `OG_CARD_SECRET` to the same long random string for the build and the deployed Worker. For local deploys, `.env.local` covers both. The `/og/card` route accepts only signed links. Without a secret, production uses the site-wide card and `bun run dev` signs links with a development key.

### MHCT Hunt Archive SQL

Open **SQL** at [the archive](https://mouse.rip/mhct-archive) to query the published snapshot. Only the checksummed index loads before you run a query. DuckDB reads byte ranges of the selected yearly partitions from `mhct-history.mouse.rip`. Each run is limited to 512 MiB of transfers, 1,024 range requests and 90 seconds. Narrow the year selection for large scans.

Open `/mhct-archive#view=sql&sample=1&v=2` to try the editor without the history service. The default sample contains 28 fictional hunts. For an offline copy, select **Open snapshot folder** and choose a local MHCT history export with a root `manifest.json` and `parquet/` directory. Use the sanitized hunt-level export. The upstream dump has a different format. The browser reads each partition once to check its SHA-256 against the selected manifest. Only open exports from a trusted source. A checksum does not authenticate the source.

Each run uses a new browser worker. Shared queries wait for a click or keyboard shortcut. Local files stay on your device. Year filters apply to the three fact tables, while dimensions cover the whole archive. The worker registers local files for on-demand reads, checks their columns and counts, and uses only bundled view definitions. Matching snapshot IDs are required for Explore queries. Local edits can be downloaded as SQL. Sample links still refer to fictional data.

Each remote query can read up to 512 MiB of Parquet ranges, including metadata. The editor lets you lower this limit per query. The default All-time looter and Attraction by cheese queries use the selected target’s verified setup counts without reading Parquet. Their SQL downloads rebuild `setup_counts` from the snapshot’s hunt tables before running the editable query.

Set `MHCT_JAN_01_PUBLISHED` to the published January snapshot ID for the live tests. They check selected years, event totals, setup downloads and recovery after transfer, memory and range errors on desktop and narrow screens. To test all examples with the January 1, 2027 export after a production build, run `MHCT_JAN_01_SNAPSHOT=/absolute/path/to/snapshot bun run test:e2e e2e/archive-sql.spec.ts`. The test checks the two Gift of the Dragons examples against desktop DuckDB results and verifies that a one-year selection covers hunts, loot, and stages.

Development and production builds run `bun run build:sql`. On a cold build this downloads the matching Parquet extension from DuckDB and checks its SHA-256. The [build script](scripts/build-archive-sql.ts) bundles the worker and compressed engine under `public/archive-sql/`. Update the engine, extension version and checksum together. Rerun the script after editing the worker during development.

To regenerate the synthetic Parquet tables and schema, install the DuckDB CLI and run `bun scripts/make-archive-sample.ts`. Check the [sample views](src/lib/archive-views.ts) against the export schema and bump the sample link version if the dataset changes.

## Shared catch rate package

mouse.rip imports the [catch rate engine](src/lib/catch-rate/README.md) from source. MouseHunt Improved and the API install `mousehunt-catch-rate` from npm. Saved setups, links, and calculator inputs belong in [src/lib/hunt-setup](src/lib/hunt-setup).

The API builds the [catalog](https://api.mouse.rip/catch-rate-data). `bun run update:data` checks the format, table sizes, and references before replacing `src/data/generated/catch-rate.json`. If the format changes, deploy the API before the next site update.

### Test and publish

With Node.js 22.12 or newer and npm installed, run `bun run pack:catch-rate` to test the package with TypeScript, Node, and Bun. The verified archive goes in `build/catch-rate/`.

1. Update the [package version](src/lib/catch-rate/package.json) and run `bun run check`, which includes the package tests.
2. Tag the merged commit `catch-rate-v<version>`, for example `catch-rate-v0.2.3`. **Pushing the tag publishes the tested archive to npm.**
3. Update the pinned version in MouseHunt Improved and the API.

### Check npm access

Run [Publish mousehunt-catch-rate](https://github.com/MHCommunity/mouse.rip/actions/workflows/publish-catch-rate.yml) manually on `main` to test authentication without publishing.

If npm rejects the request, run [`npm trust list mousehunt-catch-rate`](https://docs.npmjs.com/cli/v11/commands/npm-trust/) as a package maintainer. Check for `MHCommunity/mouse.rip`, workflow `publish-catch-rate.yml`, permission `publish`, and no environment.

If npm still returns 404, save the settings, recreate that publisher with the same permissions, and rerun the check before tagging a release.

## Markdown and agent tools

Open [Data and agents](http://localhost:3000/agents) for search, API documentation, and runnable calculator examples. The site serves a Markdown version of each page in the sitemap. Use `/index.md` for the homepage. Other pages support all three forms below.

```bash
curl http://localhost:3000/mice/acolyte.md
curl -H 'Accept: text/markdown' http://localhost:3000/mice/acolyte
curl 'http://localhost:3000/mice/acolyte?format=markdown'
```

Start at `/llms.txt` for section indexes, `/guides/llms-full.txt` for the guide collection, or `/.well-known/agent-skills/mousehunt/SKILL.md` for MouseHunt lookup instructions. Use `/.well-known/search?q=sb&format=json` for ranked results. In browsers that support WebMCP, the site registers eight read-only tools. They use public data and explicit inputs. The current-page tool omits query strings and fragments.

Catalog documents include `snapshot_date` and `data_source` in the frontmatter. The initial date comes from the December 18, 2026 catalog commit. The updater advances it on the UTC day a validated refresh changes generated data. Optional feeds and hunt samples can be older. For the latest records, check the [game API](https://api.mouse.rip/docs).

Both `bun run dev` and `bun run build` regenerate the documents in `build/agents`. Restart the dev server after editing guides or refreshing game data. Add new sitemap pages to the corresponding generator in `src/lib/agents`. Production builds check coverage, document size, metadata, and internal links. The Cloudflare build groups mouse and item documents into static assets, which the Worker reads through its ASSETS binding.

Run the checks in a second terminal using the preview URL. The server must use the same snapshot as the local build. Add `--next-server` for `next start` or `next dev`. Next.js replaces the `Vary` header on pages, so the check only verifies that header on the Worker.

```bash
bun run check:agents
bun run check:agents http://localhost:8787
bun run measure:agents http://localhost:8787
```

The HTTP check samples HTML and Markdown in alternating order, tests cache revalidation, and exercises discovery, search, robots rules, and every calculator example. The browser suite runs it against the test server. The deploy workflow repeats it on mouse.rip after publishing. If the public responses differ, check Cloudflare cache rules, managed robots settings, and automatic Markdown conversion before changing the generated files.

The deploy summary reports the first request and the median of five repeats for HTML, Markdown, and search. This includes network time. The first request can reach an existing Worker. For a local startup measurement, run the timing command against a fresh preview before any other requests.

In Cloudflare Workers Logs, filter by `$workers.scriptVersion.id` and group by `$workers.event.request.path`. Compare `$workers.cpuTimeMs` and `$workers.wallTimeMs` for `/.well-known/search` across releases. Match `Agent index loaded` events to invocations by request ID to isolate requests that loaded the manifest or search index. These events contain only the index name and entry count.

## Design

The [style guide](http://localhost:3000/style-guide) covers the Wild Rose palette, type, and writing rules. The [component guide](http://localhost:3000/style-guide/components) has live examples and imports. Both are public, marked noindex, and omitted from the sitemap, search, and navigation.

`src/components/ui` holds the five shadcn/ui components the pages use: button, input, native select, popover, and table. Add another only when a page needs it.

## Updating the content

The site's data comes from the [`src/data`](https://github.com/MHCommunity/mouse.rip/tree/main/src/data) directory.

Run `bun run update:data` to refresh the generated game data. The updater validates the responses before replacing the existing snapshots. The unpublished Sunken City and Bountiful Beanstalk calculators use separate loot snapshots. Refresh those manually with `bun run update:deferred-loot` when working on those models. The generated pages include item contents, drop rates, mouse attraction rates, and map data. The browser fetches live Marketplace prices.

### Catalog coverage

Each data refresh rebuilds [the list of missing sources, contents, and rates](src/data/generated/coverage.csv). Run `bun run report:coverage` to check the local snapshot without contacting the API. Add `--check` to fail on a stale report. Each row identifies one gap, so a single item or mouse can appear more than once. A missing source means we haven’t verified a route.

- [Adventure records](src/data/adventures.json) preserve the area IDs from the game’s adventure feed (`data/from-api/adventure.json` in the API project). Match the game key and numeric item ID before copying the areas. The site only uses this fallback when the item feed returns consecutive array indices and the lengths match. Target mice come from the adventure objectives. Check each target against the mouse catalog.
- [Chest aliases](src/data/chest-aliases.json) pair the game's item ID and name with the [MHCT convertible list](https://mhct.win/searchByItem.php?item_id=all&item_type=convertible). Verify the ID, year, and rarity before adding an alias.
- [Past sources](src/data/past-sources.json) link to announcements and guides. Entries without a link use that item's in-game description. Shop stock and event rewards can change. The optional `related` list links event steps. The `rewards` list identifies documented possibilities when opening data is missing. It never contributes to drop rates or prices.
- The [MHCT archive](https://backups.mhct.win/) supplied the December 15, 2026 samples. [Item sightings](src/data/archive-sightings.json) match both loot ID and name. Across the archive, hunters recorded each of these items in catches of just one mouse species. Counts cover distinct successful hunts with positive loot in the latest year with records. Bonuses can affect those counts.
- [Past bait hunts](src/data/past-bait-hunts.json) show the busiest qualifying area in the most recent year with at least 50 uncharmed hunts. The sample includes misses. The three mice shown have the most recorded attractions. These samples never enter the estimator. M400 skin counts use distinct successful hunts in 2026 for MHCT mouse 160 and loot IDs 1389 and 1390.

### Item icons

The site loads item icons from `i.mouse.rip` by default, even when local copies exist. To preview unpublished icons, run `bun run generate:icons`, then start the dev server with `LOCAL_ITEM_ICONS=1 bun run dev`. Restart with `bun run dev` to switch back to the CDN.

The generator reads the current catalog and writes WebP files to `public/images/items/icons/`, which Git ignores. It never uploads files. With a local copy of the image bucket, use `IMAGES_DIR=../i.mouse.rip bun run generate:icons` to work offline.

The generator fits regular items inside 96 pixels and centers equipment in a transparent 192-pixel square. Equipment portraits reuse that square. Full-size artwork and original trap sprites stay unchanged.

Run `bun run update:images --dry-run` to list missing files. Run `bun run update:images` to generate missing icons and upload them along with other missing images, or `bun run update` to refresh the data first. The uploader uses the rclone remote `imouserip:i-mouse-rip` by default.

The weekly **Update Data** workflow tests the refreshed data, uploads missing artwork, then commits and pushes the catalog. It uses the Actions secrets `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY`. The R2 key needs object read and write access to the `i-mouse-rip` bucket. If an image is unavailable or an upload fails, the workflow stops before committing. Rerun **Update Data** once the problem is resolved. It skips files already in R2.

## Discussion and feedback

Open an issue or pull request, or ask in `#community-tools` on the [MouseHunt Community Discord](https://discord.gg/Z9sxnD5reB/).

## License

This project is licensed under the [MIT License](LICENSE).
