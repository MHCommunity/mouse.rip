import { useEffect, useState } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { checkboxClasses } from '@/components/ui/checkbox-classes';
import { archiveChoices, type MouseSetup } from '@/lib/archive-trend';

type Options = { cheese: PickerOption[]; stages: PickerOption[] };
export type Draft = { cheese?: number; stages: number[] };

export function useSetupChoices(snapshot: string, enabled: boolean) {
  const [options, setOptions] = useState<Options | 'failed'>();
  useEffect(() => {
    if (!enabled || options) return;
    const controller = new AbortController();
    Promise.all([
      archiveChoices('cheese', snapshot, controller.signal),
      archiveChoices('stages', snapshot, controller.signal),
    ])
      .then(([cheese, stages]) => {
        if (!controller.signal.aborted) setOptions({ cheese, stages });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setOptions('failed');
        }
      });
    return () => controller.abort();
  }, [snapshot, enabled, options]);
  return {
    options,
    retry: () => {
      setOptions(undefined);
    },
  };
}

const nameOf = (options: PickerOption[], id: number) => options.find((o) => o.value === String(id))?.name;

export function selectedSetup(options: Options, draft: Draft) {
  if (
    draft.cheese === undefined ||
    !nameOf(options.cheese, draft.cheese) ||
    draft.stages.some((id) => !nameOf(options.stages, id))
  )
    return;
  const setup: MouseSetup = { cheese: draft.cheese, stages: draft.stages, charm: 'any' };
  const tags = setup.stages.map((id) => nameOf(options.stages, id)).join(', ') || 'No stage tags';
  return { setup, label: nameOf(options.cheese, setup.cheese) + ' · ' + tags };
}

export function SetupFields({
  options,
  drafts,
  onChange,
}: {
  options: Options;
  drafts: Draft[];
  onChange: (value: Draft[]) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-(--muted)">
        Only catches with exactly these stage tags count. Leave the list empty for untagged hunts. All charms are
        pooled.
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
          onChange={(e) => onChange(e.target.checked ? [drafts[0], { stages: drafts[0].stages }] : [drafts[0]])}
        />
        Compare another setup
      </label>
    </div>
  );
}
