# mouse.rip style guide

Build for the hunter who has a minute before the next horn. They might need to know whether to change bait, wait for a season or add five luck. Put the answer where they can see it. Give them a way to check how you got it.

Run `bun run dev`. Open the [style guide](http://localhost:3000/style-guide) for artwork, type, spacing and downloadable colors. Open the [component guide](http://localhost:3000/style-guide/components) to try a control, view its code and follow a link to the matching task on the site.

## Identity

Write **mouse.rip** in lowercase, including the full stop. Call the game **MouseHunt**. Keep the game’s capitalization and punctuation for names such as SUPER|brie+.

- Use [Wordmark](src/components/field-guide/wordmark.tsx) for the star and name together. Give the pair half a star’s width of clear space. The [star](public/favicon.svg) can stand alone as a favicon.
- Keep the mark upright and readable on a quiet background. In the header, the star is about 36px and the type is 1.8rem. Use the component’s smaller mobile sizes when space gets tight.
- Use the game’s own portraits. Use the square version in lists and the large version on a detail page. Keep ears, tails and props in frame. If the art is missing, keep the name and a neutral fallback. Never substitute a generated mouse.
- Use the game’s travel map for geography. Give each marker a readable name and a keyboard action. A list beside the map should answer the same question.
- Use the Gnawnia travel map beside the heading and search on desktop and below them on phones. Use the [page icons](src/components/page-icons.ts) for homepage shortcuts, search results and the tools directory. Use the location’s own thumbnail beside its name in the Locations menu.

## Voice

Write like a hunter answering another hunter. Lead with the useful detail, keep sentences short, and let the names in the game carry the humor.

| Situation                       | Suggested wording                                                |
| ------------------------------- | ---------------------------------------------------------------- |
| A result changes at a threshold | At 55 luck you’ll reach minluck for Glazy Mouse and Thorn Mouse. |
| A button applies that change    | Try 55 luck                                                      |
| The rate is unknown             | No attraction data                                               |
| A filter found nothing          | No matching containers. Try a shorter name.                      |
| A report may be stale           | Last seen in Laboratory, 20 minutes ago                          |

Avoid generic introductions, decorative dots, emoji labels, and small headings that repeat the title. Give a quiz or a surprise its own space. Keep the lookup usable without playing.

Use the serial comma in a list of three or more: “guides, tools, and resources”, “weapon, base, or charm”. A pair takes no comma: “on or off”. Lists the site builds itself use `Intl.ListFormat('en')`, which adds it.

## Tokens

### Current site

Borrow the warm paper, dark ink and fine brass trim of the hunting journal. A little plum in links and a pink wash behind a selected row give mouse.rip its own color. Keep location art and power icons in their original colors. In dark mode the paper shifts to aubergine and the links lighten to lilac.

[The token stylesheet](src/components/field-guide/tokens.module.css) is the source of truth. The working guide reads it at build time. Change values there and update the swatch descriptions in [the palette](src/app/style-guide/palette.tsx) when adding colors. The downloaded CSS works on a wrapper with class `tokens`. It includes dark, compact and reduced-motion media queries. Load fonts separately.

| Token                                                                                      | Where it belongs                                                                                   |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `--paper`, `--panel`, `--wash`                                                             | Page, raised surface, inset area                                                                   |
| `--ink`, `--muted`                                                                         | Primary text, source notes and secondary labels                                                    |
| `--plum`                                                                                   | Links, focus and active choices. Use `--paper` for text on a plum fill.                            |
| `--blush`, `--brass`                                                                       | Highlighted rows and fine trim. Pair selection color with a full outline or check mark.            |
| `--gold`, `--gold-hover`, `--gold-ink`, `--gold-edge`                                      | One primary action per task. Keep the dark text and edge in both themes.                           |
| `--line`, `--shade`, `--lift`                                                              | Dividers, meter tracks and the short lower edge of a panel                                         |
| `--radius-control`, `--radius-panel`                                                       | Inputs and buttons, then larger groups of related controls                                         |
| `--space-1`, `--space-2`, `--space-3`, `--space-4`, `--space-6`, `--space-8`, `--space-12` | Quarter-rem steps. Start at 0.5rem inside controls, 1rem between rows and 2–3rem between sections. |
| `--page-width`, `--wide-width`, `--column-gap`                                             | Detail pages, home and header, space between columns                                               |
| `--speed`                                                                                  | Short feedback on hover and press. Respect reduced motion.                                         |

### Wild Rose preview

[Compare the palettes](http://localhost:3000/style-guide#palette) in Day and Night. Select a sample to change the swatches and the Queso pump. The header download contains the current tokens. **Download Wild Rose** contains both modes of the proposed palette. Apply either file to a `.tokens` wrapper under `<html>`. The system setting applies until the root has `data-theme="light"` or `data-theme="dark"`.

Use [the preview stylesheet](src/app/style-guide/wild-rose.module.css) for Wild Rose colors. Change the Day and Night declarations together. The [token reader](src/app/style-guide/tokens.ts) combines them with the existing layout and motion tokens. [Tailwind 4](src/app/styles.css) maps them to shared utilities. Keep the gold star, game art, power types and rate thresholds intact. Georgia is a heading study. System sans remains the default.

| Role                  | Day                   | Night                 | Utility                              |
| --------------------- | --------------------- | --------------------- | ------------------------------------ |
| Page and text         | `#fff9f6` / `#5c4b43` | `#1a1412` / `#eae0dc` | `bg-background text-foreground`      |
| Fields and menus      | `#ffffff`             | `#241d1a`             | `bg-card`, `bg-popover`              |
| Inset and caption     | `#f3e9e5` / `#78645c` | `#352725` / `#bfa89e` | `bg-muted text-muted-foreground`     |
| Main action and label | `#ca3b63` / `#ffffff` | `#f57498` / `#271015` | `bg-primary text-primary-foreground` |
| Selection and link    | `#ffdee6` / `#a33153` | `#48252f` / `#ffacc1` | `bg-accent text-accent-foreground`   |
| Decorative pink       | `#ef608b`             | `#ef608b`             | `bg-highlight`                       |

Keep the darker rose for readable Day actions. Use `ring-ring` for focus and pair selection color with an outline, check or label. The existing `--muted` holds caption text, while `bg-muted` uses the inset color. The existing `--accent` supplies focus, while `bg-accent` fills a selection.

### Type and layout

- **System sans-serif** at weight 900 for the wordmark and short headings. Use `--size-title` for the page and `--size-heading` for sections. Let long names wrap.
- **System sans-serif** for reading and controls. Use `--size-body` for ordinary text and form fields, `--size-note` for context. Align numbers to the right and use tabular figures. Keep the unit beside the value.
- **System monospace** for code and token names.
- Never use a left-only border or a stripe along the left edge. Separate columns with space.
- Use a rule to separate rows. Use a panel to group a complete task. At narrow widths, put the control before the answer, keep the answer near the control and offer a jump link for a long detour.

## Building a page

The site layout supplies the theme and navigation. The theme maps the existing utility colors to the field guide palette.

```tsx
import theme from '@/components/field-guide/theme.module.css';
import controls from '@/components/field-guide/controls.module.css';
import { Link } from '@/components/site-link';

export function Example() {
  return (
    <div className={theme.theme}>
      <Link className={controls.cta} href="/minlucks">
        Check your luck
      </Link>
    </div>
  );
}
```

| Component                                                                                                        | Use it when                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Navigation](src/app/_home/navigation.tsx) and [Wordmark](src/components/field-guide/wordmark.tsx)               | The site layout supplies the shared header, region menu and search.                                                                                           |
| [PageHeader](src/components/page-header.tsx)                                                                     | Start a page with its title and a colored icon. For directories, add the total and put search across the row below.                                           |
| [SearchField](src/components/field-guide/search-field.tsx)                                                       | Filter the current list as the hunter types. Label the search, announce the match count and offer a way to clear the filters.                                 |
| [ItemPicker](src/components/item-picker.tsx)                                                                     | Choose one named item from a long list. Use a native select for about six choices or fewer, or for a sequence of numbers.                                     |
| [CalculatorWorkspace](src/components/field-guide/calculator.tsx)                                                 | Pair inputs with a summary. Pass the main figure with its unit once an estimate exists. Use the same figure for the phone link and a short live announcement. |
| [ChoiceGroup](src/components/field-guide/choice-group.tsx)                                                       | A few mutually exclusive choices fit side by side. Supply a label, options, value and change handler. Keep unrelated settings when a choice changes.          |
| [Primary action](src/components/field-guide/controls.module.css)                                                 | A single action moves the task forward. Use a button for a change on this page and a link for navigation.                                                     |
| [BaitOdds](src/components/field-guide/bait-odds.tsx)                                                             | Comparing cheese in the same place, stage and charm conditions. Pass the rate in hundredths of a percent and the observed hunt count.                         |
| [GameImage](src/components/game-image.tsx) and [image URLs](src/lib/image-urls.ts)                               | Showing game art. Use empty alt text beside the same visible name. Keep a text label when the image carries meaning.                                          |
| [Search controls](src/components/search/search-button.tsx) and [dialog](src/components/search/search-dialog.tsx) | Opening the shared index. Keep keyboard shortcuts, visible focus, typed queries on dismissal and a way out of empty results.                                  |
| [SourceLink](src/components/source-link.tsx)                                                                     | Explaining where a rate came from. Put the credit near the figures.                                                                                           |

## Choosing a component

Start with the [working examples](src/app/style-guide/components/page.tsx). Each section identifies the current controls or names the shadcn/ui primitives under review. Public pages still use the existing components above. The examples use local state so clearing a form or saving a level leaves a hunter’s setup alone.

- [Actions](http://localhost:3000/style-guide/components#actions) use `Button asChild` with the site `Link` for navigation. Use a plain button for a change and `StartOver` for a reversible reset.
- [Fields](http://localhost:3000/style-guide/components#fields) pair `Label` with `Input` or `NativeSelect`. Start at 44px high with 16px input text. Tie errors to the field and check the picker menu against the surrounding theme.
- [Location selects](http://localhost:3000/style-guide/components#locations) compare the native picker with `Select`. Use the custom list when a second line helps distinguish the options. Keep a single value for both controls.
- [Mouse picker](http://localhost:3000/style-guide/components#picker) combines `Popover` and `Command` for a small, searchable list. The live `ItemPicker` still handles large lists, grouping and lazy loading.
- [Choices](http://localhost:3000/style-guide/components#choices) combine `SearchField` and `ChoiceGroup` for local filters. Keep the typed query when switching power types.
- [Search](http://localhost:3000/style-guide/components#search) opens the existing site dialog. Preserve matching, keyboard selection, Escape and focus return.
- [Map checklist](http://localhost:3000/style-guide/components#checklist) pairs `Checkbox` with a labelled `Progress` bar. Display the count as text and derive the planner link from the remaining clues.
- [Results](http://localhost:3000/style-guide/components#tables) use `Tabs` to switch panels. Put `Table` inside one `ScrollTable` for long comparisons. Give each table a unique label, a solid heading and a sort direction. Keep short lists simple.
- [Hunt details](http://localhost:3000/style-guide/components#details) use `Accordion` when a comparison needs optional supporting data. Let hunters open two stages at once.
- [Setup dialog](http://localhost:3000/style-guide/components#dialog) uses `Dialog` for a short edit. Keep a separate draft, validate it before saving and return focus to the trigger after dismissal.
- [Calculators](http://localhost:3000/style-guide/components#calculators) reuse `CalculatorWorkspace`, `Metrics` and `CatchRateBadge`. Keep the formula and saved state with the calculator.

### Directory filters and subtabs

Start with the [working examples](http://localhost:3000/style-guide/components#filters). [DirectoryFilters](src/components/field-guide/directory-filters.tsx) takes an accessible label, selected value and options with a label, value and optional count. Use `null` for all results. Supply `onChange` for pressed buttons or an `href` on every option for navigation with `aria-current="page"`. Reserve shadcn `Tabs` for switching between separate panels.

During local development, [compare the filter styles on Items](http://localhost:3000/items?type=stat&compare=square). Switch directories in the preview bar to try the same style on Mice, Minlucks, Tools or Userscripts. Square buttons use the same corners, border and inset selected edge as the style picker. [Quiet square](http://localhost:3000/items?type=stat&compare=quiet-square) hides the border and fill until hover, keyboard focus or selection. Both square styles have identical spacing. Pills have a tinted background at rest. Quiet pills only show the fill on hover or selection. Selected pills keep their labels centered and use a tinted background with matching text. [Scrolling pills](http://localhost:3000/items?type=stat&compare=scroll) keeps each group on one line. Scroll with a trackpad, swipe or use the arrows. Item types and groups scroll independently. Exit preview restores the site palette and tabs.

Use [one tab style](src/components/field-guide/directory-filters.module.css) for every directory, including subgroup rows. Only the selected option gets a bottom bar. Hover tints the background and keyboard focus adds an outline. Keep the label free of text underlines in every state. Keep counts and icons beside the label. Power types use their game colors for the hover tint and selected bar.

- **Tools** uses `ToolCategories`. Keep “All tools” first and follow the curated category order. Keep the search when switching categories.
- **Userscripts** uses [UserscriptTagBar](src/components/userscript-tag-bar.tsx). Tags open their own pages. List “All” first, then tags with at least two scripts, by count descending and name A–Z. Counts overlap.
- **Items** uses [ItemFilters](src/components/field-guide/item-filters.tsx). Show types in game order. Count matches after search, tag and tradability filters. Put the selected type’s groups on a second row in inventory order, with “Other” last. Reset only the subgroup when switching type. Keep a selected option visible at zero matches.
- **Mice** uses [PowerFilter](src/components/field-guide/power-filter.tsx). Keep all nine icons and names visible. Press again to clear. Minlucks adds an explicit “All types” with `allLabel`.

Keep filters in the page’s existing state. Preserve deep links, keyboard focus, match announcements and Back behavior. Wrap whole options on small screens and keep a count with its label.

### Changing a shared control

Use [components.json](components.json) for shadcn/ui paths. Keep general controls in [ui](src/components/ui) and hunting behavior in [Field Guide](src/components/field-guide). Reuse [cn](src/lib/utils.ts) for class overrides. In the guide, pass the preview theme to content rendered in a portal so a Night menu can open on a Day page. Review generated changes for extra global styles, new icons, duplicate scroll containers and dark-mode selectors that bypass the footer. Update the matching example, import and status in the same change.

## Data order and display

Use these defaults for new and updated views. [Data order](http://localhost:3000/style-guide#data-order) is the short version. Keep a hunter’s explicit sort or a meaningful game sequence, such as stages in a hunt, when it takes precedence.

| View                                                                      | Field order                                                                                                                                                | Row order                                                                                                                                                                                                               |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Cards](http://localhost:3000/style-guide/components#cards)               | Artwork, linked name, then group and subgroup if needed. A tool gets one line about the task. Omit context already in the heading.                         | Browse by name A–Z. Preserve search relevance, curated tool order and the game’s region and stage order.                                                                                                                |
| [Mouse profile](http://localhost:3000/style-guide/components#power-types) | Power type, effectiveness (%), minluck.                                                                                                                    | Highest positive effectiveness first. Combine types only when both values match. Break ties in power type order.                                                                                                        |
| [Minlucks](http://localhost:3000/style-guide/components#minlucks)         | Portrait, name and group on the left. Power types and their luck threshold on the right.                                                                   | With “All types” selected, list mice A–Z. Within a mouse, group equal positive thresholds, lowest first. Selecting a type limits the list to known thresholds for that type, then sorts by luck ascending and name A–Z. |
| [Rewards](http://localhost:3000/style-guide/components#stats)             | Points, gold, wisdom. Use [MouseRewards](src/components/field-guide/mouse-rewards.tsx) for a compact comparison. Link the overall rank beside each amount. | Rank the selected reward high to low, then by name. Equal values share a rank (1, 1, 3). Rank the full list before filtering.                                                                                           |
| [Trap totals](http://localhost:3000/style-guide/components#stats)         | Weapon, base, charm and active bonuses. Follow with power type, power, luck and attraction bonus (%).                                                      | Keep this order when comparing setups. Use [TrapStats](src/components/trap-stat.tsx) for the totals.                                                                                                                    |
| [Hunt results](http://localhost:3000/style-guide/components#tables)       | Location, stage, cheese, charm, sample and rate. Name the source beside the sample or in the caption. Move shared conditions into the heading.             | Sort comparable rates high to low, then by name. Use raw numbers and put unknowns last in either direction.                                                                                                             |

### Power types and luck

- Use [POWER_TYPES](src/lib/power-types.ts) for filters and ties. The order is Arcane, Draconic, Forgotten, Hydro, Law, Physical, Rift, Shadow, Tactical. Avoid relying on object key order.
- Use [PowerTypeName and PowerTypeSet](src/components/power-type.tsx). Pair the icon with a name. A set of up to three keeps its icons. Longer sets use text. “Any” means all nine share the value. “All but Rift” and “All but Law and Rift” name one or two exceptions. A mouse hit equally by all nine has no special weakness.
- Use `effectivePowerRows` for profiles and `minlucksByValue` for lookup and search. A location may show only the first group, including every type tied for lowest. [MinluckRow](src/components/minluck-row.tsx) and [MinluckLegend](src/components/color-scale-badge.tsx) share the same five bands. Keep the number visible. Reserve the catch-rate colors for catch probabilities.
- In the mouse directory, zero or missing luck means no listed threshold. Omit that type in a lookup. For a missing cell use a dash with an accessible explanation, or “No data” for a whole empty result. Preserve real zeroes in measurements and calculations.

### Comparing rows

- Left-align names and right-align numbers. Use `tabular-nums`, a shared column edge and [formatNumber](src/utils.ts) for counts. Keep units with the number and use a consistent precision for each metric. Include the sort direction on the active header with `aria-sort`.
- Let names wrap. On small screens move a whole set of values below the identity in the same reading order. Keep one link per destination card. Use a labelled scrollable table for comparisons that need their columns.
- Apply [common cheese order](src/lib/cheese-order.ts) before specialist cheeses in directories. For location groups, follow with the largest groups, then the highest attraction rate. List mice inside each group by rate, then name. Keep mice with no data last.
- Choose a recommended hunt with [bestAttractionRow](src/lib/attraction.ts). Use `formatAttractionRate` for attraction in hundredths of a percent. Drop likelihood is already a percentage of catches. Keep hunts, catches and pieces per catch distinct.

## Showing evidence

Keep attraction, catch rate and drops distinct. A minluck guarantees a catch **if the mouse is attracted**. A location’s list can span several stages. A percentage of catches that dropped an item is different from pieces per catch.

- Prefer [the shared attraction selector](src/lib/attraction.ts). Display bait, stage and any required charm. Preserve MHCT hunt counts. Show MH-Tools hunt counts when supplied. A missing count does not mean zero hunts. Do not infer the source from the sample size.
- Put the observed sample beside the estimate. For repeated hunts, say that each hunt is assumed independent with the same odds. A projection cannot turn a near-certainty into a guaranteed catch.
- Show missing data explicitly. Zero or absent minluck values do not establish a guarantee. Keep tied rewards at the same overall rank after filtering.
- For prices and live reports, include a source and date or age. Keep a text or table equivalent for a chart and a useful fallback when a service is down.

## Checking a page

Check back navigation, shared links, saved inputs and missing records.

Check the narrowest layout at 320px, then a tablet and desktop. Test both color schemes, keyboard navigation, reduced motion, long names and missing images. Keep every figure readable without relying on color or hovering.

Run `bun run check`, then `bun run build`, then `bun run test:e2e e2e/field-guide.spec.ts e2e/component-guide.spec.ts e2e/calculators.spec.ts e2e/accessibility.spec.ts --workers=3`. The browser checks use fixture data for outside services. Review actual portraits and live responses in the local preview too.

## Directories and detail pages

- Keep Mice, Items, Locations, Tools and Guides in that order across the main menu, home directory and footer. Link regions back to Locations. Put external tools under Other sites.
- Use [ToolCard](src/components/tool-card.tsx) for a page icon or game art, a named destination and one short description. The [directory grid](src/components/field-guide/directory.module.css) fits three cards across on wide screens and one on phones.
- Put the player's first decision near the top. A mouse page starts with where and how to hunt. An item page shows its stats or where to try the bait, followed by contents, sources and uses. Keep lore and related items below them.
- Use [SectionLinks](src/components/field-guide/section-links.tsx) in reading order on long pages. Only link to sections that actually render. Give each page a breadcrumb, one main heading and a description based on the records it shows.
- Label shop prices as recorded. Separate materials spent from prerequisites, and keep a link back to the listing. Show the quantity per recipe and link to the selected batch calculator.
