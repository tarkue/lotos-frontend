import { cn } from "../../libs/utils";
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
          className={cn(
            TabElementVariant({ isActive: href === current }),
            "h-auto min-h-11 justify-start text-wrap whitespace-normal py-2 font-semibold md:min-h-9 md:py-1.5 focus-visible:outline-primary-hover aria-[current]:bg-primary-subtitle aria-[current]:text-primary-hover",
          )}
        >
          {title}
        </Link>
      ))}
    </nav>
  );
}
