import { HeaderAction } from "@/src/features/header-action";
import { Logo } from "@/src/shared/ui/logo";
import Link from "next/link";

export const Header = () => {
  return (
    <header className="w-full gap-2 overflow-x-auto px-3 md:px-6 py-4 flex justify-between z-10 items-center border-b fixed border-b-base-border bg-white">
      <Link href="/catalog/all">
        <Logo />
      </Link>
      <HeaderAction />
    </header>
  );
};
