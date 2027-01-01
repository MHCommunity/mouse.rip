export function ViewSwitch({
  label,
  options,
  second,
  onChange,
}: {
  label: string;
  options: [string, string];
  second: boolean;
  onChange: (second: boolean) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-(--wash) p-1 text-sm">
      {options.map((name, index) => (
        <button
          type="button"
          key={name}
          aria-pressed={second === (index === 1)}
          onClick={() => onChange(index === 1)}
          className="min-h-9 rounded-md px-3 font-medium text-(--muted) hover:text-(--plum) aria-pressed:bg-(--panel) aria-pressed:text-(--plum) aria-pressed:shadow-xs"
        >
          {name}
        </button>
      ))}
    </div>
  );
}
