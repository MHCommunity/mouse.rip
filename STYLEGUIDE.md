# mouse.rip style guide

Build for the hunter who has a minute before the next horn. They might need to know whether to change bait, wait for a season or add five luck. Put the answer where they can see it. Give them a way to check how you got it.

Run `bun run dev` and open [the working guide](http://localhost:3000/field-guide/style-guide). It includes both color schemes, the star SVG, a CSS download, working controls and links to all the experiments. In development, **More → Style guide** opens it from the field guide header.

## Identity

Write **mouse.rip** in lowercase, including the full stop. Call the game **MouseHunt**. Keep the game’s capitalization and punctuation for names such as SUPER|brie+.

- Use [Wordmark](src/components/field-guide/wordmark.tsx) for the star and name together. Give the pair half a star’s width of clear space. The [star](public/favicon.svg) can stand alone as a favicon.
- Keep the mark upright and readable on a quiet background. In the header, the star is about 36px and the type is 1.8rem. Use the component’s smaller mobile sizes when space gets tight.
- Use the game’s own portraits. Use the square version in lists and the large version on a detail page. Keep ears, tails and props in frame. If the art is missing, keep the name and a neutral fallback. Never substitute a generated mouse.
- Use the game’s travel map for geography. Give each marker a readable name and a keyboard action. A list beside the map should answer the same question.
- Use the Gnawnia travel map beside the heading and search on desktop and below them on phones. The [shortcut artwork](src/components/field-guide/tools.ts) uses original game assets from `i.mouse.rip/images/items/large`. Keep the same art in search and the tools directory.

## Voice

Write like a hunter answering another hunter. Lead with the useful detail, keep sentences short and let the names in the game carry the humor.

| Situation                       | Suggested wording                                                    |
| ------------------------------- | -------------------------------------------------------------------- |
| A result changes at a threshold | At 55 luck you’ll reach minluck for Calalilly Mouse and Thorn Mouse. |
| A button applies that change    | Try 55 luck                                                          |
| The rate is unknown             | No attraction data                                                   |
| A filter found nothing          | No matching containers. Try a shorter name.                          |
| A report may be stale           | Last seen in Laboratory, 20 minutes ago                              |

Avoid generic introductions, decorative dots, emoji labels and small headings that repeat the title. Give a quiz or a surprise its own space. Keep the lookup usable without playing.

## Tokens

Borrow the warm paper, dark ink and fine brass trim of the hunting journal. A little plum in links and a pink wash behind a selected row give mouse.rip its own color. Keep location art and power icons in their original colors. In dark mode the paper shifts to aubergine and the links lighten to lilac.

[The token stylesheet](src/components/field-guide/tokens.module.css) is the source of truth. The working guide reads it at build time. Change values there and update the swatch descriptions in [the palette](src/app/field-guide/style-guide/palette.tsx) when adding colors. The downloaded CSS works on a wrapper with class `tokens`. It includes dark, compact and reduced-motion media queries. Load fonts separately.

| Token                                                                                      | Where it belongs                                                                                   |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `--paper`, `--panel`, `--wash`                                                             | Page, raised surface, inset area                                                                   |
| `--ink`, `--muted`                                                                         | Primary text, source notes and secondary labels                                                    |
| `--plum`                                                                                   | Links, focus and active choices. Use `--paper` for text on a plum fill.                            |
| `--blush`, `--brass`                                                                       | Highlighted rows and fine trim. Pair selection color with an edge or check mark.                   |
| `--gold`, `--gold-hover`, `--gold-ink`, `--gold-edge`                                      | One primary action per task. Keep the dark text and edge in both themes.                           |
| `--line`, `--shade`, `--lift`                                                              | Dividers, meter tracks and the short lower edge of a panel                                         |
| `--radius-control`, `--radius-panel`                                                       | Inputs and buttons, then larger groups of related controls                                         |
| `--space-1`, `--space-2`, `--space-3`, `--space-4`, `--space-6`, `--space-8`, `--space-12` | Quarter-rem steps. Start at 0.5rem inside controls, 1rem between rows and 2–3rem between sections. |
| `--page-width`, `--wide-width`, `--column-gap`                                             | Detail pages, home and header, space between columns                                               |
| `--speed`                                                                                  | Short feedback on hover and press. Respect reduced motion.                                         |

### Type and layout

- **Nunito** at weight 900 for the wordmark and short headings. Use `--size-title` for the page and `--size-heading` for sections. Let long names wrap.
- **Geist** for reading and controls. Use `--size-body` for ordinary text and form fields, `--size-note` for context. Align numbers to the right and use tabular figures. Keep the unit beside the value.
- **Geist Mono** for code and token names. The root layout loads both Geist families. [The display font](src/components/field-guide/font.ts) supplies `--field-type`.
- Use a rule to separate rows. Use a panel to group a complete task. At narrow widths, put the control before the answer, keep the answer near the control and offer a jump link for a long detour.

## Building a page

The site layout supplies the theme, font and navigation. The theme maps the existing utility colors to the field guide palette. Standalone experiments can apply the same theme and font on their own wrapper.

```tsx
import { fieldFont } from '@/components/field-guide/font';
import theme from '@/components/field-guide/theme.module.css';
import controls from '@/components/field-guide/controls.module.css';
import { Link } from '@/components/site-link';

export function Example() {
  return (
    <div className={`${theme.theme} ${fieldFont.variable}`}>
      <Link className={controls.cta} href="/field-guide/minlucks">
        Check your luck
      </Link>
    </div>
  );
}
```

| Component                                                                                                        | Use it when                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Navigation](src/app/_home/navigation.tsx) and [Wordmark](src/components/field-guide/wordmark.tsx)               | A new preview needs the shared header, region menu and search. Set the active section.                                                                        |
| [PageHeader](src/components/page-header.tsx)                                                                     | Start a page with its title and game art. For directories, add the total and put search across the row below.                                                 |
| [SearchField](src/components/field-guide/search-field.tsx)                                                       | Filter the current list as the hunter types. Label the search, announce the match count and offer a way to clear the filters.                                 |
| [ItemPicker](src/components/item-picker.tsx)                                                                     | Choose one named item from a long list. Use a native select for about six choices or fewer, or for a sequence of numbers.                                     |
| [CalculatorWorkspace](src/components/field-guide/calculator.tsx)                                                 | Pair inputs with a summary. Pass the main figure with its unit once an estimate exists. Use the same figure for the phone link and a short live announcement. |
| [ChoiceGroup](src/components/field-guide/choice-group.tsx)                                                       | A few mutually exclusive choices fit side by side. Supply a label, options, value and change handler. Keep unrelated settings when a choice changes.          |
| [Primary action](src/components/field-guide/controls.module.css)                                                 | A single action moves the task forward. Use a button for a change on this page and a link for navigation.                                                     |
| [BaitOdds](src/components/field-guide/bait-odds.tsx)                                                             | Comparing cheese in the same place, stage and charm conditions. Pass the rate in hundredths of a percent and the observed hunt count.                         |
| [GameImage](src/components/game-image.tsx) and [image URLs](src/lib/image-urls.ts)                               | Showing game art. Use empty alt text beside the same visible name. Keep a text label when the image carries meaning.                                          |
| [Search controls](src/components/search/search-button.tsx) and [dialog](src/components/search/search-dialog.tsx) | Opening the shared index. Keep keyboard shortcuts, visible focus, typed queries on dismissal and a way out of empty results.                                  |
| [SourceLink](src/components/source-link.tsx)                                                                     | Explaining where a rate came from. Put the credit near the figures.                                                                                           |

## Showing evidence

Keep attraction, catch rate and drops distinct. A minluck guarantees a catch **if the mouse is attracted**. A location’s list can span several stages. A percentage of catches that dropped an item is different from pieces per catch.

- Prefer [the shared attraction selector](src/lib/attraction.ts). Display bait, stage and any required charm. Preserve MHCT hunt counts. Show MH-Tools hunt counts when supplied. A missing count does not mean zero hunts. Do not infer the source from the sample size.
- Put the observed sample beside the estimate. For repeated hunts, say that each hunt is assumed independent with the same odds. A projection cannot turn a near-certainty into a guaranteed catch.
- Show missing data explicitly. Zero or absent minluck values do not establish a guarantee. Keep tied rewards at the same overall rank after filtering.
- For prices and live reports, include a source and date or age. Keep a text or table equivalent for a chart and a useful fallback when a service is down.

## Before adopting an experiment

[Switch between the four homepages](http://localhost:3000/field-guide/experiments) and try the same lookup in each. The Gazette starts from a story, the Observatory from the time of a hunt, and the Cheese Cabinet from available bait. Use the Field Guide as the baseline.

Open each preview’s **Original page** link. Check the same task in both versions, including back navigation, shared links, saved inputs and missing records. The [preview list](src/app/field-guide/previews.ts) describes the question each example explores.

Check the narrowest layout at 320px, then a tablet and desktop. Test both color schemes, keyboard navigation, reduced motion, long names and missing images. Keep every figure readable without relying on color or hovering.

Run `bun run check`, then `bun run build`, then `bun run test:e2e --grep field-guide --workers=3`. The browser checks use fixture data for outside services. Review actual portraits and live responses in the local preview too.

## Directories and detail pages

- Keep Mice, Items, Locations, Tools and Guides in that order across the main menu, home directory and footer. Link regions back to Locations. Put external tools under Other sites.
- Use [ToolCard](src/components/tool-card.tsx) for game art, a named destination and one short description. The [directory grid](src/components/field-guide/directory.module.css) fits three cards across on wide screens and one on phones.
- Put the player's first decision near the top. A mouse page starts with where and how to hunt. An item page shows its stats or where to try the bait, followed by contents, sources and uses. Keep lore and related items below them.
- Use [SectionLinks](src/components/field-guide/section-links.tsx) in reading order on long pages. Only link to sections that actually render. Give each page a breadcrumb, one main heading and a description based on the records it shows.
- Label shop prices as recorded. Separate materials spent from prerequisites, and keep a link back to the listing. Show the quantity per recipe and link to the selected batch calculator.
