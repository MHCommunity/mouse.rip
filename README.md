# MouseHunt Guides, Tools, and Resources - [mouse.rip](https://mouse.rip)

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](https://choosealicense.com/licenses/mit/)
[![Build Status](https://github.com/MHCommunity/mouse.rip/actions/workflows/lint.yml/badge.svg)](https://github.com/MHCommunity/mouse.rip/actions/workflows/lint.yml)
[![Discord](https://img.shields.io/badge/mousehunt-discord-blue)](https://discord.gg/mousehunt)

## About

Hunters use [mouse.rip](https://mouse.rip) to look up mice and items, compare traps, and plan hunts.

## Getting started

Clone the project.

```bash
  git clone https://github.com/MHCommunity/mouse.rip.git mouse-rip
```

Open the project directory.

```bash
  cd mouse-rip
```

Install the dependencies with [Bun](https://bun.sh/).

```bash
  bun install
```

Start the development server.

```bash
  bun run dev
```

The site runs at `http://localhost:3000` and reloads when you make changes.

Run the linters, formatting checks, TypeScript checks, and unit tests.

```bash
  bun run check
```

Use `bun run format` to apply formatting and `bun run build` to verify production page generation.

For custom social cards on mouse, item, group, location, and tool pages, set `OG_CARD_SECRET` to the same long random string at build time and in the deployed Worker. If you deploy from your own machine, `.env.local` covers both. The `/og/card` route only draws cards for signed links. Without a secret, production pages use the site-wide card and `bun run dev` signs links with a development key.

## Field guide design

The [style guide](STYLEGUIDE.md) covers branding, shared components and how to present hunting data. Run the development server and open the [interactive guide](http://localhost:3000/field-guide/style-guide) to try the components, download the tokens and compare page designs.

## Updating the content

The site's data comes from the [`src/data`](https://github.com/MHCommunity/mouse.rip/tree/main/src/data) directory.

Run `bun run update:data` to refresh the generated game data. The updater validates the responses before replacing the existing snapshots. The generated pages include item contents, drop rates, mouse attraction rates, and map data. The browser fetches live Marketplace prices.

### Catalog coverage

Each data refresh rebuilds [the list of missing sources, contents and rates](src/data/generated/coverage.csv). Run `bun run report:coverage` to check the local snapshot without contacting the API. Add `--check` to fail on a stale report. Each row identifies one gap, so a single item or mouse can appear more than once. A missing source means we haven’t verified a route.

- [Adventure records](src/data/adventures.json) preserve the area IDs from the game’s adventure feed (`data/from-api/adventure.json` in the API project). Match the game key and numeric item ID before copying the areas. The site only uses this fallback when the item feed returns consecutive array indices and the lengths match. Target mice come from the adventure objectives. Check each target against the mouse catalog.
- [Chest aliases](src/data/chest-aliases.json) pair the game's item ID and name with the [MHCT convertible list](https://mhct.win/searchByItem.php?item_id=all&item_type=convertible). Verify the ID, year and rarity before adding an alias.
- [Past sources](src/data/past-sources.json) link to announcements and guides. Entries without a link use that item's in-game description. Shop stock and event rewards can change. The optional `related` list links event steps. The `rewards` list identifies documented possibilities when opening data is missing. It never contributes to drop rates or prices.
- The [MHCT archive](https://backups.mhct.win/) supplied the December 15, 2026 samples. [Item sightings](src/data/archive-sightings.json) match both loot ID and name. Each item was associated with one mouse across the archive. Counts cover distinct successful hunts with positive loot in the latest year with records. Bonuses can affect those counts.
- [Past bait hunts](src/data/past-bait-hunts.json) show the busiest qualifying area in the most recent year with at least 50 uncharmed hunts. The sample includes misses. The three mice shown have the most recorded attractions. These samples never enter the estimator. M400 skin counts use distinct successful hunts in 2026 for MHCT mouse 160 and loot IDs 1389 and 1390.
- The [availability index](scripts/item-availability.js) separates year-round shops from events. Limited edition comes from the game. Retired covers documented past map editions and vintage crafting items. A seasonal item can also be limited edition.

### Item icons

Run `bun run generate:icons` before starting the site to preview the resized artwork locally. It reads the current catalog and writes WebP files to `public/images/items/icons/`, which Git ignores. It never uploads files. With a local copy of the image bucket, use `IMAGES_DIR=../i.mouse.rip bun run generate:icons` to work offline. Restart the dev server or rebuild after generating icons for the first time.

The generator fits regular items inside 96 pixels and centers equipment in a transparent 192-pixel square. Equipment portraits reuse that square. Full-size artwork and original trap sprites stay unchanged.

Builds without a local icon directory use the same paths on `i.mouse.rip`. Run `bun run update:images --dry-run` to list missing files. Run `bun run update:images` to generate missing icons and upload them along with other missing images, or `bun run update` to refresh the data first. The uploader uses the rclone remote `imouserip:i-mouse-rip` by default.

The weekly **Update Data** workflow tests the refreshed data, uploads missing artwork, then commits and pushes the catalog. It uses the Actions secrets `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`. The R2 key needs object read and write access to the `i-mouse-rip` bucket. If an image is unavailable or an upload fails, the workflow stops before committing. Rerun **Update Data** once the problem is resolved. It skips files already in R2.

## Discussion and feedback

To suggest a change, open an issue or a pull request. For questions, or if you'd rather not use GitHub, ask in the `#community-tools` channel on the [MouseHunt Community Discord](https://discord.gg/Z9sxnD5reB/) server.

## License

This project is licensed under the [MIT License](https://choosealicense.com/licenses/mit/).
