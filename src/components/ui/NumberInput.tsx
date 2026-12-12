"use client";

interface NumberInputProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
  unit?: string;
}

export default function NumberInput({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  unit,
}: NumberInputProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-text-secondary flex-1">{label}</label>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-20 px-2 py-1 text-xs font-mono bg-surface-overlay border border-surface-border rounded text-text-primary text-right"
      />
      {unit && <span className="text-xs text-text-muted w-6">{unit}</span>}
    </div>
  );
}
