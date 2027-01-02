import { HeaderAction } from "@/src/features/header-action";
import { HeaderLogo } from "@/src/shared/ui/logo/header";
import Link from "next/link";

export const Header = ({ children }: { children?: React.ReactNode }) => {
  return (
    <header className="@container/header w-full gap-[8px] px-[12px] md:px-6 h-(--header-height) flex justify-between z-30 items-center border-b fixed border-b-base-border bg-white">
      <Link
        href="/catalog/all"
        aria-label="Лотос — перейти в каталог"
        className="flex min-h-[44px] shrink-0 items-center rounded-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <HeaderLogo />
      </Link>
      {children ?? <HeaderAction />}
    </header>
  );
};
