'use client';
import { Input } from '@/components/ui/input';
import { useResultFocus } from '@/lib/use-result-focus';
import { NativeSelect } from '@/components/ui/native-select';
import { useSearchParams } from 'next/navigation';
import { SearchField } from '@/components/field-guide/search-field';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { itemImageUrl } from '@/lib/image-urls';
import { findRecipes, materials, itemPath, type Branch, type Recipe } from '@/lib/crafting';
import { formatCount, formatNumber } from '@/utils';
import styles from './reference.module.css';

type Choose = (type: string, recipe: string) => void;

function Ingredients({ tree, choose, depth = 0 }: { tree: Branch[]; choose: Choose; depth?: number }) {
  return (
    <ul className={styles.tree}>
      {tree.map(({ part, recipe, choices, batches, children }) => (
        <li key={part.type}>
          <div className={styles.branch} style={{ paddingInlineStart: Math.min(depth, 3) * 14 }}>
            <Link href={itemPath(part.type)}>
              <GameImage src={itemImageUrl(part.type)} width={28} height={28} />
              {part.name}
            </Link>
            <b>× {formatNumber(part.quantity)}</b>
            {choices.length === 1 && (
              <button
                type="button"
                aria-label={`${recipe ? 'Use as is' : 'Craft it'} (${part.name})`}
                onClick={() => choose(part.type, recipe ? '' : choices[0].type)}
              >
                {recipe ? 'Use as is' : 'Craft it'}
              </button>
            )}
            {choices.length > 1 && (
              <NativeSelect
                aria-label={`Recipe for ${part.name}`}
                value={recipe?.type ?? ''}
                onChange={(e) => choose(part.type, e.target.value)}
              >
                <option value="">Use as is</option>
                {choices.map((r) => (
                  <option key={r.type} value={r.type}>
                    {r.name}
                  </option>
                ))}
              </NativeSelect>
            )}
            {recipe && (
              <small>
                {batches
                  ? `${formatCount(batches, 'batch', 'batches')} · ${formatNumber(batches * recipe.quantity)} made`
                  : 'Use the extra from an earlier batch.'}
              </small>
            )}
          </div>
          {!!children.length && <Ingredients tree={children} choose={choose} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

export function CraftingFromUrl({ recipes }: { recipes: Recipe[] }) {
  const params = useSearchParams();
  // An ingredient can be used as is, or made with a specific recipe. Ignore choices for unknown items.
  const initialChoices: Record<string, string> = {};
  if (params.has('item')) {
    const use = new Set(params.getAll('use'));
    const craft = new Set(params.getAll('craft'));
    for (const recipe of recipes) {
      if (use.has(recipe.result.type)) initialChoices[recipe.result.type] = '';
      else if (craft.has(recipe.type)) initialChoices[recipe.result.type] = recipe.type;
    }
  }
  return (
    <Crafting
      recipes={recipes}
      item={params.get('item') ?? ''}
      initialQuery={params.get('q') ?? undefined}
      quantity={params.get('quantity') ?? '1'}
      initialChoices={initialChoices}
    />
  );
}

function updateLink(item: string, quantity: string, choices: Record<string, string> = {}, query?: string) {
  const url = new URL(window.location.href);
  if (query !== undefined) {
    if (query.trim()) url.searchParams.set('q', query.trim());
    else url.searchParams.delete('q');
  }
  if (item) url.searchParams.set('item', item);
  else url.searchParams.delete('item');
  if (quantity !== '1' && validQuantity(quantity)) url.searchParams.set('quantity', quantity);
  else url.searchParams.delete('quantity');
  url.searchParams.delete('use');
  url.searchParams.delete('craft');
  for (const [type, recipe] of Object.entries(choices)) {
    if (recipe) url.searchParams.append('craft', recipe);
    else url.searchParams.append('use', type);
  }
  if (url.href !== window.location.href) window.history.replaceState(null, '', url);
}

function validQuantity(value: string) {
  const count = Number(value);
  return /^\d+$/.test(value) && count >= 1 && count <= 1000000;
}

export function Crafting({
  recipes,
  item: initialItem = '',
  initialQuery,
  quantity = '1',
  initialChoices = {},
}: {
  recipes: Recipe[];
  item?: string;
  initialQuery?: string;
  quantity?: string;
  initialChoices?: Record<string, string>;
}) {
  const search = useRef<HTMLInputElement>(null);
  const detail = useRef<HTMLElement>(null);
  const jumpTo = useRef('');
  // Keep clicks and quantity edits in sync even before Next reflects replaceState in the URL hook.
  const [item, setItem] = useState(initialItem);
  const selected = recipes.find((r) => r.type === item);
  const [query, setQuery] = useState(initialQuery ?? selected?.name ?? '');
  const [amount, setAmount] = useState(quantity);
  const [choices, setChoices] = useState(initialChoices);
  const shown = useMemo(() => findRecipes(recipes, query), [recipes, query]);
  const [limit, setLimit] = useState(() => {
    // A bookmarked choice can be beyond the first page of ingredient matches.
    const index = selected ? shown.findIndex((entry) => entry.recipe === selected) : -1;
    return index < 12 ? 12 : 12 + Math.ceil((index - 11) / 24) * 24;
  });
  const { listRef, focusNext } = useResultFocus<HTMLDivElement>(limit, 'button');
  const recipe = item ? selected : shown[0]?.recipe;
  const valid = validQuantity(amount);
  const result = valid && recipe ? materials(recipe, Number(amount), recipes, true, choices) : null;
  function choose(type: string, value: string) {
    if (!recipe) return;
    const next = { ...choices, [type]: value };
    // Crafting is already the default when there is exactly one recipe.
    if (value && recipes.filter((entry) => entry.result.type === type).length === 1) delete next[type];
    setItem(recipe.type);
    setChoices(next);
    updateLink(recipe.type, amount, next);
  }
  function focusRecipe() {
    detail.current?.focus({ preventScroll: true });
    detail.current?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (item && item === jumpTo.current) {
      jumpTo.current = '';
      focusRecipe();
    }
  }, [item]);
  function filter(value: string, quantity = amount) {
    setQuery(value);
    setItem('');
    setChoices({});
    setLimit(12);
    updateLink('', quantity, {}, value);
  }
  return (
    <>
      <div className={styles.split}>
        <section className={styles.picker}>
          <div className={styles.controls}>
            <SearchField
              ref={search}
              className={styles.search}
              aria-label="Search recipes"
              placeholder="Search by item or ingredient"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            <span className="text-sm text-(--muted)" role="status">
              {shown.length ? formatCount(shown.length, 'recipe') : 'No matching recipes.'}
            </span>
            {(query || item) && (
              <button
                type="button"
                onClick={() => {
                  setAmount('1');
                  filter('', '1');
                  search.current?.focus();
                }}
              >
                Show all recipes
              </button>
            )}
          </div>
          {item && !selected && <p role="alert">Recipe not found. Choose a recipe below.</p>}
          <div className={styles.recipeList} ref={listRef}>
            {shown.slice(0, limit).map(({ recipe: entry, detail }) => (
              <button
                key={entry.type}
                className="flex items-center gap-3 text-left aria-pressed:ring-2 aria-pressed:ring-(--plum)"
                type="button"
                aria-pressed={entry === recipe}
                onClick={() => {
                  if (window.matchMedia('(max-width: 48rem)').matches) {
                    if (item === entry.type) focusRecipe();
                    else jumpTo.current = entry.type;
                  }
                  setItem(entry.type);
                  updateLink(entry.type, amount, entry === recipe ? choices : {});
                  if (entry !== recipe) setChoices({});
                }}
              >
                <GameImage src={itemImageUrl(entry.result.type)} width={32} height={32} />
                <span>
                  {entry.name}
                  {detail && <small className="block text-(--muted)">{detail}</small>}
                </span>
              </button>
            ))}
            {shown.length > limit && (
              <button
                type="button"
                onClick={(event) => {
                  if (event.detail === 0) focusNext();
                  setLimit(limit + 24);
                }}
              >
                Show {Math.min(24, shown.length - limit)} more recipes
              </button>
            )}
          </div>
        </section>
        {recipe && (
          <section id="recipe-detail" className={styles.paper} ref={detail} tabIndex={-1} aria-labelledby="recipe-name">
            <div className="flex items-center gap-4">
              <GameImage src={itemImageUrl(recipe.result.type, 'large')} width={66} height={66} />
              <h2 id="recipe-name">
                <Link href={itemPath(recipe.result.type)}>{recipe.result.name}</Link>
              </h2>
            </div>
            <div className={`${styles.controls} ${styles.quantity}`}>
              <label>
                Quantity needed{' '}
                <Input
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  aria-invalid={!valid}
                  aria-describedby={valid ? undefined : 'quantity-error'}
                  value={amount}
                  onChange={(e) => {
                    setItem(recipe.type);
                    setAmount(e.target.value);
                    updateLink(recipe.type, e.target.value, choices);
                  }}
                />
              </label>
            </div>
            {!result ? (
              <p id="quantity-error" role="alert">
                Enter a whole number from 1 to 1,000,000.
              </p>
            ) : (
              <>
                <p role="status">
                  <b>
                    {formatNumber(result.batches)} {result.batches === 1 ? 'batch' : 'batches'}
                  </b>{' '}
                  {result.batches === 1 ? 'makes' : 'make'} {formatNumber(result.output)}.
                  {result.output > Number(amount) && <> {formatNumber(result.output - Number(amount))} left over.</>}
                </p>
                <h3>Ingredients needed</h3>
                <ul className={styles.materials}>
                  {result.parts.map((part) => (
                    <li key={part.type}>
                      <GameImage src={itemImageUrl(part.type)} width={34} height={34} />
                      <div>
                        <Link href={itemPath(part.type)}>{part.name}</Link>
                        {part.source && (
                          <Link className={styles.route} href={itemPath(part.type) + '#obtain'}>
                            {part.source}
                          </Link>
                        )}
                      </div>
                      <b>× {formatNumber(part.quantity)}</b>
                    </li>
                  ))}
                </ul>
                {result.tree.some((branch) => branch.choices.length > 0) && (
                  <div>
                    <h3>Crafting tree</h3>
                    <p className="text-sm text-(--muted)">
                      Already have an ingredient? Choose “Use as is” to skip crafting it.
                    </p>
                    <Ingredients tree={result.tree} choose={choose} />
                  </div>
                )}
              </>
            )}
            <small className="text-(--muted)">
              Ingredients from{' '}
              {recipe.ingredient_source.startsWith('https://') ? (
                <a className="source-link" href={recipe.ingredient_source}>
                  the 2011 Halloween guide
                </a>
              ) : recipe.ingredient_source === 'wiki' ? (
                'the MouseHunt Wiki'
              ) : (
                'the game'
              )}
              . Check your crafting table for unlocks and inventory limits.
            </small>
            <button type="button" className={styles.backToRecipes} onClick={() => search.current?.focus()}>
              Find another recipe
            </button>
          </section>
        )}
      </div>
    </>
  );
}
