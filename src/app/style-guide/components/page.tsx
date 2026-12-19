import type { ReactNode } from 'react';
import { ArrowLeftIcon } from '@heroicons/react/20/solid';
import { Link } from '@/components/site-link';
import { SearchExamples } from '@/components/search/search-button';
import { getMouseBySlug, getMouseAttraction, getMouseDrops } from '@/lib/game-data';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { getLocations } from '@/lib/site-data';
import { formatNumber } from '@/utils';
import { locationMapImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { formatAttractionRate } from '@/lib/attraction';
import { BaitComparison } from '../bait-comparison';
import { gardenBaits } from '../garden-baits';
import { readTokens } from '../tokens';
import guide from '../guide.module.css';
import styles from './components.module.css';
import { Actions, Fields, Minlucks, Pump } from './demos';
import { Preview, PreviewTheme, Snippet } from './preview';
import { LocationSelects, MousePicker } from './pickers';
import { MapChecklist, SetupDialog } from './planning';
import { CardSamples, comparisonMice, StatSamples } from './game-examples';
import { MinluckExamples, PowerExamples } from './power-examples';
import { FilterSamples } from './filter-samples';
import { Results } from './results';

export const metadata = {
  title: 'Component guide',
  robots: { index: false },
  alternates: { canonical: '/style-guide/components' },
};

const sections = {
  cards: 'Cards',
  filters: 'Filters & subtabs',
  'power-types': 'Power types',
  minlucks: 'Minlucks',
  stats: 'Rewards & trap stats',
  actions: 'Actions',
  fields: 'Fields',
  locations: 'Location selects',
  picker: 'Mouse picker',
  choices: 'Choices',
  search: 'Search',
  checklist: 'Map checklist',
  tables: 'Results',
  details: 'Hunt details',
  calculators: 'Calculators',
  dialog: 'Setup dialog',
};

function Example({
  id,
  preview,
  pattern,
  description,
  href,
  link,
  code,
  children,
}: {
  id: keyof typeof sections;
  preview?: string;
  pattern?: boolean;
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
        <span className={styles.status}>
          {preview ? `shadcn/ui preview · ${preview}` : pattern ? 'Field Guide pattern' : 'Current components'}
        </span>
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
  const places = getLocations().flatMap((region) =>
    region.locations
      .filter((place) => ['living-garden', 'seasonal-garden', 'queso-river'].includes(place.id))
      .map((place) => ({ ...place, region: region.name, image: locationMapImageUrl(place.id) })),
  );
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
              description="Compare square buttons, pills and tabs without losing your selections. Try Scrolling pills to keep each group on one line. Swipe or use the arrows to see more."
              href={process.env.NODE_ENV === 'development' ? '/items?type=stat&compare=scroll' : '/tools'}
              link={process.env.NODE_ENV === 'development' ? 'Try on directory pages' : 'Tool directory'}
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
              pattern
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
              pattern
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
              pattern
              description="Keep each amount beside its overall rank. Select a rank to see which mice earn similar rewards. For a setup, name the equipment first, then show power type, power, luck and attraction bonus."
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
              preview="Input, Label, NativeSelect"
              description="Keep a searchable picker for long names. Use a native select for a short list. Try Cluttergrin, enter zero hunts or disable the row to check the field states."
              href="/catch-rate-estimator"
              link="Catch rate estimator"
              code={`import { ItemPicker } from '@/components/item-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';

<>
  <ItemPicker label="Mouse" options={options} value={mouse} onChange={setMouse} />
  <Label htmlFor="hunts">Hunts</Label>
  <Input id="hunts" type="number" min={1} defaultValue={10} />
  <Label htmlFor="power">Power type</Label>
  <NativeSelect id="power"><option>Hydro</option><option>Physical</option></NativeSelect>
</>`}
            >
              <Fields options={mice.map(({ slug, name, image }) => ({ value: slug, name, image }))} />
            </Example>
            <Example
              id="locations"
              preview="Select, NativeSelect"
              href="/locations"
              link="Locations"
              description="Choose a location in either field. A native select keeps the phone’s own controls. The custom list adds the region beside each destination."
              code={`import { NativeSelect } from '@/components/ui/native-select';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

<>
  <NativeSelect aria-label="Location" value={id} onChange={e => setId(e.target.value)}>
    {places.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
  </NativeSelect>
  <Select value={id} onValueChange={setId}>
    <SelectTrigger aria-label="Location with region"><SelectValue>{current.name}</SelectValue></SelectTrigger>
    <SelectContent>
      {places.map(p => <SelectItem key={p.id} value={p.id} textValue={p.name}>
        {p.name} · {p.region}
      </SelectItem>)}
    </SelectContent>
  </Select>
</>`}
            >
              <LocationSelects places={places} />
            </Example>
            <Example
              id="picker"
              preview="Popover, Command"
              href="/mice"
              link="Mouse directory"
              description="Choose a mouse without leaving its profile. Search by name, press Enter to select or Escape to keep the current mouse. This picker uses the four sample mice."
              code={`import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from '@/components/ui/command';

<Popover open={open} onOpenChange={setOpen}>
  <PopoverTrigger asChild><Button variant="outline">Choose mouse</Button></PopoverTrigger>
  <PopoverContent aria-label="Choose a mouse" className="p-0">
    <Command label="Find a mouse">
      <CommandInput placeholder="Search mice" />
      <CommandList>
        <CommandEmpty>No matches. Try a shorter name.</CommandEmpty>
        {mice.map(mouse => <CommandItem key={mouse.id} value={mouse.name}
          onSelect={() => { setSlug(mouse.slug); setOpen(false); }}>
          {mouse.name}
        </CommandItem>)}
      </CommandList>
    </Command>
  </PopoverContent>
</Popover>`}
            >
              <MousePicker mice={mice} />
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
              description="Open the site search with a mouse name, an abbreviation or a query with no matches. Try the arrow keys and Escape. The live search dialog follows the site theme."
              href="/"
              link="Home"
              code={`import { SearchExamples } from '@/components/search/search-button';

<SearchExamples examples={['Glazy', 'CRE', 'no-such-mouse']} />`}
            >
              <SearchExamples className={guide.search} examples={['Glazy', 'CRE', 'no-such-mouse']} />
            </Example>
            <Example
              id="checklist"
              preview="Checkbox, Progress"
              href="/map-planner"
              link="Map planner"
              description="Check off the mice you’ve caught on this sample map. The count and progress bar update together. Open the planner to hunt the remaining mice."
              code={`import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';

<>
  <Progress aria-label="Mice caught" value={caught.length} max={mice.length} />
  {mice.map(mouse => <Label key={mouse.id} htmlFor={mouse.slug}>
    <Checkbox id={mouse.slug} checked={caught.includes(mouse.id)}
      onCheckedChange={checked => toggleCatch(mouse.id, checked)} />
    {mouse.name}
  </Label>)}
</>`}
            >
              <MapChecklist mice={mice} />
            </Example>
            <Example
              id="tables"
              preview="Tabs, Table"
              description="Use tabs for related panels. Sort by rate and expand the loot table. These samples come from MHCT. The loading, empty and error states are simulated."
              href="/mice/glazed"
              link="Glazy Mouse"
              code={`import { ScrollTable } from '@/components/scroll-table';
import { Table, TableBody, TableRow, TableCell, TableHead, TableHeader } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

<Tabs defaultValue="loot">
  <TabsList aria-label="Glazy Mouse">
    <TabsTrigger value="loot">Loot drops</TabsTrigger>
    <TabsTrigger value="attraction">Attraction</TabsTrigger>
  </TabsList>
  <TabsContent value="loot">
    <ScrollTable label="Glazy loot" rows={loot.length}>
      <Table aria-label="Glazy loot">
        <TableHeader><TableRow>
          <TableHead scope="col">Item</TableHead>
          <TableHead scope="col">Rate</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {loot.map(row => <TableRow key={row.name}>
            <TableCell>{row.name}</TableCell><TableCell>{row.display}</TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </ScrollTable>
  </TabsContent>
  <TabsContent value="attraction">{attractionTable}</TabsContent>
</Tabs>`}
            >
              <Results attraction={attraction} loot={loot} />
            </Example>
            <Example
              id="details"
              preview="Accordion"
              href="/mice/bark"
              link="Bark Mouse"
              description="Compare Bark Mouse attraction rates in the Living Garden. Open both stages to see the MHCT hunt counts behind each rate."
              code={`import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';

<Accordion type="multiple">
  {stages.map(({ stage, baits }) => (
    <AccordionItem key={stage} value={stage}>
      <AccordionTrigger>{stage}</AccordionTrigger>
      <AccordionContent>{renderBaits(baits)}</AccordionContent>
    </AccordionItem>
  ))}
</Accordion>`}
            >
              {stages.length ? (
                <Accordion type="multiple" defaultValue={[stages[0].stage]}>
                  {stages.map(({ stage, baits }) => (
                    <AccordionItem key={stage} value={stage}>
                      <AccordionTrigger>{stage}</AccordionTrigger>
                      <AccordionContent>
                        <table aria-label={stage + ' attraction rates'} className={styles.evidence}>
                          <thead>
                            <tr>
                              <th scope="col">Cheese</th>
                              <th scope="col">Hunts</th>
                              <th scope="col">Rate</th>
                            </tr>
                          </thead>
                          <tbody>
                            {baits.map((bait) => (
                              <tr key={bait.cheese}>
                                <td>{bait.cheese.replace(/ Cheese$/, '')}</td>
                                <td>{formatNumber(bait.hunts)}</td>
                                <td>{formatAttractionRate(bait.rate)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              ) : (
                <p>No comparable bait samples.</p>
              )}
            </Example>
            <Example
              id="calculators"
              preview="NativeSelect, Button"
              description="Keep the main result and its unit together. Save a level, change it and load the saved level. Catch-rate badges change at 40% and 80%."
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
            <Example
              id="dialog"
              preview="Dialog"
              href="/catch-rate-estimator"
              link="Catch rate estimator"
              description="Use a dialog for a short edit. Rename this sample setup, cancel a change or try a blank name. Nothing is written to your saved setups."
              code={`import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

<Dialog open={open} onOpenChange={setOpen}>
  <DialogTrigger asChild><Button variant="outline">Rename setup</Button></DialogTrigger>
  <DialogContent>
    <DialogTitle>Rename setup</DialogTitle>
    <DialogDescription>Choose a name for this setup.</DialogDescription>
    <form onSubmit={saveName}>
      <Label htmlFor="setup-name">Setup name</Label>
      <Input id="setup-name" name="name" defaultValue={name} required />
      <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
      <Button type="submit">Save name</Button>
    </form>
  </DialogContent>
</Dialog>`}
            >
              <SetupDialog />
            </Example>
          </article>
        </div>
      </PreviewTheme>
    </div>
  );
}
