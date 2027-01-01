import React from "react";
import { Material } from "../../models/material";

export type MaterialCardProps = React.HTMLAttributes<HTMLDivElement> & {
  material?: Material;
  current?: boolean;
  href: string;
};
