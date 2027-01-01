import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { buttonVariants } from "@/src/shared/ui/button";
import Link from "next/link";

import { usePathname } from "next/navigation";
export const LoginRedirect = () => (
  <Link
    href={Endpoint.LOGIN}
    aria-current={usePathname() === Endpoint.LOGIN ? "page" : undefined}
    className={buttonVariants({
      variant: "ghost",
      size: "small",
      className: "min-h-11 aria-[current]:text-primary-hover",
    })}
  >
    Вход
  </Link>
);
