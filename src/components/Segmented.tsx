'use client';

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 bg-zinc-900 rounded-lg p-0.5 border border-zinc-800">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex-1 min-h-10 px-3 rounded-md text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/50 ${
              active ? 'bg-zinc-800 text-coral-300' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
