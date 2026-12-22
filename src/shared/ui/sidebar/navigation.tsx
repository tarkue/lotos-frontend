import Link from "next/link";
import { TabElementVariant } from "../tab";

export function SidebarNavigation({
  label,
  items,
  current,
}: {
  label: string;
  items: readonly (readonly [string, string])[];
  current?: string | null;
}) {
  return (
    <nav aria-label={label} className="grid w-full gap-1">
      {items.map(([href, title]) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={TabElementVariant({
            isActive: href === current,
            className:
              "min-h-11 font-semibold md:justify-start focus-visible:outline-primary-hover aria-[current]:bg-primary-subtitle aria-[current]:text-primary-hover",
          })}
        >
          {title}
        </Link>
      ))}
    </nav>
  );
}
