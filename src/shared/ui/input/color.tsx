"use client";

export function ColorInput({
  value,
  label,
  descriptionId,
  onChange,
}: {
  value: string;
  label: string;
  descriptionId?: string;
  onChange: (color: string) => void;
}) {
  return (
    <label className="relative inline-flex size-12 @max-[13rem]:h-[48px] @max-[13rem]:w-full shrink-0 rounded-lg border border-base-border p-1 hover:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-hover">
      <span
        className="block size-full rounded-md border border-black/15"
        style={{ backgroundColor: value }}
      />
      <input
        type="color"
        aria-label={label}
        aria-describedby={descriptionId}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
