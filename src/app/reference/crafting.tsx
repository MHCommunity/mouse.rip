'use client';
import { useSearchParams } from 'next/navigation';
import { SearchField } from '@/components/field-guide/search-field';
import { useState } from 'react';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { itemImageUrl } from '@/lib/image-urls';
import { materials, itemPath, type Branch, type Recipe } from '@/lib/crafting';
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
              <select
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
              </select>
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
  const type = useSearchParams().get('item');
  const first = recipes.find((r) => r.type === type);
  return <Crafting key={type} recipes={recipes} initial={first} />;
}
export function Crafting({ recipes, initial }: { recipes: Recipe[]; initial?: Recipe }) {
  const [query, setQuery] = useState(initial?.name ?? '');
  const [selected, setSelected] = useState(initial?.type ?? '');
  const [amount, setAmount] = useState('1');
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState(12);
  const shown = recipes.filter((entry) =>
    [entry.name, ...entry.ingredients.map((part) => part.name)].some((name) =>
      name.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  const recipe = recipes.find((entry) => entry.type === selected) ?? shown[0];
  const count = Number(amount);
  const valid = Number.isInteger(count) && count >= 1 && count <= 1000000;
  const result = valid && recipe ? materials(recipe, count, recipes, true, choices) : null;
  return (
    <>
      <div className={styles.split}>
        <section className={styles.picker}>
          <div className={styles.controls}>
            <SearchField
              className={styles.search}
              aria-label="Search recipes"
              placeholder="Search by item or ingredient"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected('');
                setChoices({});
                setLimit(12);
              }}
            />
            <span className="text-sm text-(--muted)" role="status">
              {formatCount(shown.length, 'recipe')}
            </span>
          </div>
          {!shown.length && <p>No recipes found. Try a different item.</p>}
          <div className="grid gap-1.5">
            {shown.slice(0, limit).map((entry) => (
              <button
                key={entry.type}
                className="flex items-center gap-3 text-left aria-pressed:ring-2 aria-pressed:ring-(--plum)"
                type="button"
                aria-pressed={entry === recipe}
                onClick={() => {
                  setSelected(entry.type);
                  setChoices({});
                  if (window.matchMedia('(max-width: 48rem)').matches)
                    document.getElementById('recipe-detail')?.scrollIntoView({ block: 'start' });
                }}
              >
                <GameImage src={itemImageUrl(entry.result.type)} width={32} height={32} />
                {entry.name}
              </button>
            ))}
          </div>
          {shown.length > limit && (
            <button type="button" className="mt-3" onClick={() => setLimit(limit + 24)}>
              More recipes
            </button>
          )}
        </section>
        {recipe && (
          <section id="recipe-detail" className={styles.paper}>
            <div className="flex items-center gap-4">
              <GameImage src={itemImageUrl(recipe.result.type, 'large')} width={66} height={66} />
              <h2>
                <Link href={itemPath(recipe.result.type)}>{recipe.result.name}</Link>
              </h2>
            </div>
            <div className={`${styles.controls} ${styles.quantity}`}>
              <label>
                Quantity needed{' '}
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  aria-invalid={!valid}
                  aria-describedby={valid ? undefined : 'quantity-error'}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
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
          </section>
        )}
      </div>
      <p className="text-sm text-(--muted)">Choose “Use as is” to start with that ingredient instead of crafting it.</p>
    </>
  );
}
