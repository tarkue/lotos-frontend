import React from "react";
import { Material } from "../../models/material";

export type InlineMaterial = Pick<Material, "position" | "type" | "title"> & {
  body: React.ReactElement;
};
export type MaterialCardProps = React.HTMLAttributes<HTMLDivElement> & {
  material?:
    | Material
    | Pick<Material, "type" | "title" | "is_locked" | "is_completed">;
  current?: boolean;
} & (
    | { href: string; body?: never }
    | { body: React.ReactElement; href?: never }
  );
