'use client';
import { Input } from '@/components/ui/input';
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
  return <Crafting recipes={recipes} item={params.get('item') ?? ''} quantity={params.get('quantity') ?? '1'} />;
}

function updateLink(item: string, quantity: string) {
  const url = new URL(window.location.href);
  if (item) url.searchParams.set('item', item);
  else url.searchParams.delete('item');
  if (item && quantity !== '1' && validQuantity(quantity)) url.searchParams.set('quantity', quantity);
  else url.searchParams.delete('quantity');
  if (url.href !== window.location.href) window.history.replaceState(null, '', url);
}

function validQuantity(value: string) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 1 && count <= 1000000;
}

export function Crafting({
  recipes,
  item: initialItem = '',
  quantity = '1',
}: {
  recipes: Recipe[];
  item?: string;
  quantity?: string;
}) {
  const search = useRef<HTMLInputElement>(null);
  const detail = useRef<HTMLElement>(null);
  const jumpTo = useRef('');
  // Keep clicks and quantity edits in sync even before Next reflects replaceState in the URL hook.
  const [item, setItem] = useState(initialItem);
  const selected = recipes.find((r) => r.type === item);
  const [query, setQuery] = useState(selected?.name ?? '');
  const [amount, setAmount] = useState(quantity);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState(12);
  const shown = useMemo(() => findRecipes(recipes, query), [recipes, query]);
  const recipe = item ? selected : shown[0]?.recipe;
  const valid = validQuantity(amount);
  const result = valid && recipe ? materials(recipe, Number(amount), recipes, true, choices) : null;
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
  function filter(value: string) {
    setQuery(value);
    setItem('');
    setChoices({});
    setLimit(12);
    updateLink('', '1');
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
                  filter('');
                  search.current?.focus();
                }}
              >
                Show all recipes
              </button>
            )}
          </div>
          {item && !selected && <p role="alert">Recipe not found. Choose a recipe below.</p>}
          <div className={styles.recipeList}>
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
                  updateLink(entry.type, amount);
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
              <button type="button" onClick={() => setLimit(limit + 24)}>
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
                    updateLink(recipe.type, e.target.value);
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
                    <Ingredients
                      tree={result.tree}
                      choose={(type, value) => setChoices((prev) => ({ ...prev, [type]: value }))}
                    />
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
