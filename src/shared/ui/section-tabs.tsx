import { Button } from "./button";

interface SectionTabsProps<Key extends string> {
  label: string;
  sections: Record<Key, string>;
  active: Key;
  onSelect: (key: Key) => void;
}

export function SectionTabs<Key extends string>({
  label,
  sections,
  active,
  onSelect,
}: SectionTabsProps<Key>) {
  return (
    <nav
      aria-label={label}
      className="grid w-full max-w-lg auto-cols-fr grid-flow-col rounded-xl bg-base p-1"
    >
      {(Object.keys(sections) as Key[]).map((key) => (
        <Button
          key={key}
          type="button"
          size="small"
          className="px-1"
          variant={active === key ? "primary" : "ghost"}
          aria-pressed={active === key}
          onClick={() => onSelect(key)}
        >
          {sections[key]}
        </Button>
      ))}
    </nav>
  );
}
