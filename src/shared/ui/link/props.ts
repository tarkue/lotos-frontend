import { LinkProps as NextLinkProps } from "next/link";
import React from "react";

export interface LinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">,
    Omit<NextLinkProps, "href"> {
  href: NextLinkProps["href"];
}
