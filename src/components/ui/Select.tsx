"use client";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectGroup {
  label: string;
  options: SelectOption[];
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** Flat option list. Use this OR `groups`, not both. */
  options?: SelectOption[];
  /** Grouped options, rendered as <optgroup>s (e.g. font family pickers). */
  groups?: SelectGroup[];
}

export default function Select({ label, value, options, groups, onChange }: SelectProps) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-text-secondary">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary appearance-none cursor-pointer"
      >
        {options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {groups?.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
