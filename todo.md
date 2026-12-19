# Agent-ready mouse.rip

Each phase gets a focused commit. Verify against local data and a production-mode Cloudflare preview before handoff.

- [x] Build the shared Markdown document format and request handling. Cover direct URLs, negotiation, caching, errors, redirects and alternate links.
- [x] Publish guides, section indexes, a guide bundle, the homepage, API discovery and a MouseHunt skill.
- [x] Generate mouse, item, group, location, region, userscript and reference documents from the public catalog. Check eligibility against the sitemap.
- [x] Share search ranking with the site and publish Markdown and JSON search plus its OpenAPI description.
- [x] Document tools, expose calculation results and share links, register read-only WebMCP tools and add an agents page.
- [x] Set crawler and content policies, add automated checks and verify the built Worker, links, browser navigation and data refresh behavior.

## Verification

- [x] Generate 5,487 Markdown pages from the public sitemap and validate all 5,523 documents and their internal links. Compare the complete set against the local Cloudflare Worker.
- [x] Check negotiation, redirects, cache validators, discovery, search and all 13 calculation examples on Next.js and the Worker.
- [x] Exercise all eight browser tools with a simulated WebMCP host, including navigation and a phone viewport. Check the agents page in light and dark mode.
- [x] Rebuild an isolated snapshot twice. Confirm a change to one mouse description updates only its page and removes an obsolete file.
- [x] Verify the existing remote MCP service responds to a tool listing. Link its setup instructions from the agents page and skill.

## Release notes

The crawler policy allows search and user-directed assistance and declines model training. OpenNext marks Node.js middleware support as experimental. The deploy workflow runs the HTTP checks against production after publishing. This work has only been tested locally against Next.js and the Cloudflare preview, with a separate check of the public API's MCP endpoint.

## Review follow-up

- [x] Share reward and bait selection with item pages, remove duplicates and report missing odds as unknown.
- [x] Cover every map clue and flag closed event areas. Fix vine quantities and catch-rate units. Reject invalid calculator values.
- [x] Restore anchored search results and shared setup page reads. Keep Next.js navigation separate from Markdown.
- [x] Share glossary definitions, preserve guide table separators and add snapshot dates and sources.
- [x] Measure Worker startup and search performance, with monitoring available after deployment.
- [x] Check actual answers and repeat the build, browser, accessibility and Worker checks.

### Review verification

- The production build, lint, formatting, type checks and 612 unit tests passed. All 395 Next.js browser tests passed, including 150 accessibility checks.
- All 5,523 Worker documents matched the generated files byte for byte. All 16 Worker browser tests passed. Chromium with experimental WebMCP enabled registered eight tools and read the estimator document from a shared setup URL.
- An isolated updater check preserved the snapshot date on identical input, advanced it on changed data and left it intact on a repeat run.
- Removing display fields reduced the search index from 2,267,838 to 1,433,411 bytes. All 5,503 records retained the same ranking and response fields. Twenty sample searches returned identical results.
- On a fresh local Worker preview, the first HTML request took 292 ms and the first search took 83 ms. Median times over five repeats were 8.7 ms for HTML, 5.1 ms for Markdown and 14.6 ms for search. These timings include local HTTP overhead. Production CPU, latency and CDN behavior remain to be checked after deployment.
