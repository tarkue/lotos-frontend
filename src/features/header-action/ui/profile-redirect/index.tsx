import { UserRound } from "lucide-react";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import Link from "next/link";
import type { Ref } from "react";
export const ProfileRedirect = ({
  ref,
  path,
}: {
  ref?: Ref<HTMLAnchorElement>;
  path: string;
}) => {
  return (
    <Link
      ref={ref}
      href={Endpoint.PROFILE}
      aria-current={
        path === Endpoint.PROFILE
          ? "page"
          : path.startsWith(Endpoint.PROFILE + "/")
            ? "location"
            : undefined
      }
      aria-label="Мой профиль"
      className="flex max-sm:size-(--header-icon-size) max-sm:shrink-0 sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-lg sm:px-2 sm:py-[8px] aria-[current]:bg-primary-subtitle aria-[current]:text-primary-hover hover:bg-base-raised focus-visible:outline-2 focus-visible:outline-primary"
    >
      <UserRound aria-hidden className="sm:hidden" />
      <span className="hidden sm:inline">Мой профиль</span>
    </Link>
  );
};
