import { useEffect, useState } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { checkboxClasses } from '@/components/ui/checkbox-classes';
import { archiveChoices, charmToken, type MouseSetup } from '@/lib/archive-trend';

export type SetupOptions = { cheese: PickerOption[]; stages: PickerOption[]; charms?: PickerOption[] };
export type Draft = { cheese?: number; stages: number[]; charm?: MouseSetup['charm'] };

const charmOptions = [
  { value: 'any', name: 'All charms' },
  { value: 'none', name: 'No charm' },
  { value: 'unknown', name: 'Unknown charm' },
];

function charmValue(value: string) {
  if (value === 'unknown') return null;
  if (value === 'none') return 0;
  return value === 'any' ? 'any' : Number(value);
}

export async function loadSetupChoices(snapshot: string, signal: AbortSignal) {
  const [cheese, stages] = await Promise.all([
    archiveChoices('cheese', snapshot, signal),
    archiveChoices('stages', snapshot, signal),
  ]);
  return { cheese, stages };
}

export function useSetupChoices(snapshot: string, enabled: boolean, allMice: boolean, initial?: SetupOptions) {
  const [options, setOptions] = useState<SetupOptions | 'failed' | undefined>(initial);
  useEffect(() => {
    if (!enabled || options) return;
    const controller = new AbortController();
    loadSetupChoices(snapshot, controller.signal)
      .then((choices) => {
        if (!controller.signal.aborted) setOptions(choices);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setOptions('failed');
        }
      });
    return () => controller.abort();
  }, [snapshot, enabled, options]);
  const [charms, setCharms] = useState<PickerOption[] | 'failed'>();
  useEffect(() => {
    if (!allMice || charms) return;
    const controller = new AbortController();
    archiveChoices('charms', snapshot, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setCharms([...charmOptions, ...rows.filter((row) => row.value !== '0')]);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCharms('failed');
      });
    return () => controller.abort();
  }, [snapshot, allMice, charms]);
  const available =
    options === 'failed' || (allMice && charms === 'failed')
      ? ('failed' as const)
      : !allMice
        ? options
        : options && Array.isArray(charms)
          ? { ...options, charms }
          : undefined;
  return {
    options: available,
    retry: () => {
      if (options === 'failed') setOptions(undefined);
      if (charms === 'failed') setCharms(undefined);
    },
  };
}

const nameOf = (options: PickerOption[], id: number) => options.find((o) => o.value === String(id))?.name;

export function selectedSetup(options: SetupOptions, draft: Draft) {
  if (
    draft.cheese === undefined ||
    !nameOf(options.cheese, draft.cheese) ||
    draft.stages.some((id) => !nameOf(options.stages, id))
  )
    return;
  const charm = options.charms && draft.charm !== undefined ? draft.charm : 'any';
  const charmName = options.charms?.find((o) => o.value === charmToken(charm))?.name;
  if (options.charms && !charmName) return;
  const setup: MouseSetup = { cheese: draft.cheese, stages: draft.stages, charm };
  const tags = setup.stages.map((id) => nameOf(options.stages, id)).join(', ') || 'No stage tags';
  return { setup, label: [nameOf(options.cheese, setup.cheese), tags, charmName].filter(Boolean).join(' · ') };
}

export function SetupFields({
  options,
  drafts,
  onChange,
}: {
  options: SetupOptions;
  drafts: Draft[];
  onChange: (value: Draft[]) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-(--muted)">
        Only catches with exactly these stage tags count. Leave the list empty for untagged hunts.{' '}
        {options.charms
          ? 'No charm means the hunt explicitly recorded no charm. Unknown charm means the hunt didn’t report one.'
          : 'All charms are pooled.'}
      </p>
      <div className={'grid gap-4 ' + (drafts.length === 2 ? 'lg:grid-cols-2' : '')}>
        {drafts.map((draft, i) => {
          const update = (value: Draft) => onChange(drafts.map((other, j) => (j === i ? value : other)));
          return (
            <fieldset key={i} className="min-w-0 space-y-3 rounded-xl bg-(--soft) p-4">
              <legend className="font-medium">{i ? 'Comparison setup' : 'Selected setup'}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <ItemPicker
                  required
                  label="Cheese"
                  value={String(draft.cheese ?? '')}
                  options={options.cheese}
                  onChange={(v) => update({ ...draft, cheese: Number(v) })}
                />
                <ItemPicker
                  required
                  label="Add stage"
                  value=""
                  disabled={draft.stages.length >= 16}
                  options={options.stages.filter((o) => !draft.stages.includes(Number(o.value)))}
                  onChange={(v) => update({ ...draft, stages: [...draft.stages, Number(v)].sort((a, b) => a - b) })}
                />
                {options.charms && (
                  <ItemPicker
                    required
                    label="Charm"
                    options={options.charms}
                    value={charmToken(draft.charm === undefined ? 'any' : draft.charm)}
                    onChange={(v) => update({ ...draft, charm: charmValue(v) })}
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {!draft.stages.length && <span>No stage tags</span>}
                {draft.stages.map((id) => {
                  const name = nameOf(options.stages, id);
                  return (
                    <button
                      key={id}
                      className="tap-area source-link"
                      type="button"
                      aria-label={'Remove ' + name}
                      onClick={() => update({ ...draft, stages: draft.stages.filter((tag) => tag !== id) })}
                    >
                      {name} ×
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className={checkboxClasses}
          checked={drafts.length === 2}
          onChange={(e) =>
            onChange(
              e.target.checked
                ? [drafts[0], { stages: drafts[0].stages, cheese: options.charms ? drafts[0].cheese : undefined }]
                : [drafts[0]],
            )
          }
        />
        Compare another setup
      </label>
    </div>
  );
}
