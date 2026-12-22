import { UserRound } from "lucide-react";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import Link from "next/link";

import { usePathname } from "next/navigation";
export const ProfileRedirect = () => {
  const path = usePathname() ?? "";
  return (
    <Link
      href={Endpoint.PROFILE}
      aria-current={
        path === Endpoint.PROFILE
          ? "page"
          : path.startsWith(Endpoint.PROFILE + "/")
            ? "location"
            : undefined
      }
      aria-label="Мой профиль"
      className="flex -my-0.5 min-h-11 min-w-11 items-center justify-center rounded-lg p-2 aria-[current]:bg-primary-subtitle aria-[current]:text-primary-hover hover:bg-base-raised focus-visible:outline-2 focus-visible:outline-primary"
    >
      <UserRound aria-hidden className="sm:hidden" />
      <span className="hidden sm:inline">Мой профиль</span>
    </Link>
  );
};
