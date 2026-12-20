import { unindexedPageMetadata } from '@/seo';
import type { ReactNode } from 'react';
import { ArrowLeftIcon } from '@heroicons/react/20/solid';
import { Link } from '@/components/site-link';
import { SearchExamples } from '@/components/search/search-button';
import { getMouseBySlug, getMouseAttraction, getMouseDrops } from '@/lib/game-data';
import { mouseImageUrl } from '@/lib/image-urls';
import { formatAttractionRate } from '@/lib/attraction';
import { BaitComparison } from '../bait-comparison';
import { gardenBaits } from '../garden-baits';
import { readTokens } from '../tokens';
import guide from '../guide.module.css';
import styles from './components.module.css';
import { Actions, Fields, Minlucks, Pump } from './demos';
import { Preview, PreviewTheme, Snippet } from './preview';
import { CardSamples, comparisonMice, StatSamples } from './game-examples';
import { MinluckExamples, PowerExamples } from './power-examples';
import { FilterSamples } from './filter-samples';
import { Results } from './results';

export const metadata = unindexedPageMetadata({
  title: 'Component guide',
  description: 'Each mouse.rip component in its states, with notes on when to use it.',
  path: '/style-guide/components',
});

const sections = {
  cards: 'Cards',
  filters: 'Filters & subtabs',
  'power-types': 'Power types',
  minlucks: 'Minlucks',
  stats: 'Rewards & trap stats',
  actions: 'Actions',
  fields: 'Fields',
  choices: 'Choices',
  search: 'Search',
  tables: 'Results',
  calculators: 'Calculators',
};

function Example({
  id,
  preview,
  description,
  href,
  link,
  code,
  children,
}: {
  id: keyof typeof sections;
  /** The src/components/ui components the example shows. */
  preview?: string;
  description: string;
  href: string;
  link: string;
  code: string;
  children: ReactNode;
}) {
  return (
    <section id={id}>
      <div className={guide.bar}>
        <h2>{sections[id]}</h2>
        {preview && <span className={styles.status}>ui · {preview}</span>}
      </div>
      <p>{description}</p>
      {id === 'search' ? children : <Preview>{children}</Preview>}
      <div className={styles.foot}>
        <Snippet code={code} />
        <Link href={href}>{link} →</Link>
      </div>
    </section>
  );
}

export default function Components() {
  const { wild } = readTokens();
  const samples = comparisonMice();
  const mice = ['alchemist', 'bark', 'glazed', 'cluttergrin-the-commodore-of-curiosities'].flatMap((slug) => {
    const mouse = getMouseBySlug(slug);
    return mouse
      ? [
          {
            id: mouse.id,
            slug,
            name: mouse.name,
            image: mouseImageUrl(slug, 'card'),
            minlucks: mouse.minlucks,
          },
        ]
      : [];
  });
  const bark = getMouseBySlug('bark');
  const stages = bark ? gardenBaits(getMouseAttraction(bark.id)) : [];
  const glazy = getMouseBySlug('glazed');
  const attraction = glazy
    ? getMouseAttraction(glazy.id)
        .filter((row) => !row.charm && !row.inferredFromCharm && row.cheese === 'Glazed Pecan Pecorino Cheese')
        .map((row) => ({
          name: row.stage ? `${row.location} · ${row.stage}` : row.location,
          count: row.total_hunts,
          rate: row.rate,
          display: formatAttractionRate(row.rate),
        }))
    : [];
  const loot = glazy
    ? getMouseDrops(glazy.id)
        .slice(0, 12)
        .map((row) => ({
          name: row.name,
          count: row.catches,
          rate: row.drop_likelihood,
          display: `${row.drop_likelihood}%`,
        }))
    : [];
  return (
    <div className={guide.guide}>
      <header className={guide.masthead}>
        <h1>Component guide</h1>
        <div>
          <Link href="/style-guide">
            <ArrowLeftIcon width={16} /> Style guide
          </Link>
          <Link href="/style-guide#data-order">Data order</Link>
          <Link href="/style-guide#palette">Color tokens</Link>
        </div>
      </header>
      <PreviewTheme aliases={wild.aliases} light={wild.light} dark={wild.dark}>
        <div className={guide.book}>
          <nav className={styles.contents} aria-label="Component guide sections">
            {Object.entries(sections).map(([id, label]) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>
          <article>
            <Example
              id="cards"
              description="Give a tool one line about what it does. Include the subgroup when browsing a directory. When the heading already gives the group, a portrait and name are enough."
              href="/tools"
              link="All tools"
              code={`import { ToolCard } from '@/components/tool-card';
import { MouseGrid, RelatedMouseCard } from '@/components/mouse-grid';
import { toolArt } from '@/components/field-guide/tools';

<>
  <ToolCard href="/map-planner" title="Map planner"
    image={toolArt['map-planner']} description="Find mice you can hunt together." />
  <MouseGrid mice={mice} />
  <ul>{related.map(mouse => (
    <li key={mouse.id}><RelatedMouseCard mouse={mouse} /></li>
  ))}</ul>
</>`}
            >
              <CardSamples />
            </Example>
            <Example
              id="filters"
              description="Compare square buttons, pills, and tabs without losing your selections. Try Scrolling pills to keep each group on one line. Swipe or use the arrows to see more."
              href="/tools"
              link="Tool directory"
              code={`import { DirectoryFilters, ToolCategories } from '@/components/field-guide/directory-filters';
import { ItemFilters } from '@/components/field-guide/item-filters';
import { PowerFilter } from '@/components/field-guide/power-filter';
import { UserscriptTagBar } from '@/components/userscript-tag-bar';

<>
  <ToolCategories groups={groups} value={category} onChange={setCategory} />
  <UserscriptTagBar scripts={scripts} current="ui" />
  <ItemFilters order={order} counts={counts} active={type}
    onType={next => { setType(next); setSub(null); }}
    subCounts={subCounts} sub={sub} onSub={setSub} />
  <PowerFilter value={power} onChange={setPower} />
  <DirectoryFilters label="Availability"
    value={availability} onChange={setAvailability}
    options={[{ value: null, label: 'All' }, { value: 'tradable', label: 'Tradable', count }]} />
</>`}
            >
              <FilterSamples />
            </Example>
            <Example
              id="power-types"
              description="Each link finds mice weak to that type. In a profile, put the most effective type first. Combine types only when effectiveness and minluck both match. Try Glazy Mouse to see all nine share a row."
              href="/reference/power-types"
              link="Power type reference"
              code={`import { PowerTypeName, PowerTypeSet } from '@/components/power-type';
import { effectivePowerRows } from '@/lib/power-types';

const rows = effectivePowerRows(mouse.effectivenesses, mouse.minlucks);

<>
  <PowerTypeName type="hydro" />
  <table><tbody>{rows.map(row => (
    <tr key={row.types.join('-')}>
      <th scope="row"><PowerTypeSet types={row.types} /></th>
      <td>{row.effectiveness}%</td>
      <td>{row.minluck > 0 ? row.minluck : '—'}</td>
    </tr>
  ))}</tbody></table>
</>`}
            >
              <PowerExamples mice={samples} />
            </Example>
            <Example
              id="minlucks"
              description="A minluck guarantees a catch if you attract the mouse. Read each mouse’s thresholds from lowest to highest. Choose one power type to compare mice by the luck you need."
              href="/minlucks"
              link="All minlucks"
              code={`import { MinluckLegend } from '@/components/color-scale-badge';
import { MinluckRow } from '@/components/minluck-row';
import { miceForPower } from '@/lib/power-types';

<>
  <MinluckLegend />
  <ul>{miceForPower(mice, power).map(mouse => (
    <MinluckRow key={mouse.id} mouse={mouse} power={power} />
  ))}</ul>
</>`}
            >
              <MinluckExamples mice={samples} />
            </Example>
            <Example
              id="stats"
              description="Keep each amount beside its overall rank. Select a rank to see which mice earn similar rewards. For a setup, name the equipment first, then show power type, power, luck, and attraction bonus."
              href="/mice/rankings"
              link="Mouse rankings"
              code={`import { MouseRewards } from '@/components/field-guide/mouse-rewards';
import { TrapStats } from '@/components/trap-stat';
import { getMouseRanks } from '@/lib/game-data';

const ranks = getMouseRanks(mouse.id);

<>
  {ranks && <MouseRewards mouse={mouse} ranks={ranks} />}
  <TrapStats trap={trap} />
</>`}
            >
              <StatSamples />
            </Example>
            <Example
              id="actions"
              preview="Button"
              description="Use a link to open another page. Use a button to change the setup here. Copy the luck setting or clear it and try Undo."
              href="/minlucks"
              link="Minlucks"
              code={`import { Button } from '@/components/ui/button';
import { Link } from '@/components/site-link';
import { StartOver } from '@/components/field-guide/start-over';

<>
  <Button asChild><Link href="/minlucks">Check your luck</Link></Button>
  <StartOver value={luck} empty={!luck} plan={{ luck }}
    onClear={() => setLuck(0)} onRestore={setLuck} />
</>`}
            >
              <Actions />
            </Example>
            <Example
              id="fields"
              preview="Input, NativeSelect"
              description="Keep a searchable picker for long names. Use a native select for a short list. Try Cluttergrin, enter zero hunts, or disable the row to check the field states."
              href="/catch-rate-estimator"
              link="Catch rate estimator"
              code={`import { ItemPicker } from '@/components/item-picker';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

<>
  <ItemPicker label="Mouse" options={options} value={mouse} onChange={setMouse} />
  <label htmlFor="hunts">Hunts</label>
  <Input id="hunts" type="number" min={1} defaultValue={10} />
  <label htmlFor="power">Power type</label>
  <NativeSelect id="power"><option>Hydro</option><option>Physical</option></NativeSelect>
</>`}
            >
              <Fields options={mice.map(({ slug, name, image }) => ({ value: slug, name, image }))} />
            </Example>
            <Example
              id="choices"
              description="Use pressed buttons when a choice updates the same answer. Change the power type without losing your filter, or change the Living Garden stage without resetting the number of hunts."
              href="/mice/bark"
              link="Bark Mouse"
              code={`import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { SearchField } from '@/components/field-guide/search-field';

<>
  <SearchField aria-label="Filter sample mice" value={query}
    onChange={event => setQuery(event.target.value)} />
  <ChoiceGroup label="Power type" value={power} onChange={setPower}
    options={[{ label: 'Hydro', value: 'hydro' }, { label: 'Physical', value: 'physical' }]} />
</>`}
            >
              <h3>Minlucks</h3>
              <Minlucks mice={mice} />
              <h3 className={styles.subheading}>Bark Mouse · Living Garden</h3>
              <BaitComparison stages={stages} />
            </Example>
            <Example
              id="search"
              description="Open the site search with a mouse name, an abbreviation, or a query with no matches. Try the arrow keys and Escape. The live search dialog follows the site theme."
              href="/"
              link="Home"
              code={`import { SearchExamples } from '@/components/search/search-button';

<SearchExamples examples={['Glazy', 'CRE', 'no-such-mouse']} />`}
            >
              <SearchExamples className={guide.search} examples={['Glazy', 'CRE', 'no-such-mouse']} />
            </Example>
            <Example
              id="tables"
              preview="Table"
              description="Use pressed buttons to switch between related tables. Sort by rate and expand the loot table. These samples come from MHCT. The loading, empty, and error states are simulated."
              href="/mice/glazed"
              link="Glazy Mouse"
              code={`import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { ScrollTable } from '@/components/scroll-table';
import { Table, TableBody, TableRow, TableCell, TableHead, TableHeader } from '@/components/ui/table';

<>
  <ChoiceGroup label="Glazy Mouse samples" value={view} onChange={setView}
    options={[{ label: 'Attraction', value: 'attraction' }, { label: 'Loot drops', value: 'loot' }]} />
  <ScrollTable label="Glazy loot" rows={rows.length}>
    <Table aria-label="Glazy loot">
      <TableHeader><TableRow>
        <TableHead scope="col">Item</TableHead>
        <TableHead scope="col">Rate</TableHead>
      </TableRow></TableHeader>
      <TableBody>
        {rows.map(row => <TableRow key={row.name}>
          <TableCell>{row.name}</TableCell><TableCell>{row.display}</TableCell>
        </TableRow>)}
      </TableBody>
    </Table>
  </ScrollTable>
</>`}
            >
              <Results attraction={attraction} loot={loot} />
            </Example>
            <Example
              id="calculators"
              preview="NativeSelect, Button"
              description="Keep the main result and its unit together. Save a level, change it, and load the saved level. Catch-rate badges change at 40% and 80%."
              href="/queso-pump-calculator"
              link="Queso pump calculator"
              code={`import { CalculatorWorkspace, Metrics, CatchRateBadge } from '@/components/field-guide/calculator';

<>
  <CalculatorWorkspace title="Queso River" location="queso-river"
    figure={\`\${amount} per catch\`}
    summary={<Metrics items={[[ 'Bland Queso per catch', amount ]]} />}>
    {fields}
  </CalculatorWorkspace>
  <CatchRateBadge rate={0.8} />
</>`}
            >
              <Pump />
            </Example>
          </article>
        </div>
      </PreviewTheme>
    </div>
  );
}
