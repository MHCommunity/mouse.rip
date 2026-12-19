# Wild Rose and shadcn/ui implementation plan

Wild Rose is the chosen palette. Start with the [style guide](STYLEGUIDE.md) and a working component guide. The first milestone is a developer being able to choose a control, try it in both themes and copy the right import. Keep the rest of the site visually unchanged until that works.

Both guides are implemented. [Compare the palettes](http://localhost:3000/style-guide#palette) and [try the components](http://localhost:3000/style-guide/components). The guide has 16 examples, including 13 shadcn/ui primitives and [shared directory filters](STYLEGUIDE.md#directory-filters-and-subtabs). [Data order](STYLEGUIDE.md#data-order-and-display) covers field order, grouping, ties and alignment. The live search and item picker still use Headless UI. Browser interaction checks and a visual review are pending before site rollout.

## 1. Update the style guide and add the component guide

- [x] Keep [STYLEGUIDE.md](STYLEGUIDE.md) as the contributor reference. Document the palette, how to choose a component, where to change shared styles and how to test a change. Link both guides from the README.
- [x] Keep [`/style-guide`](src/app/style-guide/page.tsx) for identity, artwork, type, spacing, color, motion and presenting hunt data. Preserve the existing `#components` anchor, Bark Mouse comparison, Glazy search, Queso pump, copy buttons and downloads. Link to the detailed examples from there.
- [x] Add `/style-guide/components` for working examples. Give each example a stable anchor, a short import and usage example, advice on when to use it, and a link to a real page. Mark examples as current, proposed or being retired. Start with the existing components. Replace examples in place as the shared implementations change.
- [x] Keep both routes unindexed and outside the sitemap. Update [route coverage](tests/links.test.ts), [page fixtures](e2e/pages.ts) and [noindex checks](e2e/pages.spec.ts). Keep examples on the server where possible and load interactive demos only on the guide routes.

### First examples

| Section                | Working example                                                                    | What to check                                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Filters and subtabs    | Tools categories, userscript tag pages, item types and groups, mouse weaknesses    | Preserve native navigation and pressed states. Check counts, wrapping and dependent resets.                |
| Cards                  | Tool, directory and related mouse cards                                            | Keep shared context in the heading and give each card one destination.                                     |
| Power types            | Weakness links and a mouse profile                                                 | Group only matching effectiveness and minluck pairs.                                                       |
| Minlucks               | Filter by type and compare thresholds                                              | Show ties together, from the lowest known value up.                                                        |
| Rewards and trap stats | Alchemist Mouse and Oasis Water Node Trap                                          | Check field order, units and overall ranks.                                                                |
| Actions                | Check your luck, Copy setup link, Start over and Undo                              | Links navigate, buttons act, feedback is announced.                                                        |
| Fields                 | SearchField, number input, native select and ItemPicker in one calculator row      | Labels, heights, focus, disabled controls, invalid input and long names line up.                           |
| Choices                | Living Garden stage, power type filters and a tabbed result                        | Use pressed buttons for filters, a select for short lists and tabs for switching panels.                   |
| Search                 | Glazy, CRE and an unmatched query                                                  | Preserve keyboard selection, Escape, the typed query, focus return and useful empty states.                |
| Results                | Glazy attraction and loot with real samples, a long ScrollTable and a Minlucks row | Show sorting, missing values, loading, retry, sticky headings, skip and expand. Keep lists where they fit. |
| Calculators            | Queso pump, catch-rate badges and saved setup actions                              | Keep values, units, thresholds, mobile result link and announcements together.                             |

Use production components with small data samples. Keep demo changes local so trying a reset or save never alters a hunter's actual setup.

## 2. Preview Wild Rose inside the guides

Keep Wild Rose in [the preview stylesheet](src/app/style-guide/wild-rose.module.css) until rollout. [The current tokens](src/components/field-guide/tokens.module.css) still supply the shared measurements. Show the current and proposed themes side by side, with Day and Night independent of the footer setting. These are the chosen mockup values.

| Role                           | Day       | Night     | Tailwind utility                      |
| ------------------------------ | --------- | --------- | ------------------------------------- |
| Page                           | `#fff9f6` | `#1a1412` | `bg-background`                       |
| Text                           | `#5c4b43` | `#eae0dc` | `text-foreground`                     |
| Card, menu and input           | `#ffffff` | `#241d1a` | `bg-card`, `bg-popover`               |
| Inset surface                  | `#f3e9e5` | `#352725` | `bg-muted`                            |
| Map backdrop and table heading | `#faf2ef` | `#2d2421` | `bg-secondary`                        |
| Secondary text                 | `#78645c` | `#bfa89e` | `text-muted-foreground`               |
| Divider                        | `#e7d9d3` | `#483734` | `border-border`                       |
| Pink detail                    | `#ef608b` | `#ef608b` | `bg-highlight`                        |
| Primary button                 | `#ca3b63` | `#f57498` | `bg-primary`                          |
| Button text                    | `#ffffff` | `#271015` | `text-primary-foreground`             |
| Selected row                   | `#ffdee6` | `#48252f` | `bg-accent`                           |
| Link, selected text and focus  | `#a33153` | `#ffacc1` | `text-accent-foreground`, `ring-ring` |

- [ ] Update the guide's token reader and [swatch labels](src/app/style-guide/palette.tsx) together. Identify palette and mode explicitly. Keep aliases out of the measurement list. Check that copied values and downloaded CSS match the preview, including both dark paths. Update the [download test](e2e/field-guide.spec.ts) to verify the exported styles in a plain document as well as the file contents.
- [x] Map roles through [Tailwind's existing theme](src/app/styles.css). Today `--muted` is text and `--accent` supplies focus. Map `--color-muted` to the inset and `--color-accent` to the selection fill. Keep old names working through [the Field Guide theme](src/components/field-guide/theme.module.css) while migrating consumers.
- [ ] Keep System, Light and Dark, the saved preference and first paint behavior. Give menus and dialogs rendered outside the page wrapper the right tokens. Test a Night menu inside a Day page. Check the exported CSS in a plain wrapper because CSS Modules selectors need processing outside Next.
- [ ] Choose field outlines, hover, disabled, error and status colors against real surfaces. Day button text measures 4.86:1. Pink on the Day inset measures 2.62:1, so keep a visible label and use stronger contrast for meaningful marks. Preserve the gold star, game artwork, power types and catch-rate meanings.
- [ ] Review Georgia headings from the mockup alongside the current headings. Treat typography as a separate decision. Keep the wordmark, reading text and numeric alignment stable.

## 3. Add shadcn/ui to the component guide

- [x] Use Bun, Tailwind 4 and the Radix-based components tried in the prototype. Point [components.json](https://ui.shadcn.com/docs/components-json) at `src/app/styles.css`, `@/components/ui` and a shared `cn` helper. Enable [CSS variables](https://ui.shadcn.com/docs/theming) and map utilities to the Field Guide tokens. Review generated changes before accepting them. Preserve the existing dark variant and base styles.
- [x] Preview Button, Input, Label, NativeSelect, Table, Tabs, Select, Popover, Command, Dialog, Checkbox, Progress and Accordion in the guide. Keep generic primitives in `src/components/ui` and game behavior in existing Field Guide components. Keep data loading, filtering, sorting and URL state in their current owners.
- [ ] Demonstrate a shared field height and focus style with the existing picker beside the new controls. Start at 44px for regular fields, matching SearchField. Test long names and 16px mobile input text. Check existing global form selectors for conflicts.
- [ ] Use one scroll container per table. Preserve [ScrollTable](src/components/scroll-table.tsx) keyboard access and expansion. Compare the custom select with a native control on a phone before changing level selectors.

**First review point.** Both guides work at 320px, tablet and desktop widths with keyboard, touch and reduced motion. Menus, dialogs, fields and tables work in both themes. A production build shows no guide-only scripts on public pages.

## 4. Roll out in focused changes

1. **Theme and home.** Promote the tested tokens to the site. Align root, wrapper, browser theme colors and manifest. Replace hard-coded gold bevels, old search colors and dark overrides. Check navigation, footer, map, timers, tool rows and focus. Keep the mockup's simplified navigation and sample timers out of production.
2. **Minlucks.** Pilot shared search, clear and filter controls. Preserve the mouse list, all power types, legend, live count, pagination and `q` and `power` links. The prototype's eleven mice and single power type were illustrative.
3. **Mouse Attraction and Glazy.** Apply the shared fields to [hunt data](src/app/hunt-data/results.tsx). Preserve the responsive `RateList` for attraction and loot, including uncertainty and small-sample notes. Pilot Table in the [mouse profile](src/app/mice/[slug]/mouse-data.tsx) inside ScrollTable. Check every affected lookup for exact samples, stages, charms, sorting, links and missing-data states. Treat carrying a charm across routes as a separate behavior change.
4. **Search and item pickers.** Test each replacement independently. Keep Headless UI in place until the candidate passes grouping, aliases, lazy loading, rapid typing and Enter, Escape, focus return, screen reader and repeated pointer selection checks. Exercise the previously unreliable picker clicks under load. Keep the existing search ranking.
5. **Calculators and remaining pages.** Move shared forms, actions and result patterns in small groups. Verify saved setups, shared links, Back, reset and Undo. Remove old color aliases and dependencies only after checking all callers. Update the guides in each change.

## Verification and rollback

- [ ] Record the baseline before changing shared styles. Capture the same pages and states after each change. Check contrast, long names, missing images, empty results, layout shifts and client bundle changes.
- [ ] Run `bun run check` and `bun run build`. Start browser coverage with `bun run test:e2e e2e/field-guide.spec.ts e2e/component-guide.spec.ts e2e/calculators.spec.ts e2e/accessibility.spec.ts --workers=3`. Add the affected feature suites as each area moves. Run the full suite and `bun run cf:build` before release.
- [ ] Keep the guide, token activation and each feature migration independently revertible. If a control regresses, restore its previous implementation while keeping the palette and other verified components.
